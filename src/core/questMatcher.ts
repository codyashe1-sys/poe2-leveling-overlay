import type { Route } from "./route";

const MIN_CONFIDENCE = 0.7;
const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();

function lev(a: string, b: string): number {
  const prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    let diag = prev[0]; prev[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = prev[j];
      prev[j] = Math.min(prev[j] + 1, prev[j - 1] + 1, diag + (a[i - 1] === b[j - 1] ? 0 : 1));
      diag = tmp;
    }
  }
  return prev[b.length];
}
const ratio = (a: string, b: string) => (a || b ? 1 - lev(a, b) / Math.max(a.length, b.length) : 0);

/** Best similarity of `name` against any same-length window of `line` (handles extra text on the line). */
function bestIn(name: string, line: string): number {
  if (line.length <= name.length) return ratio(name, line);
  let best = 0;
  for (let i = 0; i + name.length <= line.length; i++) best = Math.max(best, ratio(name, line.slice(i, i + name.length)));
  return best;
}

export function matchQuest(ocrText: string, route: Route, currentIndex = 0): { stepId: string; confidence: number } | null {
  const lines = ocrText.split(/\r?\n/).map(norm).filter(Boolean);
  if (!lines.length) return null;
  let best: { quest: string; confidence: number } | null = null;
  for (const quest of new Set(route.steps.map(s => s.quest).filter((q): q is string => !!q))) {
    const n = norm(quest);
    const conf = Math.max(...lines.map(l => bestIn(n, l)));
    if (!best || conf > best.confidence) best = { quest, confidence: conf };
  }
  if (!best || best.confidence < MIN_CONFIDENCE) return null;
  const idxs = route.steps.map((s, i) => (s.quest === best!.quest ? i : -1)).filter(i => i >= 0);
  const pick = idxs.find(i => i >= currentIndex) ?? idxs[idxs.length - 1];
  return { stepId: route.steps[pick].id, confidence: best.confidence };
}
