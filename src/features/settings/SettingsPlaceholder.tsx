import { useEffect, useState } from "react";
import { Settings, HardDrive, Info, Activity } from "lucide-react";
import { NetScapeLogo } from "@/components/ui/NetScapeLogo";
import { getApplicationContainer } from "@/application/container";

interface DiagnosticsState {
  indexedDbAvailable: boolean;
  workersSupported: boolean;
  serviceWorkerActive: boolean;
  online: boolean;
  projectCount: number | null;
  storageUsageMb: string | null;
  storageQuotaMb: string | null;
  viewport: string;
}

export function SettingsPlaceholder() {
  const [diag, setDiag] = useState<DiagnosticsState>(() => ({
    indexedDbAvailable: typeof indexedDB !== "undefined",
    workersSupported: typeof Worker !== "undefined",
    serviceWorkerActive: false,
    online: typeof navigator !== "undefined" ? navigator.onLine : true,
    projectCount: null,
    storageUsageMb: null,
    storageQuotaMb: null,
    viewport: typeof window !== "undefined" ? `${window.innerWidth} × ${window.innerHeight}` : "N/A",
  }));

  useEffect(() => {
    let mounted = true;
    const probe = async () => {
      let swActive = false;
      try {
        if ("serviceWorker" in navigator) {
          const regs = await navigator.serviceWorker.getRegistrations();
          swActive = regs.some((r) => Boolean(r.active));
        }
      } catch {
        swActive = false;
      }

      let usageMb: string | null = null;
      let quotaMb: string | null = null;
      try {
        if (navigator.storage?.estimate) {
          const est = await navigator.storage.estimate();
          if (typeof est.usage === "number") usageMb = (est.usage / (1024 * 1024)).toFixed(2);
          if (typeof est.quota === "number") quotaMb = (est.quota / (1024 * 1024)).toFixed(0);
        }
      } catch {
        // Storage estimate unavailable
      }

      let projectCount: number | null = null;
      try {
        const list = await getApplicationContainer().projectService.listProjects();
        projectCount = list.length;
      } catch {
        projectCount = null;
      }

      if (mounted) {
        setDiag((prev) => ({
          ...prev,
          serviceWorkerActive: swActive,
          storageUsageMb: usageMb,
          storageQuotaMb: quotaMb,
          projectCount,
        }));
      }
    };
    probe();
    return () => {
      mounted = false;
    };
  }, []);

  return (
    <div className="flex-1 p-6 md:p-8 max-w-4xl mx-auto w-full select-none text-xs text-text-primary">
      {/* Header */}
      <div className="pb-4 border-b border-border-subtle mb-6">
        <div className="flex items-center gap-2">
          <Settings className="w-5 h-5 text-violet" />
          <h1 className="text-xl font-bold tracking-tight text-text-primary">Application Settings</h1>
        </div>
        <p className="text-xs text-text-secondary mt-1">
          Workstation operational profile, live client runtime diagnostics, and storage quota health.
        </p>
      </div>

      <div className="space-y-6">
        {/* Live Runtime Diagnostics Card */}
        <div className="p-5 rounded-xl bg-surface-raised border border-border-strong space-y-4 shadow-xl">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <Activity className="w-4 h-4 text-violet" />
              <h2 className="font-semibold text-sm text-text-primary">Application Diagnostics (Read-Only)</h2>
            </div>
            <span
              className={`px-2 py-0.5 rounded text-[10px] font-mono font-semibold border ${
                diag.indexedDbAvailable
                  ? "text-status-success bg-status-success/10 border-status-success/30"
                  : "text-status-error bg-status-error/10 border-status-error/30"
              }`}
            >
              {diag.indexedDbAvailable ? "INDEXEDDB READY" : "STORAGE UNAVAILABLE"}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-[11px]">
            <div className="p-3 rounded-lg bg-surface-panel border border-border-subtle">
              <span className="text-text-muted block mb-1">IndexedDB</span>
              <span className="font-mono font-bold text-text-primary">
                {diag.indexedDbAvailable ? "Available (netscape-db)" : "Unavailable"}
              </span>
            </div>
            <div className="p-3 rounded-lg bg-surface-panel border border-border-subtle">
              <span className="text-text-muted block mb-1">Web Workers</span>
              <span className="font-mono font-bold text-text-primary">
                {diag.workersSupported ? "Supported" : "Unavailable"}
              </span>
            </div>
            <div className="p-3 rounded-lg bg-surface-panel border border-border-subtle">
              <span className="text-text-muted block mb-1">PWA Service Worker</span>
              <span className="font-mono font-bold text-text-primary">
                {diag.serviceWorkerActive ? "Activated (Offline Ready)" : "Not Registered"}
              </span>
            </div>
            <div className="p-3 rounded-lg bg-surface-panel border border-border-subtle">
              <span className="text-text-muted block mb-1">Storage Usage / Quota</span>
              <span className="font-mono font-bold text-text-primary">
                {diag.storageUsageMb !== null
                  ? `${diag.storageUsageMb} MB / ${diag.storageQuotaMb ?? "?"} MB`
                  : "Unavailable"}
              </span>
            </div>
            <div className="p-3 rounded-lg bg-surface-panel border border-border-subtle">
              <span className="text-text-muted block mb-1">Saved Projects</span>
              <span className="font-mono font-bold text-text-primary">
                {diag.projectCount !== null ? `${diag.projectCount}` : "—"}
              </span>
            </div>
            <div className="p-3 rounded-lg bg-surface-panel border border-border-subtle">
              <span className="text-text-muted block mb-1">Viewport / Network</span>
              <span className="font-mono font-bold text-text-primary">
                {diag.viewport} • {diag.online ? "Online" : "Offline"}
              </span>
            </div>
          </div>
        </div>

        {/* Storage Runtime Card */}
        <div className="p-5 rounded-xl bg-surface-raised border border-border-strong space-y-4 shadow-xl">
          <div className="flex items-center gap-2.5">
            <HardDrive className="w-4 h-4 text-violet" />
            <h2 className="font-semibold text-sm text-text-primary">Local-First Architecture</h2>
          </div>

          <p className="text-xs text-text-secondary">
            NetScape stores all authored designs, projects, boundaries, catalog items, and calculated analysis blobs directly in browser IndexedDB (Database: <code className="font-mono text-violet">netscape-db</code>).
          </p>

          <div className="flex items-center gap-3 pt-1">
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#121218] border border-[#3E3E50] text-[11px]">
              <span className="w-3 h-3 rounded-full bg-[#121218] border border-white/20" />
              <span className="font-mono">#121218 Carbon</span>
            </div>
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#242430] border border-[#3E3E50] text-[11px]">
              <span className="w-3 h-3 rounded-full bg-[#242430] border border-white/20" />
              <span className="font-mono">#242430 Slate</span>
            </div>
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface-panel border border-border-subtle text-[11px]">
              <span className="w-3 h-3 rounded-full bg-[#A78BFA]" />
              <span className="font-mono text-violet font-semibold">#A78BFA Violet</span>
            </div>
          </div>
        </div>

        {/* About NetScape Card */}
        <div className="p-5 rounded-xl bg-surface-raised border border-border-strong space-y-3 shadow-xl">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <NetScapeLogo className="w-6 h-6 shrink-0" />
              <h2 className="font-semibold text-sm text-text-primary flex items-center gap-2">
                About NetScape
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-violet/15 text-violet border border-violet/30">
                  v1.1 Workstation
                </span>
              </h2>
            </div>
            <Info className="w-4 h-4 text-text-muted" />
          </div>
          <p className="text-xs text-text-secondary leading-relaxed">
            NetScape is a desktop-first, local-first map-based network infrastructure planning workstation. Projects, physical site boundaries, logical topologies, VLSM plans, CAPEX/OPEX cost models, RF wireless coverage heatmaps, failure-scenario simulations, and A4 PDF reports run directly in your browser using IndexedDB and dedicated Web Workers with zero cloud backend required.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 text-[11px]">
            <div className="p-3 rounded-lg bg-surface-panel border border-border-subtle">
              <span className="text-text-muted block mb-1">Core Technology Stack</span>
              <span className="text-text-primary font-mono">React 18 • TypeScript • Vite • Dexie • Zustand</span>
            </div>
            <div className="p-3 rounded-lg bg-surface-panel border border-border-subtle">
              <span className="text-text-muted block mb-1">Geospatial, Graph &amp; Reporting</span>
              <span className="text-text-primary font-mono">Leaflet • Geoman • React Flow • Proj4 • jsPDF</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
