import fs from "fs";
import path from "path";
import { resolveDatabasePath } from "../utils/paths.js";
import { debugLog } from "../settings/settingsService.js";
import { RenameRule } from "../src/types.js";

export let renameRules: RenameRule[] = [
  { id: "r-1", name: "Project Assets", targetFolder: "All", matchPattern: "Draft_v.*\\.(png|jpg)", replacePattern: "{date}_Project_X_UI.$1", matchType: "regex", isActive: true, author: "system" },
  { id: "r-2", name: "Date Auto-Sort", targetFolder: "All", matchPattern: "IMG_.*\\.(heic|jpg|jpeg)", replacePattern: "{date}_Photos.$1", matchType: "smart", isActive: true, author: "system" },
  { id: "r-3", name: "Standard Code Clean", targetFolder: "All", matchPattern: ".*__finished.*\\.js", replacePattern: "{name}.min.js", matchType: "wildcard", isActive: false, author: "user" }
];

const OLD_RENAME_RULES_FILE = resolveDatabasePath("rules.json");
const RENAME_RULES_FILE = resolveDatabasePath("nudgefile_rules.json");

export const recentlyRenamedFiles = new Set<string>();
export const recentEvents = new Map<string, number>();

export function normalizePathForCache(p: string): string {
  return path.resolve(p).replace(/[\\/]/g, "/").toLowerCase().trim();
}

export function loadRenameRules() {
  try {
    if (!fs.existsSync(RENAME_RULES_FILE) && fs.existsSync(OLD_RENAME_RULES_FILE)) {
      try {
        fs.copyFileSync(OLD_RENAME_RULES_FILE, RENAME_RULES_FILE);
      } catch (err) {
        console.error("Failed to migrate rules.json to nudgefile_rules.json:", err);
      }
    }
    if (fs.existsSync(RENAME_RULES_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(RENAME_RULES_FILE, "utf-8"));
      if (Array.isArray(parsed) && parsed.length > 0) {
        renameRules = parsed;
      }
      debugLog("Loaded rename rules from disk:", renameRules.length);
    } else {
      saveRenameRules();
    }
  } catch (err) {
    console.error("Error loading rename rules:", err);
  }
}

export function saveRenameRules() {
  try {
    fs.writeFileSync(RENAME_RULES_FILE, JSON.stringify(renameRules, null, 2), "utf-8");
    debugLog("Saved rename rules to disk.");
  } catch (err) {
    console.error("Error saving rename rules:", err);
  }
}

export function createOrUpdateRenameRule(ruleData: RenameRule) {
  if (ruleData.isSimpleRule && ruleData.simpleFields) {
    const sf = ruleData.simpleFields;
    if (sf.autoApply) {
      ruleData.simpleFields.requireApproval = false;
    }
  }

  const existingIndex = renameRules.findIndex(r => r.id === ruleData.id);
  if (existingIndex !== -1) {
    renameRules[existingIndex] = { ...renameRules[existingIndex], ...ruleData };
  } else {
    renameRules.push(ruleData);
  }
  saveRenameRules();
}

export function deleteRenameRule(id: string) {
  renameRules = renameRules.filter(r => r.id !== id);
  saveRenameRules();
}

export function toggleRenameRule(id: string) {
  let toggledName = "";
  let nextState = false;
  renameRules = renameRules.map(r => {
    if (r.id === id) {
      toggledName = r.name;
      nextState = !r.isActive;
      return { ...r, isActive: nextState };
    }
    return r;
  });
  saveRenameRules();
  return { toggledName, nextState };
}
