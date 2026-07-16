/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * UpgradeBanner — lightweight inline upgrade nudge.
 * Renders a slim, non-aggressive prompt that fits within any existing view.
 * Does NOT open a modal on its own — delegates to WorkspaceContext.
 */

import React from "react";
import { useWorkspace } from "./WorkspaceContext";
import { Sparkles, Crown, ArrowRight } from "lucide-react";

interface UpgradeBannerProps {
  /** The human-readable message to display */
  message: string;
  /** Which plan to upgrade to — drives the icon and modal target */
  target: "pro" | "ai_plus";
  /** Optional: compact single-line mode (default: false) */
  compact?: boolean;
  /** Optional: custom CTA text */
  ctaLabel?: string;
}

export default function UpgradeBanner({ message, target, compact = false, ctaLabel }: UpgradeBannerProps) {
  const { setUpgradeModalOpen, setUpgradeModalTarget } = useWorkspace();

  const handleClick = () => {
    setUpgradeModalTarget(target);
    setUpgradeModalOpen(true);
  };

  const isPro = target === "pro";
  const label = ctaLabel ?? (isPro ? "Upgrade to Pro" : "Upgrade to AI+");

  if (compact) {
    return (
      <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-primary/5 border border-primary/15 w-full">
        {isPro
          ? <Crown className="w-3.5 h-3.5 text-primary flex-shrink-0" />
          : <Sparkles className="w-3.5 h-3.5 text-primary flex-shrink-0" />
        }
        <span className="text-[11px] font-mono text-on-surface-variant flex-1 leading-tight">{message}</span>
        <button
          onClick={handleClick}
          className="text-[10px] font-mono font-bold text-primary hover:underline whitespace-nowrap flex items-center gap-0.5 cursor-pointer transition-colors"
        >
          {label} <ArrowRight className="w-3 h-3" />
        </button>
      </div>
    );
  }

  return (
    <div className="p-3.5 rounded-xl border border-primary/20 bg-primary/5 flex items-start gap-3 w-full animate-fade-in">
      {/* Icon */}
      <div className="w-7 h-7 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center flex-shrink-0 mt-0.5">
        {isPro
          ? <Crown className="w-4 h-4 text-primary" />
          : <Sparkles className="w-4 h-4 text-primary" />
        }
      </div>

      {/* Text */}
      <div className="flex-1 min-w-0">
        <p className="text-xs font-mono text-on-surface leading-snug">{message}</p>
      </div>

      {/* CTA */}
      <button
        onClick={handleClick}
        className="flex-shrink-0 px-3 py-1.5 text-[10px] font-mono font-bold rounded-lg bg-primary text-on-primary hover:opacity-90 transition-all cursor-pointer flex items-center gap-1"
      >
        {label}
        <ArrowRight className="w-3 h-3" />
      </button>
    </div>
  );
}
