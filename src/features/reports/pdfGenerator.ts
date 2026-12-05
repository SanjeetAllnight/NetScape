import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import type { ReportModel } from "@/contracts/reports";
import type { AnalysisBlob } from "@/contracts/engines";
import type { Device } from "@/contracts/domain";
import type { DeviceId } from "@/contracts/primitives";
import { deriveLinkLengthM } from "@/domain/geo/localFrame";
import {
  renderGeographicSchematic,
  renderTopologySchematic,
  renderCoverageHeatmap,
} from "./schematicRenderer";
import {
  buildExecutiveSummary,
  formatBucketTotal,
  formatMoney,
  formatUnreachableReason,
  parseCidrDetails,
  summarizeSignalClasses,
} from "./reportPresentation";

const CARBON: [number, number, number] = [18, 18, 24];
const SLATE_HEAD: [number, number, number] = [28, 28, 38];
const VIOLET: [number, number, number] = [167, 139, 250];
const TEXT_DARK: [number, number, number] = [24, 24, 34];
const TEXT_MUTED: [number, number, number] = [90, 96, 112];
const ALT_ROW: [number, number, number] = [246, 245, 252];

/**
 * Draws a restrained vector topology/boundary preview on the cover page
 * strictly derived from real authored boundary coordinates, devices, and links.
 */
function drawCoverTechnicalVisual(
  doc: jsPDF,
  report: ReportModel,
  x: number,
  y: number,
  w: number,
  h: number
): void {
  doc.setFillColor(246, 245, 252);
  doc.setDrawColor(214, 210, 232);
  doc.setLineWidth(0.4);
  doc.roundedRect(x, y, w, h, 2, 2, "FD");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(7);
  doc.setTextColor(90, 96, 112);
  doc.text("SITE FOOTPRINT (AUTHORED)", x + 4, y + 6);

  const innerX = x + 6;
  const innerY = y + 10;
  const innerW = w - 12;
  const innerH = h - 15;

  const pts: [number, number][] = [];
  if (report.region.boundary?.coordinates[0]) {
    for (const [lng, lat] of report.region.boundary.coordinates[0]) {
      pts.push([lng, lat]);
    }
  }
  for (const dev of report.devices) {
    pts.push([dev.position.coordinates[0], dev.position.coordinates[1]]);
  }

  if (pts.length === 0) {
    doc.setFont("helvetica", "italic");
    doc.setFontSize(8);
    doc.setTextColor(120, 126, 142);
    doc.text("No geographic boundary or devices placed yet.", x + w / 2, y + h / 2 + 2, {
      align: "center",
    });
    return;
  }

  let minLng = Math.min(...pts.map((p) => p[0]));
  let maxLng = Math.max(...pts.map((p) => p[0]));
  let minLat = Math.min(...pts.map((p) => p[1]));
  let maxLat = Math.max(...pts.map((p) => p[1]));
  if (maxLng - minLng < 0.0001) {
    minLng -= 0.0005;
    maxLng += 0.0005;
  }
  if (maxLat - minLat < 0.0001) {
    minLat -= 0.0005;
    maxLat += 0.0005;
  }

  const mapX = (lng: number) => innerX + ((lng - minLng) / (maxLng - minLng)) * innerW;
  const mapY = (lat: number) => innerY + innerH - ((lat - minLat) / (maxLat - minLat)) * innerH;

  // Draw boundary polyline if present
  const ring = report.region.boundary?.coordinates[0];
  if (ring && ring.length >= 2) {
    doc.setDrawColor(VIOLET[0], VIOLET[1], VIOLET[2]);
    doc.setLineWidth(0.5);
    for (let i = 0; i < ring.length - 1; i++) {
      const a = ring[i]!;
      const b = ring[i + 1]!;
      doc.line(mapX(a[0]), mapY(a[1]), mapX(b[0]), mapY(b[1]));
    }
  }

  const posMap = new Map<string, [number, number]>();
  for (const dev of report.devices) {
    posMap.set(dev.id, [mapX(dev.position.coordinates[0]), mapY(dev.position.coordinates[1])]);
  }

  // Draw links
  doc.setDrawColor(100, 116, 139);
  doc.setLineWidth(0.45);
  for (const link of report.links) {
    const p1 = posMap.get(link.sourceDeviceId);
    const p2 = posMap.get(link.targetDeviceId);
    if (p1 && p2) {
      doc.line(p1[0], p1[1], p2[0], p2[1]);
    }
  }

  // Draw device markers
  for (const dev of report.devices) {
    const pos = posMap.get(dev.id);
    if (!pos) continue;
    doc.setFillColor(CARBON[0], CARBON[1], CARBON[2]);
    doc.setDrawColor(VIOLET[0], VIOLET[1], VIOLET[2]);
    doc.setLineWidth(0.4);
    doc.circle(pos[0], pos[1], 1.4, "FD");
  }
}

/**
 * Draws the geometric NetScape brand mark directly in vector PDF space.
 */
function drawNetScapeVectorMark(doc: jsPDF, cx: number, cy: number): void {
  doc.setDrawColor(VIOLET[0], VIOLET[1], VIOLET[2]);
  doc.setLineWidth(0.55);
  doc.circle(cx, cy, 4.8, "S");
  doc.setLineWidth(0.4);
  doc.line(cx - 2.4, cy, cx + 2.4, cy);
  doc.line(cx, cy - 2.6, cx - 2.4, cy);
  doc.line(cx, cy - 2.6, cx + 2.4, cy);
  doc.line(cx, cy + 2.6, cx - 2.4, cy);
  doc.line(cx, cy + 2.6, cx + 2.4, cy);
  doc.setFillColor(VIOLET[0], VIOLET[1], VIOLET[2]);
  doc.circle(cx - 2.4, cy, 0.9, "F");
  doc.circle(cx + 2.4, cy, 0.9, "F");
  doc.setFillColor(234, 234, 242);
  doc.circle(cx, cy - 2.6, 0.8, "F");
  doc.circle(cx, cy + 2.6, 0.8, "F");
}

/**
 * Builds a deterministic, paginated A4 PDF engineering report.
 * Includes Cover Page, Executive Summary, and all 8 engineering sections in sequence.
 */
export async function generateEngineeringReportPdf(
  report: ReportModel,
  coverageBlob: AnalysisBlob | null
): Promise<Blob> {
  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
  });

  const pageWidth = doc.internal.pageSize.getWidth(); // 210mm
  const pageHeight = doc.internal.pageSize.getHeight(); // 297mm
  const margin = 14;
  const contentWidth = pageWidth - margin * 2; // 182mm
  const bottomLimit = pageHeight - 16;

  let currentY = margin + 4;

  const getAutoTableFinalY = (): number => {
    return (
      (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ??
      currentY
    );
  };

  const ensureSpace = (neededMm: number) => {
    if (currentY + neededMm > bottomLimit) {
      doc.addPage();
      currentY = margin + 4;
    }
  };

  const addSectionHeader = (
    title: string,
    badge?: { text: string; type: "current" | "stale" | "missing"; computedAt?: number | null }
  ) => {
    ensureSpace(badge?.type === "stale" ? 36 : 26);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(13.5);
    doc.setTextColor(CARBON[0], CARBON[1], CARBON[2]);
    const maxTitleW = badge ? contentWidth - 65 : contentWidth;
    const titleLines = doc.splitTextToSize(title, maxTitleW) as string[];
    doc.text(titleLines, margin, currentY);

    if (badge) {
      const badgeColor: [number, number, number] =
        badge.type === "current"
          ? [16, 185, 129]
          : badge.type === "stale"
          ? [217, 119, 6]
          : [100, 116, 139];
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8);
      doc.setTextColor(badgeColor[0], badgeColor[1], badgeColor[2]);
      doc.text(`[${badge.text}]`, pageWidth - margin, currentY, { align: "right" });
    }

    currentY += Math.max(1, titleLines.length) * 5.2 - 1.2;
    doc.setDrawColor(VIOLET[0], VIOLET[1], VIOLET[2]);
    doc.setLineWidth(0.55);
    doc.line(margin, currentY, margin + contentWidth, currentY);
    currentY += 5.5;

    if (badge?.type === "stale") {
      const staleMsg = badge.computedAt
        ? `Stale warning: Computed on ${new Date(badge.computedAt).toLocaleString()} from an earlier version of this design. Re-run this analysis before final decisions.`
        : "Stale warning: Computed on an earlier version of this design. Re-run this analysis for current accuracy.";
      const lines = doc.splitTextToSize(staleMsg, contentWidth - 6) as string[];
      const boxH = lines.length * 3.8 + 4;
      doc.setFillColor(254, 243, 199);
      doc.setDrawColor(245, 158, 11);
      doc.setLineWidth(0.35);
      doc.roundedRect(margin, currentY, contentWidth, boxH, 1.5, 1.5, "FD");
      doc.setFont("helvetica", "bold");
      doc.setFontSize(7.5);
      doc.setTextColor(146, 64, 14);
      doc.text(lines, margin + 3, currentY + 4.2);
      currentY += boxH + 4;
    }
  };

  const renderCanvasFigure = (
    canvasW: number,
    canvasH: number,
    drawFn: (canvas: HTMLCanvasElement) => void,
    fallbackText: string
  ) => {
    const figureH = Number(((contentWidth * canvasH) / canvasW).toFixed(2));
    ensureSpace(figureH + 6);

    try {
      const canvas = document.createElement("canvas");
      canvas.width = canvasW;
      canvas.height = canvasH;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        throw new Error("2D canvas context unavailable");
      }
      drawFn(canvas);
      const imgData = canvas.toDataURL("image/png");
      if (!imgData.startsWith("data:image/png")) {
        throw new Error("Invalid PNG encoding");
      }
      doc.addImage(imgData, "PNG", margin, currentY, contentWidth, figureH);
      currentY += figureH + 7;
    } catch {
      const boxH = 22;
      ensureSpace(boxH + 4);
      doc.setFillColor(244, 244, 248);
      doc.setDrawColor(200, 200, 214);
      doc.roundedRect(margin, currentY, contentWidth, boxH, 1.5, 1.5, "FD");
      doc.setFont("helvetica", "italic");
      doc.setFontSize(8.5);
      doc.setTextColor(TEXT_MUTED[0], TEXT_MUTED[1], TEXT_MUTED[2]);
      doc.text(fallbackText, margin + contentWidth / 2, currentY + 12, { align: "center" });
      currentY += boxH + 7;
    }
  };

  // ============================================================================
  // PAGE 1: COVER PAGE & EXECUTIVE SUMMARY
  // ============================================================================
  doc.setFillColor(CARBON[0], CARBON[1], CARBON[2]);
  doc.roundedRect(margin, currentY, contentWidth, 34, 2, 2, "F");
  doc.setFillColor(VIOLET[0], VIOLET[1], VIOLET[2]);
  doc.rect(margin, currentY, contentWidth, 1.5, "F");

  drawNetScapeVectorMark(doc, margin + 10, currentY + 17);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(17);
  doc.setTextColor(VIOLET[0], VIOLET[1], VIOLET[2]);
  doc.text("NETSCAPE ENGINEERING REPORT", margin + 19, currentY + 13.5);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(218, 220, 232);
  doc.text("Network Infrastructure Planning & Evaluation Deliverable", margin + 19, currentY + 20.5);

  doc.setFontSize(8.5);
  doc.setTextColor(162, 162, 180);
  doc.text(
    `Generated: ${new Date(report.generatedAt).toLocaleString()} (Client-Side Offline Synthesis)`,
    margin + 19,
    currentY + 27
  );

  currentY += 40;

  // Project Title & Description
  doc.setFont("helvetica", "bold");
  doc.setFontSize(15);
  doc.setTextColor(TEXT_DARK[0], TEXT_DARK[1], TEXT_DARK[2]);
  const projNameLines = doc.splitTextToSize(report.project.name, contentWidth) as string[];
  doc.text(projNameLines, margin, currentY);
  currentY += projNameLines.length * 6;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(TEXT_MUTED[0], TEXT_MUTED[1], TEXT_MUTED[2]);
  const descText = report.project.description?.trim()
    ? report.project.description.trim()
    : "No project description provided.";
  const descLines = doc.splitTextToSize(descText, contentWidth) as string[];
  doc.text(descLines, margin, currentY);
  currentY += descLines.length * 4.2 + 4;

  // Metadata + Technical Thumbnail Split
  const metaY = currentY;
  const thumbW = 62;
  const thumbH = 38;
  drawCoverTechnicalVisual(doc, report, pageWidth - margin - thumbW, metaY, thumbW, thumbH);

  autoTable(doc, {
    startY: metaY,
    theme: "plain",
    tableWidth: contentWidth - thumbW - 5,
    styles: { fontSize: 8.2, cellPadding: 1.6, textColor: TEXT_DARK },
    columnStyles: {
      0: { fontStyle: "bold", cellWidth: 32, textColor: TEXT_MUTED },
    },
    body: [
      ["Design", `${report.design.name} (${report.design.isBaseline ? "Baseline" : "Alternative"}, Rev ${report.design.revision})`],
      ["Primary Region", report.region.label],
      [
        "Origin Coords",
        `${report.region.center.coordinates[1].toFixed(5)}° N, ${report.region.center.coordinates[0].toFixed(5)}° E`,
      ],
      ["Site Boundary", report.region.boundary ? "Defined (Geoman Polygon)" : "Not defined"],
      [
        "Inventory",
        `${report.devices.length} Devices, ${report.links.length} Links, ${report.subnets.length} Subnets`,
      ],
    ],
    margin: { left: margin, right: margin + thumbW + 5 },
  });

  currentY = Math.max(getAutoTableFinalY(), metaY + thumbH) + 8;

  // Executive Summary
  const execSummary = buildExecutiveSummary(report);
  addSectionHeader("Executive Summary");

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(TEXT_MUTED[0], TEXT_MUTED[1], TEXT_MUTED[2]);
  doc.text(`Design Scope: ${execSummary.overviewLine}`, margin, currentY);
  currentY += 5;

  autoTable(doc, {
    startY: currentY,
    head: [["Engineering Discipline", "Verified Summary", "Report Status"]],
    body: execSummary.metrics.map((m) => [m.area, m.summary, m.statusLabel]),
    theme: "striped",
    headStyles: {
      fillColor: SLATE_HEAD,
      textColor: [255, 255, 255],
      fontStyle: "bold",
      fontSize: 8.2,
    },
    styles: { fontSize: 8, cellPadding: 2.2, textColor: TEXT_DARK },
    alternateRowStyles: { fillColor: ALT_ROW },
    columnStyles: {
      0: { fontStyle: "bold", cellWidth: 42 },
      2: { cellWidth: 40, fontStyle: "bold" },
    },
    margin: { left: margin, right: margin },
  });

  currentY = getAutoTableFinalY() + 5;

  if (execSummary.warnings.length > 0) {
    ensureSpace(14 + execSummary.warnings.length * 4.2);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    doc.setTextColor(146, 64, 14);
    doc.text("Key Limitations & Completeness Notices:", margin, currentY);
    currentY += 4;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(TEXT_MUTED[0], TEXT_MUTED[1], TEXT_MUTED[2]);
    for (const w of execSummary.warnings) {
      const wLines = doc.splitTextToSize(`• ${w}`, contentWidth) as string[];
      ensureSpace(wLines.length * 3.8 + 1);
      doc.text(wLines, margin, currentY);
      currentY += wLines.length * 3.8 + 1;
    }
  }

  // Start detailed technical sections cleanly on Page 2
  doc.addPage();
  currentY = margin + 4;

  // ============================================================================
  // SECTION 1: Design Overview & Equipment Inventory
  // ============================================================================
  addSectionHeader("1. Equipment Inventory & Interconnects");

  ensureSpace(14);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.5);
  doc.setTextColor(TEXT_DARK[0], TEXT_DARK[1], TEXT_DARK[2]);
  doc.text(`1.1 Network Devices (${report.devices.length})`, margin, currentY);
  currentY += 3;

  const deviceRows = report.devices.map((d) => [
    d.name,
    d.type.toUpperCase(),
    `${d.position.coordinates[1].toFixed(5)}°, ${d.position.coordinates[0].toFixed(5)}°`,
    d.catalogItemId,
  ]);

  autoTable(doc, {
    startY: currentY,
    head: [["Device Name", "Type", "Position (Lat, Lon)", "Catalog Reference"]],
    body: deviceRows.length > 0 ? deviceRows : [["No devices placed in design", "-", "-", "-"]],
    theme: "striped",
    showHead: "everyPage",
    headStyles: { fillColor: SLATE_HEAD, textColor: [255, 255, 255], fontStyle: "bold", fontSize: 8.2 },
    styles: { fontSize: 7.8, cellPadding: 2, textColor: TEXT_DARK },
    alternateRowStyles: { fillColor: ALT_ROW },
    margin: { left: margin, right: margin },
  });

  currentY = getAutoTableFinalY() + 6;

  const devMap = new Map<string, string>();
  const devicesById: Record<DeviceId, Device> = {} as Record<DeviceId, Device>;
  report.devices.forEach((d) => {
    devMap.set(d.id, d.name);
    devicesById[d.id] = d;
  });

  ensureSpace(18);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.5);
  doc.setTextColor(TEXT_DARK[0], TEXT_DARK[1], TEXT_DARK[2]);
  doc.text(`1.2 Network Links & Interconnects (${report.links.length})`, margin, currentY);
  currentY += 3;

  const linkRows = report.links.map((l) => {
    const lenM = deriveLinkLengthM(l, devicesById, report.project.frame);
    return [
      l.id.substring(0, 12),
      devMap.get(l.sourceDeviceId) ?? l.sourceDeviceId,
      devMap.get(l.targetDeviceId) ?? l.targetDeviceId,
      l.medium.toUpperCase(),
      l.installationMethod ?? "Not specified",
      `${lenM.toFixed(1)} m`,
      l.capacityMbps ? `${l.capacityMbps} Mbps` : "Unconfigured",
    ];
  });

  autoTable(doc, {
    startY: currentY,
    head: [["Link ID", "Source", "Target", "Medium", "Install Method", "Length", "Capacity"]],
    body:
      linkRows.length > 0
        ? linkRows
        : [["No links authored in design", "-", "-", "-", "-", "-", "-"]],
    theme: "striped",
    showHead: "everyPage",
    headStyles: { fillColor: SLATE_HEAD, textColor: [255, 255, 255], fontStyle: "bold", fontSize: 8 },
    styles: { fontSize: 7.5, cellPadding: 1.9, textColor: TEXT_DARK },
    alternateRowStyles: { fillColor: ALT_ROW },
    margin: { left: margin, right: margin },
  });

  currentY = getAutoTableFinalY() + 9;

  // ============================================================================
  // SECTION 2: Schematic Geographical Figure
  // ============================================================================
  const geoFigureH = Number(((contentWidth * 580) / 1000).toFixed(2));
  ensureSpace(geoFigureH + 32);
  addSectionHeader("2. Schematic Geographical Figure");

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.2);
  doc.setTextColor(TEXT_MUTED[0], TEXT_MUTED[1], TEXT_MUTED[2]);
  doc.text(
    "Derived from conformal local project frame: depicts planning boundary, attenuation obstacles, devices, and physical links.",
    margin,
    currentY
  );
  currentY += 4.5;

  renderCanvasFigure(
    1000,
    580,
    (canvas) => renderGeographicSchematic(canvas, report),
    "Geographical schematic rendering unavailable in this environment."
  );

  // ============================================================================
  // SECTION 3: Logical Topology Figure
  // ============================================================================
  const topoFigureH = Number(((contentWidth * 500) / 1000).toFixed(2));
  ensureSpace(topoFigureH + 32);
  addSectionHeader("3. Logical Topology Figure");

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.2);
  doc.setTextColor(TEXT_MUTED[0], TEXT_MUTED[1], TEXT_MUTED[2]);
  doc.text(
    "Rendered from authored logical topology layout positions and interconnect graph (independent of GPS coordinates).",
    margin,
    currentY
  );
  currentY += 4.5;

  renderCanvasFigure(
    1000,
    500,
    (canvas) => renderTopologySchematic(canvas, report),
    "Logical topology rendering unavailable in this environment."
  );

  // ============================================================================
  // SECTION 4: IPv4 Addressing & VLSM Plan
  // ============================================================================
  const addrStatusBadge =
    report.design.addressing.allocationStatus === "current"
      ? { text: "Current", type: "current" as const }
      : report.design.addressing.allocationStatus === "outOfDate"
      ? {
          text: "Out of Date",
          type: "stale" as const,
          computedAt: report.design.addressing.lastAllocatedAt,
        }
      : { text: "Not Allocated", type: "missing" as const };

  addSectionHeader("4. IPv4 Addressing & VLSM Plan", addrStatusBadge);

  ensureSpace(12);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(TEXT_DARK[0], TEXT_DARK[1], TEXT_DARK[2]);
  doc.text(
    `Parent Network CIDR: ${report.design.addressing.parentCidr ?? "Not Configured"} | Subnets: ${report.subnets.length}`,
    margin,
    currentY
  );
  currentY += 4.5;

  const subnetRows = report.subnets.map((s) => {
    const parsed = parseCidrDetails(s.allocatedCidr);
    const servingDevice = s.servedByDeviceId
      ? devMap.get(s.servedByDeviceId) ?? s.servedByDeviceId
      : "None assigned";
    return [
      s.name,
      String(s.hostsRequired),
      s.allocatedCidr ?? "Unallocated",
      parsed ? parsed.subnetMask : "—",
      parsed ? parsed.usableRange : "—",
      parsed ? parsed.broadcastAddress : "—",
      s.usableHostCapacity !== null
        ? `${s.usableHostCapacity} (${s.wastedUsableHosts ?? 0} unused)`
        : "—",
      servingDevice,
      s.allocationStatus,
    ];
  });

  autoTable(doc, {
    startY: currentY,
    head: [
      [
        "Subnet",
        "Req.",
        "Network / CIDR",
        "Subnet Mask",
        "Usable Host Range",
        "Broadcast",
        "Capacity",
        "Serving Device",
        "Status",
      ],
    ],
    body:
      subnetRows.length > 0
        ? subnetRows
        : [["No subnets configured", "-", "-", "-", "-", "-", "-", "-", "-"]],
    theme: "striped",
    showHead: "everyPage",
    headStyles: { fillColor: SLATE_HEAD, textColor: [255, 255, 255], fontStyle: "bold", fontSize: 7.2 },
    styles: { fontSize: 6.8, cellPadding: 1.6, textColor: TEXT_DARK },
    alternateRowStyles: { fillColor: ALT_ROW },
    margin: { left: margin, right: margin },
  });

  currentY = getAutoTableFinalY() + 9;

  // ============================================================================
  // SECTION 5: Cost Estimation
  // ============================================================================
  const costStatusBadge =
    report.cost.status === "current"
      ? { text: "Current", type: "current" as const }
      : report.cost.status === "outOfDate"
      ? {
          text: "Out of Date",
          type: "stale" as const,
          computedAt: report.cost.record?.computedAt,
        }
      : { text: "Not Computed", type: "missing" as const };

  addSectionHeader("5. Cost Estimation (CAPEX, OPEX, TCO)", costStatusBadge);

  const costResult = report.cost.result;
  if (!costResult || report.cost.status === "missing") {
    doc.setFont("helvetica", "italic");
    doc.setFontSize(9);
    doc.setTextColor(TEXT_MUTED[0], TEXT_MUTED[1], TEXT_MUTED[2]);
    doc.text("Cost estimation has not been calculated for this design.", margin, currentY);
    currentY += 10;
  } else {
    const capexText = formatBucketTotal(
      costResult.capex.total,
      costResult.capex.knownSubtotal,
      costResult.capex.completeness
    );
    const opexText = formatBucketTotal(
      costResult.annualOpex.total,
      costResult.annualOpex.knownSubtotal,
      costResult.annualOpex.completeness
    );
    const tcoText = formatBucketTotal(
      costResult.tco.total,
      costResult.tco.knownSubtotal,
      costResult.tco.completeness
    );

    autoTable(doc, {
      startY: currentY,
      theme: "grid",
      headStyles: { fillColor: SLATE_HEAD, textColor: [255, 255, 255], fontStyle: "bold", halign: "center", fontSize: 8.2 },
      styles: { fontSize: 8.8, cellPadding: 2.8, textColor: TEXT_DARK, halign: "center", fontStyle: "bold" },
      head: [
        [
          "CAPEX (Initial Capital)",
          "Annual OPEX (Operational)",
          `TCO (${costResult.tcoHorizonYears}-Year Horizon)`,
        ],
      ],
      body: [[capexText, opexText, tcoText]],
      margin: { left: margin, right: margin },
    });

    currentY = getAutoTableFinalY() + 4.5;

    if (costResult.completeness === "partial" || costResult.issues.length > 0) {
      const issueSummary =
        costResult.issues.length > 0
          ? costResult.issues.slice(0, 4).map((iss) => iss.message).join("; ")
          : "Some unit prices or installation parameters are unset.";
      const partialLines = doc.splitTextToSize(
        `Partial Estimate Notice: Missing unit rates or parameters are excluded rather than treated as INR 0. Known subtotals reflect configured items only. Details: ${issueSummary}`,
        contentWidth - 6
      ) as string[];
      const boxH = partialLines.length * 3.7 + 4;
      ensureSpace(boxH + 4);
      doc.setFillColor(254, 243, 199);
      doc.setDrawColor(245, 158, 11);
      doc.roundedRect(margin, currentY, contentWidth, boxH, 1.5, 1.5, "FD");
      doc.setFont("helvetica", "normal");
      doc.setFontSize(7.5);
      doc.setTextColor(146, 64, 14);
      doc.text(partialLines, margin + 3, currentY + 4);
      currentY += boxH + 4.5;
    }

    const costRows = costResult.lineItems.map((item) => [
      item.category.toUpperCase(),
      item.label,
      `${item.quantity} ${item.unit}`,
      item.unitPrice !== null ? formatMoney(item.unitPrice) : "Missing rate",
      item.amount !== null ? formatMoney(item.amount) : "Incomplete",
      item.provenance,
    ]);

    autoTable(doc, {
      startY: currentY,
      head: [["Category", "Line Item", "Quantity", "Unit Rate", "Subtotal", "Source"]],
      body: costRows.length > 0 ? costRows : [["—", "No cost line items", "-", "-", "-", "-"]],
      theme: "striped",
      showHead: "everyPage",
      headStyles: { fillColor: SLATE_HEAD, textColor: [255, 255, 255], fontStyle: "bold", fontSize: 7.8 },
      styles: { fontSize: 7.4, cellPadding: 1.8, textColor: TEXT_DARK },
      alternateRowStyles: { fillColor: ALT_ROW },
      margin: { left: margin, right: margin },
    });

    currentY = getAutoTableFinalY() + 9;
  }

  // ============================================================================
  // SECTION 6: Wireless Coverage Analysis
  // ============================================================================
  const covStatusBadge =
    report.coverage.status === "current"
      ? { text: "Current", type: "current" as const }
      : report.coverage.status === "outOfDate"
      ? {
          text: "Out of Date",
          type: "stale" as const,
          computedAt: report.coverage.record?.computedAt,
        }
      : { text: "Not Computed", type: "missing" as const };

  addSectionHeader("6. Wireless Coverage Analysis", covStatusBadge);

  const covResult = report.coverage.result;
  if (!covResult || report.coverage.status === "missing") {
    doc.setFont("helvetica", "italic");
    doc.setFontSize(9);
    doc.setTextColor(TEXT_MUTED[0], TEXT_MUTED[1], TEXT_MUTED[2]);
    doc.text(
      "Wireless RF coverage simulation has not been computed for this design.",
      margin,
      currentY
    );
    currentY += 10;
  } else {
    const p = covResult.parameters;
    const paramText = `Frequency: ${p.frequencyMhz} MHz | Path-Loss Exponent: ${p.pathLossExponent} | Grid: ${p.gridResolutionM} m | Acceptable Threshold: >= ${covResult.minimumAcceptableRssiDbm} dBm | Coverage Ratio: ${covResult.coveragePercent.toFixed(1)}% (${covResult.coveredCellCount}/${covResult.includedCellCount} cells) | Dead Zones: ${covResult.deadZones.length}`;
    const paramLines = doc.splitTextToSize(paramText, contentWidth) as string[];
    ensureSpace(paramLines.length * 4 + 4);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.2);
    doc.setTextColor(TEXT_DARK[0], TEXT_DARK[1], TEXT_DARK[2]);
    doc.text(paramLines, margin, currentY);
    currentY += paramLines.length * 4 + 3;

    // Signal Classifications Table
    const classRows = summarizeSignalClasses(covResult).map((c) => [
      c.label,
      c.thresholdText,
      String(c.cellCount),
      `${c.percentOfIncluded.toFixed(1)}%`,
      `${c.areaM2.toFixed(0)} m²`,
    ]);
    autoTable(doc, {
      startY: currentY,
      head: [["Signal Class", "RSSI Band", "Grid Cells", "Share (%)", "Estimated Area"]],
      body: classRows,
      theme: "striped",
      headStyles: { fillColor: SLATE_HEAD, textColor: [255, 255, 255], fontStyle: "bold", fontSize: 7.8 },
      styles: { fontSize: 7.5, cellPadding: 1.7, textColor: TEXT_DARK },
      alternateRowStyles: { fillColor: ALT_ROW },
      margin: { left: margin, right: margin },
    });
    currentY = getAutoTableFinalY() + 5;

    // Preserved aspect heatmap canvas
    renderCanvasFigure(
      800,
      420,
      (canvas) => renderCoverageHeatmap(canvas, coverageBlob, report),
      "Wireless coverage heatmap rendering unavailable."
    );

    if (covResult.deadZones.length > 0) {
      const dzRows = covResult.deadZones.map((dz, i) => [
        `DZ-${i + 1}`,
        `${dz.areaM2.toFixed(1)} m²`,
        `[${dz.centroidLocalM.x.toFixed(1)}, ${dz.centroidLocalM.y.toFixed(1)}] m`,
        `${dz.worstRssiDbm} dBm`,
      ]);
      autoTable(doc, {
        startY: currentY,
        head: [["Dead Zone ID", "Unserved Area", "Centroid (East, North)", "Worst RSSI"]],
        body: dzRows,
        theme: "striped",
        showHead: "everyPage",
        headStyles: { fillColor: SLATE_HEAD, textColor: [255, 255, 255], fontStyle: "bold", fontSize: 7.8 },
        styles: { fontSize: 7.5, cellPadding: 1.7, textColor: TEXT_DARK },
        alternateRowStyles: { fillColor: ALT_ROW },
        margin: { left: margin, right: margin },
      });
      currentY = getAutoTableFinalY() + 9;
    }
  }

  // ============================================================================
  // SECTION 7: Network Simulation & Failure Analysis
  // ============================================================================
  const simStatusBadge =
    report.simulation.status === "current"
      ? { text: "Current", type: "current" as const }
      : report.simulation.status === "outOfDate"
      ? {
          text: "Out of Date",
          type: "stale" as const,
          computedAt: report.simulation.record?.computedAt,
        }
      : { text: "Not Computed", type: "missing" as const };

  addSectionHeader("7. Network Simulation & Failure Analysis", simStatusBadge);

  const simResult = report.simulation.result;
  if (!simResult || report.simulation.status === "missing") {
    doc.setFont("helvetica", "italic");
    doc.setFontSize(9);
    doc.setTextColor(TEXT_MUTED[0], TEXT_MUTED[1], TEXT_MUTED[2]);
    doc.text("Network simulation has not been computed for this design.", margin, currentY);
    currentY += 10;
  } else {
    const bm = simResult.baselineMetrics;
    const meanLatStr =
      bm.meanReachableLatencyMs !== null ? `${bm.meanReachableLatencyMs.toFixed(2)} ms` : "N/A";
    ensureSpace(14);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.3);
    doc.setTextColor(TEXT_DARK[0], TEXT_DARK[1], TEXT_DARK[2]);
    doc.text(
      `Baseline Summary: ${bm.reachableFlowCount}/${bm.totalFlowCount} flows reachable | Delivered: ${bm.aggregateDeliveredRateMbps.toFixed(1)} / ${bm.aggregateOfferedDemandMbps.toFixed(1)} Mbps | Mean Latency: ${meanLatStr} | Throughput Completeness: ${bm.completeness}`,
      margin,
      currentY
    );
    currentY += 5;

    ensureSpace(16);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9.2);
    doc.setTextColor(TEXT_DARK[0], TEXT_DARK[1], TEXT_DARK[2]);
    doc.text("7.1 Baseline Traffic Flows", margin, currentY);
    currentY += 3;

    const subnetMap = new Map<string, string>();
    report.subnets.forEach((s) => subnetMap.set(s.id, s.name));

    const flowRows = simResult.baselineFlows.map((f) => {
      const pathStr = f.reachable
        ? f.pathDeviceIds.map((id) => devMap.get(id) ?? id).join(" -> ")
        : formatUnreachableReason(f.unreachableReason);
      return [
        subnetMap.get(f.sourceSubnetId) ?? f.sourceSubnetId,
        devMap.get(f.destinationDeviceId) ?? f.destinationDeviceId,
        f.reachable ? "REACHABLE" : "UNREACHABLE",
        pathStr,
        `${f.offeredDemandMbps} Mbps`,
        f.deliveredRateMbps !== null ? `${f.deliveredRateMbps.toFixed(1)} Mbps` : "Missing Cap.",
        f.latency ? `${f.latency.totalMs.toFixed(2)} ms` : "—",
        f.reachable ? `${f.hopCount}` : "—",
      ];
    });

    autoTable(doc, {
      startY: currentY,
      head: [["Source Subnet", "Destination", "Status", "Path / Diagnosis", "Offered", "Delivered", "Latency", "Hops"]],
      body:
        flowRows.length > 0
          ? flowRows
          : [["No flows evaluated", "-", "-", "-", "-", "-", "-", "-"]],
      theme: "striped",
      showHead: "everyPage",
      headStyles: { fillColor: SLATE_HEAD, textColor: [255, 255, 255], fontStyle: "bold", fontSize: 7.3 },
      styles: { fontSize: 6.9, cellPadding: 1.7, textColor: TEXT_DARK },
      alternateRowStyles: { fillColor: ALT_ROW },
      margin: { left: margin, right: margin },
    });

    currentY = getAutoTableFinalY() + 6;

    if (simResult.scenarios.length > 0) {
      ensureSpace(16);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(9.2);
      doc.setTextColor(TEXT_DARK[0], TEXT_DARK[1], TEXT_DARK[2]);
      doc.text("7.2 Failure Scenario Evaluations", margin, currentY);
      currentY += 3;

      const scenRows = simResult.scenarios.map((scen) => {
        const flowCount = scen.flowResults.length;
        const reachCount = scen.flowResults.filter((f) => f.reachable).length;
        const unreachCount = scen.flowResults.filter((f) => !f.reachable).length;
        const statusLabel =
          flowCount === 0
            ? "NO FLOWS EVALUATED"
            : unreachCount === 0
            ? "ALL REACHABLE"
            : reachCount === 0
            ? "ALL UNREACHABLE"
            : "DEGRADED / PARTIAL";
        const lat =
          scen.metrics.meanReachableLatencyMs !== null
            ? `${scen.metrics.meanReachableLatencyMs.toFixed(2)} ms`
            : "—";
        return [
          scen.name,
          `${scen.failedDeviceIds.length} dev / ${scen.failedLinkIds.length} link`,
          `${reachCount} / ${flowCount}`,
          `${scen.metrics.aggregateDeliveredRateMbps.toFixed(1)} Mbps`,
          lat,
          statusLabel,
        ];
      });

      autoTable(doc, {
        startY: currentY,
        head: [["Scenario", "Injected Faults", "Reachable", "Delivered Rate", "Mean Latency", "Outcome"]],
        body: scenRows,
        theme: "striped",
        showHead: "everyPage",
        headStyles: { fillColor: SLATE_HEAD, textColor: [255, 255, 255], fontStyle: "bold", fontSize: 7.5 },
        styles: { fontSize: 7.2, cellPadding: 1.8, textColor: TEXT_DARK },
        alternateRowStyles: { fillColor: ALT_ROW },
        margin: { left: margin, right: margin },
      });

      currentY = getAutoTableFinalY() + 9;
    }
  }

  // ============================================================================
  // SECTION 8: Engineering Assumptions & Disclaimers
  // ============================================================================
  addSectionHeader("8. Engineering Assumptions & Disclaimers");

  const assumptionsData: [string, string][] = [
    [
      "Electricity Tariff Rate",
      report.assumptions.cost.electricityTariffPerKwh
        ? `${formatMoney(report.assumptions.cost.electricityTariffPerKwh)} / kWh`
        : "Not configured",
    ],
    ["TCO Evaluation Horizon", `${report.assumptions.cost.tcoHorizonYears} Years`],
    ["Device Power Duty Cycle", "100% Continuous Nameplate Consumption (Fixed Assumption)"],
    ["Propagation Speed in Medium", "200,000 km/s (Nominal 2.0 × 10^8 m/s)"],
    [
      "Forwarding Delay per Hop",
      `${report.assumptions.simulation.processingDelayMsPerHop} ms (Fixed intermediate device delay)`,
    ],
    [
      "Packet Size for Delay Calculation",
      `${report.assumptions.simulation.averagePacketSizeBytes} Bytes (Nominal Ethernet MTU)`,
    ],
    ["Queueing Model", "None (M/M/1 queueing delay and buffer loss unmodelled in this release)"],
    ["Wireless RF Model", "2D Log-distance path loss with material-specific wall crossing attenuation"],
  ];

  autoTable(doc, {
    startY: currentY,
    theme: "plain",
    columnStyles: { 0: { fontStyle: "bold", textColor: TEXT_DARK, cellWidth: 62 } },
    styles: { fontSize: 8, cellPadding: 1.8, textColor: TEXT_MUTED },
    body: assumptionsData,
    margin: { left: margin, right: margin },
  });

  currentY = getAutoTableFinalY() + 5;

  doc.setFont("helvetica", "italic");
  doc.setFontSize(7.6);
  doc.setTextColor(TEXT_MUTED[0], TEXT_MUTED[1], TEXT_MUTED[2]);

  for (const d of report.disclaimers) {
    const lines = doc.splitTextToSize(`• ${d}`, contentWidth) as string[];
    const blockHeight = lines.length * 3.9 + 1.8;
    ensureSpace(blockHeight);
    doc.text(lines, margin, currentY);
    currentY += blockHeight;
  }

  // ============================================================================
  // RUNNING HEADERS & FOOTERS (All Pages)
  // ============================================================================
  const totalPages = doc.getNumberOfPages();
  const rightHeaderRaw = `${report.project.name} | ${report.design.name}`;
  const rightHeaderText =
    rightHeaderRaw.length > 52 ? `${rightHeaderRaw.slice(0, 49)}...` : rightHeaderRaw;

  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);

    if (i > 1) {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(7.5);
      doc.setTextColor(120, 126, 142);
      doc.text("NETSCAPE ENGINEERING REPORT", margin, 9);
      doc.text(rightHeaderText, pageWidth - margin, 9, { align: "right" });

      doc.setDrawColor(220, 218, 234);
      doc.setLineWidth(0.3);
      doc.line(margin, 11, pageWidth - margin, 11);
    }

    doc.setDrawColor(220, 218, 234);
    doc.setLineWidth(0.3);
    doc.line(margin, pageHeight - 11, pageWidth - margin, pageHeight - 11);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(120, 126, 142);
    doc.text(
      "NetScape Infrastructure Planning Workstation — Client-Side Offline Deliverable",
      margin,
      pageHeight - 7
    );
    doc.text(`Page ${i} of ${totalPages}`, pageWidth - margin, pageHeight - 7, { align: "right" });
  }

  return doc.output("blob");
}
