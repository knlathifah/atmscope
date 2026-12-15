import booleanPointInPolygon from "@turf/boolean-point-in-polygon";
import type { Feature, MultiPolygon, Polygon } from "geojson";
import type { Branch, Competitor, DemandCell, Machine } from "./datasets/schemas";
import { distanceM, median, type LngLat } from "./geo";

// Thresholds are product decisions, kept in one place so the UI can show them and tests can pin them.
export const RULES = {
  overlapRadiusM: 500,
  lowUtil: 0.6,
  highUtil: 1.3,
  addUnitUtil: 1.65,
  minNeighboursToRelocate: 2,
  depositShareForCrm: 0.35,
  whitespaceMinScore: 55,
  whitespaceCoverageM: 400, // about a 5-minute walk
  whitespaceSpacingM: 1500,
  whitespaceLimit: 8,
} as const;

export type Recommendation = "relocate" | "upgrade_crm" | "add_unit" | "keep";
export const RECOMMENDATIONS: readonly Recommendation[] = ["relocate", "upgrade_crm", "add_unit", "keep"];
export type UtilBand = "low" | "normal" | "high";
export type ReasonCode =
  | "low_util"
  | "crowded"
  | "isolated"
  | "branch_bound"
  | "busy"
  | "very_high_util"
  | "deposit_heavy"
  | "within_range";

export type MachineInsight = {
  utilization: number;
  band: UtilBand;
  neighbours: string[];
  recommendation: Recommendation;
  reasons: ReasonCode[];
};

export type NetworkAnalysis = { medianTx: number; insights: Map<string, MachineInsight> };

export function analyzeNetwork(machines: readonly Machine[]): NetworkAnalysis {
  const medianTx = median(machines.map((m) => m.properties.tx_per_day));
  const insights = new Map<string, MachineInsight>();

  for (const m of machines) {
    const p = m.properties;
    const utilization = medianTx > 0 ? p.tx_per_day / medianTx : 0;
    const band: UtilBand = utilization < RULES.lowUtil ? "low" : utilization > RULES.highUtil ? "high" : "normal";
    const neighbours = machines
      .filter((o) => o !== m && distanceM(m.geometry.coordinates, o.geometry.coordinates) <= RULES.overlapRadiusM)
      .map((o) => o.properties.id);

    let recommendation: Recommendation = "keep";
    let reasons: ReasonCode[] = ["within_range"];
    if (band === "low") reasons = ["low_util", p.site === "branch" ? "branch_bound" : "isolated"];
    else if (band === "high") reasons = ["busy"];
    // Branch machines stay with the branch; only off-site machines are candidates to move.
    if (p.site !== "branch" && utilization < RULES.lowUtil && neighbours.length >= RULES.minNeighboursToRelocate) {
      recommendation = "relocate";
      reasons = ["low_util", "crowded"];
    } else if (utilization > RULES.addUnitUtil) {
      recommendation = "add_unit";
      reasons = ["very_high_util"];
    } else if (p.type === "ATM" && p.deposit_share >= RULES.depositShareForCrm && utilization >= 1) {
      recommendation = "upgrade_crm";
      reasons = ["deposit_heavy"];
    }
    insights.set(p.id, { utilization, band, neighbours, recommendation, reasons });
  }
  return { medianTx, insights };
}

export type Candidate = {
  id: string;
  rank: number;
  area: string;
  coordinates: LngLat;
  score: number;
  nearestMachineM: number;
  nearestBranchM: number;
};

export function findWhitespace(
  demand: readonly DemandCell[],
  machines: readonly Machine[],
  branches: readonly Branch[],
): Candidate[] {
  const nearest = (from: LngLat, to: readonly { geometry: { coordinates: LngLat } }[]) =>
    to.reduce((min, f) => Math.min(min, distanceM(from, f.geometry.coordinates)), Infinity);

  const open = demand
    .filter((c) => c.properties.score >= RULES.whitespaceMinScore)
    .map((c) => {
      const at: LngLat = [c.properties.cx, c.properties.cy];
      return { cell: c, at, nearestMachineM: nearest(at, machines) };
    })
    .filter((c) => c.nearestMachineM > RULES.whitespaceCoverageM)
    .sort((a, b) => b.cell.properties.score - a.cell.properties.score);

  // Greedy spacing so the list isn't eight neighbouring cells of the same hotspot.
  const picked: typeof open = [];
  for (const c of open) {
    if (picked.length >= RULES.whitespaceLimit) break;
    if (picked.every((p) => distanceM(p.at, c.at) >= RULES.whitespaceSpacingM)) picked.push(c);
  }

  return picked.map((c, i) => ({
    id: `C${i + 1}`,
    rank: i + 1,
    area: c.cell.properties.area,
    coordinates: c.at,
    score: c.cell.properties.score,
    nearestMachineM: Math.round(c.nearestMachineM),
    nearestBranchM: Math.round(nearest(c.at, branches)),
  }));
}

export type CatchmentSummary = { machineIds: string[]; cells: number; avgScore: number; peakScore: number };

export function summarizeCatchment(
  area: Feature<Polygon | MultiPolygon>,
  machines: readonly Machine[],
  demand: readonly DemandCell[],
): CatchmentSummary {
  const machineIds = machines
    .filter((m) => booleanPointInPolygon(m.geometry.coordinates, area))
    .map((m) => m.properties.id);
  const scores = demand
    .filter((c) => booleanPointInPolygon([c.properties.cx, c.properties.cy], area))
    .map((c) => c.properties.score);
  return {
    machineIds,
    cells: scores.length,
    avgScore: scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : 0,
    peakScore: scores.length ? Math.max(...scores) : 0,
  };
}

type Located = { geometry: { coordinates: LngLat } };

export function countWithin(from: LngLat, points: readonly Located[], radiusM: number): number {
  return points.reduce((n, p) => n + (distanceM(from, p.geometry.coordinates) <= radiusM ? 1 : 0), 0);
}

export function competitorsInside(area: Feature<Polygon | MultiPolygon>, competitors: readonly Competitor[]): number {
  return competitors.filter((c) => booleanPointInPolygon(c.geometry.coordinates, area)).length;
}

export type OverlapLine = { a: string; b: string; coordinates: [LngLat, LngLat] };

// One line per pair of machines within the overlap radius; only pairs where both ends are in `machines`.
export function overlapLines(machines: readonly Machine[], insights: Map<string, MachineInsight>): OverlapLine[] {
  const byId = new Map(machines.map((m) => [m.properties.id, m]));
  const lines: OverlapLine[] = [];
  for (const m of machines) {
    for (const nId of insights.get(m.properties.id)?.neighbours ?? []) {
      const n = byId.get(nId);
      if (!n || m.properties.id > nId) continue;
      lines.push({ a: m.properties.id, b: nId, coordinates: [m.geometry.coordinates, n.geometry.coordinates] });
    }
  }
  return lines;
}
