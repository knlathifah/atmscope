import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { branchCollection, competitorCollection, demandCollection, machineCollection } from "@/lib/datasets/schemas";

const load = (n: string) => JSON.parse(readFileSync(`public/data/${n}.geojson`, "utf8"));

describe("sample data", () => {
  it("matches the schemas", () => {
    expect(machineCollection.safeParse(load("machines")).success).toBe(true);
    expect(branchCollection.safeParse(load("branches")).success).toBe(true);
    expect(demandCollection.safeParse(load("demand")).success).toBe(true);
    expect(competitorCollection.safeParse(load("competitors")).success).toBe(true);
  });

  it("rejects points outside the study area", () => {
    const bad = load("machines");
    bad.features[0].geometry.coordinates = [0, 0];
    expect(machineCollection.safeParse(bad).success).toBe(false);
  });

  it("rejects duplicate machine ids", () => {
    const bad = load("machines");
    bad.features.push(structuredClone(bad.features[0]));
    expect(machineCollection.safeParse(bad).success).toBe(false);
  });

  it("carries no cash level or replenishment fields", () => {
    const keys = new Set(load("machines").features.flatMap((f: { properties: object }) => Object.keys(f.properties)));
    for (const k of keys) expect(k).not.toMatch(/cash|replenish|cit/i);
  });
});
