import { Router } from "express";
import {
  addMonitoredFolder,
  removeMonitoredFolder,
  toggleMonitoredFolder,
  monitoredFolders,
  getQuickSelectFolders
} from "./monitoringService.js";
import {
  filesList,
  refreshFiles,
  broadcastStateUpdate,
  broadcastNotification
} from "../workspace/workspaceService.js";
import { activityLogList } from "../history/historyService.js";
import { performance } from "perf_hooks";

export function createMonitoringRouter() {
  const router = Router();

  router.get("/api/workspace/quick-select-folders", (req, res) => {
    try {
      const folders = getQuickSelectFolders();
      res.json({ folders });
    } catch (err: any) {
      res.status(500).json({ error: err.message || "Failed to retrieve quick select folders." });
    }
  });

  router.post("/api/workspace/folders", (req, res) => {
    const { path: folderPath } = req.body;
    const startRegister = performance.now();

    try {
      const folder = addMonitoredFolder(folderPath);
      const registerDuration = performance.now() - startRegister;
      console.log(`[Folders] Registered new folder "${folderPath}" in ${registerDuration.toFixed(2)}ms.`);

      // Respond instantly to client
      res.json({
        files: filesList,
        folders: monitoredFolders,
        activityLog: activityLogList
      });

      // Run scanning in background
      setImmediate(async () => {
        const startScan = performance.now();
        await refreshFiles();
        broadcastStateUpdate();
        broadcastNotification(`Registered new folder path: ${folder.path}`);
        const scanDuration = performance.now() - startScan;
        console.log(`[Folders] Background scan for new folder registered in ${scanDuration.toFixed(2)}ms.`);
      });
    } catch (err: any) {
      res.status(400).json({ error: err.message || "Failed to add monitored folder." });
    }
  });

  router.delete("/api/workspace/folders", (req, res) => {
    const { id } = req.query;
    if (!id || typeof id !== "string") {
      return res.status(400).json({ error: "Missing folder identity parameters." });
    }

    try {
      removeMonitoredFolder(id);

      // Respond instantly to client
      res.json({
        files: filesList,
        folders: monitoredFolders,
        activityLog: activityLogList
      });

      // Run background task
      setImmediate(async () => {
        await refreshFiles();
        broadcastStateUpdate();
        broadcastNotification("Removed directory monitoring filter");
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message || "Failed to remove folder." });
    }
  });

  router.post("/api/workspace/folders/toggle", (req, res) => {
    const { id } = req.body;
    if (!id) return res.status(400).json({ error: "Missing folder identity parameters." });

    try {
      toggleMonitoredFolder(id);

      // Respond instantly to client
      res.json({
        files: filesList,
        folders: monitoredFolders,
        activityLog: activityLogList
      });

      // Run background task
      setImmediate(async () => {
        await refreshFiles();
        broadcastStateUpdate();
        broadcastNotification("Toggled monitor active constraints");
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message || "Failed to toggle folder state." });
    }
  });

  return router;
}
