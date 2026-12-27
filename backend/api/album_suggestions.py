"""Review and discovery of locally derived album suggestions."""

import json
from hashlib import sha256
from typing import Annotated

from fastapi import APIRouter, HTTPException, Path, Query
from pydantic import BaseModel, ConfigDict, Field

from ..services import album_suggestions, trip_reviews
from ..services.album_suggestions import MAX_YEAR, get_suggestion, list_suggestions, list_visits
from ..services.library_epoch import get_library_epoch
from ..services.photo_search_modes import SearchMode
from ..services.visual_search import VisualSearchError, VisualSearchService
from . import library
from .albums import _album_call
from .photo_selection import _GeoSelectionBody

Year = Annotated[int, Query(ge=1, le=MAX_YEAR)]
OptionalYear = Annotated[int | None, Query(ge=1, le=MAX_YEAR)]
SuggestionId = Annotated[str, Path(pattern=r"^[0-9a-f]{32}$")]


PhotoId = Annotated[int, Field(strict=True, ge=1, le=2**63 - 1)]


class _LibraryRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    expected_library_id: str = Field(min_length=1, max_length=128)


class _FindBody(_LibraryRequest):
    image_ids: list[PhotoId] = Field(min_length=1, max_length=48)


class _ReviewBody(_LibraryRequest):
    evidence_id: str = Field(pattern=r"^[a-f0-9]{64}$")
    included: list[PhotoId] = Field(max_length=50000)
    excluded: list[PhotoId] = Field(max_length=50000)
    rejected: bool
    revision: int = Field(ge=0, lt=2**63 - 1)


class _VisitBody(_GeoSelectionBody):
    year: int | None = Field(default=None, strict=True, ge=1, le=MAX_YEAR)


def create_album_suggestions_router(visual_search: SearchMode | VisualSearchService | None = None):
    router = APIRouter(prefix="/api")

    def similar(image_id: int, eligible: set[int] | None):
        if visual_search is None or not visual_search.enabled:
            return None
        try:
            result = visual_search.similar(
                image_id, limit=12 if eligible is None else len(eligible), eligible_ids=eligible
            )
        except VisualSearchError:
            return None
        matches = {
            photo["id"]: "variant" if photo.get("is_variant") else "visual"
            for photo in result["items"]
            if photo.get("is_variant") or photo["score"] >= 0.9
        }
        return matches if eligible is None else set(matches)

    @router.post("/geo/visits")
    def visits(data: _VisitBody):
        generation = library.get_generation()
        result = trip_reviews.annotate_rejections(list_visits(data.to_selection(), data.year))
        library.get_generation(generation)
        return result

    @router.get("/album-suggestions")
    def suggestions(year: OptionalYear = None):
        generation = library.get_generation()
        result = trip_reviews.annotate_rejections(list_suggestions(year))
        library.get_generation(generation)
        return result

    @router.get("/album-suggestions/{suggestion_id}")
    def detail(suggestion_id: SuggestionId, year: Year):
        generation = library.get_generation()
        epoch = get_library_epoch()
        result = get_suggestion(year, suggestion_id, similar if visual_search else None)
        library.get_generation(generation)
        if epoch != get_library_epoch():
            raise HTTPException(409, "Die Bibliothek wurde gewechselt. Lade den Vorschlag erneut.")
        if result is None:
            raise HTTPException(404, "Dieser Vorschlag ist nicht mehr verfügbar.")
        review = trip_reviews.review_detail(result)
        library.get_generation(generation)
        if epoch != get_library_epoch():
            raise HTTPException(409, "Die Bibliothek wurde gewechselt. Lade den Vorschlag erneut.")
        fingerprint = sha256(json.dumps(result, sort_keys=True).encode()).hexdigest()
        return {**result, "expected_library_id": epoch, "review": review, "evidence_id": fingerprint}

    @router.post("/album-suggestions/find")
    def find(data: _FindBody):
        generation = library.get_generation()
        if data.expected_library_id != get_library_epoch():
            raise HTTPException(409, "Die Bibliothek wurde gewechselt.")
        result = trip_reviews.annotate_rejections(
            album_suggestions.find_trips(data.image_ids, similar if visual_search else None)
        )
        library.get_generation(generation)
        if data.expected_library_id != get_library_epoch():
            raise HTTPException(409, "Die Bibliothek wurde gewechselt.")
        return result

    @router.put("/album-suggestions/{suggestion_id}/review")
    def review(suggestion_id: SuggestionId, year: Year, data: _ReviewBody):
        if data.expected_library_id != get_library_epoch():
            raise HTTPException(409, "Die Bibliothek wurde gewechselt.")
        current = detail(suggestion_id, year)
        if data.evidence_id != current["evidence_id"]:
            raise HTTPException(409, "Der Vorschlag hat sich geändert. Lade ihn erneut.")
        candidates = set(current["image_ids"]) | {item["id"] for item in current["optional_images"]}
        return _album_call(
            trip_reviews.save_review, suggestion_id, candidates, write=True, **data.model_dump(exclude={"evidence_id"})
        )

    return router
