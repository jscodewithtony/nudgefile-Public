import React, { useState, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { createPortal } from "react-dom";
import { useWorkspace } from "./WorkspaceContext";
import RulesView from "./RulesView";
import {
  Workflow,
  Plus,
  Trash2,
  ToggleLeft,
  ToggleRight,
  Check,
  X as CloseIcon,
  Info,
  Clock,
  CheckCircle,
  XCircle,
  HelpCircle,
  FileSpreadsheet,
  ArrowRight,
  FolderOpen,
  Folder,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  Loader2,
  AlertCircle,
  Undo,
  Search,
  Files,
  Archive,
  FileImage,
  Edit
} from "lucide-react";
import { WorkflowRule, WorkflowActivity } from "../types";
import { getFileIconConfig } from "../utils/fileIcons";

const getFolderBaseName = (fullPath: string) => {
  if (!fullPath) return "";
  const parts = fullPath.split(/[\\/]/).filter(Boolean);
  return parts[parts.length - 1] || fullPath;
};

const getFolderDirName = (fullPath: string) => {
  if (!fullPath) return "";
  const idx = Math.max(fullPath.lastIndexOf("/"), fullPath.lastIndexOf("\\"));
  if (idx === -1) return "";
  return fullPath.substring(0, idx);
};

const getOrganiserRuleSummary = (rule: WorkflowRule, t: any) => {
  const sources = rule.sourceFolderPaths.map(getFolderBaseName).join(", ");
  if (rule.action === "Rename File") {
    return t("organiser.autoRenameIn", { sources, target: rule.targetFolder });
  }
  const dest = getFolderBaseName(rule.targetFolder);
  const actionVerb = rule.action === "Move File" ? t("organiser.actionVerbMoved") : t("organiser.actionVerbCopied");
  return t("organiser.moveCopySummary", { sources, dest, actionVerb });
};

const queueStatusDict: Record<string, {
  processedSuccess: (completed: number) => string;
  failedSpan: (failed: number) => string;
  allProcessedSuccess: (completed: number) => string;
}> = {
  en: {
    processedSuccess: (completed) => `Processed ${completed} file${completed !== 1 ? "s" : ""} successfully. `,
    failedSpan: (failed) => `${failed} file${failed !== 1 ? "s" : ""} failed.`,
    allProcessedSuccess: (completed) => `All ${completed} file${completed !== 1 ? "s" : ""} have been successfully organized and routed.`
  },
  fr: {
    processedSuccess: (completed) => `${completed} fichier${completed !== 1 ? "s" : ""} traité${completed !== 1 ? "s" : ""} avec succès. `,
    failedSpan: (failed) => `${failed} fichier${failed !== 1 ? "s" : ""} a échoué.`,
    allProcessedSuccess: (completed) => `Les ${completed} fichier${completed !== 1 ? "s" : ""} ont été organisés et acheminés avec succès.`
  },
  de: {
    processedSuccess: (completed) => `${completed} Datei${completed !== 1 ? "en" : ""} erfolgreich verarbeitet. `,
    failedSpan: (failed) => `${failed} Datei${failed !== 1 ? "en" : ""} fehlgeschlagen.`,
    allProcessedSuccess: (completed) => `Alle ${completed} Datei${completed !== 1 ? "en" : ""} wurden erfolgreich organisiert und weitergeleitet.`
  },
  es: {
    processedSuccess: (completed) => `${completed} archivo${completed !== 1 ? "s" : ""} procesado${completed !== 1 ? "s" : ""} con éxito. `,
    failedSpan: (failed) => `${failed} archivo${failed !== 1 ? "s" : ""} fallido${failed !== 1 ? "s" : ""}.`,
    allProcessedSuccess: (completed) => `Los ${completed} archivo${completed !== 1 ? "s" : ""} se han organizado y enrutado correctamente.`
  },
  hi: {
    processedSuccess: (completed) => `${completed} फ़ाइल${completed !== 1 ? "ें" : ""} सफलतापूर्वक संसाधित की गईं। `,
    failedSpan: (failed) => `${failed} फ़ाइल${failed !== 1 ? "ें" : ""} विफल रहीं।`,
    allProcessedSuccess: (completed) => `सभी ${completed} फ़ाइल${completed !== 1 ? "ें" : ""} सफलतापूर्वक व्यवस्थित और रूट की गई हैं।`
  },
  ja: {
    processedSuccess: (completed) => `${completed}個のファイルを正常に処理しました。`,
    failedSpan: (failed) => `${failed}個のファイルが失敗しました。`,
    allProcessedSuccess: (completed) => `すべての${completed}個のファイルが整理され、ルーティングされました。`
  },
  zh: {
    processedSuccess: (completed) => `已成功处理 ${completed} 个文件。`,
    failedSpan: (failed) => `${failed} 个文件失败。`,
    allProcessedSuccess: (completed) => `所有 ${completed} 个文件已成功整理和分发。`
  }
};

function QueueProgressCard({
  queue,
  isProcessingQueue,
  clearQueue
}: {
  queue: any[];
  isProcessingQueue: boolean;
  clearQueue: () => void;
}) {
  const { t, i18n } = useTranslation();
  const [isExpanded, setIsExpanded] = useState(false);

  const total = queue.length;
  const completed = queue.filter(item => item.status === "completed").length;
  const failed = queue.filter(item => item.status === "failed").length;
  const processed = completed + failed;
  const remaining = total - processed;
  const percentage = total > 0 ? Math.round((processed / total) * 100) : 0;

  const currentItem = queue.find(item => item.status === "processing");
  const isDone = processed === total;

  const dict = queueStatusDict[i18n.language] || queueStatusDict.en;

  return (
    <div className="p-5 rounded-2xl bg-surface-container-low border border-outline-variant/25 space-y-4 shadow-sm relative overflow-hidden animate-slide-in">
      <div className="absolute top-0 left-0 right-0 h-1 bg-primary/10" />

      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          {isDone ? (
            <CheckCircle className="w-5 h-5 text-emerald-500" />
          ) : (
            <Loader2 className="w-5 h-5 text-primary animate-spin" />
          )}
          <h3 className="font-display font-semibold text-sm text-on-surface">
            {isDone ? t("organiser.queueExecutionCompleted") : t("organiser.processingFileQueue")}
          </h3>
        </div>
        <span className="text-xs font-mono px-2 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/20 font-bold">
          {processed} / {t(total === 1 ? "organiser.countFiles" : "organiser.countFiles_plural", { count: total })}
        </span>
      </div>

      <div className="space-y-2">
        <div className="flex justify-between text-xs font-mono text-on-surface-variant/80">
          <span>{percentage}% {t("organiser.done")}</span>
          <span>{remaining} {remaining === 1 ? t("organiser.countFiles") : t("organiser.countFiles_plural")} {t("organiser.queued")}</span>
        </div>

        <div className="w-full h-2.5 bg-surface-container rounded-full overflow-hidden border border-outline-variant/15">
          <div
            className="h-full bg-primary transition-all duration-500 ease-out"
            style={{ width: `${percentage}%` }}
          />
        </div>
      </div>

      {!isDone && currentItem && (
        <div className="p-3 rounded-xl bg-surface-container/50 border border-outline-variant/10 font-mono text-xs space-y-1">
          <span className="text-[10px] text-on-surface-variant/40 block uppercase font-bold tracking-wide">
            {t("organiser.currentlyProcessing", { action: currentItem.action })}
          </span>
          <p className="font-semibold text-on-surface truncate" title={currentItem.fileName}>
            {currentItem.fileName}
          </p>
          <div className="flex items-center gap-1 text-[10px] text-on-surface-variant/60">
            <span className="truncate">{t("organiser.to", { folder: getFolderBaseName(currentItem.targetPath) })}</span>
          </div>
        </div>
      )}

      {isDone && (
        <div className="flex items-center justify-between p-3.5 rounded-xl bg-primary/5 border border-primary/10">
          <p className="text-[11px] font-mono text-on-surface-variant/80 leading-normal">
            {failed > 0 ? (
              <>{dict.processedSuccess(completed)}<span className="text-error font-bold">{dict.failedSpan(failed)}</span></>
            ) : (
              <>{dict.allProcessedSuccess(completed)}</>
            )}
          </p>
          <button
            onClick={clearQueue}
            className="px-3.5 py-1.5 bg-primary text-on-primary hover:bg-primary/95 font-bold font-mono text-xs rounded-xl shadow-sm transition-all cursor-pointer"
          >
            {t("organiser.dismiss")}
          </button>
        </div>
      )}

      <div className="pt-1 flex items-center justify-between">
        <button
          onClick={() => setIsExpanded(!isExpanded)}
          className="flex items-center gap-1 text-[11px] font-mono font-bold text-on-surface-variant/60 hover:text-on-surface cursor-pointer"
        >
          {isExpanded ? (
            <>
              <ChevronUp className="w-3.5 h-3.5" /> {t("organiser.hideQueue")}
            </>
          ) : (
            <>
              <ChevronDown className="w-3.5 h-3.5" /> {t("organiser.showQueue")}
            </>
          )}
        </button>

        {!isProcessingQueue && !isDone && (
          <button
            onClick={clearQueue}
            className="text-[11px] font-mono font-bold text-error/80 hover:text-error cursor-pointer"
          >
            {t("organiser.clearQueue")}
          </button>
        )}
      </div>

      {isExpanded && (
        <div className="space-y-2 pt-2 border-t border-outline-variant/10 font-mono text-xs max-h-48 overflow-y-auto custom-scrollbar">
          <div className="divide-y divide-outline-variant/5 border border-outline-variant/10 rounded-lg overflow-hidden bg-surface-container-lowest/30">
            {queue.map((item: any) => {
              const fileIcon = getFileIconConfig(item.fileName);
              return (
                <div key={item.id} className="flex items-center justify-between p-2.5 px-3 hover:bg-surface-container-lowest/40 transition-colors">
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <span className={`w-5 h-5 rounded flex items-center justify-center flex-shrink-0 border ${fileIcon.accentColor}`}>
                      <span className={`w-3 h-3 ${fileIcon.colorClass}`}>
                        {fileIcon.icon}
                      </span>
                    </span>
                    <div className="min-w-0 flex-1">
                      <span className="text-on-surface text-[11px] truncate block" title={item.fileName}>
                        {item.fileName}
                      </span>
                      <span className="text-[9px] text-on-surface-variant/40 block">
                        {item.action}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0 pl-3">
                    {item.status === "queued" && (
                      <span className="text-on-surface-variant/50 text-[9px] font-bold">{t("organiser.queued")}</span>
                    )}
                    {item.status === "processing" && (
                      <span className="text-primary text-[9px] font-bold flex items-center gap-1">
                        <Loader2 className="w-2.5 h-2.5 animate-spin" /> {t("organiser.running")}
                      </span>
                    )}
                    {item.status === "completed" && (
                      <span className="text-emerald-500 text-[9px] font-bold flex items-center gap-0.5">
                        <Check className="w-3 h-3" /> {t("organiser.done")}
                      </span>
                    )}
                    {item.status === "failed" && (
                      <span className="text-error text-[9px] font-bold" title={item.errorMessage}>{t("organiser.failed")}</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

export default function FileOrganiserView() {
  const { t } = useTranslation();
  const {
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
    isPro,
    setUpgradeModalOpen,
    addNotification,
    settings,
    activeTab,
    setActiveTab
  } = useWorkspace();



  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingRuleId, setEditingRuleId] = useState<string | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [editingRule, setEditingRule] = useState<WorkflowRule | null>(null);
  const [activeSubTab, setActiveSubTab] = useState<"organiser" | "rules">(activeTab === "rules" ? "rules" : "organiser");
  const [showRulesCreate, setShowRulesCreate] = useState(false);

  useEffect(() => {
    if (activeTab === "rules" && activeSubTab !== "rules") {
      setActiveSubTab("rules");
    } else if (activeTab === "organiser" && activeSubTab !== "organiser") {
      setActiveSubTab("organiser");
    }
  }, [activeTab]);

  useEffect(() => {
    if (isModalOpen) {
      document.body.classList.add("overflow-hidden");
    } else {
      document.body.classList.remove("overflow-hidden");
    }
    return () => {
      document.body.classList.remove("overflow-hidden");
    };
  }, [isModalOpen]);

  const [historySearchQuery, setHistorySearchQuery] = useState("");
  const [visibleBatchesCount, setVisibleBatchesCount] = useState(5);
  const [expandedBatches, setExpandedBatches] = useState<Record<string, boolean>>({});
  const [visibleFilesInBatch, setVisibleFilesInBatch] = useState<Record<string, number>>({});
  const [isConfirmingClear, setIsConfirmingClear] = useState(false);
  const [ruleName, setRuleName] = useState("");
  const [sourceFolderPaths, setSourceFolderPaths] = useState<string[]>([]);
  const [selectedFileType, setSelectedFileType] = useState<WorkflowRule["fileType"]>("All Files");
  const [ruleAction, setRuleAction] = useState<WorkflowRule["action"]>("Move File");
  const [targetFolder, setTargetFolder] = useState("");
  const [approvalRequired, setApprovalRequired] = useState(true);

  const resetForm = () => {
    setRuleName("");
    setSourceFolderPaths([]);
    setSelectedFileType("All Files");
    setRuleAction("Move File");
    setTargetFolder("");
    setApprovalRequired(true);
    setEditingRuleId(null);
    setIsEditing(false);
    setEditingRule(null);
  };

  const handleEditRule = (rule: WorkflowRule) => {
    setEditingRuleId(rule.id);
    setIsEditing(true);
    setEditingRule(rule);
    setRuleName(rule.name);
    setSourceFolderPaths(rule.sourceFolderPaths);
    setSelectedFileType(rule.fileType);
    setRuleAction(rule.action);
    setTargetFolder(rule.targetFolder);
    setApprovalRequired(rule.approvalRequired);
    setIsModalOpen(true);
  };
  const isInvalidRule = (ruleAction === "Move File" || ruleAction === "Copy File") && 
    sourceFolderPaths.some(srcPath => {
      const normSrc = srcPath.replace(/[\\/]+/g, "/").replace(/\/$/, "").toLowerCase().trim();
      const normDst = targetFolder.replace(/[\\/]+/g, "/").replace(/\/$/, "").toLowerCase().trim();
      return normSrc === normDst && normSrc !== "";
    });

  // Loading states for execute buttons
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [errorLogs, setErrorLogs] = useState<Record<string, string>>({});

  const handleNewRuleClick = () => {
    if (activeSubTab === "organiser") {
      if (!isPro && workflowRules.length >= 5) {
        addNotification("Rule limit reached! Upgrade to Nudgefile Pro to create unlimited rules.");
        setUpgradeModalOpen(true);
      } else {
        setIsModalOpen(true);
      }
    } else {
      setShowRulesCreate(prev => !prev);
    }
  };

  // Trigger Native Multi-Folder dialog
  const handleSelectSourceFolders = async () => {
    const selectFoldersFn = (window as any).electronAPI?.selectFolders;
    if (selectFoldersFn) {
      const paths = await selectFoldersFn();
      if (paths && Array.isArray(paths)) {
        // Filter out duplicates
        const unique = paths.filter(p => !sourceFolderPaths.includes(p));
        setSourceFolderPaths([...sourceFolderPaths, ...unique]);
      }
    } else {
      // Browser preview fallback
      const pathInput = prompt("Enter source folder path to monitor:");
      if (pathInput && pathInput.trim()) {
        const cleanPath = pathInput.trim();
        if (!sourceFolderPaths.includes(cleanPath)) {
          setSourceFolderPaths([...sourceFolderPaths, cleanPath]);
        }
      }
    }
  };

  // Trigger Native Single-Folder target dialog
  const handleSelectTargetFolder = async () => {
    const selectFolderFn = (window as any).electronAPI?.selectFolder;
    if (selectFolderFn) {
      const path = await selectFolderFn();
      if (path) {
        setTargetFolder(path);
      }
    } else {
      // Browser preview fallback
      const pathInput = prompt("Enter target folder path:");
      if (pathInput && pathInput.trim()) {
        setTargetFolder(pathInput.trim());
      }
    }
  };

  const handleRemoveSourcePath = (indexToRemove: number) => {
    setSourceFolderPaths(prev => prev.filter((_, idx) => idx !== indexToRemove));
  };

    const handleCreateRule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ruleName.trim()) return;
    if (sourceFolderPaths.length === 0) {
      alert("Please select at least one source folder path.");
      return;
    }
    if (!targetFolder.trim()) return;

    if (!isEditing && !isPro && workflowRules.length >= 5) {
      addNotification("Rule limit reached! Upgrade to Nudgefile Pro to create unlimited rules.");
      setUpgradeModalOpen(true);
      return;
    }

    if (isInvalidRule) {
      addNotification("Error: Source and target folders cannot be the same.");
      return;
    }

    try {
      await addWorkflowRule({
        ...editingRule,
        id: editingRuleId || undefined,
        name: ruleName,
        sourceFolderPaths: sourceFolderPaths,
        fileType: selectedFileType,
        action: ruleAction,
        targetFolder: targetFolder,
        approvalRequired: approvalRequired,
        isActive: isEditing ? (editingRule?.isActive ?? true) : true
      });

      // Reset fields
      setRuleName("");
      setSourceFolderPaths([]);
      setSelectedFileType("All Files");
      setRuleAction("Move File");
      setTargetFolder("");
      setApprovalRequired(true);
      setIsModalOpen(false);
    } catch (err: any) {
      // Handled by Context notifications
    }
  };

  const handleApprove = async (id: string) => {
    setProcessingId(id);
    // Clear old errors for this run
    setErrorLogs(prev => {
      const copy = { ...prev };
      delete copy[id];
      return copy;
    });

    try {
      await approveWorkflowActivity(id);
    } catch (err: any) {
      setErrorLogs(prev => ({
        ...prev,
        [id]: err.message || "Failed to execute filesystem operation."
      }));
    } finally {
      setProcessingId(null);
    }
  };

  const handleUndo = async (id: string) => {
    setProcessingId(id);
    setErrorLogs(prev => {
      const copy = { ...prev };
      delete copy[id];
      return copy;
    });

    try {
      await undoWorkflowActivity(id);
    } catch (err: any) {
      setErrorLogs(prev => ({
        ...prev,
        [id]: err.message || "Failed to execute undo action."
      }));
    } finally {
      setProcessingId(null);
    }
  };

  const getFolderBaseName = (fullPath: string) => {
    if (!fullPath) return "";
    const parts = fullPath.split(/[\\/]/).filter(Boolean);
    return parts[parts.length - 1] || fullPath;
  };

  const getFolderDirName = (fullPath: string) => {
    if (!fullPath) return "";
    const idx = Math.max(fullPath.lastIndexOf("/"), fullPath.lastIndexOf("\\"));
    if (idx === -1) return "";
    return fullPath.substring(0, idx);
  };

  // Filter lists
  const foActivity = workflowActivity.filter(a => a.id.startsWith("wfa-") || a.id.startsWith("group-") || !a.id.startsWith("re-"));
  
  const pendingApprovals = foActivity.filter(a => {
    if (a.status !== "pending") return false;
    const rule = workflowRules.find(r => r.name === a.ruleName);
    if (!rule || !rule.isActive) return false;
    return rule.sourceFolderPaths.some(p => {
      try {
        const normP = p.replace(/[\\/]/g, "/").toLowerCase().trim();
        const normAct = a.sourcePath.replace(/[\\/]/g, "/").toLowerCase().trim();
        return normP === normAct;
      } catch {
        return false;
      }
    });
  });
  const completedActivity = foActivity.filter(
    a => a.status !== "pending" && !(a.ruleName && a.ruleName.startsWith("Duplicate "))
  );

  const toggleBatchExpanded = (batchId: string) => {
    setExpandedBatches(prev => ({
      ...prev,
      [batchId]: !prev[batchId]
    }));
  };

  const handleLoadMoreFilesInBatch = (batchId: string) => {
    setVisibleFilesInBatch(prev => ({
      ...prev,
      [batchId]: (prev[batchId] || 10) + 25
    }));
  };

  const handleUndoBatch = async (batch: any) => {
    setProcessingId(batch.id);
    try {
      if (batch.isLegacy) {
        const ids = batch.activities
          .filter((a: any) => ["moved", "copied", "renamed"].includes(a.status))
          .map((a: any) => a.id);
        await undoWorkflowActivityBatch("", ids);
      } else {
        await undoWorkflowActivityBatch(batch.id);
      }
    } catch (err) {
      console.error("Batch undo error:", err);
    } finally {
      setProcessingId(null);
    }
  };

  // Filter and group completed activities into batches
  const filteredActivity = completedActivity.filter(a => {
    if (!historySearchQuery.trim()) return true;
    const q = historySearchQuery.toLowerCase().trim();
    return (
      a.fileName.toLowerCase().includes(q) ||
      a.ruleName.toLowerCase().includes(q) ||
      a.sourcePath.toLowerCase().includes(q) ||
      a.targetPath.toLowerCase().includes(q) ||
      (a.originalFileName && a.originalFileName.toLowerCase().includes(q))
    );
  });

  const batches: {
    id: string;
    isLegacy: boolean;
    ruleName: string;
    action: "Move File" | "Copy File" | "Rename File";
    timestamp: Date;
    sourcePath: string;
    targetPath: string;
    activities: WorkflowActivity[];
  }[] = [];

  const sortedActivity = [...filteredActivity].sort(
    (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
  );

  for (const act of sortedActivity) {
    if (act.batchId) {
      let existing = batches.find(b => b.id === act.batchId);
      if (!existing) {
        existing = {
          id: act.batchId,
          isLegacy: false,
          ruleName: act.ruleName,
          action: act.action,
          timestamp: new Date(act.timestamp),
          sourcePath: act.sourcePath,
          targetPath: act.targetPath,
          activities: []
        };
        batches.push(existing);
      }
      existing.activities.push(act);
      if (new Date(act.timestamp).getTime() > existing.timestamp.getTime()) {
        existing.timestamp = new Date(act.timestamp);
      }
    } else {
      const actTime = new Date(act.timestamp).getTime();
      const match = batches.find(b =>
        b.isLegacy &&
        b.ruleName === act.ruleName &&
        b.action === act.action &&
        b.sourcePath === act.sourcePath &&
        b.targetPath === act.targetPath &&
        Math.abs(b.timestamp.getTime() - actTime) <= 30000
      );

      if (match) {
        match.activities.push(act);
        if (actTime > match.timestamp.getTime()) {
          match.timestamp = new Date(act.timestamp);
        }
      } else {
        const newBatchId = `legacy-${act.id}`;
        batches.push({
          id: newBatchId,
          isLegacy: true,
          ruleName: act.ruleName,
          action: act.action,
          timestamp: new Date(act.timestamp),
          sourcePath: act.sourcePath,
          targetPath: act.targetPath,
          activities: [act]
        });
      }
    }
  }

  // Sort batches by timestamp descending
  batches.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());

  const activeRulesCount = workflowRules.filter(r => r.isActive).length;
  const executedActionsCount = foActivity.filter(a => ["moved", "copied", "renamed"].includes(a.status)).length;
  const pendingActionsCount = pendingApprovals.length;

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

      {/* Center Dashboard Area - Full width feed */}
      <div className="lg:col-span-2 space-y-6">

        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-outline-variant/10 pb-6">
          <div className="space-y-1">
            <h2 className="font-display font-semibold text-2xl text-on-surface">{t("organiser.title")}</h2>
            <p className="text-xs text-on-surface-variant/60 font-mono">
              {t("organiser.subtitle")}
            </p>
          </div>

          <button
            id="tutorial-create-workflow-btn"
            onClick={handleNewRuleClick}
            className="flex items-center gap-1.5 px-4 py-2 bg-primary text-on-primary hover:bg-primary/95 font-bold font-mono text-xs rounded-xl shadow-sm hover:shadow transition-all cursor-pointer flex-shrink-0 self-start sm:self-center"
          >
            <Plus className="w-4 h-4" />
            {activeSubTab === "rules" && showRulesCreate ? t("organiser.closePanel") : t("organiser.newRule")}
          </button>
        </div>

        {/* Lightweight Sub-tabs Switcher */}
        <div className="flex items-center gap-6 border-b border-outline-variant/15 pb-2">
          <button
            onClick={() => { setActiveSubTab("organiser"); setActiveTab("organiser"); }}
            className={`flex items-center gap-2 pb-3 text-sm font-medium font-mono transition-all cursor-pointer border-b-2 -mb-[10px] ${
              activeSubTab === "organiser"
                ? "border-primary text-on-surface"
                : "border-transparent text-on-surface-variant/60 hover:text-on-surface"
            }`}
          >
            <FolderOpen className="w-4 h-4" />
            {t("organiser.fileOrganiser")}
          </button>
          <button
            onClick={() => { setActiveSubTab("rules"); setActiveTab("rules"); }}
            className={`flex items-center gap-2 pb-3 text-sm font-medium font-mono transition-all cursor-pointer border-b-2 -mb-[10px] ${
              activeSubTab === "rules"
                ? "border-primary text-on-surface"
                : "border-transparent text-on-surface-variant/60 hover:text-on-surface"
            }`}
          >
            <Workflow className="w-4 h-4" />
            {t("organiser.rulesEngine")}
          </button>
        </div>

        {activeSubTab === "organiser" ? (
          <>
            {/* Queue Progress Card */}
            {queue.length > 0 && (
              <QueueProgressCard
                queue={queue}
                isProcessingQueue={isProcessingQueue}
                clearQueue={clearQueue}
              />
            )}

            {/* Section 1: Active Rules List */}
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-display font-semibold text-sm uppercase tracking-wider text-on-surface/80">{t("organiser.activeRules")}</h3>
                <span className="text-xs font-mono px-2 py-0.5 rounded-full bg-surface-container border border-outline-variant/15 text-on-surface-variant/60">
                  {t(workflowRules.length === 1 ? "organiser.ruleLimitCount" : "organiser.ruleLimitCount_plural", { count: workflowRules.length })}
                </span>
              </div>

              {workflowRules.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16 px-4 text-center bg-surface-container-low/40 rounded-2xl border border-dashed border-outline-variant/30 space-y-4">
                  <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center text-primary">
                    <Workflow className="w-6 h-6 animate-pulse" />
                  </div>
                  <div className="space-y-1">
                    <h4 className="font-semibold text-sm text-on-surface">{t("organiser.noWorkflowRulesYet")}</h4>
                    <p className="text-xs text-on-surface-variant/60 max-w-md mx-auto">
                      {t("organiser.noWorkflowRulesDesc")}
                    </p>
                  </div>
                  <button
                    onClick={handleNewRuleClick}
                    className="flex items-center gap-1.5 px-4 py-2 bg-primary text-on-primary hover:bg-primary/95 font-bold font-mono text-xs rounded-xl shadow-sm hover:shadow transition-all cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    {t("organiser.createAutomationRule")}
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  {workflowRules.map(rule => (
                    <div
                       key={rule.id}
                      className={`p-3.5 px-4.5 rounded-xl border flex flex-col md:flex-row md:items-center justify-between gap-4 transition-all duration-150 ${
                        rule.isActive
                          ? "bg-surface-container-low border-outline-variant/20 shadow-sm"
                          : "bg-surface-container-low/30 border-outline-variant/10 opacity-55"
                      }`}
                    >
                      <div className="space-y-1.5 min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <h4 className="font-sans text-xs font-semibold text-on-surface">{rule.name}</h4>
                          
                          {/* File Type Tag */}
                          <span className="text-[9px] font-mono bg-surface-container-high/40 px-1.5 py-0.5 rounded text-on-surface-variant/75 border border-outline-variant/10">
                            {rule.fileType}
                          </span>

                          {/* Approval/Auto Tag */}
                          <span className={`text-[9px] font-mono px-1.5 py-0.5 rounded border ${
                            rule.approvalRequired 
                              ? "bg-amber-500/5 text-amber-600/90 border-amber-500/10"
                              : "bg-green-500/5 text-green-600/90 border-green-500/10"
                          }`}>
                            {rule.approvalRequired ? t("organiser.approve") : t("organiser.auto")}
                          </span>
                        </div>

                        <p className="text-[11px] font-mono text-on-surface-variant/70 leading-normal">
                          {getOrganiserRuleSummary(rule, t)}
                        </p>
                      </div>

                      <div className="flex items-center justify-end gap-2 pt-2 md:pt-0 border-t md:border-t-0 border-outline-variant/10">
                        <button
                          onClick={() => toggleWorkflowRule(rule.id)}
                          className="p-1 rounded hover:bg-surface-container text-on-surface-variant/70 hover:text-on-surface transition-all cursor-pointer"
                          title={rule.isActive ? t("organiser.deactivateRule") : t("organiser.activateRule")}
                        >
                          {rule.isActive ? (
                            <ToggleRight className="w-7 h-7 text-primary" />
                          ) : (
                            <ToggleLeft className="w-7 h-7 text-on-surface-variant/30" />
                          )}
                        </button>

                        <button
                          onClick={() => deleteWorkflowRule(rule.id)}
                          className="p-1.5 rounded-lg text-on-surface-variant/50 hover:text-error hover:bg-error/5 transition-all cursor-pointer"
                          title={t("organiser.deleteRule")}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                  {/* Inline upgrade prompt when rules >= 5 */}
                  {!isPro && workflowRules.length >= 5 && (
                    <div className="p-4.5 rounded-xl border border-amber-500/20 bg-amber-500/5 font-mono text-[11px] flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs animate-slide-in">
                      <div className="flex items-start gap-2.5">
                        <span className="material-symbols-outlined text-[18px] text-amber-600 dark:text-amber-500 flex-shrink-0 mt-0.5 animate-pulse">crown</span>
                        <div>
                          <span className="font-bold text-on-surface block">{t("organiser.ruleLimitTitle")}</span>
                          <span className="text-on-surface-variant/70 text-[10px]">{t("organiser.ruleLimitDesc")}</span>
                        </div>
                      </div>
                      <button
                        onClick={() => setUpgradeModalOpen(true)}
                        className="px-3.5 py-1.5 bg-amber-500 hover:bg-amber-500/90 text-on-primary font-bold rounded-lg cursor-pointer self-start sm:self-center transition-colors text-[10px] shadow-xs"
                      >
                        {t("organiser.unlockPro")}
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Section 2: Pending Approvals Feed */}
            <div className="space-y-4 pt-4">
              <div className="flex items-center justify-between">
                <h3 className="font-display font-semibold text-sm uppercase tracking-wider text-on-surface/80">{t("organiser.pendingApprovals")}</h3>
                <div className="flex items-center gap-2">
                  {pendingApprovals.length > 0 && (
                    <button
                      onClick={() => addToQueue(pendingApprovals.map(a => a.id))}
                      disabled={isProcessingQueue}
                      className="flex items-center gap-1 px-3 py-1 bg-emerald-500 hover:bg-emerald-500/95 disabled:bg-emerald-500/50 text-on-primary rounded-xl font-bold font-mono text-[10px] transition-all cursor-pointer shadow-sm shadow-emerald-500/10"
                    >
                      <Check className="w-3 h-3" />
                      {t("organiser.approveAll")}
                    </button>
                  )}
                  <span className="text-xs font-mono px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/20 font-bold">
                    {t(pendingApprovals.length === 1 ? "organiser.pendingCount" : "organiser.pendingCount_plural", { count: pendingApprovals.length })}
                  </span>
                </div>
              </div>

              {pendingApprovals.length === 0 ? (
                <div className="flex items-center gap-2.5 p-4 rounded-xl border border-outline-variant/10 bg-surface-container-low/20 animate-fade-in">
                  <CheckCircle className="w-4 h-4 text-emerald-500 flex-shrink-0" />
                  <span className="text-[11px] font-mono text-on-surface-variant/65">
                    {t("organiser.noPendingApprovals")}
                  </span>
                </div>
              ) : (
                <div className="space-y-3">
                  {pendingApprovals.map(act => {
                    const iconConfig = getFileIconConfig(act.fileName);
                    const isProcessing = processingId === act.id;
                    const fileError = errorLogs[act.id] || act.errorMessage;

                    return (
                      <div
                        key={act.id}
                        className="p-3.5 rounded-xl border border-outline-variant/20 bg-surface-container-low/70 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:border-outline-variant/35 transition-all"
                      >
                        {/* Left Details */}
                        <div className="flex items-start gap-3 min-w-0 flex-1">
                          <div className={`w-8 h-8 rounded-lg border flex items-center justify-center flex-shrink-0 mt-0.5 ${iconConfig.accentColor}`}>
                            <span className={`w-4.5 h-4.5 ${iconConfig.colorClass}`}>
                              {iconConfig.icon}
                            </span>
                          </div>
                          <div className="min-w-0 space-y-1 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="font-semibold text-xs text-on-surface truncate max-w-xs sm:max-w-md font-mono" title={act.fileName}>
                                {act.fileName}
                              </p>
                              <span className="text-[9px] font-mono px-2 py-0.5 rounded bg-surface-container border border-outline-variant/10 text-on-surface-variant/60">
                                {act.ruleName}
                              </span>
                            </div>

                            {/* File routing explanation */}
                            <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono text-on-surface-variant/70">
                              <span className="text-on-surface-variant/40">{t("organiser.from", "From:")}</span>
                              <span className="text-on-surface font-semibold max-w-[120px] truncate" title={act.sourcePath}>
                                {getFolderBaseName(act.sourcePath)}
                              </span>

                              <ChevronRight className="w-3 h-3 text-on-surface-variant/40" />

                              <span className="text-on-surface-variant/40">{t("common.action")}: {act.action}</span>

                              {act.action !== "Rename File" && (
                                <>
                                  <Folder className="w-3 h-3 text-secondary/70" />
                                  <span className="text-secondary font-bold max-w-[120px] truncate" title={act.targetPath}>
                                    {getFolderBaseName(act.targetPath)}
                                  </span>
                                </>
                              )}
                              {act.action === "Rename File" && (
                                <span className="px-1.5 py-0.5 rounded bg-purple-500/10 border border-purple-500/10 text-purple-700 dark:text-purple-400 font-bold">
                                  {act.targetPath}
                                </span>
                              )}
                            </div>

                            {/* Error log details */}
                            {fileError && (
                              <div className="flex items-start gap-1.5 p-2 rounded-lg bg-error/5 border border-error/15 text-[10px] text-error font-mono mt-2">
                                <AlertCircle className="w-3.5 h-3.5 mt-0.5 flex-shrink-0" />
                                <p>{fileError}</p>
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Right action control buttons */}
                        <div className="flex items-center gap-2 flex-shrink-0 sm:self-center">
                          <button
                            onClick={() => rejectWorkflowActivity(act.id)}
                            disabled={isProcessing}
                            className="px-3 py-1.5 border border-outline-variant/30 text-on-surface-variant/80 hover:text-error hover:bg-error/5 hover:border-error/25 disabled:opacity-50 rounded-xl font-bold font-mono text-[10px] transition-all cursor-pointer flex items-center gap-1"
                            title={t("organiser.ignoreTooltip", "Ignore Routing Suggestion")}
                          >
                            <CloseIcon className="w-3 h-3" />
                            {t("duplicates.ignore")}
                          </button>
                          <button
                            onClick={() => handleApprove(act.id)}
                            disabled={isProcessing}
                            className="px-3 py-1.5 bg-primary hover:bg-primary/90 text-on-primary disabled:bg-primary/50 rounded-xl font-bold font-mono text-[10px] transition-all cursor-pointer flex items-center gap-1 shadow-sm"
                            title={t("organiser.approveTooltip", "Execute Filesystem Routing")}
                          >
                            {isProcessing ? (
                              <Loader2 className="w-3 h-3 animate-spin" />
                            ) : (
                              <Check className="w-3 h-3" />
                            )}
                            {isProcessing ? t("common.loading") : t("organiser.approve")}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Section 3: Routing Logs Timeline */}
            <div className="space-y-4 pt-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-outline-variant/5 pb-2">
                <h3 className="font-display font-semibold text-sm uppercase tracking-wider text-on-surface/80">{t("organiser.routingHistory")}</h3>

                <div className="flex items-center gap-2 w-full sm:w-auto">
                  {/* Clear History Button */}
                  {batches.length > 0 && (
                    <div className="relative flex-shrink-0">
                      {!isConfirmingClear ? (
                        <button
                          onClick={() => setIsConfirmingClear(true)}
                          className="flex items-center gap-1.5 px-3 py-1.5 border border-error/20 hover:border-error/45 bg-error/5 hover:bg-error/10 text-error hover:text-error-hover font-bold font-mono text-xs rounded-xl transition-all cursor-pointer shadow-sm"
                          title="Clear completed routing logs"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          {t("organiser.clear")}
                        </button>
                      ) : (
                        <div className="flex items-center gap-1 bg-surface-container-low border border-outline-variant/20 rounded-xl p-1 shadow-md">
                          <span className="text-[10px] font-semibold text-on-surface-variant/80 px-2 font-mono">
                            {t("organiser.confirmClear")}
                          </span>
                          <button
                            onClick={async () => {
                              await clearWorkflowActivityHistory();
                              setIsConfirmingClear(false);
                            }}
                            className="px-2 py-1 bg-error hover:bg-error/95 text-on-error font-bold font-mono text-[10px] rounded-lg transition-all cursor-pointer"
                          >
                            {t("organiser.yes")}
                          </button>
                          <button
                            onClick={() => setIsConfirmingClear(false)}
                            className="px-2 py-1 border border-outline-variant/25 hover:bg-surface-container-high text-on-surface font-bold font-mono text-[10px] rounded-lg transition-all cursor-pointer"
                          >
                            {t("organiser.no")}
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Glassmorphic Search Input */}
                  <div className="relative w-full sm:max-w-xs">
                    <input
                      type="text"
                      value={historySearchQuery}
                      onChange={e => setHistorySearchQuery(e.target.value)}
                      placeholder={t("organiser.searchHistory")}
                      className="w-full pl-9 pr-4 py-1.5 border border-outline-variant/20 hover:border-outline-variant/35 rounded-xl bg-surface-container-low text-on-surface focus:outline-none focus:ring-1 focus:ring-primary focus:border-transparent font-mono text-xs placeholder:text-on-surface-variant/40"
                    />
                    <Search className="w-3.5 h-3.5 text-on-surface-variant/40 absolute left-3 top-2.5" />
                  </div>
                </div>
              </div>

              {batches.length === 0 ? (
                <div className="flex items-center gap-2.5 p-4 rounded-xl border border-outline-variant/10 bg-surface-container-low/20 animate-fade-in">
                  <Clock className="w-4 h-4 text-on-surface-variant/40 flex-shrink-0" />
                  <span className="text-[11px] font-mono text-on-surface-variant/65">
                    {historySearchQuery ? t("organiser.noMatchingRecords") : t("organiser.noLogsRecorded")}
                  </span>
                </div>
              ) : (
                <div className="space-y-4">
                  {batches.slice(0, visibleBatchesCount).map(batch => {
                    const isExpanded = !!expandedBatches[batch.id];
                    const visibleFilesLimit = visibleFilesInBatch[batch.id] || 10;
                    const visibleFiles = batch.activities.slice(0, visibleFilesLimit);
                    const hasUndoableActivities = batch.activities.some(act =>
                      ["moved", "copied", "renamed"].includes(act.status)
                    );

                    // Compute overall batch status/badge colors
                    const hasFailures = batch.activities.some(act => act.status === "failed");
                    const hasIgnored = batch.activities.some(act => act.status === "ignored");

                    let statusBadge = null;
                    if (hasFailures) {
                      statusBadge = (
                        <span className="px-2 py-0.5 rounded bg-error/10 border border-error/20 text-error text-[9px] font-bold font-mono">
                          {t("organiser.failed").toUpperCase()} ITEMS
                        </span>
                      );
                    } else if (hasIgnored) {
                      statusBadge = (
                        <span className="px-2 py-0.5 rounded bg-surface-container border border-outline-variant/10 text-on-surface-variant/40 text-[9px] font-bold font-mono">
                          {t("duplicates.ignore").toUpperCase()} ITEMS
                        </span>
                      );
                    }

                    return (
                      <div
                        key={batch.id}
                        className="p-3.5 rounded-xl border border-outline-variant/20 bg-surface-container-low/70 space-y-3 hover:border-outline-variant/35 transition-all"
                      >
                        {/* Batch Card Header */}
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-1">
                          <div className="flex items-start gap-3 min-w-0">
                            <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center text-primary flex-shrink-0 mt-0.5">
                              <Files className="w-4 h-4" />
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <h4 className="font-semibold text-xs text-on-surface font-mono">
                                  {batch.ruleName === "Duplicate Trash" ? (
                                    <>{t("organiser.movedToRecycleBin_plural", { count: batch.activities.length })}</>
                                  ) : (
                                    <>{t(batch.action === "Move File" ? "organiser.actionVerbMoved" : batch.action === "Copy File" ? "organiser.actionVerbCopied" : "organiser.actionVerbRenamed")}{" "}{t(batch.activities.length === 1 ? "organiser.countFiles" : "organiser.countFiles_plural", { count: batch.activities.length })}</>
                                  )}
                                </h4>
                                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-surface-container border border-outline-variant/10 text-on-surface-variant/60">
                                  {batch.ruleName}
                                </span>
                                {statusBadge}
                              </div>
                              <p className="text-[10px] text-on-surface-variant/60 font-mono mt-0.5 truncate max-w-xs sm:max-w-md font-semibold">
                                {batch.ruleName === "Duplicate Trash" ? (
                                  <>
                                    {t("organiser.locationRecycleBin")}
                                  </>
                                ) : batch.action !== "Rename File" ? (
                                  <>
                                    {t("organiser.toLabel", { folder: getFolderBaseName(batch.targetPath) })}
                                  </>
                                ) : (
                                  <>
                                    {t("organiser.patternLabel", { pattern: batch.targetPath })}
                                  </>
                                )}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-3 self-end sm:self-center">
                            <span className="text-[10px] text-on-surface-variant/40 font-mono">
                              {new Date(batch.timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                            </span>
                            {/* Undo All Button */}
                            {hasUndoableActivities && (
                              <button
                                onClick={() => handleUndoBatch(batch)}
                                disabled={processingId === batch.id || !settings.enableUndo}
                                className="px-2.5 py-1 bg-primary/10 hover:bg-primary/15 text-primary border border-primary/20 hover:border-primary/30 disabled:opacity-50 rounded-lg font-bold font-mono text-[9px] transition-all cursor-pointer flex items-center gap-1"
                                title={settings.enableUndo ? "Undo all operations in this batch" : "Undo features are disabled in Settings."}
                              >
                                {processingId === batch.id ? (
                                  <Loader2 className="w-2.5 h-2.5 animate-spin" />
                                ) : (
                                  <Undo className="w-2.5 h-2.5" />
                                )}
                                {t("organiser.undoAll")}
                              </button>
                            )}
                            <button
                              onClick={() => toggleBatchExpanded(batch.id)}
                              className="p-1 rounded hover:bg-surface-container text-on-surface-variant hover:text-on-surface transition-all cursor-pointer"
                              title={isExpanded ? t("organiser.collapseFileList") : t("organiser.expandFileList")}
                            >
                              {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                            </button>
                          </div>
                        </div>

                        {/* Batch Expanded List */}
                        {isExpanded && (
                          <div className="space-y-2 pt-2 border-t border-outline-variant/10 font-mono text-xs">
                            <div className="text-[9px] text-on-surface-variant/40 uppercase tracking-wider font-bold">
                              {t("organiser.filesInBatch")}
                            </div>
                            <div className="divide-y divide-outline-variant/5 border border-outline-variant/10 rounded-lg overflow-hidden bg-surface-container-lowest/30">
                              {visibleFiles.map(act => {
                                const fileIcon = getFileIconConfig(act.fileName);
                                const isFileProcessing = processingId === act.id;
                                const fileError = errorLogs[act.id] || act.errorMessage;
                                return (
                                  <div
                                    key={act.id}
                                    className="flex flex-col p-2.5 px-3 gap-1 hover:bg-surface-container-lowest/40 transition-colors"
                                  >
                                    <div className="flex items-center justify-between gap-3">
                                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
                                        <span className={`w-5 h-5 rounded flex items-center justify-center flex-shrink-0 border ${fileIcon.accentColor}`}>
                                          <span className={`w-3 h-3 ${fileIcon.colorClass}`}>
                                            {fileIcon.icon}
                                          </span>
                                        </span>
                                        <div className="min-w-0 flex-1">
                                          <span className="text-on-surface text-[11px] truncate block" title={act.fileName}>
                                            {act.fileName}
                                          </span>
                                          {act.originalFileName && act.originalFileName !== act.fileName && (
                                            <span className="text-[9px] text-on-surface-variant/40 block truncate">
                                              {t("organiser.original", { name: act.originalFileName })}
                                            </span>
                                          )}
                                        </div>
                                      </div>
                                      <div className="flex items-center gap-2 flex-shrink-0">
                                        {["moved", "copied", "renamed"].includes(act.status) && (
                                          <button
                                            onClick={() => handleUndo(act.id)}
                                            disabled={processingId === act.id || !settings.enableUndo}
                                            className="px-2 py-0.5 text-primary hover:text-primary-hover border border-outline-variant/20 hover:border-primary/30 rounded font-bold font-mono text-[9px] cursor-pointer flex items-center gap-0.5 transition-all"
                                            title={settings.enableUndo ? "Undo this action only" : "Undo features are disabled in Settings."}
                                          >
                                            {isFileProcessing ? (
                                              <Loader2 className="w-2.5 h-2.5 animate-spin" />
                                            ) : (
                                              <Undo className="w-2.5 h-2.5" />
                                            )}
                                            {t("organiser.undo")}
                                          </button>
                                        )}
                                        {act.status === "failed" && (
                                          <span className="text-error text-[9px] font-bold">{t("organiser.failed").toUpperCase()}</span>
                                        )}
                                        {act.status === "ignored" && (
                                          <span className="text-on-surface-variant/40 text-[9px] font-semibold">{t("duplicates.ignore").toUpperCase()}</span>
                                        )}
                                      </div>
                                    </div>
                                    {fileError && (
                                      <div className="text-[9px] text-error font-mono p-1.5 px-2 rounded bg-error/5 border border-error/10 mt-1 max-w-full overflow-x-auto whitespace-pre-wrap">
                                        Error: {fileError}
                                      </div>
                                    )}
                                  </div>
                                );
                              })}
                            </div>

                            {/* Inner pagination: Load More Files */}
                            {batch.activities.length > visibleFilesLimit && (
                              <div className="flex justify-center pt-1.5">
                                <button
                                  onClick={() => handleLoadMoreFilesInBatch(batch.id)}
                                  className="text-[10px] text-primary hover:underline font-bold cursor-pointer"
                                >
                                  {t("organiser.loadMoreFiles", { count: batch.activities.length - visibleFilesLimit })}
                                </button>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}

                  {/* Global pagination: Load More Batches */}
                  {batches.length > visibleBatchesCount && (
                    <div className="flex justify-center pt-2">
                      <button
                        onClick={() => setVisibleBatchesCount(prev => prev + 5)}
                        className="px-4 py-2 border border-outline-variant/20 hover:border-outline-variant/35 bg-surface-container-low hover:bg-surface-container text-on-surface font-bold font-mono text-xs rounded-xl transition-all cursor-pointer shadow-sm hover:shadow"
                      >
                        {t("organiser.loadMoreHistory")}
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </>
        ) : (
          <RulesView
            showCreate={showRulesCreate}
            setShowCreate={setShowRulesCreate}
            hideHeader={true}
          />
        )}

      </div>

      {/* Intelligent Assistant Panel (Right Column) */}
      <div className="space-y-6">

        {/* Workflow Engine Status Card */}
        <div className="p-5 rounded-2xl bg-surface-container-low border border-outline-variant/25 space-y-4 shadow-sm relative overflow-hidden">
          <div className="flex items-center gap-2 border-b border-outline-variant/10 pb-3">
            <Workflow className="w-5 h-5 text-primary animate-pulse" />
            <h3 className="font-display font-semibold text-base text-on-surface">{t("organiser.workflowStatus")}</h3>
          </div>

          <p className="text-[11px] text-on-surface-variant/70 leading-relaxed font-sans">
            {t("organiser.workflowStatusDesc")}
          </p>

          {/* Stats list */}
          <div className="space-y-2.5 py-1">
            <div className="flex items-center justify-between p-2.5 rounded-lg bg-surface-container font-mono text-xs border border-outline-variant/10">
              <span className="text-on-surface-variant/65">{t("organiser.activeRules")}</span>
              <span className="font-bold text-primary">{activeRulesCount}</span>
            </div>
            <div className="flex items-center justify-between p-2.5 rounded-lg bg-surface-container font-mono text-xs border border-outline-variant/10">
              <span className="text-on-surface-variant/65">{t("organiser.actionsExecuted")}</span>
              <span className="font-bold text-emerald-500">{executedActionsCount}</span>
            </div>
            <div className="flex items-center justify-between p-2.5 rounded-lg bg-surface-container font-mono text-xs border border-outline-variant/10">
              <span className="text-on-surface-variant/65">{t("organiser.pendingApprovals")}</span>
              <span className="font-bold text-amber-700 dark:text-amber-400">{pendingActionsCount}</span>
            </div>
          </div>

          {/* Tips Info Block (Simplified Wording) */}
          <div className="p-3.5 rounded-xl bg-primary/5 border border-primary/10 flex gap-2.5 items-start">
            <Info className="w-4 h-4 text-primary mt-0.5 flex-shrink-0" />
            <div className="space-y-1">
              <span className="text-[10px] font-bold uppercase text-primary tracking-wide">{t("organiser.localExecution")}</span>
              <p className="text-[10px] text-on-surface-variant/80 leading-normal">
                {t("organiser.localExecutionDesc")}
              </p>
            </div>
          </div>
        </div>

      </div>

      {/* Rule Creator Modal */}
      {isModalOpen && createPortal(
        <div className="fixed inset-0 bg-background/80 backdrop-blur-md z-[100] flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-surface-container-low border border-outline-variant/30 rounded-2xl p-6 shadow-2xl space-y-4 max-h-[calc(100vh-2rem)] overflow-y-auto">

            <div className="flex items-center justify-between border-b border-outline-variant/10 pb-3">
              <h3 className="font-display font-semibold text-lg text-on-surface flex items-center gap-2">
                <Workflow className="w-5 h-5 text-primary" />
                {isEditing ? t("organiser.editWorkflowRule", "Edit Workflow Rule") : t("organiser.createWorkflowRule")}
              </h3>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-1 rounded hover:bg-surface-container text-on-surface-variant/65 hover:text-on-surface transition-colors cursor-pointer"
              >
                <CloseIcon className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateRule} className="space-y-4 font-mono text-xs">

              {/* Name */}
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-on-surface-variant uppercase tracking-wider">{t("organiser.ruleName")}</label>
                <input
                  type="text"
                  value={ruleName}
                  onChange={e => setRuleName(e.target.value)}
                  placeholder={t("organiser.ruleNamePlaceholder")}
                  className="w-full p-3 rounded-xl border border-outline-variant/30 bg-surface-container-lowest text-on-surface focus:outline-none focus:ring-1 focus:ring-primary focus:border-transparent font-mono text-[11px]"
                  required
                />
              </div>

              {/* Source Folders (Clickable Dashed Container) */}
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-on-surface-variant uppercase tracking-wider">{t("organiser.sourceFoldersMonitor")}</label>
                <div
                  onClick={handleSelectSourceFolders}
                  className="flex flex-col items-center justify-center p-6 border-2 border-dashed border-outline-variant/30 hover:border-primary/40 rounded-xl bg-surface-container-lowest/50 hover:bg-surface-container-lowest transition-all cursor-pointer space-y-2 text-center"
                >
                  <FolderOpen className="w-6 h-6 text-primary" />
                  <span className="font-semibold text-xs text-primary">{t("organiser.selectSourceFolders")}</span>
                  <span className="text-[10px] text-on-surface-variant/40">
                    {t("organiser.clickToAddSource")}
                  </span>
                </div>

                {sourceFolderPaths.length > 0 && (
                  <div className="max-h-24 overflow-y-auto border border-outline-variant/20 rounded-xl p-2 bg-surface-container-lowest/40 space-y-1.5 custom-scrollbar mt-2">
                    {sourceFolderPaths.map((path, idx) => (
                      <div key={idx} className="flex items-center justify-between gap-3 p-1.5 px-3 rounded-lg bg-surface-container border border-outline-variant/10 text-[10px]">
                        <span className="text-on-surface font-semibold truncate flex-1" title={path}>
                          {path}
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleRemoveSourcePath(idx);
                          }}
                          className="text-error/70 hover:text-error transition-colors cursor-pointer p-0.5"
                        >
                          <CloseIcon className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Filter & Action Types */}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-on-surface-variant uppercase tracking-wider">{t("organiser.fileTypeFilter")}</label>
                  <div className="relative">
                    <select
                      value={selectedFileType}
                      onChange={e => setSelectedFileType(e.target.value as any)}
                      className="w-full p-3 rounded-xl border border-outline-variant/30 bg-surface-container-lowest text-on-surface focus:outline-none focus:ring-1 focus:ring-primary appearance-none font-mono text-[11px]"
                    >
                      <option value="All Files">All Files</option>
                      <option value="Images">Images</option>
                      <option value="Videos">Videos</option>
                      <option value="Documents">Documents</option>
                      <option value="Design Files">Design Files</option>
                      <option value="Archives">Archives</option>
                      <option value="Audio Files">Audio Files</option>
                    </select>
                    <ChevronDown className="w-4 h-4 text-on-surface-variant/40 absolute right-3 top-3.5 pointer-events-none" />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-on-surface-variant uppercase tracking-wider">{t("organiser.actionType")}</label>
                  <div className="relative">
                    <select
                      value={ruleAction}
                      onChange={e => setRuleAction(e.target.value as any)}
                      className="w-full p-3 rounded-xl border border-outline-variant/30 bg-surface-container-lowest text-on-surface focus:outline-none focus:ring-1 focus:ring-primary appearance-none font-mono text-[11px]"
                    >
                      <option value="Move File">Move File</option>
                      <option value="Copy File">Copy File</option>
                      <option value="Rename File">Rename File</option>
                    </select>
                    <ChevronDown className="w-4 h-4 text-on-surface-variant/40 absolute right-3 top-3.5 pointer-events-none" />
                  </div>
                </div>
              </div>

              {/* Target / Rename Pattern */}
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-on-surface-variant uppercase tracking-wider block">
                  {ruleAction === "Rename File" ? t("organiser.renamePatternTemplate") : t("organiser.targetDestinationFolder")}
                </label>
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <input
                      type="text"
                      value={targetFolder}
                      onChange={e => setTargetFolder(e.target.value)}
                      placeholder={
                        ruleAction === "Rename File"
                          ? "e.g. {name}_cleaned.{ext}"
                          : "e.g. C:\\Users\\Admin\\Archive"
                      }
                      className={`w-full p-3 rounded-xl border border-outline-variant/30 bg-surface-container-lowest text-on-surface focus:outline-none focus:ring-1 focus:ring-primary focus:border-transparent font-mono text-[11px] ${ruleAction !== "Rename File" ? "pl-9" : ""
                        }`}
                      required
                    />
                    {ruleAction !== "Rename File" && (
                      <Folder className="w-4 h-4 text-on-surface-variant/40 absolute left-3 top-3.5" />
                    )}
                  </div>
                  {ruleAction !== "Rename File" && (
                    <button
                      type="button"
                      onClick={handleSelectTargetFolder}
                      className="px-4.5 bg-surface-container-lowest hover:bg-surface-container border border-outline-variant/30 rounded-xl text-primary flex items-center justify-center cursor-pointer transition-colors"
                      title={t("organiser.pickTargetDirectory")}
                    >
                      <FolderOpen className="w-4 h-4" />
                    </button>
                  )}
                </div>

                {isInvalidRule && (
                  <div className="flex items-center gap-1.5 p-2 px-3 rounded-lg bg-error/5 border border-error/15 text-[10px] text-error font-mono mt-2">
                    <AlertCircle className="w-3.5 h-3.5 flex-shrink-0 animate-pulse" />
                    <span>{t("organiser.errorSameFolders")}</span>
                  </div>
                )}

                {/* Variable suggestion chips for Rename action */}
                {ruleAction === "Rename File" && (
                  <div className="space-y-1 mt-1.5">
                    <p className="text-[9px] text-on-surface-variant/50">{t("organiser.dynamicPatternVars")}</p>
                    <div className="flex flex-wrap gap-1.5">
                      {[
                        { label: "{name}", desc: "Original Name", value: "{name}" },
                        { label: "{ext}", desc: "Extension", value: "{ext}" },
                        { label: "{date}", desc: "YYYYMMDD", value: "{date}" },
                        { label: "{timestamp}", desc: "Unix Timestamp", value: "{timestamp}" }
                      ].map(v => (
                        <button
                          key={v.value}
                          type="button"
                          onClick={() => setTargetFolder(prev => prev + v.value)}
                          className="px-2 py-0.5 rounded bg-surface-container hover:bg-surface-container-high border border-outline-variant/15 text-[9px] font-mono text-on-surface-variant hover:text-on-surface font-bold transition-all cursor-pointer"
                          title={v.desc}
                        >
                          {v.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Approval settings */}
              <div className="flex items-center justify-between p-3.5 rounded-xl bg-surface-container-lowest/80 border border-outline-variant/20">
                <div className="space-y-0.5">
                  <p className="font-semibold text-xs text-on-surface">{t("organiser.requireManualApproval")}</p>
                  <p className="text-[10px] text-on-surface-variant/60 font-mono">{t("organiser.approveEachItem")}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setApprovalRequired(!approvalRequired)}
                  className="text-on-surface-variant hover:text-primary transition-colors cursor-pointer"
                >
                  {approvalRequired ? (
                    <ToggleRight className="w-9 h-9 text-primary" />
                  ) : (
                    <ToggleLeft className="w-9 h-9 text-on-surface-variant/40" />
                  )}
                </button>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center justify-end gap-3 pt-3 border-t border-outline-variant/10">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-5 py-2 text-xs font-bold font-mono text-on-surface-variant/80 border border-outline-variant/30 hover:bg-surface-container hover:text-on-surface rounded-xl transition-all cursor-pointer"
                >
                  {t("common.cancel")}
                </button>
                <button
                  type="submit"
                  disabled={isInvalidRule}
                  className="px-5 py-2 text-xs font-bold font-mono text-on-primary bg-primary hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed rounded-xl shadow-sm transition-all cursor-pointer"
                >
                  {isEditing ? t("common.save", "Save") : t("organiser.createAutomationRule")}
                </button>
              </div>

            </form>
          </div>
        </div>,
        document.body
      )}
      </div>
    </div>
  );
}
