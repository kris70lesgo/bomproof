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
  source: BomSource;
};

export type FindingKind =
  | "matched"
  | "version-conflict"
  | "missing-from-declaration"
  | "declared-only"
  | "needs-review";

export type AuditFinding = {
  id: string;
  kind: FindingKind;
  declared?: BomRecord;
  observed?: BomRecord;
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
      ...evidenceEntries(component).flatMap((rawEvidence) => {
        const item = asObject(rawEvidence);
        const occurrences = item && Array.isArray(item.occurrences) ? item.occurrences : [];
        return occurrences.flatMap((rawOccurrence) => {
          const occurrence = asObject(rawOccurrence);
          return occurrence && asText(occurrence.location) ? [asText(occurrence.location)] : [];
        });
      }),
    ].filter((item): item is string => Boolean(item));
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
      source,
    }];
  });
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


function matchScore(left: BomRecord, right: BomRecord): number {
  const purlLeft = left.purl ? withoutPurlVersion(left.purl).toLowerCase() : "";
  const purlRight = right.purl ? withoutPurlVersion(right.purl).toLowerCase() : "";
  if (purlLeft && purlRight) return purlLeft === purlRight ? 3 : 0;
  const cpeLeft = left.cpe ? cpeProductKey(left.cpe) : "";
  const cpeRight = right.cpe ? cpeProductKey(right.cpe) : "";
  if (cpeLeft && cpeRight) return cpeLeft === cpeRight ? 2 : 0;
  if (family(left) !== family(right)) return 0;
  return nameKey(left.name) && nameKey(left.name) === nameKey(right.name) ? 1 : 0;
}

function family(record: BomRecord): string {
  return record.type.toLowerCase() === "cryptographic-asset"
    ? "crypto"
    : record.type.toLowerCase() === "machine-learning-model" || record.type.toLowerCase() === "ml-model"
      ? "ai"
      : "software";
}

export function classifyFindings(declared: BomRecord[], observed: BomRecord[]): AuditFinding[] {
  const usedDeclared = new Set<string>();
  const findings: AuditFinding[] = [];

  for (const record of observed) {
    const candidates = declared.filter((candidate) => !usedDeclared.has(candidate.id))
      .map((candidate) => ({ candidate, score: matchScore(candidate, record) }))
      .filter((item) => item.score > 0);
    candidates.sort((a, b) => b.score - a.score
      || Number(b.candidate.version === record.version) - Number(a.candidate.version === record.version));
    const best = candidates[0];
    const tied = best ? candidates.filter(item => item.score === best.score
      && item.candidate.version === best.candidate.version) : [];
    const match = best && tied.length === 1 ? best.candidate : undefined;
    if (!match) {
      findings.push({ id: `observed-${record.id}`, kind: "missing-from-declaration", observed: record,
        label: "Missing from declaration",
        detail: candidates.length && tied.length > 1
          ? `${family(record)} component has multiple equally plausible declared matches; manual identity review is required.`
          : `${family(record)} component found in firmware evidence but absent from the declared BOM.` });
      continue;
    }
    usedDeclared.add(match.id);
    const unknownVersion = match.version === "Version unknown" || record.version === "Version unknown";
    const versionConflict = !unknownVersion && match.version !== record.version;
    const kind: FindingKind = unknownVersion ? "needs-review" : versionConflict ? "version-conflict" : "matched";
    findings.push({ id: `pair-${match.id}-${record.id}`, kind, declared: match, observed: record,
      label: unknownVersion ? "Version unverified" : versionConflict ? "Version conflict" : "Matched",
      detail: unknownVersion ? `Identity is a candidate match, but a version is unknown (declared: ${match.version}; observed: ${record.version}).`
        : versionConflict ? `Declared ${match.version}; firmware evidence reports ${record.version}.`
          : "The declared entry has a corresponding firmware finding." });
  }

  for (const record of declared) {
    if (usedDeclared.has(record.id)) continue;
    findings.push({
      id: `declared-${record.id}`,
      kind: "declared-only",
      declared: record,
      label: "Not observed",
      detail: "Declared in the BOM but not found by the firmware scan. This may be a scan limitation; review evidence coverage before treating it as an error.",
    });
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
    { "bom-ref": "obs-key", type: "cryptographic-asset", name: "Embedded RSA private key", version: "2048-bit", cryptoProperties: { assetType: "related-crypto-material", oid: "" }, evidence: [{ methods: [{ technique: "file-analysis", value: "/etc/ssl/device.key" }] }] },
    { "bom-ref": "obs-model", type: "machine-learning-model", name: "EdgeSmokeNet", version: "2.1", purl: "pkg:generic/edgesmokenet@2.1", evidence: [{ methods: [{ technique: "model-metadata", value: "/usr/share/models/smoke.onnx" }] }] },
  ],
};

export const demoScanScope = {
  unknownBytesPercent: "8.4%",
  encryptedRegions: "1 region",
};
