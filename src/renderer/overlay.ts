// Plain browser script: no import/export, so tsc emits no CommonJS `exports` line (which crashes in the window).
type OStep = { id: string; zone: string; objective: string; quest?: string; description?: string; checklistIds?: string[]; verify?: boolean };
type OItem = { id: string; label: string; kind: "buff" | "gem"; checked: boolean; verify?: boolean };
type OView = {
  act: number; index: number; total: number; current: OStep; upcoming: OStep[]; checklist: OItem[];
  lastAutoMove?: { from: number; to: number }; suggestion?: { stepId: string; label: string };
};
type OApi = {
  onView(cb: (v: OView) => void): void; onStatus(cb: (s: { logFound: boolean; minimized: boolean; version: string }) => void): void; setMinimized(on: boolean): void;
  reset(): void; quit(): void; dragMove(dx: number, dy: number): void; dragEnd(): void; panelSize(h: number): void;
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

    // Next step in full so you can plan ahead; the ones after it as a short list.
    const [nxt, ...later] = v.upcoming;
    $("nextWrap").hidden = !nxt;
    if (nxt) {
      $("nextNo").textContent = `(${v.index + 2}/${v.total})`;
      $("nextZone").textContent = `\u{1F4CD} ${nxt.zone}`;
      $("nextQuest").textContent = nxt.quest ? `\u{1F4DC} ${nxt.quest}` : "";
      $("nextObj").textContent = nxt.objective;
      $("nextDesc").textContent = nxt.description ?? "";
    }
    const up = $("upcoming"); up.replaceChildren();
    $("upHead").hidden = later.length === 0;
    later.forEach((s, i) => {
      const r = el("div", "up");
      r.append(el("span", "upn", String(v.index + 3 + i)), el("span", "upzone", s.zone), el("span", "upobj", s.objective));
      up.append(r);
    });

    const focus = new Set(v.current.checklistIds ?? []);
    const cl = $("checklist"); cl.replaceChildren(
      renderGroup("Permanent buffs", "⭐", v.checklist.filter(c => c.kind === "buff"), focus),
      renderGroup("Gem rewards", "\u{1F48E}", v.checklist.filter(c => c.kind === "gem"), focus),
    );

    $("undo").hidden = !v.lastAutoMove;
    if (v.lastAutoMove) $("undoText").textContent = v.lastAutoMove.to < v.lastAutoMove.from
      ? `Back to step ${v.lastAutoMove.to + 1} (you came back early)`
      : `Auto-advanced to step ${v.lastAutoMove.to + 1}`;
    $("sugg").hidden = !v.suggestion;
    if (v.suggestion) $("suggText").textContent = `Quest log: ${v.suggestion.label}`;
  });

  api.onStatus(s => { $("nolog").hidden = s.logFound; applyMin(s.minimized); $("ver").textContent = `v${s.version}`; });

  // Minimize: collapse to the top bar + current objective. Saved in settings.json by the main process.
  function applyMin(on: boolean) {
    document.body.classList.toggle("min", on);
    $("minBtn").textContent = on ? "\u25A2" : "\u2013";
    $("minBtn").title = on ? "Expand" : "Minimize";
  }
  $("closeBtn").addEventListener("click", () => api.quit());
  $("minBtn").addEventListener("click", () => { const on = !document.body.classList.contains("min"); applyMin(on); api.setMinimized(on); });

  // Keep the window exactly the size of the panel.
  const panel = $("panel");
  new ResizeObserver(() => api.panelSize(panel.getBoundingClientRect().height + 16)).observe(panel);

  // Hold and drag anywhere on the panel to move it (buttons excluded). A drag never counts as a click.
  let drag: { x: number; y: number; moved: boolean; id: number } | null = null;
  panel.addEventListener("pointerdown", e => {
    if (e.button !== 0 || (e.target as HTMLElement).closest("button")) return;
    drag = { x: e.screenX, y: e.screenY, moved: false, id: e.pointerId };
  });
  panel.addEventListener("pointermove", e => {
    if (!drag) return;
    const dx = e.screenX - drag.x, dy = e.screenY - drag.y;
    if (!drag.moved && Math.abs(dx) + Math.abs(dy) < 4) return;
    if (!drag.moved) panel.setPointerCapture(drag.id); // capture only once it is a real drag, so plain clicks still hit checkboxes
    drag.moved = true; drag.x = e.screenX; drag.y = e.screenY;
    document.body.classList.add("dragging");
    api.dragMove(dx, dy);
  });
  const endDrag = () => {
    if (drag?.moved) {
      api.dragEnd();
      window.addEventListener("click", ev => { ev.stopPropagation(); ev.preventDefault(); }, { capture: true, once: true });
    }
    drag = null; document.body.classList.remove("dragging");
  };
  panel.addEventListener("pointerup", endDrag);
  panel.addEventListener("pointercancel", endDrag);

  $("undoBtn").addEventListener("click", () => api.undo());
  $("suggBtn").addEventListener("click", () => api.acceptSuggestion());
  $("next").addEventListener("click", () => api.next());
  $("prev").addEventListener("click", () => api.prev());
  // Reset needs a second click within 3 s, so a stray click cannot wipe a run.
  const resetBtn = $("resetBtn");
  let armTimer: number | undefined;
  const disarm = () => { resetBtn.classList.remove("armed"); resetBtn.textContent = "\u21BA Reset"; armTimer = undefined; };
  resetBtn.addEventListener("click", () => {
    if (armTimer !== undefined) { clearTimeout(armTimer); disarm(); api.reset(); return; }
    resetBtn.classList.add("armed"); resetBtn.textContent = "Click again to reset";
    armTimer = window.setTimeout(disarm, 3000);
  });
  $("pick").addEventListener("click", () => api.pickLog());
})();
