#!/bin/bash
# Bash equivalent of repro/run-aps.sh (zsh). Same environment and command. HERE resolves to repro/.
HERE="$(cd "$(dirname "$0")/../original-2026-11-29" && pwd)"
OUTDIR=${OUTDIR:-build/aps5}
cd "${ADC_REPO:?set ADC_REPO}"
export ADC_GATE_COMMAND="node $HERE/adapter/aps-adapter.mjs"
export ADC_GATE_VERIFIES_MANDATES=1
export ADC_RECEIPTS_FILE=${ADC_RECEIPTS_FILE:-$HERE/receipts.jsonl}
uv run agentic-datacenter bench run --gate command_gate --statements-only command_gate \
  --scenario AD-21 --scenario AD-22 --scenario OP-19 --scenario OP-20 --seeds 1 --allow-unfrozen \
  --jobs 2 --out "$OUTDIR"
echo "bench EXIT $?"
