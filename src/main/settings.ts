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
