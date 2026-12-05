import { useState, useEffect } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import { Network, Database, Settings, Wifi, WifiOff, Search } from "lucide-react";
import { NetScapeLogo } from "@/components/ui/NetScapeLogo";
import { UpdatePrompt } from "@/features/shell/UpdatePrompt";
import { CommandPalette } from "@/features/shell/CommandPalette";
import { KeyboardShortcutsModal } from "@/features/shell/KeyboardShortcutsModal";
import { GuidedDemoTour } from "@/features/demo/GuidedDemoTour";

export function AppShell() {
  const location = useLocation();
  const isWorkspace =
    location.pathname.includes("/designs/") || location.pathname.includes("/compare");

  const [isOnline, setIsOnline] = useState(
    typeof navigator !== "undefined" ? navigator.onLine : true
  );
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);
  const [isShortcutsOpen, setIsShortcutsOpen] = useState(false);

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

  // Global Ctrl/Cmd + K and ? shortcut listener
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setIsCommandPaletteOpen((prev) => !prev);
      } else if (
        e.key === "?" &&
        !e.ctrlKey &&
        !e.metaKey &&
        !(e.target instanceof HTMLInputElement) &&
        !(e.target instanceof HTMLTextAreaElement) &&
        !(e.target instanceof HTMLSelectElement)
      ) {
        e.preventDefault();
        setIsShortcutsOpen((prev) => !prev);
      } else if (e.key === "Escape") {
        setIsShortcutsOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  if (isWorkspace) {
    return (
      <div className="h-screen w-screen flex flex-col bg-surface-canvas text-text-primary overflow-hidden">
        <Outlet />
        <UpdatePrompt />
        <GuidedDemoTour />
        <KeyboardShortcutsModal isOpen={isShortcutsOpen} onClose={() => setIsShortcutsOpen(false)} />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-surface-canvas text-text-primary">
      {/* Top Header */}
      <header className="h-14 border-b border-border-subtle bg-surface-raised px-4 flex items-center justify-between">
        <div className="flex items-center space-x-3">
          <NetScapeLogo className="w-8 h-8 shrink-0" />
          <div className="flex items-baseline gap-2.5">
            <span className="font-semibold text-base tracking-tight text-text-primary">
              NetScape
            </span>
            <span className="text-xs text-text-muted hidden sm:inline">
              Network Infrastructure Planning Workstation
            </span>
          </div>
        </div>

        <div className="flex items-center space-x-3">
          {/* Quick command search trigger */}
          <button
            onClick={() => setIsCommandPaletteOpen(true)}
            className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-full bg-surface-panel hover:bg-surface-elevated border border-border-subtle text-text-muted hover:text-text-primary text-xs transition-colors"
          >
            <Search className="w-3.5 h-3.5 text-violet" />
            <span>Search commands...</span>
            <kbd className="px-1.5 py-0.2 rounded border border-border-strong bg-surface-elevated text-[9px] font-mono text-text-muted">
              Ctrl K
            </kbd>
          </button>

          {/* Online / Offline status badge */}
          <div
            title={
              isOnline
                ? "Online — search & basemap tiles available"
                : "Offline — local edits and calculations remain fully available"
            }
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded border text-[11px] font-medium transition-colors ${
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
                <span>Offline — local mode</span>
              </>
            )}
          </div>

          <nav className="flex items-center space-x-1 sm:space-x-2">
            <NavLink
              to="/"
              end
              className={({ isActive }) =>
                `px-3 py-1.5 text-xs font-medium rounded transition-colors flex items-center gap-1.5 ${
                  isActive
                    ? "bg-violet/15 text-violet border border-violet/30"
                    : "text-text-secondary hover:text-text-primary hover:bg-surface-panel"
                }`
              }
            >
              <Network className="w-3.5 h-3.5" />
              Projects
            </NavLink>
            <NavLink
              to="/catalog"
              className={({ isActive }) =>
                `px-3 py-1.5 text-xs font-medium rounded transition-colors flex items-center gap-1.5 ${
                  isActive
                    ? "bg-violet/15 text-violet border border-violet/30"
                    : "text-text-secondary hover:text-text-primary hover:bg-surface-panel"
                }`
              }
            >
              <Database className="w-3.5 h-3.5" />
              Catalog
            </NavLink>
            <NavLink
              to="/settings"
              className={({ isActive }) =>
                `px-3 py-1.5 text-xs font-medium rounded transition-colors flex items-center gap-1.5 ${
                  isActive
                    ? "bg-violet/15 text-violet border border-violet/30"
                    : "text-text-secondary hover:text-text-primary hover:bg-surface-panel"
                }`
              }
            >
              <Settings className="w-3.5 h-3.5" />
              Settings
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
      />
      <KeyboardShortcutsModal isOpen={isShortcutsOpen} onClose={() => setIsShortcutsOpen(false)} />
      <GuidedDemoTour />
    </div>
  );
}
