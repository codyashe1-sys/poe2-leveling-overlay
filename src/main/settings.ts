import fs from "node:fs";
import path from "node:path";

// Known install locations; the standalone folder name "Path of Exile 2 - poe2_production" is found by the GGG_ROOTS scan.
const STEAM = [
  "C:\\Program Files (x86)\\Steam\\steamapps\\common\\Path of Exile 2\\logs\\Client.txt",
  "C:\\Program Files\\Steam\\steamapps\\common\\Path of Exile 2\\logs\\Client.txt",
];
const GGG_ROOTS = ["C:\\Program Files (x86)\\Grinding Gear Games", "C:\\Program Files\\Grinding Gear Games"];

/** Steam paths plus every "Path of Exile 2*" folder under the GGG standalone roots (e.g. "Path of Exile 2 - poe2_production"). */
export function defaultCandidates(): string[] {
  const out = [...STEAM];
  for (const root of GGG_ROOTS) {
    let names: string[] = [];
    try { names = fs.readdirSync(root); } catch { continue; }
    for (const n of names) if (/^Path of Exile 2/i.test(n)) out.push(path.join(root, n, "logs", "Client.txt"));
  }
  return out;
}

function readSettings(dir: string): Record<string, unknown> {
  try {
    const v = JSON.parse(fs.readFileSync(path.join(dir, "settings.json"), "utf8"));
    return typeof v === "object" && v !== null && !Array.isArray(v) ? v : {};
  } catch { return {}; }
}
/** Read-merge-write so saving one setting never wipes the others. */
function updateSettings(dir: string, patch: Record<string, unknown>): void {
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "settings.json"), JSON.stringify({ ...readSettings(dir), ...patch }, null, 2));
}

export function loadSavedLogPath(dir: string): string | null {
  const p = readSettings(dir).logPath; return typeof p === "string" ? p : null;
}
export function saveLogPath(dir: string, logPath: string): void { updateSettings(dir, { logPath }); }

export type WindowPos = { x: number; y: number };
export function loadWindowPos(dir: string): WindowPos | null {
  const p = readSettings(dir).windowPos as Partial<WindowPos> | undefined;
  return p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: Math.round(p.x!), y: Math.round(p.y!) } : null;
}
export function saveWindowPos(dir: string, pos: WindowPos): void { updateSettings(dir, { windowPos: pos }); }
/** A saved (user-picked) path wins if it exists; otherwise the most recently written candidate log. */
export function findClientLog(dir: string, candidates: string[] = defaultCandidates()): string | null {
  const saved = loadSavedLogPath(dir);
  if (saved && fs.existsSync(saved)) return saved;
  let best: { p: string; t: number } | null = null;
  for (const p of candidates) {
    try { const t = fs.statSync(p).mtimeMs; if (!best || t > best.t) best = { p, t }; } catch { /* missing */ }
  }
  return best?.p ?? null;
}

import type { Region } from "./ocr";
const OCR_DEFAULT: Region = { x: 0.76, y: 0.12, w: 0.24, h: 0.5 };
/** Optional "questRegion" {x,y,w,h} (fractions 0-1) in settings.json; invalid values fall back to default. */
export function loadOcrRegion(dir: string): Region {
  try {
    const r = JSON.parse(fs.readFileSync(path.join(dir, "settings.json"), "utf8")).questRegion;
    const ok = r && [r.x, r.y, r.w, r.h].every((n: unknown) => typeof n === "number" && n >= 0 && n <= 1) && r.x + r.w <= 1 && r.y + r.h <= 1 && r.w > 0 && r.h > 0;
    return ok ? r : OCR_DEFAULT;
  } catch { return OCR_DEFAULT; }
}

export function loadMinimized(dir: string): boolean { return readSettings(dir).minimized === true; }
export function saveMinimized(dir: string, on: boolean): void { updateSettings(dir, { minimized: on }); }

/** The quest-log reader is opt-in: set "ocr": true in settings.json. */
export function loadOcrEnabled(dir: string): boolean { return readSettings(dir).ocr === true; }
