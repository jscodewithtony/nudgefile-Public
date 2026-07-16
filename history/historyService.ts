import { appSettings, debugLog } from "../settings/settingsService.js";
import { workflowActivity, saveWorkflowActivity } from "../services/organizerService.js";
import { broadcastStateUpdate } from "../workspace/workspaceService.js";

export interface ActivityLogItem {
  id: string;
  timestamp: Date;
  fileName: string;
  folder: string;
  action: "detected" | "renamed" | "ignored" | "undone";
  details: string;
}

export let activityLogList: ActivityLogItem[] = [];

export function clearOldHistory() {
  if (!appSettings.autoClearHistory) return;
  
  let limitMs = 0;
  if (appSettings.historyRetention === "1day") limitMs = 24 * 60 * 60 * 1000;
  else if (appSettings.historyRetention === "7days") limitMs = 7 * 24 * 60 * 60 * 1000;
  else if (appSettings.historyRetention === "30days") limitMs = 30 * 24 * 60 * 60 * 1000;
  else return; // keep forever
  
  const cutoff = Date.now() - limitMs;
  
  const initialActivityCount = activityLogList.length;
  activityLogList = activityLogList.filter(log => new Date(log.timestamp).getTime() > cutoff);
  
  const initialWorkflowCount = workflowActivity.length;
  let workflowActivityFiltered = workflowActivity.filter(act => 
    act.status === "pending" || new Date(act.timestamp).getTime() > cutoff
  );
  
  // Update the array reference in organizerService
  if (workflowActivity.length !== workflowActivityFiltered.length) {
    workflowActivity.length = 0;
    workflowActivity.push(...workflowActivityFiltered);
    saveWorkflowActivity();
  }
  
  if (activityLogList.length !== initialActivityCount || workflowActivity.length !== initialWorkflowCount) {
    broadcastStateUpdate();
    debugLog(`Auto-cleared old history logs. Cutoff: ${new Date(cutoff).toISOString()}. Removed ${initialActivityCount - activityLogList.length} activity logs and ${initialWorkflowCount - workflowActivity.length} workflow activities.`);
  }
}

export function clearActivityLog() {
  activityLogList.length = 0;
}
