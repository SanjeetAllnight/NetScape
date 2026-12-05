import { useState, useEffect } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import { Network, Database, Settings, Wifi, WifiOff, Search, History, Keyboard } from "lucide-react";
import { NetScapeLogo } from "@/components/ui/NetScapeLogo";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { UpdatePrompt } from "@/features/shell/UpdatePrompt";
import { CommandPalette } from "@/features/shell/CommandPalette";
import { KeyboardShortcutsModal } from "@/features/shell/KeyboardShortcutsModal";
import { ActivityCentreModal } from "@/features/shell/ActivityCentreModal";
import { isEditableTarget } from "@/features/shell/shortcuts";
import { GuidedDemoTour } from "@/features/demo/GuidedDemoTour";
import { useActivityStore } from "@/stores/activityStore";

export function AppShell() {
  const location = useLocation();
  const isWorkspace =
    location.pathname.includes("/designs/") || location.pathname.includes("/compare");

  const [isOnline, setIsOnline] = useState(
    typeof navigator !== "undefined" ? navigator.onLine : true
  );
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);
  const [isShortcutsOpen, setIsShortcutsOpen] = useState(false);
  const [isActivityOpen, setIsActivityOpen] = useState(false);
  const sessionActivityCount = useActivityStore((s) => s.entries.length);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  // Global Ctrl/Cmd + K and ? shortcut listener (non-workspace routes; workspace routes handle in WorkbenchHeader)
  useEffect(() => {
    if (isWorkspace) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setIsCommandPaletteOpen((prev) => !prev);
      } else if (
        e.key === "?" &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey &&
        !isEditableTarget(e.target)
      ) {
        e.preventDefault();
        setIsShortcutsOpen((prev) => !prev);
      } else if (e.key === "Escape") {
        setIsCommandPaletteOpen(false);
        setIsShortcutsOpen(false);
        setIsActivityOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isWorkspace]);

  if (isWorkspace) {
    return (
      <div className="h-screen w-screen flex flex-col bg-surface-canvas text-text-primary overflow-hidden">
        <Outlet />
        <UpdatePrompt />
        <GuidedDemoTour />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-surface-canvas text-text-primary">
      {/* Top Header */}
      <header className="h-14 border-b border-border-subtle bg-surface-raised px-2.5 sm:px-4 flex items-center justify-between gap-2">
        <div className="flex items-center space-x-2 sm:space-x-3 min-w-0">
          <NetScapeLogo className="w-7 h-7 sm:w-8 sm:h-8 shrink-0" />
          <div className="flex items-baseline gap-2.5 min-w-0">
            <span className="font-semibold text-sm sm:text-base tracking-tight text-text-primary truncate">
              NetScape
            </span>
            <span className="text-xs text-text-muted hidden xl:inline whitespace-nowrap">
              Network Infrastructure Planning Workstation
            </span>
          </div>
        </div>

        <div className="flex items-center space-x-1 sm:space-x-2 shrink-0">
          {/* Quick command search trigger */}
          <button
            onClick={() => setIsCommandPaletteOpen(true)}
            className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-full bg-surface-panel hover:bg-surface-elevated border border-border-subtle text-text-muted hover:text-text-primary text-xs transition-colors whitespace-nowrap shrink-0"
            title="Open Command Palette (Ctrl+K)"
          >
            <Search className="w-3.5 h-3.5 text-violet shrink-0" />
            <span className="whitespace-nowrap">Search commands...</span>
            <kbd className="px-1.5 py-0.2 rounded border border-border-strong bg-surface-elevated text-[9px] font-mono text-text-muted whitespace-nowrap">
              Ctrl K
            </kbd>
          </button>

          {/* Engineering Activity Centre trigger */}
          <button
            type="button"
            onClick={() => setIsActivityOpen(true)}
            title="Engineering Activity Centre"
            aria-label="Open Engineering Activity Centre"
            className="relative p-1.5 rounded bg-surface-panel hover:bg-surface-elevated border border-border-subtle text-text-muted hover:text-text-primary transition-colors"
          >
            <History className="w-3.5 h-3.5" />
            {sessionActivityCount > 0 && (
              <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-violet" />
            )}
          </button>

          {/* Keyboard Shortcuts trigger */}
          <button
            type="button"
            onClick={() => setIsShortcutsOpen(true)}
            title="Keyboard Shortcuts (?)"
            aria-label="Open Keyboard Shortcuts"
            className="p-1.5 rounded bg-surface-panel hover:bg-surface-elevated border border-border-subtle text-text-muted hover:text-text-primary transition-colors"
          >
            <Keyboard className="w-3.5 h-3.5" />
          </button>

          {/* Theme Switcher */}
          <ThemeToggle compact />

          {/* Online / Offline status badge */}
          <div
            title={
              isOnline
                ? "Online — search & basemap tiles available"
                : "Offline — local edits and calculations remain fully available"
            }
            className={`flex items-center gap-1.5 px-1.5 sm:px-2.5 py-1 rounded border text-[11px] font-medium transition-colors ${
              isOnline
                ? "text-status-success border-status-success/30 bg-status-success/10"
                : "text-status-warning border-status-warning/30 bg-status-warning/10"
            }`}
          >
            {isOnline ? (
              <>
                <Wifi className="w-3 h-3 text-status-success" />
                <span className="hidden sm:inline">Online</span>
              </>
            ) : (
              <>
                <WifiOff className="w-3 h-3 text-status-warning" />
                <span className="hidden sm:inline">Offline — local mode</span>
                <span className="sm:hidden">Offline</span>
              </>
            )}
          </div>

          <nav className="flex items-center space-x-0.5 sm:space-x-1.5">
            <NavLink
              to="/"
              end
              title="Projects"
              aria-label="Projects"
              className={({ isActive }) =>
                `px-1.5 sm:px-2 md:px-3 py-1.5 text-xs font-medium rounded transition-colors flex items-center gap-1.5 ${
                  isActive
                    ? "bg-violet/15 text-violet border border-violet/30"
                    : "text-text-secondary hover:text-text-primary hover:bg-surface-panel"
                }`
              }
            >
              <Network className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden md:inline">Projects</span>
            </NavLink>
            <NavLink
              to="/catalog"
              title="Catalog"
              aria-label="Catalog"
              className={({ isActive }) =>
                `px-1.5 sm:px-2 md:px-3 py-1.5 text-xs font-medium rounded transition-colors flex items-center gap-1.5 ${
                  isActive
                    ? "bg-violet/15 text-violet border border-violet/30"
                    : "text-text-secondary hover:text-text-primary hover:bg-surface-panel"
                }`
              }
            >
              <Database className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden md:inline">Catalog</span>
            </NavLink>
            <NavLink
              to="/settings"
              title="Settings"
              aria-label="Settings"
              className={({ isActive }) =>
                `px-1.5 sm:px-2 md:px-3 py-1.5 text-xs font-medium rounded transition-colors flex items-center gap-1.5 ${
                  isActive
                    ? "bg-violet/15 text-violet border border-violet/30"
                    : "text-text-secondary hover:text-text-primary hover:bg-surface-panel"
                }`
              }
            >
              <Settings className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden md:inline">Settings</span>
            </NavLink>
          </nav>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col">
        <Outlet />
      </main>

      <UpdatePrompt />

      <CommandPalette
        isOpen={isCommandPaletteOpen}
        onClose={() => setIsCommandPaletteOpen(false)}
        onOpenShortcuts={() => setIsShortcutsOpen(true)}
        onOpenActivity={() => setIsActivityOpen(true)}
      />
      <KeyboardShortcutsModal isOpen={isShortcutsOpen} onClose={() => setIsShortcutsOpen(false)} />
      <ActivityCentreModal isOpen={isActivityOpen} onClose={() => setIsActivityOpen(false)} />
      <GuidedDemoTour />
    </div>
  );
}
