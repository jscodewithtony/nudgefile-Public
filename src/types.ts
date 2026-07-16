/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

// ─── Pricing Tiers ──────────────────────────────────────────────────────────
export type PricingTier = "free" | "pro" | "ai_plus";

// ─── AI Usage Quota Limits ──────────────────────────────────────────────────
/** Free plan: max 20 AI rename suggestions per calendar day */
export const FREE_DAILY_AI_LIMIT = 20;
/** Renamer Pro: max 500 AI rename suggestions per calendar month */
export const PRO_MONTHLY_AI_LIMIT = 500;

// ─── AI Usage Record (stored in localStorage) ───────────────────────────────
export interface AIUsageRecord {
  /** Number of AI calls made today */
  dailyCount: number;
  /** ISO date string (YYYY-MM-DD) for the day the counter resets */
  dailyDate: string;
  /** Number of AI calls made this calendar month */
  monthlyCount: number;
  /** e.g. 2026 */
  monthlyYear: number;
  /** 1–12 */
  monthlyMonth: number;
}

// ─── Premium file extensions unlocked by Renamer Pro ────────────────────────
export const PRO_DUPLICATE_EXTENSIONS = ["webp", "gif", "svg", "psd", "ai", "raw"];
/** Extensions available on the Free plan for Smart Duplicates */
export const FREE_DUPLICATE_EXTENSIONS = ["png", "jpg", "jpeg"];
/** Free plan: max workflow rules allowed */
export const FREE_MAX_WORKFLOW_RULES = 5;

export interface SimulationFile {
  id: string;
  originalName: string;
  currentName: string;
  folder: string; // e.g., "/Downloads", "/Photos/2023/Oct"
  size: string; // e.g., "3.4 MB", "12 KB"
  sizeBytes?: number;
  detectedAt: Date;
  status: "detected" | "renamed" | "ignored";
  ruleName?: string;
  renamedAt?: Date;
  previousName?: string;
  fileHash?: string;
  visualHash?: string;
  width?: number;
  height?: number;
  modifiedAt?: Date;
}

export interface DuplicateFile {
  id: string;
  originalName: string;
  currentName: string;
  folder: string;
  size: string;
  sizeBytes: number;
  width?: number;
  height?: number;
  detectedAt: Date;
  modifiedAt: Date;
  fileHash?: string;
  visualHash?: string;
  similarity?: number;
  isRecommendation?: boolean;
  recommendationReason?: string;
}

export interface DuplicateGroup {
  id: string;
  type: "exact" | "similar";
  files: DuplicateFile[];
}


export interface SmartSuggestion {
  id: string;
  originalName: string;
  suggestedName: string;
  reason: string; // e.g., "PATTERN RECOGNIZED", "DUPLICATE CLEANUP"
  context: string; // e.g., "Screenshot 2023-10-24 at 10.22.png"
  folder: string;
}

export interface RenameRuleSimpleFields {
  fileType: "Images" | "Videos" | "Documents" | "Design Files" | "Archives" | "Audio Files" | "All Files";
  nameContains: string;
  extension: string;
  isScreenshot: boolean;
  isDownloaded: boolean;
  isLarge: boolean;
  isDuplicate: boolean;
  sourceFolder: string;
  action: "Move" | "Copy" | "Rename" | "Archive" | "Send to Recycle Bin";
  destinationFolder: string;
  requireApproval: boolean;
  autoApply: boolean;
  ignoreDuplicates: boolean;
}

export interface RenameRule {
  id: string;
  name: string;
  targetFolder: string; // "All" or a specific folder like "/Downloads"
  matchPattern: string; // Match text or regex string
  replacePattern: string; // Rename format or action keyword
  matchType: "regex" | "wildcard" | "smart";
  isActive: boolean;
  author: "system" | "user";
  isSimpleRule?: boolean;
  simpleFields?: RenameRuleSimpleFields;
}

export interface MonitoredFolder {
  id: string;
  path: string;
  itemCount: number;
  isActive: boolean;
  addedAt: Date;
}

export interface ActivityLogItem {
  id: string;
  timestamp: Date;
  fileName: string;
  folder: string;
  action: "detected" | "renamed" | "ignored" | "undone";
  details: string; // e.g., "Renamed via: Date Auto-Sort"
  color: "primary" | "tertiary" | "outline" | "error";
  rawFile: SimulationFile;
}

export interface WorkspaceStats {
  activeMonitors: number;
  processedToday: number;
  cpuUsage: number;
}

export interface WorkflowRule {
  id: string;
  name: string;
  sourceFolderPaths: string[];
  fileType: "Images" | "Videos" | "Documents" | "Design Files" | "Archives" | "Audio Files" | "All Files";
  action: "Move File" | "Copy File" | "Rename File";
  targetFolder: string; // Target folder path, or rename pattern if action is "Rename File"
  approvalRequired: boolean;
  isActive: boolean;
}

export interface WorkflowActivity {
  id: string;
  timestamp: Date;
  ruleName: string;
  fileName: string;
  originalFileName?: string;
  fileType: string;
  sourcePath: string;
  targetPath: string;
  action: "Move File" | "Copy File" | "Rename File";
  status: "pending" | "moved" | "copied" | "renamed" | "failed" | "ignored";
  errorMessage?: string;
  fileSignature?: string;
  batchId?: string;
}

export interface AppSettings {
  // Pricing & Plan
  /** Current pricing tier — source of truth for feature gating */
  pricingTier: PricingTier;

  // General
  launchOnStartup: boolean;
  minimizeToTray: boolean;
  theme: "light" | "dark" | "system";
  automaticallyCheckForUpdates: boolean;

  // Workflow Automation
  requireApproval: boolean;
  autoApproveTrusted: boolean;
  sequentialProcessing: boolean;

  // AI Naming
  enableAiSuggestions: boolean;
  suggestThreeNames: boolean;
  analyzeImagesOnly: boolean;
  skipCleanFilenames: boolean;

  // Folder Monitoring
  ignoreHiddenFiles: boolean;
  ignoreDuplicateEvents: boolean;

  // Routing History
  enableUndo: boolean;
  autoClearHistory: boolean;
  historyRetention: "1day" | "7days" | "30days" | "forever";

  // Notifications
  desktopNotifications: boolean;
  successNotifications: boolean;
  failureNotifications: boolean;

  // Privacy
  localOnlyProcessing: boolean;
  allowCloudAi: boolean;
  aiEngine: "local" | "cloud" | "future";
  aiModel: string;

  // Advanced
  debugLogs: boolean;
}


