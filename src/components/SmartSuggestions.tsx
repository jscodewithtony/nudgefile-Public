/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from "react";
import { useWorkspace, useWorkspaceTheme, useWorkspaceSuggestions } from "./WorkspaceContext";
import UpgradeBanner from "./UpgradeBanner";
import { getQuotaStatus, getQuotaLabel } from "../utils/aiUsage";
import { Sparkles, ArrowRight, X, Loader2, Wand2, Cpu } from "lucide-react";

export default function SmartSuggestions() {
  const {
    pricingTier,
    aiUsage,
    settings,
    localAiStatus,
    updateSetting,
    installStatus,
    startOllamaInstall,
    retryOllamaConnection,
    showOllamaConsent,
    setShowOllamaConsent,
    showOllamaDeclineAlert,
    setShowOllamaDeclineAlert,
  } = useWorkspace();

  const {
    suggestions,
    applySuggestion,
    dismissSuggestion,
    loadingAI,
    askGroqForSuggestions,
    aiMode,
  } = useWorkspaceSuggestions();

  const { isDarkMode } = useWorkspaceTheme();
  const [customInput, setCustomInput] = useState("");
  const [customInstructions, setCustomInstructions] = useState("");
  const [applyingCustom, setApplyingCustom] = useState(false);
  const [activePlayground, setActivePlayground] = useState(false);

  const quotaStatus = getQuotaStatus(pricingTier, aiUsage);
  const quotaLabel = getQuotaLabel(pricingTier, aiUsage);
  const isQuotaExhausted = !quotaStatus.canUseCloudAI;

  const handleCustomAISuggest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customInput.trim()) return;

    setApplyingCustom(true);
    const flist = customInput.split("\n").map(f => f.trim()).filter(Boolean);

    try {
      if (customInstructions.trim()) {
        const res = await fetch("/api/groq/apply-custom-rule", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ filenames: flist, ruleDetails: customInstructions })
        });
        const data = await res.json();
        if (data.suggestions) {
          askGroqForSuggestions(flist);
        }
      } else {
        await askGroqForSuggestions(flist);
      }
      setCustomInput("");
      setCustomInstructions("");
      setActivePlayground(false);
    } catch (err) {
      console.error(err);
    } finally {
      setApplyingCustom(false);
    }
  };

  const isLocalOffline = settings.aiEngine === "local" && localAiStatus !== "Ollama Online";

  return (
    <div className="space-y-6" id="tutorial-suggestions-panel">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-on-surface">
          <Sparkles className="w-5 h-5 text-secondary animate-pulse" />
          <h3 className="font-display font-semibold text-sm">Smart Suggestions</h3>
        </div>

        <button
          onClick={() => askGroqForSuggestions()}
          disabled={loadingAI || isLocalOffline}
          className="text-[10px] font-mono font-bold text-secondary hover:underline flex items-center gap-1 bg-secondary-container/15 px-2 py-1 rounded border border-secondary/20 disabled:opacity-40 cursor-pointer"
        >
          {loadingAI ? <Loader2 className="w-3 h-3 animate-spin" /> : <Wand2 className="w-3 h-3" />}
          AI Scan Now
        </button>
      </div>

      {/* Segmented AI Engine Toggle — Hidden since only Ollama is supported */}
      {/*
      <div
        className="relative flex p-1 bg-surface-container rounded-xl border border-outline-variant/15 overflow-hidden"
        style={{ isolation: "isolate" }}
      >
        <div
          aria-hidden="true"
          className="absolute top-1 bottom-1 left-1 w-[calc(50%-4px)] rounded-[10px] bg-surface-container-high border border-outline-variant/20 shadow-sm"
          style={{
            transform: settings.aiEngine === "cloud" ? "translateX(calc(100% + 8px))" : "translateX(0)",
            transition: "transform 220ms cubic-bezier(0.22, 1, 0.36, 1)",
            willChange: "transform",
            backfaceVisibility: "hidden",
          }}
        />
        <button
          onClick={() => updateSetting("aiEngine", "local")}
          className="relative flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-[10px] text-xs font-mono font-semibold cursor-pointer z-10 outline-none select-none"
          style={{
            color: settings.aiEngine === "local"
              ? "var(--color-secondary)"
              : "color-mix(in srgb, var(--color-on-surface-variant) 60%, transparent)",
            transition: "color 180ms ease",
          }}
        >
          <Cpu className="w-3.5 h-3.5 flex-shrink-0" />
          Local AI
        </button>
        <button
          onClick={() => updateSetting("aiEngine", "cloud")}
          className="relative flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-[10px] text-xs font-mono font-semibold cursor-pointer z-10 outline-none select-none"
          style={{
            color: settings.aiEngine === "cloud"
              ? "var(--color-primary)"
              : "color-mix(in srgb, var(--color-on-surface-variant) 60%, transparent)",
            transition: "color 180ms ease",
          }}
        >
          <Sparkles className="w-3.5 h-3.5 flex-shrink-0" />
          Cloud AI
        </button>
      </div>
      */}

      {isLocalOffline ? (
        /* Setup / installer card for local Ollama */
        <div className="p-5 rounded-2xl bg-surface-container-low border border-outline-variant/30 space-y-4 shadow-xl">
          <div className="flex items-start gap-3">
            <div className={`p-2.5 rounded-xl border flex-shrink-0 ${
              localAiStatus === "Checking..." || localAiStatus === "Connecting..."
                ? "bg-primary/10 text-primary border-primary/20"
                : localAiStatus === "Model Missing"
                ? "bg-amber-500/10 text-amber-500 border-amber-500/20"
                : localAiStatus === "Retry Failed" || localAiStatus === "Ollama Offline"
                ? "bg-error/10 text-error border-error/20"
                : "bg-amber-500/10 text-amber-500 border border-amber-500/20"
            }`}>
              {localAiStatus === "Checking..." || localAiStatus === "Connecting..." ? (
                <Loader2 className="w-6 h-6 animate-spin text-primary" />
              ) : (
                <Cpu className="w-6 h-6 animate-pulse" />
              )}
            </div>
            <div>
              <h4 className="text-xs font-mono font-bold text-on-surface uppercase tracking-wider">Local AI Setup</h4>
              <p className="text-[11px] text-on-surface-variant/75 mt-1 leading-relaxed">
                {localAiStatus === "Checking..." && "Checking local Ollama status..."}
                {localAiStatus === "Connecting..." && "Connecting to local port 11434..."}
                {localAiStatus === "Model Missing" && "Ollama is running, but the required llama3.2-vision model is missing."}
                {localAiStatus === "Ollama Offline" && "Ollama is not running"}
                {localAiStatus === "Retry Failed" && "Local AI Offline"}
                {localAiStatus !== "Checking..." && localAiStatus !== "Connecting..." && localAiStatus !== "Model Missing" && localAiStatus !== "Ollama Offline" && localAiStatus !== "Retry Failed" && "Ollama is required to run high-performance AI models completely offline."}
              </p>
            </div>
          </div>

          {/* Installation Progress & Action */}
          {installStatus.state !== "idle" && installStatus.state !== "completed" ? (
            <div className="space-y-4">
              {installStatus.state === "downloading" && (
                <div className="space-y-2.5">
                  <div className="flex justify-between items-center text-[10px] font-mono text-on-surface-variant/70">
                    <span>Downloading Ollama Setup...</span>
                    <span className="font-bold">{installStatus.progress}%</span>
                  </div>
                  <div className="h-2 w-full bg-surface-container-high rounded-full overflow-hidden border border-outline-variant/20">
                    <div
                      className="h-full bg-amber-500 transition-all duration-300 rounded-full"
                      style={{ width: `${installStatus.progress}%` }}
                    />
                  </div>
                </div>
              )}

              {(installStatus.state === "installing" || installStatus.state === "starting") && (
                <div className="flex flex-col items-center justify-center py-4 space-y-3 bg-surface-container-high/40 rounded-xl border border-outline-variant/10">
                  <Loader2 className="w-6 h-6 animate-spin text-amber-500" />
                  <div className="text-center">
                    <p className="text-[11px] font-mono font-bold text-on-surface">
                      {installStatus.state === "installing" ? "Running Installer..." : "Starting Ollama Daemon..."}
                    </p>
                    <p className="text-[10px] text-on-surface-variant/60 mt-0.5 px-2">
                      {installStatus.state === "installing"
                        ? "Please accept any administrator permission prompts."
                        : "Connecting to local port 11434..."}
                    </p>
                  </div>
                </div>
              )}

              {installStatus.state === "pulling_model" && (
                <div className="space-y-2.5">
                  <div className="flex justify-between items-center text-[10px] font-mono text-on-surface-variant/70">
                    <span>Downloading AI model...</span>
                    <span className="font-bold">{installStatus.progress}%</span>
                  </div>
                  <div className="h-2 w-full bg-surface-container-high rounded-full overflow-hidden border border-outline-variant/20">
                    <div
                      className="h-full bg-secondary transition-all duration-300 rounded-full"
                      style={{ width: `${installStatus.progress}%` }}
                    />
                  </div>
                  <p className="text-[9px] text-on-surface-variant/50 text-center font-mono leading-relaxed">
                    This might take a minute depending on your internet connection.
                  </p>
                </div>
              )}

              {installStatus.state === "error" && (
                <div className="space-y-3">
                  <div className="p-3 bg-error-container/10 border border-error/20 rounded-xl">
                    <p className="text-xs font-mono font-bold text-error">✕ Installation Error</p>
                    <p className="text-[10px] text-on-surface-variant/80 mt-1 leading-relaxed">
                      {installStatus.error || "An unknown error occurred during installation."}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => setShowOllamaConsent(true)}
                      className="flex-1 py-2.5 rounded-xl bg-amber-500 text-surface font-mono text-xs font-bold hover:bg-amber-600 transition-all shadow-md cursor-pointer text-center"
                    >
                      Retry Setup
                    </button>
                    <button
                      onClick={() => retryOllamaConnection()}
                      className="px-4 py-2.5 rounded-xl bg-surface text-on-surface border border-outline-variant/30 font-mono text-xs font-bold hover:bg-surface-container transition-all cursor-pointer text-center"
                    >
                      Retry Check
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              {localAiStatus === "Model Missing" && (
                <div className="space-y-2">
                  <button
                    onClick={() => setShowOllamaConsent(true)}
                    className="w-full py-2.5 rounded-xl bg-amber-500 text-surface font-mono text-xs font-bold hover:bg-amber-600 active:scale-[0.98] transition-all shadow-md cursor-pointer flex items-center justify-center gap-2"
                  >
                    Download AI Model
                  </button>
                  <button
                    onClick={() => retryOllamaConnection()}
                    className="w-full py-2 border border-outline-variant/30 rounded-xl bg-surface text-on-surface font-mono text-xs font-bold hover:bg-surface-container transition-all cursor-pointer text-center"
                  >
                    Retry Connection Check
                  </button>
                </div>
              )}

              {(localAiStatus === "Ollama Offline" || localAiStatus === "Retry Failed") && (
                <div className="space-y-2">
                  <button
                    onClick={() => setShowOllamaConsent(true)}
                    className="w-full py-2.5 rounded-xl bg-amber-500 text-surface font-mono text-xs font-bold hover:bg-amber-600 active:scale-[0.98] transition-all shadow-md cursor-pointer flex items-center justify-center gap-2"
                  >
                    Start One-Click Installer
                  </button>
                  <button
                    onClick={() => retryOllamaConnection()}
                    className="w-full py-2 border border-outline-variant/30 rounded-xl bg-surface text-on-surface font-mono text-xs font-bold hover:bg-surface-container transition-all cursor-pointer text-center"
                  >
                    Retry Connection
                  </button>
                </div>
              )}

              {(localAiStatus === "Checking..." || localAiStatus === "Connecting...") && (
                <div className="flex flex-col items-center justify-center py-4 space-y-3 bg-surface-container-high/40 rounded-xl border border-outline-variant/10">
                  <Loader2 className="w-6 h-6 animate-spin text-amber-500" />
                  <p className="text-[11px] font-mono text-on-surface-variant/70">
                    {localAiStatus === "Checking..." ? "Checking Ollama..." : "Connecting to service..."}
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      ) : (
        /* Regular suggestion details and logs */
        <>
          {/* Mode Status Badge */}
          <div className="space-y-1.5">
            <div className="text-[10px] font-mono text-on-surface-variant/45 flex items-center justify-between border border-outline-variant/20 px-3 py-1.5 rounded-lg bg-surface-container-low">
              <span>Engine Mode:</span>
              <span className={`font-bold uppercase ${localAiStatus === "Ollama Online" ? "text-secondary" : "text-amber-500"}`}>
                ● Local Ollama Connected
              </span>
            </div>
            <div className="text-[10px] font-mono text-on-surface-variant/45 flex items-center justify-between border border-outline-variant/20 px-3 py-1.5 rounded-lg bg-surface-container-low">
              <span>Usage Quota:</span>
              <span className="text-secondary font-bold uppercase">
                ● Unlimited (Offline Local AI)
              </span>
            </div>
          </div>

          {loadingAI && suggestions.length === 0 && (
            <div className="flex flex-col items-center justify-center py-6 bg-surface-container-low/40 rounded-xl border border-outline-variant/20 text-on-surface-variant/60">
              <Loader2 className="w-6 h-6 animate-spin text-secondary mb-2" />
              <span className="font-mono text-xs">Generating precise file models...</span>
            </div>
          )}

          {/* Suggestion list */}
          <div className="space-y-3">
            {suggestions.map((sug) => {
              const isDuplicate = sug.reason === "DUPLICATE CLEANUP";
              return (
                <div
                  key={sug.id}
                  className={`p-4 rounded-xl bg-surface-container-low border border-outline-variant/20 hover:shadow-lg transition-all border-l-4 ${
                    isDuplicate ? "border-l-secondary" : "border-l-primary"
                  }`}
                >
                  <p className="text-[10px] font-mono text-on-surface-variant/50 mb-2 uppercase tracking-wide">
                    {sug.reason}
                  </p>

                  <div className="space-y-1.5 mb-4">
                    <div className="text-xs line-through text-on-surface-variant/40 font-mono truncate">
                      {sug.originalName}
                    </div>
                    <div className={`text-xs font-semibold flex items-center gap-1.5 max-w-full truncate ${
                      isDuplicate ? "text-secondary" : "text-primary"
                    }`}>
                      <ArrowRight className="w-3.5 h-3.5 text-current flex-shrink-0" />
                      <span className="font-mono truncate">{sug.suggestedName}</span>
                    </div>
                    {sug.context && (
                      <p className="text-[10px] text-on-surface-variant/50 leading-relaxed italic truncate">
                        ↳ {sug.context}
                      </p>
                    )}
                  </div>

                  <div className="flex gap-2">
                    <button
                      onClick={() => applySuggestion(sug.id)}
                      className="flex-1 py-1.5 rounded-md bg-secondary-container text-on-secondary-container text-xs font-semibold hover:opacity-90 border border-secondary/20 transition-all font-mono cursor-pointer"
                    >
                      Apply
                    </button>
                    <button
                      onClick={() => dismissSuggestion(sug.id)}
                      className="px-2.5 py-1.5 rounded-md bg-surface-container-high/30 text-on-surface-variant hover:bg-surface-container-high/60 border border-outline-variant/20 transition-colors cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}

            {suggestions.length === 0 && !loadingAI && (
              <div className="text-center py-6 text-xs text-on-surface-variant/40 bg-surface-container-low/20 rounded-xl border border-dashed border-outline-variant/20">
                No pending suggestions. All files clean!
              </div>
            )}
          </div>

          {/* Advanced AI Playground Expandable */}
          <div className="border border-outline-variant/20 rounded-xl bg-surface-container-low/40 overflow-hidden">
            <button
              onClick={() => setActivePlayground(!activePlayground)}
              className="w-full flex items-center justify-between p-3.5 bg-surface-container-low text-left hover:bg-surface-container-high/20 transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-2">
                <Wand2 className="w-4 h-4 text-secondary" />
                <span className="font-mono text-xs font-bold text-on-surface">Custom AI Sandbox</span>
              </div>
              <span className="text-xs text-on-surface-variant/50">{activePlayground ? "Hide" : "Expand"}</span>
            </button>

            {activePlayground && (
              <form onSubmit={handleCustomAISuggest} className="p-4 space-y-3.5 border-t border-outline-variant/10">
                <div>
                  <label className="block text-[10px] font-mono text-on-surface-variant/60 mb-1.5 uppercase font-bold">
                    Enter Files to Rename (One per line)
                  </label>
                  <textarea
                    value={customInput}
                    onChange={(e) => setCustomInput(e.target.value)}
                    rows={3}
                    placeholder={"Screenshot_2026.png\ndraft_final_final.docx\npresentation_copy.pptx"}
                    className="w-full text-xs font-mono bg-surface-container border border-outline-variant/30 rounded-lg p-2.5 outline-none focus:ring-1 focus:ring-secondary text-on-surface"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-mono text-on-surface-variant/60 mb-1.5 uppercase font-bold">
                    Custom Instructions (Optional)
                  </label>
                  <input
                    type="text"
                    value={customInstructions}
                    onChange={(e) => setCustomInstructions(e.target.value)}
                    placeholder="e.g. Clean screenshot and prepend 'ProjX_'"
                    className="w-full text-xs font-mono bg-surface-container border border-outline-variant/30 rounded-lg px-2.5 py-2 outline-none focus:ring-1 focus:ring-secondary text-on-surface"
                  />
                </div>

                <button
                  type="submit"
                  disabled={applyingCustom || !customInput.trim()}
                  className="w-full flex items-center justify-center gap-2 py-2 text-xs font-mono font-bold rounded-lg bg-secondary text-on-secondary hover:opacity-90 disabled:opacity-40 transition-all cursor-pointer"
                >
                  {applyingCustom ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      Generating Smart Maps...
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-3.5 h-3.5" />
                      Process and Suggest Match
                    </>
                  )}
                </button>
              </form>
            )}
          </div>
        </>
      )}
    </div>
  );
}
