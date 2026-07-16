import { Router } from "express";
import fs from "fs";
import path from "path";
import { appSettings } from "../settings/settingsService.js";
import { activityLogList, clearActivityLog } from "./historyService.js";
import {
  filesList,
  broadcastStateUpdate,
  broadcastNotification
} from "../workspace/workspaceService.js";
import { recentlyRenamedFiles, normalizePathForCache } from "../rename/renameService.js";

export function createHistoryRouter() {
  const router = Router();

  router.delete("/api/workspace/logs", (req, res) => {
    clearActivityLog();
    broadcastStateUpdate();
    res.json({ activityLog: activityLogList });
  });

  router.post("/api/workspace/files/undo", (req, res) => {
    if (!appSettings.enableUndo) {
      return res.status(400).json({ error: "Undo features are disabled in Settings." });
    }

    const { fileId } = req.body;
    if (!fileId) return res.status(400).json({ error: "Missing undo parameters." });

    const file = filesList.find(f => f.id === fileId);
    if (!file || !file.previousName) {
      return res.status(404).json({ error: "Rename history not found for file." });
    }

    const oldFullPath = path.join(file.folder, file.currentName);
    const newFullPath = path.join(file.folder, file.previousName);

    try {
      if (fs.existsSync(oldFullPath)) {
        fs.renameSync(oldFullPath, newFullPath);
      }

      const normalizedOld = normalizePathForCache(oldFullPath);
      const normalizedNew = normalizePathForCache(newFullPath);
      recentlyRenamedFiles.add(normalizedOld);
      recentlyRenamedFiles.add(normalizedNew);
      setTimeout(() => {
        recentlyRenamedFiles.delete(normalizedOld);
        recentlyRenamedFiles.delete(normalizedNew);
      }, 10000);

      const undoneName = file.currentName;
      file.status = "detected";
      file.currentName = file.previousName;
      file.previousName = undefined;
      file.ruleName = undefined;
      file.renamedAt = undefined;

      activityLogList.unshift({
        id: `log-${Date.now()}`,
        timestamp: new Date(),
        fileName: file.originalName,
        folder: file.folder,
        action: "detected",
        details: `Reverted rename: Returned ${undoneName} back to ${file.currentName}`
      } as any);

      broadcastStateUpdate();
      broadcastNotification(`Successfully reverted rename of: ${file.currentName}`);

      res.json({
        files: filesList,
        folders: [],
        activityLog: activityLogList
      });
    } catch (err: any) {
      console.error("[Nudgefile Backend] Undo error:", err);
      res.status(500).json({ error: `System undo execution failed: ${err.message}` });
    }
  });

  return router;
}
