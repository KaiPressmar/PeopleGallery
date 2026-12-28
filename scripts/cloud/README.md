# PeopleGallery in Codex Cloud

Connect `KaiPressmar/PeopleGallery` over HTTPS with `develop` checked out. Run commands from the repository root. For a snapshot predating these scripts, first refresh the checkout from GitHub. Start with a trusted checkout because installation runs code from it.

## Installation script

```bash
bash scripts/cloud/bootstrap.sh
```

If the machine has no repository integration, use this installation block instead. It needs Git and network access.

```bash
set -e
cd /workspace
if [[ ! -e PeopleGallery && ! -e face-manager ]]; then
  git clone --branch develop https://github.com/KaiPressmar/PeopleGallery.git PeopleGallery
fi
cd PeopleGallery || cd face-manager
bash scripts/cloud/bootstrap.sh
```

## Start skill

```text
At the beginning of each PeopleGallery task, from the repository root, run
bash scripts/cloud/bootstrap.sh --refresh
Then read and follow .agents/skills/peoplegallery-start/SKILL.md from this checkout.
Report failures. Start services only when needed.
```

For an unconnected workspace, specify `/workspace/PeopleGallery` as the working directory. Retire any standalone skill copies in your Cloud settings. The checkout contains the [setup skill](../../.agents/skills/peoplegallery-setup/SKILL.md) and [start skill](../../.agents/skills/peoplegallery-start/SKILL.md). Keep these paths and the bootstrap entry point stable across upgrades.

## Updates and recovery

Installation runs setup after checking for updates. Task startup fast-forwards only clean local `develop` from the official HTTPS origin. Untracked files, local commits, ongoing Git operations, other branches, detached revisions and fetch failures preserve the checkout and skip automatic installation. An unexpected origin stops synchronization. There is no background polling. The Cloud start instructions must run for each task.

After a successful sync, startup runs setup only when inputs change or key files are absent. A skill edit is available immediately after sync. Setup uses the Python version in `.python-version`, CPU ONNX Runtime, Node 22.13+ within 22.x or 24+, Playwright Chromium and verified OpenCV weights. First installation requires network access and Linux x86-64 or ARM64 with standard build and browser libraries. Missing system packages may require administrator access on Debian or Ubuntu.

Use `bash scripts/cloud/setup.sh` to repair the current checkout without Git operations. Use `--offline` to check a prepared installation. See `--help` for optional components. Test synchronization without network access with `bash scripts/cloud/test-sync.sh`.

Tools, caches, development data and samples default to a sibling directory named `PeopleGallery-cloud`. Set an absolute `PEOPLEGALLERY_HOME` consistently to isolate additional environments. Python and frontend dependencies stay in ignored directories inside the checkout. Setup preserves existing libraries. Stop related services before reinstalling.

## Manual QA

Use `bash scripts/cloud/start.sh --dev` for development or `bash scripts/cloud/start.sh --qa` for the reusable 400-image library. Use a fresh run for edits, imports, deletion and restore as described in the start skill. The restore snapshot uses absolute paths and belongs to that run only.

- Browse by date, person and location. Inspect portraits, the unassigned group, albums, book previews and ZIP export.
- Check France, Vienna and the Pacific date-line journey. Move a disposable original outside the import folder to test missing files.
- Import `import/01-Kamera` then `import/02-Handy` for orientation, GPS, exact duplicates, two faces and identical names with different contents.
- Check damaged JPEGs in `import/03-Fehlerfälle` and transparency and file filtering in `import/04-Formate`.
- Export, edit and restore using `backups/Ausgangszustand.sqlite`. Separate local instances can share import sources. Multi-device testing requires a shared drive.

The [NASA portrait of Eileen Collins](https://github.com/scikit-image/scikit-image/blob/v0.25.2/skimage/data/astronaut.png) and [US Navy portrait of Grace Hopper](https://github.com/matplotlib/matplotlib/blob/v3.10.1/lib/matplotlib/mpl-data/sample_data/grace_hopper.jpg) are public-domain US government images. Fixtures include mirrored, brightened, cropped and combined variants. Assignments, dates and locations are test data.
