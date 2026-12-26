"""Explicit decisions for local suggestions. Never extend them to other evidence."""

from contextlib import closing

from ..db.schema import get_conn
from .albums import AlbumPhotosMissingError, _album_write


def annotate_rejections(result):
    items = result["suggestions"]
    if items:
        with closing(get_conn()) as conn:
            rejected = {
                row[0]
                for row in conn.execute(
                    f"SELECT suggestion_id FROM trip_review WHERE rejected AND suggestion_id IN ({','.join('?' for _ in items)})",
                    [item["id"] for item in items],
                )
            }
        for item in items:
            item["rejected"] = item["id"] in rejected
    return result


def _current(conn, suggestion_id, candidates):
    row = conn.execute("SELECT rejected, revision FROM trip_review WHERE suggestion_id=?", (suggestion_id,)).fetchone()
    review = dict(rejected=bool(row and row[0]), revision=row[1] if row else 0, included=[], excluded=[])
    if row:
        for image_id, included in conn.execute(
            "SELECT image_id, included FROM trip_choice WHERE suggestion_id=? ORDER BY image_id", (suggestion_id,)
        ):
            if image_id in candidates:
                review["included" if included else "excluded"].append(image_id)
    return review


def review_detail(detail):
    candidates = set(detail["image_ids"]) | {photo["id"] for photo in detail["optional_images"]}
    with closing(get_conn()) as conn:
        conn.execute("BEGIN")
        return _current(conn, detail["id"], candidates)


def save_review(suggestion_id, candidates, *, included, excluded, rejected, revision):
    if set(included).intersection(excluded):
        raise ValueError("Ein Foto kann nur einmal ausgewählt werden.")
    choices = {photo: True for photo in included} | {photo: False for photo in excluded}
    if not choices.keys() <= candidates:
        raise AlbumPhotosMissingError("Der Vorschlag hat sich geändert. Lade ihn erneut.")
    with _album_write() as conn:
        current = _current(conn, suggestion_id, candidates)
        if current["revision"] != revision:
            raise AlbumPhotosMissingError("Die Auswahl wurde geändert. Lade den Vorschlag erneut.")
        conn.execute(
            """INSERT INTO trip_review VALUES (?, ?, ?)
                      ON CONFLICT(suggestion_id) DO UPDATE SET rejected=excluded.rejected, revision=excluded.revision""",
            (suggestion_id, rejected, revision + 1),
        )
        # A temporarily hidden or unavailable match must keep its decision.
        conn.executemany(
            "DELETE FROM trip_choice WHERE suggestion_id=? AND image_id=?",
            [(suggestion_id, photo) for photo in current["included"] + current["excluded"] if photo not in choices],
        )
        conn.executemany(
            """INSERT INTO trip_choice VALUES (?, ?, ?)
                          ON CONFLICT(suggestion_id,image_id) DO UPDATE SET included=excluded.included""",
            [(suggestion_id, photo, value) for photo, value in choices.items()],
        )
        return _current(conn, suggestion_id, candidates)
