import { app, BrowserWindow, dialog, globalShortcut, ipcMain, screen } from "electron";
import fs from "node:fs";
import path from "node:path";
import { Controller } from "./controller";
import { LogTailer } from "../core/logTailer";
import { JsonStore, isSavedState, type SavedState } from "../core/store";
import { loadRoute, loadChecklist } from "../core/route";
import { findClientLog, saveLogPath, loadOcrRegion, loadWindowPos, saveWindowPos, loadMinimized, saveMinimized, loadOcrEnabled } from "./settings";
import { captureQuestRegion, recognise, stopOcr } from "./ocr";
import { autoUpdater } from "electron-updater";

let win: BrowserWindow;
let tailer: LogTailer | null = null;
let hidden = false;
let controller: Controller;

const readJson = (f: string) => JSON.parse(fs.readFileSync(path.join(__dirname, "..", "data", f), "utf8"));

function pushStatus(): void {
  win.webContents.send("status", { logFound: tailer !== null, version: app.getVersion(), minimized: loadMinimized(app.getPath("userData")) });
}
function startTailer(): void {
  tailer?.stop(); tailer = null;
  const p = findClientLog(app.getPath("userData"));
  if (p) { tailer = new LogTailer(p, l => controller.handleLine(l)); tailer.start(); }
  pushStatus();
}
/** Saved position if it is still on a connected screen, else the top-left default. */
function startPos(): { x: number; y: number } {
  const p = loadWindowPos(app.getPath("userData"));
  const onScreen = p && screen.getAllDisplays().some(d => { const a = d.workArea; return p.x >= a.x - 50 && p.x < a.x + a.width - 50 && p.y >= a.y - 10 && p.y < a.y + a.height - 50; });
  return onScreen ? p! : { x: 20, y: 120 };
}

function createWindow(): void {
  win = new BrowserWindow({
    width: 420, height: 900, ...startPos(),
    transparent: true, frame: false, alwaysOnTop: true, focusable: false,
    skipTaskbar: true, hasShadow: false, resizable: false,
    webPreferences: { preload: path.join(__dirname, "preload.js"), contextIsolation: true },
  });
  win.setAlwaysOnTop(true, "screen-saver");
  win.loadFile(path.join(__dirname, "..", "renderer", "index.html"));
  // Surface renderer problems in the terminal instead of failing silently.
  win.webContents.on("console-message", (e) => { const d = e as unknown as { level?: string; message?: string }; if (d.level === "error" || d.level === "warning") console.error("[renderer]", d.message); });
  win.webContents.on("preload-error", (_e, p, err) => console.error("[preload]", p, err));
  win.webContents.on("did-finish-load", () => {
    pushStatus(); win.webContents.send("view", controller.getView());
    // Dev check: OVERLAY_CAPTURE=<file.png> saves a screenshot of the panel and quits.
    const out = process.env.OVERLAY_CAPTURE;
    if (out && process.env.OVERLAY_CAPTURE_JS) setTimeout(() => win.webContents.executeJavaScript(process.env.OVERLAY_CAPTURE_JS!), 400);
    if (out && process.env.OVERLAY_CAPTURE_MIN) setTimeout(() => win.webContents.executeJavaScript("document.getElementById('minBtn').click()"), 400);
    if (out) setTimeout(async () => { console.log("[capture] window size", win.getSize().join("x")); fs.writeFileSync(out, (await win.webContents.capturePage()).toPNG()); app.quit(); }, 1200);
  });
}

if (process.env.OVERLAY_CAPTURE && process.env.OVERLAY_USERDATA) app.setPath("userData", process.env.OVERLAY_USERDATA);

// Only one overlay at a time: a second launch just quits (it would fight over hotkeys and stack windows).
if (!process.env.OVERLAY_CAPTURE && !app.requestSingleInstanceLock()) app.quit();

app.whenReady().then(() => {
  const store = new JsonStore<SavedState>(path.join(app.getPath("userData"), "progress.json"), { index: 0, checked: {} }, isSavedState);
  controller = new Controller({ route: loadRoute(readJson("act1.json")), checklist: loadChecklist(readJson("checklist.json")), store });
  controller.onChange(v => win.webContents.send("view", v));
  createWindow();
  startTailer();

  // Installed builds check GitHub Releases on launch; an update downloads in the background and installs on quit.
  if (app.isPackaged) {
    autoUpdater.on("error", e => console.error("[update]", e?.message ?? e));
    autoUpdater.checkForUpdatesAndNotify().catch(e => console.error("[update]", e?.message ?? e));
  }

  // Drag anywhere on the panel to move the window; position is saved when the drag ends.
  ipcMain.on("drag-move", (_e, dx: number, dy: number) => {
    if (!Number.isFinite(dx) || !Number.isFinite(dy)) return;
    const [x, y] = win.getPosition(); win.setPosition(Math.round(x + dx), Math.round(y + dy));
  });
  ipcMain.on("drag-end", () => { const [x, y] = win.getPosition(); saveWindowPos(app.getPath("userData"), { x, y }); });
  // Fit the window to the panel (full or minimized) so only the panel itself blocks game clicks.
  ipcMain.on("panel-size", (_e, h: number) => { if (!Number.isFinite(h) || h <= 50 || h >= 2000) return;
    // Windows ignores setSize on a non-resizable window, so allow it just for this call.
    win.setResizable(true); win.setSize(420, Math.ceil(h)); win.setResizable(false); });
  ipcMain.on("set-minimized", (_e, on: boolean) => saveMinimized(app.getPath("userData"), on === true));
  ipcMain.on("toggle-item", (_e, id: string) => controller.toggleItem(String(id)));
  ipcMain.on("accept-suggestion", () => controller.acceptSuggestion());
  ipcMain.on("reset", () => controller.reset());
  ipcMain.on("quit", () => app.quit());
  ipcMain.on("undo", () => controller.undoAutoMove());
  ipcMain.on("next", () => controller.next());
  ipcMain.on("prev", () => controller.prev());
  ipcMain.on("pick-log", async () => {
    const r = await dialog.showOpenDialog({ title: "Select PoE 2 Client.txt", properties: ["openFile"], filters: [{ name: "Client.txt", extensions: ["txt"] }] });
    if (!r.canceled && r.filePaths[0]) { saveLogPath(app.getPath("userData"), r.filePaths[0]); startTailer(); }
  });

  let ocrBusy = false;
  setInterval(async () => {
    if (ocrBusy || hidden || !loadOcrEnabled(app.getPath("userData"))) return;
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
});
app.on("will-quit", () => { globalShortcut.unregisterAll(); void stopOcr(); });
app.on("window-all-closed", () => app.quit());
