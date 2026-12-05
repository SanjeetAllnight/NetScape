/**
 * Application-layer Session Activity Tracker.
 * Subscribes to verified DesignSession lifecycle events and genuine
 * in-session analysis execution transitions without inventing events or timestamps.
 */

import type { DefaultDesignSession } from "@/application/session";
import type { AnalysisType } from "@/contracts/enums";
import { useAnalysisStore } from "@/stores/analysisStore";
import { useActivityStore } from "@/stores/activityStore";

const ANALYSIS_LABELS: Record<AnalysisType, string> = {
  cost: "Cost & TCO analysis",
  coverage: "Wireless RF coverage",
  simulation: "Network simulation",
};

export function attachActivityTracker(designSession: DefaultDesignSession): () => void {
  let prevAllocatedAt: number | null = null;
  let prevSimSetupSerialized: string | null = null;

  const offOpened = designSession.on("opened", ({ designId }) => {
    const agg = designSession.getAggregate();
    prevAllocatedAt = agg?.design.addressing.lastAllocatedAt ?? null;
    prevSimSetupSerialized = agg ? JSON.stringify(agg.design.simulationSetup) : null;

    useActivityStore.getState().recordEvent({
      category: "project",
      title: "Opened design session",
      detail: agg ? `${agg.project.name} — ${agg.design.name}` : `Design ${designId}`,
    });
  });

  const offCommitted = designSession.on("committed", ({ changeSet }) => {
    const nextSimSerialized = JSON.stringify(changeSet.design.simulationSetup);
    const allocChanged =
      changeSet.design.addressing.lastAllocatedAt !== null &&
      changeSet.design.addressing.lastAllocatedAt !== prevAllocatedAt;
    prevAllocatedAt = changeSet.design.addressing.lastAllocatedAt;

    const simChanged =
      prevSimSetupSerialized !== null && nextSimSerialized !== prevSimSetupSerialized;
    prevSimSetupSerialized = nextSimSerialized;

    const parts: string[] = [];
    if (changeSet.upsertDevices.length > 0) parts.push(`+${changeSet.upsertDevices.length} device update(s)`);
    if (changeSet.deleteDeviceIds.length > 0) parts.push(`-${changeSet.deleteDeviceIds.length} device(s)`);
    if (changeSet.upsertLinks.length > 0) parts.push(`+${changeSet.upsertLinks.length} link update(s)`);
    if (changeSet.deleteLinkIds.length > 0) parts.push(`-${changeSet.deleteLinkIds.length} link(s)`);
    if (changeSet.upsertSubnets.length > 0) parts.push(`+${changeSet.upsertSubnets.length} subnet(s)`);
    if (changeSet.deleteSubnetIds.length > 0) parts.push(`-${changeSet.deleteSubnetIds.length} subnet(s)`);
    if (changeSet.upsertObstacles.length > 0) parts.push(`+${changeSet.upsertObstacles.length} obstacle(s)`);
    if (changeSet.deleteObstacleIds.length > 0) parts.push(`-${changeSet.deleteObstacleIds.length} obstacle(s)`);
    if (changeSet.region) parts.push("updated site boundary / region");

    let category: "design" | "topology" | "addressing" = "design";
    let title = "Saved design change";

    if (allocChanged) {
      category = "addressing";
      title = "Applied IPv4 VLSM allocation";
    } else if (simChanged) {
      category = "design";
      title = "Updated simulation setup";
    } else if (changeSet.upsertLinks.length > 0 || changeSet.deleteLinkIds.length > 0) {
      category = "topology";
      title = "Modified network links";
    } else if (changeSet.upsertDevices.length > 0 || changeSet.deleteDeviceIds.length > 0) {
      category = "design";
      title = changeSet.deleteDeviceIds.length > 0 ? "Removed device" : "Updated device inventory";
    } else if (changeSet.upsertSubnets.length > 0 || changeSet.deleteSubnetIds.length > 0) {
      category = "addressing";
      title = "Updated subnet requirements";
    } else if (changeSet.region) {
      category = "design";
      title = "Updated site boundary";
    } else if (changeSet.upsertObstacles.length > 0 || changeSet.deleteObstacleIds.length > 0) {
      category = "design";
      title = "Updated RF obstacles";
    }

    useActivityStore.getState().recordEvent({
      category,
      title,
      detail:
        parts.length > 0
          ? `${changeSet.design.name}: ${parts.join(", ")}`
          : `${changeSet.design.name} (Revision ${changeSet.design.revision})`,
    });
  });

  const offAnalysis = useAnalysisStore.subscribe((state, prevState) => {
    const types: AnalysisType[] = ["cost", "coverage", "simulation"];
    for (const type of types) {
      if (prevState.status[type] === "computing" && state.status[type] === "fresh") {
        const rec = state.records[type];
        useActivityStore.getState().recordEvent({
          category: "analysis",
          title: `${ANALYSIS_LABELS[type]} completed`,
          detail: rec ? `Computed at ${new Date(rec.computedAt).toLocaleTimeString()}` : "Analysis up to date",
          timestamp: rec?.computedAt,
        });
      } else if (prevState.status[type] === "computing" && state.status[type] === "error") {
        useActivityStore.getState().recordEvent({
          category: "analysis",
          title: `${ANALYSIS_LABELS[type]} failed`,
          detail: state.errors[type] ?? "Execution stopped before completion",
        });
      }
    }
  });

  return () => {
    offOpened();
    offCommitted();
    offAnalysis();
  };
}
