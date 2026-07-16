import path from "path";
import { createRequire } from "module";

declare const require: any;

const requireFn = typeof require !== "undefined"
  ? require
  : createRequire(typeof __filename !== "undefined" ? __filename : process.cwd());

export let userDataPath = process.cwd();

try {
  const electron = requireFn("electron");
  if (electron && electron.app) {
    userDataPath = electron.app.getPath("userData");
  }
} catch (e) {
  // Fallback to process.cwd() outside Electron environment
}

export function resolveDatabasePath(filename: string): string {
  return path.join(userDataPath, filename);
}
