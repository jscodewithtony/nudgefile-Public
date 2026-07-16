/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from "react";
import { useWorkspace, useWorkspaceTheme } from "./WorkspaceContext";
import { useTranslation } from "react-i18next";
import { AppSettings } from "../types";
import { getQuotaStatus, getQuotaLabel } from "../utils/aiUsage";
import {
  Settings,
  Cpu,
  Sparkles,
  Eye,
  History,
  Bell,
  Shield,
  Sliders,
  Sun,
  Moon,
  Monitor,
  FolderPlus,
  FolderOpen,
  Trash2,
  Power,
  AlertCircle,
  Loader2,
  Check,
  RefreshCw,
  Info,
  ChevronRight,
  User,
  Award,
  Crown,
  Zap,
  Gauge,
  Heart
} from "lucide-react";

export default function SettingsView() {
  const { t, i18n } = useTranslation();
  const isWindowsStore = !!(window as any).electronAPI?.isWindowsStore;
  const {
    folders,
    addFolder,
    deleteFolder,
    toggleFolder,
    setFiles,
    setSuggestions,
    setRules,
    setActivityLog,
    clearWorkflowActivityHistory,
    addNotification,
    isPro,
    setIsPro,
    setImageSuggestions,
    pricingTier,
    setPricingTier,
    aiUsage,
    upgradeModalOpen,
    setUpgradeModalOpen,
    setUpgradeModalTarget,
    setLangConfirmed,
    setShowOnboarding,
    apiToken
  } = useWorkspace();

  const {
    settings,
    updateSetting,
    isDarkMode
  } = useWorkspaceTheme();

  const quotaStatus = getQuotaStatus(pricingTier, aiUsage);
  const quotaLabel = getQuotaLabel(pricingTier, aiUsage);

  const [activeSection, setActiveSection] = useState("account");
  const [installedModels, setInstalledModels] = useState<string[]>(["llama3.2-vision", "moondream", "llama3.2"]);

  useEffect(() => {
    fetch(`/api/ollama/models?token=${apiToken}`)
      .then(res => res.json())
      .then(data => {
        if (data.success && Array.isArray(data.models) && data.models.length > 0) {
          setInstalledModels(data.models);
        }
      })
      .catch(() => {});
  }, [apiToken]);
  const [newPath, setNewPath] = useState("");
  const [validationError, setValidationError] = useState<string | null>(null);

  const [appVersion, setAppVersion] = useState("1.0.3");
  const [updateStatus, setUpdateStatus] = useState<{
    status: "idle" | "checking" | "available" | "not-available" | "downloading" | "downloaded" | "error";
    version?: string;
    percent?: number;
    error?: string;
  }>({ status: "idle" });
  const [checkingForUpdates, setCheckingForUpdates] = useState(false);

  const isProgrammaticScroll = useRef(false);
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Button loading states
  const [loadingActions, setLoadingActions] = useState<Record<string, boolean>>({});
  const [successActions, setSuccessActions] = useState<Record<string, boolean>>({});

  // Sync scroll detection to highlight active sidebar item
  useEffect(() => {
    const sections = ["general", "automation", "ai", "monitoring", "history", "notifications", "privacy", "tutorials", "advanced", "updates", "contact"];
    const observerOptions = {
      root: null,
      rootMargin: "0px 0px -60% 0px",
      threshold: 0,
    };

    const observer = new IntersectionObserver((entries) => {
      if (isProgrammaticScroll.current) return;
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          setActiveSection(entry.target.id);
        }
      });
    }, observerOptions);

    sections.forEach((id) => {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    });

    return () => {
      sections.forEach((id) => {
        const el = document.getElementById(id);
        if (el) observer.unobserve(el);
      });
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
  }, []);

  useEffect(() => {
    // Get version
    if ((window as any).electronAPI?.getVersion) {
      (window as any).electronAPI.getVersion().then((v: string) => {
        setAppVersion(v);
      });
    }

    // Subscribe to update status
    if ((window as any).electronAPI?.onUpdateStatus) {
      const unsubscribe = (window as any).electronAPI.onUpdateStatus((data: any) => {
        setUpdateStatus(data);
        if (data.status === "checking") {
          setCheckingForUpdates(true);
        } else if (data.status !== "downloading") {
          setCheckingForUpdates(false);
        }
      });
      return unsubscribe;
    }
  }, []);

  const handleCheckForUpdates = async () => {
    setCheckingForUpdates(true);
    setUpdateStatus({ status: "checking" });
    if ((window as any).electronAPI?.checkForUpdates) {
      const res = await (window as any).electronAPI.checkForUpdates();
      if (!res.success) {
        setUpdateStatus({ status: "error", error: res.error });
        setCheckingForUpdates(false);
      }
    } else {
      setTimeout(() => {
        setUpdateStatus({ status: "not-available" });
        setCheckingForUpdates(false);
      }, 1000);
    }
  };

  const handleRestartNow = () => {
    if ((window as any).electronAPI?.restartAndInstall) {
      (window as any).electronAPI.restartAndInstall();
    }
  };

  const handleRestartLater = () => {
    setUpdateStatus({ status: "idle" });
  };

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      isProgrammaticScroll.current = true;
      setActiveSection(id);
      el.scrollIntoView({ behavior: "smooth", block: "start" });

      if (timeoutRef.current) clearTimeout(timeoutRef.current);
      timeoutRef.current = setTimeout(() => {
        isProgrammaticScroll.current = false;
      }, 800);
    }
  };

  // Folder Monitored add submit handler
  const handleAddFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPath.trim()) return;
    setValidationError(null);

    try {
      await addFolder(newPath.trim());
      setNewPath("");
    } catch (err: any) {
      setValidationError(err.message || "Failed to register folder monitor.");
    }
  };

  const selectFolderDialog = async () => {
    if ((window as any).electronAPI?.selectFolder) {
      try {
        const selected = await (window as any).electronAPI.selectFolder();
        if (selected) {
          setNewPath(selected);
        }
      } catch (err: any) {
        setValidationError(err.message || "Failed to open folder selection dialog.");
      }
    }
  };

  // Generic helper to trigger backend actions
  const triggerBackendAction = async (actionId: string, endpoint: string, successMsg: string, callback?: () => Promise<void>) => {
    setLoadingActions(prev => ({ ...prev, [actionId]: true }));
    try {
      const res = await fetch(endpoint, { method: "POST" });
      if (!res.ok) {
        throw new Error(await res.text() || `Failed with status code: ${res.status}`);
      }
      if (callback) {
        await callback();
      }
      setSuccessActions(prev => ({ ...prev, [actionId]: true }));
      addNotification(successMsg);
      setTimeout(() => {
        setSuccessActions(prev => ({ ...prev, [actionId]: false }));
      }, 3000);
    } catch (err: any) {
      addNotification(`Error: ${err.message || err}`);
    } finally {
      setLoadingActions(prev => ({ ...prev, [actionId]: false }));
    }
  };

  // Reset database back to baseline defaults
  const handleResetWorkspace = async () => {
    if (!window.confirm("Are you sure you want to reset all simulated files, folders, and rules back to baseline workspace defaults?")) {
      return;
    }

    setLoadingActions(prev => ({ ...prev, "reset-cache": true }));
    try {
      // Clear backend temporary logs cache
      await fetch("/api/workspace/cache/clear", { method: "POST" });

      localStorage.removeItem("nudgefile_language_selected");
      localStorage.removeItem("nudgefile_language");
      localStorage.removeItem("onboarding_completed");
      setLangConfirmed(false);
      setShowOnboarding(true);

      // Reset client databases to baseline
      setFiles([
        {
          id: "f-1",
          originalName: "Draft_v1.png",
          currentName: "Draft_v1.png",
          folder: "/Downloads",
          size: "2.4 MB",
          detectedAt: new Date(),
          status: "detected",
          ruleName: "Project Assets"
        },
        {
          id: "f-2",
          originalName: "IMG_8821.heic",
          currentName: "20231024_Oct_Photos_8821.heic",
          folder: "/Photos/2023/Oct",
          size: "4.1 MB",
          detectedAt: new Date(Date.now() - 15 * 24 * 60 * 60 * 1000),
          status: "renamed",
          ruleName: "Date Auto-Sort",
          renamedAt: new Date(),
          previousName: "IMG_8821.heic"
        },
        {
          id: "f-3",
          originalName: "backup_final_v2_v2.zip",
          currentName: "backup_final_v2_v2.zip",
          folder: "/Desktop",
          size: "82.4 MB",
          detectedAt: new Date(),
          status: "ignored"
        }
      ]);

      setSuggestions([
        {
          id: "s-1",
          originalName: "Screenshot 2023-10-24 at 10.22.png",
          suggestedName: "20231024_Project_X_UI.png",
          reason: "PATTERN RECOGNIZED",
          context: "Screenshot 2023-10-24 at 10.22.png",
          folder: "/Downloads"
        },
        {
          id: "s-2",
          originalName: "Logo_v2_final_final_02.ai",
          suggestedName: "Logo_v2.02.ai",
          reason: "DUPLICATE CLEANUP",
          context: "Logo_v2_final_final_02.ai",
          folder: "/Downloads"
        }
      ]);

      setRules([
        { id: "r-1", name: "Project Assets", targetFolder: "/Downloads", matchPattern: "Draft_v.*\\.(png|jpg)", replacePattern: "{date}_Project_X_UI.$1", matchType: "regex", isActive: true, author: "system" },
        { id: "r-2", name: "Date Auto-Sort", targetFolder: "/Photos/2023/Oct", matchPattern: "IMG_.*\\.(heic|jpg|jpeg)", replacePattern: "{date}_Oct_Photos.$1", matchType: "smart", isActive: true, author: "system" }
      ]);

      setActivityLog([
        {
          id: "log-1",
          timestamp: new Date(),
          fileName: "Draft_v1.png",
          folder: "/Downloads",
          action: "detected",
          details: "Ready for rule: \"Project Assets\"",
          color: "primary",
          rawFile: { id: "f-1", originalName: "Draft_v1.png", currentName: "Draft_v1.png", folder: "/Downloads", size: "2.4 MB", detectedAt: new Date(), status: "detected" }
        }
      ]);

      setSuccessActions(prev => ({ ...prev, "reset-cache": true }));
      addNotification("Workspace databases returned back to default values.");
      setTimeout(() => {
        setSuccessActions(prev => ({ ...prev, "reset-cache": false }));
      }, 3000);
    } catch (err: any) {
      addNotification(`Reset failed: ${err.message || err}`);
    } finally {
      setLoadingActions(prev => ({ ...prev, "reset-cache": false }));
    }
  };

  // Toggle switch helper component
  const Toggle = ({
    label,
    description,
    valueKey
  }: {
    label: string;
    description?: string;
    valueKey: keyof AppSettings
  }) => {
    const checked = !!settings[valueKey];
    return (
      <div className="flex items-center justify-between py-3 border-b border-outline-variant/10 last:border-0">
        <div className="space-y-0.5 pr-4 flex-1">
          <div className="text-sm font-semibold text-on-surface">{label}</div>
          {description && (
            <div className="text-xs text-on-surface-variant/60 font-mono leading-relaxed">
              {description}
            </div>
          )}
        </div>
        <button
          onClick={() => updateSetting(valueKey, !checked)}
          className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-1 focus:ring-primary ${checked ? "bg-primary" : "bg-surface-container-highest"
            }`}
        >
          <span
            className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-surface shadow-sm ring-0 transition duration-200 ease-in-out ${checked ? "translate-x-5" : "translate-x-0"
              }`}
          />
        </button>
      </div>
    );
  };

  const menuItems = [
    { id: "account", label: t("sidebar.supportNudgefile", "Support Nudgefile"), icon: Heart },
    { id: "general", label: t("settings.generalPref", "General Preferences"), icon: Settings },
    { id: "automation", label: t("settings.workflowAuto", "Workflow Automation"), icon: Cpu },
    { id: "ai", label: t("settings.aiSmart", "AI Smart Naming"), icon: Sparkles },
    { id: "monitoring", label: t("settings.folderMonitoring", "Folder Monitoring"), icon: Eye },
    { id: "history", label: t("settings.routingHistory", "Routing History"), icon: History },
    { id: "notifications", label: t("settings.notifications", "Notifications"), icon: Bell },
    { id: "privacy", label: t("settings.privacyCloud", "Privacy & Cloud"), icon: Shield },
    { id: "advanced", label: t("settings.advancedRegistry", "Advanced Registry"), icon: Sliders },
    { id: "updates", label: t("settings.updates", "Updates"), icon: RefreshCw },
    { id: "contact", label: "Contact & Support", icon: Info },
  ];

  return (
    <div className="space-y-6">
      {/* Title Header */}
      <div>
        <h2 className="font-display font-semibold text-xl text-on-surface">{t("settings.title", "Application Settings")}</h2>
        <p className="text-xs text-on-surface-variant/60 font-mono mt-1">{t("settings.subtitle", "Configure global application variables, theme aesthetics, and system pipelines.")}</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">

        {/* Navigation Sidebar Pane */}
        <div className="lg:col-span-1 lg:sticky lg:top-6 lg:self-start space-y-1 flex lg:flex-col overflow-x-auto lg:overflow-x-visible pb-3 lg:pb-0 border-b lg:border-b-0 border-outline-variant/15 lg:pr-4 mb-6 lg:mb-0 scrollbar-none gap-2 lg:gap-0">
          {menuItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                onClick={() => scrollToSection(item.id)}
                className={`w-full flex items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-xl text-xs font-mono font-bold transition-all text-left whitespace-nowrap cursor-pointer ${isActive
                    ? "bg-primary/10 text-primary border border-primary/20"
                    : "text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high/40 border border-transparent"
                  }`}
              >
                <div className="flex items-center gap-2">
                  <Icon className={`w-4 h-4 ${isActive ? "text-primary" : "text-on-surface-variant/65"}`} />
                  <span>{item.label}</span>
                </div>
                <ChevronRight className={`w-3.5 h-3.5 hidden lg:block transition-transform duration-200 ${isActive ? "translate-x-0.5 text-primary" : "opacity-0"}`} />
              </button>
            );
          })}
        </div>

        {/* Scrollable Configuration Cards Pane */}
        <div className="lg:col-span-3 space-y-8 pb-12">

          {/* ACCOUNT / PLAN SECTION -> SUPPORT DEVELOPMENT */}
          <div id="account" className="p-6 rounded-2xl bg-surface-container-low border border-outline-variant/20 space-y-5 scroll-mt-6">
            <div className="flex items-center gap-2.5 pb-2 border-b border-outline-variant/10">
              <Heart className="w-5 h-5 text-primary animate-pulse" />
              <div>
                <h3 className="text-sm font-bold text-on-surface font-mono uppercase tracking-wider">{t("sidebar.supportNudgefile", "Support Nudgefile")}</h3>
                <p className="text-[11px] text-on-surface-variant/60 font-mono">{t("settings.supportDevSub", "Help keep Nudgefile completely offline, privacy-first, and community-supported.")}</p>
              </div>
            </div>

            {/* Support Message */}
            <div className="p-4 rounded-xl bg-surface-container border border-outline-variant/15 space-y-3 font-sans">
              <p className="text-xs text-on-surface leading-relaxed">
                {t("settings.supportText", "NudgeFile is built to stay private, local, and accessible to everyone. Your support helps fund future updates, improvements, bug fixes, and long-term development.")}
              </p>
            </div>

            {/* Donation Platforms Buttons */}
            <button
              onClick={() => setUpgradeModalOpen(true)}
              className="w-full flex items-center justify-center gap-2 px-6 py-3 text-xs font-mono font-bold rounded-xl bg-primary text-on-primary hover:opacity-90 transition-all cursor-pointer text-center"
            >
              <Heart className="w-4 h-4 fill-current" />
              <span>{t("sidebar.supportNudgefile", "Support Nudgefile")}</span>
            </button>
          </div>

          {/* GENERAL SECTION */}
          <div id="general" className="p-6 rounded-2xl bg-surface-container-low border border-outline-variant/20 space-y-4 scroll-mt-6">
            <div className="flex items-center gap-2.5 pb-2 border-b border-outline-variant/10">
              <Settings className="w-5 h-5 text-primary" />
              <div>
                <h3 className="text-sm font-bold text-on-surface font-mono uppercase tracking-wider">{t("settings.generalPref", "General Preferences")}</h3>
                <p className="text-[11px] text-on-surface-variant/60 font-mono">{t("settings.generalPrefSub", "Control startup behavior, workspace layout spacing, and aesthetics.")}</p>
              </div>
            </div>

            <Toggle
              label={t("settings.launchStartup", "Launch on startup")}
              description={t("settings.launchStartupDesc", "Automatically trigger background watchers and load Nudgefile when starting Windows.")}
              valueKey="launchOnStartup"
            />
            <Toggle
              label={t("settings.minTray", "Minimize to system tray")}
              description={t("settings.minTrayDesc", "Keep directory background processes alive in system tray when application viewport closes.")}
              valueKey="minimizeToTray"
            />

            {/* Language Selection Dropdown */}
            <div className="flex items-center justify-between py-3 border-t border-b border-outline-variant/10">
              <div className="space-y-0.5 pr-4 flex-1">
                <div className="text-sm font-semibold text-on-surface">
                  {t("settings.languageSupport", "Language Support")}
                </div>
                <div className="text-xs text-on-surface-variant/60 font-mono">
                  {t("settings.languageSupportDesc", "Select the application display language.")}
                </div>
              </div>
              <select
                value={i18n.language || "en"}
                onChange={(e) => {
                  const newLang = e.target.value;
                  i18n.changeLanguage(newLang);
                  localStorage.setItem("nudgefile_language", newLang);
                  localStorage.setItem("nudgefile_language_selected", "true");
                }}
                className="px-3.5 py-1.5 text-xs font-mono rounded-lg border border-outline-variant bg-surface-container text-on-surface focus:outline-none focus:ring-1 focus:ring-primary cursor-pointer transition-all"
              >
                <option value="en">English (United States)</option>
                <option value="fr">Français (French)</option>
                <option value="de">Deutsch (German)</option>
                <option value="es">Español (Spanish)</option>
                <option value="hi">हिन्दी (Hindi)</option>
                <option value="ja">日本語 (Japanese)</option>
                <option value="zh">中文 (Chinese)</option>
              </select>
            </div>

            {/* Theme Aesthetics Trigger */}
            <div className="py-2.5">
              <div className="space-y-0.5 mb-2.5">
                <div className="text-sm font-semibold text-on-surface">Application Color Palette Theme</div>
                <div className="text-xs text-on-surface-variant/60 font-mono">Choose custom styling configurations suited for focus environments.</div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: "light", label: "Luminous", desc: "Light Mode", icon: Sun },
                  { id: "dark", label: "Obscure", desc: "Dark Mode", icon: Moon },
                  { id: "system", label: "Sync System", desc: "Auto Light/Dark", icon: Monitor }
                ].map((t) => {
                  const Icon = t.icon;
                  const isSelected = settings.theme === t.id;
                  return (
                    <button
                      key={t.id}
                      onClick={() => updateSetting("theme", t.id as any)}
                      className={`p-3 rounded-xl border text-center font-mono text-[11px] transition-all flex flex-col items-center justify-center gap-1.5 cursor-pointer ${isSelected
                          ? "border-primary bg-primary/5 text-primary"
                          : "border-outline-variant/15 bg-surface-container text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high/40"
                        }`}
                    >
                      <Icon className={`w-4 h-4 ${isSelected ? "text-primary" : "text-on-surface-variant/70"}`} />
                      <div className="font-bold">{t.label}</div>
                      <div className="text-[9px] opacity-50">{t.desc}</div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* WORKFLOW AUTOMATION SECTION */}
          <div id="automation" className="p-6 rounded-2xl bg-surface-container-low border border-outline-variant/20 space-y-4 scroll-mt-6">
            <div className="flex items-center gap-2.5 pb-2 border-b border-outline-variant/10">
              <Cpu className="w-5 h-5 text-primary" />
              <div>
                <h3 className="text-sm font-bold text-on-surface font-mono uppercase tracking-wider">Workflow Automation</h3>
                <p className="text-[11px] text-on-surface-variant/60 font-mono">Customize rules checking and filesystem pipeline flow mechanics.</p>
              </div>
            </div>

            <Toggle
              label="Require approval before actions"
              description="Prompt with Pending Approvals list before committing file moves, copies, or renames."
              valueKey="requireApproval"
            />
            <Toggle
              label="Auto-approve trusted rules"
              description="Bypass verification checks for rules marked as trusted author items."
              valueKey="autoApproveTrusted"
            />
            <Toggle
              label="Sequential processing pipeline"
              description="Process files in order of creation signature instead of trigger parallel batch events."
              valueKey="sequentialProcessing"
            />
          </div>

          {/* AI NAMING SECTION */}
          <div id="ai" className="p-6 rounded-2xl bg-surface-container-low border border-outline-variant/20 space-y-4 scroll-mt-6">
            <div className="flex items-center gap-2.5 pb-2 border-b border-outline-variant/10">
              <Sparkles className="w-5 h-5 text-primary" />
              <div>
                <h3 className="text-sm font-bold text-on-surface font-mono uppercase tracking-wider">AI Smart Naming</h3>
                <p className="text-[11px] text-on-surface-variant/60 font-mono">Control Local and Cloud AI settings and automatic categorization defaults.</p>
              </div>
            </div>

            {/* AI Provider Dropdown selector */}
            <div className="flex items-center justify-between py-3 border-b border-outline-variant/10">
              <div className="space-y-0.5 pr-4 flex-1">
                <div className="text-sm font-semibold text-on-surface">AI Provider</div>
                <div className="text-xs text-on-surface-variant/60 font-mono">Select the AI backend provider used to generate suggestions.</div>
              </div>
              <div className="px-3 py-1.5 text-xs font-mono rounded-lg border border-primary/20 bg-primary/5 text-primary font-bold">
                Local Ollama (Offline & Private)
              </div>
              {/* Keep select code commented for future reactivation */}
              {/*
              <select
                value={settings.aiEngine || "local"}
                onChange={(e) => updateSetting("aiEngine", e.target.value as any)}
                className="px-3.5 py-1.5 text-xs font-mono rounded-lg border border-outline-variant bg-surface-container text-on-surface focus:outline-none focus:ring-1 focus:ring-primary cursor-pointer transition-all"
              >
                <option value="local">Local Ollama</option>
                <option value="cloud">Cloud AI</option>
              </select>
              */}
            </div>

            {/* Local Endpoint Field (visible when Local Ollama is selected) */}
            {settings.aiEngine === "local" && (
              <div className="flex items-center justify-between py-3 border-b border-outline-variant/10">
                <div className="space-y-0.5 pr-4 flex-1">
                  <div className="text-sm font-semibold text-on-surface">Local Endpoint</div>
                  <div className="text-xs text-on-surface-variant/60 font-mono">Direct connection target URL for your local Ollama instance.</div>
                </div>
                <input
                  type="text"
                  value="http://localhost:11434"
                  disabled
                  className="px-3 py-1 text-xs font-mono rounded-lg border border-outline-variant bg-surface-container/45 text-on-surface/60 w-56 text-right focus:outline-none"
                />
              </div>
            )}

            {/* Cloud AI Auth Controls (visible when Cloud is selected) - Hidden */}
            {/*
            {settings.aiEngine === "cloud" && (
              <div className="p-4 rounded-xl bg-primary/5 border border-primary/15 space-y-2 my-2">
                <div className="flex items-center gap-2 text-primary">
                  <Shield className="w-4.5 h-4.5" />
                  <span className="text-xs font-mono font-bold">Secure Environment Configuration</span>
                </div>
                <p className="text-[11px] font-mono text-on-surface-variant/75 leading-relaxed">
                  Cloud AI uses the secure environment variable <code className="bg-surface-container px-1 py-0.5 rounded text-primary">CLOUD_API_KEY</code>.
                  Please ensure this key is configured in your system environment or <code className="bg-surface-container px-1 py-0.5 rounded text-primary">.env</code> file before launching.
                </p>
              </div>
            )}
            */}

            {/* AI Model Dropdown selector */}
            {settings.aiEngine === "local" && (
              <div className="flex items-center justify-between py-3 border-b border-outline-variant/10">
                <div className="space-y-0.5 pr-4 flex-1">
                  <div className="text-sm font-semibold text-on-surface">Local AI Model</div>
                  <div className="text-xs text-on-surface-variant/60 font-mono">Select the local Ollama model used for suggestions.</div>
                </div>
                <select
                  value={settings.aiModel || "llama3.2-vision"}
                  onChange={(e) => updateSetting("aiModel", e.target.value as any)}
                  className="px-3.5 py-1.5 text-xs font-mono rounded-lg border border-outline-variant bg-surface-container text-on-surface focus:outline-none focus:ring-1 focus:ring-primary cursor-pointer transition-all"
                >
                  {Array.from(new Set([settings.aiModel, ...installedModels])).filter(Boolean).map((model) => (
                    <option key={model} value={model}>{model}</option>
                  ))}
                </select>
              </div>
            )}

            <Toggle
              label="Enable AI rename suggestions"
              description="Query local/cloud AI to generate smart recommendations for unmatched files."
              valueKey="enableAiSuggestions"
            />
            <Toggle
              label="Suggest 3 filename options"
              description="Return up to three unique name choices in preview panels instead of a single suggestion."
              valueKey="suggestThreeNames"
            />
            <Toggle
              label="Analyze image file types only"
              description="Restrict high-fidelity multimodal image scan queries to image format extensions."
              valueKey="analyzeImagesOnly"
            />
            <Toggle
              label="Skip already clean filenames"
              description="Avoid querying AI models if file names already fit standard patterns."
              valueKey="skipCleanFilenames"
            />
          </div>

          {/* FOLDER MONITORING SECTION */}
          <div id="monitoring" className="p-6 rounded-2xl bg-surface-container-low border border-outline-variant/20 space-y-4 scroll-mt-6">
            <div className="flex items-center gap-2.5 pb-2 border-b border-outline-variant/10">
              <Eye className="w-5 h-5 text-primary" />
              <div>
                <h3 className="text-sm font-bold text-on-surface font-mono uppercase tracking-wider">Folder Monitoring</h3>
                <p className="text-[11px] text-on-surface-variant/60 font-mono">Add and configure physical directory targets scanned by watcher engines.</p>
              </div>
            </div>

            {/* Folder Adder form */}
            <div className="space-y-3">
              <span className="text-[11px] font-mono font-bold text-on-surface-variant/80 uppercase">Monitored Paths Registry</span>

              <form onSubmit={handleAddFolder} className="flex gap-2">
                <div className="flex-1 flex gap-1 bg-surface-container border border-outline-variant/30 rounded-xl px-3.5 py-1 items-center">
                  <input
                    type="text"
                    required
                    placeholder="Enter absolute directory path (e.g. C:\Users\Admin\Downloads)"
                    value={newPath}
                    onChange={(e) => setNewPath(e.target.value)}
                    className="flex-1 bg-transparent text-xs font-mono py-2 outline-none text-on-surface placeholder:text-on-surface-variant/40"
                  />
                  <button
                    type="button"
                    onClick={selectFolderDialog}
                    className="p-1.5 hover:bg-surface-container-high rounded-lg text-primary transition-colors cursor-pointer"
                    title="Browse Native Folders"
                  >
                    <FolderOpen className="w-4 h-4" />
                  </button>
                </div>
                <button
                  type="submit"
                  className="px-4 py-2 bg-primary hover:opacity-90 text-on-primary font-mono text-xs font-bold rounded-xl transition-all cursor-pointer flex items-center gap-1.5"
                >
                  <FolderPlus className="w-4 h-4" />
                  Monitor
                </button>
              </form>

              {validationError && (
                <div className="p-3 bg-error/10 border border-error/20 rounded-xl text-error text-xs font-mono flex items-start gap-2">
                  <AlertCircle className="w-4.5 h-4.5 flex-shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold block">Access Restricted</span>
                    <span>{validationError}</span>
                  </div>
                </div>
              )}

              {/* Folders List */}
              <div className="space-y-2 mt-3 max-h-60 overflow-y-auto pr-1">
                {folders.map((f) => (
                  <div
                    key={f.id}
                    className={`p-3.5 rounded-xl border flex items-center justify-between transition-all ${f.isActive
                        ? "bg-surface-container/60 border-outline-variant/20"
                        : "bg-surface-container/30 border-outline-variant/10 opacity-60"
                      }`}
                  >
                    <div className="space-y-1 min-w-0 pr-4">
                      <h4 className="font-mono text-xs text-on-surface font-semibold truncate" title={f.path}>
                        {f.path}
                      </h4>
                      <p className="text-[9px] text-on-surface-variant/50 font-mono flex items-center gap-1.5">
                        <span>{f.itemCount} items</span>
                        <span>•</span>
                        <span>Added {new Date(f.addedAt).toLocaleDateString()}</span>
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5 flex-shrink-0">
                      <button
                        onClick={() => toggleFolder(f.id)}
                        className={`p-2 rounded-lg border transition-all cursor-pointer ${f.isActive
                            ? "bg-primary/10 text-primary border-primary/20 hover:bg-primary/20"
                            : "bg-surface-container-high/15 text-on-surface-variant/40 border-transparent hover:bg-surface-container-high/35"
                          }`}
                        title={f.isActive ? "Pause Scanning Folder" : "Resume Scanning Folder"}
                      >
                        <Power className="w-3.5 h-3.5" />
                      </button>

                      <button
                        onClick={() => deleteFolder(f.id)}
                        className="p-2 rounded-lg border border-transparent text-error/60 hover:text-error hover:bg-error/10 transition-all cursor-pointer"
                        title="Remove Folder"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}

                {folders.length === 0 && (
                  <div className="p-6 text-center bg-surface-container/20 border border-dashed border-outline-variant/20 rounded-xl">
                    <Info className="w-5 h-5 text-on-surface-variant/30 mx-auto mb-1.5" />
                    <p className="text-[11px] text-on-surface-variant/50 font-mono">No directory watcher targets set.</p>
                  </div>
                )}
              </div>
            </div>

            <Toggle
              label="Ignore hidden files"
              description="Filter out system hidden files, temporary locks, and dotfiles from scan pipelines."
              valueKey="ignoreHiddenFiles"
            />
            <Toggle
              label="Ignore duplicate filesystem events"
              description="Debounce high frequency events fired by double saves or fast changes."
              valueKey="ignoreDuplicateEvents"
            />
          </div>

          {/* ROUTING HISTORY SECTION */}
          <div id="history" className="p-6 rounded-2xl bg-surface-container-low border border-outline-variant/20 space-y-4 scroll-mt-6">
            <div className="flex items-center gap-2.5 pb-2 border-b border-outline-variant/10">
              <History className="w-5 h-5 text-primary" />
              <div>
                <h3 className="text-sm font-bold text-on-surface font-mono uppercase tracking-wider">Routing History</h3>
                <p className="text-[11px] text-on-surface-variant/60 font-mono">Manage history records, auto-clear parameters, and revert snapshots.</p>
              </div>
            </div>

            <Toggle
              label="Enable Undo features"
              description="Retain index markers enabling users to rollback file movements or rename items."
              valueKey="enableUndo"
            />
            <Toggle
              label="Auto-clear activity history"
              description="Periodically wipe successful routing logs based on age constraints."
              valueKey="autoClearHistory"
            />

            {/* Retention Dropdown selector */}
            <div className="flex items-center justify-between py-3 border-b border-outline-variant/10 last:border-0">
              <div className="space-y-0.5 pr-4 flex-1">
                <div className="text-sm font-semibold text-on-surface">History retention period</div>
                <div className="text-xs text-on-surface-variant/60 font-mono">Select how long activity entries are stored.</div>
              </div>
              <select
                value={settings.historyRetention}
                onChange={(e) => updateSetting("historyRetention", e.target.value as any)}
                className="px-3.5 py-1.5 text-xs font-mono rounded-lg border border-outline-variant bg-surface-container text-on-surface focus:outline-none focus:ring-1 focus:ring-primary cursor-pointer transition-all"
              >
                <option value="1day">1 Day</option>
                <option value="7days">7 Days</option>
                <option value="30days">30 Days</option>
                <option value="forever">Keep Forever</option>
              </select>
            </div>
          </div>

          {/* NOTIFICATIONS SECTION */}
          <div id="notifications" className="p-6 rounded-2xl bg-surface-container-low border border-outline-variant/20 space-y-4 scroll-mt-6">
            <div className="flex items-center gap-2.5 pb-2 border-b border-outline-variant/10">
              <Bell className="w-5 h-5 text-primary" />
              <div>
                <h3 className="text-sm font-bold text-on-surface font-mono uppercase tracking-wider">Notifications</h3>
                <p className="text-[11px] text-on-surface-variant/60 font-mono">Customize visual toast banners and desktop warning alerts.</p>
              </div>
            </div>

            <Toggle
              label="Desktop notifications"
              description="Send native Windows shell system notifications for automated task cycles."
              valueKey="desktopNotifications"
            />
            <Toggle
              label="Success notifications"
              description="Show green notification feedback cards on successful batch movements."
              valueKey="successNotifications"
            />
            <Toggle
              label="Failure notifications"
              description="Show warning or alert popups when directories are unreachable or rules fail."
              valueKey="failureNotifications"
            />
          </div>

          {/* PRIVACY SECTION */}
          <div id="privacy" className="p-6 rounded-2xl bg-surface-container-low border border-outline-variant/20 space-y-4 scroll-mt-6">
            <div className="flex items-center gap-2.5 pb-2 border-b border-outline-variant/10">
              <Shield className="w-5 h-5 text-primary" />
              <div>
                <h3 className="text-sm font-bold text-on-surface font-mono uppercase tracking-wider">Privacy & Cloud Integration</h3>
                <p className="text-[11px] text-on-surface-variant/60 font-mono">Control data transmission layers and local storage isolation limits.</p>
              </div>
            </div>

            <Toggle
              label="Local-only processing mode"
              description="Strictly isolate renaming logic to offline heuristic filters. Never contact AI endpoints."
              valueKey="localOnlyProcessing"
            />

            {/* Action Buttons Panel */}
            <div className="pt-2 border-t border-outline-variant/10 space-y-3">
              <span className="text-[11px] font-mono font-bold text-on-surface-variant/80 uppercase">Destructive Actions</span>

              <div className="flex flex-col sm:flex-row gap-3">
                <button
                  onClick={() => triggerBackendAction("clear-ai", "/api/groq/cache/clear", "AI cache cleared successfully.", async () => {
                    setSuggestions([]);
                    setImageSuggestions({});
                  })}
                  disabled={loadingActions["clear-ai"]}
                  className="flex-1 flex items-center justify-center gap-1.5 py-2 px-3 text-xs font-mono font-bold rounded-xl border border-outline-variant/30 bg-surface hover:bg-surface-container-high/40 text-on-surface disabled:opacity-40 transition-all cursor-pointer"
                >
                  {loadingActions["clear-ai"] ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : successActions["clear-ai"] ? (
                    <Check className="w-3.5 h-3.5 text-primary" />
                  ) : null}
                  Clear AI Cache
                </button>

                <button
                  onClick={async () => {
                    if (window.confirm("Are you sure you want to clear routing history? Successful undos will no longer be available.")) {
                      setLoadingActions(prev => ({ ...prev, "clear-history": true }));
                      try {
                        await clearWorkflowActivityHistory();
                        setSuccessActions(prev => ({ ...prev, "clear-history": true }));
                        setTimeout(() => {
                          setSuccessActions(prev => ({ ...prev, "clear-history": false }));
                        }, 3000);
                      } catch (err: any) {
                        addNotification(`Failed to clear: ${err.message || err}`);
                      } finally {
                        setLoadingActions(prev => ({ ...prev, "clear-history": false }));
                      }
                    }
                  }}
                  disabled={loadingActions["clear-history"]}
                  className="flex-1 flex items-center justify-center gap-1.5 py-2 px-3 text-xs font-mono font-bold rounded-xl border border-outline-variant/30 bg-surface hover:bg-surface-container-high/40 text-on-surface disabled:opacity-40 transition-all cursor-pointer"
                >
                  {loadingActions["clear-history"] ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : successActions["clear-history"] ? (
                    <Check className="w-3.5 h-3.5 text-primary" />
                  ) : null}
                  Clear Routing History
                </button>
              </div>
            </div>
          </div>
          {/* ADVANCED SECTION */}
          <div id="advanced" className="p-6 rounded-2xl bg-surface-container-low border border-outline-variant/20 space-y-4 scroll-mt-6">
            <div className="flex items-center gap-2.5 pb-2 border-b border-outline-variant/10">
              <Sliders className="w-5 h-5 text-primary" />
              <div>
                <h3 className="text-sm font-bold text-on-surface font-mono uppercase tracking-wider">Advanced Developer Tools</h3>
                <p className="text-[11px] text-on-surface-variant/60 font-mono">Access debug information, reset workspace cache or reload disk watchers.</p>
              </div>
            </div>

            <Toggle
              label="Enable developer debug logs"
              description="Write low level diagnostic logs to console and local disk storage files."
              valueKey="debugLogs"
            />

            {/* Action Buttons Panel */}
            <div className="pt-2 border-t border-outline-variant/10 space-y-3">
              <span className="text-[11px] font-mono font-bold text-on-surface-variant/80 uppercase">System Diagnostics</span>

              <div className="flex flex-col sm:flex-row gap-3">
                <button
                  onClick={handleResetWorkspace}
                  disabled={loadingActions["reset-cache"]}
                  className="flex-1 flex items-center justify-center gap-1.5 py-2 px-3 text-xs font-mono font-bold rounded-xl border border-error/25 hover:bg-error/5 text-error disabled:opacity-40 transition-all cursor-pointer"
                >
                  {loadingActions["reset-cache"] ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : successActions["reset-cache"] ? (
                    <Check className="w-3.5 h-3.5" />
                  ) : null}
                  Reset App Cache & Defaults
                </button>

                <button
                  onClick={() => triggerBackendAction("restart-watchers", "/api/workspace/watchers/restart", "Directory watchers restarted successfully.")}
                  disabled={loadingActions["restart-watchers"]}
                  className="flex-1 flex items-center justify-center gap-1.5 py-2 px-3 text-xs font-mono font-bold rounded-xl border border-outline-variant/30 bg-surface hover:bg-surface-container-high/40 text-on-surface disabled:opacity-40 transition-all cursor-pointer"
                >
                  {loadingActions["restart-watchers"] ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : successActions["restart-watchers"] ? (
                    <Check className="w-3.5 h-3.5 text-primary" />
                  ) : (
                    <RefreshCw className="w-3.5 h-3.5 text-primary-tint" />
                  )}
                  Restart Watchers
                </button>
              </div>
            </div>
          </div>

          {/* UPDATES SECTION */}
          <div id="updates" className="p-6 rounded-2xl bg-surface-container-low border border-outline-variant/20 space-y-4 scroll-mt-6">
            <div className="flex items-center gap-2.5 pb-2 border-b border-outline-variant/10">
              <RefreshCw className="w-5 h-5 text-primary" />
              <div>
                <h3 className="text-sm font-bold text-on-surface font-mono uppercase tracking-wider">{t("settings.updates", "Updates")}</h3>
                <p className="text-[11px] text-on-surface-variant/60 font-mono">{t("settings.updatesSub", "Manage application updates, auto-check preferences, and installation state.")}</p>
              </div>
            </div>

            <div className="flex items-center justify-between py-3 border-b border-outline-variant/10">
              <div className="space-y-0.5 pr-4 flex-1">
                <div className="text-sm font-semibold text-on-surface">{t("settings.currentVersion", "Current Version")}</div>
                <div className="text-xs text-on-surface-variant/60 font-mono">{t("settings.currentVersionDesc", "The currently installed build version of Nudgefile.")}</div>
              </div>
              <div className="px-3.5 py-1.5 text-xs font-mono font-bold rounded-lg border border-outline-variant bg-surface-container text-on-surface">
                Version {appVersion}
              </div>
            </div>

            {isWindowsStore ? (
              <div className="text-xs text-on-surface-variant/60 font-mono pt-1">
                Updates are automatically managed through Microsoft Store.
              </div>
            ) : (
              <>
                <Toggle
                  label={t("settings.automaticallyCheckForUpdates", "Automatically check for updates")}
                  description={t("settings.automaticallyCheckForUpdatesDesc", "Check for new releases in the background on startup and download them automatically.")}
                  valueKey="automaticallyCheckForUpdates"
                />

                {/* Update Status telemetry / controls */}
                {updateStatus.status !== "idle" && (
                  <div className="p-4 rounded-xl bg-surface-container border border-outline-variant/15 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-mono font-bold text-on-surface">
                        {updateStatus.status === "checking" && t("settings.checkingForUpdates", "Checking for updates...")}
                        {updateStatus.status === "available" && t("settings.updateAvailable", `Update version ${updateStatus.version} is available. Downloading...`).replace("{{version}}", updateStatus.version || "")}
                        {updateStatus.status === "not-available" && t("settings.updateUpToDate", "Nudgefile is up to date.")}
                        {updateStatus.status === "downloading" && t("settings.downloadingUpdate", "Downloading update...")}
                        {updateStatus.status === "downloaded" && t("settings.updateReady", "Update ready to install")}
                        {updateStatus.status === "error" && t("settings.updateFailed", "Update failed")}
                      </span>
                      
                      {updateStatus.status === "downloading" && (
                        <span className="text-xs font-mono text-primary font-bold">
                          {updateStatus.percent}%
                        </span>
                      )}
                    </div>

                    {updateStatus.status === "downloading" && (
                      <div className="w-full bg-outline-variant/20 rounded-full h-1.5 overflow-hidden">
                        <div 
                          className="bg-primary h-full transition-all duration-300"
                          style={{ width: `${updateStatus.percent}%` }}
                        />
                      </div>
                    )}

                    {updateStatus.status === "downloaded" && (
                      <div className="flex gap-3">
                        <button
                          onClick={handleRestartNow}
                          className="flex-1 py-2 px-3 text-xs font-mono font-bold rounded-xl bg-primary text-on-primary hover:opacity-90 transition-all cursor-pointer text-center"
                        >
                          {t("settings.restartNow", "Restart Now")}
                        </button>
                        <button
                          onClick={handleRestartLater}
                          className="flex-1 py-2 px-3 text-xs font-mono font-bold rounded-xl border border-outline-variant/30 bg-surface hover:bg-surface-container-high/40 text-on-surface transition-all cursor-pointer text-center"
                        >
                          {t("settings.restartLater", "Restart Later")}
                        </button>
                      </div>
                    )}

                    {updateStatus.status === "error" && (
                      <p className="text-[11px] font-mono text-error leading-relaxed">
                        {updateStatus.error || "An unknown error occurred during update process."}
                      </p>
                    )}
                  </div>
                )}

                {updateStatus.status !== "checking" && updateStatus.status !== "downloading" && (
                  <div className="pt-2">
                    <button
                      onClick={handleCheckForUpdates}
                      disabled={checkingForUpdates}
                      className="w-full flex items-center justify-center gap-1.5 py-2.5 px-4 text-xs font-mono font-bold rounded-xl border border-outline-variant/30 bg-surface hover:bg-surface-container-high/40 text-on-surface disabled:opacity-40 transition-all cursor-pointer"
                    >
                      {checkingForUpdates ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>{t("settings.checkingForUpdates", "Checking...")}</span>
                        </>
                      ) : (
                        <>
                          <RefreshCw className="w-4 h-4 text-primary" />
                          <span>{t("settings.checkForUpdates", "Check for Updates")}</span>
                        </>
                      )}
                    </button>
                  </div>
                )}
              </>
            )}
          </div>

          {/* CONTACT & SUPPORT SECTION */}
          <div id="contact" className="p-6 rounded-2xl bg-surface-container-low border border-outline-variant/20 space-y-4 scroll-mt-6">
            <div className="flex items-center gap-2.5 pb-2 border-b border-outline-variant/10">
              <Info className="w-5 h-5 text-primary" />
              <div>
                <h3 className="text-sm font-bold text-on-surface font-mono uppercase tracking-wider">Contact & Support</h3>
                <p className="text-[11px] text-on-surface-variant/60 font-mono">Need help, want to report an issue, or have a feature suggestion?</p>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-surface-container border border-outline-variant/15 space-y-3 font-sans">
              <p className="text-xs text-on-surface leading-relaxed">
                Visit our website to get in touch.
              </p>
            </div>

            <button
              onClick={() => {
                if ((window as any).electronAPI?.openExternal) {
                  (window as any).electronAPI.openExternal("https://www.nudgefile.com");
                } else {
                  window.open("https://www.nudgefile.com", "_blank", "noopener,noreferrer");
                }
              }}
              className="w-full flex items-center justify-center gap-2 px-6 py-3 text-xs font-mono font-bold rounded-xl bg-primary text-on-primary hover:opacity-90 transition-all cursor-pointer text-center"
            >
              <span>Visit NudgeFile</span>
            </button>
            
            <div className="text-center mt-2">
              <a 
                href="https://www.nudgefile.com"
                onClick={(e) => {
                  e.preventDefault();
                  if ((window as any).electronAPI?.openExternal) {
                    (window as any).electronAPI.openExternal("https://www.nudgefile.com");
                  } else {
                    window.open("https://www.nudgefile.com", "_blank", "noopener,noreferrer");
                  }
                }}
                className="text-[11px] font-mono text-primary hover:underline cursor-pointer"
              >
                www.nudgefile.com
              </a>
            </div>
          </div>

        </div>
      </div>
    </div>
  );
}
