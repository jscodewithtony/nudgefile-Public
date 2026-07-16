import React from "react";
import { 
  Image as ImageIcon, 
  Video as VideoIcon, 
  FileText as DocIcon, 
  Palette as DesignIcon, 
  FolderArchive as ArchiveIcon, 
  Music as AudioIcon, 
  File as UnknownIcon 
} from "lucide-react";

export interface FileIconConfig {
  icon: React.ReactNode;
  colorClass: string;
  accentColor: string; // Tailwind style border/bg border container
  bgClass: string;
  type: string;
}

export function getFileIconConfig(name: string): FileIconConfig {
  const ext = name.split(".").pop()?.toLowerCase() || "";
  
  // Images (soft green / lime accent)
  if (["png", "jpg", "jpeg", "webp", "svg", "gif", "heic"].includes(ext)) {
    return {
      icon: <ImageIcon className="w-inherit h-inherit" />,
      colorClass: "text-emerald-500 dark:text-emerald-400",
      accentColor: "border-emerald-500/20 bg-emerald-500/5 shadow-emerald-500/5",
      bgClass: "bg-emerald-500/10",
      type: "image"
    };
  }
  
  // Videos (purple accents)
  if (["mp4", "mov", "avi", "mkv"].includes(ext)) {
    return {
      icon: <VideoIcon className="w-inherit h-inherit" />,
      colorClass: "text-purple-500 dark:text-purple-400",
      accentColor: "border-purple-500/20 bg-purple-500/5 shadow-purple-500/5",
      bgClass: "bg-purple-500/10",
      type: "video"
    };
  }
  
  // Documents (blue accents)
  if (["pdf", "docx", "txt", "md"].includes(ext)) {
    return {
      icon: <DocIcon className="w-inherit h-inherit" />,
      colorClass: "text-blue-500 dark:text-blue-400",
      accentColor: "border-blue-500/20 bg-blue-500/5 shadow-blue-500/5",
      bgClass: "bg-blue-500/10",
      type: "document"
    };
  }
  
  // Design Files (orange/pink creative accents)
  if (["fig", "psd", "ai", "xd", "sketch"].includes(ext)) {
    return {
      icon: <DesignIcon className="w-inherit h-inherit" />,
      colorClass: "text-orange-500 dark:text-orange-400",
      accentColor: "border-orange-500/20 bg-orange-500/5 shadow-orange-500/5",
      bgClass: "bg-orange-500/10",
      type: "design"
    };
  }
  
  // Archives (yellow accents)
  if (["zip", "rar", "7z", "tar", "gz"].includes(ext)) {
    return {
      icon: <ArchiveIcon className="w-inherit h-inherit" />,
      colorClass: "text-amber-500 dark:text-amber-400",
      accentColor: "border-amber-500/20 bg-amber-500/5 shadow-amber-500/5",
      bgClass: "bg-amber-500/10",
      type: "archive"
    };
  }
  
  // Audio Files (teal accents)
  if (["mp3", "wav", "flac"].includes(ext)) {
    return {
      icon: <AudioIcon className="w-inherit h-inherit" />,
      colorClass: "text-teal-500 dark:text-teal-400",
      accentColor: "border-teal-500/20 bg-teal-500/5 shadow-teal-500/5",
      bgClass: "bg-teal-500/10",
      type: "audio"
    };
  }
  
  // Unknown / Other system files
  return {
    icon: <UnknownIcon className="w-inherit h-inherit" />,
    colorClass: "text-on-surface-variant/60",
    accentColor: "border-outline-variant/10 bg-surface-container/5 shadow-none",
    bgClass: "bg-surface-container",
    type: "unknown"
  };
}
