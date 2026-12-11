import { readFile } from "node:fs/promises";
import { join } from "node:path";
import test from "node:test";
import assert from "node:assert/strict";
import { classifyFindings, parseAuditBom } from "../src/lib/bomproof.ts";

const samples = [
  { version: "24.10.4", declared: 129, observed: 190, files: 487, findings: 215, review: 109, missing: 81, declaredOnly: 25 },
  { version: "25.12.0", declared: 136, observed: 193, files: 706, findings: 218, review: 118, missing: 75, declaredOnly: 25 },
];

for (const expected of samples) {
  test(`bundled OpenWrt ${expected.version} BOM pair parses and compares`, async () => {
    const base = join(process.cwd(), "public", "samples", `openwrt-${expected.version}`);
    const [declaredJson, observedJson] = await Promise.all([
      readFile(`${base}-vendor.bom.cdx.json`, "utf8").then(JSON.parse),
      readFile(`${base}-observed-bom.cdx.json`, "utf8").then(JSON.parse),
    ]);
    const declared = parseAuditBom(declaredJson, "declared");
    const observed = parseAuditBom(observedJson, "observed");
    const findings = classifyFindings(declared.records, observed.records);

    assert.equal(declared.records.length, expected.declared);
    assert.equal(observed.records.length, expected.observed);
    assert.equal(declared.excludedFileRecords + observed.excludedFileRecords, expected.files);
    assert.equal(findings.length, expected.findings);
    assert.equal(findings.filter((row) => row.kind === "matched").length, 0);
    assert.equal(findings.filter((row) => row.kind === "version-conflict").length, 0);
    assert.equal(findings.filter((row) => row.kind === "needs-review").length, expected.review);
    assert.equal(findings.filter((row) => row.kind === "missing-from-declaration").length, expected.missing);
    assert.equal(findings.filter((row) => row.kind === "declared-only").length, expected.declaredOnly);
  });
}
