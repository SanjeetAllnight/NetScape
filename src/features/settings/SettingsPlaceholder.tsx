import { useEffect, useState } from "react";
import { Settings, HardDrive, Info, Activity, Cpu, Wifi, Laptop, Palette } from "lucide-react";
import { NetScapeLogo } from "@/components/ui/NetScapeLogo";
import { ThemeSelectorCards } from "@/components/ui/ThemeToggle";
import { getApplicationContainer } from "@/application/container";
import { useAnalysisStore } from "@/stores/analysisStore";
import { THEME_PALETTES, useThemeStore } from "@/stores/themeStore";

export type DiagnosticStatus =
  | "available"
  | "unavailable"
  | "unsupported"
  | "not_checked"
  | "error";

export interface DiagnosticCheck {
  label: string;
  status: DiagnosticStatus;
  detail: string;
}

interface DiagnosticsReport {
  appVersion: string;
  buildMode: string;
  platform: string;
  browserUa: string;
  viewport: string;
  online: boolean;
  indexedDbApi: DiagnosticCheck;
  storageAccess: DiagnosticCheck;
  storageQuota: DiagnosticCheck;
  workerApi: DiagnosticCheck;
  coverageWorker: DiagnosticCheck;
  simulationWorker: DiagnosticCheck;
  serviceWorker: DiagnosticCheck;
  installStatus: DiagnosticCheck;
  cacheReadiness: DiagnosticCheck;
}

const STATUS_BADGE_MAP: Record<DiagnosticStatus, { label: string; className: string }> = {
  available: {
    label: "Available",
    className: "text-status-success bg-status-success/10 border-status-success/30",
  },
  unavailable: {
    label: "Unavailable",
    className: "text-status-warning bg-status-warning/10 border-status-warning/30",
  },
  unsupported: {
    label: "Unsupported",
    className: "text-text-muted bg-surface-panel border-border-subtle",
  },
  not_checked: {
    label: "Not yet checked",
    className: "text-text-secondary bg-surface-panel border-border-subtle",
  },
  error: {
    label: "Error",
    className: "text-status-error bg-status-error/10 border-status-error/30",
  },
};

function StatusBadge({ status }: { status: DiagnosticStatus }) {
  const cfg = STATUS_BADGE_MAP[status];
  return (
    <span
      className={`inline-flex items-center px-1.5 py-0.2 rounded text-[10px] font-mono font-semibold border whitespace-nowrap ${cfg.className}`}
    >
      {cfg.label}
    </span>
  );
}

function summarizeWorkerStatus(
  workersSupported: boolean,
  workerLabel: string,
  status: string,
  errorMsg: string | null
): DiagnosticCheck {
  if (!workersSupported) {
    return {
      label: workerLabel,
      status: "unsupported",
      detail: "Browser Worker API missing",
    };
  }
  if (status === "error") {
    return {
      label: workerLabel,
      status: "error",
      detail: errorMsg ?? "Worker execution error observed",
    };
  }
  if (status === "computing") {
    return {
      label: workerLabel,
      status: "available",
      detail: "Active job currently running",
    };
  }
  return {
    label: workerLabel,
    status: "available",
    detail: status === "fresh" || status === "stale" ? `Ready (last state: ${status})` : "Ready (idle)",
  };
}

export function SettingsPlaceholder() {
  const theme = useThemeStore((s) => s.theme);
  const activePalette = THEME_PALETTES[theme];
  const covStatus = useAnalysisStore((s) => s.status.coverage);
  const covError = useAnalysisStore((s) => s.errors.coverage);
  const simStatus = useAnalysisStore((s) => s.status.simulation);
  const simError = useAnalysisStore((s) => s.errors.simulation);

  const workersSupported = typeof Worker !== "undefined";
  const hasNavigator = typeof navigator !== "undefined";
  const hasWindow = typeof window !== "undefined";

  const [report, setReport] = useState<DiagnosticsReport>(() => ({
    appVersion: "NetScape 1.1 Workstation",
    buildMode: import.meta.env?.MODE ?? "production",
    platform: hasNavigator ? navigator.platform || "Unknown platform" : "N/A",
    browserUa: hasNavigator ? navigator.userAgent : "N/A",
    viewport: hasWindow ? `${window.innerWidth} × ${window.innerHeight}` : "N/A",
    online: hasNavigator ? navigator.onLine : true,
    indexedDbApi: {
      label: "IndexedDB API",
      status: typeof indexedDB !== "undefined" ? "available" : "unsupported",
      detail: typeof indexedDB !== "undefined" ? "Browser API exposed" : "IndexedDB unsupported in environment",
    },
    storageAccess: {
      label: "Database Access (netscape-db)",
      status: "not_checked",
      detail: "Verifying IndexedDB read access...",
    },
    storageQuota: {
      label: "Storage Usage & Quota",
      status: "not_checked",
      detail: "Inspecting navigator.storage...",
    },
    workerApi: {
      label: "Web Worker Runtime",
      status: workersSupported ? "available" : "unsupported",
      detail: workersSupported ? "Worker constructor supported" : "Web Workers unsupported",
    },
    coverageWorker: summarizeWorkerStatus(workersSupported, "Coverage Worker", covStatus, covError),
    simulationWorker: summarizeWorkerStatus(workersSupported, "Simulation Worker", simStatus, simError),
    serviceWorker: {
      label: "Service Worker Registration",
      status: hasNavigator && "serviceWorker" in navigator ? "not_checked" : "unsupported",
      detail: hasNavigator && "serviceWorker" in navigator ? "Checking registration..." : "Service Worker unsupported",
    },
    installStatus: {
      label: "PWA Install State",
      status: "not_checked",
      detail: "Checking display mode...",
    },
    cacheReadiness: {
      label: "Offline Cache Storage",
      status: hasWindow && "caches" in window ? "not_checked" : "unsupported",
      detail: hasWindow && "caches" in window ? "Checking cache buckets..." : "CacheStorage API unsupported",
    },
  }));

  useEffect(() => {
    setReport((prev) => ({
      ...prev,
      coverageWorker: summarizeWorkerStatus(workersSupported, "Coverage Worker", covStatus, covError),
      simulationWorker: summarizeWorkerStatus(workersSupported, "Simulation Worker", simStatus, simError),
    }));
  }, [workersSupported, covStatus, covError, simStatus, simError]);

  useEffect(() => {
    let mounted = true;

    const runReadOnlyProbes = async () => {
      // 1. Real IndexedDB read check (do not assume healthy just because typeof indexedDB !== undefined)
      let storageAccess: DiagnosticCheck;
      if (typeof indexedDB === "undefined") {
        storageAccess = {
          label: "Database Access (netscape-db)",
          status: "unsupported",
          detail: "IndexedDB API unavailable",
        };
      } else {
        try {
          const projects = await getApplicationContainer().projectService.listProjects();
          storageAccess = {
            label: "Database Access (netscape-db)",
            status: "available",
            detail: `Readable (${projects.length} project${projects.length === 1 ? "" : "s"} in store)`,
          };
        } catch (err: unknown) {
          storageAccess = {
            label: "Database Access (netscape-db)",
            status: "error",
            detail: err instanceof Error ? err.message : "Failed to query IndexedDB",
          };
        }
      }

      // 2. Storage Usage & Quota
      let storageQuota: DiagnosticCheck;
      if (!hasNavigator || !navigator.storage?.estimate) {
        storageQuota = {
          label: "Storage Usage & Quota",
          status: "unsupported",
          detail: "navigator.storage.estimate() unsupported",
        };
      } else {
        try {
          const est = await navigator.storage.estimate();
          if (typeof est.usage === "number" && typeof est.quota === "number") {
            const usageMb = (est.usage / (1024 * 1024)).toFixed(2);
            const quotaMb = (est.quota / (1024 * 1024)).toFixed(0);
            storageQuota = {
              label: "Storage Usage & Quota",
              status: "available",
              detail: `${usageMb} MB used of ${quotaMb} MB quota`,
            };
          } else {
            storageQuota = {
              label: "Storage Usage & Quota",
              status: "unavailable",
              detail: "Browser did not report numeric usage/quota",
            };
          }
        } catch (err: unknown) {
          storageQuota = {
            label: "Storage Usage & Quota",
            status: "error",
            detail: err instanceof Error ? err.message : "Failed reading storage estimate",
          };
        }
      }

      // 3. Service Worker status (read-only)
      let serviceWorker: DiagnosticCheck;
      if (!hasNavigator || !("serviceWorker" in navigator)) {
        serviceWorker = {
          label: "Service Worker Registration",
          status: "unsupported",
          detail: "Service Worker API unsupported",
        };
      } else {
        try {
          const regs = await navigator.serviceWorker.getRegistrations();
          const activeReg = regs.find((r) => Boolean(r.active));
          if (activeReg) {
            serviceWorker = {
              label: "Service Worker Registration",
              status: "available",
              detail: `Active (${activeReg.scope})`,
            };
          } else if (regs.length > 0) {
            serviceWorker = {
              label: "Service Worker Registration",
              status: "unavailable",
              detail: "Registered, waiting/installing",
            };
          } else {
            serviceWorker = {
              label: "Service Worker Registration",
              status: "unavailable",
              detail: "Not registered in this environment",
            };
          }
        } catch (err: unknown) {
          serviceWorker = {
            label: "Service Worker Registration",
            status: "error",
            detail: err instanceof Error ? err.message : "Failed checking registration",
          };
        }
      }

      // 4. PWA install display mode check
      let installStatus: DiagnosticCheck;
      if (!hasWindow || typeof window.matchMedia !== "function") {
        installStatus = {
          label: "PWA Install State",
          status: "unsupported",
          detail: "Display-mode query unsupported",
        };
      } else {
        const standalone = window.matchMedia("(display-mode: standalone)").matches;
        installStatus = {
          label: "PWA Install State",
          status: standalone ? "available" : "unavailable",
          detail: standalone ? "Running as installed standalone app" : "Running in browser tab",
        };
      }

      // 5. CacheStorage readiness (read-only keys check, never mutates caches)
      let cacheReadiness: DiagnosticCheck;
      if (!hasWindow || !("caches" in window)) {
        cacheReadiness = {
          label: "Offline Cache Storage",
          status: "unsupported",
          detail: "CacheStorage API unsupported",
        };
      } else {
        try {
          const keys = await window.caches.keys();
          cacheReadiness =
            keys.length > 0
              ? {
                  label: "Offline Cache Storage",
                  status: "available",
                  detail: `${keys.length} cache bucket(s) present (${keys.slice(0, 2).join(", ")})`,
                }
              : {
                  label: "Offline Cache Storage",
                  status: "unavailable",
                  detail: "No populated Workbox cache buckets yet",
                };
        } catch (err: unknown) {
          cacheReadiness = {
            label: "Offline Cache Storage",
            status: "error",
            detail: err instanceof Error ? err.message : "Failed inspecting cache storage",
          };
        }
      }

      if (mounted) {
        setReport((prev) => ({
          ...prev,
          online: hasNavigator ? navigator.onLine : true,
          storageAccess,
          storageQuota,
          serviceWorker,
          installStatus,
          cacheReadiness,
        }));
      }
    };

    void runReadOnlyProbes();

    const handleResize = () => {
      if (!mounted || !hasWindow) return;
      setReport((prev) => ({ ...prev, viewport: `${window.innerWidth} × ${window.innerHeight}` }));
    };
    const handleNetworkChange = () => {
      if (!mounted || !hasNavigator) return;
      setReport((prev) => ({ ...prev, online: navigator.onLine }));
    };
    if (hasWindow) {
      window.addEventListener("resize", handleResize);
      window.addEventListener("online", handleNetworkChange);
      window.addEventListener("offline", handleNetworkChange);
    }

    return () => {
      mounted = false;
      if (hasWindow) {
        window.removeEventListener("resize", handleResize);
        window.removeEventListener("online", handleNetworkChange);
        window.removeEventListener("offline", handleNetworkChange);
      }
    };
  }, [hasNavigator, hasWindow]);

  const storageChecks: DiagnosticCheck[] = [
    report.indexedDbApi,
    report.storageAccess,
    report.storageQuota,
  ];
  const workerChecks: DiagnosticCheck[] = [
    report.workerApi,
    report.coverageWorker,
    report.simulationWorker,
  ];
  const pwaChecks: DiagnosticCheck[] = [
    report.serviceWorker,
    report.installStatus,
    {
      label: "Network Connectivity",
      status: report.online ? "available" : "unavailable",
      detail: report.online ? "Online" : "Offline — local editing & computation active",
    },
    report.cacheReadiness,
  ];

  const renderCheckCard = (item: DiagnosticCheck) => (
    <div key={item.label} className="p-3 rounded-lg bg-surface-panel border border-border-subtle space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] text-text-secondary font-medium truncate">{item.label}</span>
        <StatusBadge status={item.status} />
      </div>
      <p className="font-mono text-[10px] text-text-primary break-words">{item.detail}</p>
    </div>
  );

  return (
    <div className="flex-1 p-6 md:p-8 max-w-4xl mx-auto w-full select-none text-xs text-text-primary">
      {/* Header */}
      <div className="pb-4 border-b border-border-subtle mb-6">
        <div className="flex items-center gap-2">
          <Settings className="w-5 h-5 text-violet" />
          <h1 className="text-xl font-bold tracking-tight text-text-primary">Application Settings</h1>
        </div>
        <p className="text-xs text-text-secondary mt-1">
          Workstation profile and read-only runtime diagnostics. No data is modified or transmitted externally.
        </p>
      </div>

      <div className="space-y-6">
        {/* Theme & Appearance Preferences */}
        <div className="p-5 rounded-xl bg-surface-raised border border-border-strong space-y-4 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <Palette className="w-4 h-4 text-violet" />
              <div>
                <h2 className="font-semibold text-sm text-text-primary">Workstation Theme &amp; Palette</h2>
                <p className="text-[11px] text-text-muted mt-0.5">
                  Soft Mint &amp; Pine Green loads cleanly on startup; switch to Carbon &amp; Electric Violet anytime.
                </p>
              </div>
            </div>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-violet/15 text-violet border border-violet/30">
              Active: {activePalette.label}
            </span>
          </div>

          <ThemeSelectorCards />
        </div>

        {/* Read-Only Runtime Diagnostics */}
        <div className="p-5 rounded-xl bg-surface-raised border border-border-strong space-y-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <Activity className="w-4 h-4 text-violet" />
              <h2 className="font-semibold text-sm text-text-primary">Application Diagnostics (Read-Only)</h2>
            </div>
            <StatusBadge status={report.storageAccess.status} />
          </div>

          {/* 1. Application & Environment */}
          <div className="space-y-2">
            <h3 className="text-[10px] font-mono uppercase tracking-wider text-text-muted font-semibold flex items-center gap-1.5">
              <Laptop className="w-3 h-3 text-violet" />
              Application &amp; Platform
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="p-3 rounded-lg bg-surface-panel border border-border-subtle">
                <span className="text-[10px] text-text-muted block mb-1">Application &amp; Build Mode</span>
                <span className="font-mono font-bold text-text-primary">
                  {report.appVersion} ({report.buildMode})
                </span>
              </div>
              <div className="p-3 rounded-lg bg-surface-panel border border-border-subtle">
                <span className="text-[10px] text-text-muted block mb-1">Platform &amp; Viewport</span>
                <span className="font-mono font-bold text-text-primary">
                  {report.platform} • {report.viewport}
                </span>
              </div>
              <div className="p-3 rounded-lg bg-surface-panel border border-border-subtle">
                <span className="text-[10px] text-text-muted block mb-1">Browser Engine</span>
                <span className="font-mono text-[10px] text-text-primary line-clamp-2" title={report.browserUa}>
                  {report.browserUa}
                </span>
              </div>
            </div>
          </div>

          {/* 2. Storage Verification */}
          <div className="space-y-2">
            <h3 className="text-[10px] font-mono uppercase tracking-wider text-text-muted font-semibold flex items-center gap-1.5">
              <HardDrive className="w-3 h-3 text-violet" />
              Local IndexedDB &amp; Quota
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {storageChecks.map(renderCheckCard)}
            </div>
          </div>

          {/* 3. Web Workers */}
          <div className="space-y-2">
            <h3 className="text-[10px] font-mono uppercase tracking-wider text-text-muted font-semibold flex items-center gap-1.5">
              <Cpu className="w-3 h-3 text-violet" />
              Engineering Workers
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {workerChecks.map(renderCheckCard)}
            </div>
          </div>

          {/* 4. PWA & Offline Readiness */}
          <div className="space-y-2">
            <h3 className="text-[10px] font-mono uppercase tracking-wider text-text-muted font-semibold flex items-center gap-1.5">
              <Wifi className="w-3 h-3 text-violet" />
              PWA &amp; Offline Capabilities
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {pwaChecks.map(renderCheckCard)}
            </div>
          </div>

          <p className="text-[10px] text-text-muted border-t border-border-subtle pt-3">
            Read-only verification only: performs non-mutating IndexedDB queries, storage quota estimates, worker state reads, and cache inspections. Zero database resets or automatic deletions occur here.
          </p>
        </div>

        {/* Local-First Storage Summary */}
        <div className="p-5 rounded-xl bg-surface-raised border border-border-strong space-y-4 shadow-xl">
          <div className="flex items-center gap-2.5">
            <HardDrive className="w-4 h-4 text-violet" />
            <h2 className="font-semibold text-sm text-text-primary">Local-First Architecture</h2>
          </div>

          <p className="text-xs text-text-secondary">
            NetScape stores all authored designs, projects, boundaries, catalog items, and calculated analysis blobs directly in browser IndexedDB (Database: <code className="font-mono text-violet">netscape-db</code>).
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface-canvas border border-border-strong text-[11px]">
              <span
                className="w-3 h-3 rounded-full border border-border-strong"
                style={{ backgroundColor: activePalette.canvasHex }}
              />
              <span className="font-mono text-text-primary">{activePalette.canvasHex} Canvas</span>
            </div>
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface-panel border border-border-strong text-[11px]">
              <span
                className="w-3 h-3 rounded-full border border-border-strong"
                style={{ backgroundColor: activePalette.surfaceHex }}
              />
              <span className="font-mono text-text-primary">{activePalette.surfaceHex} Surface</span>
            </div>
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface-elevated border border-border-subtle text-[11px]">
              <span
                className="w-3 h-3 rounded-full"
                style={{ backgroundColor: activePalette.accentHex }}
              />
              <span className="font-mono text-violet font-semibold">{activePalette.accentHex} Accent</span>
            </div>
          </div>
        </div>

        {/* About NetScape */}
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
