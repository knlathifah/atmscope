// Generates the fictional "Bank Contoh" sample data. Deterministic: same seed, same files.
// Run: node scripts/generate-sample-data.mjs
import { writeFileSync, mkdirSync } from "node:fs";
import hexGrid from "@turf/hex-grid";
import booleanPointInPolygon from "@turf/boolean-point-in-polygon";
import { point, polygon } from "@turf/helpers";

const OUT = new URL("../public/data/", import.meta.url);
mkdirSync(OUT, { recursive: true });

let seed = 20261215;
const rand = () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);
const gauss = () => Math.sqrt(-2 * Math.log(rand() || 1e-9)) * Math.cos(2 * Math.PI * rand());
const pick = (items) => {
  const total = items.reduce((s, [, w]) => s + w, 0);
  let r = rand() * total;
  for (const [v, w] of items) if ((r -= w) <= 0) return v;
  return items[items.length - 1][0];
};
const r5 = (n) => Math.round(n * 1e5) / 1e5;

// Rough outline of mainland Jakarta, used only to keep sample points on land.
const studyArea = polygon([[
  [106.69, -6.095], [106.76, -6.1], [106.8, -6.115], [106.84, -6.12], [106.88, -6.105], [106.93, -6.1],
  [106.97, -6.09], [106.97, -6.25], [106.92, -6.37], [106.8, -6.37], [106.73, -6.3], [106.69, -6.2], [106.69, -6.095],
]]);

// [area, lat, lon, demand weight, machine weight]. Machine weight is lower than demand in a few
// areas on purpose, so the whitespace analysis has real gaps to find.
const AREAS = [
  ["Sudirman", -6.225, 106.808, 1.0, 1.2],
  ["Kuningan", -6.23, 106.83, 0.9, 0.5],
  ["Thamrin", -6.19, 106.822, 0.85, 1.0],
  ["Kelapa Gading", -6.16, 106.905, 0.8, 0.9],
  ["Mangga Dua", -6.135, 106.825, 0.65, 0.6],
  ["Grogol", -6.165, 106.79, 0.65, 0.8],
  ["Pluit", -6.12, 106.79, 0.7, 0.15],
  ["Cempaka Putih", -6.175, 106.87, 0.6, 0.1],
  ["Kemang", -6.265, 106.815, 0.6, 0.6],
  ["Kebayoran Baru", -6.245, 106.795, 0.6, 0.6],
  ["Tebet", -6.23, 106.852, 0.55, 1.1],
  ["Cawang", -6.245, 106.87, 0.55, 0.4],
  ["Cengkareng", -6.15, 106.735, 0.55, 0.5],
  ["Pulogadung", -6.195, 106.9, 0.5, 0.5],
  ["Pasar Minggu", -6.285, 106.845, 0.5, 0.3],
  ["Cilandak", -6.29, 106.8, 0.45, 0.4],
];

const SIGMA = 0.02;
function rawDemand(lon, lat) {
  // Max, not sum: neighbouring hotspots shouldn't merge into one giant peak.
  return AREAS.reduce((s, [, alat, alon, w]) => {
    const d2 = (lon - alon) ** 2 + (lat - alat) ** 2;
    return Math.max(s, w * Math.exp(-d2 / (2 * SIGMA * SIGMA)));
  }, 0);
}
const nearestArea = (lon, lat) =>
  AREAS.reduce((best, a) => ((lon - a[2]) ** 2 + (lat - a[1]) ** 2 < (lon - best[2]) ** 2 + (lat - best[1]) ** 2 ? a : best))[0];

// Demand grid
const grid = hexGrid([106.69, -6.375, 106.975, -6.09], 0.6, { units: "kilometers" });
const cells = [];
for (const cell of grid.features) {
  const ring = cell.geometry.coordinates[0];
  const cx = ring.slice(0, 6).reduce((s, c) => s + c[0], 0) / 6;
  const cy = ring.slice(0, 6).reduce((s, c) => s + c[1], 0) / 6;
  if (!booleanPointInPolygon(point([cx, cy]), studyArea)) continue;
  cells.push({ ring, cx, cy, raw: rawDemand(cx, cy) * (0.85 + rand() * 0.3) });
}
const maxRaw = Math.max(...cells.map((c) => c.raw));
const demand = {
  type: "FeatureCollection",
  features: cells.map((c, i) => ({
    type: "Feature",
    geometry: { type: "Polygon", coordinates: [c.ring.map(([x, y]) => [r5(x), r5(y)])] },
    properties: {
      id: `h${String(i + 1).padStart(4, "0")}`,
      score: Math.round((c.raw / maxRaw) * 100),
      area: nearestArea(c.cx, c.cy),
      cx: r5(c.cx),
      cy: r5(c.cy),
    },
  })),
};

// Branches
const BRANCHES = [
  ["KC", "Sudirman"], ["KC", "Kelapa Gading"], ["KC", "Grogol"], ["KCP", "Kuningan"],
  ["KCP", "Tebet"], ["KCP", "Cengkareng"], ["KCP", "Kemang"], ["KCP", "Pulogadung"],
];
const branches = {
  type: "FeatureCollection",
  features: BRANCHES.map(([kind, area], i) => {
    const a = AREAS.find((x) => x[0] === area);
    return {
      type: "Feature",
      geometry: { type: "Point", coordinates: [r5(a[2] + 0.002), r5(a[1] - 0.002)] },
      properties: { id: `B${String(i + 1).padStart(2, "0")}`, kind, area },
    };
  }),
};

// Machines
const points = [];
for (const b of branches.features) {
  const [x, y] = b.geometry.coordinates;
  points.push({ lon: x + 0.0004, lat: y, site: "branch" });
}
// A deliberate tight cluster in Tebet so overlap and relocation show up.
for (const [dx, dy] of [[0.002, 0.001], [0.0035, -0.0015], [-0.001, 0.0025]]) {
  points.push({ lon: 106.852 + dx, lat: -6.23 + dy, site: "minimarket" });
}
while (points.length < 62) {
  const a = pick(AREAS.map((x) => [x, x[4]]));
  const lon = a[2] + gauss() * 0.011;
  const lat = a[1] + gauss() * 0.011;
  if (!booleanPointInPolygon(point([lon, lat]), studyArea)) continue;
  points.push({ lon, lat, site: pick([["minimarket", 40], ["mall", 20], ["office", 20], ["gas_station", 10], ["hospital", 10]]) });
}

const metres = (a, b) => {
  const R = 6371000, toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat), dLon = toRad(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
};

const machines = {
  type: "FeatureCollection",
  features: points.map((p, i) => {
    const neighbours = points.filter((q) => q !== p && metres(p, q) <= 500).length;
    const local = rawDemand(p.lon, p.lat) / maxRaw;
    const tx = Math.round(((40 + local * 380) / (1 + 0.8 * neighbours)) * (0.7 + rand() * 0.6));
    const offsite = p.site !== "branch";
    return {
      type: "Feature",
      geometry: { type: "Point", coordinates: [r5(p.lon), r5(p.lat)] },
      properties: {
        id: `ATM-${String(i + 1).padStart(3, "0")}`,
        type: pick([["ATM", 65], ["CRM", 25], ["CDM", 10]]),
        site: p.site,
        area: nearestArea(p.lon, p.lat),
        hours: p.site === "mall" ? "10-22" : "24h",
        tx_per_day: tx,
        deposit_share: Math.round((offsite ? 0.15 + rand() * 0.4 : 0.05 + rand() * 0.3) * 100) / 100,
        availability_30d: Math.round((0.93 + rand() * 0.069) * 1000) / 1000,
        status: pick([["online", 90], ["offline", 6], ["fault", 4]]),
      },
    };
  }),
};

// Competitor ATMs of three fictional banks, generated after everything else so the
// other files stay byte-identical. They follow demand, not Bank Contoh's own gaps.
const competitorPoints = [];
while (competitorPoints.length < 45) {
  const a = pick(AREAS.map((x) => [x, x[3]]));
  const lon = a[2] + gauss() * 0.012;
  const lat = a[1] + gauss() * 0.012;
  if (!booleanPointInPolygon(point([lon, lat]), studyArea)) continue;
  competitorPoints.push({ lon, lat });
}
const competitors = {
  type: "FeatureCollection",
  features: competitorPoints.map((p, i) => ({
    type: "Feature",
    geometry: { type: "Point", coordinates: [r5(p.lon), r5(p.lat)] },
    properties: {
      id: `CMP-${String(i + 1).padStart(3, "0")}`,
      brand: pick([["A", 45], ["B", 35], ["C", 20]]),
      area: nearestArea(p.lon, p.lat),
    },
  })),
};

for (const [name, fc] of [["demand", demand], ["branches", branches], ["machines", machines], ["competitors", competitors]]) {
  writeFileSync(new URL(`${name}.geojson`, OUT), JSON.stringify(fc));
}
console.log(`demand cells: ${demand.features.length}, branches: ${branches.features.length}, machines: ${machines.features.length}, competitors: ${competitors.features.length}`);
