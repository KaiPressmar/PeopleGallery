#!/usr/bin/env bash
set -Eeuo pipefail

SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd -- "${SCRIPT_DIR}/.." && pwd)"

stage() {
  local name="$1" started=$SECONDS
  shift
  printf 'Checking %s…\n' "$name"
  "$@"
  printf '%s passed (%ds).\n' "$name" "$((SECONDS - started))"
}

frontend() {
  stage 'Frontend tests' node --test "${PROJECT_ROOT}"/frontend/tests/*.test.cjs
  stage 'TypeScript and both builds' npm --prefix "${PROJECT_ROOT}/frontend" run check
}

if (( $# )); then
  if [[ "$#" != 1 || "$1" != --frontend ]]; then
    echo "Usage: $0 [--frontend]" >&2
    exit 2
  fi
  stage 'Frontend lint' npm --prefix "${PROJECT_ROOT}/frontend" run lint
  frontend
  printf 'Frontend-only checks passed (%ds).\n' "$SECONDS"
  exit 0
fi

stage Version "${SCRIPT_DIR}/check-version.sh"
stage Changelog python3 "${SCRIPT_DIR}/changelog.py" check
stage Packaging python3 "${SCRIPT_DIR}/check-packaging.py"

# The backend uses a disposable library; only the frontend writes dist/.
# Keep both failure reports and avoid interleaving TAP with unittest output.
if [[ "${CHECK_SERIAL:-0}" == 1 ]] || ! command -v setsid >/dev/null; then
  stage 'Code quality' "${SCRIPT_DIR}/check-code-quality.sh"
  stage Backend "${SCRIPT_DIR}/check-backend.sh"
  frontend
else
  log="$(mktemp)"
  started=$SECONDS
  printf 'Checking backend in parallel…\n'
  setsid "${SCRIPT_DIR}/check-backend.sh" --parallel >"$log" 2>&1 &
  backend=$!
  cleanup() {
    if [[ -n "$backend" ]]; then
      kill -TERM -- "-$backend" 2>/dev/null || true
      wait "$backend" || true
    fi
    rm -f -- "$log"
  }
  trap cleanup EXIT
  trap 'exit 130' INT
  trap 'exit 143' TERM
  stage 'Code quality' "${SCRIPT_DIR}/check-code-quality.sh"
  frontend
  status=0
  wait "$backend" || status=$?
  backend=""
  cat "$log"
  if ((status)); then exit "$status"; fi
  printf 'Parallel checks passed (%ds).\n' "$((SECONDS - started))"
fi
printf 'All checks passed (%ds).\n' "$SECONDS"
