/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from "react";
import { WorkspaceProvider, useWorkspace, useWorkspaceTheme } from "./components/WorkspaceContext";
import Sidebar from "./components/Sidebar";
import Header from "./components/Header";
import WorkspaceStatus from "./components/WorkspaceStatus";
import SmartSuggestions from "./components/SmartSuggestions";
import CommandBar from "./components/CommandBar";
import ActivityLogView from "./components/ActivityLogView";
import MonitoredFoldersView from "./components/MonitoredFoldersView";
import RecentRenamesView from "./components/RecentRenamesView";
import RulesView from "./components/RulesView";
import SettingsView from "./components/SettingsView";
import FileTree from "./components/FileTree";
import FilePreviewPanel from "./components/FilePreviewPanel";
import FileOrganiserView from "./components/FileOrganiserView";
import SmartDuplicatesView from "./components/SmartDuplicatesView";
import OnboardingModal from "./components/OnboardingModal";
import UpgradeModal from "./components/UpgradeModal";
import LanguageSelectionScreen from "./components/LanguageSelectionScreen";
import { useTranslation } from "react-i18next";


import { Loader2, RefreshCw, AlertCircle, Cpu, X } from "lucide-react";

function WorkspaceDashboard() {
  const { t } = useTranslation();

  const { 
    activeTab, 
    setActiveTab,
    notification, 
    isScanning,
    setIsScanning,
    addNotification,
    showOnboarding,
    isInitializing,
    initError,
    retryInitialization,
    langConfirmed,
    setLangConfirmed,
    showOllamaConsent,
    setShowOllamaConsent,
    showOllamaDeclineAlert,
    setShowOllamaDeclineAlert,
    startOllamaInstall
  } = useWorkspace();

  const { isDarkMode } = useWorkspaceTheme();

  const scrollContainerRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTop = 0;
    }
  }, [activeTab]);

  if (isInitializing) {
    return (
      <div className={`h-screen ${isDarkMode ? "bg-[#10120F] text-[#e3e3dc]" : "bg-[#F4F5F0] text-[#141711]"} font-sans antialiased flex flex-col items-center justify-center p-4 relative overflow-hidden`}>
        {/* Subtle grid pattern background */}
        <div className="absolute inset-0 bg-[linear-gradient(currentColor_1px,transparent_1px),linear-gradient(90deg,currentColor_1px,transparent_1px)] bg-[size:32px_32px] opacity-[0.03] text-on-surface pointer-events-none" />
        
        <div className="flex flex-col items-center max-w-sm text-center space-y-6 relative z-10 animate-pulse duration-3000">
          {/* Centered logo with glow animation */}
          <div className="relative">
            <div className="absolute inset-0 bg-[#9CD877]/20 blur-xl rounded-full animate-pulse" />
            <div className={`relative p-5 ${isDarkMode ? "bg-[#121410] border-white/5" : "bg-white border-[#ccd2c2]"} rounded-3xl border shadow-2xl flex items-center justify-center`}>
              <svg 
                viewBox="0 0 40 40" 
                fill="none" 
                className="w-12 h-12" 
                xmlns="http://www.w3.org/2000/svg"
              >
                <path d="M 4 22 L 4 36 H 18 Z" fill="#9CD877" />
                <path d="M 4 4 L 26 26 V 4 H 36 V 36 H 26 L 4 14 Z" fill="#9CD877" />
              </svg>
            </div>
          </div>

          <div className="space-y-2 flex flex-col items-center">
            <h2 className="text-lg font-bold tracking-tight text-on-surface font-mono">NudgeFile</h2>
            <p className="text-xs text-on-surface-variant/60 font-mono flex items-center gap-2">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-[#9CD877]" />
              {t("common.loading", "Nudgefile is preparing your workspace...")}
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (initError) {
    return (
      <div className={`h-screen ${isDarkMode ? "bg-[#10120F] text-[#e3e3dc]" : "bg-[#F4F5F0] text-[#141711]"} font-sans antialiased flex flex-col items-center justify-center p-4 relative overflow-hidden`}>
        {/* Subtle grid pattern background */}
        <div className="absolute inset-0 bg-[linear-gradient(currentColor_1px,transparent_1px),linear-gradient(90deg,currentColor_1px,transparent_1px)] bg-[size:32px_32px] opacity-[0.03] text-on-surface pointer-events-none" />
        
        <div className={`flex flex-col items-center max-w-sm text-center space-y-6 p-8 ${isDarkMode ? "bg-[#121410] border-white/5" : "bg-white border-[#ccd2c2]"} rounded-3xl border shadow-2xl relative z-10`}>
          <div className="p-3.5 bg-red-500/10 rounded-2xl border border-red-500/20 text-red-400">
            <AlertCircle className="w-6 h-6" />
          </div>

          <div className="space-y-2">
            <h2 className="text-md font-bold tracking-tight text-on-surface font-mono uppercase">{t("settings.accessRestricted", "Failed to restore workspace")}</h2>
            <p className="text-xs text-on-surface-variant/60 font-mono leading-relaxed">{initError}</p>
          </div>

          <button
            onClick={() => retryInitialization()}
            className="flex items-center justify-center gap-2 w-full py-2.5 px-4 bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/25 rounded-xl text-xs font-mono font-bold transition-all cursor-pointer shadow-lg active:scale-95"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            {t("settings.resetCacheBtn", "Retry Connection")}
          </button>
        </div>
      </div>
    );
  }

  if (!langConfirmed) {
    return <LanguageSelectionScreen onConfirm={() => setLangConfirmed(true)} />;
  }

  if (showOnboarding) {
    return (
      <div className={`h-screen ${isDarkMode ? "bg-[#10120F]" : "bg-[#F4F5F0]"} text-on-background font-sans antialiased flex items-center justify-center p-4 relative overflow-hidden`}>
        <OnboardingModal />
      </div>
    );
  }

  return (
    <div className="h-screen overflow-hidden bg-background text-on-background font-sans antialiased selection:bg-primary/20 selection:text-primary transition-colors duration-150">
      {/* Fixed Sidebar */}
      <Sidebar />

      {/* Main Container */}
      <main className="ml-60 h-screen flex flex-col relative overflow-hidden">
        {/* Top Sticky Header */}
        <Header />

        {/* Scrollable Workspace Body */}
        <div ref={scrollContainerRef} className="flex-1 overflow-y-auto w-full">
          <div className="px-8 py-8 w-full max-w-7xl mx-auto relative">
            {/* Organiser Tab (Workflow Automation & Rules Engine) */}
            <div
              className={`w-full transition-all duration-300 ease-out ${
                activeTab === "organiser" || activeTab === "rules"
                  ? "opacity-100 translate-y-0 pointer-events-auto relative z-10"
                  : "hidden"
              }`}
            >
              <FileOrganiserView />
            </div>

            {/* Duplicates Tab */}
            <div
              className={`w-full transition-all duration-300 ease-out ${
                activeTab === "duplicates"
                  ? "opacity-100 translate-y-0 pointer-events-auto relative z-10"
                  : "hidden"
              }`}
            >
              <SmartDuplicatesView />
            </div>

            {/* Settings Tab */}
            <div
              className={`w-full transition-all duration-300 ease-out ${
                activeTab === "settings"
                  ? "opacity-100 translate-y-0 pointer-events-auto relative z-10"
                  : "hidden"
              }`}
            >
              <SettingsView />
            </div>

            {/* Renames Tab */}
            <div
              className={`w-full transition-all duration-300 ease-out ${
                activeTab === "renames"
                  ? "opacity-100 translate-y-0 pointer-events-auto relative z-10"
                  : "hidden"
              }`}
            >
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                {/* Left Area: Recent Renames list */}
                <div className="col-span-12 lg:col-span-8 space-y-8 min-w-0">
                  <div className="p-6 rounded-2xl border bg-surface-container-lowest border-outline-variant/20 shadow-sm transition-colors duration-150">
                    <RecentRenamesView />
                  </div>
                </div>
                
                {/* Right Area: File Preview Panel only */}
                <div className="col-span-12 lg:col-span-4 space-y-8">
                  <FilePreviewPanel />
                </div>
              </div>
            </div>

            {/* Folders Tab */}
            <div
              className={`w-full transition-all duration-300 ease-out ${
                activeTab === "folders"
                  ? "opacity-100 translate-y-0 pointer-events-auto relative z-10"
                  : "hidden"
              }`}
            >
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                {/* Left Area: Monitored Folders + File Tree + Activity Log */}
                <div className="col-span-12 lg:col-span-8 space-y-8 min-w-0">
                  <div className="p-6 rounded-2xl border bg-surface-container-lowest border-outline-variant/20 shadow-sm transition-colors duration-150">
                    <MonitoredFoldersView />
                  </div>
                  <div className="p-6 rounded-2xl border bg-surface-container-lowest border-outline-variant/20 shadow-sm transition-colors duration-150">
                    <FileTree />
                  </div>
                  <div className="p-6 rounded-2xl border bg-surface-container-lowest border-outline-variant/20 shadow-sm transition-colors duration-150">
                    <ActivityLogView />
                  </div>
                </div>
                
                {/* Right Area: Preview + Status + Suggestions */}
                <div className="col-span-12 lg:col-span-4 space-y-8">
                  <FilePreviewPanel />
                  <WorkspaceStatus />
                  <div className="p-6 rounded-2xl border bg-surface-container-lowest border-outline-variant/20 shadow-sm transition-colors duration-150">
                    <SmartSuggestions />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Central keyboard Spotlight popup */}
        <CommandBar />

        {/* High-fidelity Onboarding Walkthrough Tour */}
        <OnboardingModal />

        {/* Premium Upgrade Modal */}
        <UpgradeModal />

        {/* Hoisted Ollama Consent Modal */}
        {showOllamaConsent && (
          <div className="fixed inset-0 bg-[#000000]/60 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
            <div className={`w-full max-w-md p-6 ${!isDarkMode ? "bg-[#F4F5F0] border-[#DCE9D1] text-[#1b1e1a]" : "bg-[#1b1b1e] border-white/5 text-[#ededef]"} rounded-3xl border shadow-2xl space-y-5 text-center`}>
              <div className="flex flex-col items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-primary/10 flex items-center justify-center text-primary">
                  <Cpu className="w-6 h-6 animate-pulse" />
                </div>
                <h3 className="text-base font-bold font-mono uppercase tracking-wide">
                  Run AI Locally with Ollama
                </h3>
              </div>
              
              <p className="text-xs leading-relaxed opacity-85 font-sans">
                NudgeFile uses Ollama to process image and file data entirely on your device. Your data never leaves your computer and remains private.
                <br /><br />
                To enable AI-powered file organization, Ollama must be installed locally.
              </p>

              {/* Privacy Message Checklist */}
              <div className={`p-3.5 rounded-2xl border text-left font-mono text-[11px] space-y-1.5 ${!isDarkMode ? "bg-white/50 border-[#DCE9D1]" : "bg-black/20 border-white/5"}`}>
                <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400">
                  <span className="font-bold">✓</span>
                  <span>Processed locally</span>
                </div>
                <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400">
                  <span className="font-bold">✓</span>
                  <span>No cloud uploads</span>
                </div>
                <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400">
                  <span className="font-bold">✓</span>
                  <span>Private by design</span>
                </div>
                <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400">
                  <span className="font-bold">✓</span>
                  <span>Files remain on device</span>
                </div>
              </div>

              <div className="flex gap-3">
                <button
                  onClick={() => {
                    setShowOllamaConsent(false);
                    startOllamaInstall();
                  }}
                  className="flex-1 py-2.5 rounded-xl bg-primary text-on-primary font-mono text-xs font-bold hover:opacity-90 transition-all cursor-pointer text-center"
                >
                  Install Ollama
                </button>
                <button
                  onClick={() => {
                    setShowOllamaConsent(false);
                    setShowOllamaDeclineAlert(true);
                  }}
                  className={`flex-1 py-2.5 rounded-xl font-mono text-xs font-bold border transition-all cursor-pointer text-center ${!isDarkMode ? "bg-white border-zinc-200 hover:bg-zinc-50" : "bg-surface-container border-outline-variant/30 hover:bg-surface-container-high"}`}
                >
                  Not Now
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Hoisted Decline Alert Modal */}
        {showOllamaDeclineAlert && (
          <div className="fixed inset-0 bg-[#000000]/60 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
            <div className={`w-full max-w-md p-6 ${!isDarkMode ? "bg-[#F4F5F0] border-[#DCE9D1] text-[#1b1e1a]" : "bg-[#1b1b1e] border-white/5 text-[#ededef]"} rounded-3xl border shadow-2xl space-y-5 text-center`}>
              <div className="flex flex-col items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-error/10 flex items-center justify-center text-error">
                  <X className="w-6 h-6" />
                </div>
                <h3 className="text-base font-bold font-mono uppercase tracking-wide text-error">
                  AI Features Unavailable
                </h3>
              </div>

              <p className="text-xs leading-relaxed opacity-85 font-sans">
                Ollama is required for AI-powered image understanding and intelligent file naming.
                <br /><br />
                Without Ollama, image-based AI features will remain unavailable.
              </p>

              <div className="flex flex-col gap-2">
                <button
                  onClick={() => setShowOllamaDeclineAlert(false)}
                  className="w-full py-2.5 rounded-xl bg-primary text-on-primary font-mono text-xs font-bold hover:opacity-90 transition-all cursor-pointer text-center"
                >
                  Close
                </button>
                <a
                  href="https://ollama.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[11px] font-mono text-primary hover:underline cursor-pointer py-1"
                >
                  Learn More
                </a>
              </div>
            </div>
          </div>
        )}

        {/* Pop-up Bottom Quick Status Toast Element */}
        {notification && notification.show && (
          <div className="fixed bottom-8 left-1/2 -translate-x-1/2 flex items-center gap-3 px-4.5 py-3.5 bg-surface-container-highest/90 glass-panel border border-outline/30 rounded-full shadow-2xl z-50 animate-bounce duration-1000">
            <div className="relative flex items-center justify-center">
              <span className="absolute inline-flex h-2.5 w-2.5 rounded-full bg-primary opacity-75 animate-ping"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-primary"></span>
            </div>
            
            <span className="text-xs font-mono font-medium text-on-surface">
              {notification.message}
            </span>
            
            <div className="w-[1px] h-3.5 bg-outline/20 mx-1"></div>
            
            {notification.actionLabel && notification.actionCallback ? (
              <button 
                onClick={notification.actionCallback}
                className="text-xs font-bold text-primary hover:underline font-mono cursor-pointer"
              >
                {notification.actionLabel}
              </button>
            ) : (
              <button 
                onClick={() => {
                  setActiveTab("folders");
                  setIsScanning(true);
                  addNotification("Viewing folder scanner logs...");
                }}
                className="text-xs font-bold text-primary hover:underline font-mono cursor-pointer"
              >
                View
              </button>
            )}
          </div>
        )}
      </main>
    </div>
  );
}

export default function App() {
  return (
    <WorkspaceProvider>
      <WorkspaceDashboard />
    </WorkspaceProvider>
  );
}
