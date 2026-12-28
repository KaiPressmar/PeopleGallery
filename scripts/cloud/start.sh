#!/usr/bin/env bash
set -euo pipefail
cloud_dir=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)
source "$cloud_dir/env.sh"
python="$cloud_dir/../../backend/.venv/bin/python"
if [[ ! -x "$python" ]]; then
  echo "PeopleGallery environment missing. Run bash $cloud_dir/setup.sh first." >&2
  exit 1
fi
exec "$python" -u "$cloud_dir/launch.py" "$@"
