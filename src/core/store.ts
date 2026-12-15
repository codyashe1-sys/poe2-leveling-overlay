import fs from "node:fs";
import path from "node:path";

export type SavedState = { index: number; checked: Record<string, boolean> };

export function isSavedState(v: unknown): v is SavedState {
  if (typeof v !== "object" || v === null) return false;
  const o = v as Record<string, unknown>;
  if (!Number.isInteger(o.index) || (o.index as number) < 0) return false;
  if (typeof o.checked !== "object" || o.checked === null || Array.isArray(o.checked)) return false;
  return Object.values(o.checked).every(x => typeof x === "boolean");
}

export class JsonStore<T> {
  constructor(private file: string, private defaults: T, private validate: (v: unknown) => v is T) {}
  load(): T {
    try {
      const v: unknown = JSON.parse(fs.readFileSync(this.file, "utf8"));
      return this.validate(v) ? v : structuredClone(this.defaults);
    } catch { return structuredClone(this.defaults); }
  }
  save(value: T): void {
    fs.mkdirSync(path.dirname(this.file), { recursive: true });
    const tmp = `${this.file}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(value, null, 2));
    fs.renameSync(tmp, this.file);
  }
}
