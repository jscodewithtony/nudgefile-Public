/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState, useRef } from "react";
import { useWorkspace } from "./WorkspaceContext";
import { useTranslation } from "react-i18next";
import { Search, Plus, Play, Pause, Folder, Trash, Cog, Keyboard } from "lucide-react";

export default function CommandBar() {
  const { t } = useTranslation();
  const { 
    commandBarOpen, 
    setCommandBarOpen, 
    isScanning, 
    setIsScanning, 
    setActiveTab, 
    setActivityLog,
    addNotification
  } = useWorkspace();

  const [input, setInput] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const baseCommands = [
    { id: "create-rule", name: t("commandBar.createRule", "Create New Rename Rule"), shortcut: "⌘N", icon: Plus, action: () => { setActiveTab("rules"); addNotification(t("commandBar.openingRules", "Opening Rules Engine")); } },
    { 
      id: "toggle-monitor", 
      name: isScanning ? t("header.pauseScanning", "Pause All Monitoring") : t("header.resumeScanning", "Resume All Monitoring"), 
      shortcut: "⌘P", 
      icon: isScanning ? Pause : Play, 
      action: () => { setIsScanning(!isScanning); addNotification(isScanning ? t("commandBar.pausingTriggers", "Pausing all workspace triggers") : t("commandBar.resumingMonitors", "Resuming folder monitors")); } 
    },
    { id: "browse-folders", name: t("commandBar.browseFolders", "Browse Monitored Folders"), shortcut: "⌘O", icon: Folder, action: () => { setActiveTab("folders"); } },
    { id: "clear-log", name: t("commandBar.clearLog", "Clear Live Activity Log"), shortcut: "⌘Backspace", icon: Trash, action: () => { setActivityLog([]); addNotification(t("commandBar.cleanedLogs", "Cleaned activity monitor logs")); } },
    { id: "go-settings", name: t("commandBar.goSettings", "Open System Settings"), shortcut: "⌘S", icon: Cog, action: () => { setActiveTab("settings"); } }
  ];

  const filteredCommands = baseCommands.filter(cmd => 
    cmd.name.toLowerCase().includes(input.toLowerCase())
  );

  // Focus and Hotkeys
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        setCommandBarOpen(!commandBarOpen);
      }
      if (e.key === "Escape") {
        setCommandBarOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [commandBarOpen, setCommandBarOpen]);

  useEffect(() => {
    if (commandBarOpen) {
      setInput("");
      setSelectedIndex(0);
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [commandBarOpen]);

  const handleArrowKeys = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setSelectedIndex(prev => (prev + 1) % Math.max(1, filteredCommands.length));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSelectedIndex(prev => (prev - 1 + filteredCommands.length) % Math.max(1, filteredCommands.length));
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (filteredCommands[selectedIndex]) {
        filteredCommands[selectedIndex].action();
        setCommandBarOpen(false);
      }
    }
  };

  if (!commandBarOpen) return null;

  return (
    <div 
      onClick={() => setCommandBarOpen(false)}
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 backdrop-blur-sm transition-opacity duration-200"
    >
      <div 
        ref={containerRef}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl bg-surface-container-highest/95 backdrop-blur-md glass-panel border border-outline/30 rounded-2xl shadow-2xl overflow-hidden scale-100 transition-transform duration-200"
      >
        <div className="p-4 border-b border-outline-variant/20 flex items-center gap-3">
          <Search className="w-5 h-5 text-primary" />
          <input
            ref={inputRef}
            type="text"
            value={input}
            onChange={(e) => { setInput(e.target.value); setSelectedIndex(0); }}
            onKeyDown={handleArrowKeys}
            placeholder={t("commandBar.placeholder", "Type a command or search workspace indexes...")}
            className="flex-1 bg-transparent border-none text-base focus:ring-0 outline-none text-on-surface"
          />
          <div className="px-2 py-1 rounded bg-surface-container-high/50 border border-outline-variant/25 text-[10px] font-mono text-on-surface-variant/60">
            ESC
          </div>
        </div>

        <div className="p-2 max-h-[350px] overflow-y-auto">
          {filteredCommands.map((cmd, idx) => {
            const Icon = cmd.icon;
            const isSelected = idx === selectedIndex;
            return (
              <div
                key={cmd.id}
                onClick={() => { cmd.action(); setCommandBarOpen(false); }}
                className={`p-3 rounded-lg flex items-center justify-between group cursor-pointer transition-colors ${
                  isSelected ? "bg-surface-container-high/60 text-primary" : "hover:bg-surface-container-high/30 text-on-surface"
                }`}
              >
                <div className="flex items-center gap-3">
                  <Icon className={`w-4 h-4 ${isSelected ? "text-primary" : "text-on-surface-variant"}`} />
                  <span className="font-mono text-xs font-semibold">{cmd.name}</span>
                </div>
                <span className="text-[10px] font-mono text-on-surface-variant/40 opacity-0 group-hover:opacity-100 font-bold">
                  {cmd.shortcut}
                </span>
              </div>
            );
          })}

          {filteredCommands.length === 0 && (
            <div className="p-8 text-center text-xs text-on-surface-variant/40">
              {t("commandBar.emptyState", "No matching workspace command found.")}
            </div>
          )}
        </div>

        <div className="p-3 bg-surface-container-lowest/60 border-t border-outline-variant/10 flex justify-between items-center px-4">
          <p className="text-[9px] font-mono text-on-surface-variant/30">Nudgefile Core v2.4.1</p>
          <div className="flex items-center gap-4 text-[9px] font-mono text-on-surface-variant/50 uppercase tracking-wide">
            <div className="flex items-center gap-1">
              <Keyboard className="w-3.5 h-3.5" />
              <span>{t("commandBar.navigateHint", "Use arrows to navigate")}</span>
            </div>
            <div className="flex items-center gap-1">
              <span>{t("commandBar.executeHint", "↵ to execute")}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
