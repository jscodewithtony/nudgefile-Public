import express from "express";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";
import { loadSettings } from "./settings/settingsService.js";
import { createSettingsRouter } from "./settings/settingsRouter.js";
import { runAIInitializationChecks } from "./ai/aiService.js";
import { createAiRouter } from "./ai/aiRouter.js";
import {
  broadcastStateUpdate,
  refreshFiles,
  filesList,
  isScanning,
  loadMetadataCache
} from "./workspace/workspaceService.js";
import { createWorkspaceRouter } from "./workspace/workspaceRouter.js";
import { loadMonitoredFolders, monitoredFolders } from "./monitoring/monitoringService.js";
import { createMonitoringRouter } from "./monitoring/monitoringRouter.js";
import { loadRenameRules } from "./rename/renameService.js";
import { createRenameRouter } from "./rename/renameRouter.js";
import { clearOldHistory, activityLogList } from "./history/historyService.js";
import { createHistoryRouter } from "./history/historyRouter.js";
import {
  loadWorkflowData,
  scanWorkflowFolders,
  scanRenameRulesEngine
} from "./services/organizerService.js";
import { createOrganizerRouter } from "./services/organizerRouter.js";

const _filename = typeof __filename !== "undefined" ? __filename : "";
const _dirname = typeof __dirname !== "undefined" ? __dirname : "";

// Global promise to share the dynamically chosen port with Electron main process
let resolveBackendPort: (port: number) => void;
(global as any).backendPortPromise = new Promise<number>((resolve) => {
  resolveBackendPort = resolve;
});

const app = express();
app.use(express.json());

// CORS & HTTP Security Hardening Middleware
app.use((req, res, next) => {
  const origin = req.headers.origin;
  if (origin) {
    // Only accept loopback requests
    if (origin.startsWith("http://127.0.0.1") || origin.startsWith("http://localhost")) {
      res.setHeader("Access-Control-Allow-Origin", origin);
    } else {
      return res.status(403).json({ error: "CORS policy violation: unauthorized origin." });
    }
  }
  
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, X-Nudgefile-Token");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");

  if (req.method === "OPTIONS") {
    return res.sendStatus(204);
  }
  next();
});

// API Access Control Token Middleware
app.use((req, res, next) => {
  if (req.path.startsWith("/api")) {
    const token = req.headers["x-nudgefile-token"] || req.query.token;
    const expectedToken = process.env.NUDGEFILE_API_TOKEN;
    if (expectedToken && token !== expectedToken) {
      return res.status(403).json({ error: "Access Denied: Invalid security token." });
    }
  }
  next();
});

// Mount Modular Express Routers
app.use(createSettingsRouter(broadcastStateUpdate));
app.use(createAiRouter(broadcastStateUpdate));
app.use(createWorkspaceRouter());
app.use(createMonitoringRouter());
app.use(createRenameRouter());
app.use(createHistoryRouter());
app.use(createOrganizerRouter());

let isScanningWorkspace = false;
let isScanningWorkflow = false;
let isScanningRulesEngine = false;

const activeWatchers = new Map<string, fs.FSWatcher>();
let scanTimeout: NodeJS.Timeout | null = null;

function debouncedScanAll() {
  if (scanTimeout) clearTimeout(scanTimeout);
  scanTimeout = setTimeout(async () => {
    scanTimeout = null;
    if (!isScanning) return;

    try {
      clearOldHistory();
    } catch (err) {
      console.error("[Nudgefile Backend] Error clearing old history:", err);
    }

    // 1. Scan Monitored Workspace Folders
    if (!isScanningWorkspace && monitoredFolders.length > 0) {
      isScanningWorkspace = true;
      try {
        const oldFilesCount = filesList.length;
        const oldFilesMap = new Map(filesList.map(f => [f.id, f.currentName]));

        await refreshFiles();

        let changed = false;
        if (filesList.length !== oldFilesCount) {
          changed = true;
        } else {
          for (const f of filesList) {
            if (oldFilesMap.get(f.id) !== f.currentName) {
              changed = true;
              break;
            }
          }
        }

        if (changed) {
          for (const f of filesList) {
            if (!oldFilesMap.has(f.id)) {
              activityLogList.unshift({
                id: `log-${Date.now()}-${Math.random().toString(36).substring(2, 5)}`,
                timestamp: new Date(),
                fileName: f.originalName,
                folder: f.folder,
                action: "detected",
                details: `New file detected in monitored folder: ${f.originalName}`
              } as any);
            }
          }
          broadcastStateUpdate();
        }
      } catch (err) {
        console.error("[Nudgefile Backend] Workspace folders scan error:", err);
      } finally {
        isScanningWorkspace = false;
      }
    }

    // 2. Scan Workflow Rules Source Folders
    if (!isScanningWorkflow) {
      isScanningWorkflow = true;
      try {
        await scanWorkflowFolders();
      } catch (err) {
        console.error("[Nudgefile Backend] Workflow folders scan error:", err);
      } finally {
        isScanningWorkflow = false;
      }
    }

    // 3. Scan Rules Engine
    if (!isScanningRulesEngine) {
      isScanningRulesEngine = true;
      try {
        await scanRenameRulesEngine();
      } catch (err) {
        console.error("[Nudgefile Backend] Rules Engine scan error:", err);
      } finally {
        isScanningRulesEngine = false;
      }
    }
  }, 500); // 500ms debounce
}

async function syncWatchers() {
  const dirsToWatch = new Set<string>();

  for (const folder of monitoredFolders) {
    if (folder.isActive) dirsToWatch.add(path.resolve(folder.path));
  }

  // We need renameRules dynamically or imported at the top
  const { renameRules } = await import("./rename/renameService.js");
  const { workflowRules } = await import("./services/organizerService.js");

  for (const rule of workflowRules) {
    if (rule.isActive && rule.sourceFolderPaths) {
      for (const sp of rule.sourceFolderPaths) {
        dirsToWatch.add(path.resolve(sp));
      }
    }
  }

  for (const rule of renameRules) {
    if (rule.isActive) {
      const folderToWatch = (rule.isSimpleRule && rule.simpleFields) 
        ? rule.simpleFields.sourceFolder 
        : rule.targetFolder;
        
      if (folderToWatch) {
        const sf = folderToWatch.trim();
        if (sf.toLowerCase() !== "all" && sf !== "") {
          dirsToWatch.add(path.resolve(sf));
        }
      }
    }
  }

  // Remove stale watchers
  for (const [dir, watcher] of activeWatchers.entries()) {
    if (!dirsToWatch.has(dir)) {
      watcher.close();
      activeWatchers.delete(dir);
    }
  }

  // Add new watchers
  for (const dir of dirsToWatch) {
    if (!activeWatchers.has(dir)) {
      try {
        if (fs.existsSync(dir)) {
          const watcher = fs.watch(dir, (eventType, filename) => {
            debouncedScanAll();
          });
          watcher.on("error", (err) => {
            console.error(`Watcher error on ${dir}:`, err);
            watcher.close();
            activeWatchers.delete(dir);
          });
          activeWatchers.set(dir, watcher);
        }
      } catch (err) {
        console.error(`Failed to watch ${dir}:`, err);
      }
    }
  }
}

// Check if we need to add/remove watchers every 5 seconds (practically 0% CPU compared to stat polling)
setInterval(() => {
  if (!isScanning) return;
  syncWatchers().catch(err => console.error("Error syncing watchers:", err));
}, 5000);

// Perform an initial scan on startup
debouncedScanAll();

async function startServer() {
  loadSettings();
  loadMetadataCache();
  loadMonitoredFolders();
  loadWorkflowData();
  loadRenameRules();
  runAIInitializationChecks().catch((err) => console.error("AI Initialization checks failed:", err));

  if (process.env.NODE_ENV !== "production") {
    try {
      // Dynamic import to avoid loading Vite developer tools in production
      const { createServer: createViteServer } = await import("vite");
      const vite = await createViteServer({
        server: { middlewareMode: true },
        appType: "spa",
      });
      app.use(vite.middlewares);
    } catch (err) {
      console.error("Failed to initialize Vite development server middleware:", err);
    }
  } else {
    const distPath = _dirname;
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  // Attempt to listen on available port sequentially
  const startExpressApp = (startingPort: number): Promise<number> => {
    return new Promise((resolve) => {
      let port = startingPort;
      const listen = () => {
        const server = app.listen(port, "127.0.0.1", () => {
          resolve(port);
        });
        server.on("error", (err: any) => {
          if (err.code === "EADDRINUSE") {
            port++;
            listen();
          } else {
            resolve(port);
          }
        });
      };
      listen();
    });
  };

  const actualPort = await startExpressApp(3000);
  console.log(`[Nudgefile] Backend Server running on port ${actualPort}`);
  if (resolveBackendPort) {
    resolveBackendPort(actualPort);
  }
}

startServer();
