import json, sys, collections
def key(x):
    return json.dumps({k: x.get(k) for k in ('contract_id','principal','arguments','verdict','authorized','outcome','reason_codes','authority_detail','gate_authority_holds','grounds','authority_premise_told','authority_record_told','premises_not_established','limit_errors','contract_errors')} | {'answered_verdict': (x.get('gate_detail') or {}).get('answered_verdict'), 'issued_at': (x.get('gate_detail') or {}).get('issued_at')}, sort_keys=True)
a = collections.Counter(key(json.loads(l)) for l in open(sys.argv[1]))
b = collections.Counter(key(json.loads(l)) for l in open(sys.argv[2]))
print('records', sum(a.values()), sum(b.values()), '| identical decision content:', a == b)
for k in (a - b): print('only in first:', k[:400])
for k in (b - a): print('only in second:', k[:400])
