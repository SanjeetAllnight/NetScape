import { X, History, Database, Clock, Info } from "lucide-react";
import { useActivityStore, type ActivityCategory } from "@/stores/activityStore";
import { useDesignStore } from "@/stores/designStore";
import { useAnalysisStore } from "@/stores/analysisStore";

interface ActivityCentreModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const CATEGORY_BADGES: Record<ActivityCategory, string> = {
  project: "PROJECT",
  design: "DESIGN",
  topology: "TOPOLOGY",
  addressing: "IPv4",
  analysis: "ANALYSIS",
  delivery: "DELIVER",
};

function formatTime(ts: number): string {
  try {
    return new Date(ts).toLocaleString();
  } catch {
    return String(ts);
  }
}

export function ActivityCentreModal({ isOpen, onClose }: ActivityCentreModalProps) {
  const entries = useActivityStore((s) => s.entries);
  const aggregate = useDesignStore((s) => s.aggregate);
  const records = useAnalysisStore((s) => s.records);

  if (!isOpen) return null;

  const persistedFacts: { label: string; value: string }[] = [];
  if (aggregate) {
    persistedFacts.push({
      label: `Project created (${aggregate.project.name})`,
      value: formatTime(aggregate.project.createdAt),
    });
    persistedFacts.push({
      label: `Design last saved (${aggregate.design.name} Rev ${aggregate.design.revision})`,
      value: formatTime(aggregate.design.updatedAt),
    });
    if (aggregate.design.addressing.lastAllocatedAt !== null) {
      persistedFacts.push({
        label: "IPv4 VLSM allocation saved",
        value: formatTime(aggregate.design.addressing.lastAllocatedAt),
      });
    }
  }
  if (records.cost) {
    persistedFacts.push({
      label: "Cost & TCO estimate computed",
      value: formatTime(records.cost.computedAt),
    });
  }
  if (records.coverage) {
    persistedFacts.push({
      label: "Wireless RF coverage computed",
      value: formatTime(records.coverage.computedAt),
    });
  }
  if (records.simulation) {
    persistedFacts.push({
      label: "Network simulation run",
      value: formatTime(records.simulation.computedAt),
    });
  }

  return (
    <div
      className="fixed inset-0 z-[9998] flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Engineering Activity Centre"
    >
      <div
        className="w-full max-w-lg rounded-xl bg-surface-raised border border-border-strong shadow-2xl overflow-hidden text-xs text-text-primary flex flex-col max-h-[82vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-border-subtle flex items-center justify-between bg-surface-panel/80 shrink-0">
          <div className="flex items-center gap-2 font-semibold text-text-primary">
            <History className="w-4 h-4 text-violet" />
            <span>Engineering Activity Centre</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded text-text-muted hover:text-text-primary hover:bg-surface-elevated"
            aria-label="Close Activity Centre"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="overflow-y-auto p-4 space-y-5">
          {/* Section 1: Persisted Design Facts */}
          <section className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-mono uppercase tracking-wider text-text-muted font-semibold flex items-center gap-1.5">
                <Database className="w-3 h-3 text-violet" />
                Persisted State Timestamps (IndexedDB)
              </span>
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-surface-panel border border-border-subtle text-text-muted font-mono">
                PERSISTED
              </span>
            </div>

            {persistedFacts.length === 0 ? (
              <div className="p-3 rounded-lg border border-dashed border-border-subtle bg-surface-panel/40 text-[11px] text-text-muted">
                No project design is currently open. Open a project to inspect saved timestamps.
              </div>
            ) : (
              <div className="rounded-lg border border-border-subtle bg-surface-panel/40 divide-y divide-border-subtle/50">
                {persistedFacts.map((fact) => (
                  <div
                    key={fact.label}
                    className="px-3 py-2 flex items-center justify-between gap-3 text-[11px]"
                  >
                    <span className="text-text-secondary truncate">{fact.label}</span>
                    <span className="font-mono text-text-primary shrink-0">{fact.value}</span>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Section 2: Current Session Activity */}
          <section className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-mono uppercase tracking-wider text-text-muted font-semibold flex items-center gap-1.5">
                <Clock className="w-3 h-3 text-violet" />
                Current Session Feed ({entries.length})
              </span>
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-violet/10 border border-violet/30 text-violet font-mono">
                SESSION ONLY
              </span>
            </div>

            {entries.length === 0 ? (
              <div className="p-4 rounded-lg border border-dashed border-border-subtle bg-surface-panel/40 text-center space-y-1">
                <p className="text-[11px] text-text-secondary font-medium">
                  No engineering actions recorded yet in this session.
                </p>
                <p className="text-[10px] text-text-muted">
                  Creating projects, editing topology, running analyses, or exporting reports will appear here.
                </p>
              </div>
            ) : (
              <div className="rounded-lg border border-border-subtle bg-surface-panel/40 divide-y divide-border-subtle/50">
                {entries.map((entry) => (
                  <div key={entry.id} className="px-3 py-2.5 flex items-start justify-between gap-3">
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-center gap-2">
                        <span className="text-[9px] font-mono px-1.5 py-0.2 rounded bg-surface-canvas border border-border-subtle text-violet">
                          {CATEGORY_BADGES[entry.category]}
                        </span>
                        <span className="text-xs font-medium text-text-primary truncate">
                          {entry.title}
                        </span>
                      </div>
                      <p className="text-[11px] text-text-muted truncate">{entry.detail}</p>
                    </div>
                    <span className="text-[10px] font-mono text-text-muted shrink-0">
                      {new Date(entry.timestamp).toLocaleTimeString()}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Footer note */}
        <div className="px-4 py-2.5 border-t border-border-subtle bg-surface-panel/60 flex items-center gap-2 text-[10px] text-text-muted shrink-0">
          <Info className="w-3.5 h-3.5 text-violet shrink-0" />
          <span>
            Session events reflect live activity since page load (not stored as an audit database); saved timestamps come directly from IndexedDB.
          </span>
        </div>
      </div>
    </div>
  );
}
