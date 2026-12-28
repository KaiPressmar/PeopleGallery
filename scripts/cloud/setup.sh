#!/usr/bin/env bash
set -Eeuo pipefail
umask 077
trap 'echo "PeopleGallery setup failed at line $LINENO." >&2' ERR
fail() { echo "PeopleGallery: $*" >&2; exit 1; }
log() { printf '\n[PeopleGallery] %s\n' "$*"; }
scripts=$(cd -- "$(dirname -- "$0")" && pwd -P)
source "$scripts/env.sh"
d=$PEOPLEGALLERY_HOME
cd "$repo"
stamp=backend/.venv/.peoplegallery-cloud
key=$(sha256sum .python-version backend/requirements*.txt frontend/package{,-lock}.json \
  scripts/cloud/*.sh scripts/cloud/*.py scripts/cloud/test-fixtures/*.{sh,py} | sha256sum)
if [[ ${1:-} == --refresh && -f $stamp && $(cat "$stamp") == "$key $PEOPLEGALLERY_HOME" &&
      -x backend/.venv/bin/python && -x frontend/node_modules/.bin/vite &&
      -f $PEOPLEGALLERY_HOME/test-library/library/database.sqlite ]]; then
  exit 0
fi
if [[ ${1:-} == --refresh ]]; then shift; fi
offline=0
models=1
browser=1
for opt in "$@"; do
  case "$opt" in
    --offline) offline=1 ;;
    --skip-models) models=0 ;;
    --skip-browser) browser=0 ;;
    --help|-h) echo "Usage: bash setup.sh [--offline] [--skip-models] [--skip-browser]"; exit 0 ;;
    *) fail "Unknown option $opt" ;;
  esac
done
mkdir -p "$d"
stage=$(mktemp -d "$d/.install.XXXXXXXX")
trap 'rm -rf -- "$stage"' EXIT
export OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1 HNSWLIB_NO_NATIVE=1
export UV_PYTHON_INSTALL_DIR="$d/python" UV_CACHE_DIR="$d/uv-cache" UV_SYSTEM_CERTS=true UV_NATIVE_TLS=true
export PIP_CACHE_DIR="$d/pip-cache" PIP_DISABLE_PIP_VERSION_CHECK=1
missing=()
for cmd in git curl tar xz sha256sum g++ make flock; do
  command -v "$cmd" >/dev/null || missing+=("$cmd")
done
libs=$(ldconfig -p 2>/dev/null || /sbin/ldconfig -p 2>/dev/null || true)
for lib in libGL.so.1 libglib-2.0.so.0; do
  [[ "$libs" == *"$lib"* ]] || missing+=("$lib")
done
if (( ${#missing[@]} )); then
  (( !offline )) || fail "Offline. Missing ${missing[*]}"
  command -v apt-get >/dev/null || fail "Install ${missing[*]} first"
  elevate=()
  if (( EUID != 0 )); then
    command -v sudo >/dev/null && sudo -n -l apt-get update >/dev/null 2>&1 || fail "System packages required: ${missing[*]}"
    elevate=(sudo -n)
  fi
  "${elevate[@]}" apt-get update
  glib=libglib2.0-0
  if apt-cache show libglib2.0-0t64 >/dev/null 2>&1; then glib=libglib2.0-0t64; fi
  "${elevate[@]}" apt-get install -y --no-remove --no-install-recommends git curl ca-certificates tar xz-utils coreutils build-essential util-linux libgl1 "$glib"
fi
exec 9>"$d/.setup.lock"
flock -n 9 || fail 'Another setup is already running.'
download() {
  local file=$1 remote=$2 hash=$3
  if [[ -f "$file" ]] && echo "$hash  $file" | sha256sum --check --status; then return; fi
  (( !offline )) || fail "Missing or invalid offline file: $file"
  curl --proto '=https' --proto-redir '=https' -fsSL --retry 3 --connect-timeout 25 "$remote" -o "$stage/download"
  echo "$hash  $stage/download" | sha256sum --check --status || fail "Checksum mismatch for $remote"
  mv -f "$stage/download" "$file"
}
log "PeopleGallery $(cat VERSION) at $(git rev-parse --short HEAD)"
case $(uname -m) in
  x86_64) arch=x64; nodehash=4f2b175a6d53a5c617a80dba2676238a0688cef28c6da4eba35c7d844e66fcfb; uvhash=a7fbaff2b9a271d85c1bdb540941090fd1ce011797b4abeb48e4dcd39c2471d5 ;;
  aarch64) arch=arm64; nodehash=6e51a2ada00f0011cc266f65d98922b403d7ad88f809ca2aa615a5fe1ce6e86c; uvhash=0797542018e541a9288855df555c8077eed06f7a47d206362030480e8ecc9f3d ;;
  *) fail "Expected x86_64 or aarch64 Linux" ;;
esac
if ! command -v npm >/dev/null || ! node -e 'const [m,n]=process.versions.node.split(".").map(Number);process.exit(m>=24||m===22&&n>=13?0:1)' 2>/dev/null; then
  download "$stage/node.tar.xz" "https://nodejs.org/dist/v24.22.3/node-v24.22.3-linux-$arch.tar.xz" "$nodehash"
  mkdir -p "$d/node"
  tar -xJf "$stage/node.tar.xz" -C "$d/node" --strip-components=1
  hash -r
fi
log "Node $(node -v), npm $(npm -v)"
py="$repo/backend/.venv/bin/python"
if [[ ! -x "$py" ]]; then
  [[ ! -e backend/.venv ]] || fail "Existing virtual environment is incomplete. Check its Python path."
  (( !offline )) || fail 'Missing Python environment'
  if ! command -v uv >/dev/null; then
    download "$stage/uv.tar.gz" "https://github.com/astral-sh/uv/releases/download/0.13.9/uv-$(uname -m)-unknown-linux-gnu.tar.gz" "$uvhash"
    mkdir -p "$d/bin"
    tar -xzf "$stage/uv.tar.gz" -C "$d/bin" --strip-components=1 "uv-$(uname -m)-unknown-linux-gnu/uv"
  fi
  uv venv --seed --python "$(cat .python-version)" backend/.venv
fi
log "Installing dependencies for $("$py" -V)"
if (( !offline )); then
  "$py" -m pip install -q --retries 4 -r backend/requirements.txt -r backend/requirements-dev.txt 'onnxruntime>=1.18,<2'
  fingerprint=$(sha256sum frontend/package.json frontend/package-lock.json | sha256sum | cut -d' ' -f1)-$(node -v)
  if [[ ! -x frontend/node_modules/.bin/vite || ! -f "frontend/node_modules/.peoplegallery-build" || $(cat "frontend/node_modules/.peoplegallery-build") != "$fingerprint" ]]; then
    npm --prefix frontend ci --no-audit --no-fund
    echo "$fingerprint" > "frontend/node_modules/.peoplegallery-build"
  fi
fi
"$py" scripts/check-python-dependencies.py
"$py" -c 'import cv2,fastapi,uvicorn,hnswlib,onnxruntime as ort; assert "CPUExecutionProvider" in ort.get_available_providers()'
[[ -x frontend/node_modules/.bin/vite ]] || fail 'Frontend dependencies missing'
if (( browser )); then
  log "Preparing browser tests"
  if (( !offline )); then
    npm install --prefix "$d/ui-tools" --no-audit --no-fund --save-exact playwright@1.65.1
    "$d/ui-tools/node_modules/.bin/playwright" install --only-shell chromium
  fi
  if (( !offline && EUID == 0 )) && ! NODE_PATH="$d/ui-tools/node_modules" node -e 'require("playwright").chromium.launch().then(b=>b.close())' >/dev/null 2>&1; then
    "$d/ui-tools/node_modules/.bin/playwright" install-deps chromium
  fi
  NODE_PATH="$d/ui-tools/node_modules" node -e 'require("playwright").chromium.launch().then(b=>b.close()).catch(e=>{console.error(e.message);process.exit(1)})'
fi
log "Preparing sample assets"
mkdir -p "$d/dev-data" "$d/test-fixtures/assets"
download "$d/test-fixtures/assets/astronaut.png" https://raw.githubusercontent.com/scikit-image/scikit-image/v0.25.2/skimage/data/astronaut.png 88431cd9653ccd539741b555fb0a46b61558b301d4110412b5bc28b5e3ea6cb5
download "$d/test-fixtures/assets/grace_hopper.jpg" https://raw.githubusercontent.com/matplotlib/matplotlib/v3.10.1/lib/matplotlib/mpl-data/sample_data/grace_hopper.jpg a8ca6d734765703b09728ab47fe59f473d93ae3967fc24c7c0288c3c7adb7130
if [[ ! -e "$d/test-library" ]]; then
  "$py" "$scripts/test-fixtures/prepare.py" "$d/test-library"
fi
[[ -f "$d/test-library/library/database.sqlite" ]] || fail 'Incomplete test library. Existing files preserved.'
if (( models )); then
  if (( offline )); then
    FACE_MANAGER_DATA_DIR="$d/test-library/library" "$py" -c 'from backend.services.opencv_face_setup import opencv_weights; print("Verified offline:", sorted(opencv_weights()))'
  else
    bash "$scripts/test-fixtures/prepare-model.sh"
  fi
fi
bash "$scripts/start.sh" --dev --check
bash "$scripts/start.sh" --qa --check
if (( !offline && models && browser )); then
  echo "$key $PEOPLEGALLERY_HOME" > "$stamp"
fi
log "Ready. Run bash scripts/cloud/start.sh --dev or --qa."
