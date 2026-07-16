/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from "react";
import { useWorkspace } from "./WorkspaceContext";
import { useTranslation } from "react-i18next";
import { FolderCheck, History, ListRestart, Settings, Terminal, Workflow, Copy, Heart } from "lucide-react";
import { NudgefileIcon } from "./NudgefileLogo";

export default function Sidebar() {
  const { t } = useTranslation();
  const { activeTab, setActiveTab, isPro, setUpgradeModalOpen } = useWorkspace();

  const menuItems = [
    { id: "folders", name: t("sidebar.monitoredFolders", "Monitored Folders"), icon: FolderCheck },
    { id: "renames", name: t("sidebar.recentRenames", "Recent Renames"), icon: History }
  ] as const;

  return (
    <aside className="fixed left-0 top-0 h-full flex flex-col pt-8 pb-4 w-60 border-r border-outline-variant/30 bg-surface-container-low/90 backdrop-blur-xl z-50 transition-colors duration-150">
      <div className="px-6 mb-10">
        <h1 className="font-display text-2xl font-bold tracking-tight text-on-surface flex items-center gap-2.5">
          <NudgefileIcon className="w-6.5 h-6.5" />
          <span>Nudgefile</span>
        </h1>
        <p className="font-mono text-[11px] uppercase tracking-wider text-on-surface-variant/50 mt-1">{t("sidebar.intelligentWorkspace", "Intelligent File Workspace")}</p>
      </div>

      <nav className="px-3 space-y-1">
        {menuItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              className={`w-full flex items-center gap-3 px-4 py-2.5 border rounded-lg font-mono text-[13px] font-medium transition-all duration-150 cursor-pointer ${
                isActive
                  ? "bg-secondary-container/50 text-on-secondary-container shadow-sm border-secondary/30"
                  : "border-transparent text-on-surface-variant hover:bg-surface-container-high/40 hover:text-on-surface"
              }`}
            >
              <Icon className={`w-5 h-5 ${isActive ? "text-on-secondary-container" : "text-on-surface-variant"}`} />
              <span>{item.name}</span>
            </button>
          );
        })}
      </nav>

      {/* Divider and Workflow Automation Section */}
      <div className="my-4 border-t border-outline-variant/15 mx-3" />

      <div className="px-5 mb-2">
        <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-on-surface-variant/40">
          {t("sidebar.workflowAutomation", "Workflow Automation")}
        </p>
      </div>

      <nav className="px-3 space-y-1">
        <button
          onClick={() => setActiveTab("organiser")}
          className={`w-full flex items-center gap-3 px-4 py-2.5 border rounded-lg font-mono text-[13px] font-medium transition-all duration-150 cursor-pointer ${
            activeTab === "organiser"
              ? "bg-secondary-container/50 text-on-secondary-container shadow-sm border-secondary/30"
              : "border-transparent text-on-surface-variant hover:bg-surface-container-high/40 hover:text-on-surface"
          }`}
        >
          <Workflow className={`w-5 h-5 ${activeTab === "organiser" ? "text-on-secondary-container" : "text-on-surface-variant"}`} />
          <span>{t("sidebar.workflowAutomation", "Workflow Automation")}</span>
        </button>

        <button
          onClick={() => setActiveTab("duplicates")}
          className={`w-full flex items-center gap-3 px-4 py-2.5 border rounded-lg font-mono text-[13px] font-medium transition-all duration-150 cursor-pointer ${
            activeTab === "duplicates"
              ? "bg-secondary-container/50 text-on-secondary-container shadow-sm border-secondary/30"
              : "border-transparent text-on-surface-variant hover:bg-surface-container-high/40 hover:text-on-surface"
          }`}
        >
          <Copy className={`w-5 h-5 ${activeTab === "duplicates" ? "text-on-secondary-container" : "text-on-surface-variant"}`} />
          <span>{t("sidebar.smartDuplicates", "Smart Duplicates")}</span>
        </button>
      </nav>

      {/* Support Project Sidebar Card */}
      <div className="px-3 mt-auto mb-2">
        <div className="p-3.5 rounded-xl border border-outline-variant/20 bg-surface-container-low hover:border-outline-variant/35 transition-all shadow-sm shadow-black/10 relative overflow-hidden flex flex-col gap-2">
          {/* Subtle glow effect */}
          <div className="absolute top-0 right-0 w-24 h-24 bg-primary/3 rounded-full blur-2xl pointer-events-none" />
          
          <div className="flex items-center gap-2 font-mono text-[11px] font-bold text-on-surface relative z-10">
            <Heart className="w-4 h-4 text-primary animate-pulse" />
            <span>{t("sidebar.supportNudgefile", "Support Nudgefile")}</span>
          </div>
          <p className="text-[10px] text-on-surface-variant/65 leading-relaxed relative z-10 font-sans">
            {t("sidebar.supportText", "Help keep Nudgefile completely offline, private, and open-source.")}
          </p>
          <button
            onClick={() => setUpgradeModalOpen(true)}
            className="w-full py-1.5 bg-primary hover:bg-primary/95 text-on-primary font-bold font-mono text-[10px] rounded-lg transition-all cursor-pointer text-center relative z-10 shadow-xs"
          >
            {t("sidebar.donateSupport", "Support Future Updates")}
          </button>
        </div>
      </div>

      <div className="px-3">
        <button
          onClick={() => setActiveTab("settings")}
          className={`w-full flex items-center gap-3 px-4 py-2.5 border rounded-lg font-mono text-[13px] font-medium transition-all duration-150 cursor-pointer ${
            activeTab === "settings"
              ? "bg-secondary-container/50 text-on-secondary-container border-secondary/30"
              : "border-transparent text-on-surface-variant hover:bg-surface-container-high/40 hover:text-on-surface"
          }`}
        >
          <Settings className="w-5 h-5" />
          <span>{t("sidebar.settings", "Settings")}</span>
        </button>
      </div>
    </aside>
  );
}
