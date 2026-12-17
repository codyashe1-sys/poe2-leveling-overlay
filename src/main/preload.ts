import { contextBridge, ipcRenderer } from "electron";
contextBridge.exposeInMainWorld("overlay", {
  onView: (cb: (v: unknown) => void) => ipcRenderer.on("view", (_e, v) => cb(v)),
  onStatus: (cb: (s: { logFound: boolean; minimized: boolean; version: string }) => void) => ipcRenderer.on("status", (_e, s) => cb(s)),
  toggleItem: (id: string) => ipcRenderer.send("toggle-item", id),
  acceptSuggestion: () => ipcRenderer.send("accept-suggestion"),
  reset: () => ipcRenderer.send("reset"),
  quit: () => ipcRenderer.send("quit"),
  undo: () => ipcRenderer.send("undo"),
  next: () => ipcRenderer.send("next"),
  prev: () => ipcRenderer.send("prev"),
  dragMove: (dx: number, dy: number) => ipcRenderer.send("drag-move", dx, dy),
  setMinimized: (on: boolean) => ipcRenderer.send("set-minimized", on),
  dragEnd: () => ipcRenderer.send("drag-end"),
  panelSize: (h: number) => ipcRenderer.send("panel-size", h),
  pickLog: () => ipcRenderer.send("pick-log"),
});
