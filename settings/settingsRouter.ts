import { Router } from "express";
import { appSettings, updateSettings } from "./settingsService.js";

export function createSettingsRouter(broadcastStateUpdate: () => void) {
  const router = Router();

  router.get("/api/settings", (req, res) => {
    res.json({ settings: appSettings });
  });

  router.post("/api/settings", (req, res) => {
    try {
      const newSettings = req.body;
      if (!newSettings || typeof newSettings !== "object") {
        return res.status(400).json({ error: "Invalid settings payload." });
      }
      updateSettings(newSettings);
      broadcastStateUpdate();
      res.json({ success: true, settings: appSettings });
    } catch (err: any) {
      res.status(500).json({ error: err.message || "Failed to save settings." });
    }
  });

  return router;
}
