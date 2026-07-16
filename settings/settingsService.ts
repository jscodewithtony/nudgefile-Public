import fs from "fs";
import { resolveDatabasePath } from "../utils/paths.js";
import { AppSettings } from "../src/types.js";

export const ENABLE_CLOUD_AI = false;
export const SHOW_GOOGLE_AI_UI = false;

export const DEFAULT_SETTINGS: AppSettings = {
  pricingTier: "pro", // Default to pro for unlocked features
  launchOnStartup: false,
  minimizeToTray: false,
  theme: "system",
  automaticallyCheckForUpdates: true,
  requireApproval: true,
  autoApproveTrusted: false,
  sequentialProcessing: false,
  enableAiSuggestions: true,
  suggestThreeNames: true,
  analyzeImagesOnly: false,
  skipCleanFilenames: true,
  ignoreHiddenFiles: true,
  ignoreDuplicateEvents: true,
  enableUndo: true,
  autoClearHistory: false,
  historyRetention: "30days",
  desktopNotifications: false,
  successNotifications: false,
  failureNotifications: false,
  localOnlyProcessing: true,
  allowCloudAi: false,
  aiEngine: "local",
  aiModel: "gemma3:4b",
  debugLogs: false
};

const OLD_SETTINGS_FILE = resolveDatabasePath("settings.json");
export const SETTINGS_FILE = resolveDatabasePath("nudgefile_settings.json");

export let appSettings: AppSettings = { ...DEFAULT_SETTINGS };

export function debugLog(...args: any[]) {
  if (appSettings.debugLogs) {
    const formatArg = (a: any) => {
      if (a instanceof Error) {
        return a.stack || `${a.name}: ${a.message}`;
      }
      if (typeof a === "object" && a !== null) {
        try {
          return JSON.stringify(a);
        } catch (e) {
          return "[Unserializable Object]";
        }
      }
      return a;
    };
    const msg = `[DEBUG] ${new Date().toISOString()} ${args.map(formatArg).join(" ")}\n`;
    console.log("[DEBUG]", ...args);
    try {
      fs.appendFileSync(resolveDatabasePath("nudgefile_debug.log"), msg, "utf-8");
    } catch (err) {
      console.error("Failed to write to nudgefile_debug.log:", err);
    }
  }
}

export function loadSettings() {
  try {
    console.log(`[Settings] Loading configuration from: ${SETTINGS_FILE}`);
    if (!fs.existsSync(SETTINGS_FILE) && fs.existsSync(OLD_SETTINGS_FILE)) {
      try {
        fs.copyFileSync(OLD_SETTINGS_FILE, SETTINGS_FILE);
      } catch (err) {
        console.error("Failed to migrate settings.json to nudgefile_settings.json:", err);
      }
    }
    if (fs.existsSync(SETTINGS_FILE)) {
      appSettings = { ...DEFAULT_SETTINGS, ...JSON.parse(fs.readFileSync(SETTINGS_FILE, "utf-8")) };
      debugLog("Loaded settings from disk:", appSettings);
    } else {
      appSettings = { ...DEFAULT_SETTINGS };
      saveSettings();
    }
  } catch (err) {
    console.error("Error loading settings:", err);
  }
}

export function saveSettings() {
  try {
    fs.writeFileSync(SETTINGS_FILE, JSON.stringify(appSettings, null, 2), "utf-8");
    debugLog("Saved settings to disk.");
  } catch (err) {
    console.error("Error saving settings:", err);
  }
}

export function updateSettings(newSettings: Partial<AppSettings>) {
  appSettings = { ...appSettings, ...newSettings };
  saveSettings();
}
