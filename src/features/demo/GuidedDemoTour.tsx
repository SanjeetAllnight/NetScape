import { useEffect, useState } from "react";
import { useNavigate, useParams, useLocation } from "react-router-dom";
import {
  Compass,
  ChevronRight,
  ChevronLeft,
  RotateCcw,
  X,
  CheckCircle2,
  AlertCircle,
  Target,
} from "lucide-react";
import { useEditorStore } from "@/stores/editorStore";
import { useDesignStore } from "@/stores/designStore";
import { useAnalysisStore, type AnalysisStatus } from "@/stores/analysisStore";
import { getApplicationContainer } from "@/application/container";
import type { DesignAggregate } from "@/contracts/domain";
import type { ProjectId } from "@/contracts/primitives";

interface StepCheckContext {
  aggregate: DesignAggregate | null;
  costStatus: AnalysisStatus;
  coverageStatus: AnalysisStatus;
  simulationStatus: AnalysisStatus;
  designCount: number;
  pathname: string;
}

interface DemoStep {
  id: string;
  title: string;
  why: string;
  targetUi: string;
  body: string;
  route: "map" | "topology" | "addressing" | "cost" | "simulation" | "compare" | "report";
  openCoverage: boolean;
  inspectState: (ctx: StepCheckContext) => { ready: boolean; label: string };
}

const DEMO_STEPS: DemoStep[] = [
  {
    id: "project",
    title: "1. Isolated Demo Project",
    why: "Separates demonstration fixtures cleanly from your own network projects.",
    targetUi: "Top breadcrumb bar & baseline switcher",
    body: "This walkthrough opens an isolated DEMO project in IndexedDB. Exiting or skipping at any time never deletes or alters your own workspace projects.",
    route: "map",
    openCoverage: false,
    inspectState: ({ aggregate }) =>
      aggregate?.project.name.startsWith("DEMO:")
        ? { ready: true, label: `Verified: ${aggregate.project.name}` }
        : aggregate
        ? { ready: true, label: `Active project: ${aggregate.project.name}` }
        : { ready: false, label: "Waiting for project context to load" },
  },
  {
    id: "map",
    title: "2. Geographical Map & Site Boundary",
    why: "Anchors real-world metric distances, RF grid bounds, and cable length calculations.",
    targetUi: "Map canvas & left Authoring Tool Rail",
    body: "Inspect the campus planning boundary, concrete/drywall obstacles, and metric scale. You can toggle overlays or measure straight-line geometric distance using the Ruler tool.",
    route: "map",
    openCoverage: false,
    inspectState: ({ aggregate }) =>
      aggregate?.region.boundary
        ? { ready: true, label: "Site boundary & coordinate frame present" }
        : { ready: false, label: "Draw a boundary polygon using the Boundary tool" },
  },
  {
    id: "devices",
    title: "3. Placing & Inspecting Network Devices",
    why: "Defines routers, core/access switches, APs, servers, and physical copper/fiber links.",
    targetUi: "Left tool rail device icons & right Inspector panel",
    body: "Click any placed router, switch, AP, or server on the map to inspect catalog specifications, port counts, and coordinates, or add devices and links from the left rail.",
    route: "map",
    openCoverage: false,
    inspectState: ({ aggregate }) => {
      const devCount = Object.keys(aggregate?.devicesById ?? {}).length;
      const linkCount = Object.keys(aggregate?.linksById ?? {}).length;
      return devCount > 0
        ? { ready: true, label: `Observed ${devCount} devices, ${linkCount} links` }
        : { ready: false, label: "No devices placed yet on canvas" };
    },
  },
  {
    id: "topology",
    title: "4. Logical Network Topology",
    why: "Separates schematic switching/routing layout from physical GPS placement.",
    targetUi: "Topology node-link canvas & mode pills",
    body: "Rearrange logical nodes without affecting physical coordinates or cable lengths, and switch highlight modes between All, Connections, Sim Path, and Failures.",
    route: "topology",
    openCoverage: false,
    inspectState: ({ aggregate, pathname }) => {
      const linkCount = Object.keys(aggregate?.linksById ?? {}).length;
      if (!pathname.includes("/topology")) {
        return { ready: false, label: "Navigate to Topology view to inspect graph" };
      }
      return linkCount > 0
        ? { ready: true, label: `Logical graph synced (${linkCount} interconnects)` }
        : { ready: false, label: "Connect devices to visualize topology edges" };
    },
  },
  {
    id: "addressing",
    title: "5. IPv4 Addressing & VLSM Plan",
    why: "Allocates deterministic RFC 1878 blocks sized for each subnet and gateway device.",
    targetUi: "Parent CIDR input & Allocate Addresses action",
    body: "Review subnet host requirements, serving switches/routers, allocated CIDR blocks, and address wastage.",
    route: "addressing",
    openCoverage: false,
    inspectState: ({ aggregate }) => {
      const subCount = Object.keys(aggregate?.subnetsById ?? {}).length;
      const status = aggregate?.design.addressing.allocationStatus;
      return subCount > 0 && status === "current"
        ? { ready: true, label: `VLSM current for ${subCount} subnet(s)` }
        : subCount > 0
        ? { ready: false, label: `Subnets present (${subCount}), allocation ${status ?? "unallocated"}` }
        : { ready: false, label: "Define subnets in Addressing to allocate CIDRs" };
    },
  },
  {
    id: "cost",
    title: "6. Infrastructure Cost & TCO",
    why: "Quantifies hardware CAPEX, annual energy OPEX, cabling, and multi-year TCO.",
    targetUi: "Calculate Cost button & itemized BOM table",
    body: "Inspect itemized unit costs and power estimates. Unknown catalog unit rates stay flagged as partial rather than defaulting to ₹0.",
    route: "cost",
    openCoverage: false,
    inspectState: ({ costStatus }) => {
      if (costStatus === "fresh") return { ready: true, label: "Cost calculation up to date" };
      if (costStatus === "stale") return { ready: false, label: "Cost out of date — click Calculate to refresh" };
      return { ready: false, label: "Cost not yet calculated" };
    },
  },
  {
    id: "coverage",
    title: "7. Wireless RF Coverage Analysis",
    why: "Detects weak signal corridors and dead zones behind attenuation obstacles.",
    targetUi: "Right Coverage Inspector dock & Compute button",
    body: "Execute 2D log-distance path loss calculation inside a Web Worker and overlay the heatmap onto the site map.",
    route: "map",
    openCoverage: true,
    inspectState: ({ coverageStatus }) => {
      if (coverageStatus === "fresh") return { ready: true, label: "Coverage heatmap up to date" };
      if (coverageStatus === "stale") return { ready: false, label: "Coverage out of date — recompute in dock" };
      return { ready: false, label: "Coverage not yet computed" };
    },
  },
  {
    id: "simulation",
    title: "8. Network Simulation & Failure Scenarios",
    why: "Verifies Dijkstra SPF reachability, bottleneck throughput, latency, and switch failover.",
    targetUi: "Run Simulation button & Failure Scenario tabs",
    body: "Compare Baseline Normal routing against custom switch or link failure scenarios to locate single points of failure.",
    route: "simulation",
    openCoverage: false,
    inspectState: ({ simulationStatus }) => {
      if (simulationStatus === "fresh") return { ready: true, label: "Simulation results up to date" };
      if (simulationStatus === "stale") return { ready: false, label: "Simulation out of date — re-run required" };
      return { ready: false, label: "Simulation not yet run" };
    },
  },
  {
    id: "compare",
    title: "9. Design Comparison & Trade-Offs",
    why: "Evaluates CAPEX, coverage, and resilience deltas before committing to a design.",
    targetUi: "Design A / B selectors & Metric Comparison tables",
    body: "Duplicate the baseline to test alternative AP counts or redundant links side by side. Comparison clearly flags any stale metrics.",
    route: "compare",
    openCoverage: false,
    inspectState: ({ designCount }) =>
      designCount > 1
        ? { ready: true, label: `${designCount} designs available for comparison` }
        : { ready: false, label: "Only 1 design present — use Duplicate Design to compare" },
  },
  {
    id: "report",
    title: "10. Engineering Report & PDF Export",
    why: "Packages inventory, figures, addressing, cost, coverage, and simulation for stakeholders.",
    targetUi: "Download PDF button & Section Contents rail",
    body: "Review the 9-section report preview and generate a client-side A4 PDF completely offline.",
    route: "report",
    openCoverage: false,
    inspectState: ({ pathname }) =>
      pathname.includes("/report")
        ? { ready: true, label: "Report preview active — PDF export ready" }
        : { ready: false, label: "Advance to Report view to generate PDF" },
  },
];

export function GuidedDemoTour() {
  const stepIndex = useEditorStore((s) => s.guidedDemoStep);
  const setStepIndex = useEditorStore((s) => s.setGuidedDemoStep);
  const setCoverageOverlay = useEditorStore((s) => s.setCoverageOverlay);
  const aggregate = useDesignStore((s) => s.aggregate);
  const costStatus = useAnalysisStore((s) => s.status.cost);
  const coverageStatus = useAnalysisStore((s) => s.status.coverage);
  const simulationStatus = useAnalysisStore((s) => s.status.simulation);

  const { projectId, designId } = useParams<{ projectId: string; designId: string }>();
  const location = useLocation();
  const navigate = useNavigate();

  const [designCount, setDesignCount] = useState<number>(1);
  const activeProjectId = projectId ?? aggregate?.project.id;
  const activeDesignId = designId ?? aggregate?.design.id;

  useEffect(() => {
    if (stepIndex === null || !activeProjectId) return;
    let active = true;
    getApplicationContainer()
      .projectService.listDesigns(activeProjectId as ProjectId)
      .then((list) => {
        if (active) setDesignCount(list.length);
      })
      .catch(() => {
        if (active) setDesignCount(1);
      });
    return () => {
      active = false;
    };
  }, [stepIndex, activeProjectId, aggregate?.design.id]);

  if (stepIndex === null) return null;
  const step = DEMO_STEPS[stepIndex];
  if (!step) return null;

  const statusInfo = step.inspectState({
    aggregate,
    costStatus,
    coverageStatus,
    simulationStatus,
    designCount,
    pathname: location.pathname,
  });

  const goToStep = (nextIdx: number) => {
    const target = DEMO_STEPS[nextIdx];
    if (!target) return;
    setStepIndex(nextIdx);
    setCoverageOverlay({ isDockOpen: target.openCoverage, visible: true });
    if (activeProjectId && activeDesignId) {
      if (target.route === "compare") {
        navigate(`/projects/${activeProjectId}/compare?a=${activeDesignId}`);
      } else {
        navigate(`/projects/${activeProjectId}/designs/${activeDesignId}/${target.route}`);
      }
    }
  };

  return (
    <div
      className="fixed bottom-11 right-4 z-[1100] w-80 sm:w-96 max-w-[calc(100vw-2rem)] rounded-xl bg-surface-raised/95 backdrop-blur-md border border-violet/40 shadow-2xl p-4 text-xs space-y-2.5"
      role="region"
      aria-label="Guided Demo Tour"
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2 text-violet font-semibold">
          <Compass className="w-4 h-4 shrink-0" />
          <span>{step.title}</span>
        </div>
        <button
          type="button"
          onClick={() => setStepIndex(null)}
          className="text-text-muted hover:text-text-primary p-0.5 rounded"
          title="Exit Guided Tour"
          aria-label="Exit Guided Tour"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Why it matters + Body */}
      <p className="text-[11px] font-medium text-text-primary">{step.why}</p>
      <p className="text-text-secondary leading-relaxed text-[11px]">{step.body}</p>

      {/* Target UI + Observed State Verification */}
      <div className="p-2 rounded-lg bg-surface-panel/70 border border-border-subtle space-y-1 text-[10px]">
        <div className="flex items-center gap-1.5 text-text-muted">
          <Target className="w-3 h-3 text-violet shrink-0" />
          <span className="truncate">UI Target: {step.targetUi}</span>
        </div>
        <div className="flex items-center gap-1.5">
          {statusInfo.ready ? (
            <CheckCircle2 className="w-3 h-3 text-status-success shrink-0" />
          ) : (
            <AlertCircle className="w-3 h-3 text-status-warning shrink-0" />
          )}
          <span className={statusInfo.ready ? "text-status-success font-medium" : "text-status-warning font-medium"}>
            {statusInfo.label}
          </span>
        </div>
      </div>

      {/* Footer Navigation */}
      <div className="flex items-center justify-between pt-1.5 border-t border-border-subtle">
        <div className="flex items-center gap-2">
          <span className="font-mono text-[10px] text-text-muted">
            Step {stepIndex + 1} / {DEMO_STEPS.length}
          </span>
          {stepIndex > 0 && (
            <button
              type="button"
              onClick={() => goToStep(0)}
              title="Restart Walkthrough"
              className="px-1.5 py-0.5 rounded text-[10px] text-text-muted hover:text-text-primary hover:bg-surface-elevated flex items-center gap-1"
            >
              <RotateCcw className="w-2.5 h-2.5" />
              Restart
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {stepIndex > 0 && (
            <button
              type="button"
              onClick={() => goToStep(stepIndex - 1)}
              className="px-2 py-1 rounded bg-surface-elevated text-text-secondary hover:text-text-primary flex items-center gap-1"
            >
              <ChevronLeft className="w-3 h-3" />
              Previous
            </button>
          )}
          <button
            type="button"
            onClick={() => setStepIndex(null)}
            className="px-2 py-1 rounded text-text-muted hover:text-text-primary"
          >
            Skip
          </button>
          {stepIndex < DEMO_STEPS.length - 1 ? (
            <button
              type="button"
              onClick={() => goToStep(stepIndex + 1)}
              className="px-2.5 py-1 rounded bg-violet text-carbon-deep font-semibold hover:bg-violet-hover flex items-center gap-1"
            >
              Next
              <ChevronRight className="w-3 h-3" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setStepIndex(null)}
              className="px-2.5 py-1 rounded bg-violet text-carbon-deep font-semibold hover:bg-violet-hover"
            >
              Exit Tour
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
