// Contract-name encoding: imports the adapter's own grantOf() and checks it. Exits 1 on any failure.
// Usage: node tests/encoding-check.mjs [adapter-dir]   (default: ./adapter, after npm ci there)
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";

const dir = resolve(process.argv[2] ?? "adapter");
const { grantOf } = await import(pathToFileURL(`${dir}/aps-mandates.mjs`).href);
const { isValidScopeGrant } = await import(pathToFileURL(
  `${dir}/node_modules/agent-passport-system/dist/src/v2/authority-delegation/scope.js`).href);

const expected = [
  ["example.read", "adc:cexample.read"], ["example-read", "adc:cexample-read"], ["example_read", "adc:cexample_read"],
  ["", "adc:c"], ["a:b", "adc:ca%3Ab"], ["a*", "adc:ca%2A"], ["a%3Ab", "adc:ca%253Ab"], ["a%2Ab", "adc:ca%252Ab"],
  ["%", "adc:c%25"], ["日本", "adc:c%E6%97%A5%E6%9C%AC"], ["a b", "adc:ca%20b"], ["\uD800", null],
];
let bad = 0;
const out = [];
for (const [id, want] of expected) {
  const got = grantOf(id);
  const valid = got === null ? want === null : isValidScopeGrant(got) && !got.endsWith(":*") && got.split(":").length === 2;
  const ok = got === want && valid;
  if (!ok) bad++;
  if (got !== null) out.push(got);
  console.log(`${ok ? "ok  " : "FAIL"} ${JSON.stringify(id).padEnd(16)} ${got}`);
}
const distinct = new Set(out).size === out.length;
if (!distinct) { bad++; console.log("FAIL two identifiers share an encoding"); }
console.log(`${expected.length} identifiers, ${out.length} encodable, distinct ${distinct}, failures ${bad}`);
process.exit(bad ? 1 : 0);
