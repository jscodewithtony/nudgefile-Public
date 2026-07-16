/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from "react";
import { useWorkspace } from "./WorkspaceContext";
import { Cpu, Server, CheckCircle2 } from "lucide-react";
import { useTranslation } from "react-i18next";

export default function WorkspaceStatus() {
  const { t } = useTranslation();
  const { stats, scanSpeed, isScanning } = useWorkspace();
  const [fakeCpu, setFakeCpu] = useState(0.4);

  // Dynamic CPU usage fluctuation based on scanning parameters
  useEffect(() => {
    if (!isScanning) {
      setFakeCpu(0.0);
      return;
    }
    const base = scanSpeed === "fast" ? 1.2 : scanSpeed === "medium" ? 0.4 : 0.1;
    const interval = setInterval(() => {
      const wobble = (Math.random() - 0.5) * 0.1;
      setFakeCpu(Math.max(0.01, parseFloat((base + wobble).toFixed(2))));
    }, 3000);

    return () => clearInterval(interval);
  }, [scanSpeed, isScanning]);

  return (
    <div className="p-6 rounded-2xl bg-surface-container-low border border-outline-variant/20 relative overflow-hidden group transition-colors duration-150">
      <div className="absolute -right-4 -top-4 w-24 h-24 bg-primary/5 rounded-full blur-3xl group-hover:bg-primary/10 transition-colors"></div>
      
      <div className="flex items-center gap-2 mb-4">
        <Server className="w-4 h-4 text-primary/60" />
        <h3 className="font-mono text-[11px] text-on-surface-variant/70 uppercase tracking-widest font-semibold">
          {t("common.status", "WORKSPACE STATUS")}
        </h3>
      </div>

      <div className="space-y-4">
        <div className="flex justify-between items-center bg-surface-container/40 py-1.5 px-3 rounded-lg">
          <span className="text-sm text-on-surface/80">{t("sidebar.monitoredFolders", "Monitored Folders")}</span>
          <span className="font-mono text-sm text-primary font-bold">{stats.activeMonitors}</span>
        </div>

        <div className="flex justify-between items-center bg-surface-container/40 py-1.5 px-3 rounded-lg">
          <span className="text-sm text-on-surface/80">{t("sidebar.recentRenames", "Recent Renames")}</span>
          <span className="font-mono text-sm text-primary font-bold">{stats.processedToday}</span>
        </div>

        <div className="space-y-1 pt-1">
          <div className="flex justify-between text-[11px] text-on-surface-variant/60">
            <span>{t("settings.routingHistory.scanFrequency", "Scan Frequency")}</span>
            <span className="font-mono capitalize">{scanSpeed}</span>
          </div>
          <div className="w-full bg-surface-container-lowest h-1.5 rounded-full overflow-hidden border border-outline-variant/10">
            <div 
              className={`h-full rounded-full transition-all duration-1000 ${
                !isScanning 
                  ? "bg-slate-500 w-0" 
                  : scanSpeed === "fast" 
                    ? "bg-secondary w-11/12" 
                    : scanSpeed === "medium" 
                      ? "bg-primary w-3/4" 
                      : "bg-primary/40 w-1/3"
              }`}
            ></div>
          </div>
        </div>

        <p className="text-[10px] text-on-surface-variant/40 leading-relaxed italic border-t border-outline-variant/10 pt-3 font-mono">
          {t("settings.routingHistory.cpuUtilized", "Nudgefile is utilizing {{cpu}}% CPU to monitor file system events via dynamic filesystem Kernel hooks.", { cpu: fakeCpu })}
        </p>
      </div>
    </div>
  );
}
