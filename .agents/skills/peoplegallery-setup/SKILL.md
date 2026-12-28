---
name: peoplegallery-setup
description: Provision or repair PeopleGallery dependencies, browser tools and QA data in Codex Cloud.
---

# Provision PeopleGallery

Work from the trusted repository root. See [Cloud configuration and QA scenarios](../../../scripts/cloud/README.md). Preserve the current branch and user data. Stop related launchers before changing dependencies.

- For initial Cloud installation run `bash scripts/cloud/bootstrap.sh`.
- At task startup use `bash scripts/cloud/bootstrap.sh --refresh` once if the environment has not already done so. Skip synchronization on request or when offline.
- For local repairs on the selected revision run `bash scripts/cloud/setup.sh`. Add `--offline` to verify prepared dependencies without downloading anything. Use `--skip-browser` or `--skip-models` for explicitly limited setups and report missing capabilities.

Use `source scripts/cloud/env.sh` for subsequent shell commands. Inspect the failed step if setup stops. Preserve incomplete directories and choose a new QA path for recovery. Never replace a personal library. Follow [peoplegallery-start](../peoplegallery-start/SKILL.md) when services are requested.
