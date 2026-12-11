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
  crypto: "Cryptography",
  ai: "AI models",
};

const STATUS_LABELS: Record<Status, string> = {
  all: "All statuses",
  matched: "Matched",
  "version-conflict": "Version conflict",
  "missing-from-declaration": "Missing from BOM",
  "declared-only": "Not observed",
  "needs-review": "Version unverified",
};

function familyOf(record: BomRecord | undefined): Family {
  const type = record?.type.toLowerCase();
  if (type === "cryptographic-asset") return "crypto";
  if (type === "machine-learning-model" || type === "ml-model") return "ai";
  return "software";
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
  if (finding.kind === "version-conflict") {
    return `${finding.declared?.version ?? "?"} → ${finding.observed?.version ?? "?"}`;
  }
  return finding.observed?.version ?? finding.declared?.version ?? "Version unknown";
}

function recordFor(finding: AuditFinding) {
  return finding.observed ?? finding.declared;
}

function reportObject(findings: AuditFinding[], scope: typeof demoScanScope) {
  return {
    tool: "BOMProof",
    reportVersion: 1,
    generatedAt: new Date().toISOString(),
    interpretation: "A missing observation is not proof that a declared item is absent; review scan coverage and evidence.",
    scanScope: scope,
    findings: findings.map((finding) => ({
      status: finding.kind,
      component: nameFor(finding),
      declaredVersion: finding.declared?.version ?? null,
      observedVersion: finding.observed?.version ?? null,
      purl: finding.observed?.purl || finding.declared?.purl || null,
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
  const [scope, setScope] = useState(demoScanScope);
  const [declaredFile, setDeclaredFile] = useState<File | null>(null);
  const [observedFile, setObservedFile] = useState<File | null>(null);
  const [family, setFamily] = useState<Family>("all");
  const [status, setStatus] = useState<Status>("all");
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("Demo audit loaded. Upload your own CycloneDX files to inspect a real comparison.");
  const [dropzoneKey, setDropzoneKey] = useState(0);

  const declaredCount = useMemo(() => findings.filter((row) => row.declared).length, [findings]);
  const observedCount = useMemo(() => findings.filter((row) => row.observed).length, [findings]);
  const matchedCount = useMemo(() => findings.filter((row) => row.kind === "matched").length, [findings]);
  const missingCount = useMemo(() => findings.filter((row) => row.kind === "missing-from-declaration").length, [findings]);
  const conflictCount = useMemo(() => findings.filter((row) => row.kind === "version-conflict").length, [findings]);
  const declaredOnlyCount = useMemo(() => findings.filter((row) => row.kind === "declared-only").length, [findings]);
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
    setScope(demoScanScope);
    setDeclaredFile(null);
    setObservedFile(null);
    setDropzoneKey((current) => current + 1);
    setSelected(result[0]?.id ?? null);
    setFamily("all");
    setStatus("all");
    setQuery("");
    setError("");
    setNotice("Demo audit loaded. The sample contains a version conflict, an undeclared component, and a scan-scope warning.");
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
      const left = parseBom(declaredJson, "declared");
      const right = parseBom(observedJson, "observed");
      if (!left.length || !right.length) throw new Error("Both BOMs must contain at least one named component.");
      const result = classifyFindings(left, right);
      setFindings(result);
      setSelected(result[0]?.id ?? null);
      setScope(readScanScope(observedJson));
      setNotice("Audit complete. Files were read locally in this browser; no BOM data was uploaded.");
      setIsDemo(false);
      setSaveMessage("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not read these BOM files.");
    }
  }

  function exportReport() {
    const blob = new Blob([JSON.stringify(reportObject(findings, scope), null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "bomproof-audit.json";
    link.click();
    URL.revokeObjectURL(url);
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
      saveAudit({id: crypto.randomUUID(), name, savedAt: new Date().toISOString(), demo:isDemo, findings, scope});
      setSaveMessage(`Saved “${name}” in Audit History.`);
    } catch (cause) {setSaveMessage(cause instanceof Error ? cause.message : "Could not save snapshot.");}
  }
  function openSnapshot(audit: SavedAudit) {
    setFindings(audit.findings);setScope(audit.scope);setIsDemo(audit.demo);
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
            <span className={styles.versionTag}><span /> {isDemo ? "DEMO DATA" : "UPLOADED BOMS"}</span>
            <button className={styles.iconButton} onClick={loadDemo} aria-label="Reload demo"><Sparkles size={16} /></button>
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
              <button onClick={loadDemo}><Sparkles size={13} /> Load sample audit</button>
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
            <Stat label="Declared components" value={declaredCount} sub="From supplier BOM" icon={<FileJson2 size={17} />} color="lime" />
            <Stat label="Observed components" value={observedCount} sub="From firmware scan" icon={<Fingerprint size={17} />} color="teal" />
            <Stat label="Version conflicts" value={conflictCount} sub="Declared and observed differ" icon={<ShieldAlert size={17} />} color="amber" />
            <Stat label="Missing from BOM" value={missingCount} sub="Observed in firmware only" icon={<FileCheck2 size={17} />} color="rose" />
          </section>

          <section className={styles.signalGrid} id="coverage" aria-label="Verification and scan coverage">
            <article className={`${styles.signalPanel} ${styles.signalPanelPrimary}`}>
              <div className={styles.signalHeading}><span>VERIFICATION SIGNAL</span><span className={styles.signalLive}><i /> LOCAL RESULT</span></div>
              <div className={styles.signalMetric}><strong>{findings.length ? Math.round((matchedCount / findings.length) * 100) : 0}%</strong><span>exact component matches<br />across both inventories</span></div>
              <div className={styles.signalTrack} role="img" aria-label={`${matchedCount} matched, ${conflictCount} version conflicts, ${missingCount} missing from declaration, ${declaredOnlyCount} not observed`}>
                <span className={styles.trackMatch} style={{ width: `${findings.length ? (matchedCount / findings.length) * 100 : 0}%` }} />
                <span className={styles.trackConflict} style={{ width: `${findings.length ? (conflictCount / findings.length) * 100 : 0}%` }} />
                <span className={styles.trackMissing} style={{ width: `${findings.length ? (missingCount / findings.length) * 100 : 0}%` }} />
                <span className={styles.trackDeclared} style={{ width: `${findings.length ? (declaredOnlyCount / findings.length) * 100 : 0}%` }} />
              </div>
              <div className={styles.signalLegend}>
                <span><i className={styles.legendMatch} /> Matched <b>{matchedCount}</b></span>
                <span><i className={styles.legendConflict} /> Conflict <b>{conflictCount}</b></span>
                <span><i className={styles.legendMissing} /> Missing <b>{missingCount}</b></span>
                <span><i className={styles.legendDeclared} /> Not observed <b>{declaredOnlyCount}</b></span>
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
              <div><h2>Audit findings</h2><p>{matchedCount} components match across the two files</p></div>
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

            <div className={styles.tableWrap}>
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
            </div>

            {selectedFinding && <div className={styles.evidencePanel}>
              <div className={styles.evidenceHeading}><div><span className={styles.evidenceEyebrow}><Fingerprint size={14} /> EVIDENCE DETAIL</span><h3>{nameFor(selectedFinding)}</h3></div><StatusBadge kind={selectedFinding.kind} /></div>
              <p className={styles.evidenceSummary}>{selectedFinding.detail}</p>
              <div className={styles.evidenceColumns}>
                <EvidenceColumn title="Vendor declaration" record={selectedFinding.declared} empty="No matching entry in the declared BOM." />
                <EvidenceColumn title="Firmware observation" record={selectedFinding.observed} empty="No matching component was detected by the scan." />
              </div>
              <div className={styles.scopeNote}><CircleHelp size={15} /><span><b>Scan scope:</b> {scope.unknownBytesPercent} of firmware bytes are unknown; {scope.encryptedRegions} marked encrypted. “Not observed” needs review before it is treated as a confirmed BOM error.</span></div>
            </div>}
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
    {record.evidence.length > 0 ? <ul>{record.evidence.map((item) => <li key={item}><Check size={13} />{item}</li>)}</ul> : <p className={styles.muted}>{record.source === "declared" ? "Supplier-provided claim; not independent evidence." : "Scanner did not include evidence details for this item."}</p>}
    {record.files.length > 0 && <div className={styles.fileEvidence}>{record.files.map((file) => <code key={file}>{file}</code>)}</div>}
  </> : <p className={styles.muted}>{empty}</p>}</div>;
}
