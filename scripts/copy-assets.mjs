import { cpSync, mkdirSync } from "node:fs";
mkdirSync("dist/renderer", { recursive: true });
cpSync("src/renderer/index.html", "dist/renderer/index.html");
cpSync("src/renderer/overlay.css", "dist/renderer/overlay.css");
cpSync("data", "dist/data", { recursive: true });
