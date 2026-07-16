import fs from "fs";
import path from "path";
import crypto from "crypto";
import { open } from "fs/promises";
import { appSettings, debugLog } from "../settings/settingsService.js";
import { monitoredFolders } from "../monitoring/monitoringService.js";
import { activityLogList } from "../history/historyService.js";
import { renameRules } from "../rename/renameService.js";
import { workflowRules, workflowActivity } from "../services/organizerService.js";
import { SimulationFile } from "../src/types.js";
import { resolveDatabasePath } from "../utils/paths.js";

export let filesList: SimulationFile[] = [];
export let isScanning = true;
export let ignoredDuplicates = new Set<string>();

interface CacheEntry {
  fileHash: string;
  width?: number;
  height?: number;
  mtimeMs: number;
  sizeBytes: number;
}

const CACHE_FILE = resolveDatabasePath("nudgefile_metadata_cache.json");
let metadataCache: Record<string, CacheEntry> = {};

// Load cache on startup
export function loadMetadataCache() {
  try {
    if (fs.existsSync(CACHE_FILE)) {
      metadataCache = JSON.parse(fs.readFileSync(CACHE_FILE, "utf-8"));
      console.log(`[Cache] Loaded metadata cache with ${Object.keys(metadataCache).length} entries.`);
    }
  } catch (err: any) {
    console.error("[Cache] Failed to load metadata cache:", err.message);
  }
}

// Debounced cache saving to disk
let saveCacheTimeout: NodeJS.Timeout | null = null;
export function saveMetadataCacheDebounced() {
  if (saveCacheTimeout) return;
  saveCacheTimeout = setTimeout(() => {
    saveCacheTimeout = null;
    try {
      fs.writeFileSync(CACHE_FILE, JSON.stringify(metadataCache, null, 2), "utf-8");
      debugLog("[Cache] Saved metadata cache to disk.");
    } catch (err: any) {
      console.error("[Cache] Failed to save metadata cache:", err.message);
    }
  }, 2000);
}

// Asynchronous MD5 hashing of a file using streams (non-blocking)
export function computeFileHashAsync(filePath: string): Promise<string> {
  return new Promise((resolve) => {
    const hash = crypto.createHash("md5");
    const stream = fs.createReadStream(filePath);
    stream.on("data", (chunk) => hash.update(chunk));
    stream.on("end", () => resolve(hash.digest("hex")));
    stream.on("error", (err) => {
      console.error(`[Nudgefile Backend] Async hash error for ${filePath}:`, err);
      resolve("");
    });
  });
}

// Asynchronous image dimensions parsing (non-blocking, reads only up to 32KB)
export async function getImageDimensionsAsync(filePath: string): Promise<{ width: number; height: number } | null> {
  let fileHandle;
  try {
    fileHandle = await open(filePath, "r");
    const buffer = Buffer.alloc(1024 * 32); // Read up to 32KB
    const { bytesRead } = await fileHandle.read(buffer, 0, buffer.length, 0);
    await fileHandle.close();
    fileHandle = null;

    if (bytesRead < 12) return null;

    if (buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4E && buffer[3] === 0x47) {
      if (bytesRead >= 24) {
        const width = buffer.readInt32BE(16);
        const height = buffer.readInt32BE(20);
        return { width, height };
      }
    }

    if (buffer[0] === 0x47 && buffer[1] === 0x49 && buffer[2] === 0x46 && buffer[3] === 0x38) {
      if (bytesRead >= 10) {
        const width = buffer.readUInt16LE(6);
        const height = buffer.readUInt16LE(8);
        return { width, height };
      }
    }

    if (buffer[0] === 0x52 && buffer[1] === 0x49 && buffer[2] === 0x46 && buffer[3] === 0x46 && // RIFF
        buffer[8] === 0x57 && buffer[9] === 0x45 && buffer[10] === 0x42 && buffer[11] === 0x50) { // WEBP
      const type = buffer.toString("ascii", 12, 16);
      if (type === "VP8X") {
        if (bytesRead >= 30) {
          const width = (buffer[24] | (buffer[25] << 8) | (buffer[26] << 16)) + 1;
          const height = (buffer[27] | (buffer[28] << 8) | (buffer[29] << 16)) + 1;
          return { width, height };
        }
      } else if (type === "VP8L") {
        if (bytesRead >= 25) {
          const val = buffer.readUInt32LE(21);
          const width = (val & 0x3FFF) + 1;
          const height = ((val >> 14) & 0x3FFF) + 1;
          return { width, height };
        }
      } else if (type === "VP8 ") {
        if (bytesRead >= 30) {
          if (buffer[23] === 0x9D && buffer[24] === 0x01 && buffer[25] === 0x2A) {
            const width = buffer.readUInt16LE(26) & 0x3FFF;
            const height = buffer.readUInt16LE(28) & 0x3FFF;
            return { width, height };
          }
        }
      }
    }

    if (buffer[0] === 0xFF && buffer[1] === 0xD8) {
      let offset = 2;
      while (offset < bytesRead - 8) {
        if (buffer[offset] !== 0xFF) {
          offset++;
          continue;
        }
        const marker = buffer[offset + 1];
        if (marker === 0xFF) {
          offset++;
          continue;
        }
        const isSOF = (marker >= 0xC0 && marker <= 0xC3) || 
                      (marker >= 0xC5 && marker <= 0xC7) || 
                      (marker >= 0xC9 && marker <= 0xCB) || 
                      (marker >= 0xCD && marker <= 0xCF);
        if (isSOF) {
          if (offset + 9 <= bytesRead) {
            const height = buffer.readUInt16BE(offset + 5);
            const width = buffer.readUInt16BE(offset + 7);
            return { width, height };
          }
          break;
        }
        const segmentLength = buffer.readUInt16BE(offset + 2);
        offset += segmentLength + 2;
      }
    }
  } catch (err) {
    console.error(`[Nudgefile Backend] Error parsing dimensions of ${filePath}:`, err);
  } finally {
    if (fileHandle) {
      try { await fileHandle.close(); } catch {}
    }
  }
  return null;
}

// Background extraction queue variables
let metadataQueue: string[] = [];
let isProcessingQueue = false;

export function queueMetadataExtraction(filePath: string) {
  if (!metadataQueue.includes(filePath)) {
    metadataQueue.push(filePath);
    triggerQueueProcessor();
  }
}

async function triggerQueueProcessor() {
  if (isProcessingQueue || metadataQueue.length === 0) return;
  isProcessingQueue = true;

  setImmediate(async () => {
    const batchSize = 3;
    while (metadataQueue.length > 0) {
      const batch = metadataQueue.splice(0, batchSize);
      let updatedAny = false;

      const startTime = performance.now();
      await Promise.all(batch.map(async (filePath) => {
        try {
          if (!fs.existsSync(filePath)) return;
          const stat = await fs.promises.stat(filePath);
          
          const hash = await computeFileHashAsync(filePath);
          const ext = path.extname(filePath).toLowerCase();
          const isImg = [".png", ".jpg", ".jpeg", ".webp", ".gif"].includes(ext);
          let dims = null;
          if (isImg) {
            dims = await getImageDimensionsAsync(filePath);
          }

          metadataCache[filePath] = {
            fileHash: hash,
            width: dims?.width,
            height: dims?.height,
            mtimeMs: stat.mtimeMs,
            sizeBytes: stat.size
          };
          saveMetadataCacheDebounced();

          // Update filesList entry
          const fileEntry = filesList.find(f => path.join(f.folder, f.currentName) === filePath);
          if (fileEntry) {
            fileEntry.fileHash = hash;
            if (dims) {
              fileEntry.width = dims.width;
              fileEntry.height = dims.height;
            }
            updatedAny = true;
          }
        } catch (err: any) {
          console.error(`[Cache] Error during async metadata extraction for ${filePath}:`, err.message);
        }
      }));

      const duration = performance.now() - startTime;
      debugLog(`[Cache] Batch metadata extraction for ${batch.length} files finished in ${duration.toFixed(2)}ms.`);

      if (updatedAny) {
        broadcastStateUpdate();
      }
    }
    isProcessingQueue = false;
  });
}

export function setScanningStatus(active: boolean) {
  isScanning = active;
}

export function formatBytes(bytes: number): string {
  if (bytes === 0) return "0 Bytes";
  const k = 1024;
  const sizes = ["Bytes", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + " " + sizes[i];
}

export function isSupportedExtension(fileName: string): boolean {
  const ext = path.extname(fileName).toLowerCase();
  return [".png", ".jpg", ".jpeg", ".webp", ".gif"].includes(ext);
}

export function computeFileHash(filePath: string): string {
  try {
    const fileBuffer = fs.readFileSync(filePath);
    const hashSum = crypto.createHash("md5");
    hashSum.update(fileBuffer);
    return hashSum.digest("hex");
  } catch (err) {
    console.error(`[Nudgefile Backend] MD5 computation error for ${filePath}:`, err);
    return "";
  }
}

export function getImageDimensions(filePath: string): { width: number; height: number } | null {
  try {
    const fd = fs.openSync(filePath, "r");
    const buffer = Buffer.alloc(1024 * 32); // Read up to 32KB
    const bytesRead = fs.readSync(fd, buffer, 0, buffer.length, 0);
    fs.closeSync(fd);

    if (bytesRead < 12) return null;

    if (buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4E && buffer[3] === 0x47) {
      if (bytesRead >= 24) {
        const width = buffer.readInt32BE(16);
        const height = buffer.readInt32BE(20);
        return { width, height };
      }
    }

    if (buffer[0] === 0x47 && buffer[1] === 0x49 && buffer[2] === 0x46 && buffer[3] === 0x38) {
      if (bytesRead >= 10) {
        const width = buffer.readUInt16LE(6);
        const height = buffer.readUInt16LE(8);
        return { width, height };
      }
    }

    if (buffer[0] === 0x52 && buffer[1] === 0x49 && buffer[2] === 0x46 && buffer[3] === 0x46 && // RIFF
        buffer[8] === 0x57 && buffer[9] === 0x45 && buffer[10] === 0x42 && buffer[11] === 0x50) { // WEBP
      const type = buffer.toString("ascii", 12, 16);
      if (type === "VP8X") {
        if (bytesRead >= 30) {
          const width = (buffer[24] | (buffer[25] << 8) | (buffer[26] << 16)) + 1;
          const height = (buffer[27] | (buffer[28] << 8) | (buffer[29] << 16)) + 1;
          return { width, height };
        }
      } else if (type === "VP8L") {
        if (bytesRead >= 25) {
          const val = buffer.readUInt32LE(21);
          const width = (val & 0x3FFF) + 1;
          const height = ((val >> 14) & 0x3FFF) + 1;
          return { width, height };
        }
      } else if (type === "VP8 ") {
        if (bytesRead >= 30) {
          if (buffer[23] === 0x9D && buffer[24] === 0x01 && buffer[25] === 0x2A) {
            const width = buffer.readUInt16LE(26) & 0x3FFF;
            const height = buffer.readUInt16LE(28) & 0x3FFF;
            return { width, height };
          }
        }
      }
    }

    if (buffer[0] === 0xFF && buffer[1] === 0xD8) {
      let offset = 2;
      while (offset < bytesRead - 8) {
        if (buffer[offset] !== 0xFF) {
          offset++;
          continue;
        }
        const marker = buffer[offset + 1];
        if (marker === 0xFF) {
          offset++;
          continue;
        }
        const isSOF = (marker >= 0xC0 && marker <= 0xC3) || 
                      (marker >= 0xC5 && marker <= 0xC7) || 
                      (marker >= 0xC9 && marker <= 0xCB) || 
                      (marker >= 0xCD && marker <= 0xCF);
        if (isSOF) {
          if (offset + 9 <= bytesRead) {
            const height = buffer.readUInt16BE(offset + 5);
            const width = buffer.readUInt16BE(offset + 7);
            return { width, height };
          }
          break;
        }
        const segmentLength = buffer.readUInt16BE(offset + 2);
        offset += segmentLength + 2;
      }
    }
  } catch (err) {
    console.error(`[Nudgefile Backend] Error parsing dimensions of ${filePath}:`, err);
  }
  return null;
}

export async function scanDirectoryAsync(dirPath: string): Promise<SimulationFile[]> {
  const foundFiles: SimulationFile[] = [];
  try {
    const list = await fs.promises.readdir(dirPath, { withFileTypes: true });
    // Process directory files in batches of 50 to avoid blocking the event loop
    const batchSize = 50;
    for (let i = 0; i < list.length; i += batchSize) {
      const batch = list.slice(i, i + batchSize);
      await Promise.all(
        batch.map(async (entry) => {
          const name = entry.name;
          const fullPath = path.join(dirPath, name);

          if (
            (appSettings.ignoreHiddenFiles && name.startsWith(".")) ||
            name.startsWith(".git") ||
            name === "node_modules" ||
            name === "dist" ||
            name === "build" ||
            name === "$RECYCLE.BIN" ||
            name.toLowerCase() === "archive" ||
            name.toLowerCase() === ".trash"
          ) {
            return;
          }

          if (entry.isFile()) {
            try {
              const stat = await fs.promises.stat(fullPath);
              foundFiles.push({
                id: `f-${Buffer.from(fullPath).toString("base64url")}`,
                originalName: name,
                currentName: name,
                folder: dirPath,
                size: formatBytes(stat.size),
                sizeBytes: stat.size,
                detectedAt: stat.birthtime || stat.mtime,
                modifiedAt: stat.mtime,
                status: "detected"
              });
            } catch (statErr) {
              // Ignore files that cannot be stated due to permission or lock issues
            }
          }
        })
      );
      // Yield control back to event loop
      await new Promise((resolve) => setImmediate(resolve));
    }
    
    // Sort deterministically to prevent UI jitter caused by concurrent stat promises
    foundFiles.sort((a, b) => a.originalName.localeCompare(b.originalName));
    
  } catch (err) {
    console.error(`[Nudgefile Backend] Async scan error on ${dirPath}:`, err);
  }
  return foundFiles;
}

export let isActivelyScanning = false;

export async function refreshFiles(): Promise<void> {
  if (isActivelyScanning) return;
  isActivelyScanning = true;

  const startTime = performance.now();
  let newList: SimulationFile[] = [];
  const processedDirs = new Set<string>();
  let cacheHits = 0;
  let cacheMisses = 0;

  try {
    for (const folder of monitoredFolders) {
      if (!folder.isActive) continue;

      const resolved = path.resolve(folder.path);
      if (processedDirs.has(resolved)) continue;
      processedDirs.add(resolved);

      const dirFiles = await scanDirectoryAsync(resolved);
      folder.itemCount = dirFiles.length;

      // Process files in chunks to avoid blocking the event loop
      const chunkSize = 100;
      for (let i = 0; i < dirFiles.length; i += chunkSize) {
        const chunk = dirFiles.slice(i, i + chunkSize);
        const processedChunk: SimulationFile[] = [];

        for (const f of chunk) {
          const scannedFullPath = path.join(f.folder, f.originalName);

          const existing = filesList.find(item => {
            if (item.id === f.id) return true;
            const itemFullPath = path.join(item.folder, item.currentName);
            return itemFullPath === scannedFullPath;
          });

          let merged: SimulationFile;
          if (existing) {
            merged = {
              ...existing,
              size: f.size,
              sizeBytes: f.sizeBytes,
              detectedAt: f.detectedAt,
              modifiedAt: f.modifiedAt
            };
          } else {
            merged = f;
          }

          if (isSupportedExtension(merged.currentName)) {
            const fullPath = path.join(merged.folder, merged.currentName);
            const cached = metadataCache[fullPath];
            
            if (cached && Math.floor(cached.mtimeMs) === Math.floor(merged.modifiedAt.getTime()) && cached.sizeBytes === merged.sizeBytes) {
              merged.fileHash = cached.fileHash;
              merged.width = cached.width;
              merged.height = cached.height;
              cacheHits++;
            } else {
              cacheMisses++;
              queueMetadataExtraction(fullPath);
            }
          }

          processedChunk.push(merged);
        }

        newList = [...newList, ...processedChunk];

        // Yield control
        await new Promise((resolve) => setImmediate(resolve));
      }
    }

    // Atomic update of global state to prevent UI jitter
    filesList = newList;
    broadcastStateUpdate();

    const duration = performance.now() - startTime;
    console.log(`[Folders] Async refresh finished in ${duration.toFixed(2)}ms. Cache Hits: ${cacheHits}, Cache Misses: ${cacheMisses}`);
  } catch (err) {
    console.error("[Folders] Error during async refresh:", err);
  } finally {
    isActivelyScanning = false;
  }
}

export let sseClients: any[] = [];

let broadcastTimeout: NodeJS.Timeout | null = null;
export function broadcastStateUpdate() {
  if (broadcastTimeout) return;
  broadcastTimeout = setTimeout(() => {
    broadcastTimeout = null;
    const payload = {
      type: "state-update",
      data: {
        files: filesList,
        folders: monitoredFolders,
        activityLog: activityLogList,
        workflowRules: workflowRules,
        workflowActivity: workflowActivity,
        settings: appSettings,
        rules: renameRules
      }
    };
    const json = JSON.stringify(payload);
    for (const res of sseClients) {
      res.write(`data: ${json}\n\n`);
    }
  }, 50); // Debounce by 50ms to aggregate rapid state changes
}

export function broadcastNotification(message: string) {
  const payload = {
    type: "notification",
    data: { message }
  };
  const json = JSON.stringify(payload);
  for (const res of sseClients) {
    res.write(`data: ${json}\n\n`);
  }
}

export function filterSseClients(resToRemove: any) {
  sseClients = sseClients.filter(c => c !== resToRemove);
}

export function addSseClient(res: any) {
  sseClients.push(res);
}
