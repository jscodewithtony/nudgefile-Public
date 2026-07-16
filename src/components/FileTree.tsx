import React, { useState } from "react";
import { useWorkspace, useWorkspaceFiles } from "./WorkspaceContext";
import { 
  Folder, 
  LayoutGrid, 
  List, 
  CheckCircle2
} from "lucide-react";
import { SimulationFile } from "../types";
import { getFileIconConfig } from "../utils/fileIcons";

const FileCard = React.memo(({ 
  file, 
  isSelected, 
  onClick 
}: { 
  file: SimulationFile; 
  isSelected: boolean; 
  onClick: () => void; 
}) => {
  const { apiToken } = useWorkspace();
  const [isInViewport, setIsInViewport] = React.useState(false);
  const containerRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsInViewport(true);
          observer.disconnect();
        }
      },
      {
        rootMargin: "200px", // Load image when card is within 200px of the viewport
      }
    );

    if (containerRef.current) {
      observer.observe(containerRef.current);
    }

    return () => {
      observer.disconnect();
    };
  }, []);

  const name = file.currentName || file.originalName;
  const ext = name.split(".").pop()?.toLowerCase() || "";
  const isImg = ["png", "jpg", "jpeg", "gif", "svg", "webp"].includes(ext);
  const iconConfig = getFileIconConfig(name);

  return (
    <div
      ref={containerRef}
      onClick={onClick}
      className={`group rounded-xl overflow-hidden bg-surface-container border transition-all duration-200 cursor-pointer select-none flex flex-col h-32 ${
        isSelected 
          ? "ring-2 ring-primary border-transparent shadow-md shadow-primary/10" 
          : "border-outline-variant/15 hover:border-outline/40 hover:bg-surface-container-high"
      }`}
    >
      {/* Visual box */}
      <div className="h-22 bg-surface-container-lowest flex items-center justify-center overflow-hidden border-b border-outline-variant/10 relative">
        {isInViewport ? (
          isImg ? (
            <>
              <img 
                src={`/api/files/preview?id=${file.id}&token=${apiToken}`} 
                alt={name}
                loading="lazy"
                decoding="async"
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                onError={(e) => {
                  (e.target as HTMLImageElement).style.display = "none";
                  const placeholder = (e.target as HTMLImageElement).nextSibling as HTMLElement;
                  if (placeholder) placeholder.style.display = "flex";
                }}
              />
              <div style={{ display: "none" }} className={`w-full h-full flex-col items-center justify-center ${iconConfig.bgClass}`}>
                <span className={`w-7 h-7 ${iconConfig.colorClass}`}>
                  {iconConfig.icon}
                </span>
              </div>
            </>
          ) : (
            <div className={`w-full h-full flex items-center justify-center ${iconConfig.bgClass}`}>
              <span className={`w-7 h-7 ${iconConfig.colorClass}`}>
                {iconConfig.icon}
              </span>
            </div>
          )
        ) : (
          <div className="w-full h-full bg-surface-container-low/40 animate-pulse flex items-center justify-center">
            <span className={`w-7 h-7 opacity-20 ${iconConfig.colorClass}`}>
              {iconConfig.icon}
            </span>
          </div>
        )}
      </div>

      {/* Meta/Text info */}
      <div className="p-1.5 text-center min-w-0 flex-1 flex flex-col justify-center">
        <div className="font-mono text-[10px] font-semibold text-on-surface truncate break-all group-hover:text-primary transition-colors" title={name}>
          {name}
        </div>
      </div>
    </div>
  );
}, (prevProps, nextProps) => {
  return prevProps.isSelected === nextProps.isSelected && 
         prevProps.file.id === nextProps.file.id &&
         prevProps.file.currentName === nextProps.file.currentName &&
         prevProps.file.status === nextProps.file.status;
});

const FileRow = React.memo(({
  file,
  isSelected,
  onClick,
  getFolderBaseName
}: {
  file: SimulationFile;
  isSelected: boolean;
  onClick: () => void;
  getFolderBaseName: (path: string) => string;
}) => {
  const name = file.currentName || file.originalName;
  const iconConfig = getFileIconConfig(name);

  return (
    <button
      onClick={onClick}
      className={`w-full flex items-center justify-between py-2 px-3 rounded-lg text-left text-xs font-mono transition-all border border-transparent cursor-pointer ${
        isSelected
          ? "bg-primary/10 text-primary border-primary/20 font-semibold"
          : "hover:bg-surface-container/50 text-on-surface-variant bg-surface-container-low"
      }`}
    >
      <div className="flex items-center gap-2.5 min-w-0">
        <span className={`w-4 h-4 flex-shrink-0 ${iconConfig.colorClass}`}>
          {iconConfig.icon}
        </span>
        <span className="truncate text-on-surface" title={name}>{name}</span>
        <span className="text-[10px] text-on-surface-variant/40 truncate max-w-[150px]">
          in {getFolderBaseName(file.folder)}
        </span>
      </div>
      <div className="flex items-center gap-3 flex-shrink-0 ml-2">
        <span className="text-[10px] text-on-surface-variant/55">{file.size}</span>
        {file.status === "renamed" && (
          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-500 text-[9px] font-semibold border border-emerald-500/20">
            <CheckCircle2 className="w-2.5 h-2.5" />
            Renamed
          </span>
        )}
      </div>
    </button>
  );
}, (prevProps, nextProps) => {
  return prevProps.isSelected === nextProps.isSelected && 
         prevProps.file.id === nextProps.file.id &&
         prevProps.file.currentName === nextProps.file.currentName &&
         prevProps.file.status === nextProps.file.status;
});

export default function FileTree() {
  const { folders } = useWorkspace();
  const { files, selectedFileId, setSelectedFileId } = useWorkspaceFiles();
  
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [selectedFolderId, setSelectedFolderId] = useState<string>("all");

  const startTimeRef = React.useRef(0);
  startTimeRef.current = performance.now();

  React.useEffect(() => {
    const duration = performance.now() - startTimeRef.current;
    console.log(`[FileTree] Component rendered in ${duration.toFixed(2)}ms for ${files.length} workspace files.`);
  });

  const getFolderBaseName = (fullPath: string) => {
    const parts = fullPath.split(/[\\/]/).filter(Boolean);
    if (parts.length === 0) return fullPath;
    const last = parts[parts.length - 1];
    if (last.endsWith(":")) return last;
    return last;
  };

  // Filter files by selected monitored folder
  const activeMonitoredFolder = folders.find(f => f.id === selectedFolderId);
  
  const filteredFiles = files.filter(file => {
    if (selectedFolderId === "all") return true;
    if (!activeMonitoredFolder) return true;
    
    const normFileFolder = file.folder.replace(/\\/g, "/").toLowerCase();
    const normFolderPath = activeMonitoredFolder.path.replace(/\\/g, "/").toLowerCase();
    return normFileFolder.startsWith(normFolderPath) || normFolderPath.startsWith(normFileFolder);
  });

  // Virtualization state and hooks
  const scrollContainerRef = React.useRef<HTMLDivElement>(null);
  const [scrollTop, setScrollTop] = useState(0);
  const [cols, setCols] = useState(5);

  // Resize listener to track columns for grid virtualization
  React.useEffect(() => {
    const handleResize = () => {
      const w = window.innerWidth;
      if (w >= 1280) setCols(6);
      else if (w >= 1024) setCols(5);
      else if (w >= 768) setCols(5);
      else if (w >= 640) setCols(4);
      else setCols(3);
    };
    handleResize();
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  // Reset scroll when folder changes
  React.useEffect(() => {
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTop = 0;
      setScrollTop(0);
    }
  }, [selectedFolderId]);

  const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
    setScrollTop(e.currentTarget.scrollTop);
  };

  // Calculate grid virtualization variables
  const gridRowHeight = 140; // Card height (128px) + gap (12px)
  const gridTotalRows = Math.ceil(filteredFiles.length / cols);
  const gridStartRow = Math.max(0, Math.floor(scrollTop / gridRowHeight) - 2);
  const gridEndRow = Math.min(gridTotalRows, Math.ceil((scrollTop + 460) / gridRowHeight) + 2);
  const visibleGridFiles = filteredFiles.slice(gridStartRow * cols, gridEndRow * cols);
  const gridPaddingTop = gridStartRow * gridRowHeight;
  const gridPaddingBottom = (gridTotalRows - gridEndRow) * gridRowHeight;

  // Calculate list virtualization variables
  const listRowHeight = 38; // Row height (34px) + gap (4px)
  const listStartIndex = Math.max(0, Math.floor(scrollTop / listRowHeight) - 5);
  const listEndIndex = Math.min(filteredFiles.length, Math.ceil((scrollTop + 460) / listRowHeight) + 5);
  const visibleListFiles = filteredFiles.slice(listStartIndex, listEndIndex);
  const listPaddingTop = listStartIndex * listRowHeight;
  const listPaddingBottom = (filteredFiles.length - listEndIndex) * listRowHeight;

  return (
    <div className="space-y-6">
      
      {/* Header with Title and Control Toggles */}
      <div className="flex items-center justify-between border-b border-outline-variant/10 pb-4">
        <div>
          <h3 className="font-display font-semibold text-lg text-on-surface">Workspace Directory Structure</h3>
          <p className="text-[11px] text-on-surface-variant/50 font-mono mt-0.5">
            Flat, simplified browsing of registered sandbox workspaces.
          </p>
        </div>
        
        <div className="flex items-center gap-3">
          {/* Grid/List View Toggles */}
          <div className="flex bg-surface-container rounded-lg p-1 border border-outline-variant/15">
            <button
              onClick={() => setViewMode("grid")}
              className={`p-1.5 rounded-md cursor-pointer transition-all duration-150 ${
                viewMode === "grid" 
                  ? "bg-surface-container-highest text-primary shadow-sm" 
                  : "text-on-surface-variant/60 hover:text-on-surface"
              }`}
              title="Grid View"
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
            <button
              onClick={() => setViewMode("list")}
              className={`p-1.5 rounded-md cursor-pointer transition-all duration-150 ${
                viewMode === "list" 
                  ? "bg-surface-container-highest text-primary shadow-sm" 
                  : "text-on-surface-variant/60 hover:text-on-surface"
              }`}
              title="List View"
            >
              <List className="w-4 h-4" />
            </button>
          </div>
 
          {/* Indexed Counter */}
          <span className="text-[11px] font-mono bg-surface-container px-3 py-1.5 rounded-lg text-on-surface-variant/80 border border-outline-variant/15 font-semibold">
            {filteredFiles.length} indexed files
          </span>
        </div>
      </div>

      {/* Monitored Folders Row */}
      <div className="space-y-2">
        <span className="text-[10px] font-mono font-bold text-on-surface-variant/60 uppercase tracking-wider block">
          Select Monitored Workspace
        </span>
        <div className="flex items-center gap-3 overflow-x-auto pb-2 custom-scrollbar">
          
          {/* All workspaces tab */}
          <div
            onClick={() => setSelectedFolderId("all")}
            className={`flex flex-col items-center justify-center p-3 rounded-xl border transition-all duration-200 cursor-pointer select-none min-w-[76px] h-[76px] ${
              selectedFolderId === "all"
                ? "border-primary bg-primary/5 ring-1 ring-primary shadow-sm"
                : "border-outline-variant/10 bg-surface-container-low hover:bg-surface-container hover:border-outline-variant/20"
            }`}
          >
            <Folder className={`w-7 h-7 stroke-[1.5] ${selectedFolderId === "all" ? "text-primary" : "text-on-surface-variant/50"}`} />
            <span className="text-[10px] font-mono font-semibold mt-1 text-on-surface">All</span>
          </div>

          {/* Individual workspaces */}
          {folders.filter(f => f.isActive).map(folder => {
            const isSelected = selectedFolderId === folder.id;
            const folderName = getFolderBaseName(folder.path);
            return (
              <div
                key={folder.id}
                onClick={() => setSelectedFolderId(folder.id)}
                className={`flex flex-col items-center justify-center p-3 rounded-xl border transition-all duration-200 cursor-pointer select-none min-w-[76px] max-w-[120px] h-[76px] ${
                  isSelected
                    ? "border-primary bg-primary/5 ring-1 ring-primary shadow-sm"
                    : "border-outline-variant/10 bg-surface-container-low hover:bg-surface-container hover:border-outline-variant/20"
                }`}
                title={folder.path}
              >
                <Folder className={`w-7 h-7 stroke-[1.5] ${isSelected ? "text-primary" : "text-[#aed18a] dark:text-primary/70"}`} />
                <span className="text-[10px] font-mono font-semibold mt-1 text-on-surface truncate w-full text-center">
                  {folderName}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Files Display Browser Area */}
      <div 
        ref={scrollContainerRef}
        onScroll={handleScroll}
        className="p-1 max-h-[460px] overflow-y-auto custom-scrollbar"
      >
        {filteredFiles.length > 0 ? (
          viewMode === "grid" ? (
            /* Grid View */
            <div style={{ paddingTop: `${gridPaddingTop}px`, paddingBottom: `${gridPaddingBottom}px` }}>
              <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-5 xl:grid-cols-6 gap-3">
                {visibleGridFiles.map(file => (
                  <FileCard
                    key={file.id}
                    file={file}
                    isSelected={selectedFileId === file.id}
                    onClick={() => setSelectedFileId(file.id)}
                  />
                ))}
              </div>
            </div>
          ) : (
            /* List View */
            <div className="space-y-1.5" style={{ paddingTop: `${listPaddingTop}px`, paddingBottom: `${listPaddingBottom}px` }}>
              {visibleListFiles.map(file => (
                <FileRow
                  key={file.id}
                  file={file}
                  isSelected={selectedFileId === file.id}
                  onClick={() => setSelectedFileId(file.id)}
                  getFolderBaseName={getFolderBaseName}
                />
              ))}
            </div>
          )
        ) : (
          <div className="text-center py-12 text-xs text-on-surface-variant/50 font-mono bg-surface-container-low/40 rounded-xl border border-dashed border-outline-variant/20">
            No active files found in the selected folder workspace scope.
          </div>
        )}
      </div>

    </div>
  );
}

