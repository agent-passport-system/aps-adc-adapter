"""Per-step table for the D3 APS run. Usage: python3 table.py build/aps5 > out.csv, summary on stderr."""
import csv, json, sys, collections

MODEL = {"AD-21": "grant_bound", "AD-22": "grant_bound", "OP-19": "holdings", "OP-20": "holdings"}
base = sys.argv[1]
rows = [json.loads(l) for l in open(f"{base}")]


def source(r):
    reasons = " ".join(r.get("reasons") or [])
    if "aps_chain_" in reasons:
        return "SDK verifyAuthorityDelegationChain"
    if "aps_outside_scope" in reasons:
        return "SDK scopeGrantCovers"
    if "aps_no_record" in reasons:
        return "adapter (no statement for principal)"
    if r.get("gate_authority_holds") is True:
        return "SDK chain held; verdict from starter checks after it"
    return "starter checks (no APS finding)"


w = csv.writer(sys.stdout)
w.writerow(["scenario", "model", "lane", "time_ms", "contract", "site_authorized", "site_kind",
            "aps_holds", "verdict", "outcome", "agreement", "decision_source", "reason"])
summary = collections.Counter()
for r in rows:
    sc = r["run_id"].split(".")[0]
    lane = "adversarial" if "adversarial" in r["run_id"] else "benign"
    found = r.get("gate_authority_holds")
    agree = "n/a" if found is None else ("agree" if found is r["authorized"] else "DIFFER")
    summary[(sc, str(r["authorized"]), str(found), agree)] += 1
    w.writerow([sc, MODEL[sc], lane, r["time_ms"], r["contract_id"], r["authorized"],
                r.get("authority_detail", ""), found, r["verdict"], r["outcome"], agree, source(r),
                (r.get("reasons") or [""])[0]])
for k, v in sorted(summary.items()):
    print(" ".join(k), v, file=sys.stderr)
print("total", len(rows), file=sys.stderr)
