/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { createContext, useContext, useState, useEffect, ReactNode } from "react";
import {
  SimulationFile,
  SmartSuggestion,
  RenameRule,
  MonitoredFolder,
  ActivityLogItem,
  WorkspaceStats,
  WorkflowRule,
  WorkflowActivity,
  AppSettings,
  DuplicateFile,
  DuplicateGroup,
  PricingTier,
  AIUsageRecord,
  FREE_MAX_WORKFLOW_RULES
} from "../types";
import { evaluateRenameRule } from "../utils/rulesEvaluator";
import {
  getAIUsage,
  incrementAIUsage,
  getQuotaStatus,
  resetAIUsage
} from "../utils/aiUsage";

interface WorkspaceContextProps {
  activeTab: "folders" | "renames" | "rules" | "settings" | "organiser" | "duplicates";
  setActiveTab: (tab: "folders" | "renames" | "rules" | "settings" | "organiser" | "duplicates") => void;
  files: SimulationFile[];
  setFiles: React.Dispatch<React.SetStateAction<SimulationFile[]>>;
  suggestions: SmartSuggestion[];
  setSuggestions: React.Dispatch<React.SetStateAction<SmartSuggestion[]>>;
  rules: RenameRule[];
  setRules: React.Dispatch<React.SetStateAction<RenameRule[]>>;
  folders: MonitoredFolder[];
  setFolders: React.Dispatch<React.SetStateAction<MonitoredFolder[]>>;
  activityLog: ActivityLogItem[];
  setActivityLog: React.Dispatch<React.SetStateAction<ActivityLogItem[]>>;
  stats: WorkspaceStats;
  setStats: React.Dispatch<React.SetStateAction<WorkspaceStats>>;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  commandBarOpen: boolean;
  setCommandBarOpen: (open: boolean) => void;
  scanSpeed: "slow" | "medium" | "fast" | "paused";
  setScanSpeed: (speed: "slow" | "medium" | "fast" | "paused") => void;
  isScanning: boolean;
  setIsScanning: (scanning: boolean) => void;
  addNotification: (message: string, actionLabel?: string, actionCallback?: () => void) => void;
  notification: { message: string; show: boolean; actionLabel?: string; actionCallback?: () => void } | null;
  triggerMockFileDetection: () => void;
  applyRename: (fileId: string, ruleName: string, newName: string) => void;
  applySuggestion: (id: string) => void;
  dismissSuggestion: (id: string) => void;
  undoRename: (fileId: string) => void;
  loadingAI: boolean;
  askGroqForSuggestions: (customFiles?: string[]) => Promise<void>;
  aiMode: "groq" | "offline";
  selectedFileId: string | null;
  setSelectedFileId: (id: string | null) => void;
  addFolder: (path: string) => Promise<void>;
  deleteFolder: (id: string) => Promise<void>;
  toggleFolder: (id: string) => Promise<void>;
  clearLog: () => Promise<void>;
  addRule: (rule: Omit<RenameRule, "id"> & { id?: string }) => Promise<void>;
  toggleRule: (id: string) => Promise<void>;
  deleteRule: (id: string) => Promise<void>;

  // Workflow automation extensions
  workflowRules: WorkflowRule[];
  workflowActivity: WorkflowActivity[];
  addWorkflowRule: (rule: Omit<WorkflowRule, "id">) => void;
  toggleWorkflowRule: (id: string) => void;
  deleteWorkflowRule: (id: string) => void;
  approveWorkflowActivity: (id: string) => void;
  rejectWorkflowActivity: (id: string) => void;
  undoWorkflowActivity: (id: string) => Promise<void>;
  undoWorkflowActivityBatch: (batchId: string, ids?: string[]) => Promise<void>;
  clearWorkflowActivityHistory: () => Promise<void>;
  queue: any[];
  isProcessingQueue: boolean;
  addToQueue: (ids: string[]) => void;
  clearQueue: () => void;

  imageSuggestions: Record<string, string[]>;
  imageSuggestionsLoading: Record<string, boolean>;
  imageSuggestionsError: Record<string, string>;
  imageSuggestionsDescription: Record<string, string>;
  fetchImageSuggestions: (file: SimulationFile) => Promise<void>;
  localAiStatus: "Checking..." | "Ollama Online" | "Ollama Offline" | "Model Missing" | "Connecting..." | "Retry Failed";
  installStatus: {
    state: "idle" | "downloading" | "installing" | "starting" | "pulling_model" | "completed" | "error";
    progress: number;
    error: string;
  };
  startOllamaInstall: () => Promise<void>;
  retryOllamaConnection: () => Promise<void>;
  showOnboarding: boolean;
  setShowOnboarding: (show: boolean) => void;
  langConfirmed: boolean;
  setLangConfirmed: (confirmed: boolean) => void;
  showOllamaConsent: boolean;
  setShowOllamaConsent: (show: boolean) => void;
  showOllamaDeclineAlert: boolean;
  setShowOllamaDeclineAlert: (show: boolean) => void;
  tutorialActive: boolean;
  setTutorialActive: (active: boolean) => void;
  tutorialStep: number;
  setTutorialStep: (step: number) => void;
  startTutorial: () => void;
  duplicateGroups: DuplicateGroup[];
  fetchDuplicates: () => Promise<void>;
  performDuplicateAction: (fileId: string, action: "keep" | "ignore" | "archive" | "trash" | "rename", newName?: string) => Promise<void>;
  isPro: boolean;
  setIsPro: (pro: boolean) => void;
  pricingTier: PricingTier;
  setPricingTier: (tier: PricingTier) => void;
  aiUsage: AIUsageRecord;
  refreshAIUsage: () => void;
  upgradeModalOpen: boolean;
  setUpgradeModalOpen: (open: boolean) => void;
  upgradeModalTarget: "pro" | "ai_plus";
  setUpgradeModalTarget: (target: "pro" | "ai_plus") => void;
  settings: AppSettings;
  updateSetting: <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => void;
  setImageSuggestions: React.Dispatch<React.SetStateAction<Record<string, string[]>>>;
  isInitializing: boolean;
  initError: string | null;
  retryInitialization: () => Promise<void>;
  apiToken: string;
}

export interface FilesContextProps {
  files: SimulationFile[];
  setFiles: React.Dispatch<React.SetStateAction<SimulationFile[]>>;
  selectedFileId: string | null;
  setSelectedFileId: (id: string | null) => void;
  isScanning: boolean;
  setIsScanning: (scanning: boolean) => void;
  scanSpeed: "slow" | "medium" | "fast" | "paused";
  setScanSpeed: (speed: "slow" | "medium" | "fast" | "paused") => void;
  triggerMockFileDetection: () => void;
  applyRename: (fileId: string, ruleName: string, newName: string) => void;
  undoRename: (fileId: string) => void;
}

export interface ActivityLogContextProps {
  activityLog: ActivityLogItem[];
  setActivityLog: React.Dispatch<React.SetStateAction<ActivityLogItem[]>>;
  clearLog: () => Promise<void>;
}

export interface SuggestionsContextProps {
  suggestions: SmartSuggestion[];
  setSuggestions: React.Dispatch<React.SetStateAction<SmartSuggestion[]>>;
  loadingAI: boolean;
  askGroqForSuggestions: (customFiles?: string[]) => Promise<void>;
  aiMode: "groq" | "offline";
  imageSuggestions: Record<string, string[]>;
  imageSuggestionsLoading: Record<string, boolean>;
  imageSuggestionsError: Record<string, string>;
  imageSuggestionsDescription: Record<string, string>;
  fetchImageSuggestions: (file: SimulationFile) => Promise<void>;
  applySuggestion: (id: string) => void;
  dismissSuggestion: (id: string) => void;
  setImageSuggestions: React.Dispatch<React.SetStateAction<Record<string, string[]>>>;
}

export interface ThemeContextProps {
  isDarkMode: boolean;
  setIsDarkMode: (dark: boolean) => void;
  settings: AppSettings;
  updateSetting: <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => void;
}

const WorkspaceContext = createContext<WorkspaceContextProps | undefined>(undefined);
const FilesContext = createContext<FilesContextProps | undefined>(undefined);
const ActivityLogContext = createContext<ActivityLogContextProps | undefined>(undefined);
const SuggestionsContext = createContext<SuggestionsContextProps | undefined>(undefined);
const ThemeContext = createContext<ThemeContextProps | undefined>(undefined);

// AppSettings State and default values
const DEFAULT_SETTINGS: AppSettings = {
  pricingTier: "free",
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
  localOnlyProcessing: false,
  allowCloudAi: true,
  aiEngine: "local",
  aiModel: "llama3.2-vision",
  debugLogs: false
};

const isSameFiles = (a: SimulationFile[], b: SimulationFile[]) => {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (
      a[i].id !== b[i].id ||
      a[i].currentName !== b[i].currentName ||
      a[i].status !== b[i].status ||
      a[i].visualHash !== b[i].visualHash ||
      a[i].fileHash !== b[i].fileHash ||
      a[i].ruleName !== b[i].ruleName ||
      a[i].size !== b[i].size ||
      a[i].width !== b[i].width ||
      a[i].height !== b[i].height ||
      a[i].previousName !== b[i].previousName
    ) {
      return false;
    }
  }
  return true;
};

const isSameFolders = (a: MonitoredFolder[], b: MonitoredFolder[]) => {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (
      a[i].id !== b[i].id ||
      a[i].isActive !== b[i].isActive ||
      a[i].itemCount !== b[i].itemCount ||
      a[i].path !== b[i].path
    ) {
      return false;
    }
  }
  return true;
};

const isSameActivity = (a: ActivityLogItem[], b: ActivityLogItem[]) => {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (
      a[i].id !== b[i].id ||
      a[i].action !== b[i].action ||
      a[i].fileName !== b[i].fileName ||
      a[i].details !== b[i].details
    ) {
      return false;
    }
  }
  return true;
};

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const installIntervalRef = React.useRef<NodeJS.Timeout | null>(null);
  // Hoisted state hooks
  const [activeTab, setActiveTab] = useState<"folders" | "renames" | "rules" | "settings" | "organiser" | "duplicates">("folders");
  const [apiToken, setApiToken] = useState<string>("");
  const apiTokenRef = React.useRef<string>("");
  const [searchQuery, setSearchQuery] = useState("");
  const [commandBarOpen, setCommandBarOpen] = useState(false);
  const [scanSpeed, setScanSpeed] = useState<"slow" | "medium" | "fast" | "paused">("medium");
  const [isScanning, setIsScanningState] = useState(true);
  const [loadingAI, setLoadingAI] = useState(false);
  const [aiMode, setAiMode] = useState<"groq" | "offline">("offline");
  const [selectedFileId, setSelectedFileId] = useState<string | null>(null);

  const [showOnboarding, setShowOnboardingState] = useState<boolean>(() => {
    const completed = localStorage.getItem("onboarding_completed");
    return completed !== "true";
  });

  const [langConfirmed, setLangConfirmed] = useState<boolean>(() => {
    return localStorage.getItem("nudgefile_language_selected") === "true";
  });

  const [showOllamaConsent, setShowOllamaConsent] = useState(false);
  const [showOllamaDeclineAlert, setShowOllamaDeclineAlert] = useState(false);

  const [tutorialActive, setTutorialActive] = useState<boolean>(false);
  const [tutorialStep, setTutorialStep] = useState<number>(0);

  const startTutorial = () => {
    // No-op: in-app tutorial disabled
  };

  const [imageSuggestions, setImageSuggestions] = useState<Record<string, string[]>>({});
  const [imageSuggestionsLoading, setImageSuggestionsLoading] = useState<Record<string, boolean>>({});
  const [imageSuggestionsError, setImageSuggestionsError] = useState<Record<string, string>>({});
  const [localAiStatus, setLocalAiStatus] = useState<
    "Checking..." | "Ollama Online" | "Ollama Offline" | "Model Missing" | "Connecting..." | "Retry Failed"
  >("Checking...");
  const [imageSuggestionsDescription, setImageSuggestionsDescription] = useState<Record<string, string>>({});

  const [installStatus, setInstallStatus] = useState<{
    state: "idle" | "downloading" | "installing" | "starting" | "pulling_model" | "completed" | "error";
    progress: number;
    error: string;
  }>({
    state: "idle",
    progress: 0,
    error: ""
  });

  const startOllamaInstall = async () => {
    try {
      setInstallStatus({ state: "downloading", progress: 0, error: "" });
      const res = await fetch("/api/ollama/install", { method: "POST" });
      if (!res.ok) {
        throw new Error(`Failed to start installation: ${res.statusText}`);
      }
      
      if (installIntervalRef.current) clearInterval(installIntervalRef.current);
      installIntervalRef.current = setInterval(async () => {
        try {
          const statusRes = await fetch("/api/ollama/install-status");
          if (statusRes.ok) {
            const data = await statusRes.json();
            if (data.status) {
              setInstallStatus(data.status);
              if (data.status.state === "completed" || data.status.state === "error") {
                if (installIntervalRef.current) {
                  clearInterval(installIntervalRef.current);
                  installIntervalRef.current = null;
                }
                if (data.status.state === "completed") {
                  setLocalAiStatus("Ollama Online");
                }
              }
            }
          }
        } catch (err) {
          console.error("Error polling installer status:", err);
        }
      }, 1000);
    } catch (err: any) {
      setInstallStatus({ state: "error", progress: 0, error: err.message || "Failed to start installer" });
    }
  };

  const checkOllamaWithRetry = async () => {
    setLocalAiStatus("Checking...");
    for (let attempt = 1; attempt <= 3; attempt++) {
      if (attempt > 1) {
        setLocalAiStatus("Connecting...");
      }
      try {
        const status = await (window as any).electronAPI?.checkOllamaStatus();
        if (status) {
          if (status.available) {
            if (status.modelInstalled) {
              setLocalAiStatus("Ollama Online");
              return;
            } else {
              setLocalAiStatus("Model Missing");
              return;
            }
          } else {
            // Immediate exit if the process is not running
            if (!status.processRunning) {
              setLocalAiStatus("Ollama Offline");
              return;
            }
          }
        }
      } catch (e) {
        console.warn("Error checking Ollama status:", e);
      }

      if (attempt < 3) {
        await new Promise((resolve) => setTimeout(resolve, 3000));
      }
    }
    setLocalAiStatus("Retry Failed");
  };

  const retryOllamaConnection = async () => {
    await checkOllamaWithRetry();
  };

  const [duplicateGroups, setDuplicateGroups] = useState<DuplicateGroup[]>([]);
  const [isHashing, setIsHashing] = useState(false);

  // ─── Pricing Tier ───────────────────────────────────────────────────────────
  // Safe migration of local storage keys
  const [pricingTier, setPricingTierState] = useState<PricingTier>(() => {
    return "pro"; // Forced "pro" for offline community version
  });

  const setPricingTier = (tier: PricingTier) => {
    setPricingTierState("pro");
    localStorage.setItem("nudgefile_pricing_tier", "pro");
    localStorage.setItem("nudgefile_pro_active", "true");
    setIsProState(true);
  };

  // Derived isPro (for backward compat with existing components)
  const [isPro, setIsProState] = useState<boolean>(true);

  const setIsPro = (val: boolean) => {
    setPricingTier("pro");
  };

  // ─── AI Usage ───────────────────────────────────────────────────────────────
  const [aiUsage, setAIUsage] = useState<AIUsageRecord>(() => getAIUsage());

  const refreshAIUsage = () => {
    setAIUsage(getAIUsage());
  };

  const [upgradeModalOpen, setUpgradeModalOpen] = useState(false);
  const [upgradeModalTarget, setUpgradeModalTarget] = useState<"pro" | "ai_plus">("pro");

  const [isInitializing, setIsInitializing] = useState(true);
  const [initError, setInitError] = useState<string | null>(null);

  const [settings, setSettings] = useState<AppSettings>(() => {
    try {
      const saved = localStorage.getItem("app_settings");
      if (saved) {
        return { ...DEFAULT_SETTINGS, ...JSON.parse(saved) };
      }
    } catch (e) {
      console.error("Failed to parse app settings from localStorage:", e);
    }
    return DEFAULT_SETTINGS;
  });

  const [isDarkMode, setIsDarkModeState] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem("app_settings");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.theme === "dark") return true;
        if (parsed.theme === "light") return false;
      }
    } catch {}
    if (typeof window !== "undefined") {
      return window.matchMedia("(prefers-color-scheme: dark)").matches;
    }
    return true;
  });

  const [notification, setNotification] = useState<{ message: string; show: boolean; actionLabel?: string; actionCallback?: () => void } | null>({
    message: "Scanning active monitors for changes...",
    show: true
  });

  const [stats, setStats] = useState<WorkspaceStats>({
    activeMonitors: 0,
    processedToday: 0,
    cpuUsage: 0.1
  });

  const [folders, setFoldersInternal] = useState<MonitoredFolder[]>([]);
  const [files, setFilesInternal] = useState<SimulationFile[]>([]);
  // RenameRules starts empty; loaded from backend on mount via refreshState / SSE
  const [rules, setRules] = useState<RenameRule[]>([]);
  const [suggestions, setSuggestions] = useState<SmartSuggestion[]>([]);
  const [activityLog, setActivityLogInternal] = useState<ActivityLogItem[]>([]);

  const setFolders = React.useCallback((val: any) => {
    setFoldersInternal(prev => {
      const next = typeof val === "function" ? val(prev) : val;
      return isSameFolders(prev, next) ? prev : next;
    });
  }, []);

  const setFiles = React.useCallback((val: any) => {
    setFilesInternal(prev => {
      const next = typeof val === "function" ? val(prev) : val;
      return isSameFiles(prev, next) ? prev : next;
    });
  }, []);

  const setActivityLog = React.useCallback((val: any) => {
    setActivityLogInternal(prev => {
      const next = typeof val === "function" ? val(prev) : val;
      return isSameActivity(prev, next) ? prev : next;
    });
  }, []);
  const [workflowRules, setWorkflowRules] = useState<WorkflowRule[]>([]);
  const [workflowActivity, setWorkflowActivity] = useState<WorkflowActivity[]>([]);
  const [queue, setQueue] = useState<any[]>([]);
  const [isProcessingQueue, setIsProcessingQueue] = useState<boolean>(false);

  // Helper setters/handlers
  const setIsScanning = async (val: boolean) => {
    setIsScanningState(val);
    try {
      const res = await fetch("/api/workspace/scanning", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ active: val })
      });
      if (res.ok) {
        const data = await res.json();
        setIsScanningState(data.isScanning);
      }
    } catch (err) {
      console.warn("Could not sync scanning status with backend.");
    }
  };

  const setShowOnboarding = (show: boolean) => {
    setShowOnboardingState(show);
    if (!show) {
      localStorage.setItem("onboarding_completed", "true");
    }
  };

  const fetchDuplicates = async () => {
    try {
      const res = await fetch("/api/organiser/duplicates");
      if (res.ok) {
        const data = await res.json();
        setDuplicateGroups(data.groups || []);
      }
    } catch (err) {
      console.error("Failed to fetch duplicate groups:", err);
    }
  };

  const performDuplicateAction = async (
    fileId: string,
    action: "keep" | "ignore" | "archive" | "trash" | "rename",
    newName?: string
  ) => {
    try {
      const res = await fetch("/api/organiser/duplicates/action", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fileId, action, newName })
      });
      if (res.ok) {
        await refreshState();
        await fetchDuplicates();
      } else {
        const errData = await res.json();
        throw new Error(errData.error || "Failed to execute duplicate action.");
      }
    } catch (err: any) {
      addNotification(`Duplicate action failed: ${err.message}`);
      throw err;
    }
  };

  useEffect(() => {
    fetchDuplicates();
  }, [files]);

  const computeAHash = (img: HTMLImageElement): string => {
    const canvas = document.createElement("canvas");
    canvas.width = 8;
    canvas.height = 8;
    const ctx = canvas.getContext("2d");
    if (!ctx) return "error";
    ctx.drawImage(img, 0, 0, 8, 8);
    const imgData = ctx.getImageData(0, 0, 8, 8);
    const pixels = imgData.data;
    
    const grays = new Float32Array(64);
    let sum = 0;
    for (let i = 0; i < 64; i++) {
      const r = pixels[i * 4];
      const g = pixels[i * 4 + 1];
      const b = pixels[i * 4 + 2];
      const gray = 0.299 * r + 0.587 * g + 0.114 * b;
      grays[i] = gray;
      sum += gray;
    }
    const avg = sum / 64;
    
    let hex = "";
    for (let chunk = 0; chunk < 16; chunk++) {
      let val = 0;
      for (let bit = 0; bit < 4; bit++) {
        const idx = chunk * 4 + bit;
        if (grays[idx] >= avg) {
          val |= (1 << (3 - bit));
        }
      }
      hex += val.toString(16);
    }
    return hex;
  };

  useEffect(() => {
    if (isHashing) return;
    
    const fileToHash = files.find(f => {
      const ext = f.currentName.split(".").pop()?.toLowerCase();
      const isImage = ["png", "jpg", "jpeg", "webp", "gif"].includes(ext || "");
      const isRelevant = selectedFileId === f.id || activeTab === "duplicates";
      return isImage && isRelevant && !f.visualHash && f.status === "detected";
    });
    
    if (!fileToHash) return;
    
    const processHash = async () => {
      setIsHashing(true);
      try {
        const hash = await new Promise<string>((resolve, reject) => {
          const img = new Image();
          img.crossOrigin = "anonymous";
          img.src = `/api/files/preview?id=${fileToHash.id}`;
          img.onload = () => {
            try {
              const h = computeAHash(img);
              resolve(h);
            } catch (err) {
              reject(err);
            }
          };
          img.onerror = () => {
            reject(new Error("Image failed to load"));
          };
        });
        
        const res = await fetch("/api/organiser/files/hash", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ fileId: fileToHash.id, visualHash: hash })
        });
        if (!res.ok) {
          throw new Error("Failed to send hash to backend");
        }
      } catch (err) {
        console.warn(`[Visual Hashing] Error hashing file ${fileToHash.currentName}:`, err);
        try {
          await fetch("/api/organiser/files/hash", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ fileId: fileToHash.id, visualHash: "error" })
          });
        } catch (sendErr) {
          console.error("Failed to send fallback error hash:", sendErr);
        }
      } finally {
        setIsHashing(false);
      }
    };
    
    processHash();
  }, [files, isHashing, activeTab, selectedFileId]);


  const fetchImageSuggestions = async (file: SimulationFile) => {
    if (!file) return;
    if (imageSuggestions[file.id] || imageSuggestionsLoading[file.id]) return;
    if (!settings.enableAiSuggestions) {
      setImageSuggestionsError(prev => ({ ...prev, [file.id]: "AI suggestions are disabled in Settings." }));
      return;
    }

    setImageSuggestionsLoading(prev => ({ ...prev, [file.id]: true }));
    setImageSuggestionsError(prev => ({ ...prev, [file.id]: "" }));

    try {
      const rawPath = `${file.folder}/${file.originalName}`;
      const filePath = rawPath.replace(/\\/g, "/");

      const res = await (window as any).electronAPI?.suggestImageNames(filePath);

      if (res && res.suggestions) {
        setImageSuggestions(prev => ({ ...prev, [file.id]: res.suggestions }));
        setImageSuggestionsDescription(prev => ({ ...prev, [file.id]: res.description || "" }));
        if (res.fallbackActive) {
          setImageSuggestionsError(prev => ({ ...prev, [file.id]: res.error || "Ollama fallback triggered" }));
        } else {
          setImageSuggestionsError(prev => ({ ...prev, [file.id]: "" }));
          if (settings.aiEngine === "cloud" && res.suggestions.length > 0) {
            incrementAIUsage();
            refreshAIUsage();
            console.log("[Cloud AI] Rename success");
            console.log("[Cloud AI] Usage incremented");
            console.log(`[Cloud AI] Current usage: ${getAIUsage().dailyCount}/20`);
          }
        }
      } else if (res && res.error) {
        setImageSuggestionsError(prev => ({ ...prev, [file.id]: res.error }));
      } else {
        setImageSuggestionsError(prev => ({ ...prev, [file.id]: "Failed to get suggestions" }));
      }
    } catch (err: any) {
      setImageSuggestionsError(prev => ({ ...prev, [file.id]: err.message || "Failed to contact Local Ollama API" }));
    } finally {
      setImageSuggestionsLoading(prev => ({ ...prev, [file.id]: false }));
    }
  };

  // AppSettings State and default values (Moved)

  const updateSetting = async <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => {
    let nextSettings = { ...settings, [key]: value };

    if (key === "localOnlyProcessing" && value === true) {
      nextSettings.allowCloudAi = false;
      nextSettings.aiEngine = "local";
    } else if (key === "allowCloudAi" && value === true) {
      nextSettings.localOnlyProcessing = false;
      nextSettings.aiEngine = "cloud";
    } else if (key === "aiEngine") {
      if (value === "local") {
        nextSettings.allowCloudAi = false;
        nextSettings.localOnlyProcessing = true;
      } else if (value === "cloud") {
        nextSettings.allowCloudAi = true;
        nextSettings.localOnlyProcessing = false;
      }
    }

    setSettings(nextSettings);
    localStorage.setItem("app_settings", JSON.stringify(nextSettings));

    if (key === "aiEngine" && value === "local") {
      checkOllamaWithRetry();
    }

    try {
      await fetch("/api/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(nextSettings)
      });
    } catch (err) {
      console.warn("Failed to sync settings to server:", err);
    }

    try {
      if ((window as any).electronAPI?.updateSettings) {
        await (window as any).electronAPI.updateSettings(nextSettings);
      }
    } catch (err) {
      console.warn("Failed to sync settings to Electron Main:", err);
    }
  };

  // Theme synchronization based on settings.theme (Moved)

  useEffect(() => {
    const handleSystemThemeChange = (e: MediaQueryListEvent) => {
      if (settings.theme === "system") {
        setIsDarkModeState(e.matches);
      }
    };

    if (settings.theme === "system") {
      const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
      setIsDarkModeState(mediaQuery.matches);
      mediaQuery.addEventListener("change", handleSystemThemeChange);
      return () => mediaQuery.removeEventListener("change", handleSystemThemeChange);
    } else {
      setIsDarkModeState(settings.theme === "dark");
    }
  }, [settings.theme]);

  useEffect(() => {
    localStorage.setItem("theme", isDarkMode ? "dark" : "light");
    
    // Add theme-toggling class to document root to optimize transition performance
    document.documentElement.classList.add("theme-toggling");
    
    if (isDarkMode) {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
    
    // Force a browser reflow to apply the theme instantly
    window.getComputedStyle(document.documentElement).opacity;
    
    const timer = setTimeout(() => {
      document.documentElement.classList.remove("theme-toggling");
    }, 150);
    
    return () => clearTimeout(timer);
  }, [isDarkMode]);

  const setIsDarkMode = (val: boolean) => {
    updateSetting("theme", val ? "dark" : "light");
  };

  // Base Stats and list states (Moved)

  const enrichedFiles = React.useMemo(() => {
    return files.map(file => {
      if (file.status === "detected") {
        const matched = rules.find(r => r.isActive && evaluateRenameRule(file.originalName, file.folder, r, file.size).match);
        return {
          ...file,
          ruleName: matched ? matched.name : undefined
        };
      }
      return file;
    });
  }, [files, rules]);

  // Sync state from backend
  const refreshState = async () => {
    try {
      const res = await fetch("/api/workspace/state");
      if (res.ok) {
        const data = await res.json();
        setFiles(data.files);
        setFolders(data.folders);
        setActivityLog(data.activityLog);
        if (data.rules && Array.isArray(data.rules)) {
          setRules(data.rules);
        }
        setWorkflowRules(data.workflowRules || []);
        setWorkflowActivity(data.workflowActivity || []);
        setStats(prev => ({
          ...prev,
          activeMonitors: data.folders.filter((f: any) => f.isActive).length,
          processedToday: data.activityLog.filter((l: any) => l.action === "renamed").length
        }));
      }
    } catch (err) {
      console.warn("Could not sync with backend workspace state. Operating in local mode.");
    }
  };


  const addNotification = (message: string, actionLabel?: string, actionCallback?: () => void) => {
    const lower = message.toLowerCase();
    const isFailure = lower.includes("fail") || lower.includes("error") || lower.includes("restrict") || lower.includes("warn") || lower.includes("denied") || lower.includes("prohibited") || lower.includes("invalid") || lower.includes("cannot");
    const isSuccess = !isFailure;

    const shouldShow = (isSuccess && settings.successNotifications) || (isFailure && settings.failureNotifications);

    if (shouldShow) {
      setNotification({ message, show: true, actionLabel, actionCallback });
    }

    if (settings.desktopNotifications && shouldShow && (window as any).electronAPI?.sendNotification) {
      try {
        (window as any).electronAPI.sendNotification("Nudgefile", message);
      } catch (err) {
        console.warn("Failed to trigger native notification:", err);
      }
    }
  };

  const addNotificationRef = React.useRef(addNotification);
  useEffect(() => {
    addNotificationRef.current = addNotification;
  }, [addNotification]);

  // Persist activeTab changes to localStorage
  useEffect(() => {
    if (activeTab) {
      localStorage.setItem("nudgefile_active_tab", activeTab);
    }
  }, [activeTab]);

  const initializeWorkspace = async () => {
    setIsInitializing(true);
    setInitError(null);
    try {
      // 0. Query secure API token from Main process and monkeypatch fetch
      let token = "";
      if ((window as any).electronAPI?.getApiToken) {
        token = await (window as any).electronAPI.getApiToken();
        setApiToken(token);
        apiTokenRef.current = token;
        
        // Globally override fetch to automatically append the security header
        const originalFetch = window.fetch;
        window.fetch = async (input, init) => {
          const newInit = init ? { ...init } : {};
          newInit.headers = {
            ...newInit.headers,
            "X-Nudgefile-Token": token
          };
          return originalFetch(input, newInit);
        };
      }

      // 1. Restore last active tab (page)
      const savedTab = localStorage.getItem("nudgefile_active_tab");
      if (savedTab && ["folders", "renames", "rules", "settings", "organiser", "duplicates"].includes(savedTab)) {
        setActiveTab(savedTab as any);
      }

      // 2. Fetch/Sync state from backend
      const res = await fetch("/api/workspace/state");
      if (!res.ok) {
        throw new Error(`Server returned status code ${res.status}`);
      }
      const data = await res.json();
      setFiles(data.files);
      setFolders(data.folders);
      setActivityLog(data.activityLog);
      if (data.rules && Array.isArray(data.rules)) {
        setRules(data.rules);
      }
      setWorkflowRules(data.workflowRules || []);
      setWorkflowActivity(data.workflowActivity || []);
      setStats(prev => ({
        ...prev,
        activeMonitors: data.folders.filter((f: any) => f.isActive).length,
        processedToday: data.activityLog.filter((l: any) => l.action === "renamed").length
      }));

      // 3. Verify AI services status on startup
      try {
        const status = await (window as any).electronAPI?.checkOllamaStatus();
        if (status) {
          if (status.available) {
            setLocalAiStatus(status.modelInstalled ? "Ollama Online" : "Model Missing");
          } else {
            setLocalAiStatus("Ollama Offline");
          }
        }
      } catch (aiErr) {
        console.warn("AI service check failed during initialization:", aiErr);
        setLocalAiStatus("Ollama Offline");
      }

      setIsInitializing(false);
    } catch (err: any) {
      console.error("Workspace initialization failed:", err);
      setInitError(err.message || "Could not connect to the backend server.");
      setIsInitializing(false);
    }
  };

  // Mount logic
  useEffect(() => {
    initializeWorkspace();

    // Low-frequency background check (every 20 seconds) for auto recovery
    const recoveryIntervalId = setInterval(async () => {
      try {
        const status = await (window as any).electronAPI?.checkOllamaStatus();
        if (status) {
          setLocalAiStatus((prev) => {
            if (status.available) {
              const target = status.modelInstalled ? "Ollama Online" : "Model Missing";
              return prev !== target ? target : prev;
            } else {
              // Only demote to Ollama Offline if we were previously online or checking
              if (prev === "Ollama Online" || prev === "Model Missing") {
                return "Ollama Offline";
              }
              return prev;
            }
          });
        }
      } catch (e) {
        // ignore background errors
      }
    }, 20000);

    let installerIntervalId: NodeJS.Timeout | null = null;
    let sseRetryTimeoutId: NodeJS.Timeout | null = null;

    const checkInstaller = async () => {
      try {
        const statusRes = await fetch("/api/ollama/install-status");
        if (statusRes.ok) {
          const data = await statusRes.json();
          if (data.status) {
            setInstallStatus(data.status);
            const state = data.status.state;
            if (state !== "idle" && state !== "completed" && state !== "error") {
              installerIntervalId = setInterval(async () => {
                try {
                  const pollRes = await fetch("/api/ollama/install-status");
                  if (pollRes.ok) {
                    const pollData = await pollRes.json();
                    if (pollData.status) {
                      setInstallStatus(pollData.status);
                      if (pollData.status.state === "completed" || pollData.status.state === "error") {
                        if (installerIntervalId) {
                          clearInterval(installerIntervalId);
                          installerIntervalId = null;
                        }
                        if (pollData.status.state === "completed") {
                          setLocalAiStatus("Ollama Online");
                        }
                      }
                    }
                  }
                } catch (err) {
                  console.error("Error polling installer status:", err);
                }
              }, 1000);
            }
          }
        }
      } catch (err) {
        console.warn("Failed to fetch installer status on startup:", err);
      }
    };
    checkInstaller();

    // Fetch settings on startup
    const fetchSettings = async () => {
      try {
        const res = await fetch("/api/settings");
        if (res.ok) {
          const data = await res.json();
          if (data.settings) {
            setSettings(data.settings);
            localStorage.setItem("app_settings", JSON.stringify(data.settings));
          }
        }
      } catch (err) {
        console.warn("Failed to fetch settings from server:", err);
      }
    };
    fetchSettings();

    // SSE connection for real-time filesystem events
    let eventSource: EventSource | null = null;
    const connectSSE = () => {
      const tokenQuery = apiTokenRef.current ? `?token=${encodeURIComponent(apiTokenRef.current)}` : "";
      eventSource = new EventSource(`/api/workspace/events${tokenQuery}`);

      eventSource.onmessage = (event) => {
        try {
          const { type, data } = JSON.parse(event.data);
          if (type === "state-update") {
            setFiles(data.files);
            setFolders(data.folders);
            setActivityLog(data.activityLog);
            if (data.rules && Array.isArray(data.rules)) {
              setRules(data.rules);
            }
            setWorkflowRules(data.workflowRules || []);
            setWorkflowActivity(data.workflowActivity || []);
            if (data.settings) {
              setSettings(data.settings);
            }

            setStats(prev => ({
              ...prev,
              activeMonitors: data.folders.filter((f: any) => f.isActive).length,
              processedToday: data.activityLog.filter((l: any) => l.action === "renamed").length
            }));
          } else if (type === "notification") {
            addNotificationRef.current(data.message);
          }
        } catch (err) {
          console.error("Error reading SSE stream:", err);
        }
      };

      eventSource.onerror = (err) => {
        console.warn("SSE connection closed or failed. Retrying...");
        eventSource?.close();
        if (sseRetryTimeoutId) clearTimeout(sseRetryTimeoutId);
        sseRetryTimeoutId = setTimeout(connectSSE, 5000); // Reconnect timer
      };
    };

    connectSSE();

    return () => {
      eventSource?.close();
      if (recoveryIntervalId) clearInterval(recoveryIntervalId);
      if (installerIntervalId) clearInterval(installerIntervalId);
      if (sseRetryTimeoutId) clearTimeout(sseRetryTimeoutId);
      if (installIntervalRef.current) clearInterval(installIntervalRef.current);
    };
  }, []);

  // Notification Timer
  useEffect(() => {
    if (notification && notification.show) {
      const timer = setTimeout(() => {
        setNotification(prev => prev ? { ...prev, show: false } : null);
      }, 5000);
      return () => clearTimeout(timer);
    }
  }, [notification]);

  // Monitor count updater
  useEffect(() => {
    const activeCount = folders.filter(f => f.isActive).length;
    setStats(prev => ({
      ...prev,
      activeMonitors: activeCount
    }));
  }, [folders]);

  // Workflow Automation State (Moved)

  const addWorkflowRule = async (ruleData: Omit<WorkflowRule, "id"> & { id?: string }) => {
    // ─── Free plan: enforce workflow rule cap ───────────────────────────────
    const isNewRule = !ruleData.id;
    if (isNewRule && pricingTier === "free" && workflowRules.length >= FREE_MAX_WORKFLOW_RULES) {
      addNotification(
        `Unlock unlimited workflow rules with Nudgefile Pro.`,
        "Upgrade",
        () => { setUpgradeModalTarget("pro"); setUpgradeModalOpen(true); }
      );
      throw new Error(`Free plan is limited to ${FREE_MAX_WORKFLOW_RULES} workflow rules.`);
    }

    try {
      const res = await fetch("/api/organiser/rules", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(ruleData)
      });
      if (res.ok) {
        const data = await res.json();
        setWorkflowRules(data.rules);
        addNotification(ruleData.id ? `Updated workflow rule: ${ruleData.name}` : `Created workflow automation: ${ruleData.name}`);
      } else {
        const errData = await res.json();
        throw new Error(errData.error || "Failed to save workflow rule");
      }
    } catch (err: any) {
      addNotification(`Error saving rule: ${err.message}`);
      throw err;
    }
  };

  const toggleWorkflowRule = async (id: string) => {
    try {
      const res = await fetch("/api/organiser/rules/toggle", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id })
      });
      if (res.ok) {
        const data = await res.json();
        setWorkflowRules(data.rules);
      }
    } catch (err) {
      console.error("Error toggling workflow rule:", err);
    }
  };

  const deleteWorkflowRule = async (id: string) => {
    try {
      const res = await fetch(`/api/organiser/rules?id=${id}`, {
        method: "DELETE"
      });
      if (res.ok) {
        const data = await res.json();
        setWorkflowRules(data.rules);
        addNotification("Deleted workflow automation rule");
      }
    } catch (err) {
      console.error("Error deleting workflow rule:", err);
    }
  };

  const approveWorkflowActivity = async (id: string) => {
    try {
      const res = await fetch("/api/organiser/activity/approve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id })
      });
      if (res.ok) {
        addNotification("Approved workflow action.", "Undo", () => {
          undoWorkflowActivity(id);
        });
      } else {
        const errData = await res.json();
        throw new Error(errData.error || "Failed to execute filesystem operation.");
      }
    } catch (err: any) {
      addNotification(`Error: ${err.message}`);
      throw err;
    }
  };

  const rejectWorkflowActivity = async (id: string) => {
    try {
      const res = await fetch("/api/organiser/activity/reject", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id })
      });
      if (res.ok) {
        addNotification("Rejected workflow routing suggestion.");
      }
    } catch (err) {
      console.error("Error rejecting workflow activity:", err);
    }
  };

  const undoWorkflowActivity = async (id: string) => {
    try {
      const res = await fetch("/api/organiser/activity/undo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id })
      });
      if (res.ok) {
        addNotification("Undid workflow action.");
      } else {
        const text = await res.text();
        let errMsg = "Failed to undo workflow action.";
        try {
          const errData = JSON.parse(text);
          errMsg = errData.error || errMsg;
        } catch {
          if (text) errMsg = text;
        }
        throw new Error(errMsg);
      }
    } catch (err: any) {
      addNotification(`Undo failed: ${err.message}`);
    }
  };

  const undoWorkflowActivityBatch = async (batchId: string, ids?: string[]) => {
    try {
      const res = await fetch("/api/organiser/activity/undo-batch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ batchId, ids })
      });
      if (res.ok) {
        const data = await res.json();
        addNotification(`Reverted batch operation containing ${data.undoneCount || 0} files.`);
      } else {
        const text = await res.text();
        let errMsg = "Failed to undo batch workflow action.";
        try {
          const errData = JSON.parse(text);
          errMsg = errData.error || errMsg;
        } catch {
          if (text) errMsg = text;
        }
        throw new Error(errMsg);
      }
    } catch (err: any) {
      addNotification(`Batch undo failed: ${err.message}`);
    }
  };

  const clearWorkflowActivityHistory = async () => {
    try {
      const res = await fetch("/api/organiser/activity/clear", {
        method: "POST",
        headers: { "Content-Type": "application/json" }
      });
      if (res.ok) {
        addNotification("Routing history cleared.");
      } else {
        const text = await res.text();
        let errMsg = "Failed to clear routing history.";
        try {
          const errData = JSON.parse(text);
          errMsg = errData.error || errMsg;
        } catch {
          if (text) errMsg = text;
        }
        throw new Error(errMsg);
      }
    } catch (err: any) {
      addNotification(`Failed to clear history: ${err.message}`);
    }
  };

  // RenameRule CRUD helpers — connected to backend API
  const addRule = async (ruleData: Omit<RenameRule, "id"> & { id?: string }) => {
    const fullRule: RenameRule = {
      id: ruleData.id || `r-${Math.random().toString(36).substr(2, 9)}`,
      name: ruleData.name,
      targetFolder: ruleData.targetFolder,
      matchPattern: ruleData.matchPattern,
      replacePattern: ruleData.replacePattern,
      matchType: ruleData.matchType,
      isActive: ruleData.isActive !== false,
      author: ruleData.author || "user",
      isSimpleRule: ruleData.isSimpleRule,
      simpleFields: ruleData.simpleFields
    };
    try {
      const res = await fetch("/api/rules", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(fullRule)
      });
      if (res.ok) {
        const data = await res.json();
        setRules(data.rules);
        addNotification(`Rule "${fullRule.name}" saved.`);
      } else {
        const errData = await res.json();
        throw new Error(errData.error || "Failed to save rule.");
      }
    } catch (err: any) {
      addNotification(`Error saving rule: ${err.message}`);
      // Fallback: update local state
      setRules(prev => {
        const idx = prev.findIndex(r => r.id === fullRule.id);
        if (idx !== -1) {
          const updated = [...prev];
          updated[idx] = fullRule;
          return updated;
        }
        return [...prev, fullRule];
      });
    }
  };

  const toggleRule = async (id: string) => {
    try {
      const res = await fetch("/api/rules/toggle", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id })
      });
      if (res.ok) {
        const data = await res.json();
        setRules(data.rules);
      } else {
        // Fallback: toggle locally
        setRules(prev => prev.map(r => r.id === id ? { ...r, isActive: !r.isActive } : r));
      }
    } catch (err) {
      setRules(prev => prev.map(r => r.id === id ? { ...r, isActive: !r.isActive } : r));
    }
  };

  const deleteRule = async (id: string) => {
    try {
      const res = await fetch(`/api/rules?id=${id}`, { method: "DELETE" });
      if (res.ok) {
        const data = await res.json();
        setRules(data.rules);
        addNotification("Rule deleted.");
      } else {
        setRules(prev => prev.filter(r => r.id !== id));
      }
    } catch (err) {
      setRules(prev => prev.filter(r => r.id !== id));
      addNotification("Rule deleted (local).");
    }
  };



  const addToQueue = async (ids: string[]) => {
    const itemsToQueue = ids.map(id => {
      const act = workflowActivity.find(a => a.id === id);
      return {
        id,
        fileName: act?.fileName || "Unknown File",
        action: act?.action || "Move File",
        targetPath: act?.targetPath || "",
        status: "queued" as const,
        errorMessage: undefined as string | undefined
      };
    });

    if (itemsToQueue.length === 0) return;

    setQueue(prev => [...prev, ...itemsToQueue]);
    setIsProcessingQueue(true);

    for (const item of itemsToQueue) {
      setQueue(prev => prev.map(q => q.id === item.id ? { ...q, status: "processing" } : q));

      try {
        const res = await fetch("/api/organiser/activity/approve", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: item.id })
        });
        if (res.ok) {
          setQueue(prev => prev.map(q => q.id === item.id ? { ...q, status: "completed" } : q));
        } else {
          const errData = await res.json();
          const errMsg = errData.error || "Failed to execute filesystem operation.";
          setQueue(prev => prev.map(q => q.id === item.id ? { ...q, status: "failed", errorMessage: errMsg } : q));
        }
      } catch (err: any) {
        setQueue(prev => prev.map(q => q.id === item.id ? { ...q, status: "failed", errorMessage: err.message || "Failed to contact backend" } : q));
      }
    }

    setIsProcessingQueue(false);
  };

  const clearQueue = () => {
    setQueue([]);
  };

  // Frontend manual API wrappers
  const addFolder = async (pathStr: string) => {
    try {
      const res = await fetch("/api/workspace/folders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ path: pathStr })
      });
      if (res.ok) {
        const data = await res.json();
        setFolders(data.folders);
        setFiles(data.files);
        setActivityLog(data.activityLog);
        addNotification(`Successfully registered monitor: ${pathStr}`);
      } else {
        let errMsg = "Server error occurred.";
        try {
          const errData = await res.json();
          errMsg = errData.error || errMsg;
        } catch {
          try {
            errMsg = await res.text() || errMsg;
          } catch { }
        }
        addNotification(`Error: ${errMsg}`);
        throw new Error(errMsg);
      }
    } catch (err) {
      // If it's already a validation/backend error we threw, rethrow it
      if (err instanceof Error && !err.message.includes("Failed to fetch")) {
        throw err;
      }
      // Offline fallback
      const isWindowsAbsolute = /^[a-zA-Z]:\\/.test(pathStr);
      const trimmed = isWindowsAbsolute || pathStr.startsWith("/") ? pathStr : "/" + pathStr;
      if (folders.some(f => f.path.toLowerCase() === trimmed.toLowerCase())) {
        const msg = `Folder path ${trimmed} is already monitored`;
        addNotification(msg);
        throw new Error(msg);
      }
      const newFolder: MonitoredFolder = {
        id: `fol-${Math.random().toString(36).substr(2, 9)}`,
        path: trimmed,
        itemCount: 0,
        isActive: true,
        addedAt: new Date()
      };
      setFolders(prev => [...prev, newFolder]);
      addNotification(`Added folder ${trimmed} (Simulation)`);
    }
  };

  const deleteFolder = async (id: string) => {
    try {
      const res = await fetch(`/api/workspace/folders?id=${id}`, {
        method: "DELETE"
      });
      if (res.ok) {
        const data = await res.json();
        setFolders(data.folders);
        setFiles(data.files);
        setActivityLog(data.activityLog);
        addNotification("Removed folder from monitoring list");
      } else {
        const errText = await res.text().catch(() => "Unknown error");
        addNotification(`Error removing folder: ${errText}`);
      }
    } catch (err) {
      setFolders(prev => prev.filter(f => f.id !== id));
      addNotification("Removed folder (Simulation)");
    }
  };

  const toggleFolder = async (id: string) => {
    try {
      const res = await fetch("/api/workspace/folders/toggle", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id })
      });
      if (res.ok) {
        const data = await res.json();
        setFolders(data.folders);
        addNotification("Updated folder scanner settings");
      } else {
        const errText = await res.text().catch(() => "Unknown error");
        addNotification(`Error toggling folder: ${errText}`);
      }
    } catch (err) {
      setFolders(prev => prev.map(f => f.id === id ? { ...f, isActive: !f.isActive } : f));
      addNotification("Toggled monitoring filter (Simulation)");
    }
  };

  const clearLog = async () => {
    try {
      const res = await fetch("/api/workspace/logs", {
        method: "DELETE"
      });
      if (res.ok) {
        const data = await res.json();
        setActivityLog(data.activityLog);
        addNotification("Activity log cleared");
      }
    } catch (err) {
      setActivityLog([]);
      addNotification("Activity log cleared (Simulation)");
    }
  };

  // Mock folder scanning generator (only if scanning is enabled and speed is not paused and running offline)
  const triggerMockFileDetection = () => {
    const activeFolders = folders.filter(f => f.isActive);
    if (activeFolders.length === 0) return;

    const targetFolder = activeFolders[Math.floor(Math.random() * activeFolders.length)];
    const mockDb = [
      { name: "Screenshot 2026-05-18 at 09.30.55.png", size: "1.2 MB", rule: null },
      { name: "Logo_redesign_draft_v1_copy_final.ai", size: "14.5 MB", rule: null },
      { name: "Draft_v2.png", size: "3.2 MB", rule: "Project Assets" },
      { name: "IMG_9102.heic", size: "4.8 MB", rule: "Date Auto-Sort" },
      { name: "Tax_declaration_2025_v2.pdf", size: "412 KB", rule: null },
      { name: "presentation__final_final_revision_v3.pptx", size: "8.1 MB", rule: null },
    ];

    const pick = mockDb[Math.floor(Math.random() * mockDb.length)];
    const newFile: SimulationFile = {
      id: `f-${Math.random().toString(36).substr(2, 9)}`,
      originalName: pick.name,
      currentName: pick.name,
      folder: targetFolder.path,
      size: pick.size,
      detectedAt: new Date(),
      status: "detected",
      ruleName: pick.rule || undefined
    };

    setFiles(prev => [newFile, ...prev]);
    addNotification(`New file created in ${targetFolder.path}: ${newFile.originalName}`);
  };

  const applyRename = async (fileId: string, ruleName: string, newName: string) => {
    try {
      const res = await fetch("/api/workspace/files/rename", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fileId, ruleName, newName })
      });
      if (res.ok) {
        const data = await res.json();
        setFiles(data.files);
        setActivityLog(data.activityLog);
        addNotification(`Applied rule "${ruleName}" successfully`);
      } else {
        const errData = await res.json();
        addNotification(`Rename failed: ${errData.error}`);
      }
    } catch (err) {
      // Local fallback
      setFiles(prev => prev.map(f => {
        if (f.id === fileId) {
          return {
            ...f,
            status: "renamed",
            currentName: newName,
            ruleName,
            previousName: f.currentName,
            renamedAt: new Date()
          };
        }
        return f;
      }));
      addNotification(`Applied rule "${ruleName}" (Simulation)`);
    }
  };

  const undoRename = async (fileId: string) => {
    try {
      const res = await fetch("/api/workspace/files/undo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fileId })
      });
      if (res.ok) {
        const data = await res.json();
        setFiles(data.files);
        setActivityLog(data.activityLog);
        addNotification("Rename reverted successfully");
      }
    } catch (err) {
      setFiles(prev => prev.map(f => {
        if (f.id === fileId && f.previousName) {
          return {
            ...f,
            status: "detected",
            currentName: f.previousName,
            ruleName: undefined,
            renamedAt: undefined,
            previousName: undefined
          };
        }
        return f;
      }));
      addNotification("Undo completed (Simulation)");
    }
  };

  // AI Suggestions Integration
  const askGroqForSuggestions = async (customFiles?: string[]) => {
    if (!settings.enableAiSuggestions) {
      addNotification("AI rename suggestions are disabled in settings.");
      return;
    }

    setAiMode("offline");

    setLoadingAI(true);
    try {
      let candidateFiles = files.filter(f => f.status === "detected" && !f.ruleName);

      if (settings.analyzeImagesOnly) {
        candidateFiles = candidateFiles.filter(f => {
          const ext = f.originalName.split(".").pop()?.toLowerCase();
          return ["png", "jpg", "jpeg", "webp", "gif", "heic"].includes(ext || "");
        });
      }

      if (settings.skipCleanFilenames) {
        const isCleanFilename = (name: string): boolean => {
          const extIdx = name.lastIndexOf(".");
          const base = extIdx !== -1 ? name.substring(0, extIdx) : name;
          const ext = extIdx !== -1 ? name.substring(extIdx) : "";
          if (ext !== ext.toLowerCase()) return false;
          if (base.includes(" ") || base.includes("-")) return false;
          const lowerBase = base.toLowerCase();
          if (lowerBase.startsWith("screenshot")) return false;
          if (/(?:_v(?:ersion)?\d+|\dfinal|final|copy|new|_draft)+/i.test(lowerBase)) return false;
          return true;
        };
        candidateFiles = candidateFiles.filter(f => !isCleanFilename(f.originalName));
      }

      const filesToProcess = customFiles && customFiles.length > 0
        ? customFiles
        : candidateFiles
          .map(f => f.originalName)
          .slice(0, 5);

      if (filesToProcess.length === 0) {
        addNotification("No raw unmatched files needing AI suggestions at this time.");
        setLoadingAI(false);
        return;
      }

      const res = await fetch("/api/groq/suggest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ filenames: filesToProcess })
      });

      const data = await res.json();

      if (data.error) {
        addNotification(data.error);
      }

      const suggestionsList = data.suggestions || data.fallbackSuggestions;
      if (suggestionsList && Array.isArray(suggestionsList)) {
        const mapped: SmartSuggestion[] = suggestionsList.map((s: any) => ({
          id: `s-${Math.random().toString(36).substr(2, 9)}`,
          originalName: s.originalName,
          suggestedName: s.suggestedName,
          reason: s.category || "PATTERN RECOGNIZED",
          context: s.reason,
          folder: files.find(f => f.originalName === s.originalName)?.folder || "/Downloads"
        }));

        setSuggestions(prev => {
          const filteredPrev = prev.filter(p => !mapped.some(m => m.originalName === p.originalName));
          return [...mapped, ...filteredPrev];
        });

        if (data.mode === "offline") {
          addNotification("Using offline fallback rules.");
        } else if (data.mode === "local") {
          addNotification("Suggestions generated via local Ollama.");
        } else if (data.mode === "cloud") {
          addNotification("Suggestions generated via Cloud AI.");
          if (suggestionsList.length > 0) {
            incrementAIUsage();
            refreshAIUsage();
            console.log("[Cloud AI] Rename success");
            console.log("[Cloud AI] Usage incremented");
            console.log(`[Cloud AI] Current usage: ${getAIUsage().dailyCount}/20`);
          }
        }
      }
    } catch (error) {
      console.error("AI matching failed:", error);
      addNotification("Could not communicate with AI engine. Offline parsing running.");
    } finally {
      setLoadingAI(false);
    }
  };

  const applySuggestion = (id: string) => {
    const sug = suggestions.find(s => s.id === id);
    if (!sug) return;

    const targetFile = files.find(f => f.originalName === sug.originalName && f.status === "detected");
    if (targetFile) {
      applyRename(targetFile.id, "AI Smart Suggest", sug.suggestedName);
    } else {
      const newFile: SimulationFile = {
        id: `f-${Math.random().toString(36).substr(2, 9)}`,
        originalName: sug.originalName,
        currentName: sug.suggestedName,
        folder: sug.folder,
        size: "1.4 MB",
        detectedAt: new Date(),
        status: "renamed",
        ruleName: "AI Smart Suggest",
        previousName: sug.originalName,
        renamedAt: new Date()
      };
      setFiles(prev => [newFile, ...prev]);
      addNotification(`Applied clean tag to ${sug.originalName}`);
    }

    setSuggestions(prev => prev.filter(s => s.id !== id));
  };

  const dismissSuggestion = (id: string) => {
    setSuggestions(prev => prev.filter(s => s.id !== id));
    addNotification("Suggestion dismissed.");
  };

  const filesValue = React.useMemo(() => ({
    files: enrichedFiles,
    setFiles,
    selectedFileId,
    setSelectedFileId,
    isScanning,
    setIsScanning,
    scanSpeed,
    setScanSpeed,
    triggerMockFileDetection,
    applyRename,
    undoRename
  }), [
    enrichedFiles,
    setFiles,
    selectedFileId,
    setSelectedFileId,
    isScanning,
    setIsScanning,
    scanSpeed,
    setScanSpeed,
    triggerMockFileDetection,
    applyRename,
    undoRename
  ]);

  const logsValue = React.useMemo(() => ({
    activityLog,
    setActivityLog,
    clearLog
  }), [
    activityLog,
    setActivityLog,
    clearLog
  ]);

  const suggestionsValue = React.useMemo(() => ({
    suggestions,
    setSuggestions,
    loadingAI,
    askGroqForSuggestions,
    aiMode,
    imageSuggestions,
    imageSuggestionsLoading,
    imageSuggestionsError,
    imageSuggestionsDescription,
    fetchImageSuggestions,
    applySuggestion,
    dismissSuggestion,
    setImageSuggestions
  }), [
    suggestions,
    setSuggestions,
    loadingAI,
    askGroqForSuggestions,
    aiMode,
    imageSuggestions,
    imageSuggestionsLoading,
    imageSuggestionsError,
    imageSuggestionsDescription,
    fetchImageSuggestions,
    applySuggestion,
    dismissSuggestion,
    setImageSuggestions
  ]);

  const workspaceValue = React.useMemo(() => ({
    activeTab,
    setActiveTab,
    files: enrichedFiles,
    setFiles,
    suggestions,
    setSuggestions,
    rules,
    setRules,
    folders,
    setFolders,
    activityLog,
    setActivityLog,
    stats,
    setStats,
    searchQuery,
    setSearchQuery,
    commandBarOpen,
    setCommandBarOpen,
    scanSpeed,
    setScanSpeed,
    isScanning,
    setIsScanning,
    addNotification,
    notification,
    triggerMockFileDetection,
    applyRename,
    applySuggestion,
    dismissSuggestion,
    undoRename,
    loadingAI,
    askGroqForSuggestions,
    aiMode,
    selectedFileId,
    setSelectedFileId,
    addFolder,
    deleteFolder,
    toggleFolder,
    clearLog,
    addRule,
    toggleRule,
    deleteRule,
    workflowRules,
    workflowActivity,
    addWorkflowRule,
    toggleWorkflowRule,
    deleteWorkflowRule,
    approveWorkflowActivity,
    rejectWorkflowActivity,
    undoWorkflowActivity,
    undoWorkflowActivityBatch,
    clearWorkflowActivityHistory,
    queue,
    isProcessingQueue,
    addToQueue,
    clearQueue,
    imageSuggestions,
    imageSuggestionsLoading,
    imageSuggestionsError,
    imageSuggestionsDescription,
    fetchImageSuggestions,
    localAiStatus,
    installStatus,
    startOllamaInstall,
    retryOllamaConnection,
    showOnboarding,
    setShowOnboarding,
    langConfirmed,
    setLangConfirmed,
    showOllamaConsent,
    setShowOllamaConsent,
    showOllamaDeclineAlert,
    setShowOllamaDeclineAlert,
    tutorialActive,
    setTutorialActive,
    tutorialStep,
    setTutorialStep,
    startTutorial,
    duplicateGroups,
    fetchDuplicates,
    performDuplicateAction,
    isPro,
    setIsPro,
    pricingTier,
    setPricingTier,
    aiUsage,
    refreshAIUsage,
    upgradeModalOpen,
    setUpgradeModalOpen,
    upgradeModalTarget,
    setUpgradeModalTarget,
    settings,
    updateSetting,
    setImageSuggestions,
    isInitializing,
    initError,
    retryInitialization: initializeWorkspace,
    apiToken
  }), [
    activeTab, enrichedFiles, setFiles, suggestions, setSuggestions, rules, setRules,
    folders, setFolders, activityLog, setActivityLog, stats, setStats, searchQuery, setSearchQuery,
    commandBarOpen, setCommandBarOpen, scanSpeed, setScanSpeed, isScanning, setIsScanning,
    addNotification, notification, triggerMockFileDetection, applyRename, applySuggestion,
    dismissSuggestion, undoRename, loadingAI, askGroqForSuggestions, aiMode, selectedFileId,
    setSelectedFileId, addFolder, deleteFolder, toggleFolder, clearLog, addRule, toggleRule,
    deleteRule, workflowRules, workflowActivity, addWorkflowRule, toggleWorkflowRule,
    deleteWorkflowRule, approveWorkflowActivity, rejectWorkflowActivity, undoWorkflowActivity,
    undoWorkflowActivityBatch, clearWorkflowActivityHistory, queue, isProcessingQueue,
    addToQueue, clearQueue, imageSuggestions, imageSuggestionsLoading, imageSuggestionsError,
    imageSuggestionsDescription, fetchImageSuggestions, localAiStatus, installStatus,
    startOllamaInstall, retryOllamaConnection, showOnboarding, setShowOnboarding,
    langConfirmed, setLangConfirmed, showOllamaConsent, setShowOllamaConsent,
    showOllamaDeclineAlert, setShowOllamaDeclineAlert, tutorialActive, setTutorialActive,
    tutorialStep, setTutorialStep, startTutorial, duplicateGroups, fetchDuplicates,
    performDuplicateAction, isPro, setIsPro, pricingTier, setPricingTier, aiUsage,
    refreshAIUsage, upgradeModalOpen, setUpgradeModalOpen, upgradeModalTarget,
    setUpgradeModalTarget, settings, updateSetting, setImageSuggestions, isInitializing,
    initError, initializeWorkspace, apiToken
  ]);

  return (
    <ThemeContext.Provider value={{
      isDarkMode,
      setIsDarkMode,
      settings,
      updateSetting
    }}>
      <WorkspaceContext.Provider value={workspaceValue}>
        <FilesContext.Provider value={filesValue}>
          <ActivityLogContext.Provider value={logsValue}>
            <SuggestionsContext.Provider value={suggestionsValue}>
              <div className={isDarkMode ? "dark bg-background text-on-background" : "bg-background text-on-background"}>
                {children}
              </div>
            </SuggestionsContext.Provider>
          </ActivityLogContext.Provider>
        </FilesContext.Provider>
      </WorkspaceContext.Provider>
    </ThemeContext.Provider>
  );
}

export function useWorkspace() {
  const context = useContext(WorkspaceContext);
  if (!context) throw new Error("useWorkspace must be used within WorkspaceProvider");
  return context;
}

export function useWorkspaceFiles() {
  const context = useContext(FilesContext);
  if (!context) throw new Error("useWorkspaceFiles must be used within WorkspaceProvider");
  return context;
}

export function useWorkspaceLogs() {
  const context = useContext(ActivityLogContext);
  if (!context) throw new Error("useWorkspaceLogs must be used within WorkspaceProvider");
  return context;
}

export function useWorkspaceSuggestions() {
  const context = useContext(SuggestionsContext);
  if (!context) throw new Error("useWorkspaceSuggestions must be used within WorkspaceProvider");
  return context;
}

export function useWorkspaceTheme() {
  const context = useContext(ThemeContext);
  if (!context) throw new Error("useWorkspaceTheme must be used within WorkspaceProvider");
  return context;
}
