import type { Route, Step } from "./route";

const WINDOW = 3;

export class ProgressEngine {
  private i: number;
  constructor(private route: Route, startIndex = 0) {
    this.i = Math.max(0, Math.min(Number.isFinite(startIndex) ? Math.trunc(startIndex) : 0, route.steps.length - 1));
  }
  get index(): number { return this.i; }
  get current(): Step { return this.route.steps[this.i]; }
  upcoming(n: number): Step[] { return this.route.steps.slice(this.i + 1, this.i + 1 + n); }

  /** Advance only to the first matching step within the next WINDOW steps; never backwards. */
  onZone(zone: string): { moved: boolean; from: number; to: number } {
    const from = this.i;
    if (this.route.steps[from].zone === zone) return { moved: false, from, to: from }; // re-entering current zone
    const end = Math.min(this.route.steps.length - 1, from + WINDOW);
    for (let k = from + 1; k <= end; k++) {
      if (this.route.steps[k].zone === zone) { this.i = k; return { moved: true, from, to: k }; }
    }
    return { moved: false, from, to: from };
  }
  next(): void { this.i = Math.min(this.route.steps.length - 1, this.i + 1); }
  prev(): void { this.i = Math.max(0, this.i - 1); }
  setIndex(i: number): void {
    if (!Number.isInteger(i) || i < 0 || i >= this.route.steps.length) throw new RangeError(`Step index out of range: ${i}`);
    this.i = i;
  }
  serialize(): { index: number } { return { index: this.i }; }
}
