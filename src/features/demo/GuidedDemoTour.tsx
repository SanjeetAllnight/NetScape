import { useNavigate, useParams } from "react-router-dom";
import { Compass, ChevronRight, ChevronLeft, X } from "lucide-react";
import { useEditorStore } from "@/stores/editorStore";
import { useDesignStore } from "@/stores/designStore";

const DEMO_STEPS = [
  {
    title: "1. Geographic Map & Planning Boundary",
    body: "Explore the campus site boundary, physical attenuation walls, placed devices, and metric links. Use the left rail to add devices, draw boundaries, or measure geometric distances.",
    route: "map",
    openCoverage: false,
  },
  {
    title: "2. Logical Network Topology",
    body: "Switch to the logical graph view. Node coordinates are independent of GPS positions—use the mode pills to highlight Connections, Simulation Paths, or Failures.",
    route: "topology",
    openCoverage: false,
  },
  {
    title: "3. IPv4 Addressing & VLSM",
    body: "Review deterministic RFC 1878 subnet allocations, host utilization, and serving-device assignments.",
    route: "addressing",
    openCoverage: false,
  },
  {
    title: "4. Infrastructure Cost Estimation",
    body: "Inspect CAPEX, annual OPEX, and 5-year TCO derived from catalog unit rates, cabling lengths, and power assumptions.",
    route: "cost",
    openCoverage: false,
  },
  {
    title: "5. Wireless RF Coverage",
    body: "Run 2D log-distance RF propagation in a Web Worker to visualize signal strength heatmaps and dead zones.",
    route: "map",
    openCoverage: true,
  },
  {
    title: "6. Network Simulation & Failures",
    body: "Evaluate Dijkstra shortest-path reachability, bottleneck capacity, latency breakdown, and failure scenarios.",
    route: "simulation",
    openCoverage: false,
  },
  {
    title: "7. Design Comparison",
    body: "Duplicate a design to compare structural deltas, cost, coverage, and simulation metrics side-by-side.",
    route: "compare",
    openCoverage: false,
  },
  {
    title: "8. Engineering Report & PDF",
    body: "Preview the 9-section engineering report with live freshness badges and export a client-side A4 PDF offline.",
    route: "report",
    openCoverage: false,
  },
] as const;

export function GuidedDemoTour() {
  const stepIndex = useEditorStore((s) => s.guidedDemoStep);
  const setStepIndex = useEditorStore((s) => s.setGuidedDemoStep);
  const setCoverageOverlay = useEditorStore((s) => s.setCoverageOverlay);
  const aggregate = useDesignStore((s) => s.aggregate);
  const { projectId, designId } = useParams<{ projectId: string; designId: string }>();
  const navigate = useNavigate();

  if (stepIndex === null) return null;
  const step = DEMO_STEPS[stepIndex];
  if (!step) return null;

  const activeProjectId = projectId ?? aggregate?.project.id;
  const activeDesignId = designId ?? aggregate?.design.id;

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
      className="fixed bottom-11 right-4 z-[950] w-80 rounded-xl bg-surface-raised/95 backdrop-blur-md border border-violet/40 shadow-2xl p-4 text-xs space-y-3"
      role="region"
      aria-label="Guided Demo Tour"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2 text-violet font-semibold">
          <Compass className="w-4 h-4 shrink-0" />
          <span>{step.title}</span>
        </div>
        <button
          onClick={() => setStepIndex(null)}
          className="text-text-muted hover:text-text-primary p-0.5 rounded"
          title="Skip Guided Tour"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <p className="text-text-secondary leading-relaxed text-[11px]">{step.body}</p>

      <div className="flex items-center justify-between pt-1 border-t border-border-subtle">
        <span className="font-mono text-[10px] text-text-muted">
          Step {stepIndex + 1} of {DEMO_STEPS.length}
        </span>
        <div className="flex items-center gap-1.5">
          {stepIndex > 0 && (
            <button
              onClick={() => goToStep(stepIndex - 1)}
              className="px-2 py-1 rounded bg-surface-elevated text-text-secondary hover:text-text-primary flex items-center gap-1"
            >
              <ChevronLeft className="w-3 h-3" />
              Back
            </button>
          )}
          {stepIndex < DEMO_STEPS.length - 1 ? (
            <button
              onClick={() => goToStep(stepIndex + 1)}
              className="px-2.5 py-1 rounded bg-violet text-carbon-deep font-semibold hover:bg-violet-hover flex items-center gap-1"
            >
              Next
              <ChevronRight className="w-3 h-3" />
            </button>
          ) : (
            <button
              onClick={() => setStepIndex(null)}
              className="px-2.5 py-1 rounded bg-violet text-carbon-deep font-semibold hover:bg-violet-hover"
            >
              Finish Tour
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
