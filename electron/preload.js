/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

// Safe preload script to allow secure native IPC dialog structures if requested in future.
const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("electronAPI", {
  platform: process.platform,
  isWindowsStore: !!process.windowsStore || process.env.NUDGEFILE_STORE_BUILD === "true",
  sendNotification: (title, body) => {
    new Notification(title, { body });
  },
  selectFolder: () => ipcRenderer.invoke("dialog:selectFolder"),
  selectFolders: () => ipcRenderer.invoke("dialog:selectFolders"),
  suggestImageNames: (filePath) => ipcRenderer.invoke("ollama:suggestImageNames", { filePath }),
  checkOllamaStatus: () => ipcRenderer.invoke("ollama:checkStatus"),
  updateSettings: (settings) => ipcRenderer.invoke("settings:update", settings),
  getVersion: () => ipcRenderer.invoke("app:getVersion"),
  getApiToken: () => ipcRenderer.invoke("app:getApiToken"),
  createPolarCheckout: () => ipcRenderer.invoke("polar:createCheckout"),
  getPolarCheckoutStatus: (checkoutId) => ipcRenderer.invoke("polar:getCheckoutStatus", { checkoutId }),
  checkForUpdates: () => ipcRenderer.invoke("updates:checkForUpdates"),
  restartAndInstall: () => ipcRenderer.invoke("updates:restartAndInstall"),
  onUpdateStatus: (callback) => {
    const listener = (_, data) => callback(data);
    ipcRenderer.on("updates:status", listener);
    return () => {
      ipcRenderer.removeListener("updates:status", listener);
    };
  },
  onPaymentSuccess: (callback) => {
    const listener = (_, data) => callback(data);
    ipcRenderer.on("payment:success", listener);
    return () => {
      ipcRenderer.removeListener("payment:success", listener);
    };
  }
});
