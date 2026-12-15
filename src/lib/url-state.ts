import { RECOMMENDATIONS, type Recommendation } from "./analysis";
import { MACHINE_TYPES, type MachineType } from "./datasets/schemas";
import { DEFAULT_LANG, LANGS, type Lang } from "@/i18n";

export type View = "network" | "opportunities";
export type SiteFilter = "all" | "onsite" | "offsite";
export type WalkMinutes = 5 | 10;

export type PlannerState = {
  lang: Lang;
  view: View;
  selected: string | null;
  type: MachineType | "all";
  site: SiteFilter;
  rec: Recommendation | "all";
  walk: WalkMinutes;
};

export const DEFAULT_STATE: PlannerState = {
  lang: DEFAULT_LANG,
  view: "network",
  selected: null,
  type: "all",
  site: "all",
  rec: "all",
  walk: 5,
};

const ID = /^[A-Za-z0-9-]{1,24}$/;
const oneOf = <T extends string>(list: readonly T[], v: string | null, fallback: T): T =>
  v !== null && (list as readonly string[]).includes(v) ? (v as T) : fallback;

export function parseState(p: URLSearchParams): PlannerState {
  const sel = p.get("sel");
  return {
    lang: oneOf(LANGS, p.get("lang"), DEFAULT_STATE.lang),
    view: oneOf(["network", "opportunities"] as const, p.get("view"), DEFAULT_STATE.view),
    selected: sel && ID.test(sel) ? sel : null,
    type: oneOf([...MACHINE_TYPES, "all"] as const, p.get("type"), "all"),
    site: oneOf(["all", "onsite", "offsite"] as const, p.get("site"), "all"),
    rec: oneOf([...RECOMMENDATIONS, "all"] as const, p.get("rec"), "all"),
    walk: p.get("walk") === "10" ? 10 : 5,
  };
}

// Only non-default values go in the URL, so the shared link stays short.
export function serializeState(s: PlannerState): string {
  const p = new URLSearchParams();
  if (s.lang !== DEFAULT_STATE.lang) p.set("lang", s.lang);
  if (s.view !== DEFAULT_STATE.view) p.set("view", s.view);
  if (s.selected) p.set("sel", s.selected);
  if (s.type !== "all") p.set("type", s.type);
  if (s.site !== "all") p.set("site", s.site);
  if (s.rec !== "all") p.set("rec", s.rec);
  if (s.walk !== DEFAULT_STATE.walk) p.set("walk", String(s.walk));
  const q = p.toString();
  return q ? `?${q}` : "";
}
