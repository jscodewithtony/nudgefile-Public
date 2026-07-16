import fs from "fs";
import path from "path";
import { resolveDatabasePath } from "../utils/paths.js";
import { MonitoredFolder } from "../src/types.js";

export let monitoredFolders: MonitoredFolder[] = [];
const MONITORED_FOLDERS_FILE = resolveDatabasePath("nudgefile_monitored_folders.json");

export function loadMonitoredFolders() {
  try {
    if (fs.existsSync(MONITORED_FOLDERS_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(MONITORED_FOLDERS_FILE, "utf-8"));
      if (Array.isArray(parsed)) {
        monitoredFolders = parsed;
        console.log(`[Folders] Loaded ${monitoredFolders.length} monitored folders from disk.`);
      }
    }
  } catch (err: any) {
    console.error("[Folders] Failed to load monitored folders:", err.message);
  }
}

export function saveMonitoredFolders() {
  try {
    fs.writeFileSync(MONITORED_FOLDERS_FILE, JSON.stringify(monitoredFolders, null, 2), "utf-8");
    console.log(`[Folders] Persisted ${monitoredFolders.length} monitored folders to disk.`);
  } catch (err: any) {
    console.error("[Folders] Failed to save monitored folders:", err.message);
  }
}

export function isSystemRestrictedPath(resolvedPath: string): boolean {
  const lower = resolvedPath.toLowerCase();
  const systemPatterns = [
    /^[a-zA-Z]:\\$/, // Root drive
    /^c:\\windows/i,
    /^c:\\program files/i,
    /^c:\\programdata/i,
    /\\node_modules/i,
    /\\\.git/i,
    /\\\$recycle\.bin/i,
    /\\appdata/i,
    /\\temp/i
  ];

  for (const pattern of systemPatterns) {
    if (pattern.test(lower)) {
      return true;
    }
  }
  return false;
}

export function validateAndSanitizePath(inputPath: string): string {
  if (!inputPath || typeof inputPath !== "string") {
    throw new Error("Invalid path format.");
  }

  let resolved = path.resolve(inputPath);
  resolved = path.normalize(resolved);

  if (inputPath.includes("..") || resolved.includes("..")) {
    throw new Error("Relative path navigation (..) is strictly prohibited.");
  }

  if (isSystemRestrictedPath(resolved)) {
    throw new Error("Access denied: Targeting core operating system paths or directories is restricted.");
  }

  if (!fs.existsSync(resolved)) {
    throw new Error("Path does not exist in local file storage.");
  }

  const stat = fs.statSync(resolved);
  if (!stat.isDirectory()) {
    throw new Error("Target path is not a folder.");
  }

  return resolved;
}

export function addMonitoredFolder(folderPath: string): MonitoredFolder {
  const validated = validateAndSanitizePath(folderPath);

  if (monitoredFolders.some(f => path.resolve(f.path) === validated)) {
    throw new Error("Folder is already in the monitoring list.");
  }

  const folder: MonitoredFolder = {
    id: `fol-${Date.now()}`,
    path: validated,
    itemCount: 0,
    isActive: true,
    addedAt: new Date()
  };

  monitoredFolders.push(folder);
  saveMonitoredFolders();
  return folder;
}

export function removeMonitoredFolder(id: string) {
  monitoredFolders = monitoredFolders.filter(f => f.id !== id);
  saveMonitoredFolders();
}

export function toggleMonitoredFolder(id: string) {
  monitoredFolders = monitoredFolders.map(f => {
    if (f.id === id) {
      return { ...f, isActive: !f.isActive };
    }
    return f;
  });
  saveMonitoredFolders();
}

export function getQuickSelectFolders() {
  const userProfile = process.env.USERPROFILE || process.env.HOME || "";
  if (!userProfile) return [];

  const candidates = [
    { name: "Desktop", paths: [path.join(userProfile, "Desktop"), path.join(userProfile, "OneDrive", "Desktop")] },
    { name: "Documents", paths: [path.join(userProfile, "Documents"), path.join(userProfile, "OneDrive", "Documents")] },
    { name: "Downloads", paths: [path.join(userProfile, "Downloads")] },
    { name: "Pictures", paths: [path.join(userProfile, "Pictures"), path.join(userProfile, "OneDrive", "Pictures")] },
    { name: "Videos", paths: [path.join(userProfile, "Videos"), path.join(userProfile, "OneDrive", "Videos")] },
    { name: "Music", paths: [path.join(userProfile, "Music"), path.join(userProfile, "OneDrive", "Music")] }
  ];

  const result: { name: string; path: string }[] = [];

  for (const candidate of candidates) {
    for (const p of candidate.paths) {
      if (fs.existsSync(p)) {
        try {
          const stat = fs.statSync(p);
          if (stat.isDirectory()) {
            result.push({
              name: candidate.name,
              path: path.normalize(p)
            });
            break;
          }
        } catch (e) {
          // Access error, skip
        }
      }
    }
  }

  return result;
}

