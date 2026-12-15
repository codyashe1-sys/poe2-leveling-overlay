const SCENE = /\[SCENE\] Set Source \[([^\]]+)\]\s*$/;
const PLACEHOLDERS = new Set(["(null)", "(unknown)"]);

/** Parses a Client.txt line; returns the zone name for a scene change, else null. */
export function parseZoneLine(line: string): { zone: string } | null {
  const m = SCENE.exec(line);
  if (!m || PLACEHOLDERS.has(m[1])) return null;
  return { zone: m[1] };
}
