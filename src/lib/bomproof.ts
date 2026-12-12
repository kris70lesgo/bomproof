export type BomSource = "declared" | "observed";

export type BomRecord = {
  id: string;
  name: string;
  version: string;
  type: string;
  purl: string;
  cpe: string;
  evidence: string[];
  evidenceGrade: string;
  files: string[];
  hashes: Array<{ alg: string; content: string }>;
  description?: string;
  publisher?: string;
  supplier?: string;
  licenses?: string[];
  properties?: Array<{ name: string; value: string }>;
  cryptoProperties?: Record<string, unknown> | null;
  externalReferences?: Array<{ type: string; url: string }>;
  source: BomSource;
};

export type FindingKind =
  | "matched"
  | "version-conflict"
  | "missing-from-declaration"
  | "declared-only"
  | "needs-review";

export type AuditBom = { records: BomRecord[]; excludedFileRecords: number };

export type AuditFinding = {
  id: string;
  kind: FindingKind;
  declared?: BomRecord;
  observed?: BomRecord;
  candidates?: BomRecord[];
  label: string;
  detail: string;
};

type JsonObject = Record<string, unknown>;

const asObject = (value: unknown): JsonObject | null =>
  value !== null && typeof value === "object" && !Array.isArray(value)
    ? value as JsonObject
    : null;

const asText = (value: unknown): string =>
  typeof value === "string" || typeof value === "number" ? String(value) : "";

function propertyMap(component: JsonObject): Map<string, string> {
  const map = new Map<string, string>();
  if (!Array.isArray(component.properties)) return map;
  for (const raw of component.properties) {
    const property = asObject(raw);
    if (!property) continue;
    const name = asText(property.name);
    const value = asText(property.value);
    if (name && value) map.set(name, value);
  }
  return map;
}

function textFromObject(value: unknown): string {
  const object = asObject(value);
  return object ? asText(object.name) : asText(value);
}

function licenseLabels(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((entry) => {
    const item = asObject(entry);
    if (!item) return [];
    const license = asObject(item.license);
    const expression = asText(item.expression);
    const label = expression || (license ? asText(license.id) || asText(license.name) : "");
    return label ? [label] : [];
  });
}

// CycloneDX uses an evidence object; retain support for earlier scanner-specific arrays.
function evidenceEntries(component: JsonObject): JsonObject[] {
  const value = component.evidence;
  const entries = Array.isArray(value) ? value : [value];
  return entries.map(asObject).filter((item): item is JsonObject => item !== null);
}

function extractEvidence(component: JsonObject, properties: Map<string, string>): string[] {
  const notes = evidenceEntries(component).flatMap((item) => {
    const identities = Array.isArray(item.identity) ? item.identity : [item.identity];
    const sources = [item, ...identities.map(asObject).filter((entry): entry is JsonObject => entry !== null)];
    const methodLabels = sources.flatMap((identity) => {
      const methods = Array.isArray(identity.methods) ? identity.methods : [];
      return [
        asText(identity.field) ? `Identity field: ${asText(identity.field)}` : "",
        asText(identity.concludedValue) ? `Concluded value: ${asText(identity.concludedValue)}` : "",
        ...methods.flatMap((method) => {
          const entry = asObject(method);
          if (!entry) return [];
          return [asText(entry.technique), asText(entry.value),
            entry.confidence !== undefined ? `Scanner confidence: ${asText(entry.confidence)}` : ""];
        }),
      ];
    });
    const occurrences = Array.isArray(item.occurrences) ? item.occurrences : [];
    const locations = occurrences.flatMap((rawOccurrence) => {
      const occurrence = asObject(rawOccurrence);
      return occurrence && asText(occurrence.location) ? [`Found at: ${asText(occurrence.location)}`] : [];
    });
    return [...methodLabels, ...locations].filter(Boolean);
  });
  const hashes = Array.isArray(component.hashes) ? component.hashes : [];
  const hashNotes = hashes.flatMap((raw) => {
    const hash = asObject(raw);
    return hash && asText(hash.content) ? [`${asText(hash.alg) || "Component"} hash: ${asText(hash.content)}`] : [];
  });
  const mapped = [
    properties.get("bomlens:evidenceGrade") && `Evidence grade: ${properties.get("bomlens:evidenceGrade")}`,
    properties.get("bomlens:identifiedBy") && `Identified by: ${properties.get("bomlens:identifiedBy")}`,
    properties.get("bomlens:versionSource") && `Version source: ${properties.get("bomlens:versionSource")}`,
    properties.get("bomlens:elfSoname") && `ELF shared objects: ${properties.get("bomlens:elfSoname")}`,
    properties.get("bomlens:elfNeededBy") && `Referenced by ${properties.get("bomlens:elfNeededBy")} ELF object(s)`,
    properties.get("bomlens:licenseClass") && `License class: ${properties.get("bomlens:licenseClass")}`,
    properties.get("syft:package:type") && `Package ecosystem: ${properties.get("syft:package:type")}`,
  ].filter((item): item is string => Boolean(item));
  return [...new Set([...notes, ...hashNotes, ...mapped])];
}

export function parseBom(input: unknown, source: BomSource): BomRecord[] {
  const root = asObject(input);
  if (!root || asText(root.bomFormat).toLowerCase() !== "cyclonedx" || !Array.isArray(root.components)) {
    throw new Error("Expected a CycloneDX JSON BOM with a components array.");
  }

  return root.components.flatMap((raw, index) => {
    const component = asObject(raw);
    if (!component) return [];
    const name = asText(component.name).trim();
    if (!name) return [];
    const properties = propertyMap(component);
    const filePaths = [
      properties.get("bomlens:artifact"),
      ...(Array.isArray(component.properties) ? component.properties.flatMap((rawProperty) => {
        const property = asObject(rawProperty);
        const propertyName = property ? asText(property.name) : "";
        const propertyValue = property ? asText(property.value) : "";
        return propertyValue && (/^syft:location:\d+:path$/.test(propertyName) || /:artifact$/.test(propertyName)) ? [propertyValue] : [];
      }) : []),
      ...evidenceEntries(component).flatMap((rawEvidence) => {
        const item = asObject(rawEvidence);
        const occurrences = item && Array.isArray(item.occurrences) ? item.occurrences : [];
        return occurrences.flatMap((rawOccurrence) => {
          const occurrence = asObject(rawOccurrence);
          return occurrence && asText(occurrence.location) ? [asText(occurrence.location)] : [];
        });
      }),
    ].filter((item, index, all): item is string => Boolean(item) && all.indexOf(item) === index);
    const externalRefs = Array.isArray(component.externalReferences) ? component.externalReferences : [];
    const cpeRef = externalRefs.flatMap((reference) => {
      const item = asObject(reference);
      return item && asText(item.type).toLowerCase() === "cpe" ? [asText(item.url)] : [];
    })[0] ?? "";
    const cpe = asText(component.cpe) || cpeRef;

    return [{
      id: asText(component["bom-ref"]) || `${source}-${index}-${name}`,
      name,
      version: asText(component.version) || "Version unknown",
      type: asText(component.type) || "library",
      purl: asText(component.purl),
      cpe,
      evidence: source === "observed" ? extractEvidence(component, properties) : [],
      evidenceGrade: properties.get("bomlens:evidenceGrade") || "",
      files: filePaths,
      hashes: (Array.isArray(component.hashes) ? component.hashes : []).flatMap((rawHash) => {
        const hash = asObject(rawHash);
        const alg = asText(hash?.alg).trim().toUpperCase();
        const content = asText(hash?.content).trim().toLowerCase();
        return alg && content ? [{ alg, content }] : [];
      }),
      description: asText(component.description),
      publisher: asText(component.publisher),
      supplier: textFromObject(component.supplier),
      licenses: licenseLabels(component.licenses),
      properties: Array.isArray(component.properties) ? component.properties.flatMap((rawProperty) => {
        const property = asObject(rawProperty);
        const name = property ? asText(property.name) : "";
        const value = property ? asText(property.value) : "";
        return name && value ? [{ name, value }] : [];
      }) : [],
      cryptoProperties: asObject(component.cryptoProperties),
      externalReferences: Array.isArray(component.externalReferences) ? component.externalReferences.flatMap((rawReference) => {
        const reference = asObject(rawReference);
        const type = reference ? asText(reference.type) : "";
        const url = reference ? asText(reference.url) : "";
        return type || url ? [{ type, url }] : [];
      }) : [],
      source,
    }];
  });
}

// Firmware scanners may include every extracted file in the same component
// array as package records. File entries are useful in the Explorer, but they
// are not package declarations and are excluded from the cross-BOM audit.
export function parseAuditBom(input: unknown, source: BomSource): AuditBom {
  const records = parseBom(input, source);
  const fileRecords = records.filter((record) => record.type.toLowerCase() === "file");
  return {
    records: records.filter((record) => record.type.toLowerCase() !== "file"),
    excludedFileRecords: fileRecords.length,
  };
}

function withoutPurlVersion(purl: string): string {
  const at = purl.lastIndexOf("@");
  return at > purl.indexOf(":") ? purl.slice(0, at) : purl;
}

function nameKey(name: string): string {
  return name.toLowerCase().trim().replace(/\s+/g, " ");
}

function cpeProductKey(cpe: string): string {
  const fields = cpe.toLowerCase().split(":");
  // CPE 2.3: cpe:2.3:<part>:<vendor>:<product>:<version>:...
  if (fields[1] === "2.3" && fields.length >= 6) return fields.slice(0, 5).join(":");
  // Legacy CPE URI: cpe:/<part>:<vendor>:<product>:<version>:...
  if (fields[0] === "cpe" && fields.length >= 4) return fields.slice(0, 4).join(":");
  return cpe.toLowerCase();
}


function family(record: BomRecord): string {
  const type = record.type.toLowerCase();
  return type === "cryptographic-asset"
    ? "crypto"
    : type === "machine-learning-model" || type === "ml-model"
      ? "ai"
      : type === "file" ? "file" : "software";
}

function hashMatchScore(left: BomRecord, right: BomRecord): number {
  const rightHashes = new Map(right.hashes.map((hash) => [hash.alg, hash.content]));
  const common = left.hashes.filter((hash) => rightHashes.has(hash.alg));
  if (!common.length) return 0;
  return common.some((hash) => rightHashes.get(hash.alg) === hash.content) ? 4 : -1;
}

function identityScore(left: BomRecord, right: BomRecord): number {
  if (family(left) !== family(right)) return 0;
  if (left.purl && right.purl) {
    if (withoutPurlVersion(left.purl).toLowerCase() === withoutPurlVersion(right.purl).toLowerCase()) return 3;
    return nameKey(left.name) === nameKey(right.name) ? -1 : 0;
  }
  const hashScore = hashMatchScore(left, right);
  if (hashScore > 0) return hashScore;
  if (hashScore < 0) return nameKey(left.name) === nameKey(right.name) ? -1 : 0;
  const cpeLeft = left.cpe ? cpeProductKey(left.cpe) : "";
  const cpeRight = right.cpe ? cpeProductKey(right.cpe) : "";
  if (cpeLeft && cpeRight) {
    if (cpeLeft === cpeRight) return 2;
    return nameKey(left.name) === nameKey(right.name) ? -1 : 0;
  }
  return nameKey(left.name) && nameKey(left.name) === nameKey(right.name) ? 1 : 0;
}

export function classifyFindings(declared: BomRecord[], observed: BomRecord[]): AuditFinding[] {
  const findings: AuditFinding[] = [];
  const scores = observed.map((record) => declared.map((candidate) => identityScore(candidate, record)));
  const visitedObserved = new Set<number>();
  const visitedDeclared = new Set<number>();
  const candidateObserved = new Set(scores.flatMap((row, index) => row.some((score) => score !== 0) ? [index] : []));
  const candidateDeclared = new Set<number>();
  scores.forEach((row) => row.forEach((score, index) => { if (score !== 0) candidateDeclared.add(index); }));

  const classifyPair = (declaredIndex: number, observedIndex: number, score: number) => {
    const match = declared[declaredIndex];
    const record = observed[observedIndex];
    if (score < 0) {
      findings.push({ id: `conflict-${match.id}-${record.id}`, kind: "needs-review", declared: match, observed: record,
        label: "Identity conflict",
        detail: "The entries share a name but carry contradictory package identifiers or hashes; no identity match was asserted." });
      return;
    }
    const unknownVersion = match.version === "Version unknown" || record.version === "Version unknown";
    const versionConflict = !unknownVersion && match.version !== record.version;
    const nameOnlyIdentity = score === 1;
    const kind: FindingKind = unknownVersion || nameOnlyIdentity
      ? "needs-review"
      : versionConflict ? "version-conflict" : "matched";
    findings.push({ id: `pair-${match.id}-${record.id}`, kind, declared: match, observed: record,
      label: unknownVersion ? "Version unverified"
        : nameOnlyIdentity ? "Name-only identity"
          : versionConflict ? "Version conflict" : "Matched",
      detail: unknownVersion ? `Identity is a candidate match, but a version is unknown (declared: ${match.version}; observed: ${record.version}).`
        : nameOnlyIdentity ? `Names correspond but the records have no shared PURL, hash, or CPE; this candidate was not counted as verified${versionConflict ? `, and the versions differ (${match.version} vs ${record.version})` : ""}.`
          : versionConflict ? `Declared ${match.version}; firmware evidence reports ${record.version}.`
            : "The declared entry has a corresponding firmware finding with a shared structured identifier." });
  };

  // Walk connected candidate groups before assigning any pairs. This avoids
  // making a confident result depend on the order of either uploaded BOM.
  for (const start of candidateObserved) {
    if (visitedObserved.has(start)) continue;
    const groupObserved = new Set<number>();
    const groupDeclared = new Set<number>();
    const queue: Array<{ side: "observed" | "declared"; index: number }> = [{ side: "observed", index: start }];
    while (queue.length) {
      const current = queue.shift()!;
      if (current.side === "observed") {
        if (visitedObserved.has(current.index)) continue;
        visitedObserved.add(current.index);
        groupObserved.add(current.index);
        scores[current.index].forEach((score, index) => {
          if (score !== 0 && !visitedDeclared.has(index)) queue.push({ side: "declared", index });
        });
      } else {
        if (visitedDeclared.has(current.index)) continue;
        visitedDeclared.add(current.index);
        groupDeclared.add(current.index);
        scores.forEach((row, index) => {
          if (row[current.index] !== 0 && !visitedObserved.has(index)) queue.push({ side: "observed", index });
        });
      }
    }
    if (groupObserved.size === 1 && groupDeclared.size === 1) {
      const declaredIndex = [...groupDeclared][0];
      const observedIndex = [...groupObserved][0];
      classifyPair(declaredIndex, observedIndex, scores[observedIndex][declaredIndex]);
      continue;
    }
    const declaredNames = [...groupDeclared].map((index) => declared[index].name).join(", ");
    for (const observedIndex of groupObserved) {
      const record = observed[observedIndex];
      findings.push({ id: `review-${record.id}`, kind: "needs-review", observed: record,
        candidates: [...groupDeclared].map((index) => declared[index]),
        label: "Identity ambiguous",
        detail: `This observed ${family(record)} component connects to multiple candidate records (${declaredNames}); no automatic pair was selected.` });
    }
  }

  for (let index = 0; index < observed.length; index += 1) {
    if (candidateObserved.has(index)) continue;
    const record = observed[index];
    findings.push({ id: `observed-${record.id}`, kind: "missing-from-declaration", observed: record,
      label: "Missing from declaration",
      detail: `${family(record)} component found in firmware evidence but absent from the declared BOM.` });
  }

  for (let index = 0; index < declared.length; index += 1) {
    if (candidateDeclared.has(index)) continue;
    const record = declared[index];
    findings.push({ id: `declared-${record.id}`, kind: "declared-only", declared: record,
      label: "Not observed",
      detail: "Declared in the BOM but not found by the firmware scan. This may be a scan limitation; review evidence coverage before treating it as an error." });
  }

  const order: Record<FindingKind, number> = {
    "missing-from-declaration": 0,
    "version-conflict": 1,
    "declared-only": 2,
    matched: 3,
    "needs-review": 2,
  };
  return findings.sort((a, b) => order[a.kind] - order[b.kind]);
}

export const demoDeclaredBom = {
  bomFormat: "CycloneDX",
  specVersion: "1.6",
  version: 1,
  components: [
    { "bom-ref": "decl-openSSL", type: "library", name: "OpenSSL", version: "1.1.1k", purl: "pkg:generic/openssl@1.1.1k" },
    { "bom-ref": "decl-dropbear", type: "library", name: "Dropbear", version: "2020.81", purl: "pkg:generic/dropbear@2020.81" },
    { "bom-ref": "decl-busybox", type: "library", name: "BusyBox", version: "1.35.0", purl: "pkg:generic/busybox@1.35.0" },
    { "bom-ref": "decl-zlib", type: "library", name: "zlib", version: "1.2.11", purl: "pkg:generic/zlib@1.2.11" },
    { "bom-ref": "decl-cert", type: "cryptographic-asset", name: "router.local certificate", version: "", cryptoProperties: { assetType: "certificate" } },
    { "bom-ref": "decl-model", type: "machine-learning-model", name: "EdgeSmokeNet", version: "2.1", purl: "pkg:generic/edgesmokenet@2.1" },
  ],
};

export const demoObservedBom = {
  bomFormat: "CycloneDX",
  specVersion: "1.6",
  version: 1,
  metadata: {
    component: {
      type: "firmware",
      name: "Northstar Camera OS",
      version: "4.2.0",
      properties: [
        { name: "bomlens:firmware:unknown-top-level-percent", value: "8.4" },
        { name: "bomlens:firmware:encrypted-regions", value: "1" },
      ],
    },
  },
  components: [
    { "bom-ref": "obs-openSSL", type: "library", name: "OpenSSL", version: "1.1.1w", purl: "pkg:generic/openssl@1.1.1w", properties: [{ name: "bomlens:evidenceGrade", value: "high" }, { name: "bomlens:identifiedBy", value: "ELF SONAME and package metadata" }], evidence: [{ methods: [{ technique: "binary-analysis", value: "libssl.so.1.1", confidence: "high" }] }] },
    { "bom-ref": "obs-dropbear", type: "library", name: "Dropbear", version: "2020.81", purl: "pkg:generic/dropbear@2020.81", properties: [{ name: "bomlens:evidenceGrade", value: "high" }], evidence: [{ methods: [{ technique: "package-manager", value: "opkg status" }] }] },
    { "bom-ref": "obs-busybox", type: "library", name: "BusyBox", version: "1.35.0", purl: "pkg:generic/busybox@1.35.0", properties: [{ name: "bomlens:evidenceGrade", value: "medium" }, { name: "bomlens:identifiedBy", value: "version string" }] },
    { "bom-ref": "obs-key", type: "cryptographic-asset", name: "Illustrative RSA key metadata", version: "2048-bit", cryptoProperties: { assetType: "related-crypto-material", oid: "" }, evidence: [{ methods: [{ technique: "file-analysis", value: "/demo/keys/device.pem" }] }] },
    { "bom-ref": "obs-model", type: "machine-learning-model", name: "EdgeSmokeNet", version: "2.1", purl: "pkg:generic/edgesmokenet@2.1", evidence: [{ methods: [{ technique: "model-metadata", value: "/usr/share/models/smoke.onnx" }] }] },
  ],
};

export const demoScanScope = {
  unknownBytesPercent: "8.4%",
  encryptedRegions: "1 region",
  excludedFileRecords: 0,
};
