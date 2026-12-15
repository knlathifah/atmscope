import { z } from "zod";
import type { Feature, Polygon } from "geojson";
import type { LngLat } from "./geo";

const response = z.object({
  type: z.literal("FeatureCollection"),
  features: z
    .array(
      z.object({
        type: z.literal("Feature"),
        geometry: z.object({ type: z.literal("Polygon"), coordinates: z.array(z.array(z.tuple([z.number(), z.number()]))) }),
        properties: z.record(z.string(), z.unknown()).optional(),
      }),
    )
    .min(1),
});

const MAX_ENTRIES = 50;
const cache = new Map<string, Promise<Feature<Polygon>>>();

// Each call costs one Isochrone API request; repeat clicks on the same spot are served from memory.
export function fetchWalkingReach(
  token: string,
  [lon, lat]: LngLat,
  minutes: number,
  fetchImpl: typeof fetch = fetch,
): Promise<Feature<Polygon>> {
  const key = `${lon.toFixed(4)},${lat.toFixed(4)},${minutes}`;
  const hit = cache.get(key);
  if (hit) return hit;

  const url =
    `https://api.mapbox.com/isochrone/v1/mapbox/walking/${lon.toFixed(5)},${lat.toFixed(5)}` +
    `?contours_minutes=${minutes}&polygons=true&access_token=${encodeURIComponent(token)}`;

  const request = fetchImpl(url)
    .then(async (res) => {
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const fc = response.parse(await res.json());
      return { type: "Feature", properties: { minutes }, geometry: fc.features[0]!.geometry } as Feature<Polygon>;
    })
    .catch((err: unknown) => {
      cache.delete(key);
      throw err;
    });

  if (cache.size >= MAX_ENTRIES) cache.delete(cache.keys().next().value!);
  cache.set(key, request);
  return request;
}

export function clearReachCache() {
  cache.clear();
}
