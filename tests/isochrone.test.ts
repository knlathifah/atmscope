import { beforeEach, describe, expect, it, vi } from "vitest";
import { clearReachCache, fetchWalkingReach } from "@/lib/isochrone";

const ok = () =>
  new Response(
    JSON.stringify({
      type: "FeatureCollection",
      features: [{ type: "Feature", properties: {}, geometry: { type: "Polygon", coordinates: [[[1, 1], [2, 1], [1, 2], [1, 1]]] } }],
    }),
  );

describe("fetchWalkingReach", () => {
  beforeEach(() => clearReachCache());

  it("calls the API once per spot and minutes", async () => {
    const f = vi.fn(async () => ok());
    await fetchWalkingReach("pk.a.b", [106.80001, -6.2], 5, f);
    await fetchWalkingReach("pk.a.b", [106.80002, -6.2], 5, f);
    await fetchWalkingReach("pk.a.b", [106.8, -6.2], 10, f);
    expect(f).toHaveBeenCalledTimes(2);
    expect(String((f.mock.calls[0] as unknown[])[0])).toContain("/isochrone/v1/mapbox/walking/106.80001,-6.20000?contours_minutes=5");
  });

  it("does not cache failures", async () => {
    const f = vi.fn(async () => new Response("", { status: 429 }));
    await expect(fetchWalkingReach("pk.a.b", [106.8, -6.2], 5, f)).rejects.toThrow("HTTP 429");
    await expect(fetchWalkingReach("pk.a.b", [106.8, -6.2], 5, f)).rejects.toThrow();
    expect(f).toHaveBeenCalledTimes(2);
  });
});
