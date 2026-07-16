/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import { useWorkspace } from "./WorkspaceContext";
import { FolderPlus, Power, AlertCircle, Trash, PlayCircle, FolderOpen } from "lucide-react";

const speedDict: Record<string, Record<string, string>> = {
  en: { paused: "Paused", slow: "Slow", medium: "Medium", fast: "Fast" },
  fr: { paused: "En pause", slow: "Lent", medium: "Moyen", fast: "Rapide" },
  de: { paused: "Pausiert", slow: "Langsam", medium: "Mittel", fast: "Schnell" },
  es: { paused: "Pausado", slow: "Lento", medium: "Medio", fast: "Rápido" },
  hi: { paused: "रुका हुआ", slow: "धीमा", medium: "मध्यम", fast: "तेज़" },
  ja: { paused: "一時停止", slow: "遅い", medium: "中庸", fast: "速い" },
  zh: { paused: "已暂停", slow: "慢", medium: "中", fast: "快" }
};

export default function MonitoredFoldersView() {
  const { t, i18n } = useTranslation();
  const { 
    folders, 
    addFolder,
    deleteFolder,
    toggleFolder,
    scanSpeed, 
    setScanSpeed, 
    isScanning, 
    setIsScanning,
    triggerMockFileDetection,
    addNotification 
  } = useWorkspace();

  const [newPath, setNewPath] = useState("");
  const [showAdd, setShowAdd] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [quickSelectFolders, setQuickSelectFolders] = useState<{ name: string; path: string }[]>([]);

  React.useEffect(() => {
    const fetchQuickSelect = async () => {
      try {
        const res = await fetch("/api/workspace/quick-select-folders");
        if (res.ok) {
          const data = await res.json();
          if (data.folders && Array.isArray(data.folders)) {
            setQuickSelectFolders(data.folders);
          }
        }
      } catch (err) {
        console.error("Failed to fetch quick select folders:", err);
      }
    };
    fetchQuickSelect();
  }, []);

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

  const handleAddFolderSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPath.trim()) return;

    setValidationError(null);
    try {
      await addFolder(newPath.trim());
      setNewPath("");
      setShowAdd(false);
    } catch (err: any) {
      setValidationError(err.message || "Failed to register directory.");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="font-display font-semibold text-xl text-on-surface">{t("folders.title")}</h2>
          <p className="text-xs text-on-surface-variant/60 font-mono mt-1">{t("folders.subtitle")}</p>
        </div>

        <button
          onClick={() => {
            setShowAdd(!showAdd);
            setValidationError(null);
          }}
          className="px-3.5 py-1.5 rounded-lg bg-secondary-container text-on-secondary-container text-xs font-mono font-bold hover:brightness-105 border border-secondary/20 flex items-center gap-1.5 transition-all cursor-pointer"
        >
          <FolderPlus className="w-4 h-4" />
          {t("folders.addFolder")}
        </button>
      </div>

      {showAdd && (
        <div className="space-y-3 animate-fade-in">
          <form onSubmit={handleAddFolderSubmit} className="p-4 rounded-xl bg-surface-container-low border border-primary/20 flex flex-col sm:flex-row sm:items-center gap-3">
            <div className="flex-1 flex gap-2">
              <input
                type="text"
                required
                placeholder="e.g. C:\Users\Admin\Downloads"
                value={newPath}
                onChange={(e) => setNewPath(e.target.value)}
                className="flex-1 bg-surface-container border border-outline-variant/30 text-xs font-mono rounded-lg px-3 py-2 outline-none focus:ring-1 focus:ring-primary text-on-surface"
              />
              <button
                type="button"
                onClick={selectFolderDialog}
                className="px-3 py-2 bg-surface-container hover:bg-surface-container-high border border-outline-variant/30 rounded-lg text-on-surface flex items-center justify-center cursor-pointer transition-colors"
                title="Browse Native Folders"
              >
                <FolderOpen className="w-4 h-4 text-primary" />
              </button>
            </div>
            <button 
              type="submit"
              className="px-4 py-2 bg-primary hover:opacity-90 text-on-primary font-mono text-xs font-bold rounded-lg transition-all cursor-pointer flex-shrink-0"
            >
              {t("folders.monitorDirect")}
            </button>
          </form>

          {/* Quick Select Grid */}
          {quickSelectFolders.length > 0 && (
            <div className="p-4 rounded-xl bg-surface-container-low border border-outline-variant/15 space-y-3 animate-fade-in">
              <span className="text-[10px] font-mono font-bold text-on-surface-variant/65 uppercase tracking-wider block">
                {t("folders.quickSelect")}
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {quickSelectFolders.map(item => (
                  <button
                    key={item.path}
                    type="button"
                    onClick={() => setNewPath(item.path)}
                    className={`p-2.5 rounded-lg border text-left font-mono text-[11px] transition-all flex flex-col justify-between h-[54px] select-none cursor-pointer ${
                      newPath.toLowerCase() === item.path.toLowerCase()
                        ? "border-primary bg-primary/5 text-primary"
                        : "border-outline-variant/10 bg-surface-container-lowest text-on-surface hover:border-outline-variant/40 hover:bg-surface-container"
                    }`}
                  >
                    <span className="font-semibold">{item.name}</span>
                    <span className="text-[9px] text-on-surface-variant/40 truncate w-full" title={item.path}>
                      {item.path}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}


          {validationError && (
            <div className="p-3.5 bg-error/10 border border-error/20 rounded-xl text-error text-xs font-mono flex items-start gap-2.5">
              <AlertCircle className="w-4.5 h-4.5 flex-shrink-0 mt-0.5" />
              <div>
                <span className="font-bold block">{t("folders.accessRestriction")}</span>
                <span>{validationError}</span>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Speed Dial Dials / Scan Simulator Controls */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-4 rounded-xl bg-surface-container-low/40 border border-outline-variant/15">
        <div className="space-y-1.5">
          <label className="block text-[11px] font-mono font-bold text-on-surface-variant/70 uppercase">
            {t("folders.speedControls")}
          </label>
          <div className="flex rounded-md overflow-hidden border border-outline-variant/30 font-mono text-xs">
            {(["paused", "slow", "medium", "fast"] as const).map((s) => (
              <button
                key={s}
                onClick={() => {
                  setScanSpeed(s);
                  setIsScanning(s !== "paused");
                  addNotification(`Set simulator interval rate to ${s}`);
                }}
                className={`flex-1 py-1.5 capitalize transition-all outline-none cursor-pointer ${
                  scanSpeed === s 
                    ? "bg-secondary-container text-on-secondary-container font-bold" 
                    : "bg-surface-container/50 text-on-surface-variant/60 hover:text-on-surface"
                }`}
              >
                {(speedDict[i18n.language] || speedDict.en)[s] || s}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col justify-end">
          <button
            onClick={() => {
              triggerMockFileDetection();
            }}
            disabled={!isScanning}
            className="w-full flex items-center justify-center gap-1.5 py-1.5 text-xs font-mono font-bold rounded-lg border border-outline-variant/30 hover:bg-surface-container-high/35 text-on-surface disabled:opacity-30 cursor-pointer"
          >
            <PlayCircle className="w-4 h-4 text-primary" />
            {t("folders.forceDetect")}
          </button>
        </div>
      </div>

      <div className="space-y-2.5">
        {folders.map((f) => (
          <div
            key={f.id}
            className={`p-4 rounded-xl flex items-center justify-between border transition-all ${
              f.isActive 
                ? "bg-surface-container-low border-outline-variant/20" 
                : "bg-surface-container-low/45 border-outline-variant/10 opacity-70"
            }`}
          >
            <div className="space-y-1 min-w-0">
              <h4 className="font-mono text-sm text-on-surface font-semibold truncate" title={f.path}>
                {f.path}
              </h4>
              <p className="text-[11px] text-on-surface-variant/50 font-mono flex items-center gap-2">
                <span>{t(f.itemCount === 1 ? "folders.activeFiles" : "folders.activeFiles_plural", { count: f.itemCount })}</span>
                <span>•</span>
                <span>{t("folders.addedDate", { date: new Date(f.addedAt).toLocaleDateString() })}</span>
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => toggleFolder(f.id)}
                className={`p-2 rounded-lg border transition-all cursor-pointer ${
                  f.isActive 
                    ? "bg-primary/10 text-primary border-primary/20 hover:bg-primary/20" 
                    : "bg-surface-container-high/15 text-on-surface-variant/50 border-transparent hover:bg-surface-container-high/30"
                }`}
                title={f.isActive ? "Pause Scanning Folder" : "Resume Scanning Folder"}
              >
                <Power className="w-4 h-4" />
              </button>

              <button
                onClick={() => deleteFolder(f.id)}
                className="p-2 rounded-lg border border-transparent text-error/60 hover:text-error hover:bg-error/10 transition-all cursor-pointer"
                title="Remove folder"
              >
                <Trash className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}

        {folders.length === 0 && (
          <div className="p-8 text-center bg-surface-container-low/10 border border-dashed border-outline-variant/20 rounded-xl">
            <AlertCircle className="w-8 h-8 text-on-surface-variant/30 mx-auto mb-2" />
            <p className="text-xs text-on-surface-variant/50 font-mono">{t("folders.noFolders")}</p>
          </div>
        )}
      </div>
    </div>
  );
}
