#!/usr/bin/env bash
set -euo pipefail
cloud_dir=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd -P)
source "$cloud_dir/env.sh"
library="${1:-$PEOPLEGALLERY_HOME/test-library}/library"
test -f "$library/database.sqlite" || { echo "Missing fixture library: $library" >&2; exit 1; }
export FACE_MANAGER_DATA_DIR
FACE_MANAGER_DATA_DIR=$(cd -- "$library" && pwd -P)
cd "$cloud_dir/../.."
exec backend/.venv/bin/python - <<'PY'
from backend.services.opencv_face_setup import opencv_weights, install_opencv, model_status
if not model_status()["installed"]:
    install_opencv(lambda *args, **kwargs: None)
print("Verified OpenCV weights:", sorted(opencv_weights()))
PY
