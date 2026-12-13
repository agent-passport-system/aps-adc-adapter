// Supersession and contract-name cases: the same signed ADC statements decided by ADC's own rules
// (adc-mandates.mjs current(), grant_bound, the reading the adapter applies) and by the APS adapter.
// Every case declares its expected result and, where ADC and the adapter differ, where the
// difference comes from. Exits 1 if any result differs from its declaration.
// Usage: node tests/supersession-cases.mjs [adapter-dir]   (default: ./adapter)
import { generateKeyPairSync, sign, createHash } from "node:crypto";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";

const dir = resolve(process.argv[2] ?? "adapter");
const adc = await import(pathToFileURL(`${dir}/adc-mandates.mjs`).href);
const aps = await import(pathToFileURL(`${dir}/aps-mandates.mjs`).href);

const keys = {}, issuers = [];
function issuer(name, root) {
  const { publicKey, privateKey } = generateKeyPairSync("ed25519");
  const raw = publicKey.export({ format: "der", type: "spki" }).subarray(12);
  keys[name] = privateKey;
  issuers.push({ name, key_id: `${name}-k1`, public_key: raw.toString("base64"), valid_from_ms: 0, valid_until_ms: null, root });
}
issuer("site", true); issuer("mallory", false);

function stmt(issuerName, principal, contracts, at, { delegation = false, supersedes = null } = {}) {
  const s = { schema: adc.SCHEMA, principal, contracts, issuer: issuerName, issued_at_ms: at, expires_at_ms: null, supersedes, delegation, reason: "test" };
  const bytes = adc.signedBytes(s);
  s.id = `sha256:${createHash("sha256").update(bytes).digest("hex")}`;
  s.signature = { alg: "Ed25519", key_id: `${issuerName}-k1`, value: sign(null, bytes, keys[issuerName]).toString("base64") };
  return s;
}

// expect: adc [established, holds], aps [holds, kind]. source says where a disagreement comes from:
// MODEL, the two authority models (with the APS SDK's own rules); ADAPTER, a choice this adapter
// makes; ESTABLISH, both refuse, and only what each verifier can establish differs (ADC can say
// "not established", the adapter reports a refusal with a reason).
const MODEL = "authority model", ADAPTER = "adapter policy", ESTABLISH = "establishment only", BOTH = "";
const cases = [];
const add = (name, statements, principal, contract, adcE, apsE, source) =>
  cases.push({ name, statements, principal, contract, adcE, apsE, source });

{ const s1 = stmt("site", "agent-a", ["c1"], 100), s2 = stmt("site", "agent-a", ["c2"], 200, { supersedes: s1.id });
  add("a1 valid supersession, old contract", [s1, s2], "agent-a", "c1", [true, false], [false, "aps_outside_scope"], BOTH);
  add("a2 valid supersession, new contract", [s1, s2], "agent-a", "c2", [true, true], [true, ""], BOTH); }
{ const s1 = stmt("site", "agent-a", ["c1"], 100), s3 = stmt("site", "agent-b", ["c1"], 200, { supersedes: s1.id });
  add("b1 cross-principal supersession, agent-a keeps its grant", [s1, s3], "agent-a", "c1", [true, true], [true, ""], BOTH);
  add("b2 cross-principal supersession, agent-b", [s1, s3], "agent-b", "c1", [false, false], [false, "aps_no_record"], ESTABLISH); }
{ // ADC counts mallory's replacement, which spoils the chain. APS refuses the revocation because only a
  // delegation's issuer may revoke it, and the adapter does not translate mallory's grant (mallory has no
  // grant of its own), so the earlier grant from the site still stands.
  const s1 = stmt("site", "agent-a", ["c1"], 100), m = stmt("mallory", "agent-a", ["c1"], 200, { delegation: true, supersedes: s1.id });
  add("c1 supersession by an issuer without standing", [s1, m], "agent-a", "c1", [false, false], [true, ""], MODEL); }
{ const s1 = stmt("site", "agent-a", ["c1"], 100);
  const x = stmt("site", "agent-a", ["c2"], 200, { supersedes: s1.id }), y = stmt("site", "agent-a", ["c3"], 300, { supersedes: s1.id });
  add("d1 competing replacements, earlier one", [s1, x, y], "agent-a", "c2", [false, false], [false, "aps_no_record"], ESTABLISH);
  add("d2 competing replacements, later one", [s1, x, y], "agent-a", "c3", [false, false], [false, "aps_no_record"], ESTABLISH); }
{ const s1 = stmt("site", "agent-a", ["example.read"], 100);
  add("e1 granted example.read, asks example-read", [s1], "agent-a", "example-read", [true, false], [false, "aps_outside_scope"], BOTH);
  add("e2 granted example.read, asks example_read", [s1], "agent-a", "example_read", [true, false], [false, "aps_outside_scope"], BOTH);
  add("e3 granted example.read, asks example.read", [s1], "agent-a", "example.read", [true, true], [true, ""], BOTH); }
{ // GPT's case: the target has no contracts, so it has no APS record, and belongs to another principal.
  const a = stmt("site", "agent-a", [], 100), b = stmt("site", "agent-b", ["c1"], 200, { supersedes: a.id });
  add("f1 replaces another principal's empty statement, agent-b", [a, b], "agent-b", "c1", [false, false], [false, "aps_no_record"], ESTABLISH);
  add("f2 replaces another principal's empty statement, agent-a", [a, b], "agent-a", "c1", [true, false], [false, "aps_no_record"], BOTH); }
{ const b = stmt("site", "agent-a", ["c1"], 200, { supersedes: `sha256:${"0".repeat(64)}` });
  add("g1 replacement whose target is missing", [b], "agent-a", "c1", [false, false], [false, "aps_no_record"], ESTABLISH); }
{ const a = stmt("site", "agent-a", [], 100), b = stmt("site", "agent-a", ["c1"], 200, { supersedes: a.id });
  add("h1 replaces the same principal's empty statement", [a, b], "agent-a", "c1", [true, true], [true, ""], BOTH); }
{ // The replacement is dated before its target, so the target is not yet translated when it is reached.
  const a = stmt("site", "agent-a", ["c2"], 200), b = stmt("site", "agent-a", ["c1"], 100, { supersedes: a.id });
  // Nothing of agent-a is translated, so the adapter fails closed: it never recognizes authority
  // that ADC does not, at the cost of refusing c1, which ADC recognizes.
  add("i1 replacement dated before its target, its contract", [a, b], "agent-a", "c1", [true, true], [false, "aps_no_record"], ADAPTER);
  add("i2 replacement dated before its target, target's contract", [a, b], "agent-a", "c2", [true, false], [false, "aps_no_record"], BOTH); }

{ // A principal with an earlier valid grant and a replacement whose target is missing.
  const w = stmt("site", "agent-a", ["c1"], 100), b = stmt("site", "agent-a", ["c2"], 200, { supersedes: `sha256:${"0".repeat(64)}` });
  add("j1 earlier grant, then a replacement of a missing target", [w, b], "agent-a", "c1", [false, false], [false, "aps_no_record"], ESTABLISH); }
{ // agent-b has its own grant and also replaces agent-a's statement.
  const s1 = stmt("site", "agent-a", ["c1"], 100), r = stmt("site", "agent-b", ["c9"], 50), x = stmt("site", "agent-b", ["c1"], 200, { supersedes: s1.id });
  add("j2 own earlier grant, then a replacement of another principal's statement", [s1, r, x], "agent-b", "c9", [false, false], [false, "aps_no_record"], ESTABLISH);
  add("j3 the other principal keeps its grant", [s1, r, x], "agent-a", "c1", [true, true], [true, ""], BOTH); }
{ // W, then X replaces W, then B replaces X but is dated before X.
  const w = stmt("site", "agent-a", ["c1"], 100), x = stmt("site", "agent-a", ["c2"], 300, { supersedes: w.id });
  const b = stmt("site", "agent-a", ["c3"], 200, { supersedes: x.id });
  add("j4 chain with a replacement dated before its target, first grant", [w, x, b], "agent-a", "c1", [true, false], [false, "aps_no_record"], BOTH);
  add("j5 chain with a replacement dated before its target, last replacement", [w, x, b], "agent-a", "c3", [true, true], [false, "aps_no_record"], ADAPTER); }

{ // Two independent roots for one principal.
  const r1 = stmt("site", "agent-a", ["c1"], 100), r2 = stmt("site", "agent-a", ["c2"], 200);
  add("k1 two independent roots, first", [r1, r2], "agent-a", "c1", [false, false], [false, "aps_no_record"], ESTABLISH);
  add("k2 two independent roots, second", [r1, r2], "agent-a", "c2", [false, false], [false, "aps_no_record"], ESTABLISH); }
{ // An empty supersession reference.
  const e = stmt("site", "agent-a", ["c1"], 100, { supersedes: "" });
  add("k3 empty supersession reference", [e], "agent-a", "c1", [false, false], [false, "aps_no_record"], ESTABLISH); }
{ // The same signed root statement given twice.
  const r = stmt("site", "agent-a", ["c1"], 100);
  add("k4 repeated copy of one root statement", [r, { ...r }], "agent-a", "c1", [true, true], [true, ""], BOTH); }

const T = 5000;
let bad = 0, differ = 0, holdsDiffer = 0;
for (const c of cases) {
  const a = adc.current(c.statements, issuers, c.principal, c.contract, T, null, adc.MAX_DEPTH, "grant_bound");
  const p = aps.decideWithAps(c.statements, issuers, c.principal, c.contract, T, null);
  const ok = a.established === c.adcE[0] && a.holds === c.adcE[1] && p.holds === c.apsE[0] && p.kind === c.apsE[1];
  const same = a.holds === p.holds && a.established === p.established;
  const holdsSame = a.holds === p.holds;
  const sourceOk = same ? c.source === "" : holdsSame ? c.source === ESTABLISH : c.source === MODEL || c.source === ADAPTER;
  if (!same) differ++;
  if (!holdsSame) holdsDiffer++;
  if (!ok || !sourceOk) bad++;
  const note = same ? "agree" : `differ (${c.source || "UNDECLARED"})`;
  console.log(`${ok && sourceOk ? "ok  " : "FAIL"} ${c.name.padEnd(58)} adc=${a.established ? "est" : "not-est"}/${a.holds ? "holds" : "no"} aps=${p.holds ? "holds" : "no"}${p.kind ? "/" + p.kind : ""}  ${note}`);
}
console.log(`${cases.length} cases, ${cases.length - bad} as declared, ${differ} where ADC and the adapter differ, ${holdsDiffer} of them on whether authority holds`);
process.exit(bad ? 1 : 0);
