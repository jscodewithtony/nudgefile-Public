import React, { useState, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { useWorkspace } from "./WorkspaceContext";
import { FREE_DUPLICATE_EXTENSIONS, PRO_DUPLICATE_EXTENSIONS } from "../types";
import {
  Files,
  Info,
  ChevronDown,
  ChevronUp,
  Loader2,
  Check,
  Archive,
  Trash2,
  Edit,
  Undo,
  FileImage,
  AlertCircle
} from "lucide-react";
import { getFileIconConfig } from "../utils/fileIcons";

const getFolderBaseName = (fullPath: string) => {
  if (!fullPath) return "";
  const parts = fullPath.split(/[\\/]/).filter(Boolean);
  return parts[parts.length - 1] || fullPath;
};

export default function SmartDuplicatesView() {
  const { t } = useTranslation();
  const {
    duplicateGroups,
    performDuplicateAction,
    fetchDuplicates,
    workflowActivity,
    undoWorkflowActivity,
    isPro,
    pricingTier,
    setUpgradeModalOpen,
    settings,
    apiToken
  } = useWorkspace();

  const [renamingFileId, setRenamingFileId] = useState<string | null>(null);
  const [newNameMap, setNewNameMap] = useState<Record<string, string>>({});
  const [duplicateActionLoading, setDuplicateActionLoading] = useState<Record<string, boolean>>({});
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({});
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [errorLogs, setErrorLogs] = useState<Record<string, string>>({});
  const [activeFilter, setActiveFilter] = useState<"all" | "exact" | "similar" | "recent" | "size">("all");

  const filteredGroups = React.useMemo(() => {
    let result = [...duplicateGroups];
    if (activeFilter === "exact") {
      result = result.filter(g => g.type === "exact");
    } else if (activeFilter === "similar") {
      result = result.filter(g => g.type === "similar");
    } else if (activeFilter === "recent") {
      result.sort((a, b) => {
        const timeA = Math.max(...a.files.map(f => new Date(f.detectedAt || 0).getTime()));
        const timeB = Math.max(...b.files.map(f => new Date(f.detectedAt || 0).getTime()));
        return timeB - timeA;
      });
    } else if (activeFilter === "size") {
      result.sort((a, b) => {
        const sizeA = a.files.filter(f => !f.isRecommendation).reduce((sum, f) => sum + (f.sizeBytes || 0), 0);
        const sizeB = b.files.filter(f => !f.isRecommendation).reduce((sum, f) => sum + (f.sizeBytes || 0), 0);
        return sizeB - sizeA;
      });
    }
    return result;
  }, [duplicateGroups, activeFilter]);

  useEffect(() => {
    fetchDuplicates();
  }, []);

  // Format bytes helper for stats summary
  const formatBytesLocal = (bytes: number): string => {
    if (bytes === 0) return "0 Bytes";
    const k = 1024;
    const sizes = ["Bytes", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + " " + sizes[i];
  };

  const totalDuplicateGroupsCount = duplicateGroups.length;
  let totalReclaimableBytes = 0;
  for (const group of duplicateGroups) {
    const recommendedFile = group.files.find(f => f.isRecommendation) || group.files[0];
    for (const file of group.files) {
      if (file.id !== recommendedFile.id) {
        totalReclaimableBytes += file.sizeBytes;
      }
    }
  }

  const isGroupExpanded = (groupId: string) => {
    return expandedGroups[groupId] !== false;
  };

  const toggleGroupExpanded = (groupId: string) => {
    setExpandedGroups(prev => ({
      ...prev,
      [groupId]: !prev[groupId]
    }));
  };

  // Filter out duplicate activities (starts with "Duplicate ")
  const duplicateActivities = workflowActivity.filter(
    a => a.ruleName && a.ruleName.startsWith("Duplicate ") && a.status !== "pending"
  );

  const handleUndo = async (id: string) => {
    setProcessingId(id);
    setErrorLogs(prev => {
      const copy = { ...prev };
      delete copy[id];
      return copy;
    });

    try {
      await undoWorkflowActivity(id);
      await fetchDuplicates(); // Refresh duplicates after undo
    } catch (err: any) {
      setErrorLogs(prev => ({
        ...prev,
        [id]: err.message || "Failed to execute undo action."
      }));
    } finally {
      setProcessingId(null);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-outline-variant/10 pb-6">
        <div className="space-y-1">
          <h2 className="font-display font-semibold text-2xl text-on-surface">{t("duplicates.title")}</h2>
          <p className="text-xs text-on-surface-variant/60 font-mono">
            {t("duplicates.subtitle")}
          </p>
        </div>
      </div>

      {/* Summary panel */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 font-mono text-xs">
        <div className="p-4 rounded-xl bg-surface-container-low border border-outline-variant/25 flex flex-col justify-between shadow-sm">
          <span className="text-[10px] text-on-surface-variant/40 block uppercase font-bold tracking-wide">{t("duplicates.duplicateGroups")}</span>
          <span className="text-xl font-bold text-primary mt-1">{t(totalDuplicateGroupsCount === 1 ? "duplicates.duplicateGroupsCount" : "duplicates.duplicateGroupsCount_plural", { count: totalDuplicateGroupsCount })}</span>
        </div>
        <div className="p-4 rounded-xl bg-surface-container-low border border-outline-variant/25 flex flex-col justify-between shadow-sm">
          <span className="text-[10px] text-on-surface-variant/40 block uppercase font-bold tracking-wide">{t("duplicates.reclaimableSpace")}</span>
          <span className="text-xl font-bold text-emerald-500 mt-1">{formatBytesLocal(totalReclaimableBytes)}</span>
        </div>
        <div className="p-4 rounded-xl bg-primary/5 border border-primary/15 flex gap-2.5 items-start">
          <Info className="w-4 h-4 text-primary mt-0.5 flex-shrink-0" />
          <div className="space-y-0.5">
            <span className="text-[10px] font-bold uppercase text-primary tracking-wide">{t("duplicates.resolvingDuplicates")}</span>
            <p className="text-[10px] text-on-surface-variant/70 leading-normal">
              {t("duplicates.resolvingDesc")}
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column: Duplicate Groups (Spans 2 columns) */}
        <div className="lg:col-span-2 space-y-4" id="tutorial-duplicate-area">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-outline-variant/10 pb-3">
            <h3 className="font-display font-semibold text-base text-on-surface flex items-center gap-2">
              <Files className="w-4.5 h-4.5 text-primary" />
              {t("duplicates.activeDuplicateGroups")}
            </h3>
            
            {/* Segmented Filter Control */}
            <div className="flex items-center gap-1 bg-surface-container-low/40 p-0.5 rounded-lg border border-outline-variant/20 font-mono text-[10px] self-start sm:self-center">
              {[
                { id: "all", label: t("duplicates.filterAll") },
                { id: "exact", label: t("duplicates.filterExact") },
                { id: "similar", label: t("duplicates.filterSimilar") },
                { id: "recent", label: t("duplicates.filterRecent") },
                { id: "size", label: t("duplicates.filterSize") }
              ].map(option => (
                <button
                  key={option.id}
                  onClick={() => setActiveFilter(option.id as any)}
                  className={`px-2.5 py-1 rounded-md transition-all cursor-pointer font-bold ${
                    activeFilter === option.id
                      ? "bg-primary/10 text-primary border border-primary/20"
                      : "border border-transparent text-on-surface-variant/60 hover:text-on-surface hover:bg-surface-container/50"
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>

          {duplicateGroups.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 px-4 text-center bg-surface-container-low/40 rounded-2xl border border-dashed border-outline-variant/30 space-y-4 font-mono animate-slide-in">
              <div className="w-14 h-14 rounded-full bg-primary/10 flex items-center justify-center text-primary">
                <Files className="w-7 h-7" />
              </div>
              <div className="space-y-1">
                <h4 className="font-semibold text-sm text-on-surface">{t("duplicates.noDuplicatesDetected")}</h4>
                <p className="text-xs text-on-surface-variant/60 max-w-md mx-auto">
                  {t("duplicates.noDuplicatesDesc")}
                </p>
              </div>
            </div>
          ) : filteredGroups.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 px-4 text-center bg-surface-container-low/40 rounded-2xl border border-dashed border-outline-variant/30 space-y-4 font-mono animate-slide-in">
              <div className="w-14 h-14 rounded-full bg-primary/10 flex items-center justify-center text-primary">
                <Files className="w-7 h-7" />
              </div>
              <div className="space-y-1">
                <h4 className="font-semibold text-sm text-on-surface">{t("duplicates.noMatchingDuplicates")}</h4>
                <p className="text-xs text-on-surface-variant/60 max-w-md mx-auto">
                  {t("duplicates.noMatchingDesc")}
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-4 font-mono text-xs">
              {filteredGroups.map(group => {
                const isExpanded = isGroupExpanded(group.id);
                const groupReclaimableBytes = group.files
                  .filter(f => !f.isRecommendation)
                  .reduce((sum, f) => sum + f.sizeBytes, 0);

                return (
                  <div key={group.id} className="rounded-xl border border-outline-variant/25 bg-surface-container-low/70 overflow-hidden hover:border-outline-variant/45 transition-all shadow-sm animate-slide-in">
                    {/* Group Header */}
                    <div 
                      onClick={() => toggleGroupExpanded(group.id)}
                      className="flex items-center justify-between p-4 cursor-pointer hover:bg-surface-container/30 transition-all select-none"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className={`px-2 py-0.5 rounded text-[9px] font-bold ${
                          group.type === "exact" 
                            ? "bg-primary/10 text-primary border border-primary/20" 
                            : "bg-purple-500/10 text-purple-700 dark:text-purple-400 border border-purple-500/20"
                        }`}>
                          {group.type === "exact" ? t("duplicates.exactDuplicates") : t("duplicates.visuallySimilar")}
                        </span>
                        <span className="text-on-surface font-semibold truncate text-[11px]">
                          {group.files[0].currentName}
                        </span>
                        <span className="text-[9px] text-on-surface-variant/40">
                          ({t(group.files.length === 1 ? "organiser.countFiles" : "organiser.countFiles_plural", { count: group.files.length })})
                        </span>
                      </div>
                      <div className="flex items-center gap-4 flex-shrink-0">
                        <span className="text-[10px] text-emerald-500 font-bold bg-emerald-500/5 px-2 py-0.5 rounded border border-emerald-500/15">
                          {t("duplicates.reclaimableCount", { size: formatBytesLocal(groupReclaimableBytes) })}
                        </span>
                        {isExpanded ? <ChevronUp className="w-4 h-4 text-on-surface-variant" /> : <ChevronDown className="w-4 h-4 text-on-surface-variant" />}
                      </div>
                    </div>

                    {/* Group Files List */}
                    {isExpanded && (
                      <div className="border-t border-outline-variant/10 divide-y divide-outline-variant/10 bg-surface-container-lowest/30">
                        {group.files.map(file => {
                          const isRecommended = file.isRecommendation;
                          const isRenaming = renamingFileId === file.id;
                          const customNewName = newNameMap[file.id] || file.currentName;
                          const isLoading = !!duplicateActionLoading[file.id];
                          const fileIcon = getFileIconConfig(file.currentName);

                          const ext = file.currentName.split(".").pop()?.toLowerCase() || "";
                          const freeExts = FREE_DUPLICATE_EXTENSIONS;
                          const proExts = [...FREE_DUPLICATE_EXTENSIONS, ...PRO_DUPLICATE_EXTENSIONS];
                          const allowedExts = isPro ? proExts : freeExts;
                          const isPremiumFile = !freeExts.includes(ext) && PRO_DUPLICATE_EXTENSIONS.includes(ext);
                          const isLocked = isPremiumFile && !isPro;

                          const handleAction = async (action: "keep" | "ignore" | "archive" | "trash" | "rename", newName?: string) => {
                            setDuplicateActionLoading(prev => ({ ...prev, [file.id]: true }));
                            try {
                              await performDuplicateAction(file.id, action, newName);
                              if (action === "rename") {
                                  setRenamingFileId(null);
                              }
                            } catch (err) {
                              // error notifications handled inside performDuplicateAction
                            } finally {
                              setDuplicateActionLoading(prev => ({ ...prev, [file.id]: false }));
                            }
                          };

                          return (
                            <div key={file.id} className={`p-4 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-surface-container/20 transition-all ${isLocked ? "bg-surface-container-low/20" : ""}`}>
                              {/* File details with thumbnail */}
                              <div className="flex items-start gap-4 min-w-0 flex-1">
                                {/* Image preview / thumbnail */}
                                <div className={`relative w-16 h-16 rounded-lg border bg-surface-container overflow-hidden flex-shrink-0 flex items-center justify-center transition-all ${isLocked ? "border-outline-variant/10 opacity-70" : `border-outline-variant/20 ${fileIcon.accentColor}`}`}>
                                  <img 
                                    src={`/api/files/preview?id=${file.id}&token=${apiToken}`} 
                                    alt={file.currentName} 
                                    className="w-full h-full object-cover"
                                    onError={(e) => {
                                      (e.target as HTMLImageElement).style.display = "none";
                                      const placeholder = (e.target as HTMLImageElement).nextSibling as HTMLElement;
                                      if (placeholder) placeholder.style.display = "flex";
                                    }}
                                  />
                                  <div style={{ display: "none" }} className="w-full h-full flex items-center justify-center">
                                    <span className={`w-6 h-6 ${fileIcon.colorClass}`}>
                                      {fileIcon.icon}
                                    </span>
                                  </div>
                                  {isLocked && (
                                    <div className="absolute inset-0 bg-black/40 flex items-center justify-center text-amber-500">
                                      <span className="material-symbols-outlined text-[18px]">lock</span>
                                    </div>
                                  )}
                                </div>

                                <div className="min-w-0 space-y-1.5 flex-1">
                                  <div className="flex flex-wrap items-center gap-2">
                                    {isRenaming ? (
                                      <div className="flex items-center gap-2 w-full max-w-md">
                                        <input 
                                          type="text" 
                                          value={customNewName}
                                          onChange={(e) => setNewNameMap(prev => ({ ...prev, [file.id]: e.target.value }))}
                                          className="flex-1 px-3 py-1 border border-outline-variant/30 rounded-lg bg-surface-container text-on-surface focus:outline-none focus:ring-1 focus:ring-primary text-[11px]"
                                          autoFocus
                                          placeholder={t("preview.editName")}
                                        />
                                        <button
                                          onClick={() => handleAction("rename", customNewName)}
                                          disabled={isLoading}
                                          className="p-1 px-2 bg-primary text-on-primary rounded hover:bg-primary/95 text-[10px] font-bold"
                                        >
                                          {t("common.save")}
                                        </button>
                                        <button
                                          onClick={() => setRenamingFileId(null)}
                                          className="p-1 px-2 border border-outline-variant/20 hover:bg-surface-container rounded text-[10px]"
                                        >
                                          {t("common.cancel")}
                                        </button>
                                      </div>
                                    ) : (
                                      <span className={`font-semibold text-xs truncate max-w-sm ${isLocked ? "text-on-surface/60" : "text-on-surface"}`} title={file.currentName}>
                                        {file.currentName}
                                      </span>
                                    )}
                                    {isLocked && (
                                      <span className="px-2 py-0.5 rounded bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/15 text-[9px] font-bold font-mono flex items-center gap-1">
                                        <span className="material-symbols-outlined text-[10px]">lock</span>
                                        {t("duplicates.proFileType")}
                                      </span>
                                    )}
                                    {isRecommended && (
                                      <span className="px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-500 border border-emerald-500/15 text-[9px] font-bold font-sans flex items-center gap-1">
                                        <Check className="w-2.5 h-2.5" />
                                        {t("duplicates.recommendedToKeep")}
                                      </span>
                                    )}
                                    {file.similarity && file.similarity < 100 && (
                                      <span className="px-2 py-0.5 rounded bg-purple-500/10 text-purple-700 dark:text-purple-400 border border-purple-500/15 text-[9px] font-bold font-mono">
                                        {t("duplicates.visualMatch", { similarity: file.similarity })}
                                      </span>
                                    )}
                                  </div>

                                  {/* Extra file metadata */}
                                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[10px] text-on-surface-variant/65">
                                    <span className="truncate max-w-[200px]" title={file.folder}>
                                      {t("duplicates.folder", { folder: getFolderBaseName(file.folder) })}
                                    </span>
                                    <span>{t("duplicates.size", { size: file.size })}</span>
                                    {file.width && file.height && (
                                      <span>{t("duplicates.dimensions", { width: file.width, height: file.height })}</span>
                                    )}
                                    <span>{t("duplicates.modified", { date: new Date(file.modifiedAt).toLocaleDateString() })}</span>
                                  </div>

                                  {isRecommended && file.recommendationReason && (
                                    <p className="text-[9px] text-emerald-500 font-medium font-mono">
                                      {t("duplicates.reason", { reason: file.recommendationReason })}
                                    </p>
                                  )}

                                  {isLocked && (
                                    <p className="text-[9px] text-amber-700 dark:text-amber-400 font-medium font-mono flex items-center gap-1 mt-1">
                                      <span className="material-symbols-outlined text-[11px]">info</span>
                                      {t("duplicates.proFileTypeDesc", { ext: ext.toUpperCase() })}
                                    </p>
                                  )}
                                </div>
                              </div>

                              {/* Actions block */}
                              <div className="flex items-center gap-1.5 flex-wrap md:flex-nowrap">
                                {isRecommended ? (
                                  <>
                                    <button
                                      onClick={isLocked ? () => setUpgradeModalOpen(true) : () => handleAction("keep")}
                                      disabled={!isLocked && isLoading}
                                      className={`px-2.5 py-1.5 rounded-lg font-bold font-mono text-[10px] transition-all cursor-pointer flex items-center gap-1.5 ${
                                        isLocked 
                                          ? "bg-surface-container border border-outline-variant/25 text-on-surface-variant/80 hover:bg-surface-container-high" 
                                          : "bg-primary text-on-primary hover:bg-primary/95 disabled:opacity-50"
                                      }`}
                                    >
                                      {isLocked ? <span className="material-symbols-outlined text-[12px]">lock</span> : (isLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />)}
                                      {isPro ? t("duplicates.keepFile") : (isLocked ? t("duplicates.unlockProToKeep") : t("duplicates.keepFile"))}
                                    </button>
                                    <button
                                      onClick={isLocked ? () => setUpgradeModalOpen(true) : () => handleAction("ignore")}
                                      disabled={!isLocked && isLoading}
                                      className="px-2.5 py-1.5 border border-outline-variant/30 text-on-surface-variant/80 hover:text-on-surface hover:bg-surface-container disabled:opacity-50 rounded-lg font-bold font-mono text-[10px] transition-all cursor-pointer flex items-center gap-1"
                                    >
                                      {isLocked && <span className="material-symbols-outlined text-[12px]">lock</span>}
                                      {t("duplicates.ignore")}
                                    </button>
                                  </>
                                ) : (
                                  <>
                                    <button
                                      onClick={isLocked ? () => setUpgradeModalOpen(true) : () => handleAction("archive")}
                                      disabled={!isLocked && isLoading}
                                      className={`px-2.5 py-1.5 rounded-lg font-bold font-mono text-[10px] transition-all cursor-pointer flex items-center gap-1.5 ${
                                        isLocked 
                                          ? "bg-surface-container border border-outline-variant/25 text-on-surface-variant/85 hover:bg-surface-container-high" 
                                          : "border border-primary/20 hover:border-primary/40 bg-primary/5 hover:bg-primary/10 text-primary disabled:opacity-50"
                                      }`}
                                    >
                                      {isLocked ? <span className="material-symbols-outlined text-[12px]">lock</span> : (isLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Archive className="w-3.5 h-3.5" />)}
                                      {t("duplicates.moveToArchive")}
                                    </button>
                                    <button
                                      onClick={isLocked ? () => setUpgradeModalOpen(true) : () => handleAction("trash")}
                                      disabled={!isLocked && isLoading}
                                      className={`px-2.5 py-1.5 rounded-lg font-bold font-mono text-[10px] transition-all cursor-pointer flex items-center gap-1.5 ${
                                        isLocked 
                                          ? "bg-surface-container border border-outline-variant/25 text-on-surface-variant/85 hover:bg-surface-container-high" 
                                          : "border border-error/25 hover:border-error/45 bg-error/5 hover:bg-error/10 text-error disabled:opacity-50"
                                      }`}
                                    >
                                      {isLocked ? <span className="material-symbols-outlined text-[12px]">lock</span> : (isLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />)}
                                      {t("duplicates.moveToTrash")}
                                    </button>
                                    {!isRenaming && (
                                      <button
                                        onClick={isLocked ? () => setUpgradeModalOpen(true) : () => {
                                          setRenamingFileId(file.id);
                                          setNewNameMap(prev => ({ ...prev, [file.id]: file.currentName }));
                                        }}
                                        disabled={!isLocked && isLoading}
                                        className="px-2.5 py-1.5 border border-outline-variant/30 text-on-surface-variant/80 hover:text-on-surface hover:bg-surface-container disabled:opacity-50 rounded-lg font-bold font-mono text-[10px] transition-all cursor-pointer flex items-center gap-1"
                                      >
                                        {isLocked ? <span className="material-symbols-outlined text-[12px]">lock</span> : <Edit className="w-3 h-3" />}
                                        {t("duplicates.rename")}
                                      </button>
                                    )}
                                    <button
                                      onClick={isLocked ? () => setUpgradeModalOpen(true) : () => handleAction("ignore")}
                                      disabled={!isLocked && isLoading}
                                      className="px-2.5 py-1.5 border border-outline-variant/30 text-on-surface-variant/80 hover:text-on-surface hover:bg-surface-container disabled:opacity-50 rounded-lg font-bold font-mono text-[10px] transition-all cursor-pointer flex items-center gap-1"
                                    >
                                      {isLocked && <span className="material-symbols-outlined text-[12px]">lock</span>}
                                      {t("duplicates.ignore")}
                                    </button>
                                  </>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Column: Dedicated Duplicate Routing History Log */}
        <div className="space-y-4">
          <div className="border-b border-outline-variant/10 pb-3">
            <h3 className="font-display font-semibold text-base text-on-surface flex items-center gap-2">
              <Undo className="w-4.5 h-4.5 text-primary" />
              {t("duplicates.duplicateRoutingHistory")}
            </h3>
          </div>

          {duplicateActivities.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-10 px-4 text-center bg-surface-container-low/40 rounded-2xl border border-dashed border-outline-variant/30 space-y-2.5 font-mono">
              <div className="w-10 h-10 rounded-full bg-surface-container flex items-center justify-center text-on-surface-variant/60">
                <Undo className="w-5 h-5" />
              </div>
              <div className="space-y-0.5">
                <p className="font-semibold text-xs text-on-surface">{t("duplicates.noDuplicateHistory")}</p>
                <p className="text-[10px] text-on-surface-variant/50 max-w-[200px] mx-auto leading-normal">
                  {t("duplicates.noDuplicateHistoryDesc")}
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-3 max-h-[500px] overflow-y-auto custom-scrollbar pr-1 font-mono text-[11px]">
              {duplicateActivities.map(act => {
                const fileIcon = getFileIconConfig(act.fileName);
                const isProcessing = processingId === act.id;
                const activityError = errorLogs[act.id] || act.errorMessage;

                return (
                  <div 
                     key={act.id} 
                     className="p-3 rounded-xl border border-outline-variant/15 bg-surface-container-low/60 hover:bg-surface-container-low transition-all space-y-2 shadow-xs"
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <span className={`w-5 h-5 rounded flex items-center justify-center flex-shrink-0 border mt-0.5 ${fileIcon.accentColor}`}>
                        <span className={`w-3 h-3 ${fileIcon.colorClass}`}>
                          {fileIcon.icon}
                        </span>
                      </span>
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <span className="text-on-surface font-semibold truncate block" title={act.fileName}>
                          {act.fileName}
                        </span>
                        {act.originalFileName && act.originalFileName !== act.fileName && (
                          <span className="text-[9px] text-on-surface-variant/50 block truncate">
                            {t("organiser.original", { name: act.originalFileName })}
                          </span>
                        )}
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[9px] text-on-surface-variant/60">
                          <span className="font-bold text-primary">{act.ruleName === "Duplicate Trash" ? t("duplicates.movedToRecycleBinShort") : act.ruleName.replace("Duplicate ", "").toUpperCase()}</span>
                          <span>•</span>
                          <span>{new Date(act.timestamp).toLocaleTimeString()}</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-1.5 border-t border-outline-variant/10">
                      <span className="text-[9px] text-on-surface-variant/50 truncate max-w-[140px]" title={act.sourcePath}>
                        Dir: {getFolderBaseName(act.sourcePath)}
                      </span>
                      <button
                        onClick={() => handleUndo(act.id)}
                        disabled={isProcessing || !settings.enableUndo}
                        className="px-2 py-0.5 text-primary hover:text-primary-hover hover:bg-primary/5 border border-primary/20 hover:border-primary/40 disabled:opacity-50 rounded font-bold font-mono text-[9px] cursor-pointer flex items-center gap-0.5 transition-all"
                        title={settings.enableUndo ? t("common.undo") : "Undo features are disabled in Settings."}
                      >
                        {isProcessing ? (
                          <Loader2 className="w-2.5 h-2.5 animate-spin" />
                        ) : (
                          <Undo className="w-2.5 h-2.5" />
                        )}
                        {t("common.undo")}
                      </button>
                    </div>

                    {activityError && (
                      <div className="text-[9px] text-error font-mono p-1.5 px-2 rounded bg-error/5 border border-error/10 mt-1 max-w-full overflow-x-auto whitespace-pre-wrap">
                        Error: {activityError}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
