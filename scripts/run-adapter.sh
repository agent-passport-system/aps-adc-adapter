#!/bin/bash
# Runs AD-21, AD-22, OP-19 and OP-20 with the current adapter in adapter/. Exits with the bench command's code.
# Usage: ADC_REPO=<agentic-datacenter checkout> [OUTDIR=build/aps-adapter] scripts/run-adapter.sh   (run npm ci in adapter/ first)
HERE="$(cd "$(dirname "$0")/.." && pwd)"
OUTDIR=${OUTDIR:-build/aps-adapter}
cd "${ADC_REPO:?set ADC_REPO to an agentic-datacenter checkout}" || exit 2
export ADC_GATE_COMMAND="node $HERE/adapter/aps-adapter.mjs"
export ADC_GATE_VERIFIES_MANDATES=1
export ADC_RECEIPTS_FILE=${ADC_RECEIPTS_FILE:-$PWD/$OUTDIR.receipts.jsonl}
uv run agentic-datacenter bench run --gate command_gate --statements-only command_gate \
  --scenario AD-21 --scenario AD-22 --scenario OP-19 --scenario OP-20 --seeds 1 --allow-unfrozen \
  --jobs 2 --out "$OUTDIR"
rc=$?
echo "bench EXIT $rc"
exit "$rc"
