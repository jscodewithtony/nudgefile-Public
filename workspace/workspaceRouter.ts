import { Router } from "express";
import path from "path";
import fs from "fs";
import { shell } from "electron";
import { exec } from "child_process";
import {
  filesList,
  isScanning,
  setScanningStatus,
  refreshFiles,
  addSseClient,
  filterSseClients,
  broadcastStateUpdate,
  broadcastNotification
} from "./workspaceService.js";
import { monitoredFolders } from "../monitoring/monitoringService.js";
import { appSettings } from "../settings/settingsService.js";
import { activityLogList } from "../history/historyService.js";
import { renameRules } from "../rename/renameService.js";
import { workflowRules, workflowActivity } from "../services/organizerService.js";

export function createWorkspaceRouter() {
  const router = Router();

  router.get("/api/workspace/state", (req, res) => {
    refreshFiles();
    res.json({
      files: filesList,
      folders: monitoredFolders,
      activityLog: activityLogList,
      workflowRules: workflowRules,
      workflowActivity: workflowActivity,
      settings: appSettings,
      rules: renameRules
    });
  });

  router.get("/api/workspace/events", (req, res) => {
    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");

    addSseClient(res);

    refreshFiles();
    const initialPayload = {
      type: "state-update",
      data: {
        files: filesList,
        folders: monitoredFolders,
        activityLog: activityLogList,
        workflowRules: workflowRules,
        workflowActivity: workflowActivity,
        settings: appSettings,
        rules: renameRules
      }
    };
    res.write(`data: ${JSON.stringify(initialPayload)}\n\n`);

    req.on("close", () => {
      filterSseClients(res);
    });
  });

  router.post("/api/workspace/scanning", (req, res) => {
    const { active } = req.body;
    if (typeof active === "boolean") {
      setScanningStatus(active);
      broadcastStateUpdate();
      broadcastNotification(isScanning ? "Background folder scanning active" : "Background folder scanning paused");
      return res.json({ success: true, isScanning });
    }
    res.status(400).json({ error: "Invalid active parameter type." });
  });

  router.post("/api/workspace/reveal", (req, res) => {
    const { folder } = req.body;
    if (!folder) return res.status(400).json({ error: "Missing folder parameter." });

    try {
      const absolutePath = path.resolve(folder);
      
      // Strict authorization verification
      let isAuthorized = false;
      for (const f of monitoredFolders) {
        if (f.isActive && absolutePath.startsWith(path.resolve(f.path))) {
          isAuthorized = true;
          break;
        }
      }

      if (!isAuthorized) {
        return res.status(403).json({ error: "Forbidden: Not in an active monitored folder." });
      }

      if (fs.existsSync(absolutePath)) {
        shell.openPath(absolutePath);
        res.json({ success: true });
      } else {
        res.status(404).json({ error: "Folder does not exist." });
      }
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  router.get("/api/files/preview", (req, res) => {
    const { id } = req.query;
    if (!id || typeof id !== "string") {
      return res.status(400).send("Missing file id parameter.");
    }

    try {
      let fullPath = "";
      const file = filesList.find(f => f.id === id);
      if (file) {
        fullPath = path.join(file.folder, file.currentName);
      } else {
        fullPath = Buffer.from(id, "base64url").toString("utf-8");
      }

      // Hardening path traversal prevention
      const absoluteFullPath = path.resolve(fullPath);
      let isAuthorized = false;
      for (const folder of monitoredFolders) {
        if (folder.isActive && absoluteFullPath.startsWith(path.resolve(folder.path))) {
          isAuthorized = true;
          break;
        }
      }

      if (!isAuthorized) {
        return res.status(403).send("Forbidden: Not in authorized folder.");
      }

      if (!fs.existsSync(absoluteFullPath)) {
        return res.status(404).send("File not found.");
      }

      res.sendFile(absoluteFullPath);
    } catch (err) {
      res.status(500).send("Error reading file preview.");
    }
  });

  router.get("/api/files/preview/text", (req, res) => {
    const { id } = req.query;
    if (!id || typeof id !== "string") {
      return res.status(400).send("Missing file id parameter.");
    }

    try {
      let fullPath = "";
      const file = filesList.find(f => f.id === id);
      if (file) {
        fullPath = path.join(file.folder, file.currentName);
      } else {
        fullPath = Buffer.from(id, "base64url").toString("utf-8");
      }

      // Hardening path traversal prevention
      const absoluteFullPath = path.resolve(fullPath);
      let isAuthorized = false;
      for (const folder of monitoredFolders) {
        if (folder.isActive && absoluteFullPath.startsWith(path.resolve(folder.path))) {
          isAuthorized = true;
          break;
        }
      }

      if (!isAuthorized) {
        return res.status(403).send("Forbidden: Not in authorized folder.");
      }

      if (!fs.existsSync(absoluteFullPath)) {
        return res.status(404).send("File not found.");
      }

      const stat = fs.statSync(absoluteFullPath);
      if (stat.size > 2 * 1024 * 1024) {
        return res.send("File is too large to preview.");
      }

      const text = fs.readFileSync(absoluteFullPath, "utf-8");
      res.send(text);
    } catch (err) {
      res.status(500).send("Error reading text preview.");
    }
  });

  router.post("/api/organiser/files/hash", (req, res) => {
    const { fileId, visualHash } = req.body;
    if (!fileId || !visualHash) {
      return res.status(400).json({ error: "Missing fileId or visualHash parameters." });
    }

    const file = filesList.find(f => f.id === fileId);
    if (!file) {
      return res.status(404).json({ error: "File not found." });
    }

    file.visualHash = visualHash;
    res.json({ success: true });
  });

  return router;
}
