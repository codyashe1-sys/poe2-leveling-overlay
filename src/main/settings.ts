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

export function loadSavedLogPath(dir: string): string | null {
  try { const p = JSON.parse(fs.readFileSync(path.join(dir, "settings.json"), "utf8")).logPath; return typeof p === "string" ? p : null; } catch { return null; }
}
export function saveLogPath(dir: string, logPath: string): void {
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "settings.json"), JSON.stringify({ logPath }, null, 2));
}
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
