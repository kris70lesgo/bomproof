"use client";
import { useMemo, useState, useSyncExternalStore } from "react";
import { ResearchPage } from "./research-page";
import { historySnapshot, readHistory, removeAudit, subscribeHistory, type SavedAudit } from "@/lib/audit-history";
import s from "./audit-tools.module.css";
export function AuditHistory({onOpen}: {onOpen: (audit: SavedAudit) => void}) {
 const raw = useSyncExternalStore(subscribeHistory, historySnapshot, () => "[]");
 const history = useMemo(()=>readHistory(raw),[raw]);
 const [query,setQuery]=useState(""); const [pending,setPending]=useState<string | null>(null); const [error,setError]=useState("");
 const items = history.filter(a=>a.name.toLowerCase().includes(query.toLowerCase()));
 return <ResearchPage title="Audit History" intro="Save named audit snapshots from the main dashboard, then reopen the findings and coverage exactly as they were. Snapshots are stored only in this browser.">
 <div className={s.metrics}><div className={s.metric}><strong>{history.length} / 20</strong><span>Saved snapshots</span></div><div className={s.metric}><strong>{history.filter(a=>!a.demo).length}</strong><span>Real-data comparisons</span></div></div>
 <section className="research-panel"><div className={s.toolbar}><input className={s.input} aria-label="Search saved audits" placeholder="Find an audit by name" value={query} onChange={e=>setQuery(e.target.value)}/></div>
 <p>Snapshots contain component identities, evidence, file paths, and findings. Use Save snapshot only when you want to keep this information on this device. Clearing browser site data removes it.</p>
 {error && <p role="alert" className={s.error}>{error}</p>}
 <div className={s.tableWrap}><table className={s.table}><thead><tr><th>Audit</th><th>Saved</th><th>Conflicts</th><th>Undeclared</th><th>Actions</th></tr></thead><tbody>{items.map(a=><tr key={a.id}><td>{a.name}<small>{a.findings.length} findings · {a.demo ? "Illustrative demo" : "Real BOM data"}</small></td><td>{new Date(a.savedAt).toLocaleString()}</td><td>{a.findings.filter(f=>f.kind==="version-conflict").length}</td><td>{a.findings.filter(f=>f.kind==="missing-from-declaration").length}</td><td><div className={s.actions}><button className={s.button} onClick={()=>onOpen(a)} aria-label={`Open ${a.name}`}>Open audit</button><button className={`${s.button} ${s.secondary}`} onClick={()=>setPending(a.id)} aria-label={`Remove ${a.name}`}>Remove</button></div>{pending===a.id && <div className={s.toolbar}><span>Remove this snapshot?</span><button className={s.button} onClick={()=>{try{removeAudit(a.id);setPending(null);}catch{setError("Could not update browser storage.");}}}>Confirm removal</button><button className={`${s.button} ${s.secondary}`} onClick={()=>setPending(null)}>Cancel</button></div>}</td></tr>)}</tbody></table></div>
 {!items.length && <div className={s.empty}>{history.length ? "No audits match this search." : "No saved audits yet. Run a comparison on the dashboard and choose Save snapshot."}</div>}
 </section></ResearchPage>;
}
