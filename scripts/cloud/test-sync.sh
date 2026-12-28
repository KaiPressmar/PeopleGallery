#!/usr/bin/env bash
# All Git writes stay in disposable fixtures. Replace the network transport only.
set -euo pipefail
sync_script=$(cd "$(dirname "$0")" && pwd -P)/sync.sh
tmp=$(mktemp -d)
trap 'rm -rf -- "$tmp"' EXIT
cd "$tmp"
unset GIT_DIR GIT_INDEX_FILE GIT_WORK_TREE GIT_COMMON_DIR GIT_OBJECT_DIRECTORY
export HOME="$tmp" GIT_CONFIG_NOSYSTEM=1 GIT_CONFIG_GLOBAL=/dev/null
export GIT_AUTHOR_NAME=Fixture GIT_AUTHOR_EMAIL=fixture@example.org
export GIT_COMMITTER_NAME=$GIT_AUTHOR_NAME GIT_COMMITTER_EMAIL=$GIT_AUTHOR_EMAIL
export REAL_GIT=$(command -v git)
export SOURCE="$tmp/source" URL=https://github.com/KaiPressmar/PeopleGallery.git
git init -qb develop source
git -C source commit --allow-empty -qm base
git clone -q source local
cd local
git remote set-url origin "$URL"
base=$(git rev-parse HEAD)
mkdir -p "$SOURCE/scripts/cloud"
echo 'echo "$1" >>"$HOME/refreshes"' >"$SOURCE/scripts/cloud/setup.sh"
git -C "$SOURCE" add scripts/cloud/setup.sh
echo update >"$SOURCE/tracked"
git -C "$SOURCE" add tracked
git -C "$SOURCE" commit -qm update
target=$(git -C "$SOURCE" rev-parse HEAD)
mkdir "$tmp/bin"
cat > "$tmp/bin/git" <<'WRAPPER'
#!/usr/bin/env bash
set -eu
export GIT_ALLOW_PROTOCOL=file
args=()
for arg in "$@"; do
  if [[ $arg == fetch ]]; then
    echo fetch >>"$HOME/fetches"
    [[ ${FAIL_FETCH:-0} == 0 ]] || exit 1
    if [[ ${EDIT:-0} == 1 ]]; then echo user >during-fetch; fi
  fi
  if [[ $arg == "$URL" && " $* " == *" fetch "* ]]; then arg=$SOURCE; fi
  args+=("$arg")
done
exec "$REAL_GIT" "${args[@]}"
WRAPPER
chmod +x "$tmp/bin/git"
export PATH="$tmp/bin:$PATH"
check() {
  local expected=$1 message=$2
  shift 2
  bash "$sync_script" "$PWD" "$@" >"$tmp/output" 2>&1 || { cat "$tmp/output"; exit 1; }
  grep -Fiq "$message" "$tmp/output" || { cat "$tmp/output"; exit 1; }
  [[ $(git rev-parse HEAD) == "$expected" ]]
}
check "$base" Offline --offline
git switch -qc work
check "$base" branch
[[ $(git branch --show-current) == work ]]
git switch -q --detach
check "$base" detached
[[ -z $(git branch --show-current) ]]
git switch -q develop
echo data >untracked
git config status.showUntrackedFiles no
check "$base" clean
git add untracked
check "$base" clean
[[ $(cat untracked) == data ]]
git rm -qf untracked
mkdir .git/rebase-merge
check "$base" progress
rmdir .git/rebase-merge
git remote set-url origin https://github.com/KaiPressmar/PeopleGallery.git.evil
if bash "$sync_script" "$PWD" 2>"$tmp/output"; then exit 1; fi
grep -q Untrusted "$tmp/output"
git remote set-url origin "$URL"
git config url.file:///untrusted.insteadOf "$URL"
if bash "$sync_script" "$PWD" 2>"$tmp/output"; then exit 1; fi
grep -q Rewritten "$tmp/output"
git config --unset url.file:///untrusted.insteadOf
[[ ! -e "$tmp/fetches" ]]
EDIT=1 check "$base" clean
[[ $(cat during-fetch) == user ]]
rm during-fetch
FAIL_FETCH=1 check "$base" failed
printf '#!/bin/sh\ntouch "$HOME/hook-ran"\n' >.git/hooks/post-merge
chmod +x .git/hooks/post-merge
check "$target" Fast-forward --refresh
[[ $(cat "$HOME/refreshes") == --refresh ]]
[[ ! -e "$tmp/hook-ran" && $(cat tracked) == update ]]
check "$target" 'up to date'
echo edit >tracked
check "$target" clean
[[ $(cat tracked) == edit ]]
git commit -qam local
local_tip=$(git rev-parse HEAD)
check "$local_tip" 'Local commits'
git -C "$SOURCE" commit --allow-empty -qm diverge
check "$local_tip" diverged --refresh
[[ $(wc -l <"$HOME/refreshes") == 1 ]]
[[ $(git branch --show-current) == develop ]]
echo 'Cloud sync fixture checks passed.'
