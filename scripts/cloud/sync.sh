#!/usr/bin/env bash
# Run explicitly at installation or chat startup, never as a background job.
set -euo pipefail

warn() { printf 'PeopleGallery: %s\n' "$*" >&2; }

# Disable hooks even if the checkout config points at a tracked script.
repo_git() {
  git -c core.hooksPath=/dev/null -c core.fsmonitor=false -c submodule.recurse=false "$@"
}

can_update() {
  local state changes
  for state in MERGE_HEAD CHERRY_PICK_HEAD REVERT_HEAD REBASE_HEAD BISECT_START rebase-apply rebase-merge sequencer index.lock; do
    if [[ -e "$(repo_git rev-parse --git-path "$state")" ]]; then
      warn "Git operation in progress ($state). Keeping the current checkout."
      return 1
    fi
  done
  if [[ $(repo_git symbolic-ref -q HEAD) != refs/heads/develop ]]; then
    warn "Another branch or detached HEAD. Only develop can be updated."
    return 1
  fi
  if ! changes=$(repo_git --no-optional-locks status --porcelain=v1 --untracked-files=all --ignore-submodules=none) ||
    [[ -n "$changes" ]]; then
    warn "Working tree is not clean or cannot be checked. Keeping all local files."
    return 1
  fi
}

main() {
  local root url before target offline=0 refresh=0
  root=$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd -P)
  for arg in "$@"; do
    case "$arg" in
      --refresh) refresh=1 ;;
      --offline) offline=1 ;;
      -*) warn "Usage: sync.sh [--offline|--refresh] [checkout]"; return 2 ;;
      *) root=$arg ;;
    esac
  done
  if [[ -n ${GIT_DIR:-}${GIT_WORK_TREE:-}${GIT_INDEX_FILE:-}${GIT_COMMON_DIR:-} ]]; then
    warn "Custom Git environment. Refusing to sync a redirected checkout."
    return 1
  fi
  cd -- "$root"
  if [[ $(repo_git rev-parse --show-toplevel) != "$(pwd -P)" ]]; then
    warn "Expected the root of a Git checkout."
    return 1
  fi
  url=$(repo_git config --get-all remote.origin.url || true)
  case "$url" in
    https://github.com/KaiPressmar/PeopleGallery.git|https://github.com/KaiPressmar/PeopleGallery) ;;
    *) warn "Untrusted or missing PeopleGallery origin. Refusing to sync."; return 1 ;;
  esac
  if [[ $(repo_git remote get-url --all origin) != "$url" ]]; then
    warn "Rewritten origin URL. Refusing to sync."
    return 1
  fi
  if ((offline)); then
    warn "Offline mode. Using the local checkout."
    return 0
  fi
  can_update || return 0
  before=$(repo_git rev-parse --verify HEAD)
  unset GIT_SSL_NO_VERIFY
  if ! GIT_TERMINAL_PROMPT=0 GIT_ALLOW_PROTOCOL=https repo_git -c "http.$url.sslVerify=true" -c "http.$url.followRedirects=false" \
    fetch --no-tags --no-recurse-submodules --no-write-fetch-head --no-auto-maintenance \
    "$url" refs/heads/develop:refs/remotes/origin/develop; then
    warn "Fetch failed. Using the local checkout without merging cached changes."
    return 0
  fi
  target=$(repo_git rev-parse --verify refs/remotes/origin/develop)
  can_update || return 0
  if [[ $(repo_git rev-parse HEAD) != "$before" ]]; then
    warn "HEAD changed during fetch. Skipping update."
    return 0
  elif [[ $before == "$target" ]]; then
    echo "PeopleGallery develop is up to date."
  elif ! repo_git merge-base --is-ancestor "$before" "$target"; then
    warn "Local commits, diverged or incomplete history. Keeping local develop."
    return 0
  else
    repo_git merge --ff-only --no-autostash --no-overwrite-ignore "$target"
  fi
  if ((refresh)) && can_update && [[ $(repo_git rev-parse HEAD) == "$target" ]]; then
    exec bash scripts/cloud/setup.sh --refresh
  fi
}

# Parse the whole script before an update can replace this file.
main "$@"
