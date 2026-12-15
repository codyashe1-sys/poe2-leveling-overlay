import { app, BrowserWindow } from "electron";
import path from "node:path";

function createWindow(): BrowserWindow {
  const win = new BrowserWindow({
    width: 420, height: 520, x: 20, y: 120,
    transparent: true, frame: false, alwaysOnTop: true,
    focusable: false, skipTaskbar: true, hasShadow: false, resizable: false,
  });
  win.setAlwaysOnTop(true, "screen-saver");
  win.setIgnoreMouseEvents(true, { forward: true });
  win.loadFile(path.join(__dirname, "..", "renderer", "index.html"));
  return win;
}

app.whenReady().then(createWindow);
app.on("window-all-closed", () => app.quit());
