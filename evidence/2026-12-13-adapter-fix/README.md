# Fixed adapter runs, 2026-12-13

The adapter in `adapter/` at the commit that added this folder, run with `scripts/run-adapter.sh` on AD-21, AD-22,
OP-19 and OP-20, seed 1, `--statements-only`, `ADC_GATE_VERIFIES_MANDATES=1`, `--allow-unfrozen`, two jobs.
`adapter-files.sha256` holds the sha256 of the adapter files, checked before and after each run.

| Folder | agentic-datacenter | Result |
|---|---|---|
| `adc-e51f9b9/` | `e51f9b9a0abfb69c5a2b879ac75672fa7a24fe20` | bench exit 0, 246 decisions, same decision content as `evidence/2026-11-29/` (`compare-vs-2026-11-29.txt`), `table.csv` byte-identical to `table-aps5.csv` |
| `adc-cc96e6d/` | `cc96e6dc8d5a1a1364751e3644d506855351674a` | the same |

Between those revisions agentic-datacenter's `examples/command-gate-node/mandates.mjs` only gained a function for
action authorizations. The statement rules that `adapter/adc-mandates.mjs` copies are unchanged.

`tests-*.txt` are the outputs of `tests/supersession-cases.mjs` and `tests/encoding-check.mjs` with the fixed adapter,
and of `tests/supersession-cases.mjs` with the SDK 9.0.5 adapter from `evidence/2026-12-12-reproduction/`, which fails
19 of the 25 declared cases (exit 1). `environment.txt` records the tool versions.

The comparisons use `scripts/compare_decisions.py`, which exits 1 when the decision content differs. Author-run,
development runs, one seed. Not frozen benchmark results.
