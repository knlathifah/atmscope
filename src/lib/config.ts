export type MapboxConfig =
  | { ok: true; token: string }
  | { ok: false; reason: "missing" | "secret-token" | "malformed" };

// NEXT_PUBLIC_* is inlined at build time, so it must be read through the literal name.
export function getMapboxConfig(raw = process.env.NEXT_PUBLIC_MAPBOX_TOKEN): MapboxConfig {
  const token = raw?.trim();
  if (!token) return { ok: false, reason: "missing" };
  if (token.startsWith("sk.")) return { ok: false, reason: "secret-token" };
  if (!/^pk\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(token)) return { ok: false, reason: "malformed" };
  return { ok: true, token };
}

export const MAP_DEFAULTS = {
  style: "mapbox://styles/mapbox/light-v11",
  center: [106.83, -6.215] as [number, number],
  zoom: 10.6,
  minZoom: 9,
  maxBounds: [
    [106.4, -6.6],
    [107.3, -5.85],
  ] as [[number, number], [number, number]],
};

// Recommendation colours, checked at >= 3:1 against white and the light basemap.
// Every use is paired with a text label; colour is never the only signal.
export const REC_COLORS = {
  relocate: "#dc2626",
  upgrade_crm: "#7c3aed",
  add_unit: "#b45309",
  keep: "#0d9488",
} as const;

export const MAP_COLORS = {
  accent: "#4264fb",
  outline: "#ffffff",
  highlight: "#111827",
  demand: "#4264fb",
  overlap: "#16a34a",
  competitor: "#c026d3",
} as const;
