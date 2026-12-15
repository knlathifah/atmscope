"use client";

import circle from "@turf/circle";
import type { Feature, FeatureCollection, Point, Polygon } from "geojson";
import dynamic from "next/dynamic";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { MapNotice } from "@/components/map/map-notice";
import type { MapCandidateProps, MapMachineProps } from "@/components/map/map-view";
import { I18nProvider, useI18n, type Lang } from "@/i18n";
import { en } from "@/i18n/en";
import { id as idDict } from "@/i18n/id";
import {
  analyzeNetwork,
  findWhitespace,
  RECOMMENDATIONS,
  RULES,
  summarizeCatchment,
} from "@/lib/analysis";
import { getMapboxConfig } from "@/lib/config";
import { sampleProvider, type NetworkData } from "@/lib/datasets/registry";
import type { DemandCell, Machine } from "@/lib/datasets/schemas";
import type { LngLat } from "@/lib/geo";
import { fetchWalkingReach } from "@/lib/isochrone";
import { parseState, serializeState, type PlannerState, type WalkMinutes } from "@/lib/url-state";
import { AppHeader } from "./app-header";
import type { ReachState } from "./catchment-block";
import { MachineDetail } from "./machine-detail";
import { MapLegend } from "./map-legend";
import { MachineList, NetworkIntro } from "./network-panel";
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

function Workspace({ state, update }: { state: PlannerState; update: (p: Partial<PlannerState>) => void }) {
  const { t } = useI18n();
  const mapbox = useMemo(() => getMapboxConfig(), []);
  const [load, setLoad] = useState<Load>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);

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

  const { reach, polygon } = useReach(mapbox.ok ? mapbox.token : null, target, state.walk, machines, demand);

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

  const select = useCallback((id: string | null) => update({ selected: id }), [update]);
  const onWalk = (walk: WalkMinutes) => update({ walk });

  return (
    <main className="relative grid min-h-0 flex-1 grid-rows-[minmax(260px,45dvh)_minmax(0,1fr)] lg:block">
      <section className="grain order-2 min-h-0 overflow-y-auto border-t border-line bg-surface lg:absolute lg:top-3 lg:bottom-3 lg:left-3 lg:z-10 lg:w-[420px] lg:rounded-lg lg:border lg:bg-surface/95 lg:shadow-2xl lg:backdrop-blur-sm">
        {state.view === "network" ? (
          <NetworkIntro all={machines} visible={visible} analysis={analysis} state={state} update={update} />
        ) : (
          <OpportunitiesIntro count={candidates.length} />
        )}

        {load.status === "loading" && <p className="p-6 text-sm text-fg-2 lg:px-6">{t.common.loading}</p>}
        {load.status === "error" && (
          <div className="p-6 lg:px-6" role="alert">
            <p className="text-sm">{t.common.loadError.replace("{message}", load.message)}</p>
            <button
              type="button"
              onClick={() => {
                setLoad({ status: "loading" });
                setAttempt((n) => n + 1);
              }}
              className="mt-3 h-11 rounded-md border border-line-strong px-4 text-sm transition-colors hover:border-fg"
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
                onClose={() => select(null)}
              />
            )}
            <MachineList all={machines} visible={visible} analysis={analysis} state={state} update={update} />
          </>
        )}
        {load.status === "ready" && state.view === "opportunities" && (
          <>
            {selectedCandidate && (
              <CandidateDetail
                candidate={selectedCandidate}
                walk={state.walk}
                onWalk={onWalk}
                reach={reach}
                onClose={() => select(null)}
              />
            )}
            <CandidateList candidates={candidates} selected={state.selected} onSelect={select} />
          </>
        )}

        <p className="border-t border-line p-6 text-xs leading-relaxed text-muted lg:px-6">{t.footer.note}</p>
      </section>

      <div className="relative order-1 min-h-0 lg:absolute lg:inset-0">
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
              candidates={mapCandidates}
              selected={
                target
                  ? { id: target.key, source: selectedMachine ? "machines" : "candidates", coordinates: target.coordinates }
                  : null
              }
              ring={ring}
              reach={polygon}
              onSelect={select}
              messages={{ rejectedTitle: t.map.rejectedTitle, rejectedBody: t.map.rejectedBody, region: t.map.region }}
            />
            <MapLegend view={state.view} />
          </>
        )}
      </div>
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
            state: { status: "ready", summary: summarizeCatchment(polygon, machines, demand) },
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
  }, [token, requestKey, lon, lat, walk, machines, demand]);

  if (!target) return { reach: { status: "idle" }, polygon: null };
  if (!token) return { reach: { status: "no-token" }, polygon: null };
  if (result?.key !== requestKey) return { reach: { status: "loading" }, polygon: null };
  return { reach: result.state, polygon: result.polygon };
}

