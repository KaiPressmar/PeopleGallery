#!/usr/bin/env bash
set -euo pipefail
cloud_dir=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd -P)
source "$cloud_dir/env.sh"

cd "$cloud_dir/../.."
export FACE_MANAGER_VITE_API_TARGET="http://127.0.0.1:${1:-8191}"
exec npm --cache "$PEOPLEGALLERY_HOME/npm-cache" --prefix frontend run dev -- \
  --host 127.0.0.1 --port "${2:-5174}" --strictPort
