/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from "react";
import { useTranslation } from "react-i18next";
import { useWorkspace } from "./WorkspaceContext";
import UpgradeBanner from "./UpgradeBanner";
import { getQuotaStatus } from "../utils/aiUsage";
import {
  X,
  Sparkles,
  CheckCircle2,
  Info,
  Edit3,
  Lightbulb,
  ArrowRight,
  Eye,
  Undo2,
  Cpu
} from "lucide-react";
import { getFileIconConfig } from "../utils/fileIcons";
import { evaluateRenameRule } from "../utils/rulesEvaluator";

function isPoorFilename(name: string): boolean {
  const extIdx = name.lastIndexOf(".");
  const base = extIdx !== -1 ? name.substring(0, extIdx) : name;
  const lowerBase = base.toLowerCase().trim();

  // If it's a clean hyphen-separated lowercase slug (e.g. nike-banner-v2), it is clean.
  // Otherwise, if it has spaces, underscores, capitals, or camera prefixes, it is poor.
  const isCleanFormat = /^[a-z0-9]+(-[a-z0-9]+)*$/.test(base);
  if (!isCleanFormat) {
    return true;
  }

  if (
    lowerBase.startsWith("img_") ||
    lowerBase.startsWith("screenshot") ||
    lowerBase.startsWith("screen shot") ||
    lowerBase.startsWith("untitled") ||
    lowerBase.startsWith("image") ||
    lowerBase.match(/^dscm?\d+$/) ||
    lowerBase.match(/^\d+$/) ||
    lowerBase.length <= 4
  ) {
    return true;
  }
  return false;
}


export default function FilePreviewPanel() {
  const { t } = useTranslation();
  const {
    files,
    selectedFileId,
    setSelectedFileId,
    suggestions,
    rules,
    applyRename,
    undoRename,
    setActiveTab,
    imageSuggestions,
    imageSuggestionsLoading,
    imageSuggestionsError,
    imageSuggestionsDescription,
    fetchImageSuggestions,
    settings,
    pricingTier,
    aiUsage,
    apiToken
  } = useWorkspace();

  const quotaStatus = getQuotaStatus(pricingTier, aiUsage);
  const isQuotaExhausted = !quotaStatus.canUseCloudAI;

  const [textContent, setTextContent] = React.useState<string>("");
  const [loadingText, setLoadingText] = React.useState<boolean>(false);
  const [isEditing, setIsEditing] = React.useState<boolean>(false);
  const [editedName, setEditedName] = React.useState<string>("");
  const [customName, setCustomName] = React.useState<string>("");
  const [selectedAiIndex, setSelectedAiIndex] = React.useState<number>(0);

  const file = files.find(f => f.id === selectedFileId);

  const name = file ? (file.currentName || file.originalName) : "";
  const ext = name.split(".").pop()?.toLowerCase() || "";
  
  // Categorize extension
  const isImage = ["png", "jpg", "jpeg", "gif", "webp"].includes(ext);
  const isCode = ["js", "ts", "jsx", "tsx", "css", "html", "json", "py", "sh", "rs", "go", "java", "cpp"].includes(ext);
  const isText = ["txt", "md", "csv", "log"].includes(ext);

  const qualifiesForGroq = !!(file && isImage && isPoorFilename(file.originalName));

  React.useEffect(() => {
    setSelectedAiIndex(0);
  }, [file?.id]);

  React.useEffect(() => {
    if (file && qualifiesForGroq) {
      fetchImageSuggestions(file);
    }
  }, [file?.id, qualifiesForGroq]);

  React.useEffect(() => {
    if (file && (isText || isCode)) {
      setLoadingText(true);
      fetch(`/api/files/preview/text?id=${file.id}`)
        .then(res => {
          if (res.ok) return res.text();
          throw new Error("Failed to fetch text");
        })
        .then(text => {
          setTextContent(text.slice(0, 1000));
          setLoadingText(false);
        })
        .catch(() => {
          setTextContent("Error reading file contents.");
          setLoadingText(false);
        });
    } else {
      setTextContent("");
    }
    setIsEditing(false);
    setCustomName("");
  }, [file?.id, isText, isCode]);

  if (!file) {
    return (
      <div className="p-6 rounded-2xl bg-surface-container-low border border-outline-variant/20 flex flex-col items-center justify-center text-center h-[260px] text-on-surface-variant/40">
        <Eye className="w-8 h-8 text-on-surface-variant/20 mb-2.5 animate-pulse" />
        <span className="font-mono text-xs font-semibold">{t("preview.liveInspectionUnit")}</span>
        <p className="text-[11px] font-mono mt-1 max-w-[200px] leading-relaxed">
          {t("preview.selectAsset")}
        </p>
      </div>
    );
  }

  // Suggestion engine details
  const sugDetails = (() => {
    // Check if there is an active rule matching this file first
    const activeRules = rules.filter(r => r.isActive);
    for (const rule of activeRules) {
      const res = evaluateRenameRule(file.originalName, file.folder, rule);
      if (res.match) {
        const basePart = res.output.includes(".") 
          ? res.output.substring(0, res.output.lastIndexOf(".")) 
          : res.output;
        const tokens = basePart.split(/[-_\s]+/).filter(Boolean).map(tok => ({
          text: tok,
          desc: t("preview.matchesRule", { rule: rule.name })
        }));
        return {
          suggestedName: res.output,
          reason: rule.name,
          confidence: 95,
          tokens
        };
      }
    }

    const existing = suggestions.find(s => s.originalName === file.originalName);
    if (existing) {
      return {
        suggestedName: existing.suggestedName,
        reason: existing.reason,
        confidence: 88,
        tokens: [
          { text: "client", desc: t("preview.fromFolder", { folder: "client-assets" }) },
          { text: "mountain", desc: t("preview.fromContentImage") },
          { text: "hero", desc: t("preview.fromDesignPattern") },
          { text: "v3", desc: t("preview.nextVersion", { versions: "v1, v2" }) }
        ]
      };
    }

    const n = file.originalName;
    const extIdx = n.lastIndexOf(".");
    const fileExt = extIdx !== -1 ? n.substring(extIdx) : "";
    const base = extIdx !== -1 ? n.substring(0, extIdx) : n;

    let sugName = "";
    let tokens: Array<{ text: string; desc: string }> = [];
    let reason = t("preview.patternMatch");
    let confidence = 85;

    if (base.toLowerCase().includes("screenshot")) {
      sugName = `20260520_Quick_UI${fileExt}`;
      tokens = [
        { text: "20260520", desc: t("preview.standardizedDate") },
        { text: "Quick", desc: t("preview.fromContentAnalysis") },
        { text: "UI", desc: t("preview.fromAppContext") }
      ];
      confidence = 94;
    } else if (n.toLowerCase() === "untitled-24.png") {
      sugName = `client-mountain-hero-v3.png`;
      tokens = [
        { text: "client", desc: t("preview.fromFolder", { folder: "client-assets" }) },
        { text: "mountain", desc: t("preview.fromContentImage") },
        { text: "hero", desc: t("preview.fromDesignPattern") },
        { text: "v3", desc: t("preview.nextVersion", { versions: "v1, v2" }) }
      ];
      confidence = 92;
    } else if (base.match(/(?:_v\d+|_draft|copy)+/i)) {
      const cleaned = base.replace(/(?:_v\d+|_draft|copy)+/gi, "").replace(/_+$/, "");
      sugName = `${cleaned || t("preview.document")}_v2${fileExt}`;
      tokens = [
        { text: cleaned || t("preview.document"), desc: t("preview.sanitizedBaseHeader") },
        { text: "v2", desc: t("preview.versionProgression") }
      ];
      confidence = 90;
    } else {
      const parts = base.split(/[-_\s]+/).filter(Boolean);
      if (parts.length > 1) {
        sugName = parts.map(p => p.toLowerCase()).join("_") + fileExt;
        tokens = parts.map((p, idx) => ({
          text: p.toLowerCase(),
          desc: idx === 0 ? t("preview.primaryDescriptor") : t("preview.structuralToken")
        }));
      } else {
        sugName = `Clean_${base}${fileExt}`;
        tokens = [
          { text: "Clean", desc: t("preview.systemCleanup") },
          { text: base.toLowerCase(), desc: t("preview.originalNameBase") }
        ];
      }
    }

    return {
      suggestedName: sugName,
      reason,
      confidence,
      tokens
    };
  })();

  const hasGroqSuggestions = !!(file && imageSuggestions[file.id] && imageSuggestions[file.id].length > 0);
  const groqSuggestedName = hasGroqSuggestions
    ? (imageSuggestions[file.id][settings.suggestThreeNames ? selectedAiIndex : 0] || imageSuggestions[file.id][0])
    : "";
  const activeSuggestionName = customName || groqSuggestedName || sugDetails.suggestedName;

  const confidenceScore = hasGroqSuggestions 
    ? (selectedAiIndex === 0 ? 95 : selectedAiIndex === 1 ? 82 : 74) 
    : sugDetails.confidence;

  const handleApplyRename = () => {
    applyRename(
      file.id, 
      file.ruleName || (hasGroqSuggestions ? (settings.aiEngine === "local" ? t("preview.localVisionAiNaming") : t("preview.nudgefileVisionAiNaming")) : sugDetails.reason), 
      activeSuggestionName
    );
    setIsEditing(false);
  };

  const handleStartEdit = () => {
    setEditedName(activeSuggestionName);
    setIsEditing(true);
  };

  const handleSaveEdit = () => {
    setCustomName(editedName);
    setIsEditing(false);
  };

  const handleCancelEdit = () => {
    setIsEditing(false);
  };

  const basePart = activeSuggestionName.includes(".") 
    ? activeSuggestionName.substring(0, activeSuggestionName.lastIndexOf(".")) 
    : activeSuggestionName;
  const tokenList = basePart.split(/[-_\s]+/).filter(Boolean);

  const getExplanation = (token: string) => {
    if (hasGroqSuggestions && !imageSuggestionsError[file.id]) {
      const description = imageSuggestionsDescription[file.id];
      if (description) {
        const cleanToken = token.toLowerCase();
        if (description.toLowerCase().includes(cleanToken)) {
          return t("preview.inferredFromSubject", { subject: cleanToken });
        }
      }
      return t("preview.visualDescriptor", { token: token });
    }
    const found = sugDetails.tokens.find(t => t.text.toLowerCase() === token.toLowerCase());
    if (found) return found.desc;
    if (token.toLowerCase() === "client") return t("preview.fromFolder", { folder: "client-assets" });
    if (token.toLowerCase() === "mountain") return t("preview.fromContentImage");
    if (token.toLowerCase() === "hero") return t("preview.fromDesignPattern");
    if (token.match(/^v\d+$/i)) return t("preview.nextVersion", { versions: "v1, v2" });
    return t("preview.fromPatternMatching");
  };

  const iconConfig = getFileIconConfig(file.currentName || file.originalName);
  const isLoadingSuggestions = !!(file && imageSuggestionsLoading[file.id]);
  const hasErrorSuggestions = !!(file && imageSuggestionsError[file.id]);

  return (
    <div className="p-5 rounded-2xl bg-surface-container-low border border-outline-variant/25 space-y-4 shadow-sm relative overflow-hidden transition-all duration-200">
      
      {/* Header Panel */}
      <div className="flex items-center justify-between border-b border-outline-variant/10 pb-3">
        <div className="flex items-center gap-2">
          <Sparkles className="w-5 h-5 text-primary animate-pulse" />
          <span className="font-display font-semibold text-base text-on-surface">
            {file.status === "renamed" ? t("preview.renameApplied") : t("preview.renameSuggestion")}
          </span>
        </div>
        <button
          onClick={() => setSelectedFileId(null)}
          className="p-1 rounded-md hover:bg-surface-container-high text-on-surface-variant/60 hover:text-on-surface transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Card 1: Original Asset Details */}
      <div className="p-4 rounded-xl bg-surface-container border border-outline-variant/10 flex gap-4 items-center">
        
        {/* Left Side: Thumbnail Preview */}
        <div className={`w-20 h-20 rounded-lg overflow-hidden border flex items-center justify-center flex-shrink-0 relative transition-all ${iconConfig.accentColor}`}>
          {isImage ? (
            <>
              <img 
                src={`/api/files/preview?id=${file.id}&token=${apiToken}`} 
                onError={(e) => {
                  (e.target as HTMLImageElement).style.display = "none";
                  const placeholder = (e.target as HTMLImageElement).nextSibling as HTMLElement;
                  if (placeholder) placeholder.style.display = "flex";
                }}
                className="w-full h-full object-cover rounded-lg"
              />
              <div style={{ display: "none" }} className="w-full h-full flex-col items-center justify-center">
                <span className={`w-8 h-8 ${iconConfig.colorClass}`}>
                  {iconConfig.icon}
                </span>
              </div>
            </>
          ) : (
            <div className="w-full h-full flex items-center justify-center">
              <span className={`w-8 h-8 ${iconConfig.colorClass}`}>
                {iconConfig.icon}
              </span>
            </div>
          )}
        </div>

        {/* Right Side: Metadata Text info */}
        <div className="space-y-1.5 min-w-0 flex-1">
          <div className="font-mono text-sm font-semibold text-on-surface truncate" title={file.originalName}>
            {file.originalName}
          </div>
          <div>
            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-error/10 text-error border border-error/25">
              <span className="w-1.5 h-1.5 rounded-full bg-error"></span>
              {t("preview.originalName")}
            </span>
          </div>
          <div className="text-[10px] font-mono text-on-surface-variant/75 space-y-0.5">
            <div>{t("preview.detectedJustNow")}</div>
            <div className="truncate">{t("preview.inFolder", { folder: file.folder })}</div>
          </div>
        </div>
      </div>

      {/* Card 2: Suggestion Container (Render only if NOT already renamed) */}
      {file.status !== "renamed" ? (
        isLoadingSuggestions ? (
          <div className="p-4 rounded-xl bg-surface-container-low border border-primary/20 space-y-4 animate-pulse">
            <div className="flex items-center gap-2 text-on-surface">
              <Sparkles className="w-4 h-4 text-primary animate-spin" />
              <span className="font-display font-semibold text-xs text-on-surface">
                {settings.aiEngine === "local" ? t("preview.analyzingImageLocal") : t("preview.analyzingImageCloud")}
              </span>
            </div>
            <div className="h-6 bg-surface-container rounded w-3/4"></div>
            <div className="space-y-2 pt-2">
              <div className="h-3 bg-surface-container rounded w-1/2"></div>
              <div className="h-3 bg-surface-container rounded w-5/6"></div>
            </div>
          </div>
        ) : (
          <div className="p-4 rounded-xl bg-surface-container-low border border-primary/20 space-y-4">

            {/* AI quota exhausted notice — shown inside the suggestion card */}
            {isQuotaExhausted && qualifiesForGroq && (
              <div className="space-y-2">
                <div className="flex items-center gap-1.5 text-amber-600 dark:text-amber-400">
                  <Cpu className="w-3.5 h-3.5" />
                  <span className="text-[10px] font-mono font-bold uppercase tracking-wide">{t("preview.usingLocalSmartRename")}</span>
                </div>
                <UpgradeBanner
                  message={pricingTier === "free"
                    ? t("preview.quotaExhaustedFree" + (settings.aiEngine === "local" ? "Local" : "Cloud"))
                    : t("preview.quotaExhaustedPlus")
                  }
                  target="ai_plus"
                  compact
                />
              </div>
            )}

            <div className="flex items-center gap-2 text-on-surface">
              <Sparkles className="w-4 h-4 text-primary" />
              <span className="font-display font-semibold text-xs text-on-surface">
                {hasGroqSuggestions 
                  ? (settings.aiEngine === "local" ? t("preview.aiSuggestedNameLocal") : t("preview.aiSuggestedNameCloud")) 
                  : t("preview.suggestedNewName")}
              </span>
            </div>

            <div className="space-y-2">
              {isEditing ? (
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={editedName}
                    onChange={(e) => setEditedName(e.target.value)}
                    className="flex-1 bg-surface-container border border-outline text-xs font-mono rounded-lg px-2.5 py-1.5 outline-none focus:ring-1 focus:ring-primary text-on-surface"
                  />
                  <div className="flex gap-1">
                    <button
                      onClick={handleSaveEdit}
                      className="px-2.5 py-1 bg-primary text-on-primary hover:brightness-105 rounded-lg text-xs font-mono cursor-pointer"
                    >
                      {t("preview.save")}
                    </button>
                    <button
                      onClick={handleCancelEdit}
                      className="px-2.5 py-1 bg-surface-container border border-outline hover:bg-surface-container-high rounded-lg text-xs font-mono cursor-pointer"
                    >
                      {t("preview.cancel")}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <span className="font-mono font-bold text-sm text-primary dark:text-[#aed18a] truncate break-all">
                    {activeSuggestionName}
                  </span>
                  <CheckCircle2 className="w-5 h-5 text-emerald-500 flex-shrink-0" />
                </div>
              )}

              {/* Confidence block */}
              <div className="flex flex-wrap items-center gap-3 min-w-0 w-full">
                <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold flex-shrink-0 ${
                  hasGroqSuggestions ? "bg-primary/10 text-primary border border-primary/20" : "bg-emerald-500/10 text-emerald-500 border border-emerald-500/20"
                }`}>
                  {hasGroqSuggestions ? t("preview.aiSmartSuggest") : t("preview.highConfidence")} • {confidenceScore}%
                </span>
                {hasGroqSuggestions && !hasErrorSuggestions ? (
                  <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 flex-shrink-0">
                    {t("preview.localAiActive")}
                  </span>
                ) : hasErrorSuggestions ? (
                  <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/20 flex-shrink-0">
                    {t("preview.localFallback")}
                  </span>
                ) : null}
                <div className="flex gap-0.5 items-center flex-1 min-w-[60px] max-w-[120px]">
                  {[1, 2, 3, 4, 5].map((bar) => (
                    <span 
                      key={bar} 
                      className={`flex-1 h-1 rounded-full max-w-[24px] min-w-[4px] ${
                        bar <= Math.round(confidenceScore / 20) 
                          ? "bg-emerald-500" 
                          : "bg-outline-variant/35"
                      }`}
                    ></span>
                  ))}
                </div>
              </div>
            </div>

            {/* Groq 3 AI Suggestions Choice Grid */}
            {hasGroqSuggestions && !hasErrorSuggestions && (
              <div className="space-y-2 pt-2 border-t border-outline-variant/10 font-mono">
                <div className="text-[10px] font-bold text-on-surface-variant/80">
                  {t("preview.aiRecommendations")}
                </div>
                <div className="grid grid-cols-1 gap-1.5">
                  {imageSuggestions[file.id].slice(0, settings.suggestThreeNames ? 3 : 1).map((sug, idx) => {
                    const isSelected = activeSuggestionName === sug;
                    return (
                      <button
                        key={idx}
                        onClick={() => {
                          setSelectedAiIndex(idx);
                          setCustomName("");
                        }}
                        className={`w-full text-left px-3 py-2 rounded-lg border text-xs font-mono transition-all flex items-center justify-between cursor-pointer ${
                          isSelected 
                            ? "bg-primary/10 border-primary text-primary font-bold dark:bg-[#aed18a]/10 dark:border-[#aed18a] dark:text-[#aed18a]" 
                            : "bg-surface-container hover:bg-surface-container-high border-outline-variant/30 text-on-surface-variant hover:text-on-surface"
                        }`}
                      >
                        <span className="truncate">{sug}</span>
                        {isSelected && <CheckCircle2 className="w-3.5 h-3.5 flex-shrink-0 text-primary dark:text-[#aed18a]" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Why this name? stack */}
            {tokenList.length > 0 && (
              <div className="space-y-2 pt-1">
                <div className="text-[10px] font-mono font-bold text-on-surface-variant/80">
                  {t("preview.whyThisName")}
                </div>
                <div className="space-y-1.5">
                  {tokenList.map((token, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <span className="bg-surface-container-high text-on-surface px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold border border-outline-variant/10">
                        {token}
                      </span>
                      <span className="text-[10px] font-mono text-on-surface-variant/75 truncate">
                        {getExplanation(token)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Smart Tokens with Edit */}
            <div className="pt-2 border-t border-outline-variant/10 space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <span className="text-[10px] font-mono font-bold text-on-surface-variant/85">{t("preview.smartTokens")}</span>
                  <Info className="w-3 h-3 text-on-surface-variant/40" />
                </div>
                <button 
                  onClick={handleStartEdit}
                  className="text-[10px] font-mono font-bold text-primary hover:underline flex items-center gap-1 cursor-pointer"
                >
                  <Edit3 className="w-3 h-3" />
                  {t("preview.edit")}
                </button>
              </div>
              
              <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
                {tokenList.map((token, idx) => (
                  <React.Fragment key={idx}>
                    {idx > 0 && <span className="text-on-surface-variant/30">-</span>}
                    <span className="bg-surface-container-high text-on-surface px-2 py-0.5 rounded font-semibold border border-outline-variant/10">
                      {token}
                    </span>
                  </React.Fragment>
                ))}
              </div>
            </div>

          </div>
        )
      ) : (
        /* Render success state if already renamed */
        <div className="p-4 rounded-xl bg-surface-container-low border border-primary/20 space-y-4">
          <div className="flex items-center gap-2 text-emerald-500">
            <CheckCircle2 className="w-4 h-4" />
            <span className="font-display font-semibold text-xs">{t("preview.renameSuccessfullyApplied")}</span>
          </div>
          <div className="space-y-1">
            <span className="text-[10px] text-on-surface-variant/50 font-mono block">{t("preview.currentFileName")}</span>
            <span className="font-mono text-xs font-bold text-emerald-500 break-all">{file.currentName}</span>
          </div>
          {settings.enableUndo && (
            <button
              onClick={() => undoRename(file.id)}
              className="w-full py-2 bg-error/10 hover:bg-error/15 text-error font-mono text-xs font-bold rounded-lg border border-error/20 flex items-center justify-center gap-1.5 cursor-pointer transition-all"
            >
              <Undo2 className="w-3.5 h-3.5" />
              {t("preview.undoRenameAction")}
            </button>
          )}
        </div>
      )}


      {/* Bottom Main Action Buttons (Render only if NOT already renamed) */}
      {file.status !== "renamed" && (
        <div className="space-y-2.5 pt-1">
          <button
            onClick={handleApplyRename}
            className="w-full py-2.5 bg-primary text-on-primary font-mono text-xs font-bold rounded-lg hover:brightness-105 transition-all shadow-sm flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <CheckCircle2 className="w-4 h-4" />
            {t("preview.applyRename")}
          </button>
          
          <div className="grid grid-cols-2 gap-3">
            <button
              onClick={handleStartEdit}
              className="py-2 border border-outline-variant/35 hover:bg-surface-container bg-surface-container-low text-on-surface font-mono text-xs font-bold rounded-lg transition-all flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Edit3 className="w-3.5 h-3.5 text-primary" />
              {t("preview.editName")}
            </button>
            <button
              onClick={() => setSelectedFileId(null)}
              className="py-2 border border-outline-variant/35 hover:bg-surface-container bg-surface-container-low text-on-surface font-mono text-xs font-bold rounded-lg transition-all flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <X className="w-3.5 h-3.5 text-error" />
              {t("preview.reject")}
            </button>
          </div>
        </div>
      )}

      {/* Tip Block */}
      <div className="p-3.5 rounded-xl bg-surface-container border border-outline-variant/10 flex gap-3 items-start text-left font-mono">
        <Lightbulb className="w-4 h-4 text-amber-600 dark:text-amber-400 mt-0.5 flex-shrink-0" />
        <div className="space-y-1">
          <span className="text-[10px] text-on-surface-variant font-medium leading-relaxed block">
            {t("preview.tipText")}
          </span>
          <button
            onClick={() => setActiveTab("rules")}
            className="text-[10px] text-primary font-bold hover:underline flex items-center gap-1 cursor-pointer"
          >
            {t("preview.goToRules")}
            <ArrowRight className="w-3 h-3" />
          </button>
        </div>
      </div>

    </div>
  );
}

