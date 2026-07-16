import fs from "fs";
import path from "path";
import https from "https";
import { exec } from "child_process";
import { resolveDatabasePath } from "../utils/paths.js";
import { appSettings, saveSettings } from "../settings/settingsService.js";

export interface OllamaInstallStatus {
  state: "idle" | "downloading" | "installing" | "starting" | "pulling_model" | "completed" | "error";
  progress: number;
  error: string;
}

export let ollamaInstallStatus: OllamaInstallStatus = {
  state: "idle",
  progress: 0,
  error: ""
};

// Helper function to call Cloud AI API with key and model
export async function callGeminiAPI(apiKey: string, modelName: string, prompt: string, systemInstruction?: string): Promise<any> {
  const model = modelName || "gemini-2.5-flash";
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;

  const requestBody: any = {
    contents: [
      {
        parts: [
          { text: prompt }
        ]
      }
    ],
    generationConfig: {
      responseMimeType: "application/json"
    }
  };

  if (systemInstruction) {
    requestBody.systemInstruction = {
      parts: [
        { text: systemInstruction }
      ]
    };
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 20000); // 20 seconds timeout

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

    const resJson: any = await response.json();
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

    const parsed = JSON.parse(cleanedText);
    const suggestions = parsed.suggestions || parsed;

    if (!Array.isArray(suggestions)) {
      throw new Error("Parsed suggestions is not an array");
    }

    return suggestions;
  } catch (err) {
    clearTimeout(timeoutId);
    throw err;
  }
}

export async function callGeminiWithFallback(apiKey: string, prompt: string, systemInstruction?: string): Promise<any> {
  try {
    return await callGeminiAPI(apiKey, "gemini-2.5-flash", prompt, systemInstruction);
  } catch (err: any) {
    console.warn(`[Cloud AI] gemini-2.5-flash failed, trying fallback gemini-2.5-pro... Error: ${err.message || err}`);
    return await callGeminiAPI(apiKey, "gemini-2.5-pro", prompt, systemInstruction);
  }
}

// Helper function to call Local Ollama completions
export async function callLocalOllamaCompletions(model: string, prompt: string): Promise<any> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 20000); // 20s timeout

  try {
    const response = await fetch("http://localhost:11434/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: model,
        messages: [{ role: "user", content: prompt }],
        stream: false,
        format: "json"
      }),
      signal: controller.signal
    });

    clearTimeout(timeoutId);

    if (!response.ok) {
      throw new Error(`Ollama returned status code ${response.status}`);
    }

    const resJson: any = await response.json();
    const content = resJson.message?.content?.trim() || "{}";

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

    const parsed = JSON.parse(cleanedText);
    const suggestions = parsed.suggestions || parsed;

    if (!Array.isArray(suggestions)) {
      throw new Error("Parsed suggestions is not an array");
    }

    return suggestions;
  } catch (err) {
    clearTimeout(timeoutId);
    throw err;
  }
}

function downloadOllamaInstaller(broadcastStateUpdate: () => void): Promise<string> {
  return new Promise((resolve, reject) => {
    const installerPath = resolveDatabasePath("OllamaSetup.exe");
    let file: fs.WriteStream | null = null;

    const downloadUrl = (url: string, redirectCount = 0) => {
      if (redirectCount > 10) {
        if (file) {
          file.close();
          try { fs.unlinkSync(installerPath); } catch {}
        }
        console.error("[Ollama Download] Too many redirects.");
        reject(new Error("Failed to download: Too many redirects (maximum redirect count exceeded)."));
        return;
      }

      console.log(`[Ollama Download] Initiating download from URL: ${url}`);
      https.get(url, (response) => {
        const statusCode = response.statusCode || 0;
        console.log(`[Ollama Download] HTTP Response Status: ${statusCode}`);

        if (statusCode === 301 || statusCode === 302 || statusCode === 307 || statusCode === 308) {
          const redirectLocation = response.headers.location;
          if (!redirectLocation) {
            console.error("[Ollama Download] HTTP redirect status received but location header is missing.");
            reject(new Error(`Failed to download: HTTP ${statusCode} (Redirect location missing)`));
            return;
          }

          const redirectUrl = new URL(redirectLocation, url).toString();
          console.log(`[Ollama Download] Redirecting to URL: ${redirectUrl}`);
          downloadUrl(redirectUrl, redirectCount + 1);
          return;
        }

        if (statusCode !== 200) {
          console.error(`[Ollama Download] HTTP download failed with status code ${statusCode}`);
          reject(new Error(`Failed to download: HTTP ${statusCode}`));
          return;
        }

        file = fs.createWriteStream(installerPath);

        const totalSize = parseInt(response.headers["content-length"] || "0", 10);
        let downloadedSize = 0;
        console.log(`[Ollama Download] Starting download stream. Target installer size: ${totalSize} bytes`);

        response.on("data", (chunk) => {
          downloadedSize += chunk.length;
          file!.write(chunk);

          if (totalSize > 0) {
            const progress = Math.round((downloadedSize / totalSize) * 100);
            if (progress !== ollamaInstallStatus.progress) {
              ollamaInstallStatus.progress = progress;
              console.log(`[Ollama Download] Download progress: ${progress}% (${downloadedSize}/${totalSize} bytes)`);
              broadcastStateUpdate();
            }
          }
        });

        response.on("end", () => {
          file!.end();
          console.log(`[Ollama Download] Installer downloaded successfully to local path: ${installerPath}`);
          resolve(installerPath);
        });
      }).on("error", (err) => {
        if (file) {
          file.close();
          try { fs.unlinkSync(installerPath); } catch {}
        }
        console.error(`[Ollama Download] Network error occurred during installer request: ${err.message}`);
        reject(err);
      });
    };

    downloadUrl("https://ollama.com/download/OllamaSetup.exe");
  });
}

async function pullRequiredModel(broadcastStateUpdate: () => void) {
  const modelName = "gemma3:4b";
  ollamaInstallStatus.state = "pulling_model";
  ollamaInstallStatus.progress = 0;
  broadcastStateUpdate();

  const onPullFinished = async () => {
    console.log("[Ollama Installation] Model pull completed. Initiating verification for gemma3:4b...");
    try {
      const tagsRes = await fetch("http://localhost:11434/api/tags");
      if (!tagsRes.ok) {
        throw new Error(`Ollama tags API responded with status ${tagsRes.status}`);
      }
      const data = await tagsRes.json();
      const models = data.models || [];
      const modelInstalled = models.some((m: any) =>
        m.name === "gemma3:4b" ||
        m.name.startsWith("gemma3:4b:") ||
        m.name.includes("gemma3:4b")
      );
      if (modelInstalled) {
        console.log("[Ollama Installation] Model verification successful. Enabling Local AI mode automatically...");
        
        appSettings.aiEngine = "local";
        appSettings.aiModel = "gemma3:4b";
        saveSettings();

        ollamaInstallStatus.state = "completed";
        ollamaInstallStatus.progress = 100;
        ollamaInstallStatus.error = "";
        broadcastStateUpdate();
      } else {
        throw new Error("llama3.2-vision model is not in the installed models list after pulling.");
      }
    } catch (err: any) {
      console.error("[Ollama Installation] Post-install verification failed:", err);
      ollamaInstallStatus.state = "error";
      ollamaInstallStatus.error = `Verification failed: ${err.message}`;
      broadcastStateUpdate();
    }
  };

  try {
    const response = await fetch("http://localhost:11434/api/pull", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: modelName })
    });

    if (!response.ok) {
      throw new Error(`Ollama Pull API returned status ${response.status}`);
    }

    const body: any = response.body;
    if (body && typeof body.on === "function") {
      body.on("data", (chunk: any) => {
        const text = chunk.toString();
        const lines = text.split("\n").filter(Boolean);
        for (const line of lines) {
          try {
            const parsed = JSON.parse(line);
            if (parsed.status === "success") {
              onPullFinished();
            } else if (parsed.total > 0) {
              const progress = Math.round((parsed.completed / parsed.total) * 100);
              ollamaInstallStatus.progress = progress;
              broadcastStateUpdate();
            }
          } catch {}
        }
      });
      body.on("end", () => {
        if (ollamaInstallStatus.state === "pulling_model") {
          onPullFinished();
        }
      });
      body.on("error", (err: any) => {
        throw err;
      });
    } else if (body && typeof body.getReader === "function") {
      const reader = body.getReader();
      const decoder = new TextDecoder();
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const text = decoder.decode(value);
        const lines = text.split("\n").filter(Boolean);
        for (const line of lines) {
          try {
            const parsed = JSON.parse(line);
            if (parsed.status === "success") {
              onPullFinished();
            } else if (parsed.total > 0) {
              const progress = Math.round((parsed.completed / parsed.total) * 100);
              ollamaInstallStatus.progress = progress;
              broadcastStateUpdate();
            }
          } catch {}
        }
      }
      if (ollamaInstallStatus.state === "pulling_model") {
        onPullFinished();
      }
    } else {
      onPullFinished();
    }

  } catch (err: any) {
    console.error("Failed to pull Ollama model:", err);
    ollamaInstallStatus.state = "error";
    ollamaInstallStatus.error = `Failed to pull model: ${err.message}`;
    broadcastStateUpdate();
  }
}

async function runOllamaInstallerFlow(broadcastStateUpdate: () => void) {
  try {
    const installerPath = await downloadOllamaInstaller(broadcastStateUpdate);
    
    ollamaInstallStatus.state = "installing";
    ollamaInstallStatus.progress = 0;
    broadcastStateUpdate();

    console.log(`[Ollama Installation] Executing installer silently: "${installerPath}" /SP- /VERYSILENT /NORESTART`);
    exec(`"${installerPath}" /SP- /VERYSILENT /NORESTART`, (err) => {
      try { fs.unlinkSync(installerPath); } catch {}

      if (err) {
        console.error("[Ollama Installation] Installer execution failed:", err);
        ollamaInstallStatus.state = "error";
        ollamaInstallStatus.error = `Installation failed: ${err.message}`;
        broadcastStateUpdate();
        return;
      }

      console.log("[Ollama Installation] Installer exited successfully. Verifying installation...");

      const localAppData = process.env.LOCALAPPDATA || path.join(process.env.USERPROFILE || "", "AppData", "Local");
      const programFiles = process.env.ProgramFiles || "C:\\Program Files";
      const possiblePaths = [
        path.join(localAppData, "Programs", "Ollama", "ollama.exe"),
        path.join(programFiles, "Ollama", "ollama.exe")
      ];
      let installedPath = possiblePaths.find(p => fs.existsSync(p));

      exec("ollama --version", (verErr) => {
        const isInstalled = !verErr || !!installedPath;
        if (!isInstalled) {
          console.error("[Ollama Installation] Verification failed: ollama.exe not found.");
          ollamaInstallStatus.state = "error";
          ollamaInstallStatus.error = "Verification failed: Ollama executable not found after installation.";
          broadcastStateUpdate();
          return;
        }

        console.log("[Ollama Installation] Verification successful. Starting Ollama service...");
        ollamaInstallStatus.state = "starting";
        ollamaInstallStatus.progress = 0;
        broadcastStateUpdate();

        const appPath = installedPath ? installedPath.replace("ollama.exe", "ollama app.exe") : "";
        if (appPath && fs.existsSync(appPath)) {
          console.log(`[Ollama Installation] Launching Ollama tray application: ${appPath}`);
          exec(`start "" "${appPath}"`);
        } else {
          console.log("[Ollama Installation] Launching Ollama server process: ollama serve");
          exec('start "" ollama');
        }

        let attempts = 0;
        const checkInterval = setInterval(async () => {
          attempts++;
          try {
            const res = await fetch("http://localhost:11434/api/tags");
            if (res.ok) {
              clearInterval(checkInterval);
              console.log("[Ollama Installation] Ollama service detected online. Proceeding to pull model...");
              pullRequiredModel(broadcastStateUpdate);
            }
          } catch (e) {
            if (attempts > 30) {
              clearInterval(checkInterval);
              console.error("[Ollama Installation] Ollama service failed to respond within time limit.");
              ollamaInstallStatus.state = "error";
              ollamaInstallStatus.error = "Ollama service failed to start within time limit.";
              broadcastStateUpdate();
            }
          }
        }, 2000);
      });
    });
  } catch (err: any) {
    console.error("Ollama installation flow error:", err);
    ollamaInstallStatus.state = "error";
    ollamaInstallStatus.error = err.message || "Failed to download Ollama Setup.";
    broadcastStateUpdate();
  }
}

export function startOllamaInstall(broadcastStateUpdate: () => void) {
  if (ollamaInstallStatus.state !== "idle" && ollamaInstallStatus.state !== "error" && ollamaInstallStatus.state !== "completed") {
    return;
  }

  ollamaInstallStatus = {
    state: "downloading",
    progress: 0,
    error: ""
  };

  broadcastStateUpdate();
  runOllamaInstallerFlow(broadcastStateUpdate);
}

export async function runAIInitializationChecks() {
  console.log("\n================================================================================");
  console.log("[AI Initialization] Starting readiness checks for configured AI services...");
  console.log(`[AI Initialization] Current AI Engine setting: ${appSettings.aiEngine}`);

  try {
    console.log("[AI Initialization] Checking Local Ollama status...");
    const res = await fetch("http://localhost:11434/api/tags").catch(() => null);
    if (res && res.ok) {
      const data: any = await res.json();
      const models = data.models || [];
      const modelNames = models.map((m: any) => m.name);
      console.log(`[AI Initialization] ✓ Ollama is REACHABLE. Available models: ${modelNames.join(", ")}`);

      const targetModel = appSettings.aiModel || "gemma3:4b";
      const modelLoaded = modelNames.some((m: string) => m.startsWith(targetModel) || m === targetModel);
      if (modelLoaded) {
        console.log(`[AI Initialization] ✓ Target Local Model '${targetModel}' is LOADED.`);

        console.log("[AI Initialization] Testing Local Ollama with sample prompt...");
        try {
          const sampleResult = await callLocalOllamaCompletions(
            targetModel,
            "Analyze the following list of filenames and suggest a clean, Windows-safe filename for each: ['test.txt']. Provide the output strictly as a JSON object of this structure: { \"suggestions\": [{ \"originalName\": \"test.txt\", \"suggestedName\": \"test.txt\", \"reason\": \"Already clean\", \"category\": \"PATTERN RECOGNIZED\" }] }"
          );
          if (sampleResult && Array.isArray(sampleResult)) {
            console.log("[AI Initialization] ✓ Local Ollama sample query verification passed!");
          } else {
            console.log("[AI Initialization] ⚠ Local Ollama returned unexpected format on sample query.");
          }
        } catch (sampleErr: any) {
          console.log(`[AI Initialization] ⚠ Local Ollama sample query FAILED: ${sampleErr.message || sampleErr}`);
        }
      } else {
        console.log(`[AI Initialization] ⚠ Target Local Model '${targetModel}' is NOT installed in Ollama.`);
      }
    } else {
      console.log("[AI Initialization] ✕ Local Ollama is OFFLINE or UNREACHABLE.");
    }
  } catch (err: any) {
    console.log(`[AI Initialization] ✕ Error checking Local Ollama: ${err.message}`);
  }

  const cloudApiKey = process.env.CLOUD_API_KEY || "";
  if (false && cloudApiKey) { // Forced false for offline community version
    console.log("[AI Initialization] Checking Cloud AI status...");

    try {
      console.log("[AI Initialization] Testing Cloud AI with sample prompt...");
      const sampleResult = await callGeminiWithFallback(
        cloudApiKey,
        "Analyze the following list of filenames and suggest a clean, Windows-safe filename for each: ['test.txt']. Provide the output strictly as a JSON object of this structure: { \"suggestions\": [{ \"originalName\": \"test.txt\", \"suggestedName\": \"test.txt\", \"reason\": \"Already clean\", \"category\": \"PATTERN RECOGNIZED\" }] }",
        "You are Nudgefile AI Naming Engine. Output raw JSON object."
      );
      if (sampleResult && Array.isArray(sampleResult)) {
        console.log("[AI Initialization] ✓ Cloud AI sample query verification passed!");
      } else {
        console.log("[AI Initialization] ⚠ Cloud AI returned unexpected format on sample query.");
      }
    } catch (sampleErr: any) {
      console.log(`[AI Initialization] ✕ Cloud AI sample query FAILED: ${sampleErr.message || sampleErr}`);
      console.log("[AI Initialization] Please make sure your Cloud AI API key is configured and you have network connectivity.");
    }
  } else {
    console.log("[AI Initialization] ✕ Cloud AI is NOT configured (API Key is missing).");
  }
  console.log("================================================================================");
}

export function offlineSuggestions(filenames: string[]): Array<{ originalName: string; suggestedName: string; reason: string; category: string }> {
  return filenames.map((name) => {
    const extIdx = name.lastIndexOf(".");
    const ext = extIdx !== -1 ? name.substring(extIdx).toLowerCase() : "";
    const base = extIdx !== -1 ? name.substring(0, extIdx) : name;

    if (base.toLowerCase().startsWith("screenshot")) {
      const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, "");
      const cleaned = base.replace(/screenshot/gi, "").replace(/at/gi, "").trim().replace(/[-\s:]+/g, "_");
      const suffix = cleaned ? `_${cleaned}` : "_Quick_UI";
      return {
        originalName: name,
        suggestedName: `${dateStr}${suffix}${ext}`,
        reason: "Standardized timestamp style & removed word separators",
        category: "PATTERN RECOGNIZED",
      };
    }

    if (base.match(/(?:_v(?:ersion)?\d+|\dfinal|final|copy|new|_draft)+/i)) {
      let cleanedBase = base
        .replace(/(?:_v(?:ersion)?\d+|\dfinal|final|copy|new|_draft)+/gi, "")
        .replace(/_+$/, "");
      if (!cleanedBase) cleanedBase = "Document";
      return {
        originalName: name,
        suggestedName: `${cleanedBase}_v2.02${ext}`,
        reason: "Simplified redundant version markers to a clean single suffix",
        category: "DUPLICATE CLEANUP",
      };
    }

    if (base.includes(" ") || base.includes("-")) {
      const cleanedBase = base.trim().replace(/[-\s]+/g, "_");
      return {
        originalName: name,
        suggestedName: `${cleanedBase}${ext}`,
        reason: "Replaced whitespace and dashes with clean underscores",
        category: "PATTERN RECOGNIZED",
      };
    }

    return {
      originalName: name,
      suggestedName: `${base.charAt(0).toUpperCase() + base.slice(1)}${ext}`,
      reason: "Standard Capitalization of file header name",
      category: "PATTERN RECOGNIZED",
    };
  });
}
