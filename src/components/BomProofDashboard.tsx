"use client";

import { usePathname, useRouter } from "next/navigation";
import { BomExplorer } from "@/components/dashboard/bom-explorer";
import { AuditHistory } from "@/components/dashboard/audit-history";
import { saveAudit, type SavedAudit } from "@/lib/audit-history";
import toolStyles from "@/components/dashboard/audit-tools.module.css";
import { useMemo, useState, type ReactNode } from "react";
import {
  ArrowDownToLine,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  CircleHelp,
  FileArchive,
  FileCheck2,
  FileJson2,
  Fingerprint,
  LockKeyhole,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import {
  classifyFindings,
  demoDeclaredBom,
  demoObservedBom,
  demoScanScope,
  parseBom,
  parseAuditBom,
  type AuditFinding,
  type BomRecord,
  type FindingKind,
} from "@/lib/bomproof";
import styles from "@/app/bomproof/bomproof.module.css";
import { FinanceDashboardLayout } from "@/components/ui/finance-dashboard-layout";
import { IllosUploadDropzone } from "@/components/ui/illos-upload-dropzone";

type Family = "all" | "software" | "crypto" | "ai";
type Status = "all" | FindingKind;

const FAMILY_LABELS: Record<Family, string> = {
  all: "All findings",
  software: "Software",
  crypto: "Crypto related",
  ai: "AI models",
};

const STATUS_LABELS: Record<Status, string> = {
  all: "All statuses",
  matched: "Matched",
  "version-conflict": "Version conflict",
  "missing-from-declaration": "Missing from BOM",
  "declared-only": "Not observed",
  "needs-review": "Needs review",
};

function familyOf(record: BomRecord | undefined): Family {
  const type = record?.type.toLowerCase();
  if (type === "cryptographic-asset" || isCryptoRelated(record)) return "crypto";
  if (type === "machine-learning-model" || type === "ml-model") return "ai";
  return "software";
}

function isCryptoRelated(record: BomRecord | undefined): boolean {
  if (!record) return false;
  if (record.cryptoProperties) return true;
  if (record.type.toLowerCase() === "file") return false;
  return /crypto|ssl|tls|mbedtls|openssl|wolfssl|gnutls|libgcrypt|libsodium|nettle/i.test(`${record.name} ${record.purl} ${record.cpe}`);
}

function iconFor(kind: FindingKind) {
  if (kind === "matched") return <CheckCircle2 size={16} />;
  if (kind === "version-conflict" || kind === "needs-review") return <ShieldAlert size={16} />;
  if (kind === "missing-from-declaration") return <FileCheck2 size={16} />;
  return <CircleHelp size={16} />;
}

function nameFor(finding: AuditFinding) {
  return finding.observed?.name ?? finding.declared?.name ?? "Unnamed component";
}

function versionLine(finding: AuditFinding) {
  if (finding.declared && finding.observed && finding.declared.version !== finding.observed.version) {
    return `${finding.declared?.version ?? "?"} → ${finding.observed?.version ?? "?"}`;
  }
  return finding.observed?.version ?? finding.declared?.version ?? "Version unknown";
}

function recordFor(finding: AuditFinding) {
  return finding.observed ?? finding.declared;
}

function reportObject(findings: AuditFinding[], scope: typeof demoScanScope, totals: { declared: number; observed: number }) {
  return {
    tool: "BOMProof",
    reportVersion: 1,
    generatedAt: new Date().toISOString(),
    interpretation: "A missing observation is not proof that a declared item is absent; review scan coverage and evidence.",
    scanScope: scope,
    totals,
    findings: findings.map((finding) => ({
      status: finding.kind,
      component: nameFor(finding),
      declaredVersion: finding.declared?.version ?? null,
      observedVersion: finding.observed?.version ?? null,
      purl: finding.observed?.purl || finding.declared?.purl || null,
      candidateDeclarations: finding.candidates?.map((candidate) => ({
        name: candidate.name,
        version: candidate.version,
        purl: candidate.purl || null,
        cpe: candidate.cpe || null,
      })) ?? [],
      evidence: finding.observed?.evidence ?? [],
      evidenceGrade: finding.observed?.evidenceGrade || null,
      detail: finding.detail,
    })),
  };
}

export default function BomProofDashboard() {
  const pathname = usePathname();
  const router = useRouter();
  const view = pathname.split("/")[2] || "overview";
  const [isDemo, setIsDemo] = useState(true);
  const [snapshotName,setSnapshotName] = useState("");
  const [saveMessage,setSaveMessage] = useState("");
  const [findings, setFindings] = useState<AuditFinding[]>(() => classifyFindings(
    parseBom(demoDeclaredBom, "declared"),
    parseBom(demoObservedBom, "observed"),
  ));
  const [componentTotals, setComponentTotals] = useState({ declared: 6, observed: 5 });
  const [scope, setScope] = useState(demoScanScope);
  const [declaredFile, setDeclaredFile] = useState<File | null>(null);
  const [observedFile, setObservedFile] = useState<File | null>(null);
  const [family, setFamily] = useState<Family>("all");
  const [status, setStatus] = useState<Status>("all");
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("Illustrative demo data is loaded. These records are synthetic; use the public OpenWrt case or upload CycloneDX files for a real comparison.");
  const [dropzoneKey, setDropzoneKey] = useState(0);

  const matchedCount = useMemo(() => findings.filter((row) => row.kind === "matched").length, [findings]);
  const missingCount = useMemo(() => findings.filter((row) => row.kind === "missing-from-declaration").length, [findings]);
  const conflictCount = useMemo(() => findings.filter((row) => row.kind === "version-conflict").length, [findings]);
  const declaredOnlyCount = useMemo(() => findings.filter((row) => row.kind === "declared-only").length, [findings]);
  const reviewCount = useMemo(() => findings.filter((row) => row.kind === "needs-review").length, [findings]);
  const selectedFinding = findings.find((finding) => finding.id === selected) ?? findings[0];

  const visibleFindings = useMemo(() => findings.filter((finding) => {
    const record = recordFor(finding);
    const familyMatch = family === "all" || familyOf(record) === family;
    const statusMatch = status === "all" || finding.kind === status;
    const text = `${nameFor(finding)} ${versionLine(finding)} ${record?.purl ?? ""}`.toLowerCase();
    return familyMatch && statusMatch && text.includes(query.toLowerCase());
  }), [findings, family, status, query]);

  function loadDemo() {
    setIsDemo(true);
    setSaveMessage("");
    setSnapshotName("");
    const left = parseBom(demoDeclaredBom, "declared");
    const right = parseBom(demoObservedBom, "observed");
    const result = classifyFindings(left, right);
    setFindings(result);
    setComponentTotals({ declared: left.length, observed: right.length });
    setScope(demoScanScope);
    setDeclaredFile(null);
    setObservedFile(null);
    setDropzoneKey((current) => current + 1);
    setSelected(result[0]?.id ?? null);
    setFamily("all");
    setStatus("all");
    setQuery("");
    setError("");
    setNotice("Illustrative demo data loaded. These synthetic records show a version conflict, an undeclared component, and a scan-scope warning.");
  }

  async function loadOpenWrtCase(version: "24.10.4" | "25.12.0") {
    setError("");
    try {
      const [declaredResponse, observedResponse] = await Promise.all([
        fetch(`/samples/openwrt-${version}-vendor.bom.cdx.json`),
        fetch(`/samples/openwrt-${version}-observed-bom.cdx.json`),
      ]);
      if (!declaredResponse.ok || !observedResponse.ok) throw new Error("The bundled OpenWrt sample files could not be loaded.");
      const [declaredJson, observedJson] = await Promise.all([declaredResponse.json(), observedResponse.json()]);
      const declaredAudit = parseAuditBom(declaredJson, "declared");
      const observedAudit = parseAuditBom(observedJson, "observed");
      if (!declaredAudit.records.length || !observedAudit.records.length) throw new Error("The public OpenWrt sample did not contain comparable components.");
      const result = classifyFindings(declaredAudit.records, observedAudit.records);
      setFindings(result);
      setComponentTotals({ declared: declaredAudit.records.length, observed: observedAudit.records.length });
      setScope({ ...readScanScope(observedJson), excludedFileRecords: declaredAudit.excludedFileRecords + observedAudit.excludedFileRecords });
      setDeclaredFile(null);
      setObservedFile(null);
      setIsDemo(false);
      setDropzoneKey((current) => current + 1);
      setSelected(result[0]?.id ?? null);
      setFamily("all");
      setStatus("all");
      setQuery("");
      setSaveMessage("");
      setSnapshotName(`OpenWrt ${version} x86/64 case study`);
      setNotice(`Public case study loaded: OpenWrt ${version} x86/64. ${declaredAudit.excludedFileRecords + observedAudit.excludedFileRecords} file-level records were excluded from package matching; the source BOM and firmware scan have different coverage.`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not load the public OpenWrt sample.");
    }
  }

  async function runAudit() {
    setError("");
    if (!declaredFile || !observedFile) {
      setError("Choose both the vendor-declared BOM and the firmware-derived BOM.");
      return;
    }
    if (declaredFile.size > 20_000_000 || observedFile.size > 20_000_000) {
      setError("Each BOM must be smaller than 20 MB.");
      return;
    }
    try {
      const [declaredJson, observedJson] = await Promise.all([
        declaredFile.text().then((text) => JSON.parse(text) as unknown),
        observedFile.text().then((text) => JSON.parse(text) as unknown),
      ]);
      const declaredAudit = parseAuditBom(declaredJson, "declared");
      const observedAudit = parseAuditBom(observedJson, "observed");
      const left = declaredAudit.records;
      const right = observedAudit.records;
      if (!left.length || !right.length) throw new Error("Both BOMs must contain at least one named component.");
      const result = classifyFindings(left, right);
      setFindings(result);
      setComponentTotals({ declared: left.length, observed: right.length });
      setSelected(result[0]?.id ?? null);
      setScope({ ...readScanScope(observedJson), excludedFileRecords: declaredAudit.excludedFileRecords + observedAudit.excludedFileRecords });
      const excluded = declaredAudit.excludedFileRecords + observedAudit.excludedFileRecords;
      setNotice(`Audit complete. ${excluded} file-level entries were excluded from package matching. Files were read locally in this browser; no BOM data was uploaded.`);
      setIsDemo(false);
      setSaveMessage("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not read these BOM files.");
    }
  }

  function exportReport() {
    const blob = new Blob([JSON.stringify(reportObject(findings, scope, componentTotals), null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "bomproof-audit.json";
    document.body.appendChild(link);
    link.click();
    window.setTimeout(() => {
      URL.revokeObjectURL(url);
      link.remove();
    }, 1000);
  }

  // The firmware scanner records these as CycloneDX properties on the root firmware component.
  function readScanScope(input: unknown) {
    const root = input as { metadata?: { component?: { properties?: Array<{ name?: string; value?: string }> } } };
    const properties = new Map((root.metadata?.component?.properties ?? []).map((item) => [item.name ?? "", item.value ?? ""]));
    const unknown = properties.get("bomlens:firmware:unknown-top-level-percent");
    const encrypted = properties.get("bomlens:firmware:encrypted-regions");
    return {
      unknownBytesPercent: unknown ? `${unknown}%` : "Not reported",
      encryptedRegions: encrypted ? `${encrypted} region${encrypted === "1" ? "" : "s"}` : "Not reported",
      excludedFileRecords: 0,
    };
  }

  const counts = {
    software: findings.filter((finding) => familyOf(recordFor(finding)) === "software").length,
    crypto: findings.filter((finding) => familyOf(recordFor(finding)) === "crypto").length,
    ai: findings.filter((finding) => familyOf(recordFor(finding)) === "ai").length,
  };

  function saveSnapshot() {
    try {
      const name = snapshotName.trim() || (isDemo ? "Demo audit" : declaredFile?.name || "Firmware audit");
      saveAudit({id: crypto.randomUUID(), name, savedAt: new Date().toISOString(), demo:isDemo, findings, scope, totals: componentTotals});
      setSaveMessage(`Saved “${name}” in Audit History.`);
    } catch (cause) {setSaveMessage(cause instanceof Error ? cause.message : "Could not save snapshot.");}
  }
  function openSnapshot(audit: SavedAudit) {
    setFindings(audit.findings);setScope({ ...demoScanScope, ...audit.scope, excludedFileRecords: audit.scope.excludedFileRecords ?? 0 });setIsDemo(audit.demo);
    setComponentTotals(audit.totals ?? { declared: new Set(audit.findings.flatMap(f => f.declared ? [f.declared.id] : [])).size, observed: new Set(audit.findings.flatMap(f => f.observed ? [f.observed.id] : [])).size });
    setDeclaredFile(null);setObservedFile(null);setDropzoneKey(k=>k+1);
    setSelected(null);setFamily("all");setStatus("all");setQuery("");setError("");setSaveMessage("");
    setSnapshotName(audit.name);setNotice(`Opened saved audit: ${audit.name}.`);
    router.push("/bomproof");
  }
  return (
    <FinanceDashboardLayout>
      {view === "explorer" && <BomExplorer />}
      {view === "history" && <AuditHistory onOpen={openSnapshot} />}
      <main className={styles.app} id="audit" hidden={view === "explorer" || view === "history"}>
        <header className={styles.topbar}>
          <div className={styles.breadcrumb}>WORKSPACE <span>/</span> Firmware audit</div>
          <div className={styles.topActions}>
            <span className={styles.localMode}><LockKeyhole size={13} /> LOCAL ANALYSIS</span>
            <span className={styles.versionTag}><span /> {isDemo ? "ILLUSTRATIVE DATA" : declaredFile || observedFile ? "UPLOADED BOMS" : "PUBLIC CASE STUDY"}</span>
            <button className={styles.iconButton} onClick={loadDemo} aria-label="Reload illustrative demo"><Sparkles size={16} /></button>
          </div>
        </header>

        <div className={styles.content}>
          <section className={styles.headingBlock}>
            <div className={styles.eyebrow}>EVIDENCE-AWARE BOM VERIFICATION</div>
            <div className={styles.titleRow}>
              <div>
                <h1>Firmware BOM audit</h1>
                <p>Compare what the vendor declared with what a firmware scan actually found.</p>
              </div>
              <button className={styles.exportButton} onClick={exportReport}>
                <ArrowDownToLine size={16} /> Export report
              </button>
            </div>
          </section>

          <section className={styles.uploadPanel} id="compare" aria-label="Upload BOM files">
            <div className={styles.uploadIntro}>
              <div className={styles.uploadIcon}><FileArchive size={19} /></div>
              <div><h2>Start with two CycloneDX files</h2><p>Generate the firmware BOM with BomLens or EMBA, then compare it with the supplier’s declared BOM.</p></div>
            </div>
            <div className={styles.uploadGrid}>
              <IllosUploadDropzone
                key={`declared-${dropzoneKey}`}
                title="Vendor-declared BOM"
                description="Drop the supplier’s CycloneDX JSON file here, or browse."
                buttonLabel={declaredFile ? "Replace vendor BOM" : "Browse vendor BOM"}
                accept=".json,application/json"
                multiple={false}
                onFiles={(files) => {
                  setDeclaredFile(files[0] ?? null);
                  setError("");
                }}
                className={styles.bomDropzone}
              />
              <div className={styles.flowArrow}><ArrowRight size={16} /></div>
              <IllosUploadDropzone
                key={`observed-${dropzoneKey}`}
                title="Firmware-derived BOM"
                description="Drop the firmware scanner’s CycloneDX JSON output here."
                buttonLabel={observedFile ? "Replace firmware BOM" : "Browse firmware BOM"}
                accept=".json,application/json"
                multiple={false}
                onFiles={(files) => {
                  setObservedFile(files[0] ?? null);
                  setError("");
                }}
                className={styles.bomDropzone}
              />
              <button className={styles.runButton} onClick={runAudit}><ShieldCheck size={16} /> Run audit</button>
            </div>
            <div className={styles.uploadFooter}>
              <span><LockKeyhole size={13} /> Files are parsed locally. Nothing is sent to a server.</span>
              <button onClick={() => void loadOpenWrtCase("24.10.4")}><Sparkles size={13} /> Load OpenWrt 24.10.4 case</button>
              <button onClick={() => void loadOpenWrtCase("25.12.0")}><Sparkles size={13} /> Load OpenWrt 25.12.0 case</button>
              <button onClick={loadDemo}>Load illustrative demo</button>
            </div>
            {error && <div className={styles.errorBox} role="alert"><X size={15} /> {error}</div>}
          </section>

          <div className={toolStyles.toolbar}>
            <input className={toolStyles.input} aria-label="Snapshot name" placeholder="Name this audit snapshot" maxLength={120} value={snapshotName} onChange={e=>setSnapshotName(e.target.value)} />
            <button className={toolStyles.button} onClick={saveSnapshot}>Save snapshot</button>
          </div>
          {saveMessage && <p role="status" className={styles.notice}>{saveMessage}</p>}
          <div className={styles.notice} role="status"><Check size={14} /> {notice}</div>

          <section className={styles.statsGrid} aria-label="Audit summary">
            <Stat label="Declared components" value={componentTotals.declared} sub="From supplier BOM" icon={<FileJson2 size={17} />} color="lime" />
            <Stat label="Observed components" value={componentTotals.observed} sub="From firmware scan" icon={<Fingerprint size={17} />} color="teal" />
            <Stat label="Version conflicts" value={conflictCount} sub="Declared and observed differ" icon={<ShieldAlert size={17} />} color="amber" />
            <Stat label="Missing from BOM" value={missingCount} sub="Observed in firmware only" icon={<FileCheck2 size={17} />} color="rose" />
            <Stat label="Needs review" value={reviewCount} sub="Identity or version uncertain" icon={<CircleHelp size={17} />} color="teal" />
          </section>

          <section className={styles.signalGrid} id="coverage" aria-label="Verification and scan coverage">
            <article className={`${styles.signalPanel} ${styles.signalPanelPrimary}`}>
              <div className={styles.signalHeading}><span>VERIFICATION SIGNAL</span><span className={styles.signalLive}><i /> LOCAL RESULT</span></div>
              <div className={styles.signalMetric}><strong>{matchedCount === 0 && reviewCount > 0 ? reviewCount : `${findings.length ? Math.round((matchedCount / findings.length) * 100) : 0}%`}</strong><span>{matchedCount === 0 && reviewCount > 0 ? <>components need human review<br />because identity is uncertain</> : <>exact component matches<br />across both inventories</>}</span></div>
              {matchedCount === 0 && reviewCount > 0 && <p className={styles.signalCaption}>No component met the current evidence threshold for a verified match.</p>}
              <div className={styles.signalTrack} role="img" aria-label={`${matchedCount} matched, ${conflictCount} version conflicts, ${missingCount} missing from declaration, ${declaredOnlyCount} not observed, ${reviewCount} need review`}>
                <span className={styles.trackMatch} style={{ width: `${findings.length ? (matchedCount / findings.length) * 100 : 0}%` }} />
                <span className={styles.trackConflict} style={{ width: `${findings.length ? (conflictCount / findings.length) * 100 : 0}%` }} />
                <span className={styles.trackMissing} style={{ width: `${findings.length ? (missingCount / findings.length) * 100 : 0}%` }} />
                <span className={styles.trackDeclared} style={{ width: `${findings.length ? (declaredOnlyCount / findings.length) * 100 : 0}%` }} />
                <span className={styles.trackReview} style={{ width: `${findings.length ? (reviewCount / findings.length) * 100 : 0}%` }} />
              </div>
              <div className={styles.signalLegend}>
                <span><i className={styles.legendMatch} /> Matched <b>{matchedCount}</b></span>
                <span><i className={styles.legendConflict} /> Conflict <b>{conflictCount}</b></span>
                <span><i className={styles.legendMissing} /> Missing <b>{missingCount}</b></span>
                <span><i className={styles.legendDeclared} /> Not observed <b>{declaredOnlyCount}</b></span>
                <span><i className={styles.legendReview} /> Needs review <b>{reviewCount}</b></span>
              </div>
            </article>
            <article className={`${styles.signalPanel} ${styles.coveragePanel}`}>
              <div className={styles.signalHeading}><span>SCAN COVERAGE</span><span className={styles.coverageBadge}>EVIDENCE CONTEXT</span></div>
              <div className={styles.coverageMetrics}>
                <div><span>UNKNOWN BYTES</span><strong>{scope.unknownBytesPercent}</strong></div>
                <div><span>ENCRYPTED REGIONS</span><strong>{scope.encryptedRegions}</strong></div>
              </div>
              <p>Unseen components can reflect extraction gaps, encryption, or scanner limits. Review scope before calling a declaration incorrect.</p>
            </article>
          </section>

          <section className={styles.auditPanel} id="findings">
            <div className={styles.panelHeading}>
              <div><h2>Audit findings</h2><p>{matchedCount} verified matches · {reviewCount} need human review</p></div>
              <div className={styles.summaryPill}><CheckCircle2 size={14} /> {findings.length} findings</div>
            </div>
            <div className={styles.filterBar}>
              <div className={styles.tabs} role="tablist" aria-label="Filter by BOM type">
                {(["all", "software", "crypto", "ai"] as Family[]).map((item) => (
                  <button key={item} role="tab" aria-selected={family === item} onClick={() => setFamily(item)}>
                    {FAMILY_LABELS[item]} {item === "all" ? findings.length : counts[item]}
                  </button>
                ))}
              </div>
              <div className={styles.filterControls}>
                <label className={styles.searchBox}><Search size={15} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search components" /></label>
                <label className={styles.selectWrap}>
                  <span className={styles.srOnly}>Filter findings by status</span>
                  <select value={status} onChange={(event) => setStatus(event.target.value as Status)}>
                    {Object.entries(STATUS_LABELS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
                  </select><ChevronDown size={14} />
                </label>
              </div>
            </div>
            {family === "crypto" && <p className={styles.cryptoFilterNote}><LockKeyhole size={14} /> Crypto related includes CycloneDX cryptographic assets and software packages with crypto or TLS identifiers. It shows inventory presence, not proof of active use or a security defect.</p>}

            <div className={styles.findingsWorkspace}>
            <div className={styles.findingsList}><div className={styles.tableWrap}>
              <table className={styles.findingsTable}>
                <thead><tr><th>COMPONENT</th><th>BOM TYPE</th><th>DECLARED</th><th>OBSERVED</th><th>STATUS</th><th /></tr></thead>
                <tbody>
                  {visibleFindings.map((finding) => (
                    <tr key={finding.id} className={selectedFinding?.id === finding.id ? styles.rowSelected : ""} onClick={() => setSelected(finding.id)} tabIndex={0} onKeyDown={(event) => event.key === "Enter" && setSelected(finding.id)}>
                      <td><div className={styles.componentCell}><span className={styles.componentGlyph}>{familyOf(recordFor(finding)) === "crypto" ? <LockKeyhole size={15} /> : familyOf(recordFor(finding)) === "ai" ? <Sparkles size={15} /> : <FileArchive size={15} />}</span><span><b>{nameFor(finding)}</b><small>{recordFor(finding)?.purl || recordFor(finding)?.type || "No package URL"}</small></span></div></td>
                      <td><span className={styles.typeTag}>{FAMILY_LABELS[familyOf(recordFor(finding))]}</span></td>
                      <td>{finding.declared?.version ?? <span className={styles.muted}>—</span>}</td>
                      <td>{finding.observed?.version ?? <span className={styles.muted}>—</span>}</td>
                      <td><StatusBadge kind={finding.kind} /></td>
                      <td><button className={styles.rowOpen} aria-label={`View evidence for ${nameFor(finding)}`} onClick={(event) => { event.stopPropagation(); setSelected(finding.id); }}><ArrowRight size={15} /></button></td>
                    </tr>
                  ))}
                  {!visibleFindings.length && <tr><td colSpan={6} className={styles.emptyState}>No findings match these filters.</td></tr>}
                </tbody>
              </table>
            </div></div>

            {selectedFinding && <div className={styles.evidencePanel} id="evidence-detail" tabIndex={-1}>
              <div className={styles.evidenceHeading}><div><span className={styles.evidenceEyebrow}><Fingerprint size={14} /> EVIDENCE DETAIL</span><h3>{nameFor(selectedFinding)}</h3></div><StatusBadge kind={selectedFinding.kind} /></div>
              <p className={styles.evidenceSummary}>{selectedFinding.detail}</p>
              {isCryptoRelated(recordFor(selectedFinding)) && <p className={styles.cryptoContext}><LockKeyhole size={14} /> Crypto related package or asset detected in BOM metadata. This indicates inventory presence, not proof of active use, configuration quality, or a vulnerability.</p>}
              <div className={styles.evidenceColumns}>
                <EvidenceColumn title="Vendor declaration" record={selectedFinding.declared} empty={selectedFinding.candidates?.length ? "No single declaration was selected; see the candidates below." : "No matching entry in the declared BOM."} />
                <EvidenceColumn title="Firmware observation" record={selectedFinding.observed} empty="No matching component was detected by the scan." />
              </div>
              {Boolean(selectedFinding.candidates?.length) && <div className={styles.candidatePanel}>
                <h4>Candidate declarations · {selectedFinding.candidates!.length}</h4>
                <p>These entries share one or more identity signals with this observation. BOMProof leaves the match unresolved.</p>
                <ul>{selectedFinding.candidates!.map((candidate) => <li key={candidate.id}>
                  <span><b>{candidate.name}</b><small>{candidate.purl || candidate.cpe || candidate.type}</small></span>
                  <code>{candidate.version}</code>
                </li>)}</ul>
              </div>}
              <div className={styles.scopeNote}><CircleHelp size={15} /><span><b>Scan scope:</b> {scope.unknownBytesPercent} of firmware bytes are unknown; {scope.encryptedRegions} marked encrypted. {scope.excludedFileRecords ? `${scope.excludedFileRecords} file-level records excluded from package matching. ` : ""}“Not observed” needs review before it is treated as a confirmed BOM error.</span></div>
            </div>}
            </div>
          </section>

          <section className={styles.methodStrip} id="how-it-works">
            <div><span className={styles.methodIcon}><FileCheck2 size={17} /></span><b>Compare</b><small>Declared BOM vs. scanner output</small></div>
            <ArrowRight size={15} />
            <div><span className={styles.methodIcon}><Fingerprint size={17} /></span><b>Inspect evidence</b><small>Version, identifier, and file proof</small></div>
            <ArrowRight size={15} />
            <div><span className={styles.methodIcon}><ShieldCheck size={17} /></span><b>Review uncertainty</b><small>Keep scanner blind spots visible</small></div>
          </section>
          <footer className={styles.footer}>BOMProof is a research prototype. Firmware scan results are best-effort and require human review.</footer>
        </div>
      </main>
    </FinanceDashboardLayout>
  );
}

function Stat({ label, value, sub, icon, color }: { label: string; value: number; sub: string; icon: ReactNode; color: string }) {
  const colorClass = color === "lime" ? styles.statLime : color === "teal" ? styles.statTeal : color === "amber" ? styles.statAmber : styles.statRose;
  return <article className={styles.statCard}><span className={`${styles.statIcon} ${colorClass}`}>{icon}</span><div className={styles.statValue}>{value}</div><div className={styles.statLabel}>{label}</div><div className={styles.statSub}>{sub}</div></article>;
}

function StatusBadge({ kind }: { kind: FindingKind }) {
  const className = kind === "matched" ? styles.badgeMatched : kind === "version-conflict" ? styles.badgeConflict : kind === "missing-from-declaration" ? styles.badgeMissing : kind === "needs-review" ? styles.badgeConflict : styles.badgeDeclared;
  const label = kind === "missing-from-declaration" ? "Missing from BOM" : kind === "declared-only" ? "Not observed" : STATUS_LABELS[kind];
  return <span className={`${styles.statusBadge} ${className}`}>{iconFor(kind)}{label}</span>;
}

function EvidenceColumn({ title, record, empty }: { title: string; record?: BomRecord; empty: string }) {
  return <div className={styles.evidenceColumn}><h4>{title}</h4>{record ? <>
    <div className={styles.evidenceVersion}>{record.version}</div>
    <div className={styles.evidenceMeta}>{record.purl || record.cpe || "No stable identifier supplied"}</div>
    {record.description && <p className={styles.recordDescription}>{record.description}</p>}
    {(record.publisher || record.supplier) && <p className={styles.recordSupplier}>{record.publisher || record.supplier}</p>}
    {record.evidence.length > 0 ? <ul>{record.evidence.map((item) => <li key={item}><Check size={13} />{item}</li>)}</ul> : <p className={styles.muted}>{record.source === "declared" ? "Supplier-provided claim; not independent evidence." : "Scanner did not include evidence details for this item."}</p>}
    {Boolean(record.licenses?.length) && <div className={styles.recordExtra}><b>License</b><span>{record.licenses!.join(", ")}</span></div>}
    {Boolean(record.hashes.length) && <div className={styles.recordExtra}><b>Component hashes</b>{record.hashes.map((hash) => <code key={`${hash.alg}-${hash.content}`}>{hash.alg}: {hash.content}</code>)}</div>}
    {record.cryptoProperties && <div className={styles.recordExtra}><b>Cryptographic properties</b><code>{JSON.stringify(record.cryptoProperties, null, 2)}</code></div>}
    {record.files.length > 0 && <div className={styles.fileEvidence}>{record.files.map((file) => <code key={file}>{file}</code>)}</div>}
  </> : <p className={styles.muted}>{empty}</p>}</div>;
}
