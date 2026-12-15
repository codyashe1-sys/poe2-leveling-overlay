type Step = { id: string; zone: string; objective: string; quest?: string; description?: string; verify?: boolean };
type Item = { id: string; label: string; checked: boolean; verify?: boolean };
type View = { act: number; index: number; total: number; current: Step; upcoming: Step[]; checklist: Item[]; lastAutoMove?: { from: number; to: number }; suggestion?: { stepId: string; label: string } };
declare global { interface Window { overlay: {
  onView(cb: (v: View) => void): void; onStatus(cb: (s: { logFound: boolean; interactive: boolean }) => void): void;
  toggleItem(id: string): void; acceptSuggestion(): void; undo(): void; next(): void; prev(): void; pickLog(): void } } }

const $ = (id: string) => document.getElementById(id)!;
const text = (id: string, t: string) => { $(id).textContent = t; };

window.overlay.onView(v => {
  text("prog", `Act ${v.act} • step ${v.index + 1}/${v.total} • ${v.current.zone}`);
  text("obj", v.current.objective);
  text("quest", v.current.quest ?? "");
  text("desc", (v.current.description ?? "") + (v.current.verify ? " (unverified)" : ""));
  const up = $("upcoming"); up.replaceChildren();
  for (const s of v.upcoming) { const d = document.createElement("div"); d.textContent = `→ ${s.zone}: ${s.objective}`; up.appendChild(d); }
  const items = $("items"); items.replaceChildren();
  for (const c of v.checklist) {
    const row = document.createElement("label"); row.className = "item" + (c.checked ? " done" : "");
    const cb = document.createElement("input"); cb.type = "checkbox"; cb.checked = c.checked;
    cb.addEventListener("change", () => window.overlay.toggleItem(c.id));
    const span = document.createElement("span"); span.textContent = c.label + (c.verify ? " (verify)" : ""); if (c.verify) span.className = "verify";
    row.append(cb, span); items.appendChild(row);
  }
  $("sugg").hidden = !v.suggestion;
  if (v.suggestion) text("suggText", `Quest log looks like: ${v.suggestion.label}.`);
  const u = $("undo");
  u.hidden = !v.lastAutoMove;
  if (v.lastAutoMove) text("undoText", `Auto-advanced (step ${v.lastAutoMove.from + 1} → ${v.lastAutoMove.to + 1}).`);
});
window.overlay.onStatus(s => {
  $("nolog").hidden = s.logFound;
  document.body.classList.toggle("interactive", s.interactive);
  text("mode", s.interactive ? "click mode" : "click-through");
});
$("suggBtn").addEventListener("click", () => window.overlay.acceptSuggestion());
$("undoBtn").addEventListener("click", () => window.overlay.undo());
$("next").addEventListener("click", () => window.overlay.next());
$("prev").addEventListener("click", () => window.overlay.prev());
$("pick").addEventListener("click", () => window.overlay.pickLog());
export {};
