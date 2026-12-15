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
  style: "mapbox://styles/mapbox/satellite-streets-v12",
  center: [106.83, -6.215] as [number, number],
  zoom: 10.6,
  minZoom: 9,
  maxBounds: [
    [106.4, -6.6],
    [107.3, -5.85],
  ] as [[number, number], [number, number]],
};

// Recommendation colours. Every use is paired with a text label; colour is never the only signal.
export const REC_COLORS = {
  relocate: "#f7894a",
  upgrade_crm: "#3bc9db",
  add_unit: "#b197fc",
  keep: "#cbd5e1",
} as const;

// Map-only colours, picked to stay readable on satellite imagery.
export const MAP_COLORS = {
  accent: "#4264fb",
  outline: "#0f172a",
  highlight: "#ffffff",
  demand: "#facc15",
} as const;
