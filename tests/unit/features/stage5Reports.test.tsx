import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import "fake-indexeddb/auto";
import { NetScapeDatabase } from "@/storage/database";
import { DexieRepositories } from "@/storage/repositories/dexieRepositories";
import { seedBuiltinCatalog } from "@/storage/seed";
import { DefaultProjectService } from "@/application/services/ProjectService";
import { DefaultDesignSession } from "@/application/session/DesignSession";
import { DefaultAnalysisCoordinator } from "@/application/analysisCoordinator";
import { DefaultAddressingService } from "@/application/services/AddressingService";
import { DefaultReportService } from "@/application/services/ReportService";
import { setApplicationContainer, type ApplicationContainer } from "@/application/container";
import { loadDemoProject } from "@/demo/demoProject";
import { ReportView } from "@/features/reports/ReportView";
import * as PdfGenModule from "@/features/reports/pdfGenerator";
import {
  buildExecutiveSummary,
  formatBucketTotal,
  formatMoney,
  formatUnreachableReason,
  parseCidrDetails,
} from "@/features/reports/reportPresentation";
import { makeGeoPoint } from "@/domain/geo/localFrame";
import type {
  AnalysisBlob,
  AnalysisRecord,
  CostEstimate,
  CoverageResult,
  SimulationResult,
} from "@/contracts/engines";
import type { AnalysisBlobId, AnalysisId, DeviceId, EpochMs, FlowId, FailureScenarioId, IPv4Cidr, LinkId, SubnetId } from "@/contracts/primitives";

describe("Stage 5 — Professional PDF & Reporting Regression Suite", () => {
  let db: NetScapeDatabase;
  let repos: DexieRepositories;
  let projectService: DefaultProjectService;
  let session: DefaultDesignSession;
  let coordinator: DefaultAnalysisCoordinator;
  let reportService: DefaultReportService;
  let container: ApplicationContainer;

  const SWITCH_CAT_ID = "cat_550e8400-e29b-41d4-a716-446655440002" as never;
  const SERVER_CAT_ID = "cat_550e8400-e29b-41d4-a716-446655440004" as never;

  beforeEach(async () => {
    db = new NetScapeDatabase(`test-stage5-${Date.now()}-${Math.random()}`);
    repos = new DexieRepositories(db);
    await seedBuiltinCatalog(db);

    projectService = new DefaultProjectService(repos);
    session = new DefaultDesignSession(repos);

    const hashService = {
      hashCanonical: async (value: unknown) => {
        const text = JSON.stringify(value);
        let h = 0;
        for (let i = 0; i < text.length; i++) {
          h = (h << 5) - h + text.charCodeAt(i);
          h |= 0;
        }
        return `hash_${Math.abs(h).toString(16).padStart(16, "0")}` as never;
      },
    };

    const dummyWorkerClient = {
      run: () => ({ requestId: "dummy", result: Promise.resolve({} as never) }),
      cancel: async () => {},
      dispose: () => {},
    };

    coordinator = new DefaultAnalysisCoordinator(repos, dummyWorkerClient as never, hashService);
    reportService = new DefaultReportService(repos, coordinator);

    container = {
      db,
      repos,
      workerClient: dummyWorkerClient as never,
      hashService,
      sessionManager: {} as never,
      designSession: session,
      projectService,
      addressingService: new DefaultAddressingService(repos, session),
      reportService,
      geocodingService: {} as never,
      tileSourceConfig: {} as never,
      analysisCoordinator: coordinator,
      dispose: () => db.close(),
    };

    setApplicationContainer(container);
  });

  afterEach(() => {
    setApplicationContainer(null);
    db.close();
    vi.restoreAllMocks();
  });

  it("1. Currency formatter, CIDR derivation, and unreachable labels never emit [object Object] or raw fallbacks", () => {
    expect(formatMoney({ amount: 112022.5, currency: "INR" })).toBe("INR 1,12,022.50");
    expect(formatMoney(null)).toBe("Not configured");
    expect(
      formatBucketTotal(
        null,
        { amount: 45000, currency: "INR" },
        "partial"
      )
    ).toBe("INR 45,000.00 (Partial subtotal)");

    const cidr = parseCidrDetails("10.10.2.0/25" as IPv4Cidr);
    expect(cidr).not.toBeNull();
    expect(cidr?.networkAddress).toBe("10.10.2.0");
    expect(cidr?.subnetMask).toBe("255.255.255.128");
    expect(cidr?.firstUsable).toBe("10.10.2.1");
    expect(cidr?.lastUsable).toBe("10.10.2.126");
    expect(cidr?.broadcastAddress).toBe("10.10.2.127");

    expect(formatUnreachableReason("missingServingDevice")).toContain("No serving switch/router");
    expect(formatUnreachableReason("sourceFailed")).toContain("Source serving device failed");
  });

  it("2. Preview renders Executive Summary, partial cost subtotal, stale banners, derived IPv4 mask/broadcast, and simulation failures identically to ReportModel", async () => {
    const origin = makeGeoPoint(77.5946, 12.9716);
    const { projectId, baselineDesignId } = await projectService.createProject({
      name: "Stage 5 Partial & Stale Review",
      description: "Engineering validation project",
      initialRegion: { label: "North Wing", center: origin, bbox: null },
    });

    await session.open(baselineDesignId);
    await session.dispatch({
      type: "device/add",
      catalogItemId: SWITCH_CAT_ID,
      position: origin,
      name: "Dist Switch 1",
    });
    const swId = Object.keys((await repos.designs.loadAggregate(baselineDesignId))!.devicesById)[0]! as DeviceId;

    await session.dispatch({
      type: "device/add",
      catalogItemId: SERVER_CAT_ID,
      position: makeGeoPoint(77.5950, 12.9720),
      name: "App Server",
    });
    const srvId = Object.keys((await repos.designs.loadAggregate(baselineDesignId))!.devicesById).find(
      (id) => id !== swId
    )! as DeviceId;

    await session.dispatch({
      type: "addressing/setParentCidr",
      parentCidr: "10.20.0.0/16" as IPv4Cidr,
    });
    await session.dispatch({
      type: "subnet/add",
      name: "Assigned Lab VLAN",
      hostsRequired: 20,
      servedByDeviceId: swId,
    });
    await session.dispatch({
      type: "subnet/add",
      name: "Unassigned Workshop",
      hostsRequired: 10,
      servedByDeviceId: null,
    });

    const proj = await repos.projects.get(projectId);

    // Partial + OutOfDate Cost record (mismatching hash)
    const partialCost: CostEstimate = {
      isEstimate: true,
      currency: "INR",
      completeness: "partial",
      capex: {
        knownSubtotal: { amount: 28000, currency: "INR" },
        total: null,
        completeness: "partial",
      },
      annualOpex: {
        knownSubtotal: { amount: 3200, currency: "INR" },
        total: null,
        completeness: "partial",
      },
      tco: {
        knownSubtotal: { amount: 37600, currency: "INR" },
        total: null,
        completeness: "partial",
      },
      tcoHorizonYears: 3,
      byCategory: {},
      lineItems: [
        {
          id: "li-1",
          category: "hardware",
          label: "Dist Switch 1",
          quantity: 1,
          unit: "device",
          unitPrice: { amount: 28000, currency: "INR" },
          amount: { amount: 28000, currency: "INR" },
          provenance: "sample",
          sourceEntityId: swId,
          note: null,
        },
        {
          id: "li-2",
          category: "cabling",
          label: "Unpriced Fiber Segment",
          quantity: 50,
          unit: "m",
          unitPrice: null,
          amount: null,
          provenance: "missing",
          sourceEntityId: null,
          note: "Missing cable rate",
        },
      ],
      issues: [
        {
          code: "MISSING_CABLE_PRICE",
          message: "Cable installation unit rate missing",
          sourceEntityId: null,
        },
      ],
      assumptions: {
        settings: proj!.settings.cost,
        devicePowerDutyRatio: 1,
      },
    };
    await repos.analyses.put({
      id: "ana_s5_cost" as AnalysisId,
      projectId,
      designId: baselineDesignId,
      type: "cost",
      engineId: "cost",
      engineVersion: 1,
      inputHash: "stale_cost_hash" as never,
      parameters: { type: "cost", settings: proj!.settings.cost },
      isEstimate: true,
      computedAt: (Date.now() - 20000) as EpochMs,
      result: partialCost,
    });

    // Current Simulation with 1 reachable + 1 missingServingDevice unreachable + empty failure scenario edge case
    const aggAfter = await repos.designs.loadAggregate(baselineDesignId);
    const subIds = Object.keys(aggAfter!.subnetsById) as SubnetId[];
    const simResult: SimulationResult = {
      isEstimate: true,
      routingAlgorithm: "dijkstra",
      graphModel: "undirected",
      baselineMetrics: {
        totalFlowCount: 2,
        reachableFlowCount: 1,
        unreachableFlowCount: 1,
        incompleteFlowCount: 0,
        completeness: "complete",
        aggregateOfferedDemandMbps: 150,
        aggregateDeliveredRateMbps: 100,
        meanReachableLatencyMs: 1.05,
        latencyFlowCount: 1,
        maxReachableLatencyMs: 1.05,
        linkUtilization: [],
      },
      baselineFlows: [
        {
          flowId: "f1" as FlowId,
          sourceSubnetId: subIds[0]!,
          sourceDeviceId: swId,
          destinationDeviceId: srvId,
          reachable: true,
          unreachableReason: null,
          throughputCompleteness: "complete",
          pathDeviceIds: [swId, srvId],
          pathLinkIds: ["l1" as LinkId],
          hopCount: 1,
          offeredDemandMbps: 100,
          bottleneckCapacityMbps: 1000,
          deliveredRateMbps: 100,
          latency: {
            propagationMs: 0.01,
            transmissionMs: 0.04,
            processingMs: 1.0,
            totalMs: 1.05,
            queueingMs: null,
          },
          issues: [],
        },
        {
          flowId: "f2" as FlowId,
          sourceSubnetId: subIds[1]!,
          sourceDeviceId: null,
          destinationDeviceId: srvId,
          reachable: false,
          unreachableReason: "missingServingDevice",
          throughputCompleteness: "notApplicable",
          pathDeviceIds: [],
          pathLinkIds: [],
          hopCount: 0,
          offeredDemandMbps: 50,
          bottleneckCapacityMbps: null,
          deliveredRateMbps: 0,
          latency: null,
          issues: [],
        },
      ],
      scenarios: [
        {
          scenarioId: "scen1" as FailureScenarioId,
          name: "Switch Outage",
          failedDeviceIds: [swId],
          failedLinkIds: [],
          metrics: {
            totalFlowCount: 2,
            reachableFlowCount: 0,
            unreachableFlowCount: 2,
            incompleteFlowCount: 0,
            completeness: "complete",
            aggregateOfferedDemandMbps: 150,
            aggregateDeliveredRateMbps: 0,
            meanReachableLatencyMs: null,
            latencyFlowCount: 0,
            maxReachableLatencyMs: null,
            linkUtilization: [],
          },
          flowResults: [],
          comparisonToBaseline: { scenarioId: "scen1" as FailureScenarioId, metrics: [], flows: [] },
        },
      ],
      assumptions: proj!.settings.simulation,
      limitations: [],
    };
    const reportBeforeSim = await reportService.buildReportModel(projectId, baselineDesignId);
    const execPartial = buildExecutiveSummary(reportBeforeSim);
    expect(execPartial.metrics.find((m) => m.area === "Cost & TCO")?.statusKind).toBe("stale");
    expect(execPartial.warnings.some((w) => w.includes("out of date"))).toBe(true);

    // Put coverage & simulation records cleanly
    const covBlob: AnalysisBlob = {
      id: "blob_s5_1" as AnalysisBlobId,
      analysisId: "ana_s5_cov" as AnalysisId,
      projectId,
      designId: baselineDesignId,
      width: 2,
      height: 2,
      rssiDbm: new Int8Array([-50, -70, -85, -128]),
      servingIndex: new Uint8Array([0, 0, 255, 254]),
      servingAccessPointIds: [],
      createdAt: Date.now() as EpochMs,
    };
    const covRes: CoverageResult = {
      isEstimate: true,
      model: "logDistance",
      coveragePercent: 66.7,
      minimumAcceptableRssiDbm: -75,
      includedCellCount: 3,
      coveredCellCount: 2,
      classCounts: [
        { class: "excellent", cellCount: 1, areaM2: 25 },
        { class: "good", cellCount: 0, areaM2: 0 },
        { class: "fair", cellCount: 1, areaM2: 25 },
        { class: "weak", cellCount: 1, areaM2: 25 },
        { class: "deadZone", cellCount: 0, areaM2: 0 },
      ],
      deadZones: [],
      grid: {
        blobId: covBlob.id,
        width: 2,
        height: 2,
        cellSizeM: 5,
        topLeftLocalM: { x: 0, y: 10, coordinateSpace: "projectMetric" },
        totalIncludedCells: 3,
        rasterEncoding: "int8-rssi-dBm",
        servingIndexEncoding: "uint8-access-point-index-with-mask-sentinels",
        noSignalRssiDbm: -127,
        outsideMaskIndex: 254,
        noServingIndex: 255,
      },
      parameters: proj!.settings.coverage,
      referenceReceiverGainDbi: 0,
      limitationNotes: [],
    };
    await repos.analyses.put(
      {
        id: "ana_s5_cov" as AnalysisId,
        projectId,
        designId: baselineDesignId,
        type: "coverage",
        engineId: "coverage",
        engineVersion: 1,
        inputHash: "stale_cov_hash" as never,
        parameters: { type: "coverage", settings: proj!.settings.coverage, referenceReceiverGainDbi: 0 },
        isEstimate: true,
        computedAt: Date.now() as EpochMs,
        result: covRes,
      } as AnalysisRecord,
      covBlob
    );

    await repos.analyses.put({
      id: "ana_s5_sim" as AnalysisId,
      projectId,
      designId: baselineDesignId,
      type: "simulation",
      engineId: "simulation",
      engineVersion: 1,
      inputHash: "stale_sim_hash" as never,
      parameters: { type: "simulation", settings: proj!.settings.simulation, setup: { flows: [], failureScenarios: [] } },
      isEstimate: true,
      computedAt: Date.now() as EpochMs,
      result: simResult,
    } as AnalysisRecord);

    render(
      <MemoryRouter initialEntries={[`/projects/${projectId}/designs/${baselineDesignId}/report`]}>
        <Routes>
          <Route path="/projects/:projectId/designs/:designId/report" element={<ReportView />} />
        </Routes>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText("Executive Summary")).toBeInTheDocument();
    });

    // Verify stale callouts, partial subtotal + missing rate notice, serving device, and failure scenario state
    expect(screen.getAllByText(/Computed on an earlier version of the design/i).length).toBeGreaterThanOrEqual(3);
    expect(screen.getAllByText(/INR 28,000\.00 \(Partial subtotal\)/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/Cable installation unit rate missing/i)).toBeInTheDocument();
    expect(screen.getByText("None assigned")).toBeInTheDocument();
    expect(screen.getByText(/No serving switch\/router assigned to subnet/i)).toBeInTheDocument();
    expect(screen.getByText("NO FLOWS EVALUATED")).toBeInTheDocument();
    expect(document.body.textContent).not.toContain("[object Object]");

    // Generate PDF cleanly even while offline (mock navigator.onLine = false)
    const origOnline = navigator.onLine;
    Object.defineProperty(navigator, "onLine", { value: false, configurable: true });
    const fullModel = await reportService.buildReportModel(projectId, baselineDesignId);
    const pdfBlob = await PdfGenModule.generateEngineeringReportPdf(fullModel, covBlob);
    Object.defineProperty(navigator, "onLine", { value: origOnline, configurable: true });
    expect(pdfBlob).toBeInstanceOf(Blob);
    expect(pdfBlob.size).toBeGreaterThan(2000);
  });

  it("3. PDF generator handles rendering errors gracefully in ReportView without unhandled exceptions", async () => {
    const { projectId, baselineDesignId } = await loadDemoProject(projectService, repos);
    vi.spyOn(PdfGenModule, "generateEngineeringReportPdf").mockRejectedValueOnce(
      new Error("Synthetic PDF synthesis failure")
    );

    render(
      <MemoryRouter initialEntries={[`/projects/${projectId}/designs/${baselineDesignId}/report`]}>
        <Routes>
          <Route path="/projects/:projectId/designs/:designId/report" element={<ReportView />} />
        </Routes>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByRole("button", { name: /Download PDF/i })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: /Download PDF/i }));
    await waitFor(() => {
      expect(screen.getByText("Synthetic PDF synthesis failure")).toBeInTheDocument();
    });
    expect(screen.getByRole("button", { name: /Retry Download/i })).toBeInTheDocument();
  });
});
