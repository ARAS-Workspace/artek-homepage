#!/usr/bin/env bash
# Trigger the deploy-ai-worker workflow.
# The workflow tests workers/ai-worker and deploys the worker from it.
# Usage: .github/scripts/deploy.sh
set -euo pipefail

REPO="ARAS-Workspace/emrearascom-www"
WORKFLOW="deploy-ai-worker.yml"
REF="workers/ai-worker"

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
