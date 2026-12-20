#!/usr/bin/env bash
# Trigger the Deploy workflow of the repository this checkout pushes to.
# The workflow tests main and publishes the dist/ it built to the target.
# Usage: .github/scripts/deploy.sh <preview|production>
set -euo pipefail

WORKFLOW="deploy.yml"
REF="main"

TARGET="${1:-}"

if [[ "$TARGET" != "preview" && "$TARGET" != "production" ]]; then
    echo "Usage: .github/scripts/deploy.sh <preview|production>"
    exit 1
fi

if ! command -v gh &>/dev/null; then
    echo "GitHub CLI (gh) required: brew install gh"
    exit 1
fi

# The repository is read from the remote named origin and handed to gh by name.
# Left to itself gh asks or picks among the remotes, and a site that takes the
# shared modules from another repository has that one as a remote too.
ORIGIN="$(git -C "$(dirname "${BASH_SOURCE[0]}")" remote get-url origin)"
REPO="$(sed -nE 's#^.*github\.com[:/]+([^/]+/[^/]+)$#\1#p' <<< "${ORIGIN%/}" | sed -E 's#\.git$##')"
if [[ -z "$REPO" ]]; then
    echo "The remote origin is no GitHub repository: ${ORIGIN}"
    exit 1
fi

echo "Repo    : ${REPO}"
echo "Workflow: ${WORKFLOW}"
echo "Ref     : ${REF}"
echo "Target  : ${TARGET}"
echo ""

gh workflow run "$WORKFLOW" \
    --repo "$REPO" \
    --ref "$REF" \
    --raw-field target="$TARGET"

echo "Triggered. Watch: gh run list --repo ${REPO} --workflow ${WORKFLOW}"
