/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from "react";
import { useWorkspace, useWorkspaceTheme } from "./WorkspaceContext";
import { useTranslation } from "react-i18next";
import { Search, Radio, Moon, Sun } from "lucide-react";

export default function Header() {
  const { t } = useTranslation();
  const { 
    searchQuery, 
    setSearchQuery, 
    setCommandBarOpen, 
    isScanning,
    setIsScanning,
    setActiveTab,
    setShowOnboarding
  } = useWorkspace();

  const {
    isDarkMode,
    setIsDarkMode
  } = useWorkspaceTheme();

  return (
    <header className="w-full h-16 border-b border-outline-variant/20 bg-surface/80 backdrop-blur-md sticky top-0 z-40 transition-colors duration-150">
      <div className="w-full max-w-7xl mx-auto flex justify-between items-center h-full px-8">
        <div className="flex items-center gap-6">
          <div 
            onClick={() => setCommandBarOpen(true)}
            className="relative w-full max-w-[220px] sm:max-w-none sm:w-64 flex items-center bg-surface-container-high/50 hover:bg-surface-container-high/70 border border-outline-variant/15 rounded-full transition-all duration-150 focus-within:ring-1 focus-within:ring-primary focus-within:border-transparent cursor-pointer group"
          >
            <span className="absolute left-3.5 top-1/2 -translate-y-1/2 flex items-center text-on-surface-variant/40 group-hover:text-on-surface-variant/60 group-focus-within:text-primary transition-colors pointer-events-none">
              <Search className="w-3.5 h-3.5" />
            </span>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t("header.searchPlaceholder", "Search file activity...")}
              className="bg-transparent border-none rounded-full pl-10 pr-12 py-2 font-mono text-[11px] text-on-surface placeholder:text-on-surface-variant/40 dark:placeholder:text-on-surface-variant/50 w-full outline-none cursor-pointer"
            />
            <div className="absolute right-3.5 top-1/2 -translate-y-1/2 flex items-center bg-surface-container-high/80 px-1.5 py-0.5 rounded text-[9px] font-mono text-on-surface-variant/40 group-hover:text-on-surface-variant/60 group-focus-within:text-on-surface-variant/50 border border-outline-variant/25 pointer-events-none select-none transition-colors">
              ⌘K
            </div>
          </div>
        </div>

        <div className="flex items-center gap-4">
          {/* Toggle Scan on Active Sensors */}
          <button 
            onClick={() => setIsScanning(!isScanning)}
            title={isScanning ? t("header.pauseScanning", "Pause scanning background events") : t("header.resumeScanning", "Resume scanning background events")}
            className={`p-2 rounded-full hover:bg-surface-container-high/50 transition-all cursor-pointer ${isScanning ? "text-primary" : "text-on-surface-variant/40"}`}
          >
            <Radio className={`w-5 h-5 ${isScanning ? "animate-pulse" : ""}`} />
          </button>

          {/* Toggle Dark Mode state */}
          <button 
            onClick={() => setIsDarkMode(!isDarkMode)}
            title={t("header.toggleTheme", "Toggle light/dark visual density theme")}
            className="p-2 rounded-full hover:bg-surface-container-high/50 transition-all text-on-surface-variant hover:text-on-surface cursor-pointer"
          >
            {isDarkMode ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
          </button>

          <div className="h-6 w-[1px] bg-outline-variant/30 mx-2"></div>

          <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-primary/10 border border-primary/25">
            <div className={`w-2 h-2 rounded-full bg-primary ${isScanning ? "animate-pulse" : "opacity-50"}`}></div>
            <span className="text-[10px] font-bold text-primary tracking-wider uppercase font-mono">
              {isScanning ? t("header.monitoringActive", "MONITORING ACTIVE") : t("header.monitoringPaused", "MONITORING PAUSED")}
            </span>
          </div>
        </div>
      </div>
    </header>
  );
}
