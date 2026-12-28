#!/usr/bin/env bash
# Source this file from Bash. Keep tools and data outside the checkout.
repo=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/../.." && pwd -P) || return 1
export PEOPLEGALLERY_HOME="${PEOPLEGALLERY_HOME:-$(dirname "$repo")/PeopleGallery-cloud}"
if [[ $PEOPLEGALLERY_HOME != /* || $PEOPLEGALLERY_HOME == / ]]; then
  echo 'Set PEOPLEGALLERY_HOME to an absolute data directory.' >&2
  return 1
fi
export PATH="$PEOPLEGALLERY_HOME/node/bin:$PEOPLEGALLERY_HOME/bin:$repo/backend/.venv/bin:$PATH"
export npm_config_cache="$PEOPLEGALLERY_HOME/npm-cache"
export NODE_PATH="$PEOPLEGALLERY_HOME/ui-tools/node_modules${NODE_PATH:+:$NODE_PATH}"
export PLAYWRIGHT_BROWSERS_PATH="$PEOPLEGALLERY_HOME/browsers"
export OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1 PYTHONFAULTHANDLER=1
