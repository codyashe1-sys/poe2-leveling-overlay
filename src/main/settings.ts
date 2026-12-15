import fs from "node:fs";
import path from "node:path";

const DEFAULTS = [
  "C:\\Program Files (x86)\\Steam\\steamapps\\common\\Path of Exile 2\\logs\\Client.txt",
  "C:\\Program Files\\Steam\\steamapps\\common\\Path of Exile 2\\logs\\Client.txt",
  "C:\\Program Files (x86)\\Grinding Gear Games\\Path of Exile 2\\logs\\Client.txt",
  "C:\\Program Files\\Grinding Gear Games\\Path of Exile 2\\logs\\Client.txt",
];

export function loadSavedLogPath(dir: string): string | null {
  try { const p = JSON.parse(fs.readFileSync(path.join(dir, "settings.json"), "utf8")).logPath; return typeof p === "string" ? p : null; } catch { return null; }
}
export function saveLogPath(dir: string, logPath: string): void {
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "settings.json"), JSON.stringify({ logPath }, null, 2));
}
/** Saved path wins if it exists; otherwise the first default install path that exists. */
export function findClientLog(dir: string): string | null {
  const saved = loadSavedLogPath(dir);
  for (const p of [saved, ...DEFAULTS]) if (p && fs.existsSync(p)) return p;
  return null;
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
