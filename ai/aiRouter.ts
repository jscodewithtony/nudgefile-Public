import { Router } from "express";
import { appSettings } from "../settings/settingsService.js";
import {
  ollamaInstallStatus,
  startOllamaInstall,
  callGeminiWithFallback,
  callLocalOllamaCompletions,
  offlineSuggestions
} from "./aiService.js";

export function createAiRouter(broadcastStateUpdate: () => void) {
  const router = Router();

  router.post("/api/ollama/install", (req, res) => {
    startOllamaInstall(broadcastStateUpdate);
    res.json({ success: true, status: ollamaInstallStatus });
  });

  router.get("/api/ollama/install-status", (req, res) => {
    res.json({ status: ollamaInstallStatus });
  });

  router.get("/api/ollama/models", async (req, res) => {
    try {
      const tagsRes = await fetch("http://localhost:11434/api/tags").catch(() => null);
      if (tagsRes && tagsRes.ok) {
        const data = await tagsRes.json() as any;
        const models = (data.models || []).map((m: any) => m.name);
        return res.json({ success: true, models });
      }
      throw new Error("Ollama service unreachable");
    } catch (err: any) {
      return res.json({ success: false, error: err.message, models: ["llama3.2-vision", "moondream", "llama3.2"] });
    }
  });

  router.post("/api/groq/suggest", async (req, res) => {
    const { filenames } = req.body;

    if (!Array.isArray(filenames) || filenames.length === 0) {
      return res.status(400).json({ error: "Invalid or empty filenames array provided." });
    }

    const prompt = `You are an expert file organizer. Analyze the following list of filenames and suggest a clean, Windows-safe filename for each, following these rules:
1. Simplify redundant version markers (like _v1_final, final_v2, copy, new, draft) to a clean single suffix or remove them.
2. Convert messy screenshot titles to standardized timestamp names (e.g. Screenshot 2026-05-18 at 09.30.55 -> 20260518_Onboarding_UI).
3. Replace whitespace and dashes with clean underscores.
4. Keep the original extensions.
5. Identify duplicates and mark their categories as "DUPLICATE CLEANUP" and reasons as "DUPLICATE CLEANUP". For others, use category "PATTERN RECOGNIZED".

Filenames to process:
${JSON.stringify(filenames, null, 2)}

Provide the output strictly as a JSON object of this structure:
{
  "suggestions": [
    {
      "originalName": "...",
      "suggestedName": "...",
      "reason": "...",
      "category": "..."
    }
  ]
}`;

    console.log(`[AI Mode Switcher] Smart Suggestions request received. Configured AI Engine: ${appSettings.aiEngine}`);

    if (appSettings.enableAiSuggestions) {
      // 1. Cloud Engine
      if (false && appSettings.aiEngine === "cloud") { // Forced false for offline community version
        console.log("[Cloud AI] request started");
        const apiKey = process.env.CLOUD_API_KEY || "";

        if (!apiKey) {
          console.warn("[Cloud AI] API key missing.");
          return res.status(400).json({
            error: "Cloud AI temporarily unavailable"
          });
        }

        try {
          const systemInstruction = `You are Nudgefile AI Naming Engine.
Generate clean, human-readable, descriptive filenames.
Rules:
- lowercase only
- use hyphens
- no random numbers
- no generic prefixes
- avoid duplicate words
- avoid filler words
- keep under 7 words
- preserve file extension
- return ONLY filename`;

          const suggestions = await callGeminiWithFallback(apiKey, prompt, systemInstruction);
          console.log("[Cloud AI] response received");
          if (Array.isArray(suggestions)) {
            for (const s of suggestions) {
              console.log(`[Cloud AI] Filename generated: ${s.suggestedName}`);
            }
          }
          return res.json({ suggestions, mode: "cloud" });
        } catch (err: any) {
          console.error("[Cloud AI] suggestion call failed:", err.message || err);
          return res.status(503).json({
            error: "Cloud AI temporarily unavailable"
          });
        }
      }

      // 2. Local Engine
      if (appSettings.aiEngine === "local") {
        const model = appSettings.aiModel || "llama3.2";
        console.log("[Local AI] Ollama route used");

        try {
          const tagsCheck = await fetch("http://localhost:11434/api/tags").catch(() => null);
          if (!tagsCheck || !tagsCheck.ok) {
            throw new Error("Ollama is not running or not installed.");
          }

          const suggestions = await callLocalOllamaCompletions(model, prompt);
          console.log("[AI Mode Switcher] ✓ Local Ollama suggestions successfully generated.");
          return res.json({ suggestions, mode: "local" });
        } catch (err: any) {
          console.error("[AI Mode Switcher] ✕ Local Ollama suggestion call failed:", err.message || err);
          return res.status(503).json({
            error: `Local Ollama is offline or model is missing: ${err.message || err}`,
            fallbackSuggestions: offlineSuggestions(filenames),
            mode: "offline"
          });
        }
      }
    }

    console.log("[AI Mode Switcher] AI suggestions disabled or unsupported mode. Routing to offline heuristics.");
    return res.json({ suggestions: offlineSuggestions(filenames), mode: "offline" });
  });

  router.post("/api/groq/apply-custom-rule", async (req, res) => {
    const { filenames, ruleDetails } = req.body;
    if (!Array.isArray(filenames) || !ruleDetails) {
      return res.status(400).json({ error: "Missing filenames array or rule instruction details." });
    }

    const instruction = String(ruleDetails).toLowerCase();
    const mapped = filenames.map(name => {
      const extIdx = name.lastIndexOf(".");
      const ext = extIdx !== -1 ? name.substring(extIdx).toLowerCase() : "";
      const base = extIdx !== -1 ? name.substring(0, extIdx) : name;

      let out = base;
      let explanation = `Applied standard manual formatting matches.`;

      if (instruction.includes("prefix") || instruction.includes("prepend")) {
        const match = instruction.match(/(?:prefix|prepend)\s+['"“]?([a-zA-Z0-9_\-]+)['"”]?/i);
        const prefix = match ? match[1] : "Custom_";
        out = prefix + out;
        explanation = `Prepend prefix: "${prefix}"`;
      } else if (instruction.includes("suffix") || instruction.includes("append")) {
        const match = instruction.match(/(?:suffix|append)\s+['"“]?([a-zA-Z0-9_\-]+)['"”]?/i);
        const suffix = match ? match[1] : "_Custom";
        out = out + suffix;
        explanation = `Append suffix: "${suffix}"`;
      } else if (instruction.includes("lowercase")) {
        out = out.toLowerCase();
        explanation = "Transformed filename to lowercase";
      } else if (instruction.includes("uppercase")) {
        out = out.toUpperCase();
        explanation = "Transformed filename to uppercase";
      } else if (instruction.includes("replace") || instruction.includes("with")) {
        out = out.replace(/[\s\-_]+/g, "_");
        explanation = "Cleaned and aligned separators";
      } else {
        out = out + "_processed";
        explanation = "Renamed following instruction: " + ruleDetails;
      }

      return {
        originalName: name,
        suggestedName: `${out}${ext}`,
        reason: explanation,
        category: "PATTERN RECOGNIZED"
      };
    });
    return res.json({ suggestions: mapped, mode: "offline" });
  });

  return router;
}
