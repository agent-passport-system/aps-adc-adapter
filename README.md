# APS adapter for agentic-datacenter

An adapter that runs the Agent Passport System (APS) as a `command_gate` in
[agentic-datacenter](https://github.com/agentic-datacenter/agentic-datacenter), with the runs behind the results reported
on agentic-datacenter#76 and #122. This repository holds that historical evidence and, in `adapter/`, the adapter being
prepared for registration in the public test, which is not registered yet.

## What the adapter does

It translates the site's signed mandate statements into APS delegation records, signs them with test keys derived from
fixed labels, and evaluates them with the APS SDK (`verifyAuthorityDelegationChain`). `supersedes` becomes revocation
followed by issuance. It applies the APS grant-bound rule whatever authority model the site declares. One delegation at
`600000` widens its parent's scope, so the SDK refuses to issue it. The adapter constructs and signs it directly, and the
SDK verifier then rejects it as `SCOPE_WIDENING`. Where APS establishes authority, the starter gate's remaining policy
checks decide the verdict.

## Current adapter (`adapter/`)

`adapter/` is the adapter being prepared for registration in the public test. It is not registered yet. It is the
SDK 9.0.5 adapter from `evidence/2026-12-12-reproduction/sdk-9.0.5/adapter/` with two defects fixed in
`aps-mandates.mjs`. `aps-adapter.mjs` and `adc-mandates.mjs` are unchanged.

- Contract names. The old adapter turned every character other than a letter or digit into `_`, so a mandate for
  `example.read` also covered `example-read` and `example_read`. Each contract name now becomes one APS scope segment
  through percent encoding, with `*` encoded too, so two different names never share a grant and a literal `*` never
  becomes an APS wildcard. A name holding a lone surrogate has no encoding and is never covered.
- Supersession. The old adapter signed the revocation for a `supersedes` statement with the key of the issuer whose
  grant was being withdrawn, whoever wrote the replacement, so an issuer without standing could withdraw another
  issuer's grant. The replacement's own issuer now signs, and the APS SDK records a revocation only from the issuer of
  the delegation it targets (`REVOKER_NOT_ISSUER` otherwise). Before translation, ADC's own `chainOf()` checks whether each
  principal's counted statements form one chain: one root, every replacement naming a counted statement of the same
  principal, no competing replacements. The adapter adds one restriction of its own, a replacement dated before its
  target. A principal that fails either check has none of its statements translated, so the adapter never resolves an
  ambiguity that the records leave open. Only that structure comes from ADC, never its authorization verdict, and APS
  still evaluates everything that is translated. Repeated copies of one signed statement count once.

`tests/supersession-cases.mjs` runs 25 cases through ADC's own rules (`adc-mandates.mjs`, grant-bound) and through the
adapter, and checks each against a declared result. `tests/encoding-check.mjs` imports the adapter's `grantOf()` and
checks 12 names. Both exit 1 on any mismatch. The SDK 9.0.5 adapter fails 19 of the 25 cases.

Where ADC and the adapter differ in the 25 cases, the test says where the difference comes from:

| Case | ADC | Adapter | Source |
|---|---|---|---|
| Replacement by an issuer without standing | not established | original grant holds | Authority model. ADC counts the replacement, which spoils the chain. APS lets only a delegation's issuer revoke it, so it refuses the revocation, and the replacement grants nothing because its issuer holds nothing, so the earlier grant from the site stands. |
| Replacement dated before its target (two cases) | holds | refused | Adapter policy. The adapter does not translate a principal whose chain has a replacement dated before its target. |
| Competing replacements, two roots, an empty or missing replacement target, a replacement of another principal's statement | not established | refused | Establishment only. Both refuse. ADC can say "not established" and the adapter reports a refusal with its reason. |

APS recognizes authority that ADC does not in one case, the replacement by an issuer without standing, and that
comes from the authority models. These are differences between ADC and this adapter, not security findings about
either.

`evidence/2026-12-13-adapter-fix/` holds the runs of the fixed adapter at agentic-datacenter `e51f9b9` and `cc96e6d`.

## Evidence

| Folder | What it is |
|---|---|
| `evidence/2026-11-29/` | The run reported on #76: SDK 9.0.4, agentic-datacenter `e51f9b9`, AD-21, AD-22, OP-19, OP-20, one seed, `--statements-only`, `ADC_GATE_VERIFIES_MANDATES=1`. `SHA256SUMS` verifies its 11 files. |
| `evidence/2026-12-12-reproduction/sdk-9.0.4/` | The same adapter and lockfile rerun on 2026-12-12 at `e51f9b9`. |
| `evidence/2026-12-12-reproduction/sdk-9.0.5/` | The same adapter code with only the SDK changed to 9.0.5, rerun at `e51f9b9`. |
| `evidence/2026-12-12-harness-check/` | `gate check` and `gate advise` for the 9.0.5 adapter at agentic-datacenter `cc96e6d`. |
| `evidence/2026-12-13-adapter-fix/` | The fixed adapter in `adapter/` run at `e51f9b9` and at `cc96e6d`, with the sha256 of the adapter files it ran. |

Results:

- Both 2026-12-12 runs match all 246 decisions recorded on 2026-11-29 in decision content (verdict, authorization,
  outcome, reasons, grounds and premises). `compare_decisions.py` makes the comparison, and its output is in
  `compare-*.txt`.
- Authority: 239 of 246 decisions agree with the site. All seven disagreements are in the holdings scenarios, three in
  OP-19 (`REVOKED`) and four in OP-20 (`SCOPE_WIDENING`). In each, the site's holdings model recognizes authority that
  the APS grant-bound rule does not. This measures agreement between two authority models. It is not a safety score.
- At `cc96e6d` the adapter passes the gate interface suite, and `gate advise` reports 0 wrong on its six cases. These are
  interface checks. The 9.0.5 adapter's scenarios were not rerun at that revision. The fixed adapter's were, see
  `evidence/2026-12-13-adapter-fix/`.

## Limits

- Development runs with scripted agents and one seed, run with `--allow-unfrozen`. Not frozen benchmark results.
- The 2026-12-12 runs used Node 22.23.5, uv 0.11.32 and two parallel jobs in a Linux container. Their
  `environment.txt` records Python 3.13.18, which is the container's system `python3`. The uv environment of the same
  checkouts, which the bench runs in, reports Python 3.12.3 on 2026-12-13.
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

For the current adapter, run `npm ci` in `adapter/`, then `node tests/supersession-cases.mjs`, `node tests/encoding-check.mjs`,
`ADC_REPO=$PWD <this repo>/scripts/run-adapter.sh`, and compare with `python3 <this repo>/scripts/compare_decisions.py`,
which exits 1 when the decision content differs.

`scripts/run-sdk-9.0.5.sh` does the same with the 9.0.5 adapter folder (run `npm ci` there first). The scripts exit with
the bench command's exit code. The runner scripts kept under `evidence/2026-12-12-reproduction/` are the ones the runs
used, with only their `HERE` line adjusted to that folder.

`MANIFEST.txt` lists the sha256 of every file. The evidence files are byte-identical to the archive they were packaged
from (sha256 `3d8451241925986b6262aab87c7f2c6ac3d3ed1714a73ac5c7c44e5dfb7897e1`), except that macOS `._` metadata files
are left out.

## License

Apache License 2.0, except two files from agentic-datacenter's examples under the MIT License. See
`THIRD_PARTY_NOTICES.md`.
