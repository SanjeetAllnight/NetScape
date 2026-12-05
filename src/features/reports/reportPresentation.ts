/**
 * Shared Pure Presentation Helpers for Report Preview (ReportView) and A4 PDF (pdfGenerator).
 * Guarantees preview and generated PDF derive identical labels, currency formatting,
 * IPv4 subnet breakdowns, executive summaries, and freshness warnings strictly from ReportModel.
 */

import type { ReportModel, ReportSectionStatus } from "@/contracts/reports";
import type { CoverageResult, SimulationUnreachableReason } from "@/contracts/engines";
import type { IPv4Cidr, Money } from "@/contracts/primitives";
import type { SignalClass } from "@/contracts/enums";

export interface ParsedCidrDetails {
  networkAddress: string;
  prefixLength: number;
  subnetMask: string;
  firstUsable: string;
  lastUsable: string;
  broadcastAddress: string;
  usableRange: string;
}

function intToIp(num: number): string {
  return [
    (num >>> 24) & 255,
    (num >>> 16) & 255,
    (num >>> 8) & 255,
    num & 255,
  ].join(".");
}

export function parseCidrDetails(cidr: IPv4Cidr | null | undefined): ParsedCidrDetails | null {
  if (!cidr || typeof cidr !== "string") return null;
  const match = cidr.trim().match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})\/(\d{1,2})$/);
  if (!match) return null;

  const octets = [Number(match[1]), Number(match[2]), Number(match[3]), Number(match[4])];
  const prefixLength = Number(match[5]);
  if (octets.some((o) => o < 0 || o > 255) || prefixLength < 0 || prefixLength > 32) {
    return null;
  }

  const rawIp =
    (((octets[0]! << 24) | (octets[1]! << 16) | (octets[2]! << 8) | octets[3]!) >>> 0);
  const mask = prefixLength === 0 ? 0 : ((0xffffffff << (32 - prefixLength)) >>> 0);
  const networkNum = (rawIp & mask) >>> 0;
  const hostMask = (~mask) >>> 0;
  const broadcastNum = (networkNum | hostMask) >>> 0;

  let firstUsableNum = networkNum;
  let lastUsableNum = broadcastNum;
  if (prefixLength <= 30) {
    firstUsableNum = (networkNum + 1) >>> 0;
    lastUsableNum = (broadcastNum - 1) >>> 0;
  }

  const firstUsable = intToIp(firstUsableNum);
  const lastUsable = intToIp(lastUsableNum);

  return {
    networkAddress: intToIp(networkNum),
    prefixLength,
    subnetMask: intToIp(mask),
    firstUsable,
    lastUsable,
    broadcastAddress: intToIp(broadcastNum),
    usableRange: prefixLength === 32 ? firstUsable : `${firstUsable} – ${lastUsable}`,
  };
}

export function formatMoney(money: Money | null | undefined, compactDecimals = false): string {
  if (!money || typeof money !== "object" || typeof money.amount !== "number" || Number.isNaN(money.amount)) {
    return "Not configured";
  }
  const currency = typeof money.currency === "string" && money.currency.length > 0 ? money.currency : "INR";
  const formatted = money.amount.toLocaleString("en-IN", {
    minimumFractionDigits: compactDecimals ? 0 : 2,
    maximumFractionDigits: 2,
  });
  return `${currency} ${formatted}`;
}

export function formatBucketTotal(
  total: Money | null | undefined,
  knownSubtotal: Money | null | undefined,
  completeness: "complete" | "partial"
): string {
  if (total !== null && total !== undefined && completeness === "complete") {
    return formatMoney(total);
  }
  if (knownSubtotal) {
    return `${formatMoney(knownSubtotal)} (Partial subtotal)`;
  }
  return "Partial / Incomplete";
}

export function getStatusLabel(status: ReportSectionStatus): string {
  if (status === "current") return "Current";
  if (status === "outOfDate") return "Out of Date (Earlier Design Version)";
  return "Not Computed";
}

export function formatUnreachableReason(reason: SimulationUnreachableReason | null): string {
  switch (reason) {
    case "missingServingDevice":
      return "No serving switch/router assigned to subnet";
    case "sourceFailed":
      return "Source serving device failed in scenario";
    case "destinationFailed":
      return "Destination server failed in scenario";
    case "noPath":
      return "No active path between endpoints";
    default:
      return "Unreachable";
  }
}

export interface SignalClassSummaryRow {
  signalClass: SignalClass;
  label: string;
  thresholdText: string;
  cellCount: number;
  percentOfIncluded: number;
  areaM2: number;
}

export function summarizeSignalClasses(cov: CoverageResult): SignalClassSummaryRow[] {
  const t = cov.parameters.signalThresholdsDbm;
  const labels: Record<SignalClass, { label: string; threshold: string }> = {
    excellent: { label: "Excellent", threshold: `>= ${t.excellentMin} dBm` },
    good: { label: "Good", threshold: `${t.goodMin} to ${t.excellentMin} dBm` },
    fair: { label: "Fair (Acceptable)", threshold: `${t.fairMin} to ${t.goodMin} dBm` },
    weak: { label: "Weak", threshold: `${t.weakMin} to ${t.fairMin} dBm` },
    deadZone: { label: "Poor / Dead Zone", threshold: `< ${t.weakMin} dBm` },
  };
  const denom = cov.includedCellCount > 0 ? cov.includedCellCount : 1;

  return cov.classCounts.map((entry) => ({
    signalClass: entry.class,
    label: labels[entry.class].label,
    thresholdText: labels[entry.class].threshold,
    cellCount: entry.cellCount,
    percentOfIncluded: (entry.cellCount / denom) * 100,
    areaM2: entry.areaM2,
  }));
}

export interface ExecutiveSummaryMetric {
  area: string;
  summary: string;
  statusLabel: string;
  statusKind: "current" | "stale" | "partial" | "missing";
}

export interface ExecutiveSummaryData {
  overviewLine: string;
  metrics: ExecutiveSummaryMetric[];
  warnings: string[];
}

export function buildExecutiveSummary(report: ReportModel): ExecutiveSummaryData {
  const warnings: string[] = [];

  // 1. Addressing summary
  const allocatedCount = report.subnets.filter((s) => s.allocatedCidr !== null).length;
  const totalHostsReq = report.subnets.reduce((sum, s) => sum + s.hostsRequired, 0);
  const totalUsable = report.subnets.reduce((sum, s) => sum + (s.usableHostCapacity ?? 0), 0);
  const addrStatus = report.design.addressing.allocationStatus;

  let addrSummary = "No subnets configured.";
  let addrStatusKind: ExecutiveSummaryMetric["statusKind"] = "missing";
  let addrStatusLabel = "Not Allocated";
  if (report.subnets.length > 0) {
    addrSummary = `${allocatedCount}/${report.subnets.length} subnets allocated`;
    if (report.design.addressing.parentCidr) {
      addrSummary += ` from ${report.design.addressing.parentCidr}`;
    }
    addrSummary += ` (${totalHostsReq} req / ${totalUsable} usable)`;
    if (addrStatus === "current" && allocatedCount === report.subnets.length) {
      addrStatusKind = "current";
      addrStatusLabel = "Current";
    } else if (addrStatus === "outOfDate") {
      addrStatusKind = "stale";
      addrStatusLabel = "Out of Date";
      warnings.push("IPv4 allocation is out of date after recent subnet edits; re-allocate VLSM blocks.");
    } else {
      addrStatusKind = "partial";
      addrStatusLabel = allocatedCount > 0 ? "Partial" : "Not Allocated";
      warnings.push("One or more subnets remain unallocated in the IPv4 addressing plan.");
    }
  } else {
    warnings.push("No subnets configured in this design.");
  }

  // 2. Cost summary
  let costSummary = "Not calculated";
  let costKind: ExecutiveSummaryMetric["statusKind"] = "missing";
  let costLabel = "Not Computed";
  if (report.cost.result && report.cost.status !== "missing") {
    const cr = report.cost.result;
    const capexStr = formatBucketTotal(cr.capex.total, cr.capex.knownSubtotal, cr.capex.completeness);
    const tcoStr = formatBucketTotal(cr.tco.total, cr.tco.knownSubtotal, cr.tco.completeness);
    costSummary = `CAPEX: ${capexStr} | ${cr.tcoHorizonYears}-Yr TCO: ${tcoStr}`;
    if (report.cost.status === "outOfDate") {
      costKind = "stale";
      costLabel = "Out of Date";
      warnings.push("Cost estimate was computed on an earlier version of the design (out of date).");
    } else if (cr.completeness === "partial") {
      costKind = "partial";
      costLabel = "Current (Partial Inputs)";
      warnings.push(
        `Cost estimate is partial (${cr.issues.length} missing rate/spec inputs); known subtotals exclude missing items rather than assuming INR 0.`
      );
    } else {
      costKind = "current";
      costLabel = "Current";
    }
  } else {
    warnings.push("Cost estimation has not been calculated for this design.");
  }

  // 3. Coverage summary
  let covSummary = "Not computed";
  let covKind: ExecutiveSummaryMetric["statusKind"] = "missing";
  let covLabel = "Not Computed";
  if (report.coverage.result && report.coverage.status !== "missing") {
    const cov = report.coverage.result;
    covSummary = `${cov.coveragePercent.toFixed(1)}% area >= ${cov.minimumAcceptableRssiDbm} dBm (${cov.deadZones.length} dead zone${cov.deadZones.length === 1 ? "" : "s"})`;
    if (report.coverage.status === "outOfDate") {
      covKind = "stale";
      covLabel = "Out of Date";
      warnings.push("Wireless RF coverage raster is out of date with current AP/obstacle/boundary geometry.");
    } else {
      covKind = "current";
      covLabel = "Current";
    }
  } else {
    warnings.push("Wireless RF coverage has not been computed for this design.");
  }

  // 4. Simulation summary
  let simSummary = "Not run";
  let simKind: ExecutiveSummaryMetric["statusKind"] = "missing";
  let simLabel = "Not Computed";
  if (report.simulation.result && report.simulation.status !== "missing") {
    const sim = report.simulation.result;
    const m = sim.baselineMetrics;
    const latText = m.meanReachableLatencyMs !== null ? `${m.meanReachableLatencyMs.toFixed(2)} ms mean` : "N/A latency";
    simSummary = `${m.reachableFlowCount}/${m.totalFlowCount} flows reachable | ${m.aggregateDeliveredRateMbps.toFixed(1)}/${m.aggregateOfferedDemandMbps.toFixed(1)} Mbps | ${latText} (${sim.scenarios.length} scenario${sim.scenarios.length === 1 ? "" : "s"})`;
    if (report.simulation.status === "outOfDate") {
      simKind = "stale";
      simLabel = "Out of Date";
      warnings.push("Simulation results are out of date relative to current topology or flows.");
    } else if (m.completeness === "partial" || m.unreachableFlowCount > 0) {
      simKind = "partial";
      simLabel = m.unreachableFlowCount > 0 ? "Current (Degraded Flows)" : "Current (Partial Capacities)";
      if (m.unreachableFlowCount > 0) {
        warnings.push(`${m.unreachableFlowCount} baseline flow(s) are unreachable in current topology.`);
      }
      if (m.incompleteFlowCount > 0) {
        warnings.push(`${m.incompleteFlowCount} reachable flow(s) lack explicit link capacity inputs.`);
      }
    } else {
      simKind = "current";
      simLabel = "Current";
    }
  } else {
    warnings.push("Network routing simulation has not been run for this design.");
  }

  return {
    overviewLine: `${report.devices.length} devices, ${report.links.length} links, ${report.subnets.length} subnets, ${report.obstacles.length} obstacles across ${report.region.label}`,
    metrics: [
      { area: "IPv4 Addressing", summary: addrSummary, statusLabel: addrStatusLabel, statusKind: addrStatusKind },
      { area: "Cost & TCO", summary: costSummary, statusLabel: costLabel, statusKind: costKind },
      { area: "Wireless RF Coverage", summary: covSummary, statusLabel: covLabel, statusKind: covKind },
      { area: "Network Simulation", summary: simSummary, statusLabel: simLabel, statusKind: simKind },
    ],
    warnings,
  };
}
