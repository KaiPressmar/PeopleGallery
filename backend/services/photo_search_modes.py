"""Independent search switches over one SigLIP worker and a new shared photo index."""

from __future__ import annotations

import json
import logging
from dataclasses import asdict, dataclass, replace
from pathlib import Path
from threading import RLock

from ..models.semantic_model import semantic_model_health, semantic_model_installed
from .legacy_search_files import legacy_files, remove_legacy_files
from .visual_search import VisualSearchError, VisualSearchService, read_search_options, save_search_options

logger = logging.getLogger(__name__)

# Build the shared index independently so both old caches survive interrupted upgrades.
# The encoder version and its verified weights are intentionally unchanged.
PHOTO_INDEX_NAME = "photo-search-v2"


@dataclass(frozen=True)
class _Options:
    visual: bool = False
    semantic: bool = False
    paused: bool = False
    migration_required: bool = False


class PhotoSearchModes:
    def __init__(self, root: Path, siglip: VisualSearchService):
        self.root = Path(root)
        self.siglip = siglip
        self.lock = RLock()
        self.path = self.root / "photo-search-settings.json"
        self.options = self._load()
        self._configure()
        self.visual = SearchMode(self, text=False)
        self.semantic = SearchMode(self, text=True)

    def _load(self) -> _Options:
        upgrade = semantic_model_installed(self.root) or any(
            (self.root / name).exists() for name in ("visual-search.sqlite", "semantic-search.sqlite", "visual-model")
        )
        try:
            if self.path.stat().st_size <= 1024:
                saved = json.loads(self.path.read_text(encoding="utf-8"))
                if isinstance(saved, dict):
                    return _Options(
                        saved.get("visual") is True,
                        saved.get("semantic") is True,
                        saved.get("paused") is True,
                        saved.get("migration_required", upgrade) is True,
                    )
        except FileNotFoundError:
            visual, text = (
                read_search_options(self.root / f"{mode}-search-settings.json") for mode in ("visual", "semantic")
            )
            running = any(enabled and not paused for enabled, paused in (visual, text))
            return _Options(visual[0], text[0], (visual[0] or text[0]) and not running, upgrade)
        except (OSError, ValueError):
            logger.warning("Could not read photo search settings", exc_info=True)
        return _Options(migration_required=upgrade)

    def _configure(self) -> None:
        options = self.options
        self.siglip.configure(
            options.visual or options.semantic,
            options.paused,
            warm_text=options.semantic,
            reuse_previous=options.migration_required,
        )

    def update(self, options: _Options) -> None:
        if options != self.options:
            save_search_options(self.path, asdict(options))
            self.options = options
            self._configure()
            self.siglip.wake()

    def migration_status(self, installed: bool) -> dict:
        files = legacy_files(self.root)
        options = self.options
        ready = installed and (options.migration_required or bool(files)) and self.siglip.current_index_ready()
        if ready and options.migration_required:
            options = replace(options, migration_required=False)
            try:
                save_search_options(self.path, asdict(options))
                self.options = options
                self._configure()
            except OSError:
                logger.warning("Could not save search migration status", exc_info=True)
        return {
            "migration_required": options.migration_required,
            "migration_active": options.migration_required and installed and self.siglip.enabled and not options.paused,
            "cleanup_available": ready and bool(files),
            "legacy_bytes": sum(identity[0] for identity in files.values()),
        }


class SearchMode:
    """Expose one mode to an API router. Both modes use the same search worker."""

    def __init__(self, owner: PhotoSearchModes, *, text: bool):
        self.owner = owner
        self.text = text

    @property
    def enabled(self) -> bool:
        return self.owner.options.semantic if self.text else self.owner.options.visual

    def status(self) -> dict:
        with self.owner.lock:
            installed = semantic_model_health(self.owner.root) == "ready"
            return {
                **self.owner.siglip.status(mode_enabled=self.enabled),
                "model_kind": "siglip",
                "model_installed": installed,
                "shared_index": True,
                **self.owner.migration_status(installed),
            }

    def set_enabled(self, enabled: bool) -> dict:
        with self.owner.lock:
            if enabled and semantic_model_health(self.owner.root) != "ready":
                raise VisualSearchError(409, "Installiere zuerst das Suchmodell.")
            options = self.owner.options
            updated = replace(options, semantic=enabled) if self.text else replace(options, visual=enabled)
            self.owner.update(replace(updated, paused=updated.paused and (updated.visual or updated.semantic)))
            return self.status()

    def set_paused(self, paused: bool) -> dict:
        with self.owner.lock:
            if self.enabled:
                self.owner.update(replace(self.owner.options, paused=paused))
            return self.status()

    def clear_index(self) -> dict:
        with self.owner.lock:
            other = self.owner.visual if self.text else self.owner.semantic
            if other.enabled:
                raise VisualSearchError(409, "Deaktiviere zuerst die andere Suche. Beide nutzen denselben Index.")
            if self.enabled:
                self.owner.update(replace(self.owner.options, paused=True))
            self.owner.siglip.clear_index(persist_pause=False)
            return self.status()

    def cleanup(self) -> dict:
        with self.owner.lock:
            files = legacy_files(self.owner.root)
            if (
                not files
                or semantic_model_health(self.owner.root) != "ready"
                or not self.owner.siglip.current_index_ready()
            ):
                raise VisualSearchError(409, "Die alten Suchdateien können erst nach dem Neuaufbau entfernt werden.")
            try:
                remove_legacy_files(self.owner.root, files)
            except OSError as error:
                raise VisualSearchError(
                    409, "Alte Suchdateien sind noch in Verwendung oder wurden geändert."
                ) from error
            return self.status()

    def wake(self) -> None:
        with self.owner.lock:
            # Distinguish a fresh install from an upgrade, even when both modes stay off.
            if not self.owner.path.exists():
                save_search_options(self.owner.path, asdict(self.owner.options))
            self.owner.siglip.wake()

    def warm(self) -> str:
        return self.owner.siglip.warm() if self.enabled else "skipped"

    def _active(self) -> VisualSearchService:
        if not self.enabled:
            raise VisualSearchError(409, "Aktiviere zuerst die Suche.")
        if semantic_model_health(self.owner.root) != "ready":
            raise VisualSearchError(409, "Installiere zuerst das Suchmodell.")
        return self.owner.siglip

    def library_read(self, generation):
        return self._active().library_read(generation)

    def _query(self, method, *args, **kwargs):
        result = method(self._active(), *args, **kwargs)
        if not self.enabled:
            raise VisualSearchError(409, "Die Suche wurde deaktiviert.")
        result["status"] = self.status()
        return result

    def similar(self, *args, **kwargs):
        return self._query(VisualSearchService.similar, *args, **kwargs)

    def search_image(self, *args, **kwargs):
        return self._query(VisualSearchService.search_image, *args, **kwargs)

    def search_text(self, *args, **kwargs):
        return self._query(VisualSearchService.search_text, *args, **kwargs)
