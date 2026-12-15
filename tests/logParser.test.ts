import { test, expect } from "vitest";
import { parseZoneLine } from "../src/core/logParser";

const L = (name: string) => `2026/06/28 15:46:01 2139500 7fbd1225 [INFO Client 5528] [SCENE] Set Source [${name}]`;

test("returns zone for a scene line", () => expect(parseZoneLine(L("Clearfell"))).toEqual({ zone: "Clearfell" }));
test("handles The and apostrophes", () => {
  expect(parseZoneLine(L("The Grim Tangle"))).toEqual({ zone: "The Grim Tangle" });
  expect(parseZoneLine(L("Jiquani's Machinarium"))).toEqual({ zone: "Jiquani's Machinarium" });
});
test("ignores (null) and (unknown) placeholders", () => {
  expect(parseZoneLine(L("(null)"))).toBeNull();
  expect(parseZoneLine(L("(unknown)"))).toBeNull();
});
test("returns null for chat and other lines", () => {
  expect(parseZoneLine("2026/06/28 15:43:43 2001687 3ef231e0 [INFO Client 5528] : X is now level 56")).toBeNull();
  expect(parseZoneLine('[DEBUG Client 5528] Generating level 56 area "P2_6" with seed 1')).toBeNull();
});
test("returns null for empty string", () => expect(parseZoneLine("")).toBeNull());
test("handles CRLF line endings", () => expect(parseZoneLine(L("Clearfell") + "\r")).toEqual({ zone: "Clearfell" }));
