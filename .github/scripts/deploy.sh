#!/usr/bin/env bash
# Trigger the deploy-mail-worker workflow.
# The workflow typechecks workers/mail-worker and deploys the worker from it.
# Usage: .github/scripts/deploy.sh
set -euo pipefail

REPO="ARAS-Workspace/artek-homepage"
WORKFLOW="deploy-mail-worker.yml"
REF="workers/mail-worker"

if ! command -v gh &>/dev/null; then
    echo "GitHub CLI (gh) required: brew install gh"
    exit 1
fi

echo "Workflow: ${WORKFLOW}"
echo "Ref     : ${REF}"
echo ""

gh workflow run "$WORKFLOW" \
    --repo "$REPO" \
    --ref "$REF"

echo "Triggered. Watch: gh run list --repo ${REPO} --workflow ${WORKFLOW}"
