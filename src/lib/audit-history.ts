import type { AuditFinding } from "./bomproof";
export type SavedAudit = {
  id: string; name: string; savedAt: string; demo: boolean;
  findings: AuditFinding[];
  scope: { unknownBytesPercent: string; encryptedRegions: string; excludedFileRecords?: number };
  totals?: { declared: number; observed: number };
};
const KEY = "bomproof.audit-history.v1";
const EVENT = "bomproof-history-change";
export function historySnapshot() { try { return localStorage.getItem(KEY) || "[]"; } catch { return "[]"; } }
export function subscribeHistory(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(EVENT, callback);
  return () => { window.removeEventListener("storage", callback); window.removeEventListener(EVENT, callback); };
}
export function readHistory(raw: string): SavedAudit[] {
  try { const data: unknown = JSON.parse(raw); if (!Array.isArray(data)) return [];
    return data.filter((item): item is SavedAudit => Boolean(item && typeof item === "object" && typeof item.id === "string" && typeof item.name === "string" && typeof item.savedAt === "string" && Array.isArray(item.findings) && item.scope && typeof item.scope.unknownBytesPercent === "string" && typeof item.scope.encryptedRegions === "string"));
  } catch { return []; }
}
export function saveAudit(audit: SavedAudit) {
  const history = readHistory(historySnapshot());
  if (history.length >= 20) throw new Error("History holds 20 snapshots. Remove a snapshot before saving another.");
  try { localStorage.setItem(KEY, JSON.stringify([audit, ...history])); }
  catch { throw new Error("Browser storage is full or unavailable. Export the report instead."); }
  window.dispatchEvent(new Event(EVENT));
}
export function removeAudit(id: string) {
  localStorage.setItem(KEY, JSON.stringify(readHistory(historySnapshot()).filter(item => item.id !== id)));
  window.dispatchEvent(new Event(EVENT));
}
