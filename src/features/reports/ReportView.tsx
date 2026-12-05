import { useEffect, useRef, useState, useCallback, useMemo } from "react";
import { useParams, Link } from "react-router-dom";
import {
  FileText,
  Download,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Loader2,
  RefreshCw,
  Info,
  MapPin,
  Network,
  Cpu,
  Layers,
  Radio,
  Activity,
  DollarSign,
} from "lucide-react";
import { WorkbenchHeader } from "@/features/shell/WorkbenchHeader";
import { AnalysisStatusStrip } from "@/features/shell/AnalysisStatusStrip";
import { getApplicationContainer } from "@/application/container";
import { useActivityStore } from "@/stores/activityStore";
import type { ReportModel, ReportSectionStatus } from "@/contracts/reports";
import type { AnalysisBlob } from "@/contracts/engines";
import type { ProjectId, DesignId } from "@/contracts/primitives";
import {
  renderGeographicSchematic,
  renderTopologySchematic,
  renderCoverageHeatmap,
} from "./schematicRenderer";
import { generateEngineeringReportPdf } from "./pdfGenerator";
import {
  buildExecutiveSummary,
  formatBucketTotal,
  formatMoney,
  formatUnreachableReason,
  parseCidrDetails,
  summarizeSignalClasses,
} from "./reportPresentation";

export function ReportView() {
  const { projectId, designId } = useParams<{ projectId: string; designId: string }>();

  const [reportModel, setReportModel] = useState<ReportModel | null>(null);
  const [coverageBlob, setCoverageBlob] = useState<AnalysisBlob | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);

  const geoCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const topoCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const covCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const loadReport = useCallback(async () => {
    if (!projectId || !designId) return;
    setLoading(true);
    setError(null);
    try {
      const container = getApplicationContainer();
      if (container.designSession.getActiveDesignId() !== designId) {
        await container.designSession.open(designId as DesignId);
      }
      await container.analysisCoordinator.inspect(designId as DesignId);
      const model = await container.reportService.buildReportModel(
        projectId as ProjectId,
        designId as DesignId
      );
      const blob = await container.reportService.getCoverageBlob(designId as DesignId);
      setReportModel(model);
      setCoverageBlob(blob);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to load report data");
    } finally {
      setLoading(false);
    }
  }, [projectId, designId]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  useEffect(() => {
    if (!reportModel) return;

    if (geoCanvasRef.current) {
      renderGeographicSchematic(geoCanvasRef.current, reportModel);
    }
    if (topoCanvasRef.current) {
      renderTopologySchematic(topoCanvasRef.current, reportModel);
    }
    if (covCanvasRef.current) {
      renderCoverageHeatmap(covCanvasRef.current, coverageBlob, reportModel);
    }
  }, [reportModel, coverageBlob]);

  const handleDownloadPdf = async () => {
    if (!reportModel) return;
    setIsGeneratingPdf(true);
    setPdfError(null);

    try {
      const pdfBlob = await generateEngineeringReportPdf(reportModel, coverageBlob);
      const url = URL.createObjectURL(pdfBlob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${reportModel.project.name.replace(/\s+/g, "_")}-${reportModel.design.name.replace(/\s+/g, "_")}-Report.pdf`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      useActivityStore.getState().recordEvent({
        category: "delivery",
        title: "Exported engineering PDF report",
        detail: `${reportModel.project.name} — ${reportModel.design.name}`,
      });
    } catch (err: unknown) {
      setPdfError(err instanceof Error ? err.message : "PDF generation failed. Please try again.");
    } finally {
      setIsGeneratingPdf(false);
    }
  };

  const execSummary = useMemo(
    () => (reportModel ? buildExecutiveSummary(reportModel) : null),
    [reportModel]
  );

  const deviceNameMap = useMemo(() => {
    const map = new Map<string, string>();
    reportModel?.devices.forEach((d) => map.set(d.id, d.name));
    return map;
  }, [reportModel]);

  if (loading) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-surface-canvas text-text-primary">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="h-8 w-8 animate-spin text-violet" />
          <p className="text-sm font-medium text-text-secondary">Assembling report preview from local data...</p>
        </div>
      </div>
    );
  }

  if (error || !reportModel) {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center bg-surface-canvas p-6 text-text-primary">
        <div className="max-w-md rounded-lg border border-border-strong bg-surface-panel p-6 text-center">
          <AlertTriangle className="mx-auto h-10 w-10 text-status-warning" />
          <h2 className="mt-3 text-lg font-bold">Failed to Load Report</h2>
          <p className="mt-2 text-sm text-text-secondary">{error ?? "Report model could not be assembled."}</p>
          <div className="mt-5 flex justify-center gap-3">
            <Link
              to={`/projects/${projectId}/designs/${designId}/map`}
              className="rounded bg-surface-raised px-4 py-2 text-xs font-medium text-text-primary hover:bg-border-strong"
            >
              Back to Map
            </Link>
            <button
              onClick={loadReport}
              className="flex items-center gap-1.5 rounded bg-violet px-4 py-2 text-xs font-semibold text-carbon-deep hover:bg-violet-hover"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Retry
            </button>
          </div>
        </div>
      </div>
    );
  }

  const renderFreshnessBadge = (status: ReportSectionStatus) => {
    if (status === "current") {
      return (
        <span className="inline-flex items-center gap-1 rounded bg-status-success/15 px-2 py-0.5 text-[11px] font-medium text-status-success border border-status-success/30 whitespace-nowrap">
          <CheckCircle2 className="h-3 w-3" />
          Current
        </span>
      );
    }
    if (status === "outOfDate") {
      return (
        <span className="inline-flex items-center gap-1 rounded bg-status-warning/15 px-2 py-0.5 text-[11px] font-medium text-status-warning border border-status-warning/30 whitespace-nowrap">
          <Clock className="h-3 w-3" />
          Computed on an earlier version of the design
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 rounded bg-surface-raised px-2 py-0.5 text-[11px] font-medium text-text-muted border border-border-subtle whitespace-nowrap">
        <AlertTriangle className="h-3 w-3" />
        Not computed
      </span>
    );
  };

  const renderStaleNotice = (status: ReportSectionStatus, computedAt?: number | null) => {
    if (status !== "outOfDate") return null;
    return (
      <div className="mt-3 rounded border border-status-warning/30 bg-status-warning/10 px-3 py-2 text-[11px] text-status-warning flex items-start gap-2">
        <Clock className="h-3.5 w-3.5 shrink-0 mt-0.5" />
        <span>
          Out of date: This result was computed{computedAt ? ` at ${new Date(computedAt).toLocaleString()}` : ""} from an earlier design state. Re-run the calculation before relying on final numbers.
        </span>
      </div>
    );
  };

  return (
    <div className="flex h-screen w-full flex-col bg-surface-canvas text-text-primary select-none overflow-hidden">
      <WorkbenchHeader />

      {/* Report Sub-Header Bar */}
      <header className="flex h-12 shrink-0 items-center justify-between border-b border-border-subtle bg-surface-panel/80 px-4 sm:px-6">
        <div className="flex items-center gap-3 min-w-0">
          <FileText className="h-4 w-4 text-violet shrink-0" />
          <div className="min-w-0">
            <h1 className="flex items-center gap-2 text-xs font-bold text-text-primary truncate">
              Engineering Report Preview: {reportModel.project.name}
            </h1>
            <p className="text-[10px] text-text-muted font-mono truncate">
              Design: {reportModel.design.name} (Rev {reportModel.design.revision})
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <button
            onClick={handleDownloadPdf}
            disabled={isGeneratingPdf}
            className="flex items-center gap-2 rounded-lg bg-violet px-4 py-1.5 text-xs font-semibold text-carbon-deep shadow-md transition hover:bg-violet-hover disabled:opacity-40 whitespace-nowrap"
          >
            {isGeneratingPdf ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Generating PDF...
              </>
            ) : (
              <>
                <Download className="h-4 w-4" />
                Download PDF
              </>
            )}
          </button>
        </div>
      </header>

      {/* PDF Error Alert */}
      {pdfError && (
        <div className="flex items-center justify-between border-b border-status-error/30 bg-status-error/10 px-6 py-2.5 text-xs text-status-error">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-status-error" />
            <span>{pdfError}</span>
          </div>
          <button onClick={handleDownloadPdf} className="font-semibold underline hover:opacity-80">
            Retry Download
          </button>
        </div>
      )}

      {/* Main Container: Left TOC + Document Body */}
      <div className="flex flex-1 overflow-hidden">
        {/* Left TOC Navigation Rail */}
        <nav className="hidden w-56 shrink-0 border-r border-border-default bg-surface-panel p-4 md:block overflow-y-auto">
          <p className="text-[10px] font-bold uppercase tracking-wider text-text-muted">Report Contents</p>
          <ul className="mt-3 space-y-1 text-xs">
            <li>
              <a href="#section-cover" className="flex items-center gap-2 rounded px-2 py-1.5 text-text-secondary hover:bg-surface-raised hover:text-text-primary">
                <FileText className="h-3.5 w-3.5 text-violet" />
                Cover & Summary
              </a>
            </li>
            <li>
              <a href="#section-inventory" className="flex items-center gap-2 rounded px-2 py-1.5 text-text-secondary hover:bg-surface-raised hover:text-text-primary">
                <Cpu className="h-3.5 w-3.5 text-text-muted" />
                Equipment Inventory
              </a>
            </li>
            <li>
              <a href="#section-geo" className="flex items-center gap-2 rounded px-2 py-1.5 text-text-secondary hover:bg-surface-raised hover:text-text-primary">
                <MapPin className="h-3.5 w-3.5 text-text-muted" />
                Geographical Figure
              </a>
            </li>
            <li>
              <a href="#section-topo" className="flex items-center gap-2 rounded px-2 py-1.5 text-text-secondary hover:bg-surface-raised hover:text-text-primary">
                <Network className="h-3.5 w-3.5 text-text-muted" />
                Logical Topology
              </a>
            </li>
            <li>
              <a href="#section-addressing" className="flex items-center gap-2 rounded px-2 py-1.5 text-text-secondary hover:bg-surface-raised hover:text-text-primary">
                <Layers className="h-3.5 w-3.5 text-text-muted" />
                IPv4 Addressing Plan
              </a>
            </li>
            <li>
              <a href="#section-cost" className="flex items-center gap-2 rounded px-2 py-1.5 text-text-secondary hover:bg-surface-raised hover:text-text-primary">
                <DollarSign className="h-3.5 w-3.5 text-text-muted" />
                Cost Estimation
              </a>
            </li>
            <li>
              <a href="#section-coverage" className="flex items-center gap-2 rounded px-2 py-1.5 text-text-secondary hover:bg-surface-raised hover:text-text-primary">
                <Radio className="h-3.5 w-3.5 text-text-muted" />
                Wireless Coverage
              </a>
            </li>
            <li>
              <a href="#section-simulation" className="flex items-center gap-2 rounded px-2 py-1.5 text-text-secondary hover:bg-surface-raised hover:text-text-primary">
                <Activity className="h-3.5 w-3.5 text-text-muted" />
                Network Simulation
              </a>
            </li>
            <li>
              <a href="#section-assumptions" className="flex items-center gap-2 rounded px-2 py-1.5 text-text-secondary hover:bg-surface-raised hover:text-text-primary">
                <Info className="h-3.5 w-3.5 text-text-muted" />
                Assumptions & Disclaimers
              </a>
            </li>
          </ul>
        </nav>

        {/* Document Scroll View */}
        <main className="flex-1 overflow-y-auto p-6 lg:p-10">
          <div className="mx-auto max-w-4xl space-y-8">
            {/* COVER & EXECUTIVE SUMMARY */}
            <section
              id="section-cover"
              className="rounded-lg border border-border-strong bg-surface-panel p-6 sm:p-8 shadow-md space-y-6"
            >
              <div className="border-b border-border-default pb-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="rounded bg-violet/15 border border-violet/30 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-violet">
                    Engineering Workstation Plan
                  </span>
                  <span className="text-xs text-text-muted font-mono">
                    Generated: {new Date(reportModel.generatedAt).toLocaleString()}
                  </span>
                </div>
                <h2 className="mt-3 text-2xl font-bold tracking-tight text-text-primary">
                  {reportModel.project.name}
                </h2>
                <p className="mt-1.5 text-xs text-text-secondary leading-relaxed">
                  {reportModel.project.description?.trim()
                    ? reportModel.project.description
                    : "No project description provided."}
                </p>
                <p className="mt-2 text-xs text-text-secondary">
                  Design: <span className="font-semibold text-text-primary">{reportModel.design.name}</span>{" "}
                  ({reportModel.design.isBaseline ? "Baseline" : "Alternative"} • Revision {reportModel.design.revision})
                </p>
              </div>

              <div className="grid grid-cols-2 gap-4 text-xs sm:grid-cols-4">
                <div className="rounded border border-border-default bg-surface-canvas p-3">
                  <span className="text-[10px] text-text-muted">Primary Region</span>
                  <p className="mt-1 font-semibold text-text-primary">{reportModel.region.label}</p>
                </div>
                <div className="rounded border border-border-default bg-surface-canvas p-3">
                  <span className="text-[10px] text-text-muted">Center Coordinates</span>
                  <p className="mt-1 font-semibold text-text-primary font-mono text-[11px]">
                    {reportModel.region.center.coordinates[1].toFixed(4)}° N,{" "}
                    {reportModel.region.center.coordinates[0].toFixed(4)}° E
                  </p>
                </div>
                <div className="rounded border border-border-default bg-surface-canvas p-3">
                  <span className="text-[10px] text-text-muted">Inventory Total</span>
                  <p className="mt-1 font-semibold text-text-primary">
                    {reportModel.devices.length} Devices, {reportModel.links.length} Links
                  </p>
                </div>
                <div className="rounded border border-border-default bg-surface-canvas p-3">
                  <span className="text-[10px] text-text-muted">Subnet Requirements</span>
                  <p className="mt-1 font-semibold text-text-primary">
                    {reportModel.subnets.length} Configured
                  </p>
                </div>
              </div>

              {/* Executive Summary Table */}
              {execSummary && (
                <div className="space-y-3 pt-2 border-t border-border-default">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-violet">
                      Executive Summary
                    </h3>
                    <span className="text-[11px] text-text-muted font-mono">{execSummary.overviewLine}</span>
                  </div>

                  <div className="overflow-x-auto rounded border border-border-default">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-surface-raised text-text-secondary">
                        <tr>
                          <th className="px-3 py-2">Discipline</th>
                          <th className="px-3 py-2">Summary Metric</th>
                          <th className="px-3 py-2">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border-default">
                        {execSummary.metrics.map((m) => (
                          <tr key={m.area} className="hover:bg-surface-canvas">
                            <td className="px-3 py-2 font-semibold text-text-primary whitespace-nowrap">{m.area}</td>
                            <td className="px-3 py-2 text-text-secondary font-mono text-[11px]">{m.summary}</td>
                            <td className="px-3 py-2 whitespace-nowrap">
                              <span
                                className={`inline-block px-2 py-0.5 rounded text-[10px] font-semibold border ${
                                  m.statusKind === "current"
                                    ? "bg-status-success/15 text-status-success border-status-success/30"
                                    : m.statusKind === "stale" || m.statusKind === "partial"
                                    ? "bg-status-warning/15 text-status-warning border-status-warning/30"
                                    : "bg-surface-raised text-text-muted border-border-subtle"
                                }`}
                              >
                                {m.statusLabel}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {execSummary.warnings.length > 0 && (
                    <div className="rounded border border-status-warning/30 bg-status-warning/10 p-3 text-[11px] text-status-warning space-y-1">
                      <span className="font-semibold block">Report Completeness &amp; Freshness Notices:</span>
                      <ul className="list-disc pl-4 space-y-0.5">
                        {execSummary.warnings.map((w, idx) => (
                          <li key={idx}>{w}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </section>

            {/* SECTION 1: Design Overview */}
            <section
              id="section-inventory"
              className="rounded-lg border border-border-strong bg-surface-panel p-6 sm:p-8 shadow-md"
            >
              <h3 className="text-base font-bold text-text-primary">1. Equipment Inventory & Interconnects</h3>
              <p className="mt-1 text-xs text-text-secondary">
                Hardware devices placed in the coordinate frame and connected media links.
              </p>

              {/* Devices Table */}
              <div className="mt-4 overflow-x-auto rounded border border-border-default">
                <table className="w-full text-left text-xs">
                  <thead className="bg-surface-raised text-text-secondary">
                    <tr>
                      <th className="px-3 py-2">Device Name</th>
                      <th className="px-3 py-2">Type</th>
                      <th className="px-3 py-2">Position (Lat, Lon)</th>
                      <th className="px-3 py-2">Catalog Reference</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-default">
                    {reportModel.devices.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="px-3 py-3 text-center text-text-muted italic">
                          No devices placed in design
                        </td>
                      </tr>
                    ) : (
                      reportModel.devices.map((d) => (
                        <tr key={d.id} className="hover:bg-surface-canvas">
                          <td className="px-3 py-2 font-medium text-text-primary">{d.name}</td>
                          <td className="px-3 py-2 uppercase text-text-secondary">{d.type}</td>
                          <td className="px-3 py-2 font-mono text-[11px] text-text-secondary">
                            {d.position.coordinates[1].toFixed(5)}°, {d.position.coordinates[0].toFixed(5)}°
                          </td>
                          <td className="px-3 py-2 font-mono text-[11px] text-text-muted">{d.catalogItemId}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              {/* Links Table */}
              <div className="mt-6 overflow-x-auto rounded border border-border-default">
                <table className="w-full text-left text-xs">
                  <thead className="bg-surface-raised text-text-secondary">
                    <tr>
                      <th className="px-3 py-2">Link ID</th>
                      <th className="px-3 py-2">Endpoints</th>
                      <th className="px-3 py-2">Medium</th>
                      <th className="px-3 py-2">Installation</th>
                      <th className="px-3 py-2">Capacity</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-default">
                    {reportModel.links.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="px-3 py-3 text-center text-text-muted italic">
                          No links authored in design
                        </td>
                      </tr>
                    ) : (
                      reportModel.links.map((l) => (
                        <tr key={l.id} className="hover:bg-surface-canvas">
                          <td className="px-3 py-2 font-mono text-[11px] text-text-muted">{l.id.substring(0, 8)}</td>
                          <td className="px-3 py-2 text-text-primary">
                            {deviceNameMap.get(l.sourceDeviceId) ?? l.sourceDeviceId} →{" "}
                            {deviceNameMap.get(l.targetDeviceId) ?? l.targetDeviceId}
                          </td>
                          <td className="px-3 py-2 uppercase text-text-secondary">{l.medium}</td>
                          <td className="px-3 py-2 text-text-secondary">{l.installationMethod ?? "Not specified"}</td>
                          <td className="px-3 py-2 font-mono text-text-primary">
                            {l.capacityMbps ? `${l.capacityMbps} Mbps` : "Unconfigured"}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </section>

            {/* SECTION 2: Geographical Schematic Figure */}
            <section
              id="section-geo"
              className="rounded-lg border border-border-strong bg-surface-panel p-6 sm:p-8 shadow-md"
            >
              <h3 className="text-base font-bold text-text-primary">2. Schematic Geographical Figure</h3>
              <p className="mt-1 text-xs text-text-secondary">
                Rendered from domain geometry in the conformal metric frame. Depicts boundary, obstacles, devices, and link vectors.
              </p>
              <div className="mt-4 flex justify-center rounded-lg border border-border-default bg-surface-canvas p-2">
                <canvas
                  ref={geoCanvasRef}
                  width={800}
                  height={460}
                  className="max-h-[460px] w-full rounded object-contain shadow-inner"
                />
              </div>
            </section>

            {/* SECTION 3: Logical Topology Figure */}
            <section
              id="section-topo"
              className="rounded-lg border border-border-strong bg-surface-panel p-6 sm:p-8 shadow-md"
            >
              <h3 className="text-base font-bold text-text-primary">3. Logical Topology Figure</h3>
              <p className="mt-1 text-xs text-text-secondary">
                Rendered from authored logical layout and device connectivity graph.
              </p>
              <div className="mt-4 flex justify-center rounded-lg border border-border-default bg-surface-canvas p-2">
                <canvas
                  ref={topoCanvasRef}
                  width={800}
                  height={420}
                  className="max-h-[420px] w-full rounded object-contain shadow-inner"
                />
              </div>
            </section>

            {/* SECTION 4: IPv4 Addressing Plan */}
            <section
              id="section-addressing"
              className="rounded-lg border border-border-strong bg-surface-panel p-6 sm:p-8 shadow-md"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-base font-bold text-text-primary">4. IPv4 Addressing & VLSM Plan</h3>
                  <p className="mt-1 text-xs text-text-secondary">
                    Parent network: <span className="font-mono text-text-primary">{reportModel.design.addressing.parentCidr ?? "Not Configured"}</span>
                  </p>
                </div>
                {renderFreshnessBadge(
                  reportModel.design.addressing.allocationStatus === "current"
                    ? "current"
                    : reportModel.design.addressing.allocationStatus === "outOfDate"
                    ? "outOfDate"
                    : "missing"
                )}
              </div>

              {renderStaleNotice(
                reportModel.design.addressing.allocationStatus === "outOfDate" ? "outOfDate" : "current",
                reportModel.design.addressing.lastAllocatedAt
              )}

              <div className="mt-4 overflow-x-auto rounded border border-border-default">
                <table className="w-full text-left text-xs">
                  <thead className="bg-surface-raised text-text-secondary">
                    <tr>
                      <th className="px-3 py-2">Subnet</th>
                      <th className="px-3 py-2">Req.</th>
                      <th className="px-3 py-2">Allocated CIDR</th>
                      <th className="px-3 py-2">Subnet Mask</th>
                      <th className="px-3 py-2">Usable Range</th>
                      <th className="px-3 py-2">Broadcast</th>
                      <th className="px-3 py-2">Capacity (Unused)</th>
                      <th className="px-3 py-2">Serving Device</th>
                      <th className="px-3 py-2">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-default">
                    {reportModel.subnets.length === 0 ? (
                      <tr>
                        <td colSpan={9} className="px-3 py-3 text-center text-text-muted italic">
                          No subnets configured in this design
                        </td>
                      </tr>
                    ) : (
                      reportModel.subnets.map((s) => {
                        const parsed = parseCidrDetails(s.allocatedCidr);
                        const servingDevice = s.servedByDeviceId
                          ? deviceNameMap.get(s.servedByDeviceId) ?? s.servedByDeviceId
                          : "None assigned";
                        return (
                          <tr key={s.id} className="hover:bg-surface-canvas">
                            <td className="px-3 py-2 font-medium text-text-primary">{s.name}</td>
                            <td className="px-3 py-2 font-mono">{s.hostsRequired}</td>
                            <td className="px-3 py-2 font-mono text-violet">{s.allocatedCidr ?? "Unallocated"}</td>
                            <td className="px-3 py-2 font-mono text-text-secondary">{parsed?.subnetMask ?? "—"}</td>
                            <td className="px-3 py-2 font-mono text-[11px] text-text-secondary">{parsed?.usableRange ?? "—"}</td>
                            <td className="px-3 py-2 font-mono text-text-secondary">{parsed?.broadcastAddress ?? "—"}</td>
                            <td className="px-3 py-2 font-mono text-text-muted">
                              {s.usableHostCapacity !== null ? `${s.usableHostCapacity} (${s.wastedUsableHosts ?? 0})` : "—"}
                            </td>
                            <td className={`px-3 py-2 ${s.servedByDeviceId ? "text-text-primary" : "text-status-warning italic"}`}>
                              {servingDevice}
                            </td>
                            <td className="px-3 py-2 uppercase text-[10px] font-semibold">{s.allocationStatus}</td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </section>

            {/* SECTION 5: Cost Estimation */}
            <section
              id="section-cost"
              className="rounded-lg border border-border-strong bg-surface-panel p-6 sm:p-8 shadow-md"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-base font-bold text-text-primary">5. Cost Estimation</h3>
                  <p className="mt-1 text-xs text-text-secondary">
                    Capital expenditure, operational expenses, and Total Cost of Ownership over {reportModel.assumptions.cost.tcoHorizonYears} years (illustrative planning rates; not vendor quotations).
                  </p>
                </div>
                {renderFreshnessBadge(reportModel.cost.status)}
              </div>

              {renderStaleNotice(reportModel.cost.status, reportModel.cost.record?.computedAt)}

              {reportModel.cost.result && reportModel.cost.status !== "missing" ? (
                <div className="mt-4 space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="rounded border border-border-default bg-surface-canvas p-3 text-center">
                      <span className="text-[10px] text-text-muted">CAPEX (Initial)</span>
                      <p className="mt-1 font-mono text-sm font-bold text-text-primary">
                        {formatBucketTotal(
                          reportModel.cost.result.capex.total,
                          reportModel.cost.result.capex.knownSubtotal,
                          reportModel.cost.result.capex.completeness
                        )}
                      </p>
                    </div>
                    <div className="rounded border border-border-default bg-surface-canvas p-3 text-center">
                      <span className="text-[10px] text-text-muted">Annual OPEX</span>
                      <p className="mt-1 font-mono text-sm font-bold text-text-primary">
                        {formatBucketTotal(
                          reportModel.cost.result.annualOpex.total,
                          reportModel.cost.result.annualOpex.knownSubtotal,
                          reportModel.cost.result.annualOpex.completeness
                        )}
                      </p>
                    </div>
                    <div className="rounded border border-border-default bg-surface-canvas p-3 text-center">
                      <span className="text-[10px] text-text-muted">TCO ({reportModel.cost.result.tcoHorizonYears} Yrs)</span>
                      <p className="mt-1 font-mono text-sm font-bold text-violet">
                        {formatBucketTotal(
                          reportModel.cost.result.tco.total,
                          reportModel.cost.result.tco.knownSubtotal,
                          reportModel.cost.result.tco.completeness
                        )}
                      </p>
                    </div>
                  </div>

                  {reportModel.cost.result.completeness === "partial" && (
                    <div className="rounded border border-status-warning/30 bg-status-warning/10 p-3 text-[11px] text-status-warning space-y-1">
                      <span className="font-semibold block">
                        Partial Cost Estimate ({reportModel.cost.result.issues.length} missing rate/spec input(s))
                      </span>
                      <p className="text-text-secondary">
                        Unconfigured rates are excluded rather than defaulted to INR 0. Totals show verified subtotals across configured items only.
                      </p>
                      {reportModel.cost.result.issues.length > 0 && (
                        <ul className="list-disc pl-4 text-text-secondary">
                          {reportModel.cost.result.issues.slice(0, 5).map((iss, idx) => (
                            <li key={idx}>{iss.message}</li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )}

                  <div className="overflow-x-auto rounded border border-border-default">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-surface-raised text-text-secondary">
                        <tr>
                          <th className="px-3 py-2">Category</th>
                          <th className="px-3 py-2">Line Item</th>
                          <th className="px-3 py-2">Quantity</th>
                          <th className="px-3 py-2">Unit Rate</th>
                          <th className="px-3 py-2">Subtotal</th>
                          <th className="px-3 py-2">Source</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border-default">
                        {reportModel.cost.result.lineItems.map((item, idx) => (
                          <tr key={idx} className="hover:bg-surface-canvas">
                            <td className="px-3 py-2 uppercase text-[10px] text-text-muted">{item.category}</td>
                            <td className="px-3 py-2 font-medium text-text-primary">{item.label}</td>
                            <td className="px-3 py-2 text-text-secondary">
                              {item.quantity} {item.unit}
                            </td>
                            <td className="px-3 py-2 font-mono text-text-secondary">
                              {item.unitPrice ? formatMoney(item.unitPrice) : "Not configured"}
                            </td>
                            <td className="px-3 py-2 font-mono text-text-primary">
                              {item.amount ? formatMoney(item.amount) : "Incomplete"}
                            </td>
                            <td className="px-3 py-2 font-mono text-[10px] text-text-muted">{item.provenance}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : (
                <p className="mt-4 text-xs italic text-text-muted">Cost analysis has not been calculated for this design.</p>
              )}
            </section>

            {/* SECTION 6: Wireless Coverage */}
            <section
              id="section-coverage"
              className="rounded-lg border border-border-strong bg-surface-panel p-6 sm:p-8 shadow-md"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-base font-bold text-text-primary">6. Wireless Coverage Analysis</h3>
                  <p className="mt-1 text-xs text-text-secondary">
                    Log-distance RF propagation ({reportModel.assumptions.coverage.frequencyMhz} MHz, n={reportModel.assumptions.coverage.pathLossExponent}, grid {reportModel.assumptions.coverage.gridResolutionM} m), wall attenuation loss, and signal threshold verification.
                  </p>
                </div>
                {renderFreshnessBadge(reportModel.coverage.status)}
              </div>

              {renderStaleNotice(reportModel.coverage.status, reportModel.coverage.record?.computedAt)}

              {reportModel.coverage.result && reportModel.coverage.status !== "missing" ? (
                <div className="mt-4 space-y-4">
                  <div className="flex flex-wrap items-center gap-6 text-xs text-text-secondary">
                    <span>
                      Coverage Ratio (≥ {reportModel.coverage.result.minimumAcceptableRssiDbm} dBm):{" "}
                      <strong className="text-status-success">
                        {reportModel.coverage.result.coveragePercent.toFixed(1)}%
                      </strong>{" "}
                      <span className="text-text-muted font-mono">
                        ({reportModel.coverage.result.coveredCellCount}/{reportModel.coverage.result.includedCellCount} cells)
                      </span>
                    </span>
                    <span>
                      Dead Zones:{" "}
                      <strong className="text-status-warning">
                        {reportModel.coverage.result.deadZones.length}
                      </strong>
                    </span>
                  </div>

                  {/* Signal Classifications Table */}
                  <div className="overflow-x-auto rounded border border-border-default">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-surface-raised text-text-secondary">
                        <tr>
                          <th className="px-3 py-2">Signal Class</th>
                          <th className="px-3 py-2">RSSI Band</th>
                          <th className="px-3 py-2">Cells</th>
                          <th className="px-3 py-2">Share</th>
                          <th className="px-3 py-2">Area</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border-default">
                        {summarizeSignalClasses(reportModel.coverage.result).map((row) => (
                          <tr key={row.signalClass} className="hover:bg-surface-canvas">
                            <td className="px-3 py-1.5 font-medium text-text-primary">{row.label}</td>
                            <td className="px-3 py-1.5 font-mono text-text-secondary">{row.thresholdText}</td>
                            <td className="px-3 py-1.5 font-mono">{row.cellCount}</td>
                            <td className="px-3 py-1.5 font-mono">{row.percentOfIncluded.toFixed(1)}%</td>
                            <td className="px-3 py-1.5 font-mono text-text-muted">{row.areaM2.toFixed(0)} m²</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <div className="flex justify-center rounded-lg border border-border-default bg-surface-canvas p-2">
                    <canvas
                      ref={covCanvasRef}
                      width={800}
                      height={420}
                      className="max-h-[420px] w-full rounded object-contain shadow-inner"
                    />
                  </div>

                  {reportModel.coverage.result.deadZones.length > 0 && (
                    <div className="overflow-x-auto rounded border border-border-default">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-surface-raised text-text-secondary">
                          <tr>
                            <th className="px-3 py-2">Dead Zone</th>
                            <th className="px-3 py-2">Unserved Area</th>
                            <th className="px-3 py-2">Centroid (East, North)</th>
                            <th className="px-3 py-2">Worst RSSI</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border-default">
                          {reportModel.coverage.result.deadZones.map((dz, i) => (
                            <tr key={dz.id} className="hover:bg-surface-canvas">
                              <td className="px-3 py-1.5 font-mono">DZ-{i + 1}</td>
                              <td className="px-3 py-1.5 font-mono">{dz.areaM2.toFixed(1)} m²</td>
                              <td className="px-3 py-1.5 font-mono text-text-secondary">
                                [{dz.centroidLocalM.x.toFixed(1)}, {dz.centroidLocalM.y.toFixed(1)}] m
                              </td>
                              <td className="px-3 py-1.5 font-mono text-status-error">{dz.worstRssiDbm} dBm</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              ) : (
                <p className="mt-4 text-xs italic text-text-muted">Wireless coverage has not been computed for this design.</p>
              )}
            </section>

            {/* SECTION 7: Network Simulation */}
            <section
              id="section-simulation"
              className="rounded-lg border border-border-strong bg-surface-panel p-6 sm:p-8 shadow-md"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-base font-bold text-text-primary">7. Network Simulation & Failure Scenarios</h3>
                  <p className="mt-1 text-xs text-text-secondary">
                    Dijkstra shortest-path forwarding, bottleneck throughput estimation, and failure injection resilience.
                  </p>
                </div>
                {renderFreshnessBadge(reportModel.simulation.status)}
              </div>

              {renderStaleNotice(reportModel.simulation.status, reportModel.simulation.record?.computedAt)}

              {reportModel.simulation.result && reportModel.simulation.status !== "missing" ? (
                <div className="mt-4 space-y-4">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                    <div className="rounded border border-border-default bg-surface-canvas p-2.5">
                      <span className="text-[10px] text-text-muted">Reachability</span>
                      <p className="font-mono font-bold text-text-primary mt-0.5">
                        {reportModel.simulation.result.baselineMetrics.reachableFlowCount}/
                        {reportModel.simulation.result.baselineMetrics.totalFlowCount} flows
                      </p>
                    </div>
                    <div className="rounded border border-border-default bg-surface-canvas p-2.5">
                      <span className="text-[10px] text-text-muted">Offered Demand</span>
                      <p className="font-mono font-bold text-text-primary mt-0.5">
                        {reportModel.simulation.result.baselineMetrics.aggregateOfferedDemandMbps.toFixed(1)} Mbps
                      </p>
                    </div>
                    <div className="rounded border border-border-default bg-surface-canvas p-2.5">
                      <span className="text-[10px] text-text-muted">Delivered Rate</span>
                      <p className="font-mono font-bold text-violet mt-0.5">
                        {reportModel.simulation.result.baselineMetrics.aggregateDeliveredRateMbps.toFixed(1)} Mbps
                      </p>
                    </div>
                    <div className="rounded border border-border-default bg-surface-canvas p-2.5">
                      <span className="text-[10px] text-text-muted">Mean Latency</span>
                      <p className="font-mono font-bold text-text-primary mt-0.5">
                        {reportModel.simulation.result.baselineMetrics.meanReachableLatencyMs !== null
                          ? `${reportModel.simulation.result.baselineMetrics.meanReachableLatencyMs.toFixed(2)} ms`
                          : "—"}
                      </p>
                    </div>
                  </div>

                  <div className="overflow-x-auto rounded border border-border-default">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-surface-raised text-text-secondary">
                        <tr>
                          <th className="px-3 py-2">Endpoints</th>
                          <th className="px-3 py-2">Status</th>
                          <th className="px-3 py-2">Path / Diagnosis</th>
                          <th className="px-3 py-2">Offered</th>
                          <th className="px-3 py-2">Delivered</th>
                          <th className="px-3 py-2">Latency</th>
                          <th className="px-3 py-2">Hops</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border-default">
                        {reportModel.simulation.result.baselineFlows.length === 0 ? (
                          <tr>
                            <td colSpan={7} className="px-3 py-3 text-center text-text-muted italic">
                              No flows evaluated in baseline simulation
                            </td>
                          </tr>
                        ) : (
                          reportModel.simulation.result.baselineFlows.map((f) => {
                            const pathLabel = f.reachable
                              ? f.pathDeviceIds.map((id) => deviceNameMap.get(id) ?? id).join(" → ")
                              : formatUnreachableReason(f.unreachableReason);
                            return (
                              <tr key={f.flowId} className="hover:bg-surface-canvas">
                                <td className="px-3 py-2 text-text-primary">
                                  {reportModel.subnets.find((s) => s.id === f.sourceSubnetId)?.name ?? f.sourceSubnetId} →{" "}
                                  {deviceNameMap.get(f.destinationDeviceId) ?? f.destinationDeviceId}
                                </td>
                                <td className="px-3 py-2 font-semibold whitespace-nowrap">
                                  {f.reachable ? (
                                    <span className="text-status-success">REACHABLE</span>
                                  ) : (
                                    <span className="text-status-error">UNREACHABLE</span>
                                  )}
                                </td>
                                <td className="px-3 py-2 text-[11px] font-mono text-text-secondary">{pathLabel}</td>
                                <td className="px-3 py-2 font-mono">{f.offeredDemandMbps} Mbps</td>
                                <td className="px-3 py-2 font-mono">
                                  {f.deliveredRateMbps !== null ? `${f.deliveredRateMbps.toFixed(1)} Mbps` : "Missing Cap"}
                                </td>
                                <td className="px-3 py-2 font-mono">
                                  {f.latency ? `${f.latency.totalMs.toFixed(2)} ms` : "—"}
                                </td>
                                <td className="px-3 py-2 font-mono">{f.reachable ? f.hopCount : "—"}</td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>

                  {reportModel.simulation.result.scenarios.length > 0 && (
                    <div className="space-y-2 pt-2">
                      <h4 className="text-xs font-semibold text-text-primary">
                        Failure Scenario Evaluations ({reportModel.simulation.result.scenarios.length})
                      </h4>
                      <div className="overflow-x-auto rounded border border-border-default">
                        <table className="w-full text-left text-xs">
                          <thead className="bg-surface-raised text-text-secondary">
                            <tr>
                              <th className="px-3 py-2">Scenario</th>
                              <th className="px-3 py-2">Faults</th>
                              <th className="px-3 py-2">Reachable</th>
                              <th className="px-3 py-2">Delivered</th>
                              <th className="px-3 py-2">Mean Latency</th>
                              <th className="px-3 py-2">Outcome</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-border-default">
                            {reportModel.simulation.result.scenarios.map((scen) => {
                              const total = scen.flowResults.length;
                              const reach = scen.flowResults.filter((fl) => fl.reachable).length;
                              const outcome =
                                total === 0
                                  ? "NO FLOWS EVALUATED"
                                  : reach === total
                                  ? "ALL REACHABLE"
                                  : reach === 0
                                  ? "ALL UNREACHABLE"
                                  : "DEGRADED / PARTIAL";
                              return (
                                <tr key={scen.scenarioId} className="hover:bg-surface-canvas">
                                  <td className="px-3 py-2 font-medium text-text-primary">{scen.name}</td>
                                  <td className="px-3 py-2 font-mono text-text-muted">
                                    {scen.failedDeviceIds.length} dev / {scen.failedLinkIds.length} link
                                  </td>
                                  <td className="px-3 py-2 font-mono">{reach} / {total}</td>
                                  <td className="px-3 py-2 font-mono">
                                    {scen.metrics.aggregateDeliveredRateMbps.toFixed(1)} Mbps
                                  </td>
                                  <td className="px-3 py-2 font-mono">
                                    {scen.metrics.meanReachableLatencyMs !== null
                                      ? `${scen.metrics.meanReachableLatencyMs.toFixed(2)} ms`
                                      : "—"}
                                  </td>
                                  <td className="px-3 py-2 text-[10px] font-semibold">
                                    <span className={reach === total && total > 0 ? "text-status-success" : "text-status-warning"}>
                                      {outcome}
                                    </span>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <p className="mt-4 text-xs italic text-text-muted">Simulation has not been computed for this design.</p>
              )}
            </section>

            {/* SECTION 8: Assumptions & Disclaimers */}
            <section
              id="section-assumptions"
              className="rounded-lg border border-border-strong bg-surface-panel p-6 sm:p-8 shadow-md"
            >
              <h3 className="text-base font-bold text-text-primary">8. Engineering Assumptions & Disclaimers</h3>
              <p className="mt-1 text-xs text-text-secondary">
                Model assumptions and technical parameter constraints applied to calculations.
              </p>

              <div className="mt-4 grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">
                <div className="rounded border border-border-default bg-surface-canvas p-3">
                  <span className="text-text-muted">Electricity Tariff:</span>
                  <p className="font-semibold text-text-primary font-mono">
                    {reportModel.assumptions.cost.electricityTariffPerKwh
                      ? `${formatMoney(reportModel.assumptions.cost.electricityTariffPerKwh)} / kWh`
                      : "Not configured"}
                  </p>
                </div>
                <div className="rounded border border-border-default bg-surface-canvas p-3">
                  <span className="text-text-muted">Power Duty Ratio:</span>
                  <p className="font-semibold text-text-primary">100% Continuous Draw (Fixed)</p>
                </div>
                <div className="rounded border border-border-default bg-surface-canvas p-3">
                  <span className="text-text-muted">Forwarding Delay:</span>
                  <p className="font-semibold text-text-primary">{reportModel.assumptions.simulation.processingDelayMsPerHop} ms per intermediate hop</p>
                </div>
                <div className="rounded border border-border-default bg-surface-canvas p-3">
                  <span className="text-text-muted">Packet Size for Delay:</span>
                  <p className="font-semibold text-text-primary">{reportModel.assumptions.simulation.averagePacketSizeBytes} Bytes MTU</p>
                </div>
              </div>

              <div className="mt-6 border-t border-border-default pt-4">
                <p className="text-[11px] font-bold uppercase tracking-wider text-text-muted">Legal &amp; Fidelity Notices</p>
                <ul className="mt-2 space-y-1.5 text-xs text-text-secondary">
                  {reportModel.disclaimers.map((d, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span className="text-violet">•</span>
                      <span>{d}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </section>
          </div>
        </main>
      </div>

      <AnalysisStatusStrip />
    </div>
  );
}
