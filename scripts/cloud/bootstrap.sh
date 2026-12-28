#!/usr/bin/env bash
set -euo pipefail

# Load the updated installer in a new shell after the fast-forward.
main() {
  cd -- "$(dirname -- "$0")/../.."
  if [[ ${1:-} == --refresh ]]; then
    exec bash scripts/cloud/sync.sh --refresh
  fi
  bash scripts/cloud/sync.sh
  exec bash scripts/cloud/setup.sh "$@"
}
main "$@"
