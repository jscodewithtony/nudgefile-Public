import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import { Globe, ArrowRight, Check } from "lucide-react";
import { NudgefileIcon } from "./NudgefileLogo";
import { useWorkspaceTheme } from "./WorkspaceContext";

interface LanguageSelectionScreenProps {
  onConfirm: () => void;
}

const languages = [
  { code: "en", label: "English", native: "English" },
  { code: "fr", label: "French", native: "Français" },
  { code: "de", label: "German", native: "Deutsch" },
  { code: "es", label: "Spanish", native: "Español" },
  { code: "hi", label: "Hindi", native: "हिन्दी" },
  { code: "ja", label: "Japanese", native: "日本語" },
  { code: "zh", label: "Chinese", native: "中文" }
];

export default function LanguageSelectionScreen({ onConfirm }: LanguageSelectionScreenProps) {
  const { i18n, t } = useTranslation();
  const [selectedLang, setSelectedLang] = useState(i18n.language || "en");
  const { isDarkMode } = useWorkspaceTheme();

  const handleLanguageChange = (code: string) => {
    setSelectedLang(code);
    i18n.changeLanguage(code);
  };

  const handleConfirm = () => {
    localStorage.setItem("nudgefile_language", selectedLang);
    localStorage.setItem("nudgefile_language_selected", "true");
    onConfirm();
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

      {/* Onboarding Style Card Container */}
      <div className="w-full max-w-4xl h-[560px] bg-surface border border-outline-variant/30 rounded-3xl shadow-2xl overflow-hidden flex flex-col md:flex-row transition-colors duration-150 relative z-10 animate-fade-in">
        
        {/* LEFT COLUMN: Visual Panel */}
        <div className={`w-full md:w-[45%] ${isDarkMode ? "bg-[#10120F]" : "bg-[#F4F5F0]"} border-b md:border-b-0 md:border-r border-outline-variant/30 relative overflow-hidden flex flex-col justify-between p-8 transition-colors duration-150`}>
          {/* Subtle Grid Pattern Overlay */}
          <div className="absolute inset-0 bg-[linear-gradient(currentColor_1px,transparent_1px),linear-gradient(90deg,currentColor_1px,transparent_1px)] bg-[size:16px_16px] opacity-[0.03] text-on-surface pointer-events-none z-0" />

          {/* Top Logo / App Title */}
          <div className="flex items-center gap-2 relative z-10">
            <NudgefileIcon className="w-7 h-7" />
            <span className="text-xs font-mono font-bold tracking-wider text-on-surface">NudgeFile</span>
          </div>

          {/* Center Graphic: Welcome Words */}
          <div className="flex-1 flex flex-col items-center justify-center relative z-10 my-4 space-y-4">
            <div className="relative">
              <div className={`absolute inset-0 ${isDarkMode ? "bg-[#9CD877]/10" : "bg-[#9CD877]/20"} blur-2xl rounded-full animate-pulse`} />
              <div className={`relative p-5 ${isDarkMode ? "bg-[#26262b] border-white/5" : "bg-white border-zinc-200"} rounded-3xl border flex items-center justify-center shadow-xl`}>
                <Globe className="w-12 h-12 text-[#9CD877]" />
              </div>
            </div>
            <div className="text-center space-y-1.5">
              <div className="text-lg font-bold font-mono tracking-tight text-on-surface">Hello • Bonjour • Hallo</div>
              <div className="text-xs text-on-surface-variant/60 font-mono">Namaste • こんにちは • 你好</div>
            </div>
          </div>

          {/* Bottom Footnote Info */}
          <div className="text-[10px] font-mono text-on-surface-variant text-center relative z-10">
            Initializing onboarding sequence
          </div>
        </div>

        {/* RIGHT COLUMN: Content Panel */}
        <div className="flex-1 p-8 flex flex-col justify-between h-full bg-surface text-on-surface select-none">
          {/* Header step marker */}
          <div className="flex justify-between items-center">
            <span className="text-[10px] font-mono font-bold text-primary tracking-wider uppercase">Setup Process</span>
            <span className="text-[10px] font-mono text-on-surface-variant/60">Step 1 of 5</span>
          </div>

          {/* Core Content */}
          <div className="flex-1 flex flex-col justify-center max-w-md mx-auto w-full my-4">
            <div className="space-y-1.5">
              <h2 className="text-2xl font-bold font-display tracking-tight text-on-surface">
                {t("languageSelection.title", "Select Your Language")}
              </h2>
              <p className="text-xs text-on-surface-variant/75 font-mono leading-relaxed">
                {t("languageSelection.subtitle", "Choose your preferred language to continue setting up Nudgefile.")}
              </p>
            </div>

            {/* Language Selection Grid */}
            <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[240px] overflow-y-auto pr-2 custom-scrollbar">
              {languages.map((lang) => {
                const isSelected = selectedLang === lang.code;
                return (
                  <button
                    key={lang.code}
                    onClick={() => handleLanguageChange(lang.code)}
                    className={`p-3 rounded-xl border text-left transition-all flex items-center justify-between cursor-pointer ${
                      isSelected
                        ? "border-primary bg-primary/5 text-primary shadow-sm"
                        : "border-outline-variant/20 bg-surface-container-low text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high/40"
                    }`}
                  >
                    <div className="flex flex-col">
                      <span className="text-xs font-mono font-bold">{lang.native}</span>
                      <span className="text-[10px] opacity-60 font-sans">{lang.label}</span>
                    </div>
                    {isSelected && <Check className="w-4 h-4 text-primary" />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Bottom Action bar */}
          <div className="flex justify-end items-center border-t border-outline-variant/20 pt-5">
            <button
              onClick={handleConfirm}
              className="px-4.5 py-2 rounded-full bg-primary hover:bg-primary-container text-on-primary hover:text-on-primary-container text-xs font-mono font-bold transition-all shadow-md flex items-center gap-1.5 hover:scale-[1.02] cursor-pointer"
            >
              <span>{t("languageSelection.continue", "Continue")}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

      </div>
    </div>
  );
}
