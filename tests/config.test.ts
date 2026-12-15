import { describe, expect, it } from "vitest";
import { getMapboxConfig } from "@/lib/config";

describe("getMapboxConfig", () => {
  it("reports a missing token", () => {
    expect(getMapboxConfig("")).toEqual({ ok: false, reason: "missing" });
    expect(getMapboxConfig(undefined)).toEqual({ ok: false, reason: "missing" });
  });
  it("refuses secret tokens in the client", () => {
    expect(getMapboxConfig("sk.abc.def")).toEqual({ ok: false, reason: "secret-token" });
  });
  it("refuses malformed tokens", () => {
    expect(getMapboxConfig("pk.only-one-part")).toEqual({ ok: false, reason: "malformed" });
  });
  it("accepts a public token shape", () => {
    expect(getMapboxConfig(" pk.test-only.not_a_real_token ")).toEqual({ ok: true, token: "pk.test-only.not_a_real_token" });
  });
});
