import { Router } from "express";
import fs from "fs";
import path from "path";
import {
  workflowRules,
  workflowActivity,
  saveWorkflowRules,
  saveWorkflowActivity,
  cleanPendingActivity,
  scanWorkflowFolders,
  scanRenameRulesEngine,
  scoreGroupFiles,
  getHammingDistance,
  getFilenameSimilarity,
  restoreFromRecycleBin,
  resolveRenamePattern,
  RULES_FILE,
  ACTIVITY_FILE,
  processedRuleSignatures
} from "./organizerService.js";
import {
  filesList,
  refreshFiles,
  ignoredDuplicates,
  broadcastStateUpdate,
  broadcastNotification
} from "../workspace/workspaceService.js";
import { validateAndSanitizePath, isSystemRestrictedPath, monitoredFolders } from "../monitoring/monitoringService.js";
import { recentlyRenamedFiles, recentEvents, normalizePathForCache } from "../rename/renameService.js";
import { activityLogList } from "../history/historyService.js";
import { appSettings, DEFAULT_SETTINGS, updateSettings, SETTINGS_FILE } from "../settings/settingsService.js";
import { WorkflowRule, WorkflowActivity, DuplicateGroup, DuplicateFile } from "../src/types.js";
import { isSupportedExtension } from "../workspace/workspaceService.js";

export function createOrganizerRouter() {
  const router = Router();

  router.get("/api/organiser/duplicates", (req, res) => {
    try {
      const candidateFiles = filesList.filter(f => {
        if (!isSupportedExtension(f.currentName)) return false;
        if (f.status !== "detected") return false;
        if (ignoredDuplicates.has(f.id)) return false;
        const fullPath = path.join(f.folder, f.currentName);
        return fs.existsSync(fullPath);
      });

      const exactGroups: Record<string, typeof filesList> = {};
      for (const f of candidateFiles) {
        if (f.fileHash) {
          if (!exactGroups[f.fileHash]) {
            exactGroups[f.fileHash] = [];
          }
          exactGroups[f.fileHash].push(f);
        }
      }

      const groups: DuplicateGroup[] = [];

      for (const [hash, list] of Object.entries(exactGroups)) {
        if (list.length >= 2) {
          const scoredFiles = scoreGroupFiles(list);
          const files: DuplicateFile[] = scoredFiles.map(sf => {
            const f = sf.file;
            return {
              id: f.id,
              originalName: f.originalName,
              currentName: f.currentName,
              folder: f.folder,
              size: f.size,
              sizeBytes: f.sizeBytes || 0,
              width: f.width,
              height: f.height,
              detectedAt: f.detectedAt,
              modifiedAt: f.modifiedAt || f.detectedAt,
              fileHash: f.fileHash,
              visualHash: f.visualHash,
              similarity: 100,
              isRecommendation: sf.isRecommended,
              recommendationReason: sf.reason
            };
          });

          groups.push({
            id: `group-exact-${hash}`,
            type: "exact",
            files
          });
        }
      }

      const exactFileIds = new Set<string>();
      for (const g of groups) {
        for (const f of g.files) {
          exactFileIds.add(f.id);
        }
      }

      const similarCandidates = candidateFiles.filter(f => !exactFileIds.has(f.id));

      const processedSimilarIds = new Set<string>();
      const similarGroupsList: typeof filesList[] = [];

      for (let i = 0; i < similarCandidates.length; i++) {
        const f1 = similarCandidates[i];
        if (processedSimilarIds.has(f1.id)) continue;

        const currentCluster = [f1];
        for (let j = i + 1; j < similarCandidates.length; j++) {
          const f2 = similarCandidates[j];
          if (processedSimilarIds.has(f2.id)) continue;

          let isSimilar = false;

          if (f1.visualHash && f2.visualHash && f1.visualHash !== "error" && f2.visualHash !== "error") {
            const distance = getHammingDistance(f1.visualHash, f2.visualHash);
            if (distance <= 10) {
              isSimilar = true;
            }
          }

          if (!isSimilar && f1.sizeBytes && f2.sizeBytes) {
            const sizeDiff = Math.abs(f1.sizeBytes - f2.sizeBytes) / Math.max(f1.sizeBytes, f2.sizeBytes);
            if (sizeDiff <= 0.20) {
              const fileSim = getFilenameSimilarity(f1.currentName, f2.currentName);
              if (fileSim >= 0.7) {
                isSimilar = true;
              }
            }
          }

          if (isSimilar) {
            currentCluster.push(f2);
          }
        }

        if (currentCluster.length >= 2) {
          for (const file of currentCluster) {
            processedSimilarIds.add(file.id);
          }
          similarGroupsList.push(currentCluster);
        }
      }

      for (const cluster of similarGroupsList) {
        const scoredFiles = scoreGroupFiles(cluster);
        const refFile = scoredFiles.find(sf => sf.isRecommended)?.file || cluster[0];

        const files: DuplicateFile[] = scoredFiles.map(sf => {
          const f = sf.file;
          let similarity = 90;
          if (f.id === refFile.id) {
            similarity = 100;
          } else {
            if (f.visualHash && refFile.visualHash && f.visualHash !== "error" && refFile.visualHash !== "error") {
              const distance = getHammingDistance(f.visualHash, refFile.visualHash);
              similarity = Math.round(100 - (distance / 64) * 100);
            } else {
              const fileSim = getFilenameSimilarity(f.currentName, refFile.currentName);
              similarity = Math.round(fileSim * 100);
            }
          }

          return {
            id: f.id,
            originalName: f.originalName,
            currentName: f.currentName,
            folder: f.folder,
            size: f.size,
            sizeBytes: f.sizeBytes || 0,
            width: f.width,
            height: f.height,
            detectedAt: f.detectedAt,
            modifiedAt: f.modifiedAt || f.detectedAt,
            fileHash: f.fileHash,
            visualHash: f.visualHash,
            similarity,
            isRecommendation: sf.isRecommended,
            recommendationReason: sf.reason
          };
        });

        groups.push({
          id: `group-similar-${refFile.id}`,
          type: "similar",
          files
        });
      }

      res.json({ groups });
    } catch (err: any) {
      console.error("[Nudgefile Backend] Duplicates retrieval error:", err);
      res.status(500).json({ error: err.message || "Failed to fetch duplicate groups." });
    }
  });

  router.post("/api/organiser/duplicates/action", async (req, res) => {
    const { fileId, action, newName } = req.body;
    if (!fileId || !action) {
      return res.status(400).json({ error: "Missing fileId or action." });
    }

    const file = filesList.find(f => f.id === fileId);
    if (!file) {
      return res.status(404).json({ error: "File not found in index." });
    }

    const srcPath = path.join(file.folder, file.currentName);

    try {
      if (action === "keep" || action === "ignore") {
        ignoredDuplicates.add(fileId);
        broadcastNotification(`File ${file.currentName} marked as ${action === "keep" ? "kept" : "ignored"}`);
        broadcastStateUpdate();
        return res.json({ success: true });
      }

      if (!fs.existsSync(srcPath)) {
        throw new Error(`File no longer exists: ${srcPath}`);
      }

      const extIdx = file.currentName.lastIndexOf(".");
      const ext = extIdx !== -1 ? file.currentName.substring(extIdx + 1) : "unknown";

      if (action === "archive") {
        const destDir = path.join(file.folder, "Archive");
        const destPath = path.join(destDir, file.currentName);

        if (!fs.existsSync(destDir)) {
          await fs.promises.mkdir(destDir, { recursive: true });
        }

        if (fs.existsSync(destPath)) {
          throw new Error(`File named "${file.currentName}" already exists in Archive folder.`);
        }

        await fs.promises.rename(srcPath, destPath);

        const actItem: WorkflowActivity = {
          id: `wfa-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
          timestamp: new Date(),
          ruleName: "Duplicate Archive",
          fileName: file.currentName,
          originalFileName: file.currentName,
          fileType: ext,
          sourcePath: file.folder,
          targetPath: destDir,
          action: "Move File",
          status: "moved"
        };

        workflowActivity.unshift(actItem);
        saveWorkflowActivity();

        activityLogList.unshift({
          id: `log-${Date.now()}`,
          timestamp: new Date(),
          fileName: file.currentName,
          folder: file.folder,
          action: "renamed",
          details: `Moved file ${file.currentName} to Archive folder`
        } as any);

        ignoredDuplicates.add(fileId);
        file.status = "ignored";

        broadcastNotification(`Archived file: ${file.currentName}`);
        await refreshFiles();
        broadcastStateUpdate();
        return res.json({ success: true });
      }

      if (action === "trash") {
        let targetPathStr = "";
        let detailsStr = "";
        let notificationStr = "";

        if (process.versions.electron) {
          try {
            const { shell } = await import("electron");
            await shell.trashItem(srcPath);
            targetPathStr = "Recycle Bin";
            detailsStr = `Moved file ${file.currentName} to Recycle Bin`;
            notificationStr = `Moved file to Recycle Bin: ${file.currentName}`;
          } catch (err: any) {
            console.error("[Nudgefile Backend] shell.trashItem error:", err);
            throw new Error(`Failed to move file to Recycle Bin: ${err.message}`);
          }
        } else {
          const destDir = path.join(file.folder, ".Trash");
          const destPath = path.join(destDir, file.currentName);

          if (!fs.existsSync(destDir)) {
            await fs.promises.mkdir(destDir, { recursive: true });
          }

          if (fs.existsSync(destPath)) {
            throw new Error(`File named "${file.currentName}" already exists in Trash folder.`);
          }

          await fs.promises.rename(srcPath, destPath);
          targetPathStr = destDir;
          detailsStr = `Moved file ${file.currentName} to local Trash (.Trash)`;
          notificationStr = `Moved file to Trash: ${file.currentName}`;
        }

        const actItem: WorkflowActivity = {
          id: `wfa-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
          timestamp: new Date(),
          ruleName: "Duplicate Trash",
          fileName: file.currentName,
          originalFileName: file.currentName,
          fileType: ext,
          sourcePath: file.folder,
          targetPath: targetPathStr,
          action: "Move File",
          status: "moved"
        };

        workflowActivity.unshift(actItem);
        saveWorkflowActivity();

        activityLogList.unshift({
          id: `log-${Date.now()}`,
          timestamp: new Date(),
          fileName: file.currentName,
          folder: file.folder,
          action: "renamed",
          details: detailsStr
        } as any);

        ignoredDuplicates.add(fileId);
        file.status = "ignored";

        broadcastNotification(notificationStr);
        await refreshFiles();
        broadcastStateUpdate();
        return res.json({ success: true });
      }

      if (action === "rename") {
        if (!newName) {
          throw new Error("New filename was not specified.");
        }

        const destPath = path.join(file.folder, newName);

        if (fs.existsSync(destPath)) {
          throw new Error(`File named "${newName}" already exists in the folder.`);
        }

        await fs.promises.rename(srcPath, destPath);

        const actItem: WorkflowActivity = {
          id: `wfa-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
          timestamp: new Date(),
          ruleName: "Duplicate Rename",
          fileName: newName,
          originalFileName: file.currentName,
          fileType: ext,
          sourcePath: file.folder,
          targetPath: newName,
          action: "Rename File",
          status: "renamed"
        };

        workflowActivity.unshift(actItem);
        saveWorkflowActivity();

        activityLogList.unshift({
          id: `log-${Date.now()}`,
          timestamp: new Date(),
          fileName: newName,
          folder: file.folder,
          action: "renamed",
          details: `Renamed duplicate file ${file.currentName} to ${newName}`
        } as any);

        file.previousName = file.currentName;
        file.currentName = newName;
        file.renamedAt = new Date();
        file.status = "renamed";

        const normalizedDest = normalizePathForCache(destPath);
        recentlyRenamedFiles.add(normalizedDest);
        setTimeout(() => {
          recentlyRenamedFiles.delete(normalizedDest);
        }, 10000);

        broadcastNotification(`Renamed duplicate file: ${newName}`);
        await refreshFiles();
        broadcastStateUpdate();
        return res.json({ success: true });
      }

      throw new Error(`Action "${action}" is not supported.`);
    } catch (err: any) {
      console.error("[Nudgefile Backend] Duplicate action execution error:", err);
      res.status(500).json({ error: err.message || "Failed to execute duplicate cleanup action." });
    }
  });

  router.get("/api/organiser/rules", (req, res) => {
    res.json({ rules: workflowRules });
  });

  router.post("/api/organiser/rules", (req, res) => {
    const ruleData = req.body;
    if (!ruleData.name || !Array.isArray(ruleData.sourceFolderPaths) || !ruleData.targetFolder) {
      return res.status(400).json({ error: "Missing required rule parameters." });
    }

    const validSourcePaths: string[] = [];
    for (const sp of ruleData.sourceFolderPaths) {
      try {
        const resolved = validateAndSanitizePath(sp);
        validSourcePaths.push(resolved);
      } catch (err: any) {
        return res.status(400).json({ error: `Invalid source folder path: ${sp}. ${err.message}` });
      }
    }

    if (ruleData.action !== "Rename File") {
      try {
        if (!ruleData.targetFolder || typeof ruleData.targetFolder !== "string") {
          throw new Error("Invalid path format.");
        }
        let resolved = path.resolve(ruleData.targetFolder);
        resolved = path.normalize(resolved);
        if (ruleData.targetFolder.includes("..") || resolved.includes("..")) {
          throw new Error("Relative path navigation (..) is strictly prohibited.");
        }
        if (isSystemRestrictedPath(resolved)) {
          throw new Error("Access denied: Targeting core operating system paths or directories is restricted.");
        }

        const normDst = resolved.replace(/[\\/]+/g, "/").replace(/\/$/, "").toLowerCase().trim();
        for (const sp of validSourcePaths) {
          const normSrc = sp.replace(/[\\/]+/g, "/").replace(/\/$/, "").toLowerCase().trim();
          if (normSrc === normDst) {
            throw new Error("Source and target folders cannot be the same.");
          }
        }

        ruleData.targetFolder = resolved;
      } catch (err: any) {
        return res.status(400).json({ error: `Invalid target folder path. ${err.message}` });
      }
    }

    const actRules = [...workflowRules];
    if (ruleData.id) {
      const oldRule = workflowRules.find(r => r.id === ruleData.id);
      if (oldRule && oldRule.name !== ruleData.name) {
        const updatedActivity = workflowActivity.map(act => {
          if (act.ruleName === oldRule.name) {
            return { ...act, ruleName: ruleData.name };
          }
          return act;
        });
        workflowActivity.length = 0;
        workflowActivity.push(...updatedActivity);
        saveWorkflowActivity();
      }
      workflowRules.length = 0;
      workflowRules.push(...actRules.map(r => r.id === ruleData.id ? { ...r, ...ruleData, sourceFolderPaths: validSourcePaths } : r));
      broadcastNotification(`Updated workflow rule: ${ruleData.name}`);
    } else {
      const newRule: WorkflowRule = {
        id: `wf-${Date.now()}`,
        name: ruleData.name,
        sourceFolderPaths: validSourcePaths,
        fileType: ruleData.fileType || "All Files",
        action: ruleData.action || "Move File",
        targetFolder: ruleData.targetFolder,
        approvalRequired: ruleData.approvalRequired !== false,
        isActive: true
      };
      workflowRules.push(newRule);
      broadcastNotification(`Created workflow rule: ${newRule.name}`);
    }

    saveWorkflowRules();
    cleanPendingActivity();
    scanWorkflowFolders();
    broadcastStateUpdate();
    res.json({ success: true, rules: workflowRules });
  });

  router.delete("/api/organiser/rules", (req, res) => {
    const { id } = req.query;
    if (!id) return res.status(400).json({ error: "Missing rule id." });

    const remainingRules = workflowRules.filter(r => r.id !== id);
    workflowRules.length = 0;
    workflowRules.push(...remainingRules);
    saveWorkflowRules();
    cleanPendingActivity();
    broadcastStateUpdate();
    broadcastNotification("Deleted workflow automation rule");
    res.json({ success: true, rules: workflowRules });
  });

  router.post("/api/organiser/rules/toggle", (req, res) => {
    const { id } = req.body;
    if (!id) return res.status(400).json({ error: "Missing rule id." });

    const toggledRules = workflowRules.map(r => {
      if (r.id === id) {
        const activeState = !r.isActive;
        broadcastNotification(`Toggled workflow "${r.name}" ${activeState ? "ON" : "OFF"}`);
        return { ...r, isActive: activeState };
      }
      return r;
    });
    workflowRules.length = 0;
    workflowRules.push(...toggledRules);

    saveWorkflowRules();
    cleanPendingActivity();
    scanWorkflowFolders();
    broadcastStateUpdate();
    res.json({ success: true, rules: workflowRules });
  });

  router.get("/api/organiser/activity", (req, res) => {
    res.json({ activity: workflowActivity });
  });

  router.post("/api/organiser/activity/approve", async (req, res) => {
    const { id } = req.body;
    if (!id) return res.status(400).json({ error: "Missing activity id." });

    const act = workflowActivity.find(a => a.id === id);
    if (!act) return res.status(404).json({ error: "Workflow activity item not found." });
    if (act.status !== "pending") return res.status(400).json({ error: "Activity is already processed." });

    let srcPath: string;
    try {
      const srcStat = fs.statSync(act.sourcePath);
      if (srcStat.isFile()) {
        srcPath = act.sourcePath;
      } else {
        srcPath = path.join(act.sourcePath, act.fileName);
      }
    } catch {
      srcPath = path.join(act.sourcePath, act.fileName);
    }

    if (!fs.existsSync(srcPath)) {
      act.status = "failed";
      act.errorMessage = `Source file does not exist at path: ${srcPath}`;
      saveWorkflowActivity();
      broadcastStateUpdate();
      return res.status(400).json({ error: act.errorMessage });
    }

    const srcDir = path.dirname(srcPath);

    try {
      if (act.action === "Move File") {
        const destDir = act.targetPath;
        const destPath = path.join(destDir, act.fileName);

        if (fs.existsSync(destPath)) {
          throw new Error(`File named "${act.fileName}" already exists in target.`);
        }

        if (!fs.existsSync(destDir)) {
          await fs.promises.mkdir(destDir, { recursive: true });
        }

        try {
          await fs.promises.rename(srcPath, destPath);
        } catch (err: any) {
          if (err.code === "EXDEV") {
            await fs.promises.copyFile(srcPath, destPath);
            await fs.promises.unlink(srcPath);
          } else {
            throw err;
          }
        }

        act.status = "moved";

        const normSrc = normalizePathForCache(srcPath);
        const normDst = normalizePathForCache(destPath);
        recentlyRenamedFiles.add(normSrc);
        recentlyRenamedFiles.add(normDst);
        setTimeout(() => {
          recentlyRenamedFiles.delete(normSrc);
          recentlyRenamedFiles.delete(normDst);
        }, 10000);

        broadcastNotification(`Successfully moved "${act.fileName}"`);
      } else if (act.action === "Copy File") {
        const destDir = act.targetPath;
        const destPath = path.join(destDir, act.fileName);

        if (fs.existsSync(destPath)) {
          throw new Error(`File named "${act.fileName}" already exists in target.`);
        }

        if (!fs.existsSync(destDir)) {
          await fs.promises.mkdir(destDir, { recursive: true });
        }

        await fs.promises.copyFile(srcPath, destPath);
        act.status = "copied";

        const normSrc = normalizePathForCache(srcPath);
        const normDst = normalizePathForCache(destPath);
        recentlyRenamedFiles.add(normSrc);
        recentlyRenamedFiles.add(normDst);
        setTimeout(() => {
          recentlyRenamedFiles.delete(normSrc);
          recentlyRenamedFiles.delete(normDst);
        }, 10000);

        broadcastNotification(`Successfully copied "${act.fileName}"`);
      } else if (act.action === "Rename File") {
        const resolvedName = resolveRenamePattern(act.fileName, act.targetPath);
        const destPath = path.join(srcDir, resolvedName);

        if (!resolvedName || typeof resolvedName !== "string") {
          throw new Error("Resolved filename is empty or invalid.");
        }
        const normalizedDest = path.normalize(destPath);
        if (!normalizedDest.startsWith(path.normalize(srcDir))) {
          throw new Error("Access denied: Renaming cannot move files outside their source directory.");
        }

        if (fs.existsSync(destPath)) {
          throw new Error(`File named "${resolvedName}" already exists.`);
        }

        await fs.promises.rename(srcPath, destPath);
        act.status = "renamed";

        const normSrc = normalizePathForCache(srcPath);
        const normDst = normalizePathForCache(destPath);
        recentlyRenamedFiles.add(normSrc);
        recentlyRenamedFiles.add(normDst);
        setTimeout(() => {
          recentlyRenamedFiles.delete(normSrc);
          recentlyRenamedFiles.delete(normDst);
        }, 10000);

        try {
          const destStat = await fs.promises.stat(destPath);
          act.fileSignature = `${destPath}-${destStat.mtimeMs}-${destStat.size}`;
        } catch {}

        const oldName = act.fileName;
        act.fileName = resolvedName;
        broadcastNotification(`Successfully renamed "${oldName}" to "${resolvedName}"`);
      }

      activityLogList.unshift({
        id: `log-${Date.now()}`,
        timestamp: new Date(),
        fileName: act.fileName,
        folder: act.sourcePath,
        action: "renamed",
        details: `[Workflow] Approved ${act.action} for ${act.fileName} (Rule: ${act.ruleName})`
      } as any);

      saveWorkflowActivity();
      broadcastStateUpdate();
      res.json({ success: true, activity: act });
    } catch (err: any) {
      console.error("[Nudgefile Organiser] Action error:", err);
      act.status = "failed";
      act.errorMessage = err.message || "Failed to execute filesystem operation.";
      saveWorkflowActivity();
      broadcastStateUpdate();
      res.status(500).json({ error: act.errorMessage });
    }
  });

  router.post("/api/organiser/activity/reject", (req, res) => {
    const { id } = req.body;
    if (!id) return res.status(400).json({ error: "Missing activity id." });

    const act = workflowActivity.find(a => a.id === id);
    if (!act) return res.status(404).json({ error: "Workflow activity item not found." });
    if (act.status !== "pending") return res.status(400).json({ error: "Activity is already processed." });

    act.status = "ignored";
    broadcastNotification(`Ignored routing suggestion for "${act.fileName}"`);

    saveWorkflowActivity();
    broadcastStateUpdate();
    res.json({ success: true, activity: act });
  });

  router.post("/api/organiser/activity/undo", async (req, res) => {
    if (!appSettings.enableUndo) {
      return res.status(400).json({ error: "Undo features are disabled in Settings." });
    }

    const { id } = req.body;
    if (!id) return res.status(400).json({ error: "Missing activity id." });

    const act = workflowActivity.find(a => a.id === id);
    if (!act) return res.status(404).json({ error: "Workflow activity item not found." });
    if (!["moved", "copied", "renamed"].includes(act.status)) {
      return res.status(400).json({ error: "Activity is not in an undoable state." });
    }

    try {
      if (act.action === "Move File") {
        const originalPath = path.join(act.sourcePath, act.fileName);
        const isWindowsRecycleBin = act.targetPath === "Recycle Bin" && process.platform === "win32";

        if (isWindowsRecycleBin) {
          await restoreFromRecycleBin(originalPath);
        } else {
          const currentPath = path.join(act.targetPath, act.fileName);

          if (!fs.existsSync(currentPath)) {
            throw new Error(`File no longer exists at destination: ${currentPath}`);
          }

          if (!fs.existsSync(act.sourcePath)) {
            await fs.promises.mkdir(act.sourcePath, { recursive: true });
          }

          try {
            await fs.promises.rename(currentPath, originalPath);
          } catch (err: any) {
            if (err.code === "EXDEV") {
              await fs.promises.copyFile(currentPath, originalPath);
              await fs.promises.unlink(currentPath);
            } else {
              throw err;
            }
          }

          const normSrc = normalizePathForCache(currentPath);
          const normDst = normalizePathForCache(originalPath);
          recentlyRenamedFiles.add(normSrc);
          recentlyRenamedFiles.add(normDst);
          setTimeout(() => {
            recentlyRenamedFiles.delete(normSrc);
            recentlyRenamedFiles.delete(normDst);
          }, 10000);
        }

        if (act.ruleName === "Duplicate Archive" || act.ruleName === "Duplicate Trash") {
          const restoredId = `f-${Buffer.from(originalPath).toString("base64url")}`;
          ignoredDuplicates.delete(restoredId);
          const fEntry = filesList.find(f => f.id === restoredId);
          if (fEntry) {
            fEntry.status = "detected";
          }
        }

        act.status = "pending";
        broadcastNotification(isWindowsRecycleBin ? `Restored "${act.fileName}" from Recycle Bin.` : `Undid move: "${act.fileName}" restored to source.`);
      } else if (act.action === "Copy File") {
        const copiedPath = path.join(act.targetPath, act.fileName);

        if (fs.existsSync(copiedPath)) {
          await fs.promises.unlink(copiedPath);
        }

        act.status = "pending";
        broadcastNotification(`Undid copy: removed "${act.fileName}" from target.`);
      } else if (act.action === "Rename File") {
        const currentPath = path.join(act.sourcePath, act.fileName);
        const originalName = act.originalFileName || act.fileName;
        const originalPath = path.join(act.sourcePath, originalName);

        if (!fs.existsSync(currentPath)) {
          throw new Error(`File no longer exists at: ${currentPath}`);
        }

        await fs.promises.rename(currentPath, originalPath);

        const normSrc = normalizePathForCache(currentPath);
        const normDst = normalizePathForCache(originalPath);
        recentlyRenamedFiles.add(normSrc);
        recentlyRenamedFiles.add(normDst);
        setTimeout(() => {
          recentlyRenamedFiles.delete(normSrc);
          recentlyRenamedFiles.delete(normDst);
        }, 10000);

        try {
          const origStat = await fs.promises.stat(originalPath);
          act.fileSignature = `${originalPath}-${origStat.mtimeMs}-${origStat.size}`;
        } catch {}

        if (act.ruleName === "Duplicate Rename") {
          const restoredId = `f-${Buffer.from(originalPath).toString("base64url")}`;
          const fEntry = filesList.find(f => f.id === restoredId);
          if (fEntry) {
            fEntry.currentName = originalName;
            fEntry.status = "detected";
            delete fEntry.previousName;
            delete fEntry.renamedAt;
          }
        }

        act.fileName = originalName;
        act.status = "pending";
        broadcastNotification(`Undid rename: restored to "${originalName}"`);
      }

      activityLogList.unshift({
        id: `log-${Date.now()}`,
        timestamp: new Date(),
        fileName: act.fileName,
        folder: act.sourcePath,
        action: "detected",
        details: `[Workflow] Undid action for ${act.fileName} (Rule: ${act.ruleName})`
      } as any);

      saveWorkflowActivity();
      broadcastStateUpdate();
      res.json({ success: true, activity: act });
    } catch (err: any) {
      console.error("[Nudgefile Organiser] Undo error:", err);
      res.status(500).json({ error: err.message || "Failed to execute undo operation." });
    }
  });

  router.post("/api/organiser/activity/undo-batch", async (req, res) => {
    if (!appSettings.enableUndo) {
      return res.status(400).json({ error: "Undo features are disabled in Settings." });
    }

    const { batchId, ids } = req.body;
    if (!batchId && (!ids || !Array.isArray(ids))) {
      return res.status(400).json({ error: "Missing batchId or ids parameter." });
    }

    let acts: WorkflowActivity[] = [];
    if (batchId) {
      acts = workflowActivity.filter(a => a.batchId === batchId && ["moved", "copied", "renamed"].includes(a.status));
    } else if (ids) {
      acts = workflowActivity.filter(a => ids.includes(a.id) && ["moved", "copied", "renamed"].includes(a.status));
    }

    if (acts.length === 0) {
      return res.status(404).json({ error: "No undoable activities found for the specified batch." });
    }

    const results: string[] = [];
    const errors: Array<{ id: string; fileName: string; error: string }> = [];

    for (const act of acts) {
      try {
        if (act.action === "Move File") {
          const originalPath = path.join(act.sourcePath, act.fileName);
          const isWindowsRecycleBin = act.targetPath === "Recycle Bin" && process.platform === "win32";

          if (isWindowsRecycleBin) {
            await restoreFromRecycleBin(originalPath);
          } else {
            const currentPath = path.join(act.targetPath, act.fileName);

            if (!fs.existsSync(currentPath)) {
              throw new Error(`File no longer exists at destination: ${currentPath}`);
            }

            if (!fs.existsSync(act.sourcePath)) {
              await fs.promises.mkdir(act.sourcePath, { recursive: true });
            }

            try {
              await fs.promises.rename(currentPath, originalPath);
            } catch (err: any) {
              if (err.code === "EXDEV") {
                await fs.promises.copyFile(currentPath, originalPath);
                await fs.promises.unlink(currentPath);
              } else {
                throw err;
              }
            }
          }

          if (act.ruleName === "Duplicate Archive" || act.ruleName === "Duplicate Trash") {
            const restoredId = `f-${Buffer.from(originalPath).toString("base64url")}`;
            ignoredDuplicates.delete(restoredId);
            const fEntry = filesList.find(f => f.id === restoredId);
            if (fEntry) {
              fEntry.status = "detected";
            }
          }

          act.status = "pending";
        } else if (act.action === "Copy File") {
          const copiedPath = path.join(act.targetPath, act.fileName);

          if (fs.existsSync(copiedPath)) {
            await fs.promises.unlink(copiedPath);
          }

          act.status = "pending";
        } else if (act.action === "Rename File") {
          const currentPath = path.join(act.sourcePath, act.fileName);
          const originalName = act.originalFileName || act.fileName;
          const originalPath = path.join(act.sourcePath, originalName);

          if (!fs.existsSync(currentPath)) {
            throw new Error(`File no longer exists at: ${currentPath}`);
          }

          await fs.promises.rename(currentPath, originalPath);

          try {
            const origStat = await fs.promises.stat(originalPath);
            act.fileSignature = `${originalPath}-${origStat.mtimeMs}-${origStat.size}`;
          } catch {}

          if (act.ruleName === "Duplicate Rename") {
            const restoredId = `f-${Buffer.from(originalPath).toString("base64url")}`;
            const fEntry = filesList.find(f => f.id === restoredId);
            if (fEntry) {
              fEntry.currentName = originalName;
              fEntry.status = "detected";
              delete fEntry.previousName;
              delete fEntry.renamedAt;
            }
          }

          act.fileName = originalName;
          act.status = "pending";
        }

        activityLogList.unshift({
          id: `log-${Date.now()}`,
          timestamp: new Date(),
          fileName: act.fileName,
          folder: act.sourcePath,
          action: "detected",
          details: `[Workflow Batch Revert] Undid action for ${act.fileName} (Rule: ${act.ruleName})`
        } as any);

        results.push(act.id);
      } catch (err: any) {
        console.error(`[Nudgefile Organiser Batch] Undo error for activity ${act.id}:`, err);
        errors.push({ id: act.id, fileName: act.fileName, error: err.message || "Operation failed." });
      }
    }

    saveWorkflowActivity();
    broadcastStateUpdate();

    if (errors.length > 0) {
      if (results.length === 0) {
        return res.status(500).json({ error: "Failed to undo operations in the batch.", details: errors });
      }
      return res.json({ success: true, partial: true, undoneCount: results.length, errors });
    }

    broadcastNotification(`Successfully reverted batch operation containing ${results.length} files.`);
    res.json({ success: true, undoneCount: results.length });
  });

  router.post("/api/organiser/activity/clear", (req, res) => {
    try {
      const originalCount = workflowActivity.length;
      const remainingActs = workflowActivity.filter(a => a.status === "pending");
      workflowActivity.length = 0;
      workflowActivity.push(...remainingActs);
      const clearedCount = originalCount - workflowActivity.length;

      saveWorkflowActivity();
      broadcastStateUpdate();

      res.json({ success: true, clearedCount });
    } catch (err: any) {
      console.error("[Nudgefile Organiser] Clear history error:", err);
      res.status(500).json({ error: err.message || "Failed to clear routing history." });
    }
  });

  router.post("/api/workspace/watchers/restart", async (req, res) => {
    try {
      processedRuleSignatures.clear();
      recentlyRenamedFiles.clear();
      recentEvents.clear();

      const globalObj = global as any;
      if (globalObj.recentlyRenamedFiles && typeof globalObj.recentlyRenamedFiles.clear === "function") {
        globalObj.recentlyRenamedFiles.clear();
      }

      await refreshFiles();
      broadcastStateUpdate();
      broadcastNotification("System watchers and directory monitors restarted successfully.");
      res.json({ success: true });
    } catch (err: any) {
      console.error("[Nudgefile Backend] Restart watchers error:", err);
      res.status(500).json({ error: err.message || "Failed to restart watchers." });
    }
  });

  router.post("/api/groq/cache/clear", (req, res) => {
    try {
      for (const f of filesList) {
        delete f.visualHash;
      }
      broadcastStateUpdate();
      broadcastNotification("AI caching layer cleared.");
      res.json({ success: true });
    } catch (err: any) {
      res.status(500).json({ error: err.message || "Failed to clear AI cache." });
    }
  });

  router.post("/api/workspace/cache/clear", (req, res) => {
    try {
      if (fs.existsSync(RULES_FILE)) fs.unlinkSync(RULES_FILE);
      if (fs.existsSync(ACTIVITY_FILE)) fs.unlinkSync(ACTIVITY_FILE);
      if (fs.existsSync(SETTINGS_FILE)) fs.unlinkSync(SETTINGS_FILE);

      workflowRules.length = 0;
      workflowActivity.length = 0;
      updateSettings(DEFAULT_SETTINGS);
      ignoredDuplicates.clear();
      recentEvents.clear();

      broadcastStateUpdate();
      broadcastNotification("Application temporary files and config cache reset.");
      res.json({ success: true });
    } catch (err: any) {
      res.status(500).json({ error: err.message || "Failed to reset app cache." });
    }
  });

  return router;
}
