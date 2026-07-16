/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { useWorkspace } from "./WorkspaceContext";
import {
  ArrowRight,
  CornerUpLeft,
  History,
  Search,
  FolderOpen,
  Copy,
  ExternalLink,
  Check,
  Sparkles,
  Cpu,
  User,
  AlertCircle,
  Loader2
} from "lucide-react";
import { getFileIconConfig } from "../utils/fileIcons";

const timeDict: Record<string, { justNow: string, sAgo: string, mAgo: string, hAgo: string, yesterday: string, dAgo: string }> = {
  en: { justNow: "Just now", sAgo: "s ago", mAgo: "m ago", hAgo: "h ago", yesterday: "Yesterday", dAgo: "d ago" },
  fr: { justNow: "À l'instant", sAgo: "s ago", mAgo: "m ago", hAgo: "h ago", yesterday: "Hier", dAgo: "j ago" },
  de: { justNow: "Gerade eben", sAgo: "s ago", mAgo: "m ago", hAgo: "h ago", yesterday: "Gestern", dAgo: "d ago" },
  es: { justNow: "Ahora mismo", sAgo: "s ago", mAgo: "m ago", hAgo: "h ago", yesterday: "Ayer", dAgo: "d ago" },
  hi: { justNow: "अभी-अभी", sAgo: "s पहले", mAgo: "m पहले", hAgo: "h पहले", yesterday: "कल", dAgo: "d पहले" },
  ja: { justNow: "たった今", sAgo: "秒前", mAgo: "分前", hAgo: "時間前", yesterday: "昨日", dAgo: "日前" },
  zh: { justNow: "刚刚", sAgo: "秒前", mAgo: "分钟前", hAgo: "小时前", yesterday: "昨天", dAgo: "天前" }
};

// Relative time formatter helper
const getRelativeTime = (date: Date, lang: string = "en") => {
  const dict = timeDict[lang] || timeDict.en;
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffSec = Math.max(0, Math.floor(diffMs / 1000));
  const diffMin = Math.floor(diffSec / 60);
  const diffHr = Math.floor(diffMin / 60);
  const diffDay = Math.floor(diffHr / 24);

  if (diffSec < 10) return dict.justNow;
  if (diffSec < 60) return `${diffSec}${dict.sAgo}`;
  if (diffMin === 1) return `1${dict.mAgo}`;
  if (diffMin < 60) return `${diffMin}${dict.mAgo}`;
  if (diffHr === 1) return `1${dict.hAgo}`;
  if (diffHr < 24) return `${diffHr}${dict.hAgo}`;
  if (diffDay === 1) return dict.yesterday;
  return `${diffDay}${dict.dAgo}`;
};

interface RenameHistoryItem {
  id: string;          // unique row id (file id or log id)
  fileId: string;      // file id for undo operation
  fileName: string;    // original name reference
  folder: string;      // monitored folder path
  oldName: string;     // name prior to rename
  newName: string;     // new name applied
  ruleName: string;    // rule or suggestion name used
  timestamp: Date;     // when it occurred
  size: string;        // file size string
  status: "renamed" | "undone";
  type: string;        // file extension
}

export default function RecentRenamesView() {
  const { t, i18n } = useTranslation();
  const {
    files,
    undoRename,
    searchQuery,
    setSearchQuery,
    selectedFileId,
    setSelectedFileId,
    activityLog,
    addNotification,
    setActiveTab,
    settings
  } = useWorkspace();

  const [activeTabFilter, setActiveTabFilter] = useState<"all" | "ai" | "manual" | "rule" | "undone">("all");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [undoingId, setUndoingId] = useState<string | null>(null);
  const [revealingId, setRevealingId] = useState<string | null>(null);
  const [tick, setTick] = useState(0);

  // Tick timer to keep relative timestamps fresh (every 30s)
  useEffect(() => {
    const interval = setInterval(() => setTick(t => t + 1), 30000);
    return () => clearInterval(interval);
  }, []);

  // Parse activityLogs and files to reconstruct full rename history (including undone)
  const historyItems = useMemo(() => {
    // 1. Extract currently renamed files
    const activeItems: RenameHistoryItem[] = files
      .filter(f => f.status === "renamed")
      .map(f => {
        const ext = f.currentName.split(".").pop()?.toLowerCase() || "file";
        return {
          id: f.id,
          fileId: f.id,
          fileName: f.originalName,
          folder: f.folder,
          oldName: f.previousName || f.originalName,
          newName: f.currentName,
          ruleName: f.ruleName || "Manual Rename",
          timestamp: f.renamedAt ? new Date(f.renamedAt) : new Date(),
          size: f.size,
          status: "renamed",
          type: ext
        };
      });

    // 2. Extract undone items from activity log
    const undoneItems: RenameHistoryItem[] = [];
    const revertLogs = activityLog.filter(
      log => log.action === "detected" && log.details.startsWith("Reverted rename:")
    );

    revertLogs.forEach(log => {
      // Format: Reverted rename: Returned ${undoneName} back to ${file.currentName}
      const match = log.details.match(/Reverted rename: Returned (.*?) back to (.*)/);
      let undoneName = log.fileName;
      let restoredName = log.fileName;
      if (match) {
        undoneName = match[1];
        restoredName = match[2];
      }

      // Search prior activity log for matching rename to find the rule name
      const renameLog = activityLog.find(l =>
        l.action === "renamed" &&
        l.fileName === log.fileName &&
        l.folder === log.folder &&
        new Date(l.timestamp).getTime() < new Date(log.timestamp).getTime()
      );

      let ruleName = "Manual Rename";
      if (renameLog) {
        const ruleMatch = renameLog.details.match(/using rule "(.*?)"/);
        if (ruleMatch) {
          ruleName = ruleMatch[1];
        }
      }

      // Lookup file size if it's currently indexed
      const matchingFile = files.find(f => f.originalName === log.fileName && f.folder === log.folder);
      const size = matchingFile?.size || "Unknown Size";
      const ext = undoneName.split(".").pop()?.toLowerCase() || "file";

      undoneItems.push({
        id: log.id,
        fileId: matchingFile?.id || "",
        fileName: log.fileName,
        folder: log.folder,
        oldName: restoredName,
        newName: undoneName,
        ruleName: ruleName,
        timestamp: new Date(log.timestamp),
        size: size,
        status: "undone",
        type: ext
      });
    });

    // Merge and sort chronologically
    return [...activeItems, ...undoneItems].sort(
      (a, b) => b.timestamp.getTime() - a.timestamp.getTime()
    );
  }, [files, activityLog, tick]);

  // Apply query filter (search old name, new name, rule, folder)
  const filteredHistory = useMemo(() => {
    let result = historyItems;
    const query = searchQuery.toLowerCase().trim();

    if (query) {
      result = result.filter(item =>
        item.oldName.toLowerCase().includes(query) ||
        item.newName.toLowerCase().includes(query) ||
        item.ruleName.toLowerCase().includes(query) ||
        item.folder.toLowerCase().includes(query)
      );
    }

    // Apply Tab filter
    if (activeTabFilter === "ai") {
      result = result.filter(item => {
        const name = item.ruleName.toLowerCase();
        return name.includes("ai") || name.includes("gemini") || name.includes("groq") || name.includes("vision") || name.includes("suggest");
      });
    } else if (activeTabFilter === "manual") {
      result = result.filter(item => {
        const name = item.ruleName.toLowerCase();
        return name.includes("manual") || name === "manual edit" || name === "manual rename" || name === "rename" || name === "";
      });
    } else if (activeTabFilter === "rule") {
      result = result.filter(item => {
        const name = item.ruleName.toLowerCase();
        const isAi = name.includes("ai") || name.includes("gemini") || name.includes("groq") || name.includes("vision") || name.includes("suggest");
        const isManual = name.includes("manual") || name === "manual edit" || name === "manual rename" || name === "rename" || name === "";
        return !isAi && !isManual && item.status !== "undone";
      });
    } else if (activeTabFilter === "undone") {
      result = result.filter(item => item.status === "undone");
    }

    return result;
  }, [historyItems, searchQuery, activeTabFilter]);

  // Copy name helper
  const handleCopyName = (id: string, name: string) => {
    navigator.clipboard.writeText(name);
    setCopiedId(id);
    addNotification(`Copied to clipboard: ${name}`);
    setTimeout(() => setCopiedId(null), 2000);
  };

  // Undo rename action
  const handleUndoAction = async (itemId: string, fileId: string) => {
    if (!fileId) return;
    setUndoingId(itemId);
    try {
      await undoRename(fileId);
    } catch (err) {
      console.error("Undo operation failed:", err);
    } finally {
      setUndoingId(null);
    }
  };

  // Native explorer reveal call
  const handleRevealAction = async (itemId: string, folderPath: string) => {
    setRevealingId(itemId);
    try {
      const res = await fetch("/api/workspace/reveal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ folder: folderPath })
      });
      if (res.ok) {
        addNotification(`Explorer loaded target path: ${folderPath}`);
      } else {
        const errData = await res.json();
        addNotification(`Folder reveal failed: ${errData.error}`);
      }
    } catch (err) {
      addNotification(`Folder location: ${folderPath}`);
    } finally {
      setRevealingId(null);
    }
  };

  // Helper to render source badges
  const renderSourceBadge = (ruleName: string, status: "renamed" | "undone") => {
    if (status === "undone") {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-mono font-bold bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/20">
          <AlertCircle className="w-2.5 h-2.5" />
          {t("timeline.undoApplied")}
        </span>
      );
    }

    const name = ruleName.toLowerCase();
    if (name.includes("ai") || name.includes("gemini") || name.includes("groq") || name.includes("vision") || name.includes("suggest")) {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-mono font-bold bg-primary/10 text-primary border border-primary/20">
          <Sparkles className="w-2.5 h-2.5 text-primary" />
          {t("timeline.aiRename")}
        </span>
      );
    } else if (name.includes("manual") || name === "manual edit" || name === "manual rename" || name === "rename" || name === "") {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-mono font-bold bg-blue-500/10 text-blue-700 dark:text-blue-400 border border-blue-500/20">
          <User className="w-2.5 h-2.5 text-blue-700 dark:text-blue-400" />
          {t("timeline.manualRename")}
        </span>
      );
    } else {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-mono font-bold bg-purple-500/10 text-purple-700 dark:text-purple-400 border border-purple-500/20">
          <Cpu className="w-2.5 h-2.5 text-purple-700 dark:text-purple-400" />
          {t("timeline.ruleEngine")}
        </span>
      );
    }
  };

  return (
    <div className="space-y-6" id="tutorial-history-area">
      {/* Header section */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-outline-variant/10 pb-5">
        <div className="space-y-1">
          <h2 className="font-display font-semibold text-2xl text-on-surface">{t("timeline.title")}</h2>
          <p className="text-xs text-on-surface-variant/60 font-mono">
            {t("timeline.subtitle")}
          </p>
        </div>

        {/* Filter Tabs Row */}
        <div className="flex items-center gap-1 bg-surface-container-low/40 p-0.5 rounded-lg border border-outline-variant/20 font-mono text-[10px] select-none flex-shrink-0">
          {[
            { id: "all", label: t("timeline.all") },
            { id: "ai", label: t("timeline.aiRenames") },
            { id: "manual", label: t("timeline.manual") },
            { id: "rule", label: t("timeline.ruleBased") },
            { id: "undone", label: t("timeline.undone") }
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTabFilter(tab.id as any)}
              className={`px-3.5 py-1.5 rounded-md transition-all cursor-pointer font-bold ${activeTabFilter === tab.id
                  ? "bg-primary/10 text-primary border border-primary/20"
                  : "border border-transparent text-on-surface-variant/60 hover:text-on-surface hover:bg-surface-container/50"
                }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* History Rows List */}
      <div className="space-y-3">
        {filteredHistory.map((item) => {
          const isSelected = selectedFileId === item.fileId;
          const iconConfig = getFileIconConfig(item.newName);
          const isUndoing = undoingId === item.id;
          const isRevealing = revealingId === item.id;
          const isCopied = copiedId === item.id;

          return (
            <div
              key={item.id}
              onClick={() => item.fileId && setSelectedFileId(item.fileId)}
              className={`p-4.5 rounded-2xl bg-surface-container-low/75 border transition-all duration-200 cursor-pointer relative overflow-hidden flex flex-col lg:flex-row lg:items-center justify-between gap-4 ${isSelected
                  ? "border-primary/50 shadow-[0_0_15px_rgba(174,209,138,0.06)]"
                  : "border-outline-variant/20 hover:border-outline-variant/45 hover:bg-surface-container-low"
                }`}
            >
              {/* Subtle status glow accent */}
              <div className={`absolute left-0 top-0 bottom-0 w-1 ${item.status === "undone" ? "bg-amber-500/40" : "bg-primary/40"
                }`} />

              {/* Row Left: File Icon and Rename Transition details */}
              <div className="flex items-start gap-4 min-w-0 flex-1">
                {/* File Thumbnail Wrapper */}
                <div className={`w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0 border transition-all mt-0.5 ${item.status === "undone" ? "border-outline-variant/10 opacity-60" : iconConfig.accentColor
                  }`}>
                  <span className={`w-5.5 h-5.5 ${item.status === "undone" ? "text-on-surface-variant/40" : iconConfig.colorClass}`}>
                    {iconConfig.icon}
                  </span>
                </div>

                <div className="space-y-1.5 min-w-0 flex-1 font-mono">
                  {/* Transition old -> new filenames */}
                  <div className="space-y-0.5">
                    <div className="text-[10px] text-on-surface-variant/45 line-through truncate max-w-sm lg:max-w-lg" title={item.oldName}>
                      {item.oldName}
                    </div>
                    <div className={`text-xs font-bold flex items-center gap-1.5 truncate max-w-sm lg:max-w-lg ${item.status === "undone" ? "text-on-surface-variant/60" : "text-primary dark:text-[#aed18a]"
                      }`} title={item.newName}>
                      <ArrowRight className="w-3.5 h-3.5 opacity-60 flex-shrink-0" />
                      <span className="truncate">{item.newName}</span>
                    </div>
                  </div>

                  {/* Size & Type subtext */}
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[9px] text-on-surface-variant/65">
                    <span>{t("duplicates.size", { size: item.size })}</span>
                    <span>•</span>
                    <span className="uppercase">Type: {item.type}</span>
                  </div>
                </div>
              </div>

              {/* Row Middle: Source Info & Badges */}
              <div className="flex flex-col sm:flex-row sm:items-center gap-4 lg:w-[35%] flex-shrink-0">
                <div className="space-y-1 font-mono text-[10px] min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    {renderSourceBadge(item.ruleName, item.status)}
                    <span className="text-[9px] text-on-surface-variant/40 truncate max-w-[120px]" title={item.ruleName}>
                      {item.ruleName}
                    </span>
                  </div>
                  <div className="flex items-center gap-1 text-[9px] text-on-surface-variant/65 truncate" title={item.folder}>
                    <FolderOpen className="w-3 h-3 text-secondary/60 flex-shrink-0" />
                    <span className="truncate">{t("preview.inFolder", { folder: item.folder })}</span>
                  </div>
                </div>
              </div>

              {/* Row Right: Timestamp & Action Controls */}
              <div className="flex items-center justify-between lg:justify-end gap-4 flex-shrink-0 border-t lg:border-t-0 border-outline-variant/10 pt-3 lg:pt-0">
                <div className="text-right font-mono text-[9px] text-on-surface-variant/45 hidden sm:block">
                  <div className="font-bold">{getRelativeTime(item.timestamp, i18n.language)}</div>
                  <div>{item.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</div>
                </div>

                <div className="flex items-center gap-1.5 w-full sm:w-auto justify-end">
                  {/* Copy Action */}
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      handleCopyName(item.id, item.newName);
                    }}
                    className="p-2 border border-outline-variant/30 bg-surface-container-lowest hover:bg-surface-container rounded-lg text-on-surface-variant/80 hover:text-on-surface transition-colors cursor-pointer"
                    title="Copy new file name"
                  >
                    {isCopied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>

                  {/* Open / Reveal Action */}
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      handleRevealAction(item.id, item.folder);
                    }}
                    disabled={isRevealing}
                    className="p-2 border border-outline-variant/30 bg-surface-container-lowest hover:bg-surface-container rounded-lg text-on-surface-variant/80 hover:text-on-surface disabled:opacity-50 transition-colors cursor-pointer"
                    title="Reveal in File Explorer"
                  >
                    {isRevealing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ExternalLink className="w-3.5 h-3.5" />}
                  </button>

                  {/* Revert / Undo Action */}
                  {item.status === "renamed" ? (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleUndoAction(item.id, item.fileId);
                      }}
                      disabled={isUndoing || !settings.enableUndo}
                      className="px-3.5 py-1.5 text-[10px] font-bold font-mono text-error border border-error/25 bg-error/5 hover:bg-error/10 hover:border-error/50 disabled:opacity-50 rounded-lg transition-colors flex items-center gap-1 cursor-pointer"
                      title={settings.enableUndo ? t("common.undo") : "Undo features are disabled in Settings."}
                    >
                      {isUndoing ? <Loader2 className="w-3 h-3 animate-spin" /> : <CornerUpLeft className="w-3 h-3" />}
                      {t("common.undo")}
                    </button>
                  ) : (
                    <div className="px-3 py-1.5 text-[10px] font-mono font-bold text-on-surface-variant/35 bg-surface-container border border-outline-variant/10 rounded-lg cursor-not-allowed select-none">
                      {t("timeline.reverted")}
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })}

        {/* Search / Tab Empty State */}
        {filteredHistory.length === 0 && historyItems.length > 0 && (
          <div className="flex flex-col items-center justify-center p-12 text-center bg-surface-container-low/20 rounded-2xl border border-dashed border-outline-variant/30 text-on-surface-variant/40">
            <History className="w-8 h-8 text-on-surface-variant/25 mb-2" />
            <p className="text-xs font-mono">{t("timeline.noMatchingRename")}</p>
          </div>
        )}

        {/* Global Empty State (No renames at all) */}
        {historyItems.length === 0 && (
          <div className="flex flex-col items-center justify-center py-20 px-4 text-center bg-surface-container-low/40 rounded-2xl border border-dashed border-outline-variant/30 space-y-4 font-mono animate-slide-in">
            <div className="w-14 h-14 rounded-full bg-primary/10 flex items-center justify-center text-primary">
              <History className="w-7 h-7 animate-pulse" />
            </div>
            <div className="space-y-1">
              <h4 className="font-semibold text-sm text-on-surface">{t("timeline.noRenameHistory")}</h4>
              <p className="text-xs text-on-surface-variant/60 max-w-sm mx-auto leading-relaxed">
                {t("timeline.noRenameHistoryDesc")}
              </p>
            </div>
            <div className="flex items-center gap-3 pt-2">
              <button
                onClick={() => setActiveTab("folders")}
                className="flex items-center gap-1.5 px-4 py-2 bg-primary text-on-primary hover:bg-primary/95 font-bold text-xs rounded-xl shadow-sm transition-all cursor-pointer"
              >
                <FolderOpen className="w-4 h-4" />
                {t("timeline.monitorFolders")}
              </button>
              <button
                onClick={() => setActiveTab("rules")}
                className="flex items-center gap-1.5 px-4 py-2 border border-outline-variant/30 bg-surface-container hover:bg-surface-container-high rounded-xl text-on-surface text-xs font-bold transition-all cursor-pointer"
              >
                {t("timeline.rulesEngine")}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
