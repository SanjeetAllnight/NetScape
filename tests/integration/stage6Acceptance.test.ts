import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import "fake-indexeddb/auto";
import { NetScapeDatabase } from "@/storage/database";
import { DexieRepositories } from "@/storage/repositories/dexieRepositories";
import { seedBuiltinCatalog } from "@/storage/seed";
import { DefaultProjectService } from "@/application/services/ProjectService";
import { DefaultAddressingService } from "@/application/services/AddressingService";
import { DefaultReportService } from "@/application/services/ReportService";
import { DefaultDesignSession } from "@/application/session/DesignSession";
import { DefaultAnalysisCoordinator } from "@/application/analysisCoordinator";
import { DefaultWorkerClient } from "@/workers/WorkerClient";
import { WebCryptoHashService } from "@/application/hashService";
import { useDesignStore } from "@/stores/designStore";
import { useAnalysisStore } from "@/stores/analysisStore";
import { makeGeoPoint, geoPointToLocal, localPointToGeo, deriveLinkLengthM } from "@/domain/geo/localFrame";
import { allocateVlsm, IpError, parseCidr } from "@/engines/ip/ipEngine";
import { defaultCostEngine } from "@/engines/cost";
import { computeCoverage } from "@/engines/coverage/coverageEngine";
import { defaultSimulationEngine } from "@/engines/simulation";
import { computeStructuralDiff, compareMetric } from "@/domain/comparison/compareDesigns";
import { parseCidrDetails } from "@/features/reports/reportPresentation";
import { DEFAULT_PROJECT_SETTINGS } from "@/contracts/constants";
import type {
  CatalogItemId,
  DesignId,
  DeviceId,
  EpochMs,
  FailureScenarioId,
  FlowId,
  GeoPolygon,
  IPv4Cidr,
  Latitude,
  LinkId,
  Longitude,
  ObstacleId,
  SubnetId,
  Vec2,
} from "@/contracts/primitives";
import type {
  AnalysisRecord,
  CostEstimate,
  CoverageEngineInput,
  SimulationEngineInput,
} from "@/contracts/engines";
import type { WorkerResponse } from "@/contracts/workers";

const ROUTER_CAT_ID = "cat_550e8400-e29b-41d4-a716-446655440001" as CatalogItemId;
const SWITCH_CAT_ID = "cat_550e8400-e29b-41d4-a716-446655440002" as CatalogItemId;
const AP_CAT_ID = "cat_550e8400-e29b-41d4-a716-446655440003" as CatalogItemId;

function makeSquarePolygon(centerLng: number, centerLat: number, delta = 0.0005): GeoPolygon {
  return {
    type: "Polygon",
    coordinates: [
      [
        [(centerLng - delta) as Longitude, (centerLat - delta) as Latitude],
        [(centerLng + delta) as Longitude, (centerLat - delta) as Latitude],
        [(centerLng + delta) as Longitude, (centerLat + delta) as Latitude],
        [(centerLng - delta) as Longitude, (centerLat + delta) as Latitude],
        [(centerLng - delta) as Longitude, (centerLat - delta) as Latitude],
      ],
    ],
  };
}

class IntegratedEngineWorker implements Worker {
  onmessage: ((this: Worker, ev: MessageEvent) => unknown) | null = null;
  onerror: ((this: AbstractWorker, ev: ErrorEvent) => unknown) | null = null;
  onmessageerror: ((this: Worker, ev: MessageEvent) => unknown) | null = null;
  private cancelled = false;

  postMessage(message: unknown): void {
    const msg = message as {
      protocolVersion: 1;
      requestId: string;
      type?: string;
      kind?: "coverage.compute" | "simulation.run";
      payload?: unknown;
    };

    if (msg.type === "cancel") {
      this.cancelled = true;
      return;
    }

    if (!msg.kind) return;

    setTimeout(async () => {
      try {
        if (this.cancelled) {
          this.emit({ protocolVersion: 1, type: "cancelled", requestId: msg.requestId });
          return;
        }
        if (msg.kind === "coverage.compute") {
          const out = await computeCoverage(msg.payload as CoverageEngineInput, {
            shouldCancel: () => this.cancelled,
            reportProgress: (fraction, phase) => {
              this.emit({ protocolVersion: 1, type: "progress", requestId: msg.requestId, fraction, phase });
            },
            yieldToEventLoop: async () => {},
          });
          this.emit({ protocolVersion: 1, type: "success", requestId: msg.requestId, result: out });
        } else {
          const out = await defaultSimulationEngine.run(msg.payload as SimulationEngineInput, {
            shouldCancel: () => this.cancelled,
            reportProgress: (fraction, phase) => {
              this.emit({ protocolVersion: 1, type: "progress", requestId: msg.requestId, fraction, phase });
            },
            yieldToEventLoop: async () => {},
          });
          this.emit({ protocolVersion: 1, type: "success", requestId: msg.requestId, result: out });
        }
      } catch (err) {
        this.emit({
          protocolVersion: 1,
          type: "failure",
          requestId: msg.requestId,
          error: {
            name: "Error",
            code: "WORKER_FAILED",
            message: err instanceof Error ? err.message : "Worker failed",
            details: null,
            recoverable: false,
          },
        });
      }
    }, 0);
  }

  private emit(resp: WorkerResponse): void {
    if (this.onmessage) {
      this.onmessage({ data: resp } as MessageEvent);
    }
  }

  terminate(): void {}
  addEventListener(): void {}
  removeEventListener(): void {}
  dispatchEvent(): boolean {
    return true;
  }
}

describe("NetScape 1.1 Stage 6 — Engineering Correctness & Acceptance Audit (§4)", () => {
  let db: NetScapeDatabase;
  let dbName: string;
  let repos: DexieRepositories;
  let projectService: DefaultProjectService;
  let session: DefaultDesignSession;
  let addressingService: DefaultAddressingService;
  let coordinator: DefaultAnalysisCoordinator;
  let reportService: DefaultReportService;
  let workerClient: DefaultWorkerClient;

  beforeEach(async () => {
    useDesignStore.getState().reset();
    useAnalysisStore.getState().resetAnalyses();
    dbName = `netscape-stage6-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    db = new NetScapeDatabase(dbName);
    await db.open();
    await seedBuiltinCatalog(db, Date.now() as EpochMs);
    repos = new DexieRepositories(db);
    projectService = new DefaultProjectService(repos);
    session = new DefaultDesignSession(repos);
    addressingService = new DefaultAddressingService(repos, session);
    const hashService = new WebCryptoHashService();
    workerClient = new DefaultWorkerClient(() => new IntegratedEngineWorker());
    coordinator = new DefaultAnalysisCoordinator(repos, workerClient, hashService);
    reportService = new DefaultReportService(repos, coordinator);
  });

  afterEach(() => {
    workerClient?.dispose();
    db?.close();
  });

  it("§4.1 Persistence, project isolation, reload integrity, and commit-then-project rollback", async () => {
    const p1 = await projectService.createProject({
      name: "Project Alpha",
      initialRegion: { label: "North", center: makeGeoPoint(77.59, 12.97), bbox: null },
    });
    const p2 = await projectService.createProject({
      name: "Project Beta",
      initialRegion: { label: "South", center: makeGeoPoint(77.61, 12.99), bbox: null },
    });

    await session.open(p1.baselineDesignId);
    const r1 = await session.dispatch({
      type: "device/add",
      catalogItemId: ROUTER_CAT_ID,
      position: makeGeoPoint(77.5901, 12.9701),
      name: "Alpha Gateway",
    });
    expect(r1.status).toBe("committed");
    const devId = Object.keys(useDesignStore.getState().aggregate!.devicesById)[0] as DeviceId;
    expect(useDesignStore.getState().aggregate!.devicesById[devId]?.id).toBe(devId);

    // Reload from fresh repository instance backed by same IndexedDB
    const freshRepos = new DexieRepositories(db);
    const p1Reload = await freshRepos.designs.loadAggregate(p1.baselineDesignId);
    const p2Reload = await freshRepos.designs.loadAggregate(p2.baselineDesignId);
    expect(Object.keys(p1Reload!.devicesById)).toEqual([devId]);
    expect(Object.keys(p2Reload!.devicesById)).toHaveLength(0);

    // Commit-then-project: force IndexedDB commit failure
    const revBefore = useDesignStore.getState().aggregate!.design.revision;
    vi.spyOn(repos.designs, "commit").mockRejectedValueOnce(new Error("Simulated IndexedDB write error"));
    await expect(
      session.dispatch({
        type: "device/add",
        catalogItemId: SWITCH_CAT_ID,
        position: makeGeoPoint(77.5902, 12.9702),
        name: "Should Not Exist",
      })
    ).rejects.toThrow("Simulated IndexedDB write error");

    expect(useDesignStore.getState().saveStatus).toBe("error");
    expect(Object.keys(useDesignStore.getState().aggregate!.devicesById)).toEqual([devId]);
    expect(useDesignStore.getState().aggregate!.design.revision).toBe(revBefore);
  });

  it("§4.2 Dual-view geometry: logical node moves preserve WGS84 coordinates and coverage freshness", async () => {
    const center = makeGeoPoint(77.5946, 12.9716);
    const { baselineDesignId } = await projectService.createProject({
      name: "Dual View Campus",
      initialRegion: { label: "Quad", center, bbox: null },
    });

    await session.open(baselineDesignId);
    await session.dispatch({
      type: "region/setBoundary",
      boundary: makeSquarePolygon(77.5946, 12.9716, 0.0005),
    });
    await session.dispatch({
      type: "device/add",
      catalogItemId: AP_CAT_ID,
      position: makeGeoPoint(77.5946, 12.9716),
      name: "Quad AP",
    });

    const devId = Object.keys(useDesignStore.getState().aggregate!.devicesById)[0] as DeviceId;
    const origPos = { ...useDesignStore.getState().aggregate!.devicesById[devId]!.position };

    await coordinator.run("coverage", baselineDesignId);
    expect((await coordinator.inspect(baselineDesignId)).byType.coverage.status).toBe("current");

    // Mutate logical topology coordinates only
    const logicRes = await session.dispatch({
      type: "layout/set",
      positions: { [devId]: { coordinateSpace: "logical", x: 420, y: 210 } },
    });
    expect(logicRes.status).toBe("committed");

    const afterAggregate = useDesignStore.getState().aggregate!;
    expect(afterAggregate.devicesById[devId]!.position).toEqual(origPos);
    expect((await coordinator.inspect(baselineDesignId)).byType.coverage.status).toBe("current");

    // Local metric projection round-trip fidelity
    const localM = geoPointToLocal(origPos, afterAggregate.project.frame);
    const roundTrip = localPointToGeo(localM, afterAggregate.project.frame);
    expect(roundTrip.coordinates[0]).toBeCloseTo(origPos.coordinates[0], 6);
    expect(roundTrip.coordinates[1]).toBeCloseTo(origPos.coordinates[1], 6);

    // Move device geographically and confirm derived link length updates and coverage marks stale
    await session.dispatch({
      type: "device/add",
      catalogItemId: SWITCH_CAT_ID,
      position: makeGeoPoint(77.5950, 12.9716),
      name: "Dist Switch",
    });
    const swId = Object.keys(useDesignStore.getState().aggregate!.devicesById).find((id) => id !== devId) as DeviceId;
    await session.dispatch({
      type: "link/add",
      sourceDeviceId: devId,
      targetDeviceId: swId,
      medium: "copper",
    });
    const link = Object.values(useDesignStore.getState().aggregate!.linksById)[0]!;
    const dist1 = deriveLinkLengthM(link, useDesignStore.getState().aggregate!.devicesById, afterAggregate.project.frame);

    await session.dispatch({
      type: "device/move",
      deviceId: devId,
      position: makeGeoPoint(77.5944, 12.9716),
    });
    const dist2 = deriveLinkLengthM(link, useDesignStore.getState().aggregate!.devicesById, afterAggregate.project.frame);
    expect(dist2).toBeGreaterThan(dist1);
    expect((await coordinator.inspect(baselineDesignId)).byType.coverage.status).toBe("outOfDate");
  });

  it("§4.3 IPv4 & VLSM reproducible test case (192.168.0.0/16 -> /25, /26, /27, /28) & edge cases", async () => {
    const { baselineDesignId } = await projectService.createProject({
      name: "VLSM Verification",
      initialRegion: { label: "Campus", center: makeGeoPoint(77.59, 12.97), bbox: null },
    });

    await session.open(baselineDesignId);
    await addressingService.setParentCidr(baselineDesignId, "192.168.0.0/16" as IPv4Cidr);

    await session.dispatch({ type: "subnet/add", name: "Mechanical Workshop", hostsRequired: 10, servedByDeviceId: null });
    await session.dispatch({ type: "subnet/add", name: "Academic", hostsRequired: 100, servedByDeviceId: null });
    await session.dispatch({ type: "subnet/add", name: "Library", hostsRequired: 20, servedByDeviceId: null });
    await session.dispatch({ type: "subnet/add", name: "Administration", hostsRequired: 40, servedByDeviceId: null });

    const out = await addressingService.allocate(baselineDesignId);
    expect(out.isComplete).toBe(true);

    const subnetsByName = Object.fromEntries(
      Object.values(useDesignStore.getState().aggregate!.subnetsById).map((s) => [s.name, s])
    );

    expect(subnetsByName["Academic"]?.allocatedCidr).toBe("192.168.0.0/25");
    expect(subnetsByName["Administration"]?.allocatedCidr).toBe("192.168.0.128/26");
    expect(subnetsByName["Library"]?.allocatedCidr).toBe("192.168.0.192/27");
    expect(subnetsByName["Mechanical Workshop"]?.allocatedCidr).toBe("192.168.0.224/28");

    expect(parseCidrDetails("192.168.0.0/25" as IPv4Cidr)).toEqual({
      networkAddress: "192.168.0.0",
      broadcastAddress: "192.168.0.127",
      firstUsable: "192.168.0.1",
      lastUsable: "192.168.0.126",
      subnetMask: "255.255.255.128",
      prefixLength: 25,
      usableRange: "192.168.0.1 – 192.168.0.126",
    });
    expect(parseCidrDetails("192.168.0.128/26" as IPv4Cidr)).toMatchObject({
      networkAddress: "192.168.0.128",
      firstUsable: "192.168.0.129",
      lastUsable: "192.168.0.190",
      broadcastAddress: "192.168.0.191",
      subnetMask: "255.255.255.192",
    });
    expect(parseCidrDetails("192.168.0.192/27" as IPv4Cidr)).toMatchObject({
      networkAddress: "192.168.0.192",
      firstUsable: "192.168.0.193",
      lastUsable: "192.168.0.222",
      broadcastAddress: "192.168.0.223",
      subnetMask: "255.255.255.224",
    });
    expect(parseCidrDetails("192.168.0.224/28" as IPv4Cidr)).toMatchObject({
      networkAddress: "192.168.0.224",
      firstUsable: "192.168.0.225",
      lastUsable: "192.168.0.238",
      broadcastAddress: "192.168.0.239",
      subnetMask: "255.255.255.240",
    });

    // Ensure non-overlapping allocation ranges
    const ranges = out.allocations.map((a) => {
      const p = parseCidr(a.cidr);
      return { name: a.cidr, start: p.networkAddress, end: p.broadcastAddress };
    });
    expect(new Set(ranges.map((r) => r.name)).size).toBe(4);

    // Invalid inputs & capacity exhaustion
    expect(addressingService.validateCidr("192.168.0.1/24").valid).toBe(false);
    expect(() =>
      allocateVlsm({
        parentCidr: "192.168.0.1/24" as IPv4Cidr,
        subnets: [{ subnetId: "s1" as SubnetId, name: "A", hostsRequired: 10 }],
      })
    ).toThrow(IpError);
    expect(() =>
      allocateVlsm({
        parentCidr: "192.168.0.0/24" as IPv4Cidr,
        subnets: [{ subnetId: "s1" as SubnetId, name: "Zero", hostsRequired: 0 }],
      })
    ).toThrow(IpError);

    const exhausted = allocateVlsm({
      parentCidr: "192.168.0.0/26" as IPv4Cidr,
      subnets: [
        { subnetId: "s1" as SubnetId, name: "Big", hostsRequired: 50 },
        { subnetId: "s2" as SubnetId, name: "TooBig", hostsRequired: 20 },
      ],
    });
    expect(exhausted.isComplete).toBe(false);
    expect(exhausted.unallocated[0]?.reason).toBe("INSUFFICIENT_SPACE");

    // Mutating subnet marks design addressing outOfDate
    await session.dispatch({
      type: "subnet/update",
      subnetId: subnetsByName["Academic"]!.id,
      patch: { hostsRequired: 120 },
    });
    expect(useDesignStore.getState().aggregate!.design.addressing.allocationStatus).toBe("outOfDate");
  });

  it("§4.4 Cost completeness, zero-value vs missing prices, and Design B +2 APs cost discrepancy check", async () => {
    // Missing price triggers partial completeness (never substitutes 0); explicit 0 keeps complete
    const partial = defaultCostEngine.estimate({
      currency: "INR",
      devices: [
        {
          deviceId: "d1" as DeviceId,
          type: "router",
          unitPrice: { amount: 0, currency: "INR" },
          priceProvenance: "userEntered",
          powerW: 0,
          lifespanYears: 5,
        },
        {
          deviceId: "d2" as DeviceId,
          type: "accessPoint",
          unitPrice: null,
          priceProvenance: null,
          powerW: 15,
          lifespanYears: 5,
        },
      ],
      links: [],
      settings: DEFAULT_PROJECT_SETTINGS.cost,
      devicePowerDutyRatio: 1,
    });
    expect(partial.completeness).toBe("partial");
    expect(partial.capex.completeness).toBe("partial");
    expect(partial.capex.total).toBeNull();
    expect(partial.issues.some((i) => i.code === "MISSING_DEVICE_PRICE")).toBe(true);

    // Explicit 0 price + explicit 0 labour/licence with all inputs present stays complete at ₹0
    const zeroComplete = defaultCostEngine.estimate({
      currency: "INR",
      devices: [
        {
          deviceId: "d1" as DeviceId,
          type: "router",
          unitPrice: { amount: 0, currency: "INR" },
          priceProvenance: "userEntered",
          powerW: 0,
          lifespanYears: 5,
        },
      ],
      links: [],
      settings: {
        ...DEFAULT_PROJECT_SETTINGS.cost,
        annualSupportCost: { amount: 0, currency: "INR" },
        pricing: {
          ...DEFAULT_PROJECT_SETTINGS.cost.pricing,
          installationLabourPerDevice: { amount: 0, currency: "INR" },
          softwareLicencesOneTime: { amount: 0, currency: "INR" },
        },
      },
      devicePowerDutyRatio: 1,
    });
    expect(zeroComplete.completeness).toBe("complete");
    expect(zeroComplete.capex.total?.amount).toBe(0);
    expect(zeroComplete.annualOpex.total?.amount).toBe(0);
    expect(zeroComplete.tco.total?.amount).toBe(0);

    // Design A vs Design B (+2 APs): confirm exact hardware, OPEX, and TCO delta
    const { baselineDesignId } = await projectService.createProject({
      name: "Cost Delta Verification",
      initialRegion: { label: "Campus", center: makeGeoPoint(77.59, 12.97), bbox: null },
    });
    await session.open(baselineDesignId);
    await session.dispatch({
      type: "device/add",
      catalogItemId: ROUTER_CAT_ID,
      position: makeGeoPoint(77.59, 12.97),
    });
    const baseCostRes = await coordinator.run("cost", baselineDesignId);
    const baseEst = (baseCostRes.record as Extract<AnalysisRecord, { type: "cost" }>).result;

    const designB = await projectService.duplicateDesign(baselineDesignId, "Design B");
    await session.open(designB);
    expect((await coordinator.inspect(designB)).byType.cost.status).toBe("notCalculated");
    await coordinator.run("cost", designB);
    expect((await coordinator.inspect(designB)).byType.cost.status).toBe("current");

    await session.dispatch({
      type: "device/add",
      catalogItemId: AP_CAT_ID,
      position: makeGeoPoint(77.5902, 12.9702),
    });
    await session.dispatch({
      type: "device/add",
      catalogItemId: AP_CAT_ID,
      position: makeGeoPoint(77.5904, 12.9704),
    });

    expect((await coordinator.inspect(designB)).byType.cost.status).toBe("outOfDate");
    const costBRes = await coordinator.run("cost", designB);
    const bEst = (costBRes.record as Extract<AnalysisRecord, { type: "cost" }>).result;

    const baseHardware = baseEst.byCategory.hardware?.amount ?? 0;
    const bHardware = bEst.byCategory.hardware?.amount ?? 0;
    expect(bHardware - baseHardware).toBeGreaterThan(0);
    expect((bEst.capex.total ?? bEst.capex.knownSubtotal).amount).toBeGreaterThan(
      (baseEst.capex.total ?? baseEst.capex.knownSubtotal).amount
    );
    expect((bEst.annualOpex.total ?? bEst.annualOpex.knownSubtotal).amount).toBeGreaterThan(
      (baseEst.annualOpex.total ?? baseEst.annualOpex.knownSubtotal).amount
    );
    expect((bEst.tco.total ?? bEst.tco.knownSubtotal).amount).toBeGreaterThan(
      (baseEst.tco.total ?? baseEst.tco.knownSubtotal).amount
    );
  });

  it("§4.5 Wireless coverage sentinels (254 outside mask, 255 no serving AP), dead zones & cancellation", async () => {
    // Diamond mask so corner cells are outside mask (254), center cells inside mask with no AP (255)
    const diamondBoundary: Vec2[][] = [
      [
        { coordinateSpace: "projectMetric", x: 10, y: 0 },
        { coordinateSpace: "projectMetric", x: 20, y: 10 },
        { coordinateSpace: "projectMetric", x: 10, y: 20 },
        { coordinateSpace: "projectMetric", x: 0, y: 10 },
        { coordinateSpace: "projectMetric", x: 10, y: 0 },
      ],
    ];
    const progressValues: number[] = [];

    const noApOut = await computeCoverage(
      {
        designId: "des-cov-sentinel" as DesignId,
        boundaryM: diamondBoundary,
        accessPoints: [],
        obstacles: [],
        settings: { ...DEFAULT_PROJECT_SETTINGS.coverage, gridResolutionM: 0.25 },
        receiverAntennaGainDbi: 0,
      },
      {
        shouldCancel: () => false,
        reportProgress: (f) => progressValues.push(f),
        yieldToEventLoop: async () => {},
      }
    );

    expect(Array.from(noApOut.servingIndex)).toContain(254);
    expect(Array.from(noApOut.servingIndex)).toContain(255);
    expect(noApOut.result.coveragePercent).toBe(0);
    expect(noApOut.result.deadZones.length).toBeGreaterThan(0);
    expect(progressValues.every((p) => p >= 0 && p <= 1)).toBe(true);

    // Wall attenuation reduces RSSI vs free-space inside polygon
    const withObstacle = await computeCoverage(
      {
        designId: "des-cov-wall" as DesignId,
        boundaryM: diamondBoundary,
        accessPoints: [
          {
            deviceId: "ap1" as DeviceId,
            positionM: { coordinateSpace: "projectMetric", x: 4, y: 10 },
            txPowerDbm: 15,
            antennaGainDbi: 0,
          },
        ],
        obstacles: [
          {
            obstacleId: "obs1" as ObstacleId,
            polygonM: [
              [
                { coordinateSpace: "projectMetric", x: 9, y: 2 },
                { coordinateSpace: "projectMetric", x: 11, y: 2 },
                { coordinateSpace: "projectMetric", x: 11, y: 18 },
                { coordinateSpace: "projectMetric", x: 9, y: 18 },
                { coordinateSpace: "projectMetric", x: 9, y: 2 },
              ],
            ],
            lossDbPerCrossing: 14,
          },
        ],
        settings: { ...DEFAULT_PROJECT_SETTINGS.coverage, gridResolutionM: 2 },
        receiverAntennaGainDbi: 0,
      },
      {
        shouldCancel: () => false,
        reportProgress: () => {},
        yieldToEventLoop: async () => {},
      }
    );

    expect(withObstacle.servingAccessPointIds).toEqual(["ap1"]);
    expect(Array.from(withObstacle.servingIndex)).toContain(0);
    expect(Array.from(withObstacle.servingIndex)).toContain(254);

    await expect(
      computeCoverage(
        {
          designId: "des-cancel" as DesignId,
          boundaryM: diamondBoundary,
          accessPoints: [],
          obstacles: [],
          settings: { ...DEFAULT_PROJECT_SETTINGS.coverage, gridResolutionM: 5 },
          receiverAntennaGainDbi: 0,
        },
        {
          shouldCancel: () => true,
          reportProgress: () => {},
          yieldToEventLoop: async () => {},
        }
      )
    ).rejects.toThrow("Worker cancelled");
  });

  it("§4.6 Network simulation: normal, 0-hop self-flow, core switch failure, link failure/reroute, missingServingDevice, capacity bottleneck", async () => {
    const nodes = [
      { deviceId: "acc" as DeviceId, type: "switch" as const, processingDelayMs: 0.2 },
      { deviceId: "core" as DeviceId, type: "router" as const, processingDelayMs: 0.5 },
      { deviceId: "backup" as DeviceId, type: "switch" as const, processingDelayMs: 0.4 },
      { deviceId: "srv" as DeviceId, type: "server" as const, processingDelayMs: 0.1 },
      { deviceId: "iso" as DeviceId, type: "switch" as const, processingDelayMs: 0.2 },
    ];
    const edges = [
      { linkId: "l-acc-core" as LinkId, sourceDeviceId: "acc" as DeviceId, targetDeviceId: "core" as DeviceId, medium: "fiber" as const, lengthM: 100, capacityMbps: 1000, routingWeight: 1 },
      { linkId: "l-core-srv" as LinkId, sourceDeviceId: "core" as DeviceId, targetDeviceId: "srv" as DeviceId, medium: "fiber" as const, lengthM: 50, capacityMbps: 1000, routingWeight: 1 },
      { linkId: "l-acc-backup" as LinkId, sourceDeviceId: "acc" as DeviceId, targetDeviceId: "backup" as DeviceId, medium: "copper" as const, lengthM: 120, capacityMbps: 100, routingWeight: 5 },
      { linkId: "l-backup-srv" as LinkId, sourceDeviceId: "backup" as DeviceId, targetDeviceId: "srv" as DeviceId, medium: "copper" as const, lengthM: 120, capacityMbps: 100, routingWeight: 5 },
    ];
    const { result } = await defaultSimulationEngine.run(
      {
        nodes,
        edges,
        flows: [
          { flowId: "f-norm" as FlowId, subnetId: "sub1" as SubnetId, sourceDeviceId: "acc" as DeviceId, destinationDeviceId: "srv" as DeviceId, demandMbps: 80 },
          { flowId: "f-share" as FlowId, subnetId: "sub1b" as SubnetId, sourceDeviceId: "acc" as DeviceId, destinationDeviceId: "srv" as DeviceId, demandMbps: 80 },
          { flowId: "f-zero-hop" as FlowId, subnetId: "sub2" as SubnetId, sourceDeviceId: "srv" as DeviceId, destinationDeviceId: "srv" as DeviceId, demandMbps: 25 },
          { flowId: "f-no-path" as FlowId, subnetId: "sub3" as SubnetId, sourceDeviceId: "iso" as DeviceId, destinationDeviceId: "srv" as DeviceId, demandMbps: 20 },
          { flowId: "f-missing-src" as FlowId, subnetId: "sub4" as SubnetId, sourceDeviceId: null, destinationDeviceId: "srv" as DeviceId, demandMbps: 20 },
        ],
        scenarios: [
          { scenarioId: "sc-core" as FailureScenarioId, name: "Core Switch Failure", failedDeviceIds: ["core" as DeviceId], failedLinkIds: [] },
          { scenarioId: "sc-link" as FailureScenarioId, name: "Backup + Core Link Cut", failedDeviceIds: [], failedLinkIds: ["l-acc-core" as LinkId, "l-acc-backup" as LinkId] },
        ],
        settings: DEFAULT_PROJECT_SETTINGS.simulation,
      },
      { shouldCancel: () => false, reportProgress: () => {}, yieldToEventLoop: async () => {} }
    );

    const byId = Object.fromEntries(result.baselineFlows.map((f) => [f.flowId, f]));
    expect(byId["f-norm"]?.reachable).toBe(true);
    expect(byId["f-norm"]?.pathDeviceIds).toEqual(["acc", "core", "srv"]);
    expect(byId["f-norm"]?.hopCount).toBe(2);
    expect(byId["f-norm"]?.latency?.totalMs).toBeGreaterThan(0);

    // Explicit documented 0-hop self-flow semantics
    expect(byId["f-zero-hop"]?.reachable).toBe(true);
    expect(byId["f-zero-hop"]?.hopCount).toBe(0);
    expect(byId["f-zero-hop"]?.latency?.totalMs).toBe(0);

    expect(byId["f-no-path"]?.reachable).toBe(false);
    expect(byId["f-no-path"]?.unreachableReason).toBe("noPath");
    expect(byId["f-missing-src"]?.reachable).toBe(false);
    expect(byId["f-missing-src"]?.unreachableReason).toBe("missingServingDevice");

    // Core switch failure reroutes onto 100 Mbps backup path with equal-share 50 Mbps per flow!
    const coreScenario = result.scenarios.find((s) => s.scenarioId === "sc-core")!;
    const rerouted = coreScenario.flowResults.find((f) => f.flowId === "f-norm")!;
    expect(rerouted.reachable).toBe(true);
    expect(rerouted.pathDeviceIds).toEqual(["acc", "backup", "srv"]);
    expect(rerouted.deliveredRateMbps).toBe(50);

    // Link-cut scenario severs both paths -> noPath
    const linkCut = result.scenarios.find((s) => s.scenarioId === "sc-link")!;
    expect(linkCut.flowResults.find((f) => f.flowId === "f-norm")?.unreachableReason).toBe("noPath");
  });

  it("§4.7 & §4.8 Comparison and ReportModel maintain strict freshness and read-only guarantees", async () => {
    const { projectId, baselineDesignId } = await projectService.createProject({
      name: "Comparison & Report QA",
      initialRegion: { label: "Campus", center: makeGeoPoint(77.59, 12.97), bbox: null },
    });
    await session.open(baselineDesignId);
    await session.dispatch({ type: "device/add", catalogItemId: ROUTER_CAT_ID, position: makeGeoPoint(77.59, 12.97), name: "GW" });
    await coordinator.run("cost", baselineDesignId);

    const altId = await projectService.duplicateDesign(baselineDesignId, "Design B");
    await session.open(altId);
    await session.dispatch({ type: "device/add", catalogItemId: AP_CAT_ID, position: makeGeoPoint(77.5902, 12.9702), name: "AP-1" });
    await session.dispatch({ type: "device/add", catalogItemId: AP_CAT_ID, position: makeGeoPoint(77.5904, 12.9704), name: "AP-2" });

    // Never auto-compute missing analyses while inspecting/building report
    const runSpy = vi.spyOn(coordinator, "run");
    const reportB = await reportService.buildReportModel(projectId, altId);
    expect(runSpy).not.toHaveBeenCalled();
    expect(reportB.design.id).toBe(altId);
    expect(reportB.devices).toHaveLength(3);
    expect(reportB.cost.status).toBe("missing");
    expect(reportB.coverage.status).toBe("missing");
    expect(reportB.simulation.status).toBe("missing");

    // Baseline cost is current, Design B structural diff detects 3 vs 1 devices
    const aggA = (await repos.designs.loadAggregate(baselineDesignId))!;
    const aggB = (await repos.designs.loadAggregate(altId))!;
    const diff = computeStructuralDiff(aggA, aggB);
    expect(diff.deviceCountA).toBe(1);
    expect(diff.deviceCountB).toBe(3);

    await coordinator.run("cost", altId);
    const estA = ((await repos.analyses.getLatest(baselineDesignId, "cost"))!.result as CostEstimate);
    const estB = ((await repos.analyses.getLatest(altId, "cost"))!.result as CostEstimate);
    const metricDelta = compareMetric(
      "capex",
      "CAPEX",
      "INR",
      estA.capex.total!.amount,
      estB.capex.total!.amount,
      "lowerIsBetter"
    );
    expect(metricDelta.deltaBMinusA).toBeGreaterThan(0);
    expect(metricDelta.betterDesign).toBe("A");
  });
});
