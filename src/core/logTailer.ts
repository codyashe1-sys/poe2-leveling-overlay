import fs from "node:fs";

/** Polls a log file and emits newly appended complete lines. Starts at end-of-file. */
export class LogTailer {
  private offset = -1;
  private carry = "";
  private timer: NodeJS.Timeout | null = null;
  private busy = false;

  constructor(private path: string, private onLine: (line: string) => void, private intervalMs = 500) {}

  start(): void {
    try { this.offset = fs.statSync(this.path).size; } catch { this.offset = 0; }
    this.timer = setInterval(() => this.poll(), this.intervalMs);
  }

  stop(): void { if (this.timer) clearInterval(this.timer); this.timer = null; }

  private poll(): void {
    if (this.busy) return;
    this.busy = true;
    try {
      let size: number;
      try { size = fs.statSync(this.path).size; } catch { return; } // missing: wait for it
      if (size < this.offset) { this.offset = 0; this.carry = ""; } // truncated/rotated
      if (size === this.offset) return;
      const fd = fs.openSync(this.path, "r");
      try {
        const buf = Buffer.alloc(size - this.offset);
        fs.readSync(fd, buf, 0, buf.length, this.offset);
        this.offset = size;
        const parts = (this.carry + buf.toString("utf8")).split("\n");
        this.carry = parts.pop() ?? "";
        for (const p of parts) this.onLine(p.replace(/\r$/, ""));
      } finally { fs.closeSync(fd); }
    } catch { /* transient read error: retry next tick */ } finally { this.busy = false; }
  }
}
