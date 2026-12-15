import { app, BrowserWindow, dialog, globalShortcut, ipcMain } from "electron";
import fs from "node:fs";
import path from "node:path";
import { Controller } from "./controller";
import { LogTailer } from "../core/logTailer";
import { JsonStore, isSavedState, type SavedState } from "../core/store";
import { loadRoute, loadChecklist } from "../core/route";
import { findClientLog, saveLogPath, loadOcrRegion } from "./settings";
import { captureQuestRegion, recognise, stopOcr } from "./ocr";

let win: BrowserWindow;
let tailer: LogTailer | null = null;
let interactive = false;
let hidden = false;
let controller: Controller;

const readJson = (f: string) => JSON.parse(fs.readFileSync(path.join(__dirname, "..", "data", f), "utf8"));

function pushStatus(): void {
  win.webContents.send("status", { logFound: tailer !== null, interactive });
}
function startTailer(): void {
  tailer?.stop(); tailer = null;
  const p = findClientLog(app.getPath("userData"));
  if (p) { tailer = new LogTailer(p, l => controller.handleLine(l)); tailer.start(); }
  pushStatus();
}
function setInteractive(on: boolean): void {
  interactive = on;
  win.setIgnoreMouseEvents(!on, { forward: true });
  pushStatus();
}

function createWindow(): void {
  win = new BrowserWindow({
    width: 440, height: 820, x: 20, y: 120,
    transparent: true, frame: false, alwaysOnTop: true, focusable: false,
    skipTaskbar: true, hasShadow: false, resizable: false,
    webPreferences: { preload: path.join(__dirname, "preload.js"), contextIsolation: true },
  });
  win.setAlwaysOnTop(true, "screen-saver");
  win.setIgnoreMouseEvents(true, { forward: true });
  win.loadFile(path.join(__dirname, "..", "renderer", "index.html"));
  win.webContents.on("did-finish-load", () => { pushStatus(); win.webContents.send("view", controller.getView()); });
}

// Only one overlay at a time: a second launch just quits (it would fight over hotkeys and stack windows).
if (!app.requestSingleInstanceLock()) app.quit();

app.whenReady().then(() => {
  const store = new JsonStore<SavedState>(path.join(app.getPath("userData"), "progress.json"), { index: 0, checked: {} }, isSavedState);
  controller = new Controller({ route: loadRoute(readJson("act1.json")), checklist: loadChecklist(readJson("checklist.json")), store });
  controller.onChange(v => win.webContents.send("view", v));
  createWindow();
  startTailer();

  ipcMain.on("toggle-item", (_e, id: string) => controller.toggleItem(String(id)));
  ipcMain.on("accept-suggestion", () => controller.acceptSuggestion());
  ipcMain.on("undo", () => controller.undoAutoMove());
  ipcMain.on("next", () => controller.next());
  ipcMain.on("prev", () => controller.prev());
  ipcMain.on("pick-log", async () => {
    const r = await dialog.showOpenDialog({ title: "Select PoE 2 Client.txt", properties: ["openFile"], filters: [{ name: "Client.txt", extensions: ["txt"] }] });
    if (!r.canceled && r.filePaths[0]) { saveLogPath(app.getPath("userData"), r.filePaths[0]); startTailer(); }
  });

  let ocrBusy = false;
  setInterval(async () => {
    if (ocrBusy || hidden) return;
    ocrBusy = true;
    try {
      const img = await captureQuestRegion(loadOcrRegion(app.getPath("userData")));
      if (img) controller.applyQuestText(await recognise(img));
    } catch { /* OCR is best-effort; never affect zone tracking */ } finally { ocrBusy = false; }
  }, 5000);

  globalShortcut.register("Ctrl+Alt+Right", () => controller.next());
  globalShortcut.register("Ctrl+Alt+Left", () => controller.prev());
  globalShortcut.register("Ctrl+Alt+Z", () => controller.undoAutoMove());
  globalShortcut.register("Ctrl+Alt+H", () => { hidden = !hidden; hidden ? win.hide() : win.showInactive(); });
  globalShortcut.register("Ctrl+Alt+C", () => setInteractive(!interactive));
});
app.on("will-quit", () => { globalShortcut.unregisterAll(); void stopOcr(); });
app.on("window-all-closed", () => app.quit());
