"use client";
import { useMemo, useState } from "react";
import { ResearchPage } from "./research-page";
import { IllosUploadDropzone } from "@/components/ui/illos-upload-dropzone";
import { demoObservedBom, parseBom, type BomRecord } from "@/lib/bomproof";
import s from "./audit-tools.module.css";
function family(record: BomRecord) { return record.type === "cryptographic-asset" ? "Cryptography" : ["machine-learning-model", "ml-model"].includes(record.type) ? "AI models" : "Software"; }
export function BomExplorer() {
 const [records,setRecords] = useState<BomRecord[]>([]);
 const [filename,setFilename] = useState("");
 const [query,setQuery] = useState(""); const [type,setType] = useState("All families");
 const [selected,setSelected] = useState<BomRecord | null>(null); const [error,setError] = useState("");
 const [version,setVersion] = useState(""); const [page,setPage] = useState(0);
 const filtered = useMemo(() => records.filter(r => (type === "All families" || family(r) === type) && `${r.name} ${r.version} ${r.purl} ${r.cpe} ${r.files.join(" ")}`.toLowerCase().includes(query.toLowerCase())),[records,query,type]);
 async function load(file: File) {
  setError("");
  try {
   if(file.size > 20_000_000) throw new Error("Choose a CycloneDX JSON file smaller than 20 MB.");
   const input = JSON.parse(await file.text());
   const parsed = parseBom(input,"observed");
   if(!parsed.length) throw new Error("No named components were found in this BOM.");
   setRecords(parsed); setFilename(file.name); setVersion(String(input.specVersion || "Unknown")); setSelected(null); setPage(0); setQuery(""); setType("All families");
  } catch(e) {setError(e instanceof Error ? e.message : "Could not read this BOM.");}
 }
 return <ResearchPage title="BOM Explorer" intro="Inspect a single CycloneDX inventory. Search component identities, review evidence, and spot incomplete inventory fields before you run an audit.">
 <section className="research-panel">
 <IllosUploadDropzone title="Inspect a BOM" description="Drop one CycloneDX JSON file. The inventory is read in this browser." buttonLabel="Browse inventory" accept=".json,application/json" multiple={false} onFiles={files => {if(files[0]) void load(files[0]);}} />
 <div className={s.toolbar}><button className={`${s.button} ${s.secondary}`} onClick={() => {const sample=parseBom(demoObservedBom,"observed");setRecords(sample);setFilename("Illustrative sample inventory");setVersion("1.6");setSelected(null);setError("");setPage(0);setQuery("");setType("All families");}}>Load illustrative sample</button><span>{filename ? `${filename} · CycloneDX ${version}` : "No inventory loaded"}</span></div>
 <p>This sample is synthetic and demonstrates the explorer controls. Use the public OpenWrt case from Firmware audit for real scanner output.</p>
 {error && <p role="alert" className={s.error}>{error}</p>}
 </section>
 {records.length > 0 && <>
 <div className={s.metrics}>{[["Components",records.length],["Without a version",records.filter(r=>r.version === "Version unknown").length],["Without PURL or CPE",records.filter(r=>!r.purl && !r.cpe).length],["With evidence or file locations",records.filter(r=>r.evidence.length || r.files.length).length]].map(([label,n])=><div key={label} className={s.metric}><strong>{n}</strong><span>{label}</span></div>)}</div>
 <section className="research-panel"><p>These are inventory completeness signals. Missing identifiers may be expected for keys and AI assets; they are not vulnerability findings.</p>
 <div className={s.toolbar}><input aria-label="Search inventory" className={s.input} placeholder="Search name, version, PURL, CPE, or file path" value={query} onChange={e=>{setQuery(e.target.value);setPage(0);setSelected(null);}}/><select aria-label="Inventory family" className={s.select} value={type} onChange={e=>{setType(e.target.value);setPage(0);setSelected(null);}}>{["All families","Software","Cryptography","AI models"].map(t=><option key={t}>{t}</option>)}</select></div>
 <div className={s.tableWrap}><table className={s.table}><thead><tr><th>Component</th><th>Family</th><th>Version</th><th>Identity</th><th>Inspect</th></tr></thead><tbody>{filtered.slice(page*50,page*50+50).map((r,i)=><tr key={`${r.id}-${i}`}><td>{r.name}<small>{r.type}</small></td><td>{family(r)}</td><td>{r.version}</td><td>{r.purl || r.cpe || "Not supplied"}</td><td><button className={`${s.button} ${s.secondary}`} onClick={()=>setSelected(r)} aria-label={`Inspect ${r.name}`}>Inspect</button></td></tr>)}</tbody></table></div>
 {!filtered.length && <p className={s.empty}>No components match these filters.</p>}
 <div className={s.toolbar}><span>{filtered.length} components · page {page+1} of {Math.max(1,Math.ceil(filtered.length/50))}</span><button className={`${s.button} ${s.secondary}`} disabled={page===0} onClick={()=>setPage(p=>p-1)}>Previous</button><button className={`${s.button} ${s.secondary}`} disabled={(page+1)*50>=filtered.length} onClick={()=>setPage(p=>p+1)}>Next</button></div>
 {selected && <article className={s.detail}><h2>{selected.name}</h2><dl>{[["Version",selected.version],["Type",selected.type],["Package URL",selected.purl || "Not supplied"],["CPE",selected.cpe || "Not supplied"],["Evidence",selected.evidence.join("\n") || "Not supplied"],["File locations",selected.files.join("\n") || "Not supplied"]].map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl></article>}
 </section></>}
 </ResearchPage>;
}
