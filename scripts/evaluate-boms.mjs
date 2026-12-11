#!/usr/bin/env node

import { readFile, writeFile } from "node:fs/promises";
import { performance } from "node:perf_hooks";
import { classifyFindings, parseBom } from "../src/lib/bomproof.ts";

const [declaredPath, observedPath, reportPath] = process.argv.slice(2);
if (!declaredPath || !observedPath || !reportPath) {
  console.error("Usage: node --experimental-strip-types scripts/evaluate-boms.mjs <declared.cdx.json> <observed.cdx.json> <report.json>");
  process.exit(2);
}

const started = performance.now();
const [declaredJson, observedJson] = await Promise.all([
  readFile(declaredPath, "utf8").then(JSON.parse),
  readFile(observedPath, "utf8").then(JSON.parse),
]);
const declaredAll = parseBom(declaredJson, "declared");
const observedAll = parseBom(observedJson, "observed");
const declared = declaredAll.filter((record) => record.type.toLowerCase() !== "file");
const observed = observedAll.filter((record) => record.type.toLowerCase() !== "file");
const findings = classifyFindings(declared, observed);
const counts = Object.fromEntries(["matched", "version-conflict", "missing-from-declaration", "declared-only", "needs-review"]
  .map((kind) => [kind, findings.filter((finding) => finding.kind === kind).length]));
const withEvidence = observed.filter((record) => record.evidence.length > 0).length;
const withFiles = observed.filter((record) => record.files.length > 0).length;
const withPurl = observed.filter((record) => record.purl.length > 0).length;
const declaredStructuredIds = declared.filter((record) => record.purl || record.cpe || record.hashes.length).length;
const observedStructuredIds = observed.filter((record) => record.purl || record.cpe || record.hashes.length).length;
const normalizeName = (name) => name.trim().toLowerCase().replace(/\s+/g, " ");
const exactNameVersionCandidatePairs = observed.reduce((total, record) => total + declared.filter((candidate) =>
  normalizeName(candidate.name) === normalizeName(record.name)
  && candidate.version !== "Version unknown"
  && candidate.version === record.version).length, 0);
const elapsedMs = Math.round(performance.now() - started);

const report = {
  study: "single-public-release-case-study",
  generatedAt: new Date().toISOString(),
  inputs: { declaredPath, observedPath },
  counts: {
    declared: declared.length,
    observed: observed.length,
    excludedFileRecords: (declaredAll.length - declared.length) + (observedAll.length - observed.length),
    naiveExactNameAndVersionCandidatePairs: exactNameVersionCandidatePairs,
    findings: findings.length,
    ...counts,
  },
  observedEvidenceCoverage: {
    recordsWithAnyEvidence: withEvidence,
    recordsWithAnyEvidencePercent: observed.length ? Number((100 * withEvidence / observed.length).toFixed(1)) : 0,
    recordsWithArtifactLocation: withFiles,
    recordsWithPurl: withPurl,
    recordsWithStructuredIdentity: observedStructuredIds,
    declaredRecordsWithStructuredIdentity: declaredStructuredIds,
  },
  runtime: { comparisonMs: elapsedMs },
  limitations: [
    "This is one public OpenWrt release case study, not a representative firmware benchmark.",
    "The vendor BOM is a reference declaration, not a complete ground-truth label for every statically linked or generated file.",
    "A not-observed result reflects this scanner run and its extraction scope; it does not establish component absence.",
    "The matcher is evaluated as a review aid; these counts do not estimate general precision or recall.",
    "File-only records are counted and excluded because a file path entry is not comparable to a supplier package declaration.",
  ],
};

await writeFile(reportPath, `${JSON.stringify(report, null, 2)}\n`);
console.log(JSON.stringify(report, null, 2));
