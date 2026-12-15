import { test, expect } from "vitest";
import fs from "node:fs";

// The renderer runs as a plain <script>; any import/export makes tsc emit `exports`, which crashes the panel.
test("renderer script has no module syntax", () => {
  const src = fs.readFileSync("src/renderer/overlay.ts", "utf8");
  expect(src).not.toMatch(/^\s*(import|export)\s/m);
});
test("every id the renderer looks up exists in index.html", () => {
  const src = fs.readFileSync("src/renderer/overlay.ts", "utf8");
  const html = fs.readFileSync("src/renderer/index.html", "utf8");
  const ids = [...src.matchAll(/\$\("([\w-]+)"\)/g)].map(m => m[1]);
  expect(ids.length).toBeGreaterThan(10);
  for (const id of new Set(ids)) expect(html, id).toContain(`id="${id}"`);
});
