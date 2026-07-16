/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from "react";
import { useWorkspace, useWorkspaceTheme } from "./WorkspaceContext";
import { useTranslation } from "react-i18next";
import { 
  ArrowRight, 
  ArrowLeft, 
  X, 
  Sparkles, 
  Check, 
  Folder, 
  File, 
  Undo2, 
  Workflow, 
  ArrowRightLeft, 
  Trash2,
  FileCode,
  FolderSync
} from "lucide-react";
import { NudgefileIcon } from "./NudgefileLogo";

export default function OnboardingModal() {
  const { t } = useTranslation();
  const { showOnboarding, setShowOnboarding } = useWorkspace();
  const { isDarkMode } = useWorkspaceTheme();
  const [currentSlide, setCurrentSlide] = useState(0);

  // States for interactive simulations
  const [suggestionsStep, setSuggestionsStep] = useState<"messy" | "analyzing" | "clean">("messy");
  const [undoStep, setUndoStep] = useState<"done" | "hovering" | "clicked" | "reverted">("done");

  // Loop suggestions animation on slide 2
  useEffect(() => {
    if (currentSlide !== 1) return;
    
    setSuggestionsStep("messy");
    const timer1 = setTimeout(() => setSuggestionsStep("analyzing"), 2500);
    const timer2 = setTimeout(() => setSuggestionsStep("clean"), 4000);
    
    const interval = setInterval(() => {
      setSuggestionsStep("messy");
      setTimeout(() => setSuggestionsStep("analyzing"), 2500);
      setTimeout(() => setSuggestionsStep("clean"), 4000);
    }, 7000);

    return () => {
      clearTimeout(timer1);
      clearTimeout(timer2);
      clearInterval(interval);
    };
  }, [currentSlide]);

  // Loop undo animation on slide 4
  useEffect(() => {
    if (currentSlide !== 3) return;

    setUndoStep("done");
    const timer1 = setTimeout(() => setUndoStep("hovering"), 1800);
    const timer2 = setTimeout(() => setUndoStep("clicked"), 2600);
    const timer3 = setTimeout(() => setUndoStep("reverted"), 3000);

    const interval = setInterval(() => {
      setUndoStep("done");
      setTimeout(() => setUndoStep("hovering"), 1800);
      setTimeout(() => setUndoStep("clicked"), 2600);
      setTimeout(() => setUndoStep("reverted"), 3000);
    }, 6000);

    return () => {
      clearTimeout(timer1);
      clearTimeout(timer2);
      clearTimeout(timer3);
      clearInterval(interval);
    };
  }, [currentSlide]);

  if (!showOnboarding) return null;

  const slides = [
    {
      title: t("onboarding.slide0.title", "Organize Files Smarter"),
      subtitle: t("onboarding.slide0.subtitle", "Automate renaming, moving, and organizing files with AI."),
      points: [
        { icon: "⚡", title: t("onboarding.slide0.point0Title", "Real-time Detection"), desc: t("onboarding.slide0.point0Desc", "Monitors workspace directories in the background instantly.") },
        { icon: "🧠", title: t("onboarding.slide0.point1Title", "Intelligent Suggestions"), desc: t("onboarding.slide0.point1Desc", "Context-aware rename predictions powered by Local Ollama AI.") },
        { icon: "🛡️", title: t("onboarding.slide0.point2Title", "Zero Risk"), desc: t("onboarding.slide0.point2Desc", "Every renaming, copying, or moving action is fully undoable.") }
      ]
    },
    {
      title: t("onboarding.slide1.title", "AI Filename Suggestions"),
      subtitle: t("onboarding.slide1.subtitle", "Generate clean and meaningful filenames instantly."),
      points: [
        { icon: "🏷️", title: t("onboarding.slide1.point0Title", "Screenshot Cleanups"), desc: t("onboarding.slide1.point0Desc", "Formats messy timestamp titles into project name headers.") },
        { icon: "🔢", title: t("onboarding.slide1.point1Title", "Duplicate Versioning"), desc: t("onboarding.slide1.point1Desc", "Tidies up trailing final_v2_final tags into strict numbers.") },
        { icon: "🌐", title: t("onboarding.slide1.point2Title", "Lowercase Extension Sync"), desc: t("onboarding.slide1.point2Desc", "Aligns all extensions like PNG/PDF to uniform lowercase.") }
      ]
    },
    {
      title: t("onboarding.slide2.title", "Move or Copy Files Automatically"),
      subtitle: t("onboarding.slide2.subtitle", "Create workflows using folders, rules, and file extensions."),
      points: [
        { icon: "📁", title: t("onboarding.slide2.point0Title", "Workflow Rules"), desc: t("onboarding.slide2.point0Desc", "Route files automatically based on extension filters.") },
        { icon: "🔄", title: t("onboarding.slide2.point1Title", "Actions Supported"), desc: t("onboarding.slide2.point1Desc", "Choose whether to Move or Copy files to destinations.") },
        { icon: "🎯", title: t("onboarding.slide2.point2Title", "Isolated Scans"), desc: t("onboarding.slide2.point2Desc", "Define rules for distinct folders to isolate active workspaces.") }
      ]
    },
    {
      title: t("onboarding.slide3.title", "Undo Anytime"),
      subtitle: t("onboarding.slide3.subtitle", "Track actions and restore previous changes instantly."),
      points: [
        { icon: "⏳", title: t("onboarding.slide3.point0Title", "Complete Timeline"), desc: t("onboarding.slide3.point0Desc", "Review details of every background file detection and rename.") },
        { icon: "↩️", title: t("onboarding.slide3.point1Title", "Instant Reversions"), desc: t("onboarding.slide3.point1Desc", "Click undo on any entry to safely rename or move files back.") },
        { icon: "📊", title: t("onboarding.slide3.point2Title", "System Dashboard"), desc: t("onboarding.slide3.point2Desc", "Monitor background sensors, speed throttling, and CPU stats.") }
      ]
    }
  ];

  const handleNext = () => {
    if (currentSlide < slides.length - 1) {
      setCurrentSlide(prev => prev + 1);
    } else {
      setShowOnboarding(false);
    }
  };

  const handleBack = () => {
    if (currentSlide > 0) {
      setCurrentSlide(prev => prev - 1);
    }
  };

  return (
    <div className="fixed inset-0 backdrop-blur-md z-50 flex items-center justify-center p-4 overflow-hidden">
      {/* Premium Animated Ambient Background */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none z-0 animate-fade-in">
        {/* Backdrop base */}
        <div className={`absolute inset-0 transition-colors duration-150 ${isDarkMode ? "bg-[#10120F]" : "bg-[#F4F5F0]"}`} />
        
        {/* Grid pattern overlay */}
        <div className="absolute inset-0 bg-[linear-gradient(rgba(168,208,128,0.02)_1px,transparent_1px),linear-gradient(90deg,rgba(168,208,128,0.02)_1px,transparent_1px)] bg-[size:32px_32px] opacity-40" />

        {/* Blob 1 */}
        <div 
          className="absolute rounded-full filter blur-[120px] mix-blend-normal opacity-25"
          style={{
            width: "55vw",
            height: "55vh",
            top: "-10%",
            left: "-10%",
            background: "#A8D080",
            animation: "blob-1-move 24s infinite ease-in-out"
          }}
        />

        {/* Blob 2 */}
        <div 
          className="absolute rounded-full filter blur-[130px] mix-blend-normal opacity-30"
          style={{
            width: "60vw",
            height: "60vh",
            bottom: "-15%",
            right: "-10%",
            background: isDarkMode ? "#6F9B52" : "#CFE3C0",
            animation: "blob-2-move 28s infinite ease-in-out alternate"
          }}
        />

        {/* Blob 3 */}
        <div 
          className="absolute rounded-full filter blur-[140px] mix-blend-normal opacity-20"
          style={{
            width: "45vw",
            height: "45vh",
            top: "10%",
            right: "5%",
            background: isDarkMode ? "#1B1E1A" : "#DCE9D1",
            animation: "blob-3-move 20s infinite ease-in-out"
          }}
        />

        {/* Blob 4 */}
        <div 
          className="absolute rounded-full filter blur-[120px] mix-blend-normal opacity-25"
          style={{
            width: "50vw",
            height: "50vh",
            bottom: "5%",
            left: "5%",
            background: isDarkMode ? "#6F9B52" : "#E8F0E0",
            animation: "blob-4-move 26s infinite ease-in-out alternate"
          }}
        />
      </div>

      {/* Onboarding Container */}
      <div className="w-full max-w-4xl h-[560px] bg-surface border border-outline-variant/30 rounded-3xl shadow-2xl overflow-hidden flex flex-col md:flex-row transition-colors duration-150 relative z-10">
        
        {/* Style block for animations */}
        <style dangerouslySetInnerHTML={{__html: `
          @keyframes float-file-1 {
            0%, 100% { transform: translate(0px, 0px) rotate(0deg); }
            50% { transform: translate(-8px, -12px) rotate(3deg); }
          }
          @keyframes float-file-2 {
            0%, 100% { transform: translate(0px, 0px) rotate(0deg); }
            50% { transform: translate(12px, 8px) rotate(-4deg); }
          }
          @keyframes float-file-3 {
            0%, 100% { transform: translate(0px, 0px) rotate(0deg); }
            50% { transform: translate(-10px, 10px) rotate(-2deg); }
          }
          @keyframes pulse-ring-glow {
            0%, 100% { transform: scale(1); opacity: 0.25; }
            50% { transform: scale(1.1); opacity: 0.45; }
          }
          @keyframes shimmer-sweep {
            0% { transform: translateX(-150%); }
            50% { transform: translateX(150%); }
            100% { transform: translateX(150%); }
          }
          @keyframes path-flow-1 {
            0% { offset-distance: 0%; opacity: 0; }
            10% { opacity: 1; }
            90% { opacity: 1; }
            100% { offset-distance: 100%; opacity: 0; }
          }
          @keyframes ambient-glow-slow {
            0%, 100% { transform: translate(0px, 0px) scale(1); }
            33% { transform: translate(8px, -8px) scale(1.03); }
            66% { transform: translate(-5px, 5px) scale(0.97); }
          }
          .animate-float-1 { animation: float-file-1 6s ease-in-out infinite; }
          .animate-float-2 { animation: float-file-2 7s ease-in-out infinite; }
          .animate-float-3 { animation: float-file-3 5s ease-in-out infinite; }
          .animate-pulse-glow { animation: pulse-ring-glow 3s ease-in-out infinite; }
          .shimmer-bg {
            background: linear-gradient(90deg, transparent, rgba(255,255,255,0.08), transparent);
            animation: shimmer-sweep 2.5s infinite;
          }
          .shimmer-bg-light {
            background: linear-gradient(90deg, transparent, rgba(0,0,0,0.03), transparent);
            animation: shimmer-sweep 2.5s infinite;
          }
        `}} />

        {/* LEFT COLUMN: Visual Panel (Sleek Theme Canvas) */}
        <div className={`w-full md:w-[45%] ${isDarkMode ? "bg-[#10120F]" : "bg-[#F4F5F0]"} border-b md:border-b-0 md:border-r border-outline-variant/30 relative overflow-hidden flex flex-col justify-between p-6 transition-colors duration-150`}>
          


          {/* Subtle Grid Pattern Overlay */}
          <div className="absolute inset-0 bg-[linear-gradient(currentColor_1px,transparent_1px),linear-gradient(90deg,currentColor_1px,transparent_1px)] bg-[size:16px_16px] opacity-[0.03] text-on-surface pointer-events-none z-0" />

          {/* Top Logo / App Title */}
          <div className="flex items-center gap-2 relative z-10">
            <NudgefileIcon className="w-7 h-7" />
            <span className="text-xs font-mono font-bold tracking-wider text-on-surface">NudgeFile</span>
          </div>

          {/* Center Visuals depending on slide */}
          <div className="flex-1 flex items-center justify-center relative z-10 my-4">
            
            {/* SCREEN 1 VISUAL: Welcome */}
            {currentSlide === 0 && (
              <div className="relative w-full max-w-[280px] h-[200px] flex items-center justify-center">
                {/* Central AI Hub Node */}
                <div className="relative w-20 h-20 bg-primary/10 border border-primary/25 rounded-2xl flex items-center justify-center shadow-lg z-20">
                  <div className="absolute inset-[-10px] rounded-3xl bg-primary/5 border border-primary/10 animate-pulse-glow" />
                  <div className="absolute inset-[-20px] rounded-[36px] bg-primary/5 border border-primary/10 animate-pulse-glow" style={{animationDelay: "1s"}} />
                  <NudgefileIcon className="w-10 h-10" />
                </div>

                {/* Floating File Node 1 */}
                <div className="absolute top-2 left-2 animate-float-1 bg-surface-container border border-outline-variant/30 shadow-2xl rounded-xl p-2.5 flex items-center gap-2 w-40 z-10">
                  <div className="w-6 h-6 rounded bg-orange-500/10 flex items-center justify-center text-orange-500 dark:text-orange-400">
                    <File className="w-3.5 h-3.5" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-[10px] font-mono text-on-surface truncate">Screenshot_93.png</div>
                    <div className="text-[8px] font-mono text-orange-500/80 dark:text-orange-400/80">Raw file detected</div>
                  </div>
                </div>

                {/* Floating File Node 2 */}
                <div className="absolute bottom-4 right-1 animate-float-2 bg-surface-container border border-outline-variant/30 shadow-2xl rounded-xl p-2.5 flex items-center gap-2 w-44 z-10">
                  <div className="w-6 h-6 rounded bg-emerald-500/10 flex items-center justify-center text-emerald-500 dark:text-emerald-400">
                    <File className="w-3.5 h-3.5" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-[10px] font-mono text-emerald-500 dark:text-emerald-400 truncate">2026_UI_Design.png</div>
                    <div className="text-[8px] font-mono text-emerald-500/80 dark:text-emerald-400/80">AI Normalized ✓</div>
                  </div>
                </div>

                {/* Floating Folder Node */}
                <div className="absolute bottom-6 left-0 animate-float-3 bg-surface-container border border-outline-variant/30 shadow-2xl rounded-xl p-2.5 flex items-center gap-2 w-32 z-10">
                  <div className="w-6 h-6 rounded bg-primary/10 flex items-center justify-center text-primary">
                    <Folder className="w-3.5 h-3.5" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-[10px] font-mono text-on-surface">/Downloads</div>
                    <div className="text-[8px] font-mono text-on-surface-variant">Active Sensor</div>
                  </div>
                </div>
              </div>
            )}

            {/* SCREEN 2 VISUAL: AI Suggestions */}
            {currentSlide === 1 && (
              <div className="w-full max-w-[270px] bg-surface-container-low border border-outline-variant/30 rounded-2xl p-4 shadow-xl space-y-3 relative overflow-hidden">
                <div className="absolute inset-0 shimmer-bg dark:shimmer-bg-light pointer-events-none" />

                <div className="flex justify-between items-center border-b border-outline-variant/30 pb-2">
                  <span className="text-[10px] font-mono text-on-surface-variant uppercase tracking-wider">AI Suggestion Engine</span>
                  <div className="flex items-center gap-1 bg-primary/10 px-1.5 py-0.5 rounded text-[8px] font-mono text-primary">
                    <Sparkles className="w-2.5 h-2.5" />
                    <span>Active</span>
                  </div>
                </div>

                {/* Messy Filename State */}
                <div className="space-y-2">
                  <div className="text-[9px] font-mono text-on-surface-variant">Raw Input Name:</div>
                  <div className="bg-surface-container p-2.5 rounded-lg border border-outline-variant/30 font-mono text-xs flex items-center gap-2 overflow-hidden text-ellipsis">
                    <File className={`w-4 h-4 flex-shrink-0 ${suggestionsStep === "messy" ? "text-orange-500 dark:text-orange-400" : "text-on-surface-variant/60"}`} />
                    <span className={`truncate transition-all duration-300 ${suggestionsStep === "messy" ? "text-orange-600 dark:text-orange-300" : "text-on-surface-variant/60"}`}>
                      Screenshot 2026-05-18 at 09.30.55.png
                    </span>
                  </div>
                </div>

                {/* Transition State */}
                <div className="h-6 flex items-center justify-center">
                  {suggestionsStep === "messy" && (
                    <div className="w-1.5 h-1.5 bg-on-surface-variant/60 rounded-full animate-bounce" />
                  )}
                  {suggestionsStep === "analyzing" && (
                    <div className="flex items-center gap-1.5 text-primary text-[10px] font-mono animate-pulse">
                      <Sparkles className="w-3.5 h-3.5 animate-spin" style={{ animationDuration: "3s" }} />
                      <span>Local AI resolving pattern...</span>
                    </div>
                  )}
                  {suggestionsStep === "clean" && (
                    <div className="flex items-center gap-1 text-emerald-600 dark:text-emerald-400 text-[10px] font-mono animate-bounce">
                      <Check className="w-3 h-3" />
                      <span>Match found</span>
                    </div>
                  )}
                </div>

                {/* AI Suggested State */}
                <div className="space-y-2">
                  <div className="text-[9px] font-mono text-on-surface-variant">AI Target Output:</div>
                  <div className={`p-2.5 rounded-lg border font-mono text-xs flex items-center gap-2 transition-all duration-500 ${
                    suggestionsStep === "clean" 
                      ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-600 dark:text-emerald-400 scale-[1.02]" 
                      : "bg-surface-container border-outline-variant/30 text-on-surface-variant/60"
                  }`}>
                    <Sparkles className={`w-4 h-4 flex-shrink-0 ${suggestionsStep === "clean" ? "text-emerald-600 dark:text-emerald-400" : "text-on-surface-variant/60"}`} />
                    <span className="truncate">
                      {suggestionsStep === "clean" 
                        ? "20260518_Onboarding_UI.png" 
                        : "••••••••••••••••••••••••.png"
                      }
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* SCREEN 3 VISUAL: Folder Automation */}
            {currentSlide === 2 && (
              <div className="w-full max-w-[290px] h-[190px] flex items-center justify-between relative">
                
                {/* SVG Connecting Tracks */}
                <svg className="absolute inset-0 w-full h-full pointer-events-none" style={{zIndex: 1}}>
                  {/* Track 1: Top Right */}
                  <path 
                    d="M 60 95 C 100 95, 120 40, 210 40" 
                    fill="none" 
                    className="stroke-on-surface/20"
                    strokeWidth="2" 
                    strokeDasharray="4,4" 
                  />
                  {/* Track 2: Bottom Right */}
                  <path 
                    d="M 60 95 C 100 95, 120 150, 210 150" 
                    fill="none" 
                    className="stroke-on-surface/20"
                    strokeWidth="2" 
                    strokeDasharray="4,4" 
                  />
                  
                  {/* Animated File Particle 1 (PDF) */}
                  <circle r="4" className="fill-primary" style={{
                    offsetPath: "path('M 60 95 C 100 95, 120 40, 210 40')",
                    animation: "path-flow-1 4s infinite linear"
                  }} />

                  {/* Animated File Particle 2 (ZIP) */}
                  <circle r="4" className="fill-amber-500 dark:fill-amber-400" style={{
                    offsetPath: "path('M 60 95 C 100 95, 120 150, 210 150')",
                    animation: "path-flow-1 4s infinite linear",
                    animationDelay: "2s"
                  }} />
                </svg>

                {/* Source Folder (Left) */}
                <div className="flex flex-col items-center gap-1.5 relative z-10">
                  <div className="w-14 h-14 rounded-2xl bg-surface-container-high border border-outline-variant/30 flex flex-col items-center justify-center shadow-lg relative">
                    <Folder className="w-6 h-6 text-on-surface-variant" />
                    <span className="text-[8px] font-mono text-primary bg-primary/10 px-1 rounded-full absolute -top-1 -right-1">IN</span>
                  </div>
                  <span className="text-[10px] font-mono text-on-surface-variant">/Downloads</span>
                </div>

                {/* Middle Rule Filter Icon */}
                <div className="w-9 h-9 rounded-full bg-surface-container border border-outline-variant/30 flex items-center justify-center relative z-10 shadow-lg">
                  <FolderSync className="w-4 h-4 text-primary" />
                </div>

                {/* Target Folders (Right) */}
                <div className="flex flex-col gap-6 relative z-10">
                  {/* Target 1: Documents */}
                  <div className="flex items-center gap-2 bg-surface-container border border-outline-variant/30 px-2.5 py-1.5 rounded-xl w-32 shadow-md">
                    <Folder className="w-4.5 h-4.5 text-primary flex-shrink-0" />
                    <div className="min-w-0">
                      <div className="text-[9px] font-mono text-on-surface truncate">/Documents</div>
                      <div className="text-[7px] font-mono text-on-surface-variant/70">Filters: .pdf, .docx</div>
                    </div>
                  </div>

                  {/* Target 2: Backups */}
                  <div className="flex items-center gap-2 bg-surface-container border border-outline-variant/30 px-2.5 py-1.5 rounded-xl w-32 shadow-md">
                    <Folder className="w-4.5 h-4.5 text-amber-500 dark:text-amber-400 flex-shrink-0" />
                    <div className="min-w-0">
                      <div className="text-[9px] font-mono text-on-surface truncate">/Backups</div>
                      <div className="text-[7px] font-mono text-on-surface-variant/70">Filters: .zip, .rar</div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* SCREEN 4 VISUAL: Change History & Undo */}
            {currentSlide === 3 && (
              <div className="w-full max-w-[280px] space-y-3.5 relative">
                
                {/* Simulated Notification Toast */}
                <div className={`bg-surface-container border border-outline-variant/30 p-3 rounded-2xl shadow-xl transition-all duration-500 flex items-center justify-between ${
                  undoStep === "reverted" ? "opacity-100 translate-y-0" : "opacity-0 -translate-y-2 pointer-events-none"
                }`}>
                  <div className="flex items-center gap-2">
                    <div className="w-4 h-4 rounded-full bg-orange-500/20 flex items-center justify-center">
                      <Undo2 className="w-2.5 h-2.5 text-orange-600 dark:text-orange-400" />
                    </div>
                    <span className="text-[9px] font-mono text-on-surface">Reverted rename action</span>
                  </div>
                  <span className="text-[8px] font-mono text-on-surface-variant">1s ago</span>
                </div>

                {/* History Card Row */}
                <div className={`p-4 bg-surface-container-low border rounded-2xl shadow-xl space-y-3 transition-all duration-300 relative ${
                  undoStep === "reverted" ? "border-orange-500/40" : "border-outline-variant/30"
                }`}>
                  {/* Card Header */}
                  <div className="flex justify-between items-center text-[8px] font-mono text-on-surface-variant">
                    <span>TRANSACTION LOG</span>
                    <span className={`px-1.5 py-0.5 rounded-md ${
                      undoStep === "reverted" ? "bg-orange-500/10 text-orange-600 dark:text-orange-400" : "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                    }`}>
                      {undoStep === "reverted" ? "REVERTED" : "COMPLETED"}
                    </span>
                  </div>

                  {/* Name Fields */}
                  <div className="space-y-1">
                    <div className="text-[9px] font-mono text-on-surface-variant">File Output Name:</div>
                    <div className="font-mono text-xs truncate">
                      {undoStep === "reverted" ? (
                        <span className="text-on-surface-variant line-through">20260518_Onboarding_UI.png</span>
                      ) : (
                        <span className="text-emerald-600 dark:text-emerald-400">20260518_Onboarding_UI.png</span>
                      )}
                    </div>
                    {undoStep === "reverted" && (
                      <div className="font-mono text-xs text-orange-600 dark:text-orange-400 truncate flex items-center gap-1">
                        <ArrowLeft className="w-3 h-3" />
                        <span>Screenshot_93.png</span>
                      </div>
                    )}
                  </div>

                  {/* Undo Button Action */}
                  <div className="flex justify-end pt-1">
                    <button className={`px-2.5 py-1 rounded-lg text-[9px] font-mono font-bold border transition-all flex items-center gap-1 ${
                      undoStep === "hovering" ? "bg-orange-500/20 border-orange-500/40 text-orange-600 dark:text-orange-400 scale-95" :
                      undoStep === "clicked" ? "bg-orange-500/80 border-orange-500 text-white scale-90" :
                      undoStep === "reverted" ? "bg-surface-container border-outline-variant/30 text-on-surface-variant/60 cursor-not-allowed" :
                      "bg-surface-container-high border-outline-variant/30 text-on-surface"
                    }`}>
                      <Undo2 className="w-2.5 h-2.5" />
                      <span>Undo</span>
                    </button>
                  </div>
                </div>

                {/* Animated Mouse Cursor Pointer */}
                {undoStep !== "reverted" && (
                  <div className={`absolute pointer-events-none transition-all duration-1000 z-30 ${
                    undoStep === "done" ? "bottom-0 right-4 translate-y-6 opacity-0" :
                    undoStep === "hovering" ? "bottom-4 right-12 translate-x-2 translate-y-1 opacity-100" :
                    undoStep === "clicked" ? "bottom-4 right-12 translate-x-2 translate-y-1 opacity-100 scale-90" :
                    "opacity-0"
                  }`}>
                    {/* Simulated OS Arrow Cursor */}
                    <svg width="12" height="17" viewBox="0 0 12 17" fill="none">
                      <path d="M0 0V15.7L4.5 11.2L9.2 16.5L11.5 14.5L6.8 9.2L11.8 9V0H0Z" className="fill-on-surface stroke-surface" strokeWidth="1.5" />
                    </svg>
                  </div>
                )}
              </div>
            )}

          </div>

          {/* Bottom Footnote Info */}
          <div className="text-[10px] font-mono text-on-surface-variant text-center relative z-10">
            {currentSlide === 0 && "Visualizing workflow pipelines"}
            {currentSlide === 1 && "Simulating AI suggestion mappings"}
            {currentSlide === 2 && "Simulating directory extensions filters"}
            {currentSlide === 3 && "Simulating rollback transactions logs"}
          </div>

        </div>

        {/* RIGHT COLUMN: Content Panel (Adapts to Light/Dark Mode) */}
        <div className="flex-1 p-8 flex flex-col justify-between h-full bg-surface text-on-surface select-none">
          
          {/* Header step marker */}
          <div className="flex justify-between items-center">
            <span className="text-[10px] font-mono font-bold text-primary tracking-wider uppercase">Setup Process</span>
            <div className="flex items-center gap-4">
              <span className="text-[10px] font-mono text-on-surface-variant/60">Step {currentSlide + 2} of 5</span>
              <button 
                onClick={() => setShowOnboarding(false)}
                className="p-1.5 rounded-full hover:bg-surface-container-high/50 border border-transparent hover:border-outline-variant/30 text-on-surface-variant hover:text-on-surface transition-all cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Core Slide Content */}
          <div className="flex-1 flex flex-col justify-center max-w-md mx-auto w-full my-4">
            
            {/* Title & Subtitle */}
            <div className="space-y-1.5">
              <h2 className="text-2xl font-bold font-display tracking-tight text-on-surface flex items-center gap-2">
                {slides[currentSlide].title}
                {currentSlide === 1 && <Sparkles className="w-5 h-5 text-primary" />}
                {currentSlide === 2 && <Workflow className="w-5 h-5 text-primary" />}
                {currentSlide === 3 && <Undo2 className="w-5 h-5 text-primary" />}
              </h2>
              <p className="text-xs text-on-surface-variant/75 font-mono leading-relaxed">
                {slides[currentSlide].subtitle}
              </p>
            </div>

            {/* Core Feature Bullet Points */}
            <div className="mt-6 space-y-4">
              {slides[currentSlide].points.map((point, index) => (
                <div key={index} className="flex gap-3 items-start group">
                  <div className="w-7 h-7 rounded-lg bg-surface-container-high border border-outline-variant/30 flex items-center justify-center text-sm shadow-sm flex-shrink-0 group-hover:scale-105 transition-transform">
                    {point.icon}
                  </div>
                  <div className="space-y-0.5">
                    <h4 className="text-xs font-mono font-bold text-on-surface group-hover:text-primary transition-colors">
                      {point.title}
                    </h4>
                    <p className="text-[11px] font-sans text-on-surface-variant/70 leading-normal">
                      {point.desc}
                    </p>
                  </div>
                </div>
              ))}
            </div>

          </div>

          {/* Bottom Actions and Navigation Stepper */}
          <div className="flex justify-between items-center border-t border-outline-variant/20 pt-5">
            
            {/* Left Action: Skip or Back */}
            {currentSlide > 0 ? (
              <button 
                onClick={handleBack}
                className="px-4 py-2 border border-outline-variant/40 rounded-full hover:border-outline-variant/80 hover:bg-surface-container-low text-xs font-mono font-bold text-on-surface-variant hover:text-on-surface transition-all flex items-center gap-1.5 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>{t("onboarding.back", "Back")}</span>
              </button>
            ) : (
              <button 
                onClick={() => setShowOnboarding(false)}
                className="px-4 py-2 border border-transparent rounded-full hover:bg-surface-container-low text-xs font-mono font-bold text-on-surface-variant/60 hover:text-on-surface transition-all cursor-pointer"
              >
                {t("onboarding.skipTour", "Skip Tour")}
              </button>
            )}

            {/* Stepper Dots Indicator */}
            <div className="flex gap-1.5">
              {slides.map((_, index) => (
                <button
                  key={index}
                  onClick={() => setCurrentSlide(index)}
                  className={`w-2.5 h-1.5 rounded-full transition-all duration-300 ${
                    currentSlide === index 
                      ? "bg-primary w-5" 
                      : "bg-outline-variant hover:bg-on-surface-variant/30"
                  }`}
                  aria-label={`Go to slide ${index + 1}`}
                />
              ))}
            </div>

            {/* Right Action: Next or Get Started */}
            <button 
              onClick={handleNext}
              className="px-4.5 py-2 rounded-full bg-primary hover:bg-primary-container text-on-primary hover:text-on-primary-container text-xs font-mono font-bold transition-all shadow-md flex items-center gap-1.5 hover:scale-[1.02] cursor-pointer"
            >
              <span>{currentSlide === slides.length - 1 ? t("onboarding.finish", "Finish") : t("onboarding.next", "Next")}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>

          </div>

        </div>

      </div>
    </div>
  );
}
