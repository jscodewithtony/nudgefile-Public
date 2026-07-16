/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from "react";
import { useWorkspace, useWorkspaceFiles, useWorkspaceLogs } from "./WorkspaceContext";
import { useTranslation } from "react-i18next";
import { CheckCircle2, AlertCircle, RefreshCw, Plus } from "lucide-react";
import { SimulationFile } from "../types";
import { getFileIconConfig } from "../utils/fileIcons";
import { evaluateRenameRule } from "../utils/rulesEvaluator";

export default function ActivityLogView() {
  const { t } = useTranslation();
  const { 
    rules,
    searchQuery,
    setActiveTab,
    addNotification
  } = useWorkspace();

  const {
    files,
    selectedFileId,
    setSelectedFileId,
    applyRename
  } = useWorkspaceFiles();

  const {
    activityLog,
    clearLog
  } = useWorkspaceLogs();

  const handleExportCSV = () => {
    if (activityLog.length === 0) {
      addNotification(t("timeline.noLogData", "No log data to export"));
      return;
    }
    const headers = "Timestamp,File,Folder,Action,Details\n";
    const csvContent = activityLog.map(log => 
      `"${log.timestamp.toString()}","${log.fileName}","${log.folder}","${log.action}","${log.details}"`
    ).join("\n");

    const blob = new Blob([headers + csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `nudgefile_activity_log_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    addNotification(t("timeline.downloadSuccess", "Downloaded system activity log CSV"));
  };

  // Filter logs based on top search bar queries
  const filteredActivity = activityLog.filter(log => 
    log.fileName.toLowerCase().includes(searchQuery.toLowerCase()) ||
    log.folder.toLowerCase().includes(searchQuery.toLowerCase()) ||
    log.details.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="font-display font-semibold text-xl text-on-surface">{t("timeline.title", "Live File Activity")}</h2>
        <div className="flex gap-2">
          <button 
            onClick={clearLog} 
            className="px-3.5 py-1.5 text-xs font-mono font-bold rounded-lg bg-surface-container hover:bg-surface-container-high text-on-surface-variant border border-outline-variant/20 transition-all cursor-pointer"
          >
            {t("timeline.clearLog", "Clear Log")}
          </button>
          <button 
            onClick={handleExportCSV} 
            className="px-3.5 py-1.5 text-xs font-mono font-bold rounded-lg bg-surface-container hover:bg-surface-container-high text-on-surface-variant border border-outline-variant/20 transition-all cursor-pointer"
          >
            {t("timeline.exportCsv", "Export CSV")}
          </button>
        </div>
      </div>

      <div className="space-y-3">
        {filteredActivity.map((log) => {
          const matchedFile = files.find(f => f.originalName === log.fileName || f.currentName === log.fileName);
          const isSelected = matchedFile && selectedFileId === matchedFile.id;
          const iconConfig = getFileIconConfig(log.fileName);
          
          return (
            <div 
              key={log.id}
              onClick={() => matchedFile && setSelectedFileId(matchedFile.id)}
              className={`group flex items-center justify-between p-4 rounded-xl bg-surface-container-low border hover:border-outline/40 transition-all duration-200 cursor-pointer ${
                isSelected 
                  ? "ring-2 ring-primary border-transparent" 
                  : "border-outline-variant/10"
              }`}
            >
              <div className="flex items-center gap-4 min-w-0 flex-1 mr-4">
                <div className={`w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0 border transition-all ${iconConfig.accentColor}`}>
                  <span className={`w-5 h-5 ${iconConfig.colorClass}`}>
                    {iconConfig.icon}
                  </span>
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-sm text-on-surface font-mono truncate max-w-[250px]" title={log.fileName}>
                      {log.fileName}
                    </span>
                    <span className="text-xs text-on-surface-variant/50 font-mono">
                      {log.action === "detected" ? t("timeline.detectedIn", "detected in") : log.action === "renamed" ? t("timeline.movedTo", "moved/renamed to") : t("timeline.ignoredIn", "ignored in")}
                    </span>
                    <span className="text-[10px] font-mono bg-surface-container-highest/60 px-2 py-0.5 rounded text-on-surface-variant border border-outline-variant/10">
                      {log.folder}
                    </span>
                  </div>
                  <p className="text-xs text-on-surface-variant/65 mt-1 font-mono">
                    {new Date(log.timestamp).toLocaleTimeString()} • {log.details}
                  </p>
                </div>
              </div>

              {/* Conditional CTAs based on Log State */}
              {log.action === "detected" && matchedFile?.status === "detected" && (
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    const activeRules = rules.filter(r => r.isActive);
                    let ruleName = "Manual Force Clean";
                    let cleanedName = `Clean_${matchedFile.originalName}`;

                    for (const rule of activeRules) {
                      const res = evaluateRenameRule(matchedFile.originalName, matchedFile.folder, rule);
                      if (res.match) {
                        ruleName = rule.name;
                        cleanedName = res.output;
                        break;
                      }
                    }
                    
                    applyRename(matchedFile.id, ruleName, cleanedName);
                  }}
                  className="px-3.5 py-1.5 rounded-lg bg-primary-container hover:bg-primary-container/80 text-on-primary-container text-xs font-mono font-bold transition-all shadow-sm flex-shrink-0 cursor-pointer"
                >
                  {t("timeline.renameNow", "Rename Now")}
                </button>
              )}

              {log.action === "renamed" && (
                <div className="flex items-center gap-1.5 text-primary flex-shrink-0">
                  <CheckCircle2 className="w-4 h-4 text-primary" />
                  <span className="text-xs font-semibold font-mono">{t("timeline.applied", "Applied")}</span>
                </div>
              )}

              {log.action === "ignored" && (
                <button
                  onClick={(e) => { 
                    e.stopPropagation();
                    setActiveTab("rules"); 
                  }}
                  className="text-xs text-primary hover:underline font-semibold font-mono flex items-center gap-1 flex-shrink-0 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  {t("timeline.createRule", "Create Rule")}
                </button>
              )}
            </div>
          );
        })}

        {filteredActivity.length === 0 && (
          <div className="flex flex-col items-center justify-center p-12 text-center bg-surface-container-low/20 rounded-2xl border border-dashed border-outline-variant/30 text-on-surface-variant/40">
            <AlertCircle className="w-8 h-8 text-on-surface-variant/30 mb-2" />
            <p className="text-sm font-mono">{t("timeline.emptyState", "No actions loaded in current workspace search timeline.")}</p>
          </div>
        )}
      </div>
    </div>
  );
}
