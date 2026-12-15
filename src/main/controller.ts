import { parseZoneLine } from "../core/logParser";
import { matchQuest } from "../core/questMatcher";
import { ProgressEngine } from "../core/progress";
import type { SavedState } from "../core/store";
import type { Route, ChecklistItem, Step } from "../core/route";

export type OverlayView = {
  act: number; index: number; total: number;
  current: Step; upcoming: Step[];
  checklist: Array<ChecklistItem & { checked: boolean }>;
  lastAutoMove?: { from: number; to: number };
  suggestion?: { stepId: string; label: string };
};
type Deps = { route: Route; checklist: ChecklistItem[]; store: { load(): SavedState; save(s: SavedState): void } };

export class Controller {
  private engine: ProgressEngine;
  private checked: Record<string, boolean>;
  private lastAutoMove?: { from: number; to: number };
  private suggestion?: { stepId: string; index: number };
  private listeners: Array<(v: OverlayView) => void> = [];

  constructor(private deps: Deps) {
    const saved = deps.store.load();
    this.engine = new ProgressEngine(deps.route, saved.index);
    this.checked = { ...saved.checked };
  }

  onChange(cb: (v: OverlayView) => void): void { this.listeners.push(cb); }

  getView(): OverlayView {
    return {
      act: this.deps.route.act, index: this.engine.index, total: this.deps.route.steps.length,
      current: this.engine.current, upcoming: this.engine.upcoming(3),
      checklist: this.deps.checklist.map(c => ({ ...c, checked: !!this.checked[c.id] })),
      lastAutoMove: this.lastAutoMove,
      suggestion: this.suggestion ? { stepId: this.suggestion.stepId, label: this.deps.route.steps[this.suggestion.index].quest ?? "" } : undefined,
    };
  }

  handleLine(line: string): void {
    const z = parseZoneLine(line);
    if (!z) return;
    const r = this.engine.onZone(z.zone);
    if (!r.moved) return;
    this.lastAutoMove = { from: r.from, to: r.to }; this.suggestion = undefined;
    this.commit();
  }

  /** OCR assist: >=0.9 auto-applies (forward only, undoable); 0.7-0.9 becomes a suggestion. */
  applyQuestText(text: string): void {
    const m = matchQuest(text, this.deps.route, this.engine.index);
    const idx = m ? this.deps.route.steps.findIndex(s => s.id === m.stepId) : -1;
    const had = this.suggestion;
    if (!m || idx <= this.engine.index) { this.suggestion = undefined; if (had) this.commit(); return; }
    if (m.confidence >= 0.9) {
      this.lastAutoMove = { from: this.engine.index, to: idx };
      this.engine.setIndex(idx); this.suggestion = undefined; this.commit();
    } else if (!had || had.index !== idx) { this.suggestion = { stepId: m.stepId, index: idx }; this.commit(); }
  }
  acceptSuggestion(): void {
    if (!this.suggestion) return;
    this.lastAutoMove = { from: this.engine.index, to: this.suggestion.index };
    this.engine.setIndex(this.suggestion.index); this.suggestion = undefined; this.commit();
  }

  next(): void { this.engine.next(); this.lastAutoMove = undefined; this.suggestion = undefined; this.commit(); }
  prev(): void { this.engine.prev(); this.lastAutoMove = undefined; this.suggestion = undefined; this.commit(); }

  undoAutoMove(): void {
    if (!this.lastAutoMove) return;
    this.engine.setIndex(this.lastAutoMove.from);
    this.lastAutoMove = undefined;
    this.commit();
  }

  toggleItem(id: string): void {
    if (!this.deps.checklist.some(c => c.id === id)) return;
    this.checked[id] = !this.checked[id];
    this.commit();
  }

  private commit(): void {
    this.deps.store.save({ index: this.engine.index, checked: this.checked });
    const v = this.getView();
    for (const l of this.listeners) l(v);
  }
}
