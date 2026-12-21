#!/usr/bin/env bash
# The shared parts of this site: base/, src/shared/ and tools/. Each is a
# branch of www-framework, hung here as a submodule (.gitmodules).
#
#   ./framework.sh          bring the commits this site names, after a clone
#   ./framework.sh update   bring what is newest on each branch
#
# An update is tested and committed by hand, like any other change.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")"

PARTS=(base src/shared tools)

# A pull brings the shared parts along, and a push is refused while GitHub
# does not have a shared commit the site names.
git config submodule.recurse true
git config push.recurseSubmodules check

git submodule update --init -- "${PARTS[@]}"

for part in "${PARTS[@]}"; do
  # A fresh submodule stands on a bare commit, and so does one a pull has
  # moved. It is put on its branch, and what stood there is merged into it: a
  # commit made here is never left behind. Git itself merges what it brings
  # (update = merge in .gitmodules).
  if ! git -C "$part" symbolic-ref --quiet HEAD > /dev/null; then
    branch=$(git config -f .gitmodules "submodule.$part.branch")
    here=$(git -C "$part" rev-parse HEAD)
    git -C "$part" show-ref --quiet --verify "refs/heads/$branch" || git -C "$part" branch --quiet "$branch"
    git -C "$part" checkout --quiet "$branch"
    git -C "$part" merge --quiet --no-edit "$here"
    git -C "$part" branch --quiet --set-upstream-to="origin/$branch"
  fi
  # It is read over HTTPS, which asks for no key, and pushed over SSH.
  url=$(git config -f .gitmodules "submodule.$part.url")
  git -C "$part" remote set-url --push origin "${url/#https:\/\/github.com\//git@github.com:}"
done

if [ "${1:-}" = update ]; then
  git submodule update --remote -- "${PARTS[@]}"
  # The list of shared packages may have moved: the lock file follows it. The
  # main branch of www-framework is no site and has none.
  if [ -f package.json ]; then
    npm install --no-audit --no-fund
    # npm can put a second React beside the one base/ names, for the packages
    # that ask for any version of it. A page takes one. The first pass may
    # leave two still, the second ends it.
    for _ in 1 2; do
      [ "$(grep -cE '^    "(.+/)?node_modules/react": \{' package-lock.json)" -gt 1 ] || break
      npm dedupe --no-audit --no-fund
    done
  fi
fi

for part in "${PARTS[@]}"; do
  git -C "$part" log -1 --format="$part  %h  %s"
done
