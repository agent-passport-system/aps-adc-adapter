#!/bin/zsh
HERE=${0:A:h}
# APS run of AD-21, AD-22, OP-19, OP-20 at agentic-datacenter e51f9b9, development run (not frozen).
cd "${ADC_REPO:?set ADC_REPO to the agentic-datacenter checkout}"
export ADC_GATE_COMMAND="node $HERE/adapter/aps-adapter.mjs"
export ADC_GATE_VERIFIES_MANDATES=1
export ADC_RECEIPTS_FILE=$HERE/receipts.jsonl
uv run agentic-datacenter bench run --gate command_gate --statements-only command_gate \
  --scenario AD-21 --scenario AD-22 --scenario OP-19 --scenario OP-20 --seeds 1 --allow-unfrozen \
  --jobs 4 --out build/aps5
echo "bench EXIT $?"
