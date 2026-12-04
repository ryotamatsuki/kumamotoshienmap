import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { extractPageRecheckMeta } from "./current-page-metadata.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const auditDir = join(root, "operations", "audits");
const auditName = readdirSync(auditDir)
  .filter((name) => /^volunteer-source-recheck-\d{8}-\d{4}\.json$/u.test(name))
  .sort()
  .at(-1);
assert.ok(auditName, "latest official volunteer audit missing");
const audit = JSON.parse(readFileSync(join(auditDir, auditName), "utf8"));
const source = readFileSync(join(root, "volunteer-data.js"), "utf8");
const match = source.match(/^globalThis\.VOLUNTEER_DATA = Object\.freeze\(([\s\S]+)\);\s*$/u);
assert.ok(match, "generated volunteer data missing");
const data = JSON.parse(match[1]);
const page = extractPageRecheckMeta(readFileSync(join(root, "ehime_kumamoto_support_geocoded_shelters_20260802.html"), "utf8"));

assert.equal(data.centers.length, 11);
assert.equal(data.all_municipalities.length, 45);
assert.equal(data.all_centers.length, 45);
assert.equal(data.meta.reference_at, audit.reference_at);
assert.equal(data.meta.checked_at, audit.checked_at);
assert.equal(data.meta.checked_at, page.volunteerCheckedAt);
assert.equal(data.meta.latest_audit, auditName);

const centers = new Map(data.centers.map((row) => [row.municipality, row]));
const allCenters = new Map(data.all_centers.map((row) => [row.municipality, row]));
const reviewed = new Set(audit.municipality_overrides.map((row) => row.municipality));
assert.deepEqual(reviewed, new Set(centers.keys()), "official audit must cover all tracked centers");
for (const { municipality, ...fields } of audit.municipality_overrides) {
  assert.match(fields.official_source_url, /^https:\/\//u, municipality);
  for (const [key, expected] of Object.entries(fields)) {
    assert.deepEqual(centers.get(municipality)?.[key], expected, `${municipality} ${key}`);
    assert.deepEqual(allCenters.get(municipality)?.[key], expected, `${municipality} prefecture table ${key}`);
  }
  if (/閉所|一時休止|空き枠は詳細要確認/u.test(`${fields.center_status} ${fields.recruitment_status}`)) {
    assert.equal(fields.eligibility_currently_applicable, false, municipality);
  }
  if (fields.eligibility_currently_applicable) {
    assert.ok(!fields.activity_end_date || fields.activity_end_date >= data.meta.reference_date, municipality);
  }
}
for (const s of data.sources) assert.match(s.url, /^https?:\/\//u);
const accepting = data.centers.filter((row) => /^募集中|^募集受付中/u.test(row.recruitment_status) && row.eligibility_currently_applicable !== false);
console.log(JSON.stringify({ status: "PASS", reference_at: data.meta.reference_at, currentlyAccepting: accepting.map((row) => row.municipality), centers: centers.size, sources: data.sources.length }));
