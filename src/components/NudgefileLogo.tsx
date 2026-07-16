import React from "react";
import { useWorkspaceTheme } from "./WorkspaceContext";
import logoLight from "../assets/nudgefile-light.png";
import logoBlack from "../assets/nudgefile-black.png";

interface NudgefileLogoProps {
  className?: string;
  themeOverride?: "light" | "dark";
}

export function NudgefileIcon({ className = "h-6", themeOverride }: NudgefileLogoProps) {
  let isDarkMode = false;
  
  try {
    const themeContext = useWorkspaceTheme();
    isDarkMode = themeContext.isDarkMode;
  } catch (e) {
    // Fallback if rendered outside WorkspaceProvider (e.g. in some isolated view or test)
    isDarkMode = true;
  }

  // If themeOverride is specified, use that instead
  const darkActive = themeOverride ? themeOverride === "dark" : isDarkMode;

  // Light Mode uses nudgefile-light. Dark Mode uses nudgefile-black.
  const logoSrc = darkActive ? logoBlack : logoLight;

  return (
    <img 
      src={logoSrc} 
      alt="Nudgefile Logo" 
      className={className} 
      style={{ objectFit: "contain" }}
    />
  );
}
