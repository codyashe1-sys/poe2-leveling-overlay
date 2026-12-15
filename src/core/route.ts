export type Step = { id: string; zone: string; objective: string; quest?: string; description?: string; checklistIds?: string[]; verify?: boolean };
export type Route = { act: number; steps: Step[] };
export type ChecklistItem = { id: string; act: number; label: string; kind: "buff" | "gem"; verify?: boolean };

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const str = (v: unknown, what: string): string => {
  if (typeof v !== "string" || !v) throw new Error(`Invalid or missing ${what}`);
  return v;
};

export function loadRoute(json: unknown): Route {
  if (!isObj(json) || typeof json.act !== "number" || !Array.isArray(json.steps)) throw new Error("Route must be { act, steps[] }");
  const seen = new Set<string>();
  const steps = json.steps.map((raw, i): Step => {
    if (!isObj(raw)) throw new Error(`Step ${i} is not an object`);
    const id = str(raw.id, `id on step ${i}`);
    if (seen.has(id)) throw new Error(`Duplicate step id: ${id}`);
    seen.add(id);
    return {
      id, zone: str(raw.zone, `zone on step ${id}`), objective: str(raw.objective, `objective on step ${id}`),
      quest: typeof raw.quest === "string" ? raw.quest : undefined,
      description: typeof raw.description === "string" ? raw.description : undefined,
      checklistIds: Array.isArray(raw.checklistIds) ? raw.checklistIds.map(String) : undefined,
      verify: raw.verify === true || undefined,
    };
  });
  return { act: json.act, steps };
}

export function loadChecklist(json: unknown): ChecklistItem[] {
  if (!Array.isArray(json)) throw new Error("Checklist must be an array");
  const seen = new Set<string>();
  return json.map((raw, i): ChecklistItem => {
    if (!isObj(raw)) throw new Error(`Checklist item ${i} is not an object`);
    const id = str(raw.id, `id on item ${i}`);
    if (seen.has(id)) throw new Error(`Duplicate checklist id: ${id}`);
    seen.add(id);
    if (raw.kind !== "buff" && raw.kind !== "gem") throw new Error(`Bad kind on ${id}`);
    if (typeof raw.act !== "number") throw new Error(`Bad act on ${id}`);
    return { id, act: raw.act, label: str(raw.label, `label on ${id}`), kind: raw.kind, verify: raw.verify === true || undefined };
  });
}
