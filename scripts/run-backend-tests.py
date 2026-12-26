"""Run independent unittest modules in isolated processes for the local full check."""

import os
import subprocess
import sys
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
TESTS = ROOT / "backend/tests"


def split_modules(files, workers):
    # The randomized action suite alone takes about a minute. Balance the rest
    # by source size, giving the other two expensive suites an early start.
    weights = {"test_action_sequences": 55, "test_person_face_scoring_incremental": 23, "test_visual_search": 17}
    total = sum(path.stat().st_size for path in files)
    groups = [[] for _ in range(workers)]
    loads = [0.0] * workers
    for path in sorted(files, key=lambda p: (-weights.get(p.stem, 0), -p.stat().st_size, p.name)):
        index = loads.index(min(loads))
        groups[index].append(path)
        loads[index] += weights.get(path.stem, 180 * path.stat().st_size / total)
    return [sorted(group) for group in groups if group]


def run_group(files):
    directory = Path(os.environ["FACE_MANAGER_DATA_DIR"]) / files[0].stem
    home = directory / "home"
    home.mkdir(parents=True)
    env = dict(os.environ, HOME=str(home), XDG_CONFIG_HOME=str(home / ".config"), FACE_MANAGER_DATA_DIR=str(directory))
    modules = [f"backend.tests.{path.stem}" for path in files]
    start = time.monotonic()
    result = subprocess.run(
        [sys.executable, "-m", "unittest", *sys.argv[1:], *modules],
        cwd=ROOT,
        env=env,
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
    )
    print(f"Backend group starting at {modules[0]} ({len(files)} modules, {time.monotonic() - start:.1f}s)", flush=True)
    sys.stdout.buffer.write(result.stdout)
    sys.stdout.buffer.flush()
    return result.returncode


def main():
    cpus = len(os.sched_getaffinity(0)) if hasattr(os, "sched_getaffinity") else os.cpu_count() or 1
    workers = int(os.environ.get("CHECK_WORKERS", min(4, max(1, cpus // 2))))
    if not 1 <= workers <= 4:
        raise SystemExit("CHECK_WORKERS must be between 1 and 4.")
    files = sorted(TESTS.glob("test*.py"))
    # Fall back to standard discovery if the flat suite gains packages or a discovery hook.
    if workers == 1 or any(TESTS.glob("*/__init__.py")) or (TESTS / "__init__.py").read_text().strip():
        return subprocess.call(
            [sys.executable, "-m", "unittest", "discover", *sys.argv[1:], "-s", str(TESTS), "-t", str(ROOT)]
        )
    # This suite checks the machine-wide shared memory inventory for leaks.
    isolated = TESTS / "test_decode_workers.py"
    if isolated in files:
        files.remove(isolated)
        if run_group([isolated]):
            return 1
    if not files:
        raise SystemExit("No backend test modules found.")
    print(f"Running {len(files)} backend modules on up to {workers} workers.", flush=True)
    with ThreadPoolExecutor(max_workers=workers) as pool:
        results = list(pool.map(run_group, split_modules(files, workers)))
    return int(any(results))


if __name__ == "__main__":
    sys.exit(main())
