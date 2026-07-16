const { app, BrowserWindow, shell, ipcMain, dialog } = require("electron");
const path = require("path");
const fs = require("fs");
const { autoUpdater } = require("electron-updater");
const crypto = require("crypto");

require('dotenv').config();

// Register custom protocol client nudgefile://
if (process.defaultApp) {
  if (process.argv.length >= 2) {
    app.setAsDefaultProtocolClient("nudgefile", process.execPath, [path.resolve(process.argv[1])]);
  }
} else {
  app.setAsDefaultProtocolClient("nudgefile");
}

function handleDeepLink(urlStr) {
  try {
    console.log("[Deep Link] Received URL:", urlStr);
    const parsedUrl = new URL(urlStr);
    // Protocols can be formatted as nudgefile://payment-success or similar
    if (parsedUrl.hostname === "payment-success" || parsedUrl.pathname.includes("payment-success")) {
      const payId = parsedUrl.searchParams.get("pay_id") || "";
      console.log("[Deep Link] Payment successful event parsed. Transaction ID:", payId);
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send("payment:success", { transactionId: payId });
      } else {
        // If the window is not created yet, store it to send later
        global.pendingPaymentSuccess = payId;
      }
    }
  } catch (err) {
    console.error("[Deep Link] Error parsing URL:", err);
  }
}

// Request single instance lock
const gotTheLock = app.requestSingleInstanceLock();
if (!gotTheLock) {
  app.quit();
} else {
  app.on("second-instance", (event, commandLine, workingDirectory) => {
    // Windows/Linux protocol handler
    const url = commandLine.find(arg => arg.startsWith("nudgefile://"));
    if (url) {
      handleDeepLink(url);
    }
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });
}

// macOS protocol handler
app.on("open-url", (event, url) => {
  event.preventDefault();
  handleDeepLink(url);
});

// Generate a cryptographically secure random token for loopback API protection
const nudgefileApiToken = crypto.randomBytes(32).toString("hex");
process.env.NUDGEFILE_API_TOKEN = nudgefileApiToken;

if (!process.env.NODE_ENV) {
  process.env.NODE_ENV = "production";
}

// Redirect standard output/error to a log file in the userData directory in production
if (process.env.NODE_ENV !== "development") {
  try {
    const userDataPath = app.getPath("userData");
    const logPath = path.join(userDataPath, "nudgefile_app.log");

    // Rotate logs if file exceeds 5MB
    if (fs.existsSync(logPath)) {
      const stats = fs.statSync(logPath);
      if (stats.size > 5 * 1024 * 1024) {
        fs.unlinkSync(logPath);
      }
    }

    const logStream = fs.createWriteStream(logPath, { flags: "a" });
    const originalLog = console.log;
    const originalWarn = console.warn;
    const originalError = console.error;

    const formatArg = (a) => {
      if (a instanceof Error) {
        return a.stack || `${a.name}: ${a.message}`;
      }
      if (typeof a === "object" && a !== null) {
        try {
          return JSON.stringify(a);
        } catch (e) {
          return "[Unserializable Object]";
        }
      }
      return a;
    };

    console.log = (...args) => {
      originalLog(...args);
      logStream.write(`[INFO] ${new Date().toISOString()} - ${args.map(formatArg).join(" ")}\n`);
    };

    console.warn = (...args) => {
      originalWarn(...args);
      logStream.write(`[WARN] ${new Date().toISOString()} - ${args.map(formatArg).join(" ")}\n`);
    };

    console.error = (...args) => {
      originalError(...args);
      logStream.write(`[ERROR] ${new Date().toISOString()} - ${args.map(formatArg).join(" ")}\n`);
    };

    process.on("uncaughtException", (err) => {
      console.error("Uncaught Exception in Main Process:", err);
    });
    process.on("unhandledRejection", (reason) => {
      console.error("Unhandled Rejection in Main Process:", reason);
    });
  } catch (err) {
    console.error("Failed to initialize log redirection:", err);
  }
}

// Start the production backend server if we are not in development mode
if (process.env.NODE_ENV !== "development") {
  try {
    require(path.join(__dirname, "../dist/server.cjs"));
  } catch (err) {
    console.error("Failed to start backend server:", err);
  }
}

const { Tray, Menu, nativeImage } = require("electron");

let mainWindow = null;
let tray = null;

const DEFAULT_SETTINGS = {
  launchOnStartup: false,
  minimizeToTray: false,
  theme: "system",
  automaticallyCheckForUpdates: true,
  aiEngine: "local",
  aiModel: "gemma3:4b"
};

let currentSettings = { ...DEFAULT_SETTINGS };
const userDataPath = app.getPath("userData");
const OLD_SETTINGS_FILE = path.join(userDataPath, "settings.json");
const SETTINGS_FILE = path.join(userDataPath, "nudgefile_settings.json");

function loadSettings() {
  try {
    if (!fs.existsSync(SETTINGS_FILE) && fs.existsSync(OLD_SETTINGS_FILE)) {
      try {
        fs.copyFileSync(OLD_SETTINGS_FILE, SETTINGS_FILE);
      } catch (err) {
        console.error("[Electron Main] Error migrating settings file:", err);
      }
    }
    if (fs.existsSync(SETTINGS_FILE)) {
      currentSettings = { ...DEFAULT_SETTINGS, ...JSON.parse(fs.readFileSync(SETTINGS_FILE, "utf-8")) };
    }
  } catch (err) {
    console.error("[Electron Main] Error loading settings:", err);
  }
}

function saveSettings() {
  try {
    fs.writeFileSync(SETTINGS_FILE, JSON.stringify(currentSettings, null, 2), "utf-8");
  } catch (err) {
    console.error("[Electron Main] Error saving settings:", err);
  }
}

function applySettings() {
  try {
    app.setLoginItemSettings({
      openAtLogin: !!currentSettings.launchOnStartup,
      path: app.getPath("exe")
    });
  } catch (err) {
    console.error("[Electron Main] Failed to set login item settings:", err);
  }

  if (currentSettings.minimizeToTray) {
    if (!tray) {
      try {
        const icon = nativeImage.createFromDataURL('data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAYAAAAf8/9hAAAAEUlEQVR42mNkYGBoGBVIBwMMABC1AD/72cTqAAAAAElFTkSuQmCC');
        tray = new Tray(icon);
        tray.setToolTip("Nudgefile");
        const contextMenu = Menu.buildFromTemplate([
          { label: "Open Nudgefile", click: () => { if (mainWindow) mainWindow.show(); } },
          { type: "separator" },
          { label: "Quit", click: () => { app.isQuitting = true; app.quit(); } }
        ]);
        tray.setContextMenu(contextMenu);
        tray.on("click", () => {
          if (mainWindow) {
            mainWindow.isVisible() ? mainWindow.hide() : mainWindow.show();
          }
        });
      } catch (err) {
        console.error("[Electron Main] Failed to create Tray:", err);
      }
    }
  } else {
    if (tray) {
      tray.destroy();
      tray = null;
    }
  }
}

ipcMain.handle("settings:update", async (event, newSettings) => {
  try {
    currentSettings = { ...currentSettings, ...newSettings };
    saveSettings();
    applySettings();
    return { success: true };
  } catch (err) {
    console.error("[Electron Main] Error updating settings:", err);
    return { error: err.message };
  }
});

ipcMain.handle("polar:createCheckout", async () => {
  try {
    const token = process.env.POLAR_API_TOKEN;
    const productId = process.env.VITE_POLAR_PRODUCT_ID || "prod_123";

    if (!token) {
      throw new Error("POLAR_API_TOKEN environment variable is missing.");
    }

    const baseUrl = token.includes("_sb_") ? "https://sandbox-api.polar.sh/v1" : "https://api.polar.sh/v1";
    const url = `${baseUrl}/checkouts`;

    const requestBody = {
      products: [productId],
      success_url: "http://localhost:3000"
    };

    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${token}`
      },
      body: JSON.stringify(requestBody)
    });

    if (!response.ok) {
      const errText = await response.text().catch(() => "");
      throw new Error(`Polar API returned status code ${response.status}: ${errText}`);
    }

    const resJson = await response.json();
    if (!resJson.url) {
      throw new Error("Checkout URL is missing in Polar API response");
    }

    return { id: resJson.id, url: resJson.url };
  } catch (err) {
    console.error("[Electron Main] Polar checkout creation failed:", err);
    return { error: err.message };
  }
});

ipcMain.handle("polar:getCheckoutStatus", async (event, payload) => {
  try {
    const { checkoutId } = payload || {};
    if (!checkoutId) {
      throw new Error("No checkoutId provided.");
    }
    const token = process.env.POLAR_API_TOKEN;
    if (!token) {
      throw new Error("POLAR_API_TOKEN environment variable is missing.");
    }

    const baseUrl = token.includes("_sb_") ? "https://sandbox-api.polar.sh/v1" : "https://api.polar.sh/v1";
    const url = `${baseUrl}/checkouts/${checkoutId}`;

    const response = await fetch(url, {
      method: "GET",
      headers: {
        "Authorization": `Bearer ${token}`
      }
    });

    if (!response.ok) {
      const errText = await response.text().catch(() => "");
      throw new Error(`Polar API returned status code ${response.status}: ${errText}`);
    }

    const resJson = await response.json();
    return { status: resJson.status };
  } catch (err) {
    console.error("[Electron Main] Polar get checkout status failed:", err);
    return { error: err.message };
  }
});


ipcMain.handle("dialog:selectFolder", async () => {
  try {
    const focusedWindow = BrowserWindow.getFocusedWindow();
    const result = await dialog.showOpenDialog(focusedWindow || undefined, {
      properties: ["openDirectory"]
    });
    if (result.canceled || !result.filePaths || result.filePaths.length === 0) {
      return null;
    } else {
      return result.filePaths[0];
    }
  } catch (err) {
    console.error("[Electron Main] selectFolder dialog error:", err);
    return null;
  }
});

ipcMain.handle("dialog:selectFolders", async () => {
  try {
    const focusedWindow = BrowserWindow.getFocusedWindow();
    const result = await dialog.showOpenDialog(focusedWindow || undefined, {
      properties: ["openDirectory", "multiSelections"]
    });
    if (result.canceled || !result.filePaths || result.filePaths.length === 0) {
      return null;
    } else {
      return result.filePaths;
    }
  } catch (err) {
    console.error("[Electron Main] selectFolders dialog error:", err);
    return null;
  }
});

function isOllamaProcessRunning() {
  return new Promise((resolve) => {
    if (process.platform !== "win32") {
      resolve(true);
      return;
    }
    const { execFile } = require("child_process");
    execFile("tasklist.exe", ["/FI", "IMAGENAME eq ollama.exe", "/NH"], (err, stdout) => {
      const output = stdout ? stdout.toLowerCase() : "";
      execFile("tasklist.exe", ["/FI", "IMAGENAME eq ollama app.exe", "/NH"], (err2, stdout2) => {
        const output2 = stdout2 ? stdout2.toLowerCase() : "";
        const running = output.includes("ollama.exe") || output2.includes("ollama app.exe") || output2.includes("ollama_app.exe");
        resolve(running);
      });
    });
  });
}

let lastCheckError = "";

ipcMain.handle("ollama:checkStatus", async () => {
  try {
    const processRunning = await isOllamaProcessRunning();
    if (!processRunning) {
      if (lastCheckError !== "process_not_running") {
        console.warn("[Ollama Direct] Ollama process is not running on the system.");
        lastCheckError = "process_not_running";
      }
      return { available: false, processRunning: false, modelInstalled: false, statusText: "Ollama is not running" };
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 5000);
    const response = await fetch("http://localhost:11434/api/tags", {
      method: "GET",
      signal: controller.signal
    });
    clearTimeout(timeoutId);

    if (!response.ok) {
      const statusText = `HTTP status ${response.status}`;
      if (lastCheckError !== statusText) {
        console.warn("[Ollama Direct] Ollama connection failed. Status:", statusText);
        lastCheckError = statusText;
      }
      return { available: false, processRunning: true, modelInstalled: false, statusText: "Ollama Offline" };
    }

    const data = await response.json();
    const models = data.models || [];
    const targetModel = currentSettings.aiModel || "gemma3:4b";
    const modelInstalled = models.some(m =>
      m.name === targetModel ||
      m.name.startsWith(targetModel + ":") ||
      m.name.includes(targetModel)
    );

    lastCheckError = "";

    if (modelInstalled) {
      console.log(`[Ollama Direct] Ollama connection: Online. Model ${targetModel} verified.`);
      return { available: true, processRunning: true, modelInstalled: true, statusText: "Ollama Online" };
    } else {
      console.warn(`[Ollama Direct] Ollama connection: Online. Model ${targetModel} is missing.`);
      return { available: true, processRunning: true, modelInstalled: false, statusText: "Model Missing" };
    }
  } catch (err) {
    const errMsg = err.message || String(err);
    const logMsg = err.name === "AbortError" ? "Request timed out after 5s" : errMsg;
    if (lastCheckError !== logMsg) {
      console.warn("[Ollama Direct] Ollama unavailable. Retrying...");
      lastCheckError = logMsg;
    }
    return { available: false, processRunning: true, modelInstalled: false, statusText: "Ollama Offline" };
  }
});

function sanitizeFilename(input) {
  if (!input) return "";

  let rawName = input;
  const extensionMatch = rawName.match(/\.(jpg|jpeg|png|webp|gif|heic)$/i);
  if (extensionMatch) {
    rawName = rawName.substring(0, rawName.lastIndexOf("."));
  }

  let cleaned = rawName
    .replace(/```[a-z]*\n?/gi, "")
    .replace(/```/g, "")
    .replace(/[<>:"/\\|?*()']/g, "")
    .trim();

  cleaned = cleaned.toLowerCase();
  cleaned = cleaned.replace(/[^a-z0-9\-]+/g, "-");
  cleaned = cleaned.replace(/-+/g, "-");
  cleaned = cleaned.replace(/^-+|-+$/g, "");

  if (!cleaned) return "";

  let tokens = cleaned.split("-");

  const seen = new Set();
  const uniqueTokens = [];
  for (const token of tokens) {
    if (!token) continue;
    if (!seen.has(token)) {
      seen.add(token);
      uniqueTokens.push(token);
    }
  }

  const genericWords = new Set([
    "image", "screenshot", "download", "desktop", "file",
    "untitled", "generated", "photo", "pic", "img", "asset",
    "raw", "new", "test", "jpg", "jpeg", "png", "webp", "gif", "heic"
  ]);

  const isDateToken = (token) => /^\d{4}$|^\d{8}$/.test(token) || /^\d{4}-\d{2}-\d{2}$/.test(token);
  const isNumber = (token) => /^\d+$/.test(token);

  let filtered = uniqueTokens.filter(t => !genericWords.has(t) && !isDateToken(t) && !isNumber(t));

  if (filtered.length === 0) {
    filtered = uniqueTokens.filter(t => !isDateToken(t));
  }

  return filtered.slice(0, 5).join("-");
}

function getFallbackName(originalPath) {
  const base = path.basename(originalPath, path.extname(originalPath));
  let cleaned = base.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

  let tokens = cleaned.split("-");
  const seen = new Set();
  const uniqueTokens = [];
  for (const token of tokens) {
    if (token && !seen.has(token)) {
      seen.add(token);
      uniqueTokens.push(token);
    }
  }

  const genericWords = new Set([
    "image", "screenshot", "download", "desktop", "file",
    "untitled", "generated", "photo", "pic", "img", "asset",
    "raw", "new", "test", "jpg", "jpeg", "png", "webp", "gif", "heic"
  ]);

  const isDateToken = (token) => /^\d{4}$|^\d{8}$/.test(token) || /^\d{4}-\d{2}-\d{2}$/.test(token);
  const isNumber = (token) => /^\d+$/.test(token);

  let filtered = uniqueTokens.filter(t => !genericWords.has(t) && !isDateToken(t) && !isNumber(t));
  if (filtered.length === 0) {
    filtered = uniqueTokens.filter(t => !isDateToken(t));
  }

  let fallbackName = filtered.slice(0, 5).join("-");
  if (!fallbackName) {
    fallbackName = "cleaned-asset";
  }
  return fallbackName;
}

function getMimeType(ext) {
  const map = {
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".png": "image/png",
    ".webp": "image/webp",
    ".gif": "image/gif",
    ".heic": "image/heic"
  };
  return map[ext.toLowerCase()] || "image/jpeg";
}

async function callGeminiAPI(apiKey, modelName, prompt, systemInstruction, inlineImage) {
  const model = modelName || "gemini-2.5-flash";
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;

  const parts = [];
  if (prompt) {
    parts.push({ text: prompt });
  }
  if (inlineImage) {
    parts.push({
      inlineData: {
        mimeType: inlineImage.mimeType,
        data: inlineImage.data
      }
    });
  }

  const requestBody = {
    contents: [
      {
        parts: parts
      }
    ],
    generationConfig: {
      responseMimeType: "application/json"
    }
  };

  if (systemInstruction) {
    requestBody.systemInstruction = {
      parts: [
        {
          text: systemInstruction
        }
      ]
    };
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 20000);

  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(requestBody),
      signal: controller.signal
    });

    clearTimeout(timeoutId);

    if (!response.ok) {
      const errText = await response.text().catch(() => "");
      throw new Error(`Gemini API returned status code ${response.status}: ${errText}`);
    }

    const resJson = await response.json();
    const content = resJson.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || "{}";

    let cleanedText = content;
    if (cleanedText.startsWith("```json")) {
      cleanedText = cleanedText.substring(7);
    }
    if (cleanedText.startsWith("```")) {
      cleanedText = cleanedText.substring(3);
    }
    if (cleanedText.endsWith("```")) {
      cleanedText = cleanedText.substring(0, cleanedText.length - 3);
    }
    cleanedText = cleanedText.trim();

    return cleanedText;
  } catch (err) {
    clearTimeout(timeoutId);
    throw err;
  }
}

async function callGeminiWithFallback(apiKey, prompt, systemInstruction, inlineImage) {
  try {
    return await callGeminiAPI(apiKey, "gemini-2.5-flash", prompt, systemInstruction, inlineImage);
  } catch (err) {
    console.warn(`[Cloud AI] gemini-2.5-flash failed, trying fallback gemini-2.5-pro... Error: ${err.message || err}`);
    return await callGeminiAPI(apiKey, "gemini-2.5-pro", prompt, systemInstruction, inlineImage);
  }
}

function isAuthorizedPath(filePath) {
  try {
    const absolutePath = path.resolve(filePath);
    const userDataPath = app.getPath("userData");
    const foldersFile = path.join(userDataPath, "nudgefile_monitored_folders.json");
    if (fs.existsSync(foldersFile)) {
      const folders = JSON.parse(fs.readFileSync(foldersFile, "utf-8"));
      if (Array.isArray(folders)) {
        return folders.some(f => f.isActive && absolutePath.startsWith(path.resolve(f.path)));
      }
    }
  } catch (e) {
    console.error("Error validating path:", e);
  }
  return false;
}

ipcMain.handle("ollama:suggestImageNames", async (event, payload) => {
  const { filePath } = payload || {};
  if (!filePath) {
    return { error: "No filePath provided" };
  }
  if (!isAuthorizedPath(filePath)) {
    return { error: "Access Denied: Path is not within an authorized workspace monitored folder." };
  }
  const requestStart = Date.now();

  const ext = path.extname(filePath).toLowerCase();
  const filename = path.basename(filePath);

  if (!fs.existsSync(filePath)) {
    return { error: "File not found on disk: " + filePath };
  }

  // Pre-process and resize the image using nativeImage
  console.log("[Ollama Pipeline] Processing and resizing image for model input...");
  let base64Image = "";
  let mimeType = getMimeType(ext);

  try {
    const img = nativeImage.createFromPath(filePath);
    if (!img.isEmpty()) {
      const size = img.getSize();
      if (size.width > 512 || size.height > 512) {
        let newWidth, newHeight;
        if (size.width > size.height) {
          newWidth = 512;
          newHeight = Math.round((size.height * 512) / size.width);
        } else {
          newHeight = 512;
          newWidth = Math.round((size.width * 512) / size.height);
        }
        const resizedImage = img.resize({ width: newWidth, height: newHeight, quality: "better" });
        const jpegBuffer = resizedImage.toJPEG(80);
        base64Image = jpegBuffer.toString("base64");
        mimeType = "image/jpeg";
        console.log(`[Ollama Pipeline] Resized image from ${size.width}x${size.height} to ${newWidth}x${newHeight} (JPEG 80). New Base64 length: ${base64Image.length}`);
      } else {
        const jpegBuffer = img.toJPEG(80);
        base64Image = jpegBuffer.toString("base64");
        mimeType = "image/jpeg";
        console.log(`[Ollama Pipeline] Image within 512px limits (${size.width}x${size.height}). Converted to JPEG 80. Base64 length: ${base64Image.length}`);
      }
    } else {
      console.warn("[Ollama Pipeline] nativeImage.createFromPath returned empty image. Falling back to reading raw file buffer.");
    }
  } catch (resizeErr) {
    console.warn("[Ollama Pipeline] Native image resizing failed, falling back to raw file buffer:", resizeErr);
  }

  if (!base64Image) {
    try {
      const fileBuffer = fs.readFileSync(filePath);
      if (!fileBuffer || fileBuffer.length === 0) {
        throw new Error("File buffer is empty.");
      }
      base64Image = fileBuffer.toString("base64");
      console.log(`[Ollama Pipeline] Raw file read fallback successful. Base64 length: ${base64Image.length}`);
    } catch (readErr) {
      console.error("[Ollama Pipeline] Failed to read raw file buffer:", readErr);
      return { error: "Failed to read image file: " + readErr.message };
    }
  }

  const isCloud = false && currentSettings.aiEngine === "cloud"; // Force-disabled for offline community version
  if (isCloud) {
    console.log("[Cloud AI] request started");
    try {
      const apiKey = process.env.CLOUD_API_KEY || "";
      if (!apiKey) {
        throw new Error("CLOUD_API_KEY environment variable is missing.");
      }

      const systemInstruction = `You are Nudgefile AI Naming Engine.

Generate clean, human-readable, descriptive filenames from images.

Rules:
* lowercase only
* use hyphens
* no random numbers
* no generic prefixes
* avoid duplicate words
* avoid filler words
* keep under 7 words
* preserve file extension
* prioritize visual meaning
* return ONLY filename`;

      const prompt = `Original filename: "${filename}"
Extension: "${ext}"
Folder context: "${path.dirname(filePath)}"
Return a JSON object with a single key 'filename' containing the generated filename.`;

      const inlineImage = {
        mimeType: mimeType,
        data: base64Image
      };

      const resultText = await callGeminiWithFallback(apiKey, prompt, systemInstruction, inlineImage);
      console.log("[Cloud AI] response received");

      const parsed = JSON.parse(resultText);
      const generatedFilename = parsed.filename;
      if (!generatedFilename) {
        throw new Error("Filename field missing in Cloud AI JSON response");
      }

      let generatedBase = path.basename(generatedFilename, ext);
      if (generatedBase.endsWith(ext)) {
        generatedBase = generatedBase.substring(0, generatedBase.length - ext.length);
      }
      
      let cleanedName = sanitizeFilename(generatedBase);
      if (!cleanedName) {
        cleanedName = getFallbackName(filePath);
      }

      console.log(`[Cloud AI] Filename generated: ${cleanedName}${ext}`);

      const suggestions = [
        `${cleanedName}${ext}`,
        `${cleanedName}-preview${ext}`,
        `${cleanedName}-asset${ext}`
      ];

      return {
        suggestions,
        description: `Cloud AI naming suggestion`,
        fallbackActive: false
      };
    } catch (err) {
      console.error("[Cloud AI] call failed:", err.message || err);
      return {
        error: "Cloud AI temporarily unavailable"
      };
    }
  }

  console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
  console.log("[Ollama Pipeline] ▶ New request received");
  console.log("[Ollama Pipeline] File path  :", filePath);
  console.log("[Ollama Pipeline] Filename   :", filename);
  console.log("[Ollama Pipeline] Extension  :", ext);

  try {
    console.log("[Ollama Pipeline] MIME type       :", mimeType);
    console.log("[Ollama Pipeline] Base64 length   :", base64Image.length, "chars");
    console.log("[Ollama Pipeline] Base64 preview  :", base64Image.substring(0, 40) + "...");

    if (!base64Image || base64Image.length < 100) {
      throw new Error("Image transmission failed: base64 conversion produced insufficient data.");
    }

    const activeModel = currentSettings.aiModel || "gemma3:4b";
    console.log("[Ollama Pipeline] Ollama connection status : Connected");
    console.log("[Ollama Pipeline] Active model             :", activeModel);

    const isVisionModel = activeModel.toLowerCase().includes("vision") || 
                          activeModel.toLowerCase().includes("llava") || 
                          activeModel.toLowerCase().includes("moondream") || 
                          activeModel.toLowerCase().includes("mllama") ||
                          activeModel.toLowerCase().includes("minicpm") ||
                          activeModel.toLowerCase().includes("gemma3");

    let stage1Description = "";
    let cleanedName = "";

    if (!isVisionModel) {
      console.log("[Ollama Pipeline] Non-vision model selected. Bypassing Stage 1 image analysis.");
      stage1Description = `Text-only analysis using ${activeModel}`;
      const promptTextOnly = `Analyze this image filename: "${filename}" (context: located in folder "${path.dirname(filePath)}").
Generate a clean, descriptive, lowercase, kebab-case filename. Do not include the file extension in your response.
Return ONLY the filename itself, with no comments or formatting.`;

      const requestBodyTextOnly = {
        model: activeModel,
        messages: [
          {
            role: "user",
            content: promptTextOnly
          }
        ],
        stream: false
      };

      const controllerTextOnly = new AbortController();
      const timeoutIdTextOnly = setTimeout(() => controllerTextOnly.abort(), 20000);
      try {
        const response = await fetch("http://localhost:11434/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(requestBodyTextOnly),
          signal: controllerTextOnly.signal
        });
        clearTimeout(timeoutIdTextOnly);
        if (!response.ok) {
          const errText = await response.text().catch(() => "");
          throw new Error(`Ollama API returned status ${response.status}. Body: ${errText}`);
        }
        const resJson = await response.json();
        const content = resJson.message?.content?.trim() || "";
        let generatedBase = content.replace(/\.[a-zA-Z0-9]+$/, "").trim();
        cleanedName = sanitizeFilename(generatedBase);
      } catch (err) {
        clearTimeout(timeoutIdTextOnly);
        console.error("[Ollama Pipeline] Text-only renaming failed:", err);
        throw err;
      }
    } else {
      if (!activeModel.includes("llama3.2-vision")) {
        console.warn("[Ollama Pipeline] ⚠ Model name does not contain 'llama3.2-vision'. Current value:", activeModel);
      }

      const prompt1 = `You are an image understanding model.

Describe ONLY the main visible subject of this image.

Focus on:
* objects
* people
* scenes
* interfaces
* environments
* activities

Rules:
* use natural language
* maximum 15 words
* no filenames
* no extensions
* no markdown
* no symbols
* no bullet points
* no numbering
* no duplicate words

Good examples:
* businessman using laptop with stock market hologram
* modern office workspace
* financial analytics dashboard
* mountain landscape at sunset
* mobile app interface design

Return ONLY the description.`;

      const requestBody1 = {
        model: activeModel,
        messages: [
          {
            role: "user",
            content: prompt1,
            images: [base64Image]
          }
        ],
        stream: false
      };

      console.log("[Ollama Pipeline] ── Stage 1: Vision Analysis ──────────────────");
      console.log("[Ollama Pipeline] POST http://localhost:11434/api/chat");

      const controller1 = new AbortController();
      const timeoutId1 = setTimeout(() => controller1.abort(), 60000);

      const stage1Start = Date.now();
      try {
        const response = await fetch("http://localhost:11434/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(requestBody1),
          signal: controller1.signal
        });

        clearTimeout(timeoutId1);
        const stage1Duration = Date.now() - stage1Start;
        console.log("[Ollama Pipeline] Stage 1 HTTP status :", response.status, `(${stage1Duration}ms)`);

        if (!response.ok) {
          const errText = await response.text().catch(() => "");
          throw new Error(`Ollama API returned status ${response.status}. Body: ${errText}`);
        }

        const resJson = await response.json();
        if (!resJson.message) {
          throw new Error(`Ollama response invalid: 'message' field missing.`);
        }
        if (typeof resJson.message.content !== "string") {
          throw new Error(`Ollama response invalid: 'message.content' is not a string.`);
        }

        stage1Description = resJson.message.content.trim();
      } catch (err) {
        clearTimeout(timeoutId1);
        if (err.name === "AbortError") {
          throw new Error("Request timeout: Stage 1 vision analysis exceeded 60 seconds.");
        }
        throw err;
      }

      console.log("[Ollama Pipeline] Stage 1 parsed description:", stage1Description);

      if (!stage1Description) {
        throw new Error("Ollama returned empty description in Stage 1.");
      }

      const prompt2 = `Convert this image description into a clean Windows-safe filename.

Rules:
* kebab-case
* lowercase only
* maximum 5 words
* no duplicate words
* no symbols
* no generic words
* preserve semantic meaning
* no explanation

Description:
"${stage1Description}"

Return ONLY filename.`;

      const requestBody2 = {
        model: activeModel,
        messages: [
          {
            role: "user",
            content: prompt2
          }
        ],
        stream: false
      };

      console.log("[Ollama Pipeline] ── Stage 2: Filename Generation ─────────────");
      console.log("[Ollama Pipeline] POST http://localhost:11434/api/chat");

      const controller2 = new AbortController();
      const timeoutId2 = setTimeout(() => controller2.abort(), 30000);

      let rawResultText = "";
      const stage2Start = Date.now();
      try {
        const response = await fetch("http://localhost:11434/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(requestBody2),
          signal: controller2.signal
        });

        clearTimeout(timeoutId2);
        const stage2Duration = Date.now() - stage2Start;
        console.log("[Ollama Pipeline] Stage 2 HTTP status :", response.status, `(${stage2Duration}ms)`);

        if (!response.ok) {
          const errText = await response.text().catch(() => "");
          throw new Error(`Ollama API returned status ${response.status}. Body: ${errText}`);
        }

        const resJson = await response.json();
        if (!resJson.message) {
          throw new Error(`Ollama response invalid: 'message' field missing.`);
        }
        if (typeof resJson.message.content !== "string") {
          throw new Error(`Ollama response invalid: 'message.content' is not a string.`);
        }

        rawResultText = resJson.message.content.trim();
      } catch (err) {
        clearTimeout(timeoutId2);
        if (err.name === "AbortError") {
          throw new Error("Request timeout: Stage 2 filename generation exceeded 30 seconds.");
        }
        throw err;
      }

      console.log("[Ollama Pipeline] Stage 2 raw filename text:", rawResultText);

      if (!rawResultText) {
        throw new Error("Ollama returned empty filename in Stage 2.");
      }

      cleanedName = sanitizeFilename(rawResultText);
    }
    let fallbackTriggered = false;
    let fallbackReason = "";

    if (!cleanedName) {
      fallbackTriggered = true;
      fallbackReason = "Sanitized output is empty";
    } else if (cleanedName.includes("?") || cleanedName.includes("/") || cleanedName.includes("\\") || cleanedName.includes("*")) {
      fallbackTriggered = true;
      fallbackReason = "Contains invalid characters after sanitization";
    }

    if (fallbackTriggered) {
      cleanedName = getFallbackName(filePath);
      console.warn("[Ollama Pipeline] ⚠ Fallback triggered. Reason:", fallbackReason);
    }

    const totalDuration = Date.now() - requestStart;
    console.log(`[Ollama Pipeline] ✓ Pipeline complete in ${totalDuration}ms`);
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");

    const suggestions = [
      `${cleanedName}${ext}`,
      `${cleanedName}-preview${ext}`,
      `${cleanedName}-asset${ext}`
    ];

    return {
      suggestions,
      description: stage1Description,
      fallbackActive: fallbackTriggered,
      error: fallbackTriggered ? fallbackReason : undefined
    };

  } catch (err) {
    const errorMessage = err.message || String(err);
    const totalDuration = Date.now() - requestStart;

    console.error("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.error("[Ollama Pipeline] ✗ Pipeline FAILED after", totalDuration + "ms");
    console.error("[Ollama Pipeline] Error:", errorMessage);
    console.error("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");

    const fallbackName = getFallbackName(filePath);
    const suggestions = [
      `${fallbackName}${ext}`,
      `${fallbackName}-preview${ext}`,
      `${fallbackName}-asset${ext}`
    ];
    return {
      suggestions,
      description: "Fallback matching",
      fallbackActive: true,
      error: errorMessage
    };
  }
});

async function runStartupOllamaTest() {
  if (false && currentSettings.aiEngine !== "local") {
    console.log("[Startup Test] AI Engine is set to cloud. Skipping local Ollama startup self-test.");
    return;
  }

  console.log("[Startup Test] ▶ Initiating Ollama startup self-test...");

  try {
    const res = await fetch("http://localhost:11434/api/tags", { method: "GET" });
    if (!res.ok) {
      console.warn("[Startup Test] Ollama not reachable (status " + res.status + "). Skipping vision test.");
      return;
    }
    const data = await res.json();
    const models = (data.models || []).map(m => m.name);
    console.log("[Startup Test] Ollama reachable. Available models:", models.join(", ") || "(none)");

    const hasVision = models.some(m => m.includes("llama3.2-vision"));
    if (!hasVision) {
      console.warn("[Startup Test] llama3.2-vision model NOT found. Install it with: ollama pull llama3.2-vision");
      return;
    }
    console.log("[Startup Test] llama3.2-vision model found ✓");
  } catch (err) {
    console.warn("[Startup Test] Could not reach Ollama:", err.message);
    return;
  }

  try {
    const body = {
      model: "llama3.2-vision",
      messages: [{ role: "user", content: "Reply with exactly one word: ready" }],
      stream: false
    };
    console.log("[Startup Test] Sending text ping to llama3.2-vision...");
    const res = await fetch("http://localhost:11434/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body)
    });
    const json = await res.json();
    const reply = json.message?.content?.trim();
    console.log("[Startup Test] Model text-ping response:", reply);
    if (!reply) {
      console.warn("[Startup Test] ⚠ Model responded but message.content is empty or missing.");
    } else {
      console.log("[Startup Test] ✓ Model pipeline works. Ready for vision requests.");
    }
  } catch (err) {
    console.error("[Startup Test] Text ping to model failed:", err.message);
  }
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1240,
    height: 840,
    minWidth: 900,
    minHeight: 650,
    title: "Nudgefile",
    backgroundColor: "#131315",
    show: false,
    center: true,
    icon: path.join(__dirname, "../build/icon.png"),
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, "preload.js"),
    },
  });

  mainWindow.setMenuBarVisibility(false);

  if (process.env.NODE_ENV === "development") {
    mainWindow.loadURL("http://localhost:3000");
    mainWindow.webContents.openDevTools();
  } else {
    if (global.backendPortPromise) {
      global.backendPortPromise.then((port) => {
        const loadWithRetry = () => {
          mainWindow.loadURL(`http://127.0.0.1:${port}`).catch((err) => {
            console.log(`Server not ready yet on port ${port}, retrying connection...`);
            setTimeout(loadWithRetry, 200);
          });
        };
        loadWithRetry();
      }).catch((err) => {
        console.error("Failed to resolve backend port promise:", err);
      });
    } else {
      const loadWithRetry = () => {
        mainWindow.loadURL("http://127.0.0.1:3000").catch((err) => {
          console.log("Server not ready yet, retrying connection...");
          setTimeout(loadWithRetry, 200);
        });
      };
      loadWithRetry();
    }
  }

  mainWindow.once("ready-to-show", () => {
    mainWindow.show();
    if (global.pendingPaymentSuccess) {
      mainWindow.webContents.send("payment:success", { transactionId: global.pendingPaymentSuccess });
      global.pendingPaymentSuccess = null;
    }
  });

  mainWindow.on("close", (event) => {
    if (currentSettings.minimizeToTray && !app.isQuitting) {
      event.preventDefault();
      mainWindow.hide();
    }
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    try {
      const parsed = new URL(url);
      if (parsed.protocol === "http:" || parsed.protocol === "https:") {
        shell.openExternal(url);
      } else {
        console.warn(`[Security] Blocked opening unsafe protocol: ${parsed.protocol}`);
      }
    } catch (err) {
      console.error("[Security] Malformed URL rejected:", url, err);
    }
    return { action: "deny" };
  });
}

function initializeAutoUpdater() {
  // If running as a Windows Store package, do not initialize the autoUpdater
  if (process.windowsStore || process.env.NUDGEFILE_STORE_BUILD === "true") {
    console.log("[AutoUpdate] App is running as a Windows Store package. Auto-updater is disabled in compliance with Store Policy 10.2.1.");
    
    // Register required non-update or mock IPC handlers normally defined here
    ipcMain.handle("updates:checkForUpdates", async () => {
      return { success: false, error: "Updates are managed automatically by the Microsoft Store." };
    });
    ipcMain.handle("updates:restartAndInstall", () => {
      console.warn("[AutoUpdate] restartAndInstall called but updater is disabled in Store build.");
    });
    ipcMain.handle("app:getVersion", () => {
      return app.getVersion();
    });
    ipcMain.handle("app:getApiToken", () => {
      return process.env.NUDGEFILE_API_TOKEN;
    });
    return;
  }
  // Configure autoUpdater logging to match the app logging system
  autoUpdater.logger = {
    info: (...args) => console.log("[AutoUpdate]", ...args),
    warn: (...args) => console.warn("[AutoUpdate]", ...args),
    error: (...args) => console.error("[AutoUpdate]", ...args),
  };

  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;

  // Helper to send status to renderer
  const sendStatus = (status, details = {}) => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send("updates:status", { status, ...details });
    }
  };

  autoUpdater.on("checking-for-update", () => {
    sendStatus("checking");
  });

  autoUpdater.on("update-available", (info) => {
    sendStatus("available", { version: info.version });
  });

  autoUpdater.on("update-not-available", (info) => {
    sendStatus("not-available", { version: info.version });
  });

  autoUpdater.on("error", (err) => {
    sendStatus("error", { error: err.message || "Unknown updater error" });
  });

  autoUpdater.on("download-progress", (progressObj) => {
    sendStatus("downloading", {
      percent: Math.round(progressObj.percent),
      bytesPerSecond: progressObj.bytesPerSecond,
      transferred: progressObj.transferred,
      total: progressObj.total
    });
  });

  autoUpdater.on("update-downloaded", (info) => {
    sendStatus("downloaded", { version: info.version });
  });

  // IPC handlers for updater control
  ipcMain.handle("updates:checkForUpdates", async () => {
    try {
      const result = await autoUpdater.checkForUpdates();
      return { success: true, result };
    } catch (err) {
      console.error("[AutoUpdate] Check for updates failed:", err);
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle("updates:restartAndInstall", () => {
    autoUpdater.quitAndInstall();
  });

  ipcMain.handle("app:getVersion", () => {
    return app.getVersion();
  });

  ipcMain.handle("app:getApiToken", () => {
    return process.env.NUDGEFILE_API_TOKEN;
  });

  // If enabled, automatically check for updates on startup (after 5 seconds)
  if (currentSettings.automaticallyCheckForUpdates !== false) {
    setTimeout(() => {
      // Avoid checking for updates automatically in development mode to prevent noisy logs/errors
      if (process.env.NODE_ENV === "development") {
        console.log("[AutoUpdate] Skipping automatic startup update check in development mode.");
        return;
      }
      console.log("[AutoUpdate] Running startup update check...");
      autoUpdater.checkForUpdates().catch(err => {
        console.error("[AutoUpdate] Startup check failed:", err);
      });
    }, 5000);
  }
}

app.whenReady().then(() => {
  loadSettings();
  createWindow();
  applySettings();
  initializeAutoUpdater();

  // Handle startup deep link on Windows
  const startupUrl = process.argv.find(arg => arg.startsWith("nudgefile://"));
  if (startupUrl) {
    handleDeepLink(startupUrl);
  }

  setTimeout(() => runStartupOllamaTest(), 3000);

  app.on("activate", function () {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("window-all-closed", function () {
  if (process.platform !== "darwin") app.quit();
});
