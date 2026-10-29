const { contextBridge, ipcRenderer } = require("electron");

/**
 * The preload script exposes only a minimal, strictly isolated API
 * to the renderer process via `contextBridge`.
 * Direct access to Node.js APIs or IPC internals is forbidden.
 */
contextBridge.exposeInMainWorld("electronAPI", {
  isElectron: true,
  platform: process.platform,
  minimize: () => ipcRenderer.send("window-minimize"),
  maximize: () => ipcRenderer.send("window-maximize"),
  close: () => ipcRenderer.send("window-close"),
  print: (options) => ipcRenderer.send("print-page", options),
  savePDF: (options) => ipcRenderer.invoke("save-pdf", options),
  openExternal: (url) => ipcRenderer.send("open-external", url),
});
