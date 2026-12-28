---
name: peoplegallery-start
description: Start, verify and stop PeopleGallery development or isolated QA services in Codex Cloud.
---

# PeopleGallery in Codex Cloud

Use the current checkout and preserve local edits and branches. Only create a worktree on explicit request. Run commands from the repository root. Start services only when needed. New tasks need fresh processes.

For terminal commands use `source scripts/cloud/env.sh`. The launchers source it automatically. Keep the existing `FACE_MANAGER_*` environment variable names for compatibility.

## Choose a mode

For development, including “Starte PeopleGallery”, use a persistent foreground terminal. The API listens on loopback port 8190. Vite uses 5173. Uvicorn watches the backend using relative reload exclusions for Python 3.10. Development data lives under `$PEOPLEGALLERY_HOME/dev-data`.

```bash
bash scripts/cloud/start.sh --dev
```

For manual QA, demos or “Starte die Testbibliothek”, use the separate prepared library. The API uses port 8191 and Vite uses 5174. Both modes can run concurrently in separate terminals.

```bash
bash scripts/cloud/start.sh --qa
```

Add `--check` to validate prerequisites without starting either server. For occupied ports, choose another free pair with `--api-port 8192 --web-port 5175`. Never stop unrelated processes. Avoid reserved Cloud ports, including 8000 and 8001. Keep the API on loopback.

Wait for “PeopleGallery ready”. The launcher checks the root HTML, compares the proxied API version to the checkout VERSION and requests albums in QA mode. Report the URL and running state. Offer a preview and open it only when requested. Ctrl+C in the launcher terminal stops both services. For manual diagnostics, use the actual web port.

```bash
web=5173  # 5174 for QA
curl --noproxy '*' -fsS "http://127.0.0.1:$web/" -o /dev/null
curl --noproxy '*' -fsS "http://127.0.0.1:$web/api/version" | backend/.venv/bin/python -c 'import json,sys,pathlib; assert json.load(sys.stdin)["version"] == pathlib.Path("VERSION").read_text().strip()'
```

## Setup and recovery

See [peoplegallery-setup](../peoplegallery-setup/SKILL.md). Stop the relevant launchers before refreshing dependencies. Preserve existing library data.

Use `bash scripts/cloud/setup.sh --offline` to avoid network access and `--skip-models` when testing without face recognition. To repair only the QA models, run `bash scripts/cloud/test-fixtures/prepare-model.sh`. Start services again after setup.

## Isolated QA data

The reusable library under `$PEOPLEGALLERY_HOME/test-library` includes 400 samples, GPS and journey data, seeded groups, two albums, import sources and a restore snapshot. See `scripts/cloud/README.md` for scenarios and credits. For imports, restore, deletion or other destructive tests, create a fresh run. Never use a personal library.

```bash
source scripts/cloud/env.sh
cloud=scripts/cloud
qa_run="$(mktemp -d "$PEOPLEGALLERY_HOME/qa.XXXXXXXX")/run"
backend/.venv/bin/python "$cloud/test-fixtures/prepare.py" "$qa_run"
# If face recognition is needed, install verified models for this run.
# bash "$cloud/test-fixtures/prepare-model.sh" "$qa_run"
bash "$cloud/start.sh" --test-run "$qa_run" --api-port 8192 --web-port 5175
```

## Project validation

Follow the repository instructions. For full validation use the provisioned Node on PATH and the repository virtual environment.

```bash
source scripts/cloud/env.sh
PYTHONFAULTHANDLER=1 OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1 ./scripts/check-all.sh
```
