#!/usr/bin/env python3
"""Start an isolated PeopleGallery test backend with local test data."""

import argparse
import os
import sys
from pathlib import Path

import uvicorn

REPO = Path(__file__).resolve().parents[3]
HOME = Path(os.environ.get("PEOPLEGALLERY_HOME") or REPO.parent / "PeopleGallery-cloud").expanduser().resolve()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("test_run", nargs="?", type=Path, default=HOME / "test-library")
    parser.add_argument("--port", type=int, default=8191)
    args = parser.parse_args()
    library = args.test_run.resolve() / "library"
    if not (library / "database.sqlite").is_file():
        parser.error(f"Missing test library: {library}. Run prepare.py first.")
    os.environ["FACE_MANAGER_DATA_DIR"] = str(library)
    os.environ["FACE_MANAGER_CPU_ONLY"] = "1"
    sys.path.insert(0, str(REPO))
    uvicorn.run("backend.app:app", host="127.0.0.1", port=args.port)


if __name__ == "__main__":
    main()
