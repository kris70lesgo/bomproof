"use client";

import { useMemo, useState } from "react";
import { LockKeyhole, ScanSearch } from "lucide-react";
import { ResearchPage } from "./research-page";
import { IllosUploadDropzone } from "@/components/ui/illos-upload-dropzone";
import { demoObservedBom, parseBom, type BomRecord } from "@/lib/bomproof";
import s from "./audit-tools.module.css";

type Family = "All families" | "Software" | "Crypto related" | "AI models" | "Files";

function isCryptoRelated(record: BomRecord) {
  if (record.type.toLowerCase() === "cryptographic-asset" || record.cryptoProperties) return true;
  if (record.type.toLowerCase() === "file") return false;
  return /crypto|ssl|tls|mbedtls|openssl|wolfssl|gnutls|libgcrypt|libsodium|nettle/i.test(`${record.name} ${record.purl} ${record.cpe}`);
}

function family(record: BomRecord): Exclude<Family, "All families"> {
  if (record.type.toLowerCase() === "file") return "Files";
  if (record.type.toLowerCase() === "machine-learning-model" || record.type.toLowerCase() === "ml-model") return "AI models";
  if (isCryptoRelated(record)) return "Crypto related";
  return "Software";
}

export function BomExplorer() {
  const [records, setRecords] = useState<BomRecord[]>([]);
  const [filename, setFilename] = useState("");
  const [query, setQuery] = useState("");
  const [type, setType] = useState<Family>("All families");
  const [selected, setSelected] = useState<BomRecord | null>(null);
  const [error, setError] = useState("");
  const [version, setVersion] = useState("");
  const [page, setPage] = useState(0);

  const filtered = useMemo(() => records.filter((record) =>
    (type === "All families" || family(record) === type) &&
    `${record.name} ${record.version} ${record.purl} ${record.cpe} ${record.files.join(" ")} ${record.evidence.join(" ")} ${record.licenses?.join(" ") ?? ""}`.toLowerCase().includes(query.toLowerCase()),
  ), [records, query, type]);

  function setInventory(parsed: BomRecord[], name: string, specVersion: string, familyFilter: Family = "All families") {
    if (!parsed.length) throw new Error("No named components were found in this BOM.");
    setRecords(parsed);
    setFilename(name);
    setVersion(specVersion);
    setSelected(parsed.find((record) => record.name.toLowerCase() === "mbedtls" && record.evidence.length > 0) ?? parsed.find((record) => /mbedtls/i.test(`${record.name} ${record.purl}`) && (record.evidence.length > 0 || record.files.length > 0)) ?? parsed.find((record) => /mbedtls/i.test(`${record.name} ${record.purl}`)) ?? null);
    setError("");
    setPage(0);
    setQuery("");
    setType(familyFilter);
  }

  async function load(file: File) {
    setError("");
    try {
      if (file.size > 20_000_000) throw new Error("Choose a CycloneDX JSON file smaller than 20 MB.");
      const input = JSON.parse(await file.text()) as { specVersion?: string };
      setInventory(parseBom(input, "observed"), file.name, String(input.specVersion || "Unknown"));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not read this BOM.");
    }
  }

  async function loadOpenWrtCrypto() {
    setError("");
    try {
      const response = await fetch("/samples/openwrt-24.10.4-observed-bom.cdx.json");
      if (!response.ok) throw new Error("Could not load the bundled OpenWrt scan.");
      const input = await response.json() as { specVersion?: string };
      setInventory(parseBom(input, "observed"), "OpenWrt 24.10.4 firmware scan", String(input.specVersion || "Unknown"), "Crypto related");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not load the public scan.");
    }
  }

  function loadIllustrative() {
    setInventory(parseBom(demoObservedBom, "observed"), "Illustrative sample inventory", "1.6");
  }

  const cryptoCount = records.filter(isCryptoRelated).length;
  const withoutVersion = records.filter((record) => record.version === "Version unknown").length;
  const withoutIdentifier = records.filter((record) => !record.purl && !record.cpe).length;
  const withEvidence = records.filter((record) => record.evidence.length || record.files.length).length;

  return (
    <ResearchPage title="BOM Explorer" intro="Inspect component identity, scanner evidence, source paths, and supplier metadata from a CycloneDX inventory.">
      <section className="research-panel">
        <IllosUploadDropzone title="Inspect a BOM" description="Drop one CycloneDX JSON file. It is read in this browser." buttonLabel="Browse inventory" accept=".json,application/json" multiple={false} onFiles={(files) => { if (files[0]) void load(files[0]); }} />
        <div className={s.toolbar}>
          <button className={`${s.button} ${s.secondary}`} onClick={() => void loadOpenWrtCrypto()}><LockKeyhole size={15} /> Load OpenWrt crypto evidence</button>
          <button className={`${s.button} ${s.secondary}`} onClick={loadIllustrative}>Load illustrative sample</button>
          <span>{filename ? `${filename} · CycloneDX ${version}` : "No inventory loaded"}</span>
        </div>
        <p>The OpenWrt case is a real public firmware scan. “Crypto related” identifies package names such as mbedTLS and crypto modules; it does not prove runtime use or assess configuration. The illustrative sample is synthetic.</p>
        {error && <p role="alert" className={s.error}>{error}</p>}
      </section>

      {records.length > 0 && <>
        <div className={s.metrics}>
          {[["Inventory records", records.length], ["Crypto related", cryptoCount], ["Without a version", withoutVersion], ["Without PURL or CPE", withoutIdentifier], ["With evidence or paths", withEvidence]].map(([label, count]) => <div key={label} className={s.metric}><strong>{count}</strong><span>{label}</span></div>)}
        </div>
        <section className="research-panel">
          <p>Inventory counts describe what the BOM contains. Missing identifiers can be expected for some components and are not vulnerability findings.</p>
          <div className={s.toolbar}>
            <input aria-label="Search inventory" className={s.input} placeholder="Search names, IDs, evidence, licenses, or file paths" value={query} onChange={(event) => { setQuery(event.target.value); setPage(0); setSelected(null); }} />
            <select aria-label="Inventory family" className={s.select} value={type} onChange={(event) => { setType(event.target.value as Family); setPage(0); setSelected(null); }}>
              {["All families", "Software", "Crypto related", "AI models", "Files"].map((option) => <option key={option}>{option}</option>)}
            </select>
          </div>
          <div className={s.explorerWorkspace}><div className={s.explorerList}><div className={s.tableWrap}><table className={s.table}><thead><tr><th>Component</th><th>Family</th><th>Version</th><th>Identity</th><th>Evidence</th></tr></thead>
            <tbody>{filtered.slice(page * 50, page * 50 + 50).map((record, index) => <tr key={`${record.id}-${index}`} className={selected?.id === record.id ? s.selectedRow : ""}>
              <td><button className={s.componentSelect} onClick={() => setSelected(record)}><b>{record.name}</b><small>{record.type}</small></button></td>
              <td><span className={s.pill}>{family(record)}</span></td>
              <td>{record.version}</td>
              <td className={s.identityCell}>{record.purl || record.cpe || "Not supplied"}</td>
              <td><button className={`${s.button} ${s.secondary}`} onClick={() => setSelected(record)} aria-label={`Inspect ${record.name}`}><ScanSearch size={14} /> Inspect</button></td>
            </tr>)}</tbody></table></div>
          {!filtered.length && <p className={s.empty}>No components match these filters.</p>}
          <div className={s.toolbar}><span>{filtered.length} components · page {page + 1} of {Math.max(1, Math.ceil(filtered.length / 50))}</span><button className={`${s.button} ${s.secondary}`} disabled={page === 0} onClick={() => setPage((current) => current - 1)}>Previous</button><button className={`${s.button} ${s.secondary}`} disabled={(page + 1) * 50 >= filtered.length} onClick={() => setPage((current) => current + 1)}>Next</button></div>

          </div>
          {selected && <article className={s.detail}>
            <div className={s.detailHeading}><div><span className={s.detailEyebrow}>{family(selected)} · {selected.source} inventory</span><h2>{selected.name}</h2></div><span className={s.pill}>{selected.type}</span></div>
            {selected.description && <p className={s.detailDescription}>{selected.description}</p>}
            <dl className={s.detailGrid}>
              <div><dt>Version</dt><dd>{selected.version}</dd></div>
              <div><dt>Package URL</dt><dd>{selected.purl || "Not supplied"}</dd></div>
              <div><dt>CPE</dt><dd>{selected.cpe || "Not supplied"}</dd></div>
              <div><dt>Publisher / supplier</dt><dd>{selected.publisher || selected.supplier || "Not supplied"}</dd></div>
              <div><dt>License</dt><dd>{selected.licenses?.join(", ") || "Not supplied"}</dd></div>
              <div><dt>Record reference</dt><dd>{selected.id}</dd></div>
            </dl>
            {selected.evidence.length > 0 && <div className={s.detailSection}><h3>Scanner evidence</h3><ul>{selected.evidence.map((item) => <li key={item}>{item}</li>)}</ul></div>}
            {selected.files.length > 0 && <div className={s.detailSection}><h3>Observed locations</h3><ul>{selected.files.map((path) => <li key={path}><code>{path}</code></li>)}</ul></div>}
            {selected.hashes.length > 0 && <div className={s.detailSection}><h3>Hashes</h3><ul>{selected.hashes.map((hash) => <li key={`${hash.alg}-${hash.content}`}><code>{hash.alg}: {hash.content}</code></li>)}</ul></div>}
            {selected.cryptoProperties && <div className={s.detailSection}><h3>CycloneDX cryptographic properties</h3><pre>{JSON.stringify(selected.cryptoProperties, null, 2)}</pre></div>}
            {Boolean(selected.properties?.length) && <details className={s.rawProperties}><summary>Show all {selected.properties!.length} BOM properties</summary><dl>{selected.properties!.map((property, index) => <div key={`${property.name}-${index}`}><dt>{property.name}</dt><dd>{property.value}</dd></div>)}</dl></details>}
          </article>}
          </div>
        </section>
      </>}
    </ResearchPage>
  );
}
