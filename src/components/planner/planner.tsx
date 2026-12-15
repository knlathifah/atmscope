"use client";

import circle from "@turf/circle";
import type { Feature, FeatureCollection, LineString, Point, Polygon } from "geojson";
import dynamic from "next/dynamic";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { MapNotice } from "@/components/map/map-notice";
import type { HoverInfo, LayerKey, LayerVisibility, MapCandidateProps, MapMachineProps } from "@/components/map/map-view";
import { fmt, I18nProvider, useI18n, type Lang } from "@/i18n";
import { en } from "@/i18n/en";
import { id as idDict } from "@/i18n/id";
import {
  analyzeNetwork,
  competitorsInside,
  countWithin,
  findWhitespace,
  overlapLines,
  RECOMMENDATIONS,
  RULES,
  summarizeCatchment,
} from "@/lib/analysis";
import { getMapboxConfig } from "@/lib/config";
import { sampleProvider, type NetworkData } from "@/lib/datasets/registry";
import type { Competitor, DemandCell, Machine } from "@/lib/datasets/schemas";
import type { LngLat } from "@/lib/geo";
import { fetchWalkingReach } from "@/lib/isochrone";
import { parseState, serializeState, type PlannerState, type View, type WalkMinutes } from "@/lib/url-state";
import { AppHeader } from "./app-header";
import type { ReachState } from "./catchment-block";
import { MachineDetail } from "./machine-detail";
import { HoverTooltip, LayersPanel, SearchBox, type SearchItem, type TooltipRow } from "./map-overlays";
import { AreaWidget, FiltersWidget, MachineList, NetworkIntro, RecommendationWidget } from "./network-panel";
import { CandidateDetail, CandidateList, OpportunitiesIntro } from "./opportunities-panel";

const MapView = dynamic(() => import("@/components/map/map-view"), { ssr: false });

type Load = { status: "loading" } | { status: "error"; message: string } | { status: "ready"; data: NetworkData };

export function Planner() {
  const params = useSearchParams();
  const [state, setState] = useState<PlannerState>(() => parseState(new URLSearchParams(params.toString())));
  const update = useCallback((patch: Partial<PlannerState>) => setState((s) => ({ ...s, ...patch })), []);

  useEffect(() => {
    window.history.replaceState(null, "", `${window.location.pathname}${serializeState(state)}`);
  }, [state]);

  useEffect(() => {
    document.documentElement.lang = state.lang;
    document.title = (state.lang === "id" ? idDict : en).meta.title;
  }, [state.lang]);

  return (
    <I18nProvider lang={state.lang}>
      <div className="flex h-dvh flex-col">
        <AppHeader
          view={state.view}
          onView={(view) => update({ view, selected: null })}
          onLang={(lang: Lang) => update({ lang })}
        />
        <Workspace state={state} update={update} />
      </div>
    </I18nProvider>
  );
}

const PRIORITY = Object.fromEntries(RECOMMENDATIONS.map((r, i) => [r, i]));

const DEFAULT_LAYERS: Record<View, LayerVisibility> = {
  network: { recommendation: true, overlap: true, branches: true, competitors: true, demand: false, candidates: false },
  opportunities: { recommendation: true, overlap: false, branches: true, competitors: true, demand: true, candidates: true },
};

function Workspace({ state, update }: { state: PlannerState; update: (p: Partial<PlannerState>) => void }) {
  const { t, num } = useI18n();
  const mapbox = useMemo(() => getMapboxConfig(), []);
  const [load, setLoad] = useState<Load>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  const [layersByView, setLayersByView] = useState(DEFAULT_LAYERS);
  const [layersOpen, setLayersOpen] = useState(
    () => typeof window === "undefined" || window.matchMedia("(min-width: 1024px)").matches,
  );
  const [hover, setHover] = useState<HoverInfo>(null);

  useEffect(() => {
    const ctrl = new AbortController();
    sampleProvider
      .load(ctrl.signal)
      .then((data) => setLoad({ status: "ready", data }))
      .catch((err: unknown) => {
        if (!ctrl.signal.aborted) setLoad({ status: "error", message: err instanceof Error ? err.message : String(err) });
      });
    return () => ctrl.abort();
  }, [attempt]);

  const data = load.status === "ready" ? load.data : null;
  const machines = useMemo(() => data?.machines.features ?? [], [data]);
  const demand = useMemo(() => data?.demand.features ?? [], [data]);
  const competitors = useMemo(() => data?.competitors.features ?? [], [data]);
  const analysis = useMemo(() => analyzeNetwork(machines), [machines]);
  const candidates = useMemo(
    () => (data ? findWhitespace(demand, machines, data.branches.features) : []),
    [data, demand, machines],
  );

  const visible = useMemo(
    () =>
      machines
        .filter((m) => state.type === "all" || m.properties.type === state.type)
        .filter((m) => state.site === "all" || (m.properties.site === "branch") === (state.site === "onsite"))
        .filter((m) => state.rec === "all" || analysis.insights.get(m.properties.id)?.recommendation === state.rec)
        .sort(
          (a, b) =>
            PRIORITY[analysis.insights.get(a.properties.id)!.recommendation]! -
              PRIORITY[analysis.insights.get(b.properties.id)!.recommendation]! ||
            b.properties.tx_per_day - a.properties.tx_per_day,
        ),
    [machines, analysis, state.type, state.site, state.rec],
  );

  const selectedMachine =
    state.view === "network" ? (machines.find((m) => m.properties.id === state.selected) ?? null) : null;
  const selectedCandidate =
    state.view === "opportunities" ? (candidates.find((c) => c.id === state.selected) ?? null) : null;
  const target = selectedMachine
    ? { key: selectedMachine.properties.id, coordinates: selectedMachine.geometry.coordinates }
    : selectedCandidate
      ? { key: selectedCandidate.id, coordinates: selectedCandidate.coordinates }
      : null;

  const { reach, polygon } = useReach(mapbox.ok ? mapbox.token : null, target, state.walk, machines, demand, competitors);
  const competitorsNearby = target ? countWithin(target.coordinates, competitors, RULES.overlapRadiusM) : 0;

  const ring = useMemo<Feature<Polygon> | null>(
    () =>
      selectedMachine
        ? circle(selectedMachine.geometry.coordinates, RULES.overlapRadiusM / 1000, { steps: 64, units: "kilometers" })
        : null,
    [selectedMachine],
  );

  const mapMachines = useMemo<FeatureCollection<Point, MapMachineProps>>(
    () => ({
      type: "FeatureCollection",
      features: (state.view === "network" ? visible : machines).map((m) => ({
        type: "Feature",
        geometry: m.geometry,
        properties: { id: m.properties.id, rec: analysis.insights.get(m.properties.id)!.recommendation },
      })),
    }),
    [state.view, visible, machines, analysis],
  );
  const mapOverlap = useMemo<FeatureCollection<LineString>>(
    () => ({
      type: "FeatureCollection",
      features: overlapLines(visible, analysis.insights).map((l) => ({
        type: "Feature",
        properties: { id: `${l.a}-${l.b}` },
        geometry: { type: "LineString", coordinates: l.coordinates },
      })),
    }),
    [visible, analysis],
  );
  const mapCandidates = useMemo<FeatureCollection<Point, MapCandidateProps>>(
    () => ({
      type: "FeatureCollection",
      features: candidates.map((c) => ({
        type: "Feature",
        geometry: { type: "Point", coordinates: c.coordinates },
        properties: { id: c.id, rank: c.rank },
      })),
    }),
    [candidates],
  );

  const searchItems: SearchItem[] =
    state.view === "network"
      ? machines.map((m) => ({ id: m.properties.id, label: m.properties.id, detail: `${t.site[m.properties.site]} ${m.properties.area}` }))
      : candidates.map((c) => ({ id: c.id, label: `#${c.rank}`, detail: c.area }));

  const tooltipRows = ((): TooltipRow[] => {
    if (!hover) return [];
    if (hover.kind === "machine") {
      const m = machines.find((x) => x.properties.id === hover.id);
      if (!m) return [];
      return [
        [t.tooltip.id, `${m.properties.id} · ${m.properties.type}`],
        [t.tooltip.site, `${t.site[m.properties.site]} · ${m.properties.area}`],
        [t.tooltip.recommendation, t.rec[analysis.insights.get(m.properties.id)!.recommendation]],
      ];
    }
    if (hover.kind === "competitor") {
      const c = competitors.find((x) => x.properties.id === hover.id);
      if (!c) return [];
      return [
        [t.tooltip.brand, fmt(t.competitor.brand, { b: c.properties.brand })],
        [t.tooltip.site, c.properties.area],
      ];
    }
    if (hover.kind === "candidate") {
      const c = candidates.find((x) => x.id === hover.id);
      if (!c) return [];
      return [
        [t.tooltip.kind, `${t.map.candidate} #${c.rank}`],
        [t.tooltip.site, c.area],
        [t.tooltip.score, num(c.score)],
      ];
    }
    const b = data?.branches.features.find((x) => x.properties.id === hover.id);
    return b ? [[t.tooltip.kind, t.map.branch], [t.tooltip.site, `${b.properties.kind} ${b.properties.area}`]] : [];
  })();

  const select = useCallback((id: string | null) => update({ selected: id }), [update]);
  const onWalk = (walk: WalkMinutes) => update({ walk });
  const layers = layersByView[state.view];
  const toggleLayer = (key: LayerKey) =>
    setLayersByView((all) => ({ ...all, [state.view]: { ...all[state.view], [key]: !all[state.view][key] } }));
  const panelProps = { all: machines, visible, analysis, state, update };

  return (
    <main className="grid min-h-0 flex-1 grid-rows-[minmax(300px,55dvh)_minmax(0,1fr)] lg:grid-cols-[minmax(0,1fr)_380px] lg:grid-rows-1">
      <div className="relative min-h-0">
        {!mapbox.ok ? (
          <MapNotice title={t.map.notConfiguredTitle}>
            {mapbox.reason === "secret-token" ? t.map.secretTokenBody : t.map.notConfiguredBody}
          </MapNotice>
        ) : !data ? (
          <MapNotice title={t.map.loading}>{t.common.loading}</MapNotice>
        ) : (
          <>
            <MapView
              token={mapbox.token}
              view={state.view}
              machines={mapMachines}
              branches={data.branches as FeatureCollection<Point>}
              demand={data.demand as FeatureCollection<Polygon>}
              competitors={data.competitors as FeatureCollection<Point>}
              overlap={mapOverlap}
              candidates={mapCandidates}
              selected={
                target
                  ? { id: target.key, source: selectedMachine ? "machines" : "candidates", coordinates: target.coordinates }
                  : null
              }
              ring={ring}
              reach={polygon}
              layers={layers}
              onSelect={select}
              onHover={setHover}
              messages={{ rejectedTitle: t.map.rejectedTitle, rejectedBody: t.map.rejectedBody, region: t.map.region }}
            />
            <SearchBox items={searchItems} onPick={select} />
            <LayersPanel view={state.view} layers={layers} onToggle={toggleLayer} open={layersOpen} onOpenChange={setLayersOpen} />
            <HoverTooltip hover={hover} rows={tooltipRows} />
          </>
        )}
      </div>

      <aside
        aria-label={t.widgets.title}
        className="grain min-h-0 space-y-3 overflow-y-auto border-t border-line bg-surface-2 p-3 lg:border-t-0 lg:border-l"
      >
        {state.view === "network" ? <NetworkIntro all={machines} /> : <OpportunitiesIntro />}

        {load.status === "loading" && <p className="px-1 text-sm text-fg-2">{t.common.loading}</p>}
        {load.status === "error" && (
          <div className="rounded-lg border border-line bg-surface p-4" role="alert">
            <p className="text-sm">{t.common.loadError.replace("{message}", load.message)}</p>
            <button
              type="button"
              onClick={() => {
                setLoad({ status: "loading" });
                setAttempt((n) => n + 1);
              }}
              className="mt-3 h-10 rounded-md border border-line-strong px-4 text-sm transition-colors hover:border-fg"
            >
              {t.common.retry}
            </button>
          </div>
        )}

        {load.status === "ready" && state.view === "network" && (
          <>
            {selectedMachine && (
              <MachineDetail
                machine={selectedMachine}
                insight={analysis.insights.get(selectedMachine.properties.id)!}
                medianTx={analysis.medianTx}
                walk={state.walk}
                onWalk={onWalk}
                reach={reach}
                competitorsNearby={competitorsNearby}
                onClose={() => select(null)}
              />
            )}
            <RecommendationWidget {...panelProps} />
            <FiltersWidget {...panelProps} />
            <AreaWidget {...panelProps} />
            <MachineList {...panelProps} />
          </>
        )}
        {load.status === "ready" && state.view === "opportunities" && (
          <>
            {selectedCandidate && (
              <CandidateDetail
                candidate={selectedCandidate}
                competitorsNearby={competitorsNearby}
                walk={state.walk}
                onWalk={onWalk}
                reach={reach}
                onClose={() => select(null)}
              />
            )}
            <CandidateList candidates={candidates} selected={state.selected} onSelect={select} />
          </>
        )}

        <p className="px-1 pb-2 text-xs leading-relaxed text-muted">{t.footer.note}</p>
      </aside>
    </main>
  );
}

type ReachResult = { key: string; state: ReachState; polygon: Feature<Polygon> | null };

function useReach(
  token: string | null,
  target: { key: string; coordinates: LngLat } | null,
  walk: WalkMinutes,
  machines: Machine[],
  demand: DemandCell[],
  competitors: Competitor[],
): { reach: ReachState; polygon: Feature<Polygon> | null } {
  const [result, setResult] = useState<ReachResult | null>(null);
  const requestKey = target ? `${target.key}:${walk}` : null;
  const lon = target?.coordinates[0];
  const lat = target?.coordinates[1];

  useEffect(() => {
    if (!token || !requestKey || lon === undefined || lat === undefined) return;
    let cancelled = false;
    // Short delay so arrowing through a list doesn't fire one API call per row.
    const timer = setTimeout(() => {
      fetchWalkingReach(token, [lon, lat], walk)
        .then((polygon) => {
          if (cancelled) return;
          setResult({
            key: requestKey,
            polygon,
            state: {
              status: "ready",
              summary: { ...summarizeCatchment(polygon, machines, demand), competitors: competitorsInside(polygon, competitors) },
            },
          });
        })
        .catch((err: unknown) => {
          if (cancelled) return;
          setResult({
            key: requestKey,
            polygon: null,
            state: { status: "error", detail: err instanceof Error ? err.message : String(err) },
          });
        });
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [token, requestKey, lon, lat, walk, machines, demand, competitors]);

  if (!target) return { reach: { status: "idle" }, polygon: null };
  if (!token) return { reach: { status: "no-token" }, polygon: null };
  if (result?.key !== requestKey) return { reach: { status: "loading" }, polygon: null };
  return { reach: result.state, polygon: result.polygon };
}

