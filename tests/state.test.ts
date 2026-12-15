import { describe, expect, it } from "vitest";
import { DEFAULT_STATE, parseState, serializeState } from "@/lib/url-state";

describe("url state", () => {
  it("defaults to English with an empty query", () => {
    expect(parseState(new URLSearchParams(""))).toEqual(DEFAULT_STATE);
    expect(DEFAULT_STATE.lang).toBe("en");
    expect(serializeState(DEFAULT_STATE)).toBe("");
  });

  it("round-trips non-default values", () => {
    const s = { ...DEFAULT_STATE, lang: "id" as const, view: "opportunities" as const, selected: "C2", type: "CRM" as const, walk: 10 as const };
    expect(parseState(new URLSearchParams(serializeState(s)))).toEqual(s);
  });

  it("drops unknown or unsafe values", () => {
    expect(parseState(new URLSearchParams("lang=fr&view=admin&sel=<x>&type=POS&walk=60"))).toEqual(DEFAULT_STATE);
  });
});
