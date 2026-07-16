import { Router } from "express";
import fs from "fs";
import path from "path";
import {
  renameRules,
  createOrUpdateRenameRule,
  deleteRenameRule,
  toggleRenameRule,
  recentlyRenamedFiles,
  normalizePathForCache
} from "./renameService.js";
import {
  filesList,
  broadcastStateUpdate,
  broadcastNotification
} from "../workspace/workspaceService.js";
import { activityLogList } from "../history/historyService.js";
import { scanRenameRulesEngine } from "../services/organizerService.js";

export function createRenameRouter() {
  const router = Router();

  router.get("/api/rules", (req, res) => {
    res.json({ rules: renameRules });
  });

  router.post("/api/rules", (req, res) => {
    const ruleData = req.body;
    if (!ruleData || !ruleData.id || !ruleData.name) {
      return res.status(400).json({ error: "Missing required rule fields (id, name)." });
    }

    createOrUpdateRenameRule(ruleData);
    scanRenameRulesEngine();
    broadcastNotification(`Rule updated/created: ${ruleData.name}`);
    broadcastStateUpdate();
    res.json({ success: true, rules: renameRules });
  });

  router.delete("/api/rules", (req, res) => {
    const { id } = req.query;
    if (!id || typeof id !== "string") {
      return res.status(400).json({ error: "Missing rule id parameter." });
    }
    deleteRenameRule(id);
    broadcastStateUpdate();
    broadcastNotification("Deleted automation rule");
    res.json({ success: true, rules: renameRules });
  });

  router.post("/api/rules/toggle", (req, res) => {
    const { id } = req.body;
    if (!id) return res.status(400).json({ error: "Missing rule id." });

    const { toggledName, nextState } = toggleRenameRule(id);
    scanRenameRulesEngine();
    broadcastNotification(`Rule "${toggledName}" ${nextState ? "activated" : "deactivated"}`);
    broadcastStateUpdate();
    res.json({ success: true, rules: renameRules });
  });

  router.post("/api/workspace/files/rename", (req, res) => {
    const { fileId, ruleName, newName } = req.body;
    if (!fileId || !newName) return res.status(400).json({ error: "Missing rename parameters." });

    const file = filesList.find(f => f.id === fileId);
    if (!file) return res.status(404).json({ error: "File not found in index." });

    const oldFullPath = path.join(file.folder, file.currentName);
    const newFullPath = path.join(file.folder, newName);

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

      file.status = "renamed";
      file.previousName = file.currentName;
      file.currentName = newName;
      file.ruleName = ruleName;
      file.renamedAt = new Date();

      activityLogList.unshift({
        id: `log-${Date.now()}`,
        timestamp: new Date(),
        fileName: file.originalName,
        folder: file.folder,
        action: "renamed",
        details: `Renamed file ${file.previousName} to ${newName} using rule "${ruleName}"`
      });

      broadcastStateUpdate();
      broadcastNotification(`Successfully applied rename: ${newName}`);

      res.json({
        files: filesList,
        folders: [],
        activityLog: activityLogList
      });
    } catch (err: any) {
      console.error("[Nudgefile Backend] Rename error:", err);
      res.status(500).json({ error: `System rename execution failed: ${err.message}` });
    }
  });

  return router;
}
