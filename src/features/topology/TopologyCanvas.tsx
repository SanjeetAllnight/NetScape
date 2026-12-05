import { useEffect, useMemo, useCallback } from "react";
import {
  ReactFlow,
  Controls,
  Background,
  MiniMap,
  useNodesState,
  useEdgesState,
  type Connection,
  type Node,
  type Edge,
  type NodeTypes,
  type OnNodeDrag,
  BackgroundVariant,
} from "@xyflow/react";
import { Loader2 } from "lucide-react";
import { DeviceTopologyNode } from "./DeviceTopologyNode";
import { useDesignStore } from "@/stores/designStore";
import { useEditorStore } from "@/stores/editorStore";
import { useAnalysisStore } from "@/stores/analysisStore";
import { THEME_PALETTES, useThemeStore } from "@/stores/themeStore";
import { getApplicationContainer } from "@/application/container";
import { suggestLogicalPosition } from "@/domain";
import type { DeviceId, LogicalPoint } from "@/contracts/primitives";
import type { Device, Link } from "@/contracts/domain";
import type { AnalysisRecord } from "@/contracts/engines";

export type TopologyHighlightMode = "all" | "connections" | "simulation" | "failures";

const nodeTypes: NodeTypes = {
  deviceNode: DeviceTopologyNode,
};

interface TopologyCanvasProps {
  showControls?: boolean;
  showMiniMap?: boolean;
  highlightMode?: TopologyHighlightMode;
}

export function TopologyCanvas({
  showControls = true,
  showMiniMap = true,
  highlightMode = "all",
}: TopologyCanvasProps) {
  const theme = useThemeStore((s) => s.theme);
  const palette = THEME_PALETTES[theme];
  const aggregate = useDesignStore((s) => s.aggregate);
  const selectedEntity = useEditorStore((s) => s.selectedEntity);
  const setSelectedEntity = useEditorStore((s) => s.setSelectedEntity);
  const simRecord = useAnalysisStore(
    (s) => s.records.simulation as Extract<AnalysisRecord, { type: "simulation" }> | null
  );

  const highlightSets = useMemo(() => {
    const activeNodes = new Set<string>();
    const activeLinks = new Set<string>();
    const failedNodes = new Set<string>();
    const failedLinks = new Set<string>();

    if (highlightMode === "connections" && selectedEntity?.type === "device" && aggregate) {
      activeNodes.add(selectedEntity.id);
      for (const link of Object.values(aggregate.linksById) as Link[]) {
        if (link.sourceDeviceId === selectedEntity.id || link.targetDeviceId === selectedEntity.id) {
          activeLinks.add(link.id);
          activeNodes.add(link.sourceDeviceId);
          activeNodes.add(link.targetDeviceId);
        }
      }
    } else if (highlightMode === "simulation" && simRecord) {
      for (const fl of simRecord.result.baselineFlows) {
        if (fl.reachable) {
          fl.pathDeviceIds.forEach((id) => activeNodes.add(id));
          fl.pathLinkIds.forEach((id) => activeLinks.add(id));
        }
      }
    } else if (highlightMode === "failures" && aggregate) {
      for (const sc of aggregate.design.simulationSetup.failureScenarios) {
        sc.failedDeviceIds.forEach((id) => failedNodes.add(id));
        sc.failedLinkIds.forEach((id) => failedLinks.add(id));
      }
    }
    return { activeNodes, activeLinks, failedNodes, failedLinks };
  }, [highlightMode, selectedEntity, aggregate, simRecord]);

  // Compute React Flow nodes from aggregate devices
  const initialNodes: Node[] = useMemo(() => {
    if (!aggregate) return [];

    const devices = Object.values(aggregate.devicesById) as Device[];
    return devices.map((dev, index) => {
      const savedPos = aggregate.design.logicalLayout[dev.id];
      const pos = savedPos ? { x: savedPos.x, y: savedPos.y } : suggestLogicalPosition(index);
      const isDimmed =
        (highlightMode === "connections" && selectedEntity?.type === "device" && !highlightSets.activeNodes.has(dev.id)) ||
        (highlightMode === "simulation" && highlightSets.activeNodes.size > 0 && !highlightSets.activeNodes.has(dev.id));
      const isFailed = highlightMode === "failures" && highlightSets.failedNodes.has(dev.id);

      return {
        id: dev.id,
        type: "deviceNode",
        position: { x: pos.x, y: pos.y },
        data: {
          deviceId: dev.id,
          name: dev.name,
          type: dev.type,
          hostname: dev.hostname,
        },
        style: {
          opacity: isDimmed ? 0.3 : 1,
          outline: isFailed ? `2px solid ${palette.statusErrorHex}` : undefined,
          borderRadius: isFailed ? "8px" : undefined,
        },
        selected: selectedEntity?.type === "device" && selectedEntity.id === dev.id,
      };
    });
  }, [aggregate, selectedEntity, highlightMode, highlightSets, palette.statusErrorHex]);

  // Compute React Flow edges from aggregate links
  const initialEdges: Edge[] = useMemo(() => {
    if (!aggregate) return [];

    const links = Object.values(aggregate.linksById) as Link[];
    return links.map((link) => {
      const isSelected = selectedEntity?.type === "link" && selectedEntity.id === link.id;
      const isSimHighlighted = highlightMode === "simulation" && highlightSets.activeLinks.has(link.id);
      const isConnHighlighted = highlightMode === "connections" && highlightSets.activeLinks.has(link.id);
      const isFailed = highlightMode === "failures" && highlightSets.failedLinks.has(link.id);
      const isDimmed =
        (highlightMode === "connections" && selectedEntity?.type === "device" && !isConnHighlighted) ||
        (highlightMode === "simulation" && highlightSets.activeLinks.size > 0 && !isSimHighlighted);

      let stroke = palette.statusInfoHex; // copper (sky)
      if (link.medium === "fiber") stroke = palette.statusFiberHex; // fiber (amber)
      if (link.medium === "wireless") stroke = palette.statusSuccessHex; // wireless (emerald)
      if (isFailed) stroke = palette.statusErrorHex;
      else if (isSelected || isSimHighlighted || isConnHighlighted) stroke = palette.accentHex;

      return {
        id: link.id,
        source: link.sourceDeviceId,
        target: link.targetDeviceId,
        animated: link.medium === "wireless" || isSimHighlighted,
        selected: isSelected,
        label: isFailed ? `${link.medium} (FAILED)` : isSelected ? `${link.medium} (Selected)` : link.medium,
        labelStyle: { fill: palette.textPrimaryHex, fontSize: 10, fontFamily: "monospace" },
        labelBgStyle: { fill: palette.surfaceHex, fillOpacity: 0.95, stroke: palette.borderStrongHex },
        labelBgPadding: [6, 3] as [number, number],
        labelBgBorderRadius: 4,
        style: {
          stroke,
          strokeWidth: isSelected || isSimHighlighted || isFailed ? 3.5 : 2,
          opacity: isDimmed ? 0.2 : 1,
          strokeDasharray: isFailed ? "5, 5" : undefined,
        },
      };
    });
  }, [aggregate, selectedEntity, highlightMode, highlightSets, palette]);

  const [nodes, setNodes, onNodesChange] = useNodesState(initialNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(initialEdges);

  // Sync state when aggregate changes
  useEffect(() => {
    setNodes(initialNodes);
  }, [initialNodes, setNodes]);

  useEffect(() => {
    setEdges(initialEdges);
  }, [initialEdges, setEdges]);

  // Commit layout update when a node drag stops
  const handleNodeDragStop: OnNodeDrag = useCallback(
    (_event, node) => {
      if (!aggregate) return;

      const deviceId = node.id as DeviceId;
      const currentLayout = aggregate.design.logicalLayout;

      const updatedLayout: Record<DeviceId, LogicalPoint> = {
        ...currentLayout,
        [deviceId]: {
          coordinateSpace: "logical",
          x: Math.round(node.position.x),
          y: Math.round(node.position.y),
        },
      };

      const container = getApplicationContainer();
      container.designSession.dispatch({
        type: "layout/set",
        positions: updatedLayout,
      });
    },
    [aggregate]
  );

  // Connect edge gesture -> creates link via same link/add domain command
  const handleConnect = useCallback(
    (connection: Connection) => {
      if (!connection.source || !connection.target) return;
      if (connection.source === connection.target) return;

      const container = getApplicationContainer();
      container.designSession.dispatch({
        type: "link/add",
        sourceDeviceId: connection.source as DeviceId,
        targetDeviceId: connection.target as DeviceId,
        medium: "copper",
      });
    },
    []
  );

  const handleNodeClick = useCallback(
    (_: React.MouseEvent, node: Node) => {
      setSelectedEntity({ type: "device", id: node.id });
    },
    [setSelectedEntity]
  );

  const handleEdgeClick = useCallback(
    (_: React.MouseEvent, edge: Edge) => {
      setSelectedEntity({ type: "link", id: edge.id });
    },
    [setSelectedEntity]
  );

  const handlePaneClick = useCallback(() => {
    setSelectedEntity(null);
  }, [setSelectedEntity]);

  if (!aggregate) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center text-text-muted bg-surface-canvas">
        <Loader2 className="w-8 h-8 animate-spin text-violet mb-3" />
        <span className="text-xs">Loading topology canvas...</span>
      </div>
    );
  }

  return (
    <div className="w-full h-full relative">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onNodeDragStop={handleNodeDragStop}
        onConnect={handleConnect}
        onNodeClick={handleNodeClick}
        onEdgeClick={handleEdgeClick}
        onPaneClick={handlePaneClick}
        fitView
        minZoom={0.2}
        maxZoom={2.5}
        className="bg-surface-canvas"
      >
        <Background variant={BackgroundVariant.Dots} gap={24} size={1} color={palette.borderSubtleHex} />
        {showControls && (
          <Controls className="!bg-surface-raised !border-border-strong !shadow-md !rounded-lg text-text-primary" />
        )}
        {showMiniMap && (
          <MiniMap
            className="!bg-surface-raised !border-border-strong !rounded-xl !overflow-hidden !shadow-md"
            nodeColor={palette.accentHex}
            maskColor={palette.isDark ? "rgba(11, 11, 16, 0.75)" : "rgba(237, 251, 243, 0.75)"}
          />
        )}
      </ReactFlow>
    </div>
  );
}
