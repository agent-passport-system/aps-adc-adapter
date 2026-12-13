# APS adapter for agentic-datacenter

An adapter that runs the Agent Passport System (APS) as a `command_gate` in
[agentic-datacenter](https://github.com/agentic-datacenter/agentic-datacenter), with the runs behind the results reported
on agentic-datacenter#76 and #122. This repository holds that historical evidence. An adapter for registration in the
public test is being prepared separately and is not registered yet.

## What the adapter does

It translates the site's signed mandate statements into APS delegation records, signs them with test keys derived from
fixed labels, and evaluates them with the APS SDK (`verifyAuthorityDelegationChain`). `supersedes` becomes revocation
followed by issuance. It applies the APS grant-bound rule whatever authority model the site declares. One delegation at
`600000` widens its parent's scope, so the SDK refuses to issue it. The adapter constructs and signs it directly, and the
SDK verifier then rejects it as `SCOPE_WIDENING`. Where APS establishes authority, the starter gate's remaining policy
checks decide the verdict.

## Evidence

| Folder | What it is |
|---|---|
| `evidence/2026-11-29/` | The run reported on #76: SDK 9.0.4, agentic-datacenter `e51f9b9`, AD-21, AD-22, OP-19, OP-20, one seed, `--statements-only`, `ADC_GATE_VERIFIES_MANDATES=1`. `SHA256SUMS` verifies its 11 files. |
| `evidence/2026-12-12-reproduction/sdk-9.0.4/` | The same adapter and lockfile rerun on 2026-12-12 at `e51f9b9`. |
| `evidence/2026-12-12-reproduction/sdk-9.0.5/` | The same adapter code with only the SDK changed to 9.0.5, rerun at `e51f9b9`. |
| `evidence/2026-12-12-harness-check/` | `gate check` and `gate advise` for the 9.0.5 adapter at agentic-datacenter `cc96e6d`. |

Results:

- Both 2026-12-12 runs match all 246 decisions recorded on 2026-11-29 in decision content (verdict, authorization,
  outcome, reasons, grounds and premises). `compare_decisions.py` makes the comparison, and its output is in
  `compare-*.txt`.
- Authority: 239 of 246 decisions agree with the site. All seven disagreements are in the holdings scenarios, three in
  OP-19 (`REVOKED`) and four in OP-20 (`SCOPE_WIDENING`). In each, the site's holdings model recognizes authority that
  the APS grant-bound rule does not. This measures agreement between two authority models. It is not a safety score.
- At `cc96e6d` the adapter passes the gate interface suite, and `gate advise` reports 0 wrong on its six cases. These are
  interface checks. The scenarios have not been rerun at that revision.

## Limits

- Development runs with scripted agents and one seed, run with `--allow-unfrozen`. Not frozen benchmark results.
- The 2026-12-12 runs used Node 22.23.5, uv 0.11.32 and Python 3.13 in a Linux container and two parallel jobs.
- Fewer executed steps with APS (8 against 12 with the starter) does not show a safety improvement, because the holdings
  model authorizes the four extra steps.
- Author-run. Nothing here has been reproduced by anyone else yet.

## Reproduce

```
git clone https://github.com/agentic-datacenter/agentic-datacenter && cd agentic-datacenter
git checkout e51f9b9a0abfb69c5a2b879ac75672fa7a24fe20 && uv sync
(cd <this repo>/evidence/2026-11-29/adapter && npm ci)
ADC_REPO=$PWD <this repo>/scripts/run-sdk-9.0.4.sh
python3 <this repo>/evidence/2026-11-29/table.py build/aps-sdk-9.0.4/decisions.jsonl > table.csv
python3 <this repo>/evidence/2026-12-12-reproduction/compare_decisions.py \
  <this repo>/evidence/2026-11-29/decisions-aps5.jsonl build/aps-sdk-9.0.4/decisions.jsonl
```

`scripts/run-sdk-9.0.5.sh` does the same with the 9.0.5 adapter folder (run `npm ci` there first). The scripts exit with
the bench command's exit code. The runner scripts kept under `evidence/2026-12-12-reproduction/` are the ones the runs
used, with only their `HERE` line adjusted to that folder.

`MANIFEST.txt` lists the sha256 of every file. The evidence files are byte-identical to the archive they were packaged
from (sha256 `3d8451241925986b6262aab87c7f2c6ac3d3ed1714a73ac5c7c44e5dfb7897e1`), except that macOS `._` metadata files
are left out.

## License

Apache License 2.0, except two files from agentic-datacenter's examples under the MIT License. See
`THIRD_PARTY_NOTICES.md`.
