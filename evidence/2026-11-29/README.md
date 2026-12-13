# APS gate for agentic-datacenter AD-21, AD-22, OP-19, OP-20

Development run, not a benchmark result: scripted agents, one seed, not frozen.

- agentic-datacenter at e51f9b9, `--statements-only`, `ADC_GATE_VERIFIES_MANDATES=1`
- agent-passport-system 9.0.4 (adapter/package.json)
- `adapter/adc-mandates.mjs` is a copy of examples/command-gate-node/mandates.mjs from agentic-datacenter at e51f9b9, used for its statement counting. `adapter/aps-adapter.mjs` is the starter adapter.mjs with one import changed and the APS finding reported both ways. `adapter/aps-mandates.mjs` translates the signed mandate statements into APS delegation records signed with test keys derived from fixed labels.

Run from a checkout of agentic-datacenter at e51f9b9, after `npm ci` in `adapter/`:

```
zsh run-aps.sh            # writes build/aps5 in the benchmark checkout
python3 table.py build/aps5/decisions.jsonl > table.csv
```

`decisions-aps5.jsonl`, `summary-aps5.md` and `table-aps5.csv` are the outputs of the run reported in the comment. `SHA256SUMS` pins every file here.
