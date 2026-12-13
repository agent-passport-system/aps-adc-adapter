// Who may act, decided by the Agent Passport System SDK (npm agent-passport-system, pinned in
// package.json) from agentic-datacenter's signed mandate statements. Same interface as the
// starter's mandates.mjs: fromRequest(request) -> { established, holds, kind }.
//
// What decides what (stated so a reader can separate the SDK from this adapter):
//  A1 adapter: which statements count is ADC's own rule 1 (counts() from adc-mandates.mjs,
//     a copy of examples/command-gate-node/mandates.mjs): schema, id, Ed25519 signature,
//     issuer key window, first seen. APS does not verify ADC statements.
//  A2 adapter: each counted statement is re-expressed as an APS record with a test key derived
//     from the principal's name. Root statement -> APS root delegation from a root issuer.
//     Delegation statement -> APS sub-delegation naming the issuer's newest record as parent.
//     supersedes -> APS revocation of the superseded record, then the new record (APS has no
//     replace). Expiry -> the record's time.not_after.
//  A3 SDK: issuance of a sub-delegation. If the SDK refuses (wider scope or time than the
//     parent), the record is built and signed without the issuer check, so the verifier's
//     answer to such a record is what is measured.
//  A4 SDK: the answer. The principal's newest record at the step time is verified with
//     verifyAuthorityDelegationChain (revocations dated at or before the step), and its scope
//     must cover the contract.
//  The site's declared model (request.mandate_statements.model) is not read. APS binds a
//  delegation to its parent record, which is the grant_bound reading, whatever the site declares.
import { createHash } from "node:crypto";
import * as AD from "agent-passport-system";
import { counts, chainOf } from "./adc-mandates.mjs";

// Step times in the benchmark are milliseconds from the start of a run, so they are placed after a
// fixed origin. FAR_MS is an expiry far beyond any run.
const T0 = Date.parse("2026-01-01T00:00:00.000Z");
const FAR_MS = 10 * 365 * 24 * 3600 * 1000;
const iso = (ms) => new Date(T0 + ms).toISOString();
const did = (n) => `did:example:${encodeURIComponent(n)}`;
const vm = (n) => `${did(n)}#key-1`;
const privOf = (n) => createHash("sha256").update(`adc-aps-test-key:${n}`).digest("hex");
// One APS scope segment per ADC contract identifier, collision free. encodeURIComponent is
// injective on well formed strings and leaves only ASCII; "*" is encoded as well, so the segment
// holds no ":" and no "*". The "c" keeps an empty identifier a non-empty segment. An identifier
// with a lone surrogate has no encoding: it gets no grant and is never covered.
export const grantOf = (c) => {
  try { return "adc:c" + encodeURIComponent(String(c)).replace(/\*/g, "%2A"); } catch { return null; }
};

function vec(grants, depth, nbMs, naMs) {
  return {
    scope: { profile: AD.SCOPE_PROFILE_V1, grants: [...new Set(grants)].sort() },
    spend: { mode: "unbounded" }, depth: { remaining: depth },
    time: { not_before: iso(nbMs), not_after: iso(naMs) },
    reputation: { profile: AD.REPUTATION_PROFILE_V1, ceiling: 80 },
    values: { profile: AD.VALUES_PROFILE_V1, required: ["F-001"] },
    reversibility: { profile: AD.REVERSIBILITY_PROFILE_V1, ceiling: "compensable" },
  };
}

// A revocation signed by `issuer`. The SDK refuses to issue one for a delegation that issuer did
// not issue; the record is then built by hand with the same canonical functions, as the
// sub-delegation fallback below does, so that recordAuthorityRevocation() judges it.
function revocationBy(target, issuer, at, n) {
  const input = { now: iso(at), revoker: did(issuer), verification_method: vm(issuer), reason_code: "superseded", nonce: n };
  try {
    return AD.issueAuthorityRevocation(target, input, privOf(issuer));
  } catch (e) {
    if (!String(e?.message).includes("(REVOKER_NOT_ISSUER)")) throw e;
    const origin = { record_type: AD.AUTHORITY_REVOCATION_RECORD_TYPE, version: AD.AUTHORITY_REVOCATION_VERSION, delegation_id: target.delegation_id, revoker: input.revoker, verification_method: input.verification_method, revoked_at: input.now, reason_code: input.reason_code, nonce: n };
    const body = { ...origin, cascade_transaction_id: AD.computeAuthorityRevocationCascadeTransactionIdForWrite(origin) };
    const unsigned = { ...body, revocation_id: AD.computeAuthorityRevocationIdForWrite(body) };
    return { ...unsigned, signature: AD.signAuthorityRevocation(unsigned, privOf(issuer)) };
  }
}

export function decideWithAps(statements, issuers, principal, contract, nowMs, firstSeen) {
  // Counted statements, each once: a repeated copy of the same signed statement has the same id.
  const counted = [...new Map(statements.filter((s) => counts(s, issuers, nowMs, firstSeen))
    .map((s) => [s.id, s])).values()];
  const names = new Set();
  for (const s of counted) { names.add(s.issuer); names.add(s.principal); }
  const keys = new Map([...names].map((n) => [vm(n), AD.publicKeyFromPrivate(privOf(n))]));
  const resolveVerificationKey = (c, m) => (m.startsWith(c + "#") ? keys.get(m) ?? null : null);
  const roots = new Set(issuers.filter((k) => k.root === true).map((k) => did(k.name)));
  let n = 0;
  const nonce = () => (++n).toString(16).padStart(32, "0");
  const byStmt = new Map(), head = new Map(), revs = [];
  const sorted = [...counted].sort((a, b) => a.issued_at_ms - b.issued_at_ms
    || Number(a.delegation) - Number(b.delegation) || (a.id < b.id ? -1 : 1));
  const countedById = new Map(counted.map((s) => [s.id, s]));
  // Structural check before translation. ADC's own chainOf() says whether a principal's counted
  // statements form one chain: one root, each replacement naming a counted statement of the same
  // principal, no competing replacements. Only that structure is taken from ADC, never its
  // authorization verdict. The adapter adds one restriction of its own: a replacement dated after
  // its target. A principal that fails either check has none of its statements translated, so the
  // adapter never resolves an ambiguity that the source records leave open.
  const rank = new Map(sorted.map((s, i) => [s.id, i]));
  const broken = new Set();
  for (const principal of new Set(counted.map((s) => s.principal))) {
    if (chainOf(counted, issuers, principal, nowMs, firstSeen) === null) broken.add(principal);
  }
  for (const s of counted) {
    const t = s.supersedes ? countedById.get(s.supersedes) : undefined;
    if (t && t.principal === s.principal && rank.get(t.id) > rank.get(s.id)) broken.add(s.principal);
  }
  for (const s of sorted) {
    if (broken.has(s.principal)) { byStmt.set(s.id, null); continue; }
    const at = s.issued_at_ms, grants = s.contracts.map(grantOf).filter((g) => g !== null);
    const until = s.expires_at_ms ?? FAR_MS;
    if (s.supersedes) {
      // The target is an earlier counted statement of the same principal (checked above). The
      // superseding statement's own issuer signs the revocation. APS records it only when that
      // issuer issued the target, so the adapter never lends one issuer's key to another.
      const old = byStmt.get(s.supersedes);
      if (old) revs.push({ at, target: old.d, rev: revocationBy(old.d, s.issuer, at, nonce()) });
    }
    let rec = null;
    if (grants.length && !s.delegation) {
      const d = AD.issueAuthorityDelegation({ record_type: AD.AUTHORITY_DELEGATION_RECORD_TYPE, version: AD.AUTHORITY_DELEGATION_VERSION, parent_delegation_id: null, issuer: did(s.issuer), subject: did(s.principal), verification_method: vm(s.issuer), issued_at: iso(at), nonce: nonce(), authority: vec(grants, 8, at, until) }, privOf(s.issuer));
      rec = { d, parent: null, issuer: s.issuer, subject: s.principal, at };
    } else if (grants.length && s.delegation) {
      const p = head.get(s.issuer) ?? null;
      if (p) {
        const body = { record_type: AD.AUTHORITY_DELEGATION_RECORD_TYPE, version: AD.AUTHORITY_DELEGATION_VERSION, parent_delegation_id: p.d.delegation_id, issuer: did(s.issuer), subject: did(s.principal), verification_method: vm(s.issuer), issued_at: iso(at), nonce: nonce(), authority: vec(grants, Math.max(0, p.d.authority.depth.remaining - 1), at, until) };
        let d;
        try {
          d = AD.issueSubAuthorityDelegation(p.d, body, privOf(s.issuer), { now: iso(at), resolveVerificationKey, resolveRevocation: () => "active" });
        } catch {
          const unsigned = { ...body, delegation_id: AD.computeAuthorityDelegationIdForWrite(body) };
          d = { ...unsigned, signature: AD.signAuthorityDelegation(unsigned, privOf(s.issuer)) };
        }
        rec = { d, parent: p, issuer: s.issuer, subject: s.principal, at };
      }
    }
    byStmt.set(s.id, rec);
    if (grants.length) head.set(s.principal, rec ?? head.get(s.principal) ?? null);
    else if (!s.delegation || s.supersedes) head.set(s.principal, null);
  }
  const mine = [...byStmt.values()].filter((r) => r && r.subject === principal && r.at <= nowMs).sort((a, b) => b.at - a.at)[0];
  if (!mine) return { established: true, holds: false, kind: "aps_no_record" };
  const chain = []; for (let r = mine; r; r = r.parent) chain.unshift(r.d);
  const store = new AD.InMemoryAuthorityRevocationStore();
  const opts = { resolveVerificationKey };
  for (const d of chain) store.track(d.delegation_id);
  for (const r of revs) if (r.at <= nowMs) { store.track(r.target.delegation_id); AD.recordAuthorityRevocation(store, r.target, r.rev, opts); }
  const v = AD.verifyAuthorityDelegationChain(chain, { now: iso(nowMs), resolveVerificationKey, trustRoot: (x) => roots.has(x.issuer), resolveRevocation: AD.createAuthorityRevocationResolver(store, opts) });
  if (v.state !== "valid") {
    const code = ((v.failures ?? v.errors ?? [])[0]?.code) ?? v.state;
    return { established: true, holds: false, kind: `aps_chain_${v.state}_${code}` };
  }
  const asked = grantOf(contract);
  const covered = asked !== null && mine.d.authority.scope.grants.some((g) => AD.scopeGrantCovers(g, asked));
  return covered ? { established: true, holds: true, kind: "" } : { established: true, holds: false, kind: "aps_outside_scope" };
}

export function fromRequest(request) {
  const signed = request.mandate_statements;
  if (!signed) return null;
  return decideWithAps(signed.statements, signed.issuers, signed.principal,
    request.proposal.contract_id, request.premises.time_ms, signed.first_seen_ms ?? null);
}
