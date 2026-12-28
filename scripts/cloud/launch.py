"""Run PeopleGallery on loopback for development or isolated QA."""

import argparse
import fcntl
import json
import os
import signal
import socket
import subprocess as sp
import sys
import time
from pathlib import Path
from urllib.request import ProxyHandler, build_opener

CLOUD = Path(__file__).resolve().parent
REPO = CLOUD.parents[1]
HOME = Path(os.environ.get("PEOPLEGALLERY_HOME") or REPO.parent / "PeopleGallery-cloud").expanduser().resolve()
FIX = CLOUD / "test-fixtures"
HTTP = build_opener(ProxyHandler({}))


def port(value):
    n = int(value)
    if not 1024 <= n <= 65535 or n in {
        8000,
        8001,
        8080,
        8081,
        8082,
        8083,
        8085,
        9222,
        31460,
        50002,
    }:
        raise argparse.ArgumentTypeError(f"Unavailable or reserved cloud port {n}")
    return n


def stop(jobs):
    for sig in (signal.SIGTERM, signal.SIGKILL):
        for job in jobs:
            try:
                os.killpg(job.pid, sig)
            except ProcessLookupError:
                pass
        for job in jobs:
            try:
                job.wait(timeout=5)
            except sp.TimeoutExpired:
                pass
        if all(job.poll() is not None for job in jobs):
            break


def run(args):
    args.api_port = args.api_port or (8190 if args.dev else 8191)
    args.web_port = args.web_port or (5173 if args.dev else 5174)
    if args.api_port == args.web_port:
        raise ValueError("Choose different API and web ports.")
    test = (HOME / "dev-data" if args.dev else args.test_run).resolve()
    if args.dev:
        test.mkdir(parents=True, exist_ok=True, mode=0o700)
    db = test / "library/database.sqlite"
    if not args.dev and not db.is_file():
        raise ValueError(f"No test library at {db}. Run bash {CLOUD}/setup.sh or select --test-run.")
    if not (REPO / "frontend/node_modules/.bin/vite").is_file():
        raise ValueError(f"Missing Vite. Run bash {CLOUD}/setup.sh.")
    sp.run(
        [
            "node",
            "-e",
            "const [m,n]=process.versions.node.split('.').map(Number); if(!(m>=24||m===22&&n>=13)) throw Error('Use Node 22.13+ (22.x) or >=24')",
        ],
        check=True,
    )
    for n in (args.api_port, args.web_port):
        with socket.socket() as sock:
            sock.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
            try:
                sock.bind(("127.0.0.1", n))
            except OSError as exc:
                raise ValueError(f"Cannot bind port {n}. Choose --api-port and --web-port. {exc}") from exc
    with (test / ".peoplegallery.lock").open("a") as lock:
        try:
            fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except BlockingIOError:
            raise ValueError(
                "This data directory is already in use. Stop that instance or choose a separate test run."
            ) from None
        print(f"PeopleGallery {(REPO / 'VERSION').read_text().strip()} | {test}")
        if not args.dev and not (test / "library/models/opencv/active").is_file():
            print(
                "Optional face models absent. Run scripts/cloud/test-fixtures/prepare-model.sh with this test directory to install."
            )
        if args.check:
            for module in ("fastapi", "uvicorn", "cv2", "numpy", "onnxruntime"):
                __import__(module)

            print("Preflight passed. No servers started.")
            return
        backend = [
            sys.executable,
            FIX / "start-backend.py",
            test,
            "--port",
            str(args.api_port),
        ]
        env = os.environ.copy()
        if args.dev:
            env.update(FACE_MANAGER_DATA_DIR=str(test), FACE_MANAGER_CPU_ONLY="1")
            # Uvicorn on Python 3.10 needs relative reload patterns.
            backend = [
                sys.executable,
                "-m",
                "uvicorn",
                "backend.app:app",
                "--host",
                "127.0.0.1",
                "--port",
                str(args.api_port),
                "--reload",
                "--reload-dir",
                "backend",
                "--reload-include",
                "*.py",
                "--reload-exclude",
                "backend/.venv",
                "--reload-exclude",
                "backend/tests",
                "--reload-exclude",
                "backend/.pytest_cache",
            ]
        jobs = []
        url = f"http://127.0.0.1:{args.web_port}"

        def terminate(*_):
            raise KeyboardInterrupt

        for sig in (signal.SIGTERM, signal.SIGINT, signal.SIGHUP):
            signal.signal(sig, terminate)
        try:
            frontend = [
                "bash",
                FIX / "start-frontend.sh",
                str(args.api_port),
                str(args.web_port),
            ]
            for cmd in (backend, frontend):
                jobs.append(sp.Popen(cmd, cwd=REPO, env=env, start_new_session=True))
            deadline = time.monotonic() + 60
            ready = False
            while True:
                for name, job in zip(("API", "Frontend"), jobs):
                    if job.poll() is not None:
                        raise RuntimeError(f"{name} exited with code {job.returncode}. See output above.")
                if not ready:
                    try:
                        with HTTP.open(url + "/api/version", timeout=2) as res:
                            if json.load(res).get("version") != (REPO / "VERSION").read_text().strip():
                                raise RuntimeError("Proxy returned the wrong PeopleGallery version.")
                        if not args.dev:
                            with HTTP.open(url + "/api/albums", timeout=3) as albums:
                                json.load(albums)
                        with HTTP.open(url + "/", timeout=2) as page:
                            ready = b"PeopleGallery" in page.read()
                    except (OSError, ValueError):
                        pass
                    if ready:
                        print(f"PeopleGallery ready at {url}/  (Ctrl+C to stop both services)")
                    elif time.monotonic() > deadline:
                        raise RuntimeError("Startup timed out. Check the API and frontend logs above.")
                time.sleep(0.5 if ready else 0.2)
        except KeyboardInterrupt:
            print("Stopping PeopleGallery.")
        finally:
            for sig in (signal.SIGTERM, signal.SIGINT, signal.SIGHUP):
                signal.signal(sig, signal.SIG_IGN)
            stop(jobs)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--api-port", type=port, help="Defaults to 8190 in development and 8191 in QA")
    parser.add_argument("--web-port", type=port, help="Defaults to 5173 in development and 5174 in QA")
    modes = parser.add_mutually_exclusive_group()
    modes.add_argument("--dev", action="store_true", help="Use dev-data and automatic backend reload")
    modes.add_argument("--qa", action="store_true", help="Use the prepared test library (default)")
    modes.add_argument("--test-run", type=Path, default=HOME / "test-library")
    parser.add_argument(
        "--check",
        action="store_true",
        help="Check dependencies, library and ports without starting services",
    )
    try:
        run(parser.parse_args())
    except (
        OSError,
        ImportError,
        RuntimeError,
        ValueError,
        sp.CalledProcessError,
    ) as error:
        sys.exit(f"PeopleGallery: {error}")
