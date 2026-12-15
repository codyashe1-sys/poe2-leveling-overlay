// Plain browser script: no import/export, so tsc emits no CommonJS `exports` line (which crashes in the window).
type OStep = { id: string; zone: string; objective: string; quest?: string; description?: string; checklistIds?: string[]; verify?: boolean };
type OItem = { id: string; label: string; kind: "buff" | "gem"; checked: boolean; verify?: boolean };
type OView = {
  act: number; index: number; total: number; current: OStep; upcoming: OStep[]; checklist: OItem[];
  lastAutoMove?: { from: number; to: number }; suggestion?: { stepId: string; label: string };
};
type OApi = {
  onView(cb: (v: OView) => void): void; onStatus(cb: (s: { logFound: boolean; interactive: boolean }) => void): void;
  toggleItem(id: string): void; acceptSuggestion(): void; undo(): void; next(): void; prev(): void; pickLog(): void;
};

(() => {
  const api = (window as unknown as { overlay?: OApi }).overlay;
  const $ = (id: string) => document.getElementById(id)!;
  const el = (tag: string, cls?: string, txt?: string) => {
    const e = document.createElement(tag); if (cls) e.className = cls; if (txt !== undefined) e.textContent = txt; return e;
  };
  if (!api) { $("obj").textContent = "Overlay bridge failed to load."; return; }

  function renderGroup(title: string, icon: string, items: OItem[], focus: Set<string>) {
    const box = el("div", "group");
    const done = items.filter(i => i.checked).length;
    const head = el("div", "ghead");
    head.append(el("span", "gicon", icon), el("span", "gtitle", title), el("span", "gcount", `${done}/${items.length}`));
    const bar = el("div", "minibar"); const fill = el("div", "minifill"); fill.style.width = `${items.length ? (done / items.length) * 100 : 0}%`; bar.append(fill);
    box.append(head, bar);
    for (const c of items) {
      const row = el("label", "item" + (c.checked ? " done" : "") + (focus.has(c.id) ? " focus" : ""));
      const cb = document.createElement("input"); cb.type = "checkbox"; cb.checked = c.checked;
      cb.addEventListener("change", () => api!.toggleItem(c.id));
      const tick = el("span", "tick", c.checked ? "✓" : "");
      const lbl = el("span", "ilabel", c.label);
      row.append(cb, tick, lbl);
      if (c.verify) row.append(el("span", "badge", "verify"));
      box.append(row);
    }
    return box;
  }

  api.onView(v => {
    $("act").textContent = `ACT ${v.act}`;
    $("zone").textContent = v.current.zone;
    $("stepno").textContent = `${v.index + 1} / ${v.total}`;
    ($("progfill") as HTMLElement).style.width = `${((v.index + 1) / v.total) * 100}%`;
    $("obj").textContent = v.current.objective;
    $("quest").textContent = v.current.quest ? `\u{1F4DC} ${v.current.quest}` : "";
    $("desc").textContent = v.current.description ?? "";
    $("verifyNote").hidden = !v.current.verify;

    const up = $("upcoming"); up.replaceChildren();
    v.upcoming.forEach((s, i) => {
      const r = el("div", "up");
      r.append(el("span", "upn", String(v.index + 2 + i)), el("span", "upzone", s.zone), el("span", "upobj", s.objective));
      up.append(r);
    });

    const focus = new Set(v.current.checklistIds ?? []);
    const cl = $("checklist"); cl.replaceChildren(
      renderGroup("Permanent buffs", "⭐", v.checklist.filter(c => c.kind === "buff"), focus),
      renderGroup("Gem rewards", "\u{1F48E}", v.checklist.filter(c => c.kind === "gem"), focus),
    );

    $("undo").hidden = !v.lastAutoMove;
    if (v.lastAutoMove) $("undoText").textContent = `Auto-advanced to step ${v.lastAutoMove.to + 1}`;
    $("sugg").hidden = !v.suggestion;
    if (v.suggestion) $("suggText").textContent = `Quest log: ${v.suggestion.label}`;
  });

  api.onStatus(s => {
    $("nolog").hidden = s.logFound;
    document.body.classList.toggle("interactive", s.interactive);
    $("mode").textContent = s.interactive ? "\u{1F5B1} click mode" : "click-through";
  });

  $("undoBtn").addEventListener("click", () => api.undo());
  $("suggBtn").addEventListener("click", () => api.acceptSuggestion());
  $("next").addEventListener("click", () => api.next());
  $("prev").addEventListener("click", () => api.prev());
  $("pick").addEventListener("click", () => api.pickLog());
})();
