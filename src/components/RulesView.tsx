/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from "react";
import { useWorkspace } from "./WorkspaceContext";
import UpgradeBanner from "./UpgradeBanner";
import { FREE_MAX_WORKFLOW_RULES } from "../types";
import {
  ListFilter,
  Play,
  Sparkles,
  AlertCircle,
  ToggleLeft,
  ToggleRight,
  Trash2,
  FolderOpen,
  ChevronDown,
  ChevronUp,
  Info,
  CheckCircle,
  ArrowRight,
  Plus,
  X,
  HelpCircle
} from "lucide-react";
import { RenameRule } from "../types";
import { evaluateRenameRule } from "../utils/rulesEvaluator";

export default function RulesView({
  showCreate: propShowCreate,
  setShowCreate: propSetShowCreate,
  hideHeader
}: {
  showCreate?: boolean;
  setShowCreate?: (v: boolean) => void;
  hideHeader?: boolean;
}) {
  const {
    rules, setRules, addRule, toggleRule, deleteRule, addNotification,
    workflowActivity, approveWorkflowActivity, rejectWorkflowActivity,
    pricingTier, workflowRules
  } = useWorkspace();

  const [localShowCreate, localSetShowCreate] = useState(false);
  const showCreate = propShowCreate !== undefined ? propShowCreate : localShowCreate;
  const setShowCreate = propSetShowCreate !== undefined ? propSetShowCreate : localSetShowCreate;

  // Form State - Core
  const [ruleName, setRuleName] = useState("");
  
  // Simple Rule Form States
  const [fileType, setFileType] = useState<RenameRule["simpleFields"]["fileType"]>("All Files");
  const [nameContains, setNameContains] = useState("");
  const [extension, setExtension] = useState("");
  const [isScreenshot, setIsScreenshot] = useState(false);
  const [isDownloaded, setIsDownloaded] = useState(false);
  const [isLarge, setIsLarge] = useState(false);
  const [isDuplicate, setIsDuplicate] = useState(false);
  const [sourceFolder, setSourceFolder] = useState("");
  const [action, setAction] = useState<RenameRule["simpleFields"]["action"]>("Move");
  const [destinationFolder, setDestinationFolder] = useState("");
  const [requireApproval, setRequireApproval] = useState(true);
  const [autoApply, setAutoApply] = useState(false);
  const [ignoreDuplicates, setIgnoreDuplicates] = useState(false);

  // Validation state
  const [sourceFolderError, setSourceFolderError] = useState("");
  const [destinationFolderError, setDestinationFolderError] = useState("");

  // Advanced Collapse Accordion State
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [matchType, setMatchType] = useState<"regex" | "wildcard" | "smart">("wildcard");
  const [matchPattern, setMatchPattern] = useState("");
  const [replacePattern, setReplacePattern] = useState("");

  // Sandbox Test State
  const [testInput, setTestInput] = useState("Draft_v1_final_version.png");
  const [testFolder, setTestFolder] = useState("/Downloads");
  const [testSize, setTestSize] = useState("15 MB");

  // Browse Folder Handlers
  const browseSourceFolder = async () => {
    if ((window as any).electronAPI?.selectFolder) {
      try {
        const selected = await (window as any).electronAPI.selectFolder();
        if (selected) {
          setSourceFolder(selected);
          setSourceFolderError("");
        }
      } catch (err: any) {
        addNotification(err.message || "Failed to open folder selection dialog.");
      }
    } else {
      const p = prompt("Enter source folder path:", sourceFolder);
      if (p !== null) {
        setSourceFolder(p);
        if (p.trim()) {
          setSourceFolderError("");
        }
      }
    }
  };

  const browseDestinationFolder = async () => {
    if ((window as any).electronAPI?.selectFolder) {
      try {
        const selected = await (window as any).electronAPI.selectFolder();
        if (selected) {
          setDestinationFolder(selected);
        }
      } catch (err: any) {
        addNotification(err.message || "Failed to open folder selection dialog.");
      }
    } else {
      const p = prompt("Enter destination folder path:", destinationFolder);
      if (p !== null) {
        setDestinationFolder(p);
      }
    }
  };

  const handleCreateRule = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ruleName.trim()) return;

    // Validate paths for non-trivial actions
    let hasError = false;
    if (!sourceFolder || !sourceFolder.trim()) {
      setSourceFolderError("Source folder path is required.");
      hasError = true;
    } else {
      setSourceFolderError("");
    }

    if (!advancedOpen && (action === "Move" || action === "Copy" || action === "Archive") && !destinationFolder.trim()) {
      setDestinationFolderError("Destination folder is required for this action.");
      hasError = true;
    } else {
      setDestinationFolderError("");
    }

    if (hasError) return;

    let newRule: RenameRule;

    if (advancedOpen) {
      // Create Advanced rule using patterns
      if (!matchPattern.trim() || !replacePattern.trim()) {
        addNotification("Please enter match and replace patterns for Advanced Automation.");
        return;
      }
      newRule = {
        id: `r-${Math.random().toString(36).substr(2, 9)}`,
        name: ruleName,
        targetFolder: sourceFolder,
        matchType,
        matchPattern,
        replacePattern,
        isActive: true,
        author: "user",
        isSimpleRule: false
      };
    } else {
      // Create Simple Rule matching parameters
      let generatedMatch = "*";
      if (nameContains && extension) {
        generatedMatch = `*${nameContains}*.${extension.replace(/^\./, "")}`;
      } else if (nameContains) {
        generatedMatch = `*${nameContains}*`;
      } else if (extension) {
        generatedMatch = `*.${extension.replace(/^\./, "")}`;
      } else if (fileType !== "All Files") {
        generatedMatch = `[${fileType}]`;
      }

      // Default replacement format if not specifically Rename
      const finalReplacePattern = action === "Rename" ? replacePattern || "{name}_renamed.$1" : "{name}.$1";

      newRule = {
        id: `r-${Math.random().toString(36).substr(2, 9)}`,
        name: ruleName,
        targetFolder: sourceFolder,
        matchType: "wildcard",
        matchPattern: generatedMatch,
        replacePattern: finalReplacePattern,
        isActive: true,
        author: "user",
        isSimpleRule: true,
        simpleFields: {
          fileType,
          nameContains,
          extension,
          isScreenshot,
          isDownloaded,
          isLarge,
          isDuplicate,
          sourceFolder,
          action,
          destinationFolder: (action === "Move" || action === "Copy" || action === "Archive") ? destinationFolder : "",
          requireApproval,
          autoApply,
          ignoreDuplicates
        }
      };
    }

    addRule(newRule);
    addNotification(`Created new rule "${ruleName}"`);

    // Reset Form states
    setRuleName("");
    setFileType("All Files");
    setNameContains("");
    setExtension("");
    setIsScreenshot(false);
    setIsDownloaded(false);
    setIsLarge(false);
    setIsDuplicate(false);
    setSourceFolder("");
    setAction("Move");
    setDestinationFolder("");
    setRequireApproval(true);
    setAutoApply(false);
    setIgnoreDuplicates(false);
    setMatchPattern("");
    setReplacePattern("");
    setAdvancedOpen(false);
    setSourceFolderError("");
    setDestinationFolderError("");
    setShowCreate(false);
  };

  const handleToggleRule = (id: string) => {
    toggleRule(id);
    addNotification(`Toggled rule status`);
  };

  const handleDeleteRule = (id: string) => {
    const rName = rules.find(r => r.id === id)?.name;
    deleteRule(id);
    addNotification(`Deleted rule "${rName}"`);
  };

  // Perform virtual rule matching for the test sandbox
  const runSandboxMatch = () => {
    if (!testInput.trim()) return { match: false, output: "", action: "None", destination: "", rule: "" };

    const activeRules = rules.filter(r => r.isActive);
    for (const rule of activeRules) {
      const res = evaluateRenameRule(testInput, testFolder, rule, testSize);
      if (res.match) {
        let actionLabel = "Rename";
        let destLabel = "";
        if (rule.isSimpleRule && rule.simpleFields) {
          actionLabel = rule.simpleFields.action;
          destLabel = rule.simpleFields.destinationFolder;
        }
        return {
          match: true,
          output: res.output,
          action: actionLabel,
          destination: destLabel,
          rule: rule.name
        };
      }
    }

    return { match: false, output: testInput, action: "None", destination: "", rule: "No Active Rules Matched" };
  };

  const sandboxResult = runSandboxMatch();

  // Helper to generate human summaries for rule index display
  const getRuleSummary = (rule: RenameRule) => {
    if (rule.isSimpleRule && rule.simpleFields) {
      const f = rule.simpleFields;
      const fileTypeLabel = f.fileType === "All Files" ? "Files" : f.fileType;
      
      let conditions = [];
      if (f.nameContains) conditions.push(`containing "${f.nameContains}"`);
      if (f.extension) conditions.push(`ext ".${f.extension.replace(/^\./, "")}"`);
      if (f.isScreenshot) conditions.push("screenshots");
      if (f.isLarge) conditions.push("large (≥10MB)");
      if (f.isDuplicate) conditions.push("duplicates");

      const condStr = conditions.length > 0 ? ` (${conditions.join(", ")})` : "";
      
      const source = (f.sourceFolder && f.sourceFolder !== "All" && f.sourceFolder !== "All Folders")
        ? f.sourceFolder.split(/[/\\]/).pop() || f.sourceFolder
        : "any folder";

      const actionVerb = f.action;
      let dest = "";
      if (f.action !== "Rename" && f.action !== "Send to Recycle Bin" && f.destinationFolder) {
        dest = ` to ${f.destinationFolder.split(/[/\\]/).pop() || f.destinationFolder}`;
      }

      return `When ${fileTypeLabel}${condStr} in ${source} → ${actionVerb}${dest}`;
    }

    // Fallback for Advanced Rules
    const matchTypeName = rule.matchType === "regex" ? "RegEx" : rule.matchType === "wildcard" ? "Wildcard" : "Smart AI";
    return `Match ${matchTypeName} "${rule.matchPattern}" in ${rule.targetFolder} → Rename to "${rule.replacePattern}"`;
  };

  return (
    <div className="space-y-6">
      {/* Title Header */}
      {!hideHeader && (
        <>
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display font-semibold text-xl text-on-surface">Rules Engine</h2>
              <p className="text-xs text-on-surface-variant/60 font-mono mt-1">
                Build simple automation triggers to clean, sort, and organize files automatically.
              </p>
            </div>

            {/* New Rule button — with quota badge on Free, hidden + banner when at limit */}
            {pricingTier === "free" && workflowRules.length >= FREE_MAX_WORKFLOW_RULES ? (
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-mono font-bold text-error bg-error/10 border border-error/20 px-2 py-0.5 rounded">
                  {workflowRules.length} / {FREE_MAX_WORKFLOW_RULES} Rules
                </span>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setShowCreate(!showCreate)}
                  className="px-3.5 py-1.5 rounded-lg bg-secondary-container text-on-secondary-container text-xs font-mono font-bold hover:brightness-105 border border-secondary/20 flex items-center gap-1.5 transition-all cursor-pointer"
                >
                  {showCreate ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                  {showCreate ? "Close Panel" : "New Rule"}
                </button>
              </div>
            )}
          </div>

          {/* Free plan rule limit banner */}
          {pricingTier === "free" && workflowRules.length >= FREE_MAX_WORKFLOW_RULES && (
            <UpgradeBanner
              message="Unlock unlimited workflow rules with Nudgefile Pro."
              target="pro"
            />
          )}
        </>
      )}

      {/* New Rule Creation Panel */}
      {showCreate && (
        <form onSubmit={handleCreateRule} className="p-5 rounded-xl bg-surface-container-low border border-primary/30 space-y-4 animate-fade-in">
          <div className="border-b border-outline-variant/15 pb-2">
            <h3 className="text-xs font-mono font-bold text-primary block uppercase tracking-wide">
              Create New Rule Trigger
            </h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Rule Name */}
            <div className="space-y-1">
              <label className="text-[10px] font-mono font-bold text-on-surface-variant/50 block uppercase">Rule Name</label>
              <input
                type="text"
                required
                placeholder="e.g. Sort Design Files"
                value={ruleName}
                onChange={(e) => setRuleName(e.target.value)}
                className="w-full bg-surface-container border border-outline-variant/30 text-xs font-mono rounded-lg px-3 py-2 outline-none focus:ring-1 focus:ring-primary text-on-surface"
              />
            </div>

            {/* FROM (Source Folder) */}
            <div className="space-y-1">
              <label className="text-[10px] font-mono font-bold text-on-surface-variant/50 block uppercase">FROM (Source Folder)</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  required
                  placeholder="Specify folder path"
                  value={sourceFolder}
                  onChange={(e) => {
                    setSourceFolder(e.target.value);
                    if (e.target.value.trim()) {
                      setSourceFolderError("");
                    }
                  }}
                  className={`flex-1 bg-surface-container border text-xs font-mono rounded-lg px-3 py-2 outline-none focus:ring-1 focus:ring-primary text-on-surface ${
                    sourceFolderError ? "border-error/50 focus:ring-error" : "border-outline-variant/30"
                  }`}
                />
                <button
                  type="button"
                  onClick={browseSourceFolder}
                  className="px-3 py-2 bg-surface-container hover:bg-surface-container-high border border-outline-variant/30 rounded-lg text-on-surface flex items-center justify-center cursor-pointer transition-colors"
                  title="Browse Folders"
                >
                  <FolderOpen className="w-4 h-4 text-primary" />
                </button>
              </div>
              {sourceFolderError && (
                <p className="text-[10px] font-mono text-error flex items-center gap-1 mt-0.5">
                  <AlertCircle className="w-3 h-3" />
                  {sourceFolderError}
                </p>
              )}
            </div>
          </div>

          {/* Simple Form Section - WHEN / Conditions */}
          {!advancedOpen && (
            <div className="p-4 rounded-lg bg-surface-container/40 border border-outline-variant/10 space-y-4">
              <span className="text-[10px] font-mono font-bold text-on-surface-variant/60 block uppercase tracking-wider">
                WHEN Conditions
              </span>
              
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {/* File Type */}
                <div className="space-y-1">
                  <label className="text-[10px] font-mono font-bold text-on-surface-variant/50 block">File Type</label>
                  <select
                    value={fileType}
                    onChange={(e) => setFileType(e.target.value as any)}
                    className="w-full bg-surface-container border border-outline-variant/30 text-xs font-mono rounded-lg px-2.5 py-2 outline-none focus:ring-1 focus:ring-primary text-on-surface"
                  >
                    <option value="All Files">All Files</option>
                    <option value="Images">Images (png, jpg, heic...)</option>
                    <option value="Videos">Videos (mp4, mov...)</option>
                    <option value="Documents">Documents (pdf, docx, txt...)</option>
                    <option value="Design Files">Design Files (psd, ai, fig...)</option>
                    <option value="Archives">Archives (zip, rar, 7z...)</option>
                    <option value="Audio Files">Audio Files (mp3, wav...)</option>
                  </select>
                </div>

                {/* Name Contains */}
                <div className="space-y-1">
                  <label className="text-[10px] font-mono font-bold text-on-surface-variant/50 block">Name Contains</label>
                  <input
                    type="text"
                    placeholder="e.g. draft"
                    value={nameContains}
                    onChange={(e) => setNameContains(e.target.value)}
                    className="w-full bg-surface-container border border-outline-variant/30 text-xs font-mono rounded-lg px-3 py-2 outline-none focus:ring-1 focus:ring-primary text-on-surface"
                  />
                </div>

                {/* Extension */}
                <div className="space-y-1">
                  <label className="text-[10px] font-mono font-bold text-on-surface-variant/50 block">Extension</label>
                  <input
                    type="text"
                    placeholder="e.g. png"
                    value={extension}
                    onChange={(e) => setExtension(e.target.value)}
                    className="w-full bg-surface-container border border-outline-variant/30 text-xs font-mono rounded-lg px-3 py-2 outline-none focus:ring-1 focus:ring-primary text-on-surface"
                  />
                </div>
              </div>

              {/* Toggles row */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
                <label className="flex items-center gap-2 p-2 rounded-lg bg-surface-container border border-outline-variant/10 cursor-pointer hover:bg-surface-container-high transition-colors">
                  <input
                    type="checkbox"
                    checked={isScreenshot}
                    onChange={(e) => setIsScreenshot(e.target.checked)}
                    className="rounded text-primary focus:ring-primary border-outline-variant/40"
                  />
                  <span className="text-[11px] font-mono text-on-surface-variant/80">Screenshots</span>
                </label>

                <label className="flex items-center gap-2 p-2 rounded-lg bg-surface-container border border-outline-variant/10 cursor-pointer hover:bg-surface-container-high transition-colors">
                  <input
                    type="checkbox"
                    checked={isDownloaded}
                    onChange={(e) => setIsDownloaded(e.target.checked)}
                    className="rounded text-primary focus:ring-primary border-outline-variant/40"
                  />
                  <span className="text-[11px] font-mono text-on-surface-variant/80">Downloaded Files</span>
                </label>

                <label className="flex items-center gap-2 p-2 rounded-lg bg-surface-container border border-outline-variant/10 cursor-pointer hover:bg-surface-container-high transition-colors">
                  <input
                    type="checkbox"
                    checked={isLarge}
                    onChange={(e) => setIsLarge(e.target.checked)}
                    className="rounded text-primary focus:ring-primary border-outline-variant/40"
                  />
                  <span className="text-[11px] font-mono text-on-surface-variant/80">Large Files (≥10MB)</span>
                </label>

                <label className="flex items-center gap-2 p-2 rounded-lg bg-surface-container border border-outline-variant/10 cursor-pointer hover:bg-surface-container-high transition-colors">
                  <input
                    type="checkbox"
                    checked={isDuplicate}
                    onChange={(e) => setIsDuplicate(e.target.checked)}
                    className="rounded text-primary focus:ring-primary border-outline-variant/40"
                  />
                  <span className="text-[11px] font-mono text-on-surface-variant/80">Duplicates</span>
                </label>
              </div>
            </div>
          )}

          {/* Action & Destination Form Fields */}
          {!advancedOpen && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-4 rounded-lg bg-surface-container/40 border border-outline-variant/10">
              {/* Action type */}
              <div className="space-y-1">
                <label className="text-[10px] font-mono font-bold text-on-surface-variant/50 block uppercase">ACTION</label>
                <select
                  value={action}
                  onChange={(e) => setAction(e.target.value as any)}
                  className="w-full bg-surface-container border border-outline-variant/30 text-xs font-mono rounded-lg px-2.5 py-2 outline-none focus:ring-1 focus:ring-primary text-on-surface"
                >
                  <option value="Move">Move File</option>
                  <option value="Copy">Copy File</option>
                  <option value="Rename">Rename File</option>
                  <option value="Archive">Archive File</option>
                  <option value="Send to Recycle Bin">Send to Recycle Bin</option>
                </select>
              </div>

              {/* Destination folder selector (for Move, Copy, Archive) */}
              {(action === "Move" || action === "Copy" || action === "Archive") && (
                <div className="space-y-1">
                  <label className="text-[10px] font-mono font-bold text-on-surface-variant/50 block uppercase">DESTINATION</label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      placeholder="Specify folder path"
                      value={destinationFolder}
                      onChange={(e) => { setDestinationFolder(e.target.value); if (e.target.value.trim()) setDestinationFolderError(""); }}
                      className={`flex-1 bg-surface-container border text-xs font-mono rounded-lg px-3 py-2 outline-none focus:ring-1 focus:ring-primary text-on-surface ${
                        destinationFolderError ? "border-error/50 focus:ring-error" : "border-outline-variant/30"
                      }`}
                    />
                    <button
                      type="button"
                      onClick={browseDestinationFolder}
                      className="px-3 py-2 bg-surface-container hover:bg-surface-container-high border border-outline-variant/30 rounded-lg text-on-surface flex items-center justify-center cursor-pointer transition-colors"
                      title="Browse Folders"
                    >
                      <FolderOpen className="w-4 h-4 text-primary" />
                    </button>
                  </div>
                  {destinationFolderError && (
                    <p className="text-[10px] font-mono text-error flex items-center gap-1 mt-0.5">
                      <AlertCircle className="w-3 h-3" />
                      {destinationFolderError}
                    </p>
                  )}
                </div>
              )}

              {/* Rename Format Input (for Rename action or optional pattern) */}
              {action === "Rename" && (
                <div className="space-y-1">
                  <label className="text-[10px] font-mono font-bold text-on-surface-variant/50 block uppercase">Rename Format Pattern</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. {date}_Project_{name}.$1"
                    value={replacePattern}
                    onChange={(e) => setReplacePattern(e.target.value)}
                    className="w-full bg-surface-container border border-outline-variant/30 text-xs font-mono rounded-lg px-3 py-2 outline-none focus:ring-1 focus:ring-primary text-on-surface"
                  />
                  <span className="text-[9px] font-mono text-on-surface-variant/40 block mt-1">
                    Variables: {"{date}"} (YYYYMMDD), {"{name}"} (filename), $1 (extension)
                  </span>
                </div>
              )}
            </div>
          )}

          {/* Simple Form - Options settings */}
          {!advancedOpen && (
            <div className="p-4 rounded-lg bg-surface-container/40 border border-outline-variant/10 space-y-3">
              <span className="text-[10px] font-mono font-bold text-on-surface-variant/60 block uppercase tracking-wider">
                OPTIONS
              </span>
              <p className="text-[10px] font-mono text-on-surface-variant/40 leading-relaxed">
                Execution mode — only one can be active at a time.
              </p>
              <div className="flex flex-wrap gap-6">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={requireApproval}
                    onChange={(e) => {
                      const checked = e.target.checked;
                      setRequireApproval(checked);
                      if (checked) setAutoApply(false); // Mutually exclusive
                    }}
                    className="rounded text-primary focus:ring-primary border-outline-variant/40"
                  />
                  <span className="text-xs font-mono text-on-surface-variant">Require Approval before execution</span>
                </label>

                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={autoApply}
                    onChange={(e) => {
                      const checked = e.target.checked;
                      setAutoApply(checked);
                      if (checked) setRequireApproval(false); // Mutually exclusive
                    }}
                    className="rounded text-primary focus:ring-primary border-outline-variant/40"
                  />
                  <span className="text-xs font-mono text-on-surface-variant">Auto-apply without prompt</span>
                </label>

                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={ignoreDuplicates}
                    onChange={(e) => setIgnoreDuplicates(e.target.checked)}
                    className="rounded text-primary focus:ring-primary border-outline-variant/40"
                  />
                  <span className="text-xs font-mono text-on-surface-variant">Ignore duplicate actions</span>
                </label>
              </div>
            </div>
          )}

          {/* Collapsible Advanced Automation Section */}
          <div className="border border-outline-variant/20 rounded-xl overflow-hidden bg-surface-container-lowest">
            <button
              type="button"
              onClick={() => setAdvancedOpen(!advancedOpen)}
              className="w-full px-4 py-3 bg-surface-container-low hover:bg-surface-container flex items-center justify-between text-left transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-tertiary" />
                <span className="text-xs font-mono font-bold text-on-surface">Advanced Automation</span>
                <span className="text-[9px] font-mono bg-tertiary/10 text-tertiary px-1.5 py-0.5 rounded uppercase font-semibold">
                  Regex & Wildcards
                </span>
              </div>
              {advancedOpen ? <ChevronUp className="w-4 h-4 text-on-surface-variant/60" /> : <ChevronDown className="w-4 h-4 text-on-surface-variant/60" />}
            </button>

            {advancedOpen && (
              <div className="p-4 border-t border-outline-variant/15 space-y-4 animate-slide-down">
                <p className="text-[11px] text-on-surface-variant/70 font-mono leading-relaxed">
                  Design complex matches using regular expressions, smart matching, or standard wildcards. Selecting options here overrides simple builder triggers.
                </p>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="space-y-1">
                    <label className="text-[10px] font-mono font-bold text-on-surface-variant/50 block uppercase">Match Method</label>
                    <select
                      value={matchType}
                      onChange={(e) => setMatchType(e.target.value as any)}
                      className="w-full bg-surface-container border border-outline-variant/30 text-xs font-mono rounded-lg px-2.5 py-2 outline-none focus:ring-1 focus:ring-primary text-on-surface"
                    >
                      <option value="wildcard">Wildcard Matching (*)</option>
                      <option value="regex">Regular Expressions (RegEx)</option>
                      <option value="smart">Smart AI Matching</option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] font-mono font-bold text-on-surface-variant/50 block uppercase">Scan Pattern</label>
                    <input
                      type="text"
                      required={advancedOpen}
                      placeholder={matchType === "regex" ? "IMG_\\d+.*\\.png" : "IMG_*"}
                      value={matchPattern}
                      onChange={(e) => setMatchPattern(e.target.value)}
                      className="w-full bg-surface-container border border-outline-variant/30 text-xs font-mono rounded-lg px-3 py-2 outline-none focus:ring-1 focus:ring-primary text-on-surface"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] font-mono font-bold text-on-surface-variant/50 block uppercase">Rename Output</label>
                    <input
                      type="text"
                      required={advancedOpen}
                      placeholder="e.g. {date}_Project.$1"
                      value={replacePattern}
                      onChange={(e) => setReplacePattern(e.target.value)}
                      className="w-full bg-surface-container border border-outline-variant/30 text-xs font-mono rounded-lg px-3 py-2 outline-none focus:ring-1 focus:ring-primary text-on-surface"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Form Actions */}
          <div className="flex gap-2 justify-end pt-2 border-t border-outline-variant/15">
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              className="px-4 py-2 text-xs font-mono font-bold rounded-lg bg-transparent text-on-surface-variant hover:bg-surface-container-high/20 transition-all cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 bg-primary hover:opacity-90 text-on-primary font-mono text-xs font-bold rounded-lg transition-all cursor-pointer flex items-center gap-1"
            >
              Save Automation Rule
            </button>
          </div>
        </form>
      )}

      {/* Visual Rule Sandbox Preview */}
      <div className="p-5 rounded-2xl bg-surface-container-low/85 border border-outline/25 relative overflow-hidden">
        <div className="flex items-center gap-2 mb-3.5">
          <Sparkles className="w-5 h-5 text-secondary" />
          <h3 className="font-mono text-[11px] font-bold tracking-widest text-on-surface-variant/80 uppercase">
            Rule Preview
          </h3>
        </div>

        <p className="text-xs text-on-surface-variant/75 mb-4 leading-relaxed font-mono">
          Simulate rule execution instantly. Provide a sample filename below to trace how active automations will handle it.
        </p>

        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="space-y-1">
              <label className="text-[9px] font-mono font-bold text-on-surface-variant/45 uppercase">Sample Filename</label>
              <input
                type="text"
                value={testInput}
                onChange={(e) => setTestInput(e.target.value)}
                placeholder="Enter filename..."
                className="w-full bg-surface-container border border-outline-variant/30 text-xs font-mono rounded-lg px-3 py-2 outline-none focus:ring-1 focus:ring-secondary text-on-surface"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[9px] font-mono font-bold text-on-surface-variant/45 uppercase">Simulated Folder</label>
              <input
                type="text"
                value={testFolder}
                onChange={(e) => setTestFolder(e.target.value)}
                placeholder="e.g. /Downloads"
                className="w-full bg-surface-container border border-outline-variant/30 text-xs font-mono rounded-lg px-3 py-2 outline-none focus:ring-1 focus:ring-secondary text-on-surface"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[9px] font-mono font-bold text-on-surface-variant/45 uppercase">Simulated File Size</label>
              <input
                type="text"
                value={testSize}
                onChange={(e) => setTestSize(e.target.value)}
                placeholder="e.g. 15 MB"
                className="w-full bg-surface-container border border-outline-variant/30 text-xs font-mono rounded-lg px-3 py-2 outline-none focus:ring-1 focus:ring-secondary text-on-surface"
              />
            </div>
          </div>

          {/* Sandbox Visual Output */}
          <div className="p-4 rounded-xl bg-surface-container/80 border border-outline-variant/15 grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-1 border-b md:border-b-0 md:border-r border-outline-variant/10 pb-3 md:pb-0 md:pr-4">
              <span className="text-[10px] font-mono font-bold text-on-surface-variant/40 block uppercase">Matching Rule</span>
              <span className={`text-xs font-mono font-bold ${sandboxResult.match ? "text-primary" : "text-on-surface-variant/50"}`}>
                {sandboxResult.rule || "No Matching Rules"}
              </span>
            </div>

            <div className="space-y-1 border-b md:border-b-0 md:border-r border-outline-variant/10 pb-3 md:pb-0 md:pr-4">
              <span className="text-[10px] font-mono font-bold text-on-surface-variant/40 block uppercase">Target Action</span>
              {sandboxResult.match ? (
                <div className="flex items-center gap-1.5 mt-0.5">
                  <span className="text-[10px] font-mono bg-secondary/15 text-secondary px-1.5 py-0.5 rounded font-bold border border-secondary/20 uppercase">
                    {sandboxResult.action}
                  </span>
                  {sandboxResult.destination && (
                    <span className="text-[10px] font-mono text-on-surface-variant/80 truncate max-w-[120px]" title={sandboxResult.destination}>
                      → {sandboxResult.destination.split(/[/\\]/).pop()}
                    </span>
                  )}
                </div>
              ) : (
                <span className="text-xs font-mono font-bold text-on-surface-variant/40">None</span>
              )}
            </div>

            <div className="space-y-1">
              <span className="text-[10px] font-mono font-bold text-on-surface-variant/40 block uppercase">Rename Preview</span>
              {sandboxResult.match ? (
                <span className={`text-xs font-mono font-bold break-all ${sandboxResult.output !== testInput ? "text-primary" : "text-on-surface"}`}>
                  {sandboxResult.output}
                </span>
              ) : (
                <span className="text-xs font-mono font-bold text-on-surface-variant/40 break-all">{testInput}</span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Rules Feed */}
      <div className="space-y-2.5">
        <h3 className="font-mono text-[11px] text-on-surface-variant/70 font-semibold uppercase tracking-widest pl-1">
          Active Workspace Automations
        </h3>

        <div className="space-y-3">
          {rules.map((rule) => {
            const isSimple = rule.isSimpleRule;
            const fields = rule.simpleFields;

            return (
              <div
                key={rule.id}
                className={`p-3.5 px-4.5 rounded-xl border flex flex-col md:flex-row md:items-center justify-between gap-4 transition-all duration-150 ${
                  rule.isActive
                    ? "bg-surface-container-low border-outline-variant/20 shadow-sm"
                    : "bg-surface-container-low/30 border-outline-variant/10 opacity-55"
                }`}
              >
                {/* Left Side: Rule Info & Summaries */}
                <div className="space-y-1.5 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h4 className="font-sans text-xs font-semibold text-on-surface">{rule.name}</h4>
                    
                    {/* Source Folder Badge */}
                    <span className="text-[9px] font-mono bg-surface-container-high/40 px-1.5 py-0.5 rounded text-on-surface-variant/75 border border-outline-variant/10">
                      From: {rule.targetFolder ? (rule.targetFolder.split(/[/\\]/).pop() || rule.targetFolder) : "Unknown"}
                    </span>

                    {/* Simple vs Advanced Badge */}
                    {isSimple ? (
                      <span className="text-[9px] font-mono bg-primary/5 text-primary/80 px-1.5 py-0.5 rounded uppercase font-bold border border-primary/10">
                        {fields?.action}
                      </span>
                    ) : (
                      <span className="text-[9px] font-mono bg-tertiary/5 text-tertiary/80 px-1.5 py-0.5 rounded uppercase font-bold border border-tertiary/10">
                        {rule.matchType}
                      </span>
                    )}

                    {/* Approval Mode badge */}
                    {isSimple && fields?.requireApproval && (
                      <span className="text-[9px] font-mono bg-amber-500/5 text-amber-600/90 px-1.5 py-0.5 rounded border border-amber-500/10">
                        Approve
                      </span>
                    )}
                    {isSimple && fields?.autoApply && (
                      <span className="text-[9px] font-mono bg-green-500/5 text-green-600/90 px-1.5 py-0.5 rounded border border-green-500/10">
                        Auto
                      </span>
                    )}
                  </div>

                  {/* Redesigned readable summary string */}
                  <p className="text-[11px] font-mono text-on-surface-variant/70 leading-normal">
                    {getRuleSummary(rule)}
                  </p>

                  {/* Secondary info shown for developer inspect in small print */}
                  {!isSimple && (
                    <div className="flex flex-wrap gap-x-4 gap-y-1 font-mono text-[9px] text-on-surface-variant/40">
                      <span>Trigger: <code className="bg-surface-container-lowest px-1 py-0.2 rounded">{rule.matchPattern}</code></span>
                      <span>Output: <code className="bg-surface-container-lowest px-1 py-0.2 rounded">{rule.replacePattern}</code></span>
                    </div>
                  )}
                </div>

                {/* Right Side: Status Toggles & Actions */}
                <div className="flex items-center justify-end gap-2 pt-2 md:pt-0 border-t md:border-t-0 border-outline-variant/10">
                  <button
                    onClick={() => handleToggleRule(rule.id)}
                    className="p-1 rounded hover:bg-surface-container text-on-surface-variant/70 hover:text-on-surface transition-all cursor-pointer"
                    title={rule.isActive ? "Deactivate Rule" : "Activate Rule"}
                  >
                    {rule.isActive ? (
                      <ToggleRight className="w-7 h-7 text-primary" />
                    ) : (
                      <ToggleLeft className="w-7 h-7 text-on-surface-variant/30" />
                    )}
                  </button>

                  {rule.author === "user" && (
                    <button
                      onClick={() => handleDeleteRule(rule.id)}
                      className="p-1.5 rounded-lg text-on-surface-variant/50 hover:text-error hover:bg-error/5 transition-all cursor-pointer"
                      title="Delete Rule"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {rules.length === 0 && (
          <div className="p-8 text-center bg-surface-container-low/20 border border-dashed border-outline-variant/20 rounded-xl">
            <AlertCircle className="w-8 h-8 text-on-surface-variant/30 mx-auto mb-2" />
            <p className="text-xs text-on-surface-variant/50 font-mono">No active trigger rules mapped in workspace directories.</p>
          </div>
        )}
      </div>

      {/* Pending Approvals Queue for Rules Engine */}
      {(() => {
        const pendingRulesItems = workflowActivity?.filter(act => act.status === "pending" && act.id?.startsWith("re-")) || [];
        if (pendingRulesItems.length === 0) return null;
        return (
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-amber-500" />
              <h3 className="font-mono text-[11px] text-amber-500 font-semibold uppercase tracking-widest">
                Pending Approvals ({pendingRulesItems.length})
              </h3>
            </div>
            <p className="text-[11px] font-mono text-on-surface-variant/60 leading-relaxed">
              These files matched active rules and are waiting for your approval before executing.
            </p>
            <div className="space-y-2">
              {pendingRulesItems.map((act) => (
                <div
                  key={act.id}
                  className="p-4 rounded-xl border border-amber-500/20 bg-amber-500/5 flex flex-col md:flex-row md:items-center gap-3"
                >
                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-mono font-bold text-on-surface truncate max-w-[200px]" title={act.fileName}>
                        {act.fileName}
                      </span>
                      <span className="text-[9px] font-mono bg-amber-500/15 text-amber-600 dark:text-amber-400 px-1.5 py-0.5 rounded border border-amber-500/20 uppercase">
                        {act.action}
                      </span>
                      <span className="text-[9px] font-mono bg-surface-container text-on-surface-variant px-1.5 py-0.5 rounded border border-outline-variant/10">
                        Rule: {act.ruleName}
                      </span>
                    </div>
                    <p className="text-[10px] font-mono text-on-surface-variant/60 truncate" title={`${act.sourcePath} → ${act.targetPath}`}>
                      {act.sourcePath?.split(/[\/\\]/).pop()} → {act.targetPath?.split(/[\/\\]/).pop() || act.targetPath}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 border-t md:border-t-0 border-outline-variant/10 pt-3 md:pt-0">
                    <button
                      onClick={() => approveWorkflowActivity(act.id)}
                      className="flex items-center gap-1.5 px-3 py-1.5 bg-primary/10 hover:bg-primary/20 text-primary text-[11px] font-mono font-bold rounded-lg border border-primary/20 transition-all cursor-pointer"
                    >
                      <CheckCircle className="w-3.5 h-3.5" />
                      Approve
                    </button>
                    <button
                      onClick={() => rejectWorkflowActivity(act.id)}
                      className="flex items-center gap-1.5 px-3 py-1.5 bg-error/10 hover:bg-error/15 text-error text-[11px] font-mono font-bold rounded-lg border border-error/20 transition-all cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                      Reject
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        );
      })()}
    </div>
  );
}
