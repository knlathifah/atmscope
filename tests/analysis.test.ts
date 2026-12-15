import { describe, expect, it } from "vitest";
import {
  analyzeNetwork,
  competitorsInside,
  countWithin,
  findWhitespace,
  overlapLines,
  RULES,
  summarizeCatchment,
} from "@/lib/analysis";
import type { Branch, DemandCell, Machine } from "@/lib/datasets/schemas";
import { distanceM } from "@/lib/geo";

const machine = (id: string, lon: number, lat: number, over: Partial<Machine["properties"]> = {}): Machine => ({
  type: "Feature",
  geometry: { type: "Point", coordinates: [lon, lat] },
  properties: {
    id,
    type: "ATM",
    site: "minimarket",
    area: "Test",
    hours: "24h",
    tx_per_day: 100,
    deposit_share: 0.1,
    availability_30d: 0.99,
    status: "online",
    ...over,
  },
});

const cell = (id: string, lon: number, lat: number, score: number): DemandCell => ({
  type: "Feature",
  geometry: { type: "Polygon", coordinates: [[[lon, lat], [lon + 0.001, lat], [lon, lat + 0.001], [lon, lat]]] },
  properties: { id, score, area: "Test", cx: lon, cy: lat },
});

const branch: Branch = {
  type: "Feature",
  geometry: { type: "Point", coordinates: [106.9, -6.2] },
  properties: { id: "B01", kind: "KC", area: "Test" },
};

describe("distanceM", () => {
  it("is about 111 km per degree of latitude", () => {
    expect(distanceM([106.8, -6.2], [106.8, -5.2])).toBeCloseTo(111195, -2);
  });
});

describe("analyzeNetwork", () => {
  // Three crowded machines (one quiet), plus spread-out ones that set the median at 100.
  const crowd = [
    machine("A", 106.8, -6.2, { tx_per_day: 30 }),
    machine("B", 106.801, -6.2),
    machine("C", 106.8, -6.201),
  ];
  const spread = [
    machine("D", 106.85, -6.25, { tx_per_day: 250 }),
    machine("E", 106.75, -6.15, { tx_per_day: 140, deposit_share: 0.5 }),
    machine("F", 106.75, -6.25, { tx_per_day: 140, deposit_share: 0.5, type: "CRM" }),
    machine("G", 106.85, -6.15),
  ];
  const { medianTx, insights } = analyzeNetwork([...crowd, ...spread]);

  it("uses the network median", () => expect(medianTx).toBe(100));
  it("relocates a quiet machine with crowded neighbours", () => {
    expect(insights.get("A")).toMatchObject({ recommendation: "relocate", band: "low", reasons: ["low_util", "crowded"] });
    expect(insights.get("A")!.neighbours).toEqual(["B", "C"]);
  });
  it("never relocates a machine that belongs to a branch", () => {
    const atBranch = analyzeNetwork([
      machine("X", 106.8, -6.2, { tx_per_day: 10, site: "branch" }),
      ...crowd.slice(1),
      ...spread,
    ]);
    expect(atBranch.insights.get("X")).toMatchObject({ recommendation: "keep", reasons: ["low_util", "branch_bound"] });
  });
  it("adds a unit when far above the median", () => {
    expect(insights.get("D")!.recommendation).toBe("add_unit");
    expect(insights.get("D")!.utilization).toBeGreaterThan(RULES.addUnitUtil);
  });
  it("upgrades a busy deposit-heavy ATM, but not a machine that's already a CRM", () => {
    expect(insights.get("E")!.recommendation).toBe("upgrade_crm");
    expect(insights.get("F")!.recommendation).toBe("keep");
  });
  it("keeps normal machines", () => expect(insights.get("G")!.recommendation).toBe("keep"));
  it("explains a quiet machine it keeps", () => {
    const solo = analyzeNetwork([machine("S", 106.7, -6.3, { tx_per_day: 20 }), ...spread]);
    expect(solo.insights.get("S")).toMatchObject({ recommendation: "keep", reasons: ["low_util", "isolated"] });
  });
});

describe("findWhitespace", () => {
  it("returns high-demand cells far from machines, spaced apart, best first", () => {
    const demand = [
      cell("h1", 106.8, -6.2, 90), // has a machine on it
      cell("h2", 106.9, -6.3, 95),
      cell("h3", 106.9005, -6.3, 94), // too close to h2
      cell("h4", 106.7, -6.1, 70),
      cell("h5", 106.75, -6.35, 20), // demand too low
    ];
    const out = findWhitespace(demand, [machine("A", 106.8, -6.2)], [branch]);
    expect(out.map((c) => [c.id, c.score])).toEqual([
      ["C1", 95],
      ["C2", 70],
    ]);
    expect(out[0]!.nearestMachineM).toBeGreaterThan(RULES.whitespaceCoverageM);
  });
});

describe("summarizeCatchment", () => {
  it("counts machines and demand inside the polygon", () => {
    const area = {
      type: "Feature" as const,
      properties: {},
      geometry: {
        type: "Polygon" as const,
        coordinates: [[[106.79, -6.21], [106.81, -6.21], [106.81, -6.19], [106.79, -6.19], [106.79, -6.21]]],
      },
    };
    const s = summarizeCatchment(
      area,
      [machine("A", 106.8, -6.2), machine("B", 106.9, -6.2)],
      [cell("h1", 106.8, -6.2, 80), cell("h2", 106.805, -6.2, 40), cell("h3", 107, -6.2, 99)],
    );
    expect(s).toEqual({ machineIds: ["A"], cells: 2, avgScore: 60, peakScore: 80 });
  });
});

describe("competitors and overlap lines", () => {
  const comp = (id: string, lon: number, lat: number) => ({
    type: "Feature" as const,
    geometry: { type: "Point" as const, coordinates: [lon, lat] as [number, number] },
    properties: { id, brand: "A" as const, area: "Test" },
  });

  it("counts points within a radius", () => {
    expect(countWithin([106.8, -6.2], [comp("X", 106.801, -6.2), comp("Y", 106.9, -6.2)], 500)).toBe(1);
  });

  it("counts competitors inside a polygon", () => {
    const area = {
      type: "Feature" as const,
      properties: {},
      geometry: {
        type: "Polygon" as const,
        coordinates: [[[106.79, -6.21], [106.81, -6.21], [106.81, -6.19], [106.79, -6.19], [106.79, -6.21]]],
      },
    };
    expect(competitorsInside(area, [comp("X", 106.8, -6.2), comp("Y", 107, -6.2)])).toBe(1);
  });

  it("draws one line per neighbouring pair, only between visible machines", () => {
    const ms = [machine("A", 106.8, -6.2), machine("B", 106.801, -6.2), machine("C", 106.8, -6.201), machine("Z", 106.7, -6.3)];
    const { insights } = analyzeNetwork(ms);
    expect(overlapLines(ms, insights).map((l) => `${l.a}-${l.b}`).sort()).toEqual(["A-B", "A-C", "B-C"]);
    expect(overlapLines(ms.filter((m) => m.properties.id !== "C"), insights).map((l) => `${l.a}-${l.b}`)).toEqual(["A-B"]);
  });
});
