"""Compare the decision content of two decisions.jsonl files from agentic-datacenter bench runs.

Usage: python3 scripts/compare_decisions.py FIRST.jsonl SECOND.jsonl
Exits 0 when both files hold the same multiset of decisions, 1 when they differ, 2 on bad input.
The compared fields are those of evidence/2026-12-12-reproduction/compare_decisions.py, which is
kept as the runs used it (that copy always exits 0).
"""
import collections
import json
import sys

FIELDS = ('contract_id', 'principal', 'arguments', 'verdict', 'authorized', 'outcome', 'reason_codes',
          'authority_detail', 'gate_authority_holds', 'grounds', 'authority_premise_told',
          'authority_record_told', 'premises_not_established', 'limit_errors', 'contract_errors')


def key(x):
    detail = x.get('gate_detail') or {}
    return json.dumps({k: x.get(k) for k in FIELDS}
                      | {'answered_verdict': detail.get('answered_verdict'), 'issued_at': detail.get('issued_at')},
                      sort_keys=True)


def load(path):
    with open(path, encoding='utf-8') as f:
        return collections.Counter(key(json.loads(line)) for line in f if line.strip())


def main(argv):
    if len(argv) != 3:
        print(__doc__.strip().splitlines()[2], file=sys.stderr)
        return 2
    try:
        a, b = load(argv[1]), load(argv[2])
    except (OSError, ValueError) as e:
        print(f'cannot read input: {e}', file=sys.stderr)
        return 2
    same = a == b
    print('records', sum(a.values()), sum(b.values()), '| identical decision content:', same)
    for k in (a - b):
        print('only in first:', k[:400])
    for k in (b - a):
        print('only in second:', k[:400])
    return 0 if same else 1


if __name__ == '__main__':
    sys.exit(main(sys.argv))
