import fs from "fs";
import path from "path";
import { exec, execFile } from "child_process";
import { resolveDatabasePath } from "../utils/paths.js";
import { appSettings, debugLog } from "../settings/settingsService.js";
import {
  filesList,
  refreshFiles,
  ignoredDuplicates,
  broadcastStateUpdate,
  broadcastNotification,
  isScanning
} from "../workspace/workspaceService.js";
import { recentlyRenamedFiles, recentEvents, normalizePathForCache } from "../rename/renameService.js";
import { activityLogList } from "../history/historyService.js";
import { WorkflowRule, WorkflowActivity, RenameRuleSimpleFields, SimulationFile, DuplicateFile, DuplicateGroup } from "../src/types.js";
import { monitoredFolders } from "../monitoring/monitoringService.js";

export let workflowRules: WorkflowRule[] = [];
export let workflowActivity: WorkflowActivity[] = [];

export const RULES_FILE = resolveDatabasePath("nudgefile_workflow_rules.json");
export const ACTIVITY_FILE = resolveDatabasePath("nudgefile_workflow_activity.json");
const OLD_RULES_FILE = resolveDatabasePath("workflow_rules.json");
const OLD_ACTIVITY_FILE = resolveDatabasePath("workflow_activity.json");

export const processedRuleSignatures = new Set<string>();

// Restore from Recycle Bin using PowerShell
export function restoreFromRecycleBin(originalPath: string): Promise<boolean> {
  return new Promise((resolve, reject) => {
    if (process.platform !== "win32") {
      return reject(new Error("Recycle Bin recovery is only supported on Windows."));
    }
    const escapedPath = originalPath.replace(/'/g, "''");
    const script = `$sh = New-Object -ComObject Shell.Application; $bin = $sh.Namespace(10); $found = $false; foreach ($item in $bin.Items()) { $origFolder = $bin.GetDetailsOf($item, 1); $fullName = Join-Path $origFolder $item.Name; if ($fullName -eq '${escapedPath}') { $item.InvokeVerb('undelete'); $found = $true; break; } }; if ($found) { write-output 'success' } else { write-output 'not_found' }`;
    const buffer = Buffer.from(script, "utf16le");
    const base64 = buffer.toString("base64");

    execFile("powershell.exe", ["-NoProfile", "-EncodedCommand", base64], (error, stdout, stderr) => {
      if (error) {
        return reject(error);
      }
      if (stdout.trim().includes("success")) {
        resolve(true);
      } else {
        reject(new Error("File not found in Recycle Bin or could not be restored."));
      }
    });
  });
}

export function loadWorkflowData() {
  try {
    if (!fs.existsSync(RULES_FILE) && fs.existsSync(OLD_RULES_FILE)) {
      try {
        fs.copyFileSync(OLD_RULES_FILE, RULES_FILE);
      } catch (err) {
        console.error("Failed to migrate workflow_rules.json to nudgefile_workflow_rules.json:", err);
      }
    }
    if (fs.existsSync(RULES_FILE)) {
      workflowRules = JSON.parse(fs.readFileSync(RULES_FILE, "utf-8"));
    } else {
      workflowRules = [];
      saveWorkflowRules();
    }
  } catch (err) {
    console.error("Error loading workflow rules:", err);
  }

  try {
    if (!fs.existsSync(ACTIVITY_FILE) && fs.existsSync(OLD_ACTIVITY_FILE)) {
      try {
        fs.copyFileSync(OLD_ACTIVITY_FILE, ACTIVITY_FILE);
      } catch (err) {
        console.error("Failed to migrate workflow_activity.json to nudgefile_workflow_activity.json:", err);
      }
    }
    if (fs.existsSync(ACTIVITY_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(ACTIVITY_FILE, "utf-8"));
      workflowActivity = parsed.map((a: any) => ({
        ...a,
        timestamp: new Date(a.timestamp)
      }));
      cleanPendingActivity();
    } else {
      workflowActivity = [];
      saveWorkflowActivity();
    }
  } catch (err) {
    console.error("Error loading workflow activity:", err);
  }
}

export function saveWorkflowRules() {
  try {
    fs.writeFileSync(RULES_FILE, JSON.stringify(workflowRules, null, 2), "utf-8");
  } catch (err) {
    console.error("Error saving workflow rules:", err);
  }
}

export function saveWorkflowActivity() {
  try {
    fs.writeFileSync(ACTIVITY_FILE, JSON.stringify(workflowActivity, null, 2), "utf-8");
  } catch (err) {
    console.error("Error saving workflow activity:", err);
  }
}

export function cleanPendingActivity() {
  workflowActivity = workflowActivity.filter(act => {
    if (act.status !== "pending") return true;

    const wfRule = workflowRules.find(r => r.name === act.ruleName);
    if (wfRule) {
      if (!wfRule.isActive) return false;
      const hasPath = wfRule.sourceFolderPaths.some(p => {
        try {
          const normP = path.resolve(p).replace(/[\/\\]/g, "/").toLowerCase().trim();
          const normAct = path.resolve(act.sourcePath).replace(/[\/\\]/g, "/").toLowerCase().trim();
          return normP === normAct || normAct.startsWith(normP);
        } catch {
          return false;
        }
      });
      return hasPath;
    }

    // Recheck renameRules
    const reRule = workflowRules.find(r => r.name === act.ruleName); // or imported renameRules
    return true; // fallback keep
  });
  saveWorkflowActivity();
}

export function resolveRenamePattern(fileName: string, pattern: string): string {
  const extIdx = fileName.lastIndexOf(".");
  const ext = extIdx !== -1 ? fileName.substring(extIdx) : "";
  const base = extIdx !== -1 ? fileName.substring(0, extIdx) : fileName;

  let result = pattern;
  if (!pattern.includes("{name}") && !pattern.includes("{ext}") && !pattern.includes("$1") && !pattern.endsWith(ext)) {
    result = pattern + ext;
  }

  const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  result = result
    .replace(/{name}/g, base)
    .replace(/{ext}/g, ext.replace(".", ""))
    .replace(/{date}/g, dateStr)
    .replace(/{timestamp}/g, String(Date.now()))
    .replace(/\$1/g, ext.replace(/^\./, ""));

  return result;
}

export async function scanWorkflowFolders() {
  if (!isScanning) return;
  cleanPendingActivity();

  const currentBatchId = `batch-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
  let changed = false;
  const fileTypeMap: Record<string, string[]> = {
    "Images": ["png", "jpg", "jpeg", "webp", "svg", "gif", "heic"],
    "Videos": ["mp4", "mov", "avi", "mkv"],
    "Documents": ["pdf", "docx", "txt", "md"],
    "Design Files": ["fig", "psd", "ai", "xd", "sketch"],
    "Archives": ["zip", "rar", "7z", "tar", "gz"],
    "Audio Files": ["mp3", "wav", "flac"]
  };

  const getFolderBaseName = (p: string) => {
    const parts = p.split(/[\\/]/).filter(Boolean);
    return parts[parts.length - 1] || p;
  };

  for (const rule of workflowRules) {
    try {
      if (!rule.isActive) continue;
      if (!rule.sourceFolderPaths || !Array.isArray(rule.sourceFolderPaths)) continue;

      for (const sourcePath of rule.sourceFolderPaths) {
        try {
          if (!fs.existsSync(sourcePath)) continue;

          const stat = await fs.promises.stat(sourcePath);
          if (!stat.isDirectory()) continue;

          let files = await fs.promises.readdir(sourcePath);
          if (appSettings.sequentialProcessing) {
            const fileStats = await Promise.all(
              files.map(async (name) => {
                const fp = path.join(sourcePath, name);
                try {
                  const s = await fs.promises.stat(fp);
                  return { name, time: s.birthtimeMs || s.mtimeMs || 0 };
                } catch {
                  return { name, time: 0 };
                }
              })
            );
            fileStats.sort((a, b) => a.time - b.time);
            files = fileStats.map(f => f.name);
          }

          for (const name of files) {
            try {
              const fullPath = path.join(sourcePath, name);

              if (recentlyRenamedFiles.has(normalizePathForCache(fullPath))) {
                continue;
              }

              const fStat = await fs.promises.stat(fullPath);
              if (!fStat.isFile()) continue;

              if (appSettings.ignoreDuplicateEvents) {
                const lastTime = recentEvents.get(fullPath);
                const now = Date.now();
                if (lastTime && (now - lastTime < 2000)) {
                  debugLog(`Ignoring duplicate watcher event for: ${fullPath}`);
                  continue;
                }
                recentEvents.set(fullPath, now);
              }

              const extIdx = name.lastIndexOf(".");
              const ext = extIdx !== -1 ? name.substring(extIdx + 1).toLowerCase() : "";

              if (rule.fileType !== "All Files") {
                const allowed = fileTypeMap[rule.fileType] || [];
                if (!allowed.includes(ext)) continue;
              }

              const signature = `${fullPath}-${fStat.mtimeMs}-${fStat.size}`;

              const exists = workflowActivity.some(act =>
                act.ruleName === rule.name &&
                (
                  act.fileSignature === signature || 
                  (act.fileName === name && act.sourcePath === sourcePath && (act.status === "pending" || act.status === "moved" || act.status === "copied" || act.status === "renamed")) ||
                  (act.originalFileName === name && act.sourcePath === sourcePath && (act.status === "pending" || act.status === "moved" || act.status === "copied" || act.status === "renamed"))
                )
              );

              if (!exists) {
                const actItem: WorkflowActivity = {
                  id: `wfa-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
                  timestamp: new Date(),
                  ruleName: rule.name,
                  fileName: name,
                  originalFileName: name,
                  fileType: ext || "unknown",
                  sourcePath: sourcePath,
                  targetPath: rule.targetFolder,
                  action: rule.action,
                  status: "pending",
                  fileSignature: signature,
                  batchId: currentBatchId
                };

                const requiresApproval = rule.approvalRequired;

                console.log(`[Workflow] File detected: ${name}`);
                console.log(`[Workflow] Rule matched: ${rule.name}`);

                if (!requiresApproval) {
                  try {
                    const srcPath = fullPath;
                    if (rule.action === "Move File") {
                      const destDir = rule.targetFolder;
                      const destPath = path.join(destDir, name);

                      if (fs.existsSync(destPath)) {
                        throw new Error(`File named "${name}" already exists in target.`);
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

                      actItem.status = "moved";
                      
                      const normSrc = normalizePathForCache(srcPath);
                      const normDst = normalizePathForCache(destPath);
                      recentlyRenamedFiles.add(normSrc);
                      recentlyRenamedFiles.add(normDst);
                      setTimeout(() => {
                        recentlyRenamedFiles.delete(normSrc);
                        recentlyRenamedFiles.delete(normDst);
                      }, 10000);

                      console.log(`[Workflow] Action executed: Moved ${name}`);
                      broadcastNotification(`Auto-route: Moved "${name}" to "${getFolderBaseName(destDir)}"`);
                    } else if (rule.action === "Copy File") {
                      const destDir = rule.targetFolder;
                      const destPath = path.join(destDir, name);

                      if (fs.existsSync(destPath)) {
                        throw new Error(`File named "${name}" already exists in target.`);
                      }

                      if (!fs.existsSync(destDir)) {
                        await fs.promises.mkdir(destDir, { recursive: true });
                      }

                      await fs.promises.copyFile(srcPath, destPath);
                      actItem.status = "copied";

                      const normSrc = normalizePathForCache(srcPath);
                      const normDst = normalizePathForCache(destPath);
                      recentlyRenamedFiles.add(normSrc);
                      recentlyRenamedFiles.add(normDst);
                      setTimeout(() => {
                        recentlyRenamedFiles.delete(normSrc);
                        recentlyRenamedFiles.delete(normDst);
                      }, 10000);

                      console.log(`[Workflow] Action executed: Copied ${name}`);
                      broadcastNotification(`Auto-route: Copied "${name}" to "${getFolderBaseName(destDir)}"`);
                    } else if (rule.action === "Rename File") {
                      const resolvedName = resolveRenamePattern(name, rule.targetFolder);
                      const destPath = path.join(sourcePath, resolvedName);

                      if (fs.existsSync(destPath)) {
                        throw new Error(`File named "${resolvedName}" already exists.`);
                      }

                      await fs.promises.rename(srcPath, destPath);
                      actItem.status = "renamed";
                      actItem.fileName = resolvedName;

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
                        actItem.fileSignature = `${destPath}-${destStat.mtimeMs}-${destStat.size}`;
                      } catch {}

                      console.log(`[Workflow] Action executed: Renamed ${name} to ${resolvedName}`);
                      broadcastNotification(`Auto-route: Renamed "${name}" to "${resolvedName}"`);
                    }

                    activityLogList.unshift({
                      id: `log-${Date.now()}-${Math.random().toString(36).substring(2, 5)}`,
                      timestamp: new Date(),
                      fileName: actItem.fileName,
                      folder: actItem.sourcePath,
                      action: "renamed",
                      details: `[Workflow Auto-Route] Approved ${rule.action} for ${name} (Rule: ${rule.name})`
                    } as any);

                  } catch (execErr: any) {
                    console.warn(`[Auto-Route Failed] Rule: ${rule.name}, File: ${name}. Error:`, execErr);
                    actItem.status = "failed";
                    actItem.errorMessage = execErr.message || "Failed to execute auto-route operation.";
                    broadcastNotification(`Auto-route failed for "${name}": ${actItem.errorMessage}`);
                  }
                } else {
                  broadcastNotification(`Workflow "${rule.name}" matched file: ${name}`);
                }

                workflowActivity.unshift(actItem);
                changed = true;
              }
            } catch (fileErr) {
              console.error(`[Nudgefile Organiser] File error:`, fileErr);
            }
          }
        } catch (dirErr) {
          console.error(`[Nudgefile Organiser] Directory scan error on ${sourcePath}:`, dirErr);
        }
      }
    } catch (ruleErr) {
      console.error(`[Nudgefile Organiser] Rule matching error on "${rule.name}":`, ruleErr);
    }
  }

  if (changed) {
    saveWorkflowActivity();
    broadcastStateUpdate();
  }
}

export function matchesSimpleRuleConditions(
  fileName: string,
  fileStat: { size: number },
  sf: RenameRuleSimpleFields
): boolean {
  const extIdx = fileName.lastIndexOf(".");
  const ext = extIdx !== -1 ? fileName.substring(extIdx + 1).toLowerCase() : "";
  const base = extIdx !== -1 ? fileName.substring(0, extIdx).toLowerCase() : fileName.toLowerCase();
  const fullLower = fileName.toLowerCase();

  const fileTypeMap: Record<string, string[]> = {
    "Images": ["png", "jpg", "jpeg", "webp", "svg", "gif", "heic", "bmp", "tiff"],
    "Videos": ["mp4", "mov", "avi", "mkv", "wmv", "flv", "webm"],
    "Documents": ["pdf", "docx", "doc", "txt", "md", "xlsx", "xls", "pptx", "ppt", "csv"],
    "Design Files": ["fig", "psd", "ai", "xd", "sketch", "afdesign", "indd"],
    "Archives": ["zip", "rar", "7z", "tar", "gz", "bz2"],
    "Audio Files": ["mp3", "wav", "flac", "aac", "ogg", "m4a"]
  };

  if (sf.fileType && sf.fileType !== "All Files") {
    const allowed = fileTypeMap[sf.fileType] || [];
    if (!allowed.includes(ext)) return false;
  }

  if (sf.extension && sf.extension.trim() !== "") {
    const wantedExt = sf.extension.trim().replace(/^\./, "").toLowerCase();
    if (ext !== wantedExt) return false;
  }

  if (sf.nameContains && sf.nameContains.trim() !== "") {
    const needle = sf.nameContains.trim().toLowerCase();
    if (!fullLower.includes(needle)) return false;
  }

  if (sf.isScreenshot) {
    const isScreenshot = base.startsWith("screenshot") ||
      /screen.?shot|screen_?cap|capture/i.test(base) ||
      /^\d{4}-\d{2}-\d{2}.+at/i.test(base);
    if (!isScreenshot) return false;
  }

  if (sf.isDownloaded) {
    const looksDownloaded = /download|from.web|installer|setup|_v\d+\./i.test(base);
    if (!looksDownloaded) return false;
  }

  if (sf.isLarge) {
    const LARGE_THRESHOLD_BYTES = 50 * 1024 * 1024;
    if (fileStat.size < LARGE_THRESHOLD_BYTES) return false;
  }

  return true;
}

// Score files inside a duplicate group to find the best candidate to keep
export function scoreGroupFiles(files: SimulationFile[]): Array<{ file: SimulationFile; isRecommended: boolean; reason?: string }> {
  if (files.length === 0) return [];
  
  const scoredList = files.map(file => ({
    file,
    score: 0,
    reasons: [] as string[]
  }));

  let maxRes = 0;
  let maxResIndex = -1;
  for (let i = 0; i < scoredList.length; i++) {
    const f = scoredList[i].file;
    if (f.width && f.height) {
      const res = f.width * f.height;
      if (res > maxRes) {
        maxRes = res;
        maxResIndex = i;
      }
    }
  }
  if (maxResIndex !== -1) {
    scoredList[maxResIndex].score += 3;
    scoredList[maxResIndex].reasons.push("Largest resolution");
  }

  let newestTime = 0;
  let newestIndex = -1;
  for (let i = 0; i < scoredList.length; i++) {
    const f = scoredList[i].file;
    const time = f.modifiedAt ? new Date(f.modifiedAt).getTime() : new Date(f.detectedAt).getTime();
    if (time > newestTime) {
      newestTime = time;
      newestIndex = i;
    }
  }
  if (newestIndex !== -1) {
    scoredList[newestIndex].score += 2;
    scoredList[newestIndex].reasons.push("Newest modification date");
  }

  let maxVer = -1;
  let maxVerIndex = -1;
  for (let i = 0; i < scoredList.length; i++) {
    const name = scoredList[i].file.currentName;
    const match = name.match(/_v(?:ersion)?(\d+)/i) || name.match(/[-_](\d+)(?:\.[a-zA-Z0-9]+)?$/);
    const ver = match ? parseInt(match[1]) : 0;
    if (ver > maxVer) {
      maxVer = ver;
      maxVerIndex = i;
    }
  }
  if (maxVerIndex !== -1 && maxVer > 0) {
    scoredList[maxVerIndex].score += 2;
    scoredList[maxVerIndex].reasons.push("Newest version suffix");
  }

  scoredList.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    const timeA = a.file.modifiedAt ? new Date(a.file.modifiedAt).getTime() : new Date(a.file.detectedAt).getTime();
    const timeB = b.file.modifiedAt ? new Date(b.file.modifiedAt).getTime() : new Date(b.file.detectedAt).getTime();
    return timeB - timeA;
  });

  return scoredList.map((sf, idx) => ({
    file: sf.file,
    isRecommended: idx === 0,
    reason: idx === 0 ? (sf.reasons.join(", ") || "Recommended version") : undefined
  }));
}

export function getHammingDistance(hash1: string, hash2: string): number {
  if (hash1.length !== hash2.length) return 99;
  let distance = 0;
  for (let i = 0; i < hash1.length; i++) {
    const val1 = parseInt(hash1[i], 16);
    const val2 = parseInt(hash2[i], 16);
    let xor = val1 ^ val2;
    while (xor > 0) {
      if (xor & 1) distance++;
      xor >>= 1;
    }
  }
  return distance;
}

export function getLevenshteinDistance(s1: string, s2: string): number {
  const m = s1.length;
  const n = s2.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));

  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      if (s1[i - 1] === s2[j - 1]) {
        dp[i][j] = dp[i - 1][j - 1];
      } else {
        dp[i][j] = Math.min(dp[i - 1][j], dp[i][j - 1], dp[i - 1][j - 1]) + 1;
      }
    }
  }
  return dp[m][n];
}

export function getFilenameSimilarity(name1: string, name2: string): number {
  const n1 = path.parse(name1).name.toLowerCase();
  const n2 = path.parse(name2).name.toLowerCase();
  if (n1 === n2) return 1.0;
  const maxLen = Math.max(n1.length, n2.length);
  if (maxLen === 0) return 1.0;
  const dist = getLevenshteinDistance(n1, n2);
  return 1.0 - dist / maxLen;
}

export async function scanRenameRulesEngine() {
  const { renameRules } = await import("../rename/renameService.js");
  if (!isScanning) return;

  let changed = false;

  const activeRules = renameRules.filter(r => r.isActive);
  if (activeRules.length === 0) return;

  debugLog(`[Rules Engine] Scanning ${activeRules.length} active rules.`);

  for (const rule of activeRules) {
    const isSimple = rule.isSimpleRule && rule.simpleFields;
    const sf = isSimple ? rule.simpleFields! : null;
    
    const sourcePaths: string[] = [];
    const targetFolder = isSimple ? sf!.sourceFolder : rule.targetFolder;

    if (targetFolder.trim().toLowerCase() === "all" || targetFolder.trim() === "") {
      for (const mf of monitoredFolders) {
        if (mf.isActive && mf.path) sourcePaths.push(mf.path);
      }
    } else {
      sourcePaths.push(targetFolder.trim());
    }

    for (const sourcePath of sourcePaths) {
      if (!fs.existsSync(sourcePath)) {
        debugLog(`[Rules Engine] Source path does not exist: "${sourcePath}" (rule: "${rule.name}")`);
        continue;
      }

      let dirStat: fs.Stats;
      try {
        dirStat = await fs.promises.stat(sourcePath);
        if (!dirStat.isDirectory()) continue;
      } catch {
        continue;
      }

      let entries: string[];
      try {
        entries = await fs.promises.readdir(sourcePath);
      } catch (err) {
        console.error(`[Rules Engine] Cannot read directory "${sourcePath}":`, err);
        continue;
      }

      for (const name of entries) {
        const fullPath = path.join(sourcePath, name);

        if (recentlyRenamedFiles.has(normalizePathForCache(fullPath))) continue;

        let fStat: fs.Stats;
        try {
          fStat = await fs.promises.stat(fullPath);
          if (!fStat.isFile()) continue;
        } catch {
          continue;
        }

        if (appSettings.ignoreDuplicateEvents) {
          const lastTime = recentEvents.get(fullPath);
          const now = Date.now();
          if (lastTime && (now - lastTime < 3000)) continue;
          recentEvents.set(fullPath, now);
        }

        if (appSettings.ignoreHiddenFiles && name.startsWith(".")) continue;

        let matches = false;
        if (isSimple && sf) {
          matches = matchesSimpleRuleConditions(name, { size: fStat.size }, sf);
          if (name.toLowerCase().includes("invoice")) {
            console.log(`[DEBUG] Rule ${rule.name} vs ${name}: matches=${matches}`);
            console.log(`[DEBUG] sf:`, sf);
          }
        } else {
          // Advanced Rule matching
          if (rule.matchType === "regex") {
             try { matches = new RegExp(rule.matchPattern, "i").test(name); } catch { matches = false; }
          } else if (rule.matchType === "wildcard") {
             const patternRegexStr = rule.matchPattern
               .replace(/\./g, "\\.")
               .replace(/\*/g, ".*")
               .replace(/\?/g, ".");
             try { matches = new RegExp(`^${patternRegexStr}$`, "i").test(name); } catch { matches = false; }
          } else if (rule.matchType === "smart") {
             matches = name.toLowerCase().includes(rule.matchPattern.toLowerCase());
          }
        }

        if (!matches) continue;

        const signature = `${rule.id}:${fullPath}:${fStat.mtimeMs}:${fStat.size}`;
        if (processedRuleSignatures.has(signature)) continue;

        const ext = name.lastIndexOf(".") !== -1
          ? name.substring(name.lastIndexOf(".") + 1).toLowerCase() : "";

        const alreadyQueued = workflowActivity.some(act =>
          act.ruleName === rule.name &&
          (
            act.fileSignature === signature ||
            (act.fileName === name && act.sourcePath === sourcePath && (act.status === "pending" || act.status === "moved" || act.status === "copied" || act.status === "renamed")) ||
            (act.originalFileName === name && act.sourcePath === sourcePath && (act.status === "pending" || act.status === "moved" || act.status === "copied" || act.status === "renamed"))
          )
        );
        if (alreadyQueued) continue;

        const actionMap: Record<string, "Move File" | "Copy File" | "Rename File"> = {
          "Move": "Move File",
          "Copy": "Copy File",
          "Rename": "Rename File",
          "Archive": "Move File",
          "Send to Recycle Bin": "Move File"
        };
        const actAction = (isSimple && sf) ? (actionMap[sf.action] || "Move File") : "Rename File";

        const targetPathForDisplay = (isSimple && sf && sf.action !== "Rename")
          ? (sf.destinationFolder || sourcePath)
          : (rule.replacePattern || "{name}");

        console.log(`[Rules Engine] MATCH: "${name}" → Rule: "${rule.name}" | Source: "${sourcePath}"`);

        const actItem: WorkflowActivity = {
          id: `re-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
          timestamp: new Date(),
          ruleName: rule.name,
          fileName: name,
          originalFileName: name,
          fileType: ext || "unknown",
          sourcePath: sourcePath,
          targetPath: targetPathForDisplay,
          action: actAction,
          status: "pending",
          fileSignature: signature,
          batchId: `re-batch-${Date.now()}`
        };

        const requiresApproval = (isSimple && sf) ? (sf.requireApproval && !sf.autoApply) : true;

        const actionType = (isSimple && sf) ? sf.action : "Rename";

        if (!requiresApproval) {
          console.log(`[Rules Engine] AUTO-EXECUTE: "${name}" → ${actAction}`);
          try {
            if (actionType === "Move") {
              const destDir = sf!.destinationFolder;
              if (!destDir) throw new Error("No destination folder configured for Move action.");
              const destPath = path.join(destDir, name);
              if (!fs.existsSync(destDir)) await fs.promises.mkdir(destDir, { recursive: true });
              if (fs.existsSync(destPath)) throw new Error(`File "${name}" already exists in destination.`);
              
              try {
                await fs.promises.rename(fullPath, destPath);
              } catch (mvErr: any) {
                if (mvErr.code === "EXDEV") {
                  await fs.promises.copyFile(fullPath, destPath);
                  await fs.promises.unlink(fullPath);
                } else throw mvErr;
              }
              actItem.status = "moved";
              actItem.targetPath = destPath;

              const normSrc = normalizePathForCache(fullPath);
              const normDst = normalizePathForCache(destPath);
              recentlyRenamedFiles.add(normSrc);
              recentlyRenamedFiles.add(normDst);
              setTimeout(() => {
                recentlyRenamedFiles.delete(normSrc);
                recentlyRenamedFiles.delete(normDst);
              }, 10000);

              broadcastNotification(`Rules Engine: Moved "${name}" → "${path.basename(destDir)}" (Rule: ${rule.name})`);

            } else if (actionType === "Copy") {
              const destDir = sf!.destinationFolder;
              if (!destDir) throw new Error("No destination folder configured for Copy action.");
              const destPath = path.join(destDir, name);
              if (!fs.existsSync(destDir)) await fs.promises.mkdir(destDir, { recursive: true });
              if (fs.existsSync(destPath)) throw new Error(`File "${name}" already exists in destination.`);
              await fs.promises.copyFile(fullPath, destPath);
              actItem.status = "copied";
              actItem.targetPath = destPath;

              const normSrc = normalizePathForCache(fullPath);
              const normDst = normalizePathForCache(destPath);
              recentlyRenamedFiles.add(normSrc);
              recentlyRenamedFiles.add(normDst);
              setTimeout(() => {
                recentlyRenamedFiles.delete(normSrc);
                recentlyRenamedFiles.delete(normDst);
              }, 10000);

              broadcastNotification(`Rules Engine: Copied "${name}" → "${path.basename(destDir)}" (Rule: ${rule.name})`);

            } else if (actionType === "Rename") {
              const pattern = rule.replacePattern || "{name}";
              const resolvedName = resolveRenamePattern(name, pattern);
              const destPath = path.join(sourcePath, resolvedName);
              
              if (!resolvedName || typeof resolvedName !== "string") {
                throw new Error("Resolved filename is empty or invalid.");
              }
              const normalizedDest = path.normalize(destPath);
              if (!normalizedDest.startsWith(path.normalize(sourcePath))) {
                throw new Error("Access denied: Renaming cannot move files outside their source directory.");
              }

              if (fs.existsSync(destPath)) throw new Error(`File "${resolvedName}" already exists in source folder.`);
              await fs.promises.rename(fullPath, destPath);
              
              actItem.status = "renamed";
              actItem.fileName = resolvedName;
              actItem.targetPath = destPath;

              const normSrc = normalizePathForCache(fullPath);
              const normDst = normalizePathForCache(destPath);
              recentlyRenamedFiles.add(normSrc);
              recentlyRenamedFiles.add(normDst);
              setTimeout(() => {
                recentlyRenamedFiles.delete(normSrc);
                recentlyRenamedFiles.delete(normDst);
              }, 10000);

              broadcastNotification(`Rules Engine: Renamed "${name}" → "${resolvedName}" (Rule: ${rule.name})`);

            } else if (actionType === "Archive") {
              const destDir = sf!.destinationFolder;
              if (!destDir) throw new Error("No destination folder configured for Archive action.");
              const destPath = path.join(destDir, name);
              if (!fs.existsSync(destDir)) await fs.promises.mkdir(destDir, { recursive: true });
              if (fs.existsSync(destPath)) throw new Error(`File "${name}" already exists in archive destination.`);
              try {
                await fs.promises.rename(fullPath, destPath);
              } catch (mvErr: any) {
                if (mvErr.code === "EXDEV") {
                  await fs.promises.copyFile(fullPath, destPath);
                  await fs.promises.unlink(fullPath);
                } else throw mvErr;
              }
              actItem.status = "moved";
              actItem.targetPath = destPath;

              const normSrc = normalizePathForCache(fullPath);
              const normDst = normalizePathForCache(destPath);
              recentlyRenamedFiles.add(normSrc);
              recentlyRenamedFiles.add(normDst);
              setTimeout(() => {
                recentlyRenamedFiles.delete(normSrc);
                recentlyRenamedFiles.delete(normDst);
              }, 10000);

              broadcastNotification(`Rules Engine: Archived "${name}" → "${path.basename(destDir)}" (Rule: ${rule.name})`);

            } else if (actionType === "Send to Recycle Bin") {
              try {
                const { shell } = await import("electron");
                await shell.trashItem(fullPath);
              } catch {
                await fs.promises.unlink(fullPath);
              }
              actItem.status = "moved";
              actItem.targetPath = "Recycle Bin";
              broadcastNotification(`Rules Engine: Sent "${name}" to Recycle Bin (Rule: ${rule.name})`);
            }

            activityLogList.unshift({
              id: `log-${Date.now()}-${Math.random().toString(36).substring(2, 5)}`,
              timestamp: new Date(),
              fileName: actItem.fileName,
              folder: sourcePath,
              action: "renamed",
              details: `[Rules Engine Auto] ${actionType} → ${name} (Rule: ${rule.name})`
            } as any);

          } catch (execErr: any) {
            console.error(`[Rules Engine] Execution failed for "${name}" (Rule: ${rule.name}):`, execErr.message);
            actItem.status = "failed";
            actItem.errorMessage = execErr.message || "Execution failed.";
            broadcastNotification(`Rules Engine failed for "${name}": ${actItem.errorMessage}`);
          }
        } else {
          console.log(`[Rules Engine] PENDING APPROVAL: "${name}" | Rule: "${rule.name}"`);
          broadcastNotification(`Rules Engine: "${rule.name}" matched "${name}" — awaiting approval`);
        }

        processedRuleSignatures.add(signature);
        setTimeout(() => processedRuleSignatures.delete(signature), 30000);

        workflowActivity.unshift(actItem);
        changed = true;
      }
    }
  }

  if (changed) {
    saveWorkflowActivity();
    broadcastStateUpdate();
  }
}
