import React, { useState, useEffect, useRef, useMemo } from "react";
import { useNavigate, useParams, useLocation } from "react-router-dom";
import {
  Search,
  Map,
  Network,
  Binary,
  IndianRupee,
  Radio,
  Activity,
  GitCompare,
  FileText,
  FolderKanban,
  Database,
  Settings,
  Sliders,
  PanelRight,
  Keyboard,
  History,
  Compass,
  Copy,
  Play,
  RefreshCw,
  X,
  CornerDownLeft,
  Sun,
  Moon,
} from "lucide-react";
import { useEditorStore } from "@/stores/editorStore";
import { useDesignStore } from "@/stores/designStore";
import { useActivityStore } from "@/stores/activityStore";
import { THEME_PALETTES, useThemeStore } from "@/stores/themeStore";
import { getApplicationContainer } from "@/application/container";
import { openOrCreateDemoProject } from "@/demo/demoProject";
import type { DesignId } from "@/contracts/primitives";

export interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenSettings?: () => void;
  onOpenShortcuts?: () => void;
  onOpenActivity?: () => void;
}

export interface CommandItem {
  id: string;
  kind: "navigation" | "action";
  category: "DESIGN" | "PLAN" | "ANALYSE" | "DELIVER" | "APPLICATION" | "VIEW" | "ACTION";
  label: string;
  description: string;
  icon: React.ElementType;
  shortcut?: string;
  disabled?: boolean;
  disabledReason?: string;
  action: () => void | Promise<void>;
}

export function CommandPalette({
  isOpen,
  onClose,
  onOpenSettings,
  onOpenShortcuts,
  onOpenActivity,
}: CommandPaletteProps) {
  const navigate = useNavigate();
  const { projectId, designId } = useParams<{ projectId: string; designId: string }>();
  const location = useLocation();

  const [query, setQuery] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const coverageOverlay = useEditorStore((s) => s.coverageOverlay);
  const setCoverageOverlay = useEditorStore((s) => s.setCoverageOverlay);
  const setGuidedDemoStep = useEditorStore((s) => s.setGuidedDemoStep);
  const aggregate = useDesignStore((s) => s.aggregate);
  const theme = useThemeStore((s) => s.theme);
  const toggleTheme = useThemeStore((s) => s.toggleTheme);

  const activeProjectId = projectId ?? aggregate?.project.id;
  const activeDesignId = (designId ?? aggregate?.design.id) as DesignId | undefined;
  const hasDesign = Boolean(activeProjectId && activeDesignId);
  const isOnMap = location.pathname.includes("/map");
  const hasBoundary = Boolean(aggregate?.region.boundary && aggregate.region.boundary.coordinates.length > 0);
  const hasAps = Object.values(aggregate?.devicesById ?? {}).some((d) => d.type === "accessPoint");

  // Reset search and focus input on open
  useEffect(() => {
    if (isOpen) {
      setQuery("");
      setSelectedIndex(0);
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [isOpen]);

  // Construct command list (always grounded in real implemented navigation and actions)
  const commands = useMemo<CommandItem[]>(() => {
    const noDesignReason = "Open a project design workspace first";

    const workspaceNav: CommandItem[] = [
      {
        id: "nav-map",
        kind: "navigation",
        category: "DESIGN",
        label: "Geographic Map Workspace",
        description: "Inspect boundary, place devices, connect links, and measure geometric distance",
        icon: Map,
        disabled: !hasDesign,
        disabledReason: noDesignReason,
        action: () => {
          if (!hasDesign) return;
          navigate(`/projects/${activeProjectId}/designs/${activeDesignId}/map`);
          onClose();
        },
      },
      {
        id: "nav-topology",
        kind: "navigation",
        category: "DESIGN",
        label: "Logical Topology Workspace",
        description: "Inspect node-link graph and highlight connections, sim paths, or failures",
        icon: Network,
        disabled: !hasDesign,
        disabledReason: noDesignReason,
        action: () => {
          if (!hasDesign) return;
          navigate(`/projects/${activeProjectId}/designs/${activeDesignId}/topology`);
          onClose();
        },
      },
      {
        id: "nav-addressing",
        kind: "navigation",
        category: "PLAN",
        label: "IPv4 Addressing & VLSM",
        description: "Configure parent CIDR, manage subnets, and allocate VLSM blocks",
        icon: Binary,
        disabled: !hasDesign,
        disabledReason: noDesignReason,
        action: () => {
          if (!hasDesign) return;
          navigate(`/projects/${activeProjectId}/designs/${activeDesignId}/addressing`);
          onClose();
        },
      },
      {
        id: "nav-cost",
        kind: "navigation",
        category: "PLAN",
        label: "Cost & TCO Estimation",
        description: "Review hardware CAPEX, annual OPEX, and TCO estimate",
        icon: IndianRupee,
        disabled: !hasDesign,
        disabledReason: noDesignReason,
        action: () => {
          if (!hasDesign) return;
          navigate(`/projects/${activeProjectId}/designs/${activeDesignId}/cost`);
          onClose();
        },
      },
      {
        id: "nav-coverage",
        kind: "navigation",
        category: "ANALYSE",
        label: "Wireless RF Coverage Mode",
        description: "Open coverage analysis dock and path-loss heatmap overlay on map",
        icon: Radio,
        disabled: !hasDesign,
        disabledReason: noDesignReason,
        action: () => {
          if (!hasDesign) return;
          setCoverageOverlay({ isDockOpen: true, visible: true });
          if (!isOnMap) {
            navigate(`/projects/${activeProjectId}/designs/${activeDesignId}/map`);
          }
          onClose();
        },
      },
      {
        id: "nav-simulation",
        kind: "navigation",
        category: "ANALYSE",
        label: "Network Simulation & Failures",
        description: "Evaluate Dijkstra SPF reachability, bottleneck throughput, latency, and failures",
        icon: Activity,
        disabled: !hasDesign,
        disabledReason: noDesignReason,
        action: () => {
          if (!hasDesign) return;
          navigate(`/projects/${activeProjectId}/designs/${activeDesignId}/simulation`);
          onClose();
        },
      },
      {
        id: "nav-compare",
        kind: "navigation",
        category: "DELIVER",
        label: "Design Comparison Matrix",
        description: "Compare structural differences and CAPEX, RF coverage, and simulation metrics",
        icon: GitCompare,
        disabled: !hasDesign,
        disabledReason: noDesignReason,
        action: () => {
          if (!hasDesign) return;
          navigate(`/projects/${activeProjectId}/compare?a=${activeDesignId}`);
          onClose();
        },
      },
      {
        id: "nav-report",
        kind: "navigation",
        category: "DELIVER",
        label: "Engineering Report & PDF",
        description: "Inspect 9-section report preview and export client-side A4 PDF",
        icon: FileText,
        disabled: !hasDesign,
        disabledReason: noDesignReason,
        action: () => {
          if (!hasDesign) return;
          navigate(`/projects/${activeProjectId}/designs/${activeDesignId}/report`);
          onClose();
        },
      },
    ];

    const appNav: CommandItem[] = [
      {
        id: "app-projects",
        kind: "navigation",
        category: "APPLICATION",
        label: "Projects Workspace",
        description: "Open projects dashboard, workspace overview, and project switcher",
        icon: FolderKanban,
        action: () => {
          navigate("/");
          onClose();
        },
      },
      {
        id: "app-catalog",
        kind: "navigation",
        category: "APPLICATION",
        label: "Device Catalog",
        description: "Inspect hardware specifications, port capacities, and unit prices",
        icon: Database,
        action: () => {
          navigate("/catalog");
          onClose();
        },
      },
      {
        id: "app-settings",
        kind: "navigation",
        category: "APPLICATION",
        label: "Workstation Settings & Diagnostics",
        description: "Inspect runtime storage, worker, PWA cache diagnostics, and About NetScape",
        icon: Settings,
        action: () => {
          navigate("/settings");
          onClose();
        },
      },
    ];

    const coverageDisabledReason = !hasDesign
      ? noDesignReason
      : !hasBoundary
      ? "Draw a planning boundary on Map first"
      : !hasAps
      ? "Place at least one Wi-Fi Access Point first"
      : undefined;

    const actions: CommandItem[] = [
      {
        id: "action-run-cost",
        kind: "action",
        category: "ACTION",
        label: "Recalculate Cost & TCO",
        description: "Run deterministic CAPEX, OPEX, and TCO calculation for active design",
        icon: RefreshCw,
        disabled: !hasDesign,
        disabledReason: noDesignReason,
        action: async () => {
          if (!activeDesignId) return;
          onClose();
          await getApplicationContainer().analysisCoordinator.run("cost", activeDesignId);
        },
      },
      {
        id: "action-run-coverage",
        kind: "action",
        category: "ACTION",
        label: "Run Wireless RF Coverage",
        description: "Compute path-loss heatmap in Web Worker and open Coverage inspector",
        icon: Radio,
        disabled: Boolean(coverageDisabledReason),
        disabledReason: coverageDisabledReason,
        action: async () => {
          if (!activeDesignId || !activeProjectId) return;
          setCoverageOverlay({ isDockOpen: true, visible: true });
          if (!isOnMap) {
            navigate(`/projects/${activeProjectId}/designs/${activeDesignId}/map`);
          }
          onClose();
          await getApplicationContainer().analysisCoordinator.run("coverage", activeDesignId);
        },
      },
      {
        id: "action-run-simulation",
        kind: "action",
        category: "ACTION",
        label: "Run Network Simulation",
        description: "Run SPF routing and failure-scenario simulation in Web Worker",
        icon: Play,
        disabled: !hasDesign,
        disabledReason: noDesignReason,
        action: async () => {
          if (!activeDesignId) return;
          onClose();
          await getApplicationContainer().analysisCoordinator.run("simulation", activeDesignId);
        },
      },
      {
        id: "action-duplicate-design",
        kind: "action",
        category: "ACTION",
        label: "Duplicate Active Design",
        description: "Clone active design into an alternative variation for comparison",
        icon: Copy,
        disabled: !hasDesign,
        disabledReason: noDesignReason,
        action: async () => {
          if (!activeDesignId || !activeProjectId) return;
          const container = getApplicationContainer();
          const newDesignId = await container.projectService.duplicateDesign(activeDesignId);
          useActivityStore.getState().recordEvent({
            category: "design",
            title: "Duplicated design variation",
            detail: `Created new design variation from ${aggregate?.design.name ?? activeDesignId}`,
          });
          onClose();
          navigate(`/projects/${activeProjectId}/designs/${newDesignId}/map`);
        },
      },
      {
        id: "action-guided-demo",
        kind: "action",
        category: "ACTION",
        label: "Start Guided Demo Walkthrough",
        description: "Open isolated DEMO Campus project and walk through planning, analysis, and PDF steps",
        icon: Compass,
        action: async () => {
          const container = getApplicationContainer();
          const demo = await openOrCreateDemoProject(container.projectService, container.repos);
          useActivityStore.getState().recordEvent({
            category: "project",
            title: demo.reusedExisting ? "Resumed isolated DEMO project" : "Created isolated DEMO project",
            detail: "DEMO: Engineering Campus Workstation (user projects unchanged)",
          });
          setGuidedDemoStep(0);
          onClose();
          navigate(`/projects/${demo.projectId}/designs/${demo.baselineDesignId}/map`);
        },
      },
      {
        id: "action-toggle-theme",
        kind: "action",
        category: "VIEW",
        label:
          theme === "mint-light"
            ? "Switch Theme to Carbon & Electric Violet (Dark)"
            : "Switch Theme to Soft Mint & Pine Green (Light)",
        description: `Current theme: ${THEME_PALETTES[theme].label}`,
        icon: theme === "mint-light" ? Moon : Sun,
        action: () => {
          toggleTheme();
          onClose();
        },
      },
      {
        id: "action-activity",
        kind: "action",
        category: "VIEW",
        label: "Open Engineering Activity Centre",
        description: "Inspect saved IndexedDB timestamps and verified current-session actions",
        icon: History,
        disabled: !onOpenActivity,
        disabledReason: "Activity modal handler unavailable",
        action: () => {
          onClose();
          onOpenActivity?.();
        },
      },
      {
        id: "action-shortcuts",
        kind: "action",
        category: "VIEW",
        label: "Show Keyboard Shortcuts",
        description: "View safe keyboard shortcuts for palette, drawing, and navigation",
        icon: Keyboard,
        shortcut: "?",
        disabled: !onOpenShortcuts,
        disabledReason: "Shortcuts modal handler unavailable",
        action: () => {
          onClose();
          onOpenShortcuts?.();
        },
      },
      {
        id: "action-settings",
        kind: "action",
        category: "VIEW",
        label: "Project Engineering Settings",
        description: "Configure TCO horizon, tariffs, frequency, propagation exponent, and simulation MTU",
        icon: Sliders,
        disabled: !hasDesign || !onOpenSettings,
        disabledReason: noDesignReason,
        action: () => {
          if (!hasDesign || !onOpenSettings) return;
          onClose();
          onOpenSettings();
        },
      },
      {
        id: "action-toggle-inspector",
        kind: "action",
        category: "VIEW",
        label: "Toggle Coverage Inspector Panel",
        description: "Show or hide the right-side coverage overlay panel inside Map Workspace",
        icon: PanelRight,
        disabled: !hasDesign || !isOnMap,
        disabledReason: !hasDesign ? noDesignReason : "Available inside Map Workspace",
        action: () => {
          if (!hasDesign || !isOnMap) return;
          setCoverageOverlay({ isDockOpen: !coverageOverlay.isDockOpen });
          onClose();
        },
      },
    ];

    return [...actions, ...workspaceNav, ...appNav];
  }, [
    hasDesign,
    activeProjectId,
    activeDesignId,
    isOnMap,
    hasBoundary,
    hasAps,
    navigate,
    onClose,
    onOpenSettings,
    onOpenShortcuts,
    onOpenActivity,
    coverageOverlay.isDockOpen,
    setCoverageOverlay,
    setGuidedDemoStep,
    aggregate?.design.name,
    theme,
    toggleTheme,
  ]);

  // Filter commands
  const filteredCommands = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return commands;
    return commands.filter(
      (c) =>
        c.label.toLowerCase().includes(q) ||
        c.description.toLowerCase().includes(q) ||
        c.category.toLowerCase().includes(q) ||
        c.kind.toLowerCase().includes(q)
    );
  }, [commands, query]);

  // Handle keyboard navigation inside palette
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (filteredCommands.length > 0) {
        setSelectedIndex((prev) => (prev + 1) % filteredCommands.length);
      }
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (filteredCommands.length > 0) {
        setSelectedIndex((prev) => (prev <= 0 ? filteredCommands.length - 1 : prev - 1));
      }
    } else if (e.key === "Enter") {
      e.preventDefault();
      const item = filteredCommands[selectedIndex];
      if (item && !item.disabled) {
        void item.action();
      }
    } else if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      onClose();
    }
  };

  useEffect(() => {
    if (selectedIndex >= filteredCommands.length) {
      setSelectedIndex(Math.max(0, filteredCommands.length - 1));
    }
  }, [filteredCommands.length, selectedIndex]);

  useEffect(() => {
    if (!listRef.current) return;
    const activeEl = listRef.current.children[selectedIndex] as HTMLElement | undefined;
    if (activeEl && typeof activeEl.scrollIntoView === "function") {
      activeEl.scrollIntoView({ block: "nearest" });
    }
  }, [selectedIndex]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[9995] flex items-start justify-center pt-16 sm:pt-24 px-4 bg-black/70 backdrop-blur-sm animate-in fade-in duration-100"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Command Palette"
    >
      <div
        className="w-full max-w-xl rounded-xl border border-border-strong bg-surface-raised shadow-2xl flex flex-col overflow-hidden text-xs text-text-primary border-t-violet/40"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
      >
        {/* Search Input Bar */}
        <div className="flex items-center px-4 py-3 border-b border-border-subtle gap-2.5 bg-surface-panel">
          <Search className="w-4 h-4 text-violet shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIndex(0);
            }}
            placeholder="Search navigation or actions (e.g., Simulation, Demo, Activity)..."
            aria-label="Search commands"
            className="flex-1 bg-transparent text-text-primary text-xs placeholder:text-text-muted focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="Clear search"
              className="p-1 rounded text-text-muted hover:text-text-primary"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
          <kbd className="hidden sm:inline-block px-1.5 py-0.2 rounded border border-border-strong bg-surface-elevated text-[10px] font-mono text-text-muted">
            ESC
          </kbd>
        </div>

        {/* Results List */}
        <div
          ref={listRef}
          role="listbox"
          aria-label="Command Results"
          className="max-h-80 overflow-y-auto p-2 space-y-1 divide-y divide-border-subtle/40"
        >
          {filteredCommands.length === 0 ? (
            <div className="py-8 text-center text-text-muted">
              <p className="font-medium text-text-secondary">No commands matching &ldquo;{query}&rdquo;</p>
              <p className="text-[11px] mt-1 text-text-disabled">
                Try &ldquo;Map&rdquo;, &ldquo;Cost&rdquo;, &ldquo;Demo&rdquo;, &ldquo;Activity&rdquo;, or &ldquo;Shortcuts&rdquo;.
              </p>
            </div>
          ) : (
            filteredCommands.map((cmd, idx) => {
              const isSelected = idx === selectedIndex;
              const Icon = cmd.icon;

              return (
                <button
                  key={cmd.id}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  aria-disabled={Boolean(cmd.disabled)}
                  disabled={Boolean(cmd.disabled)}
                  onClick={() => {
                    if (!cmd.disabled) void cmd.action();
                  }}
                  onMouseEnter={() => setSelectedIndex(idx)}
                  className={`w-full text-left px-3 py-2 rounded-lg flex items-center justify-between gap-3 transition-colors ${
                    cmd.disabled
                      ? "opacity-55 cursor-not-allowed text-text-muted border border-transparent"
                      : isSelected
                      ? "bg-violet/15 text-text-primary border border-violet/30"
                      : "text-text-secondary hover:bg-surface-elevated hover:text-text-primary border border-transparent"
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`p-1.5 rounded border shrink-0 ${
                        cmd.disabled
                          ? "bg-surface-panel border-border-subtle text-text-disabled"
                          : isSelected
                          ? "bg-violet/20 border-violet/40 text-violet"
                          : "bg-surface-elevated border-border-subtle text-text-muted"
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="font-semibold text-xs text-text-primary truncate flex items-center gap-1.5">
                        <span className="truncate">{cmd.label}</span>
                        <span
                          className={`text-[9px] uppercase px-1.5 py-0.2 rounded font-mono tracking-wider shrink-0 border ${
                            cmd.kind === "action"
                              ? "bg-violet/10 border-violet/30 text-violet"
                              : "bg-surface-canvas border-border-subtle text-text-muted"
                          }`}
                        >
                          {cmd.kind === "action" ? "Action" : "Navigate"}
                        </span>
                        <span className="text-[9px] uppercase px-1.5 py-0.2 rounded bg-surface-canvas border border-border-subtle text-text-muted font-mono tracking-wider shrink-0">
                          {cmd.category}
                        </span>
                      </div>
                      <p className="text-[11px] text-text-muted truncate mt-0.5">
                        {cmd.disabled && cmd.disabledReason
                          ? `Unavailable: ${cmd.disabledReason}`
                          : cmd.description}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {cmd.shortcut && (
                      <kbd className="px-1.5 py-0.5 rounded border border-border-strong bg-surface-panel font-mono text-[10px] text-text-secondary">
                        {cmd.shortcut}
                      </kbd>
                    )}
                    {isSelected && !cmd.disabled && (
                      <CornerDownLeft className="w-3.5 h-3.5 text-violet" />
                    )}
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Palette Footer */}
        <div className="px-4 py-2 border-t border-border-subtle bg-surface-panel/60 flex items-center justify-between text-[11px] text-text-muted">
          <div className="flex items-center gap-3">
            <span>
              <kbd className="font-mono text-text-primary">↑↓</kbd> navigate
            </span>
            <span>
              <kbd className="font-mono text-text-primary">↵</kbd> run
            </span>
            <span>
              <kbd className="font-mono text-text-primary">esc</kbd> close
            </span>
          </div>
          <span className="font-mono text-text-disabled">NetScape Workbench</span>
        </div>
      </div>
    </div>
  );
}
