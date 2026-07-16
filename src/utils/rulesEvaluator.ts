/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { RenameRule } from "../types";

/**
 * Evaluates a RenameRule against a file name and folder path.
 * Returns the match status and the computed suggested filename.
 */
export function evaluateRenameRule(
  fileName: string,
  folder: string,
  rule: RenameRule,
  size?: string
): { match: boolean; output: string } {
  // Simple Rule Mode check
  if (rule.isSimpleRule && rule.simpleFields) {
    const fields = rule.simpleFields;

    // 1. FROM (Source Folder)
    if (fields.sourceFolder && fields.sourceFolder !== "All" && fields.sourceFolder !== "All Folders") {
      const normFileFolder = folder.replace(/\\/g, "/").replace(/\/+$/, "").toLowerCase().trim();
      const normRuleFolder = fields.sourceFolder.replace(/\\/g, "/").replace(/\/+$/, "").toLowerCase().trim();
      if (normFileFolder !== normRuleFolder) {
        return { match: false, output: fileName };
      }
    }

    const extIdx = fileName.lastIndexOf(".");
    const base = extIdx !== -1 ? fileName.substring(0, extIdx) : fileName;
    const ext = extIdx !== -1 ? fileName.substring(extIdx) : "";
    const cleanExt = ext.replace(/^\./, "").toLowerCase();

    // 2. WHEN conditions
    // Check File Type
    if (fields.fileType && fields.fileType !== "All Files") {
      let isOfType = false;
      const type = fields.fileType;
      if (type === "Images") {
        isOfType = ["png", "jpg", "jpeg", "webp", "gif", "heic", "tiff", "svg"].includes(cleanExt);
      } else if (type === "Videos") {
        isOfType = ["mp4", "mkv", "mov", "avi", "wmv", "flv", "webm"].includes(cleanExt);
      } else if (type === "Documents") {
        isOfType = ["pdf", "docx", "doc", "xlsx", "xls", "pptx", "ppt", "txt", "csv", "md"].includes(cleanExt);
      } else if (type === "Design Files") {
        isOfType = ["psd", "ai", "fig", "sketch", "xd", "indd"].includes(cleanExt);
      } else if (type === "Archives") {
        isOfType = ["zip", "rar", "7z", "tar", "gz", "bz2"].includes(cleanExt);
      } else if (type === "Audio Files") {
        isOfType = ["mp3", "wav", "flac", "aac", "ogg", "m4a"].includes(cleanExt);
      }
      if (!isOfType) {
        return { match: false, output: fileName };
      }
    }

    // Check File Name Contains
    if (fields.nameContains) {
      if (!fileName.toLowerCase().includes(fields.nameContains.toLowerCase())) {
        return { match: false, output: fileName };
      }
    }

    // Check File Extension
    if (fields.extension) {
      const matchExt = fields.extension.replace(/^\./, "").toLowerCase();
      if (cleanExt !== matchExt) {
        return { match: false, output: fileName };
      }
    }

    // Check Screenshot Toggle
    if (fields.isScreenshot) {
      const lowerName = fileName.toLowerCase();
      if (!lowerName.includes("screenshot") && !lowerName.includes("screen shot") && !lowerName.includes("screen_shot")) {
        return { match: false, output: fileName };
      }
    }

    // Check Downloaded File Toggle
    if (fields.isDownloaded) {
      const lowerFolder = folder.toLowerCase();
      if (!lowerFolder.includes("downloads") && !lowerFolder.includes("/downloads")) {
        return { match: false, output: fileName };
      }
    }

    // Check Large File Toggle
    if (fields.isLarge) {
      if (size) {
        const lowerSize = size.toLowerCase();
        let isLarge = false;
        if (lowerSize.includes("gb")) {
          isLarge = true;
        } else if (lowerSize.includes("mb")) {
          const num = parseFloat(lowerSize);
          isLarge = !isNaN(num) && num >= 10;
        }
        if (!isLarge) {
          return { match: false, output: fileName };
        }
      } else {
        return { match: false, output: fileName };
      }
    }

    // Check Duplicate File Toggle
    if (fields.isDuplicate) {
      const lowerName = base.toLowerCase();
      const duplicatePattern = /(copy|duplicate| \(\d+\)|-\d+)$/;
      if (!duplicatePattern.test(lowerName) && !lowerName.includes("copy") && !lowerName.includes("duplicate")) {
        return { match: false, output: fileName };
      }
    }

    // Process output name pattern
    const d = new Date();
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    const dateStr = `${yyyy}${mm}${dd}`;

    let output = fileName;
    if (rule.replacePattern) {
      output = rule.replacePattern
        .replace(/\{date\}/g, dateStr)
        .replace(/\{name\}/g, base)
        .replace(/\$1/g, ext.replace(/^\./, ""));
    }

    return { match: true, output };
  }

  // Folder matching logic for Advanced/Fallback Rules:
  // If targetFolder is set and is not "All" or "All Folders"
  if (rule.targetFolder && rule.targetFolder !== "All" && rule.targetFolder !== "All Folders") {
    const normFileFolder = folder.replace(/\\/g, "/").replace(/\/+$/, "").toLowerCase().trim();
    const normRuleFolder = rule.targetFolder.replace(/\\/g, "/").replace(/\/+$/, "").toLowerCase().trim();
    if (normFileFolder !== normRuleFolder) {
      return { match: false, output: fileName };
    }
  }

  const extIdx = fileName.lastIndexOf(".");
  const base = extIdx !== -1 ? fileName.substring(0, extIdx) : fileName;
  const ext = extIdx !== -1 ? fileName.substring(extIdx) : "";
  const cleanExt = ext.replace(/^\./, "");

  const getReplacedOutput = (pattern: string) => {
    const d = new Date();
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    const dateStr = `${yyyy}${mm}${dd}`;

    return pattern
      .replace(/\{date\}/g, dateStr)
      .replace(/\{name\}/g, base)
      .replace(/\$1/g, cleanExt);
  };

  const isRegexPattern = (pat: string) => {
    try {
      new RegExp(pat);
      return /[\^$()[\]{}|]|\.\*|\\\w/.test(pat);
    } catch (e) {
      return false;
    }
  };

  const matchWildcard = (pat: string, str: string) => {
    if (isRegexPattern(pat)) {
      try {
        return new RegExp(pat, "i").test(str);
      } catch (e) {}
    }
    try {
      const escaped = pat.replace(/[-/\\^$+?.()|[\]{}]/g, (m) => {
        if (m === "*") return ".*";
        if (m === "?") return ".";
        return "\\" + m;
      });
      return new RegExp(`^${escaped}$`, "i").test(str);
    } catch (e) {
      return false;
    }
  };

  if (rule.matchType === "regex") {
    try {
      const reg = new RegExp(rule.matchPattern, "i");
      if (reg.test(fileName)) {
        return { match: true, output: getReplacedOutput(rule.replacePattern) };
      }
    } catch (e) {
      console.warn("Invalid regex pattern:", rule.matchPattern, e);
    }
  } else if (rule.matchType === "wildcard") {
    if (matchWildcard(rule.matchPattern, fileName)) {
      return { match: true, output: getReplacedOutput(rule.replacePattern) };
    }
  } else if (rule.matchType === "smart") {
    let isMatch = false;
    if (isRegexPattern(rule.matchPattern)) {
      try {
        isMatch = new RegExp(rule.matchPattern, "i").test(fileName);
      } catch (e) {}
    } else if (rule.matchPattern.includes("*")) {
      isMatch = matchWildcard(rule.matchPattern, fileName);
    } else {
      const lowerName = fileName.toLowerCase();
      const lowerPattern = rule.matchPattern.toLowerCase();
      const isImgCheck = lowerPattern.startsWith("img") && lowerName.startsWith("img");
      const containsCheck = lowerPattern ? lowerName.includes(lowerPattern) : false;
      isMatch = isImgCheck || containsCheck;
    }

    if (isMatch) {
      return { match: true, output: getReplacedOutput(rule.replacePattern) };
    }
  }

  return { match: false, output: fileName };
}
