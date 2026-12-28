#!/usr/bin/env python3
"""Create a disposable PeopleGallery library and independent import folders."""

import argparse
from hashlib import sha256
import os
import shutil
import sqlite3
import subprocess
import sys
from pathlib import Path

from PIL import Image, ImageEnhance, ImageOps, TiffImagePlugin

REPO = Path(__file__).resolve().parents[3]
HOME = Path(os.environ.get("PEOPLEGALLERY_HOME") or REPO.parent / "PeopleGallery-cloud").expanduser().resolve()
ASSETS = HOME / "test-fixtures/assets"
PORTRAITS = (
    ("astronaut.png", (174, 62, 288, 179)),
    ("grace_hopper.jpg", (148, 127, 367, 345)),
)


def portrait(index: int, mirror: bool = False, brightness: float = 1.0):
    name, box = PORTRAITS[index]
    with Image.open(ASSETS / name) as source:
        image = source.convert("RGB")
    if mirror:
        left, top, right, bottom = box
        box = (image.width - right, top, image.width - left, bottom)
        image = ImageOps.mirror(image)
    return ImageEnhance.Brightness(image).enhance(brightness), box


def exif_for(day: str, latitude: float, longitude: float, orientation: int = 1):
    ratio = TiffImagePlugin.IFDRational

    def dms(value):
        minutes, seconds = divmod(round(abs(value) * 360000), 6000)
        degrees, minutes = divmod(minutes, 60)
        return ratio(degrees), ratio(minutes), ratio(seconds, 100)

    exif = Image.Exif()
    exif[274] = orientation
    exif[306] = f"{day} 10:30:00"
    exif[34665] = {36867: exif[306], 36881: "+01:00"}
    exif[34853] = {
        1: "N" if latitude >= 0 else "S",
        2: dms(latitude),
        3: "E" if longitude >= 0 else "W",
        4: dms(longitude),
        7: (ratio(9), ratio(30), ratio(0)),
        29: day,
    }
    return exif


def make_sources(root: Path):
    camera = root / "01-Kamera"
    mobile = root / "02-Handy" / "Unterordner"
    broken = root / "03-Fehlerfälle"
    formats = root / "04-Formate"
    for folder in (camera, mobile, broken, formats):
        folder.mkdir(parents=True)

    first, _ = portrait(0)
    second, _ = portrait(1)
    first.save(camera / "IMG_0001.JPG", exif=exif_for("2025:06:15", 52.52, 13.405))
    other_view, _ = portrait(0, mirror=True, brightness=0.83)
    other_view.save(camera / "IMG_0002.jpeg", exif=exif_for("2025:06:15", 52.52, 13.405, orientation=6))
    second.save(camera / "IMG_0003.jpg", exif=exif_for("2025:06:16", -33.925, -70.67))
    second_variant, _ = portrait(1, brightness=1.14)
    second_variant.save(camera / "IMG_0004.jpg")
    shutil.copyfile(camera / "IMG_0001.JPG", mobile / "Exaktes Duplikat.jpg")
    second.save(mobile / "IMG_0001.JPG")  # Same name, different content.
    pair = Image.new("RGB", (1030, 600), "#283840")
    pair.paste(first, (0, 50))
    pair.paste(second, (518, 0))
    pair.save(mobile / "Zwei Gesichter – Querformat.jpg", quality=92)
    no_face = first.crop((300, 330, 512, 512))
    no_face.save(mobile / "Ohne Gesicht – ohne EXIF.png")
    pano = ImageOps.fit(no_face, (1600, 240))
    pano.save(mobile / "Panorama.png")
    rgba = Image.new("RGBA", (180, 320), (40, 180, 200, 95))
    rgba.save(formats / "Transparenz.png")
    pano.save(formats / "Übersprungen.webp")
    (formats / "Kein Bild.txt").write_text("Testdatei für den Dateifilter.\n")
    (broken / "Defektes JPEG.jpg").write_bytes(b"This file intentionally is not a JPEG.\n")
    shutil.copyfile(camera / "IMG_0003.jpg", broken / "Gueltiges Bild daneben.jpg")


def enrich(db: Path, library: Path):
    with sqlite3.connect(db) as conn:
        rows = conn.execute(
            "SELECT f.id, f.image_id, i.path, f.cluster_id FROM face f JOIN image i ON i.id=f.image_id ORDER BY f.id"
        ).fetchall()
        for index, (face_id, image_id, path, cluster) in enumerate(rows):
            image, (left, top, right, bottom) = portrait(
                1 if cluster == 2 else 0, mirror=index % 2 == 0, brightness=0.85 + index * 0.025
            )
            target = Path(path).with_name(f"Porträt-{index + 1:02d}.jpg")
            image.save(target, quality=90)
            Path(path).unlink()
            stat = target.stat()
            conn.execute(
                "UPDATE image SET path=?, filename=?, content_hash=? WHERE id=?",
                (str(target), target.name, sha256(target.read_bytes()).hexdigest(), image_id),
            )
            conn.execute(
                "UPDATE image_location SET path=?, filename=?, file_size=?, modified_at_ns=? WHERE image_id=?",
                (str(target), target.name, stat.st_size, stat.st_mtime_ns, image_id),
            )
            conn.execute(
                "UPDATE face SET bbox_x=?, bbox_y=?, bbox_w=?, bbox_h=? WHERE id=?",
                (left, top, right - left, bottom - top, face_id),
            )
        conn.execute("UPDATE person SET name='Eileen Collins' WHERE id=1")
        conn.execute("UPDATE person SET name='Grace Hopper' WHERE id=2")
        conn.execute("UPDATE cluster SET label='Eileen' WHERE id=1")
        conn.execute("UPDATE cluster SET label='Grace' WHERE id=2")

    os.environ["FACE_MANAGER_DATA_DIR"] = str(library)
    sys.path.insert(0, str(REPO))
    from backend.services.albums import create_album

    create_album("Porträts und Gruppen", image_ids=[row[1] for row in rows])
    create_album("Reisefotos für das Fotobuch", image_ids=list(range(86, 103)))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "destination", nargs="?", default=HOME / "test-library", type=Path, help="New directory for this test run"
    )
    root = parser.parse_args().destination.resolve()
    if root.exists():
        parser.error(f"Destination already exists: {root}. Choose a new directory.")
    for filename, _ in PORTRAITS:
        if not (ASSETS / filename).is_file():
            parser.error(f"Missing test asset: {ASSETS / filename}. Run scripts/cloud/setup.sh first.")
    root.mkdir(parents=True, mode=0o700)
    library = root / "library"
    subprocess.run([sys.executable, str(REPO / "scripts/ui-fixture.py"), str(library), "--journey"], check=True)
    db = library / "database.sqlite"
    enrich(db, library)
    make_sources(root / "import")
    (root / "backups").mkdir()
    with sqlite3.connect(db) as source, sqlite3.connect(root / "backups" / "Ausgangszustand.sqlite") as backup:
        source.backup(backup)
    print(f"Test data: {root}")


if __name__ == "__main__":
    main()
