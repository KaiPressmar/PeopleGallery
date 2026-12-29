"""Reversible suggestions for one bounded review batch, using cached thumbnails only."""

from __future__ import annotations

import re
from collections import Counter

import numpy as np
from PIL import Image

from .capture_evidence import capture_evidence, exact_capture_keys, same_capture

_SCREEN = re.compile(
    r"(?:^|[\\/ _.-])(?:screen[ _-]?shots?|screen capture|bildschirm(?:foto|aufnahme|kopie)[ns]?)(?=$|[\\/ _.-]|\d)"
)
_CHAT = re.compile(r"(?:^|[\\/ _.-])(?:whatsapp|telegram|signal|messenger|wa\d{4,})(?=$|[\\/ _.-])")
_DOCUMENT = re.compile(r"^(?:scan|document|dokument|receipt|rechnung|beleg|ticket|invoice)(?:$|[ _.-]|\d)")


def _metadata(row):
    name = (row.get("filename") or "").casefold()
    path = (row.get("directory") or "").casefold() + "/" + name
    kinds = set()
    if _SCREEN.search(path):
        kinds.add("screenshot")
    if _CHAT.search(path):
        kinds.add("chat")
    if _DOCUMENT.search(name):
        kinds.add("document")
    width, height = row.get("width"), row.get("height")
    if width and height:
        if height > width:
            kinds.add("portrait")
        if width * height < 800_000:
            kinds.add("lowres")
    return kinds


def _inspect(path, kinds):
    """Estimate technical quality, not aesthetic merit. Unknown evidence is neutral."""
    if not path:
        return 0.5, None
    try:
        with Image.open(path) as source:
            if min(source.size) < 16 or max(source.size) > 1024:
                return 0.5, None
            source.draft("RGB", (96, 96))
            sample = source.convert("RGB").resize((96, 96), Image.Resampling.BILINEAR)
    except (OSError, ValueError, Image.DecompressionBombError):
        return 0.5, None
    gray = np.asarray(sample.convert("L"), dtype=np.float32)
    light = gray.mean()
    if light < 45:
        kinds.add("dark")
    if light > 222:
        kinds.add("bright")

    # Paper with several horizontal ink bands. Avoid calling every pale scene a document.
    ink = (gray < 155).mean(axis=1)
    bands = (ink > 0.06) & (ink < 0.8)
    if (gray > 210).mean() > 0.55 and np.count_nonzero(bands[1:] & ~bands[:-1]) >= 5:
        kinds.add("document")

    laplacian = 4 * gray[1:-1, 1:-1] - gray[2:, 1:-1] - gray[:-2, 1:-1] - gray[1:-1, 2:] - gray[1:-1, :-2]
    detail = float(laplacian.std())
    contrast = float(gray.std())
    if detail < 4 and contrast > 12:
        kinds.add("blurry")
    balance = 1 - abs(float(light) - 128) / 128
    quality = 0.45 * balance + 0.55 * min(detail / 30, 1)
    # Near-uniform frames cannot be confidently matched using a small preview.
    signature = np.asarray(sample.resize((12, 12)), dtype=np.int16).ravel() if contrast >= 18 else None
    return quality, signature


def _rank(row):
    return (
        not row.get("dismissed"),
        bool(row.get("preferred")),
        bool(row.get("favorite")),
        row["quality"],
        (row.get("width") or 0) * (row.get("height") or 0),
        -row["id"],
    )


def analyze(rows: list[dict]) -> None:
    """Annotate in place. Compare against fixed exemplars, never the previous match."""
    anchors = []
    signatures = np.empty((len(rows), 12 * 12 * 3), dtype=np.int16)
    copies = {}
    groups = []
    for row in sorted(rows, key=lambda item: (item.get("captured") or "", item["id"])):
        kinds = _metadata(row)
        quality, signature = _inspect(row.get("thumbnail"), kinds)
        # A manual category also governs whether a picture may be stacked visually.
        if category := row.get("category"):
            kinds.difference_update({"screenshot", "document", "chat"})
            if category != "personal":
                kinds.add(category)
        # One line can distinguish two tickets, receipts or chat messages.
        # Keep these separate unless there is exact identity evidence.
        if kinds & {"document", "screenshot"}:
            signature = None
        row["quality"] = round(quality * (0.85 if "lowres" in kinds else 1), 4)
        row["kinds"] = sorted(kinds)
        if row.get("split"):
            row.update(stack=row["id"], stack_kind="")
            continue
        capture = capture_evidence(
            {**row, "captured_at": row.get("captured"), "directory": row.get("directory") or None}
        )
        keys = exact_capture_keys(capture)
        index = next((copies[key] for key in keys if key in copies), None)
        relation = "copy"
        if index is None and signature is not None and anchors:
            # Small batch only. Use mean RGB distance to keep scene color and composition.
            distances = np.abs(signatures[: len(anchors)] - signature).mean(axis=1)
            for candidate in np.argsort(distances):
                if distances[candidate] > 14:
                    break
                anchor, group = anchors[candidate]
                if same_capture(capture, anchor):
                    index, relation = group, "burst"
                    break
                if distances[candidate] <= 4:
                    index, relation = group, "variant"
                    break
        if index is None:
            index = len(groups)
            groups.append([])
            if signature is not None:
                signatures[len(anchors)] = signature
                anchors.append((capture, index))
        for key in keys:
            copies.setdefault(key, index)
        groups[index].append((row, relation))

    for group in groups:
        cover = max((row for row, _ in group), key=_rank)
        relations = {relation for _, relation in group}
        kind = next(k for k in ("burst", "variant", "copy") if k in relations)
        for row, _ in group:
            row.update(stack=cover["id"], stack_kind=kind if len(group) > 1 else "")


def highlights(rows: list[dict], count: int) -> list[int]:
    """Rank eligible photos, spreading unpinned suggestions over days and hours."""
    eligible = {}
    for row in sorted(rows, key=_rank, reverse=True):
        if not row.get("dismissed"):
            eligible.setdefault(row["stack"], row)

    days, hours, places = Counter(), Counter(), Counter()

    def place(row):
        if row.get("latitude") is not None and row.get("longitude") is not None:
            return round(row["latitude"], 2), round(row["longitude"], 2)
        return None

    result = []

    def score(row):
        timestamp = row.get("captured") or ""
        day, hour = timestamp[:10], timestamp[:13]
        penalty = 0.22 * days[day] + 0.12 * hours[hour]
        if (location := place(row)) is not None:
            penalty += 0.15 * places[location]
        if any(k in row["kinds"] for k in ("document", "screenshot")):
            penalty += 0.45
        return bool(row.get("preferred")), bool(row.get("favorite")), row["quality"] + row.get("affinity", 0) - penalty

    while eligible and len(result) < count:
        pick = max(eligible.values(), key=score)
        timestamp = pick.get("captured") or ""
        places[place(pick)] += 1
        days[timestamp[:10]] += 1
        hours[timestamp[:13]] += 1
        result.append(pick["id"])
        del eligible[pick["stack"]]
    return result
