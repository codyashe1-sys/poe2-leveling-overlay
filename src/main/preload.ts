import { contextBridge, ipcRenderer } from "electron";
contextBridge.exposeInMainWorld("overlay", {
  onView: (cb: (v: unknown) => void) => ipcRenderer.on("view", (_e, v) => cb(v)),
  onStatus: (cb: (s: { logFound: boolean; interactive: boolean }) => void) => ipcRenderer.on("status", (_e, s) => cb(s)),
  toggleItem: (id: string) => ipcRenderer.send("toggle-item", id),
  acceptSuggestion: () => ipcRenderer.send("accept-suggestion"),
  undo: () => ipcRenderer.send("undo"),
  next: () => ipcRenderer.send("next"),
  prev: () => ipcRenderer.send("prev"),
  pickLog: () => ipcRenderer.send("pick-log"),
});
