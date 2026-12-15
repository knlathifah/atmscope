"use client";

import mapboxgl, { type GeoJSONSource, type MapMouseEvent } from "mapbox-gl";
import type { Feature, FeatureCollection, LineString, Point, Polygon } from "geojson";
import { useEffect, useRef, useState } from "react";
import { MAP_COLORS, MAP_DEFAULTS, REC_COLORS } from "@/lib/config";
import type { LngLat } from "@/lib/geo";
import { MapNotice } from "./map-notice";

export type MapMachineProps = { id: string; rec: keyof typeof REC_COLORS };
export type MapCandidateProps = { id: string; rank: number };
export type LayerKey = "recommendation" | "overlap" | "branches" | "competitors" | "demand" | "candidates";
export type LayerVisibility = Record<LayerKey, boolean>;
export type HoverKind = "machine" | "competitor" | "candidate" | "branch";
export type HoverInfo = { kind: HoverKind; id: string; x: number; y: number } | null;

type Props = {
  token: string;
  view: "network" | "opportunities";
  machines: FeatureCollection<Point, MapMachineProps>;
  branches: FeatureCollection<Point>;
  demand: FeatureCollection<Polygon>;
  competitors: FeatureCollection<Point>;
  overlap: FeatureCollection<LineString>;
  candidates: FeatureCollection<Point, MapCandidateProps>;
  selected: { id: string; source: "machines" | "candidates"; coordinates: LngLat } | null;
  ring: Feature<Polygon> | null;
  reach: Feature<Polygon> | null;
  layers: LayerVisibility;
  onSelect: (id: string) => void;
  onHover: (hover: HoverInfo) => void;
  messages: { rejectedTitle: string; rejectedBody: string; region: string };
};

const EMPTY: FeatureCollection = { type: "FeatureCollection", features: [] };
const asCollection = (f: Feature | null): FeatureCollection => (f ? { type: "FeatureCollection", features: [f] } : EMPTY);

const LAYER_IDS: Record<LayerKey, string[]> = {
  recommendation: ["machines"],
  overlap: ["overlap-line"],
  branches: ["branches", "branch-labels"],
  competitors: ["competitors"],
  demand: ["demand-fill"],
  candidates: ["candidates", "candidate-labels"],
};

const HOVERABLE: [string, HoverKind][] = [
  ["machines", "machine"],
  ["competitors", "competitor"],
  ["candidates", "candidate"],
  ["branches", "branch"],
];

const SELECTED = ["boolean", ["feature-state", "selected"], false];

export default function MapView(props: Props) {
  const { token, view, machines, branches, demand, competitors, overlap, candidates, selected, ring, reach, layers } =
    props;
  const container = useRef<HTMLDivElement>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const handlers = useRef({ onSelect: props.onSelect, onHover: props.onHover });
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    handlers.current = { onSelect: props.onSelect, onHover: props.onHover };
  }, [props.onSelect, props.onHover]);

  useEffect(() => {
    if (!container.current) return;
    const map = new mapboxgl.Map({
      container: container.current,
      accessToken: token,
      style: MAP_DEFAULTS.style,
      center: MAP_DEFAULTS.center,
      zoom: MAP_DEFAULTS.zoom,
      minZoom: MAP_DEFAULTS.minZoom,
      maxBounds: MAP_DEFAULTS.maxBounds,
    });
    mapRef.current = map;
    map.addControl(new mapboxgl.NavigationControl({ showCompass: false }), "bottom-left");
    map.addControl(new mapboxgl.ScaleControl({ unit: "metric" }), "bottom-left");

    map.on("error", (e) => {
      // 401/403 means the token is wrong or not allowed on this URL; the map can't recover.
      const status = (e.error as { status?: number } | undefined)?.status;
      if (status === 401 || status === 403) setFailed(true);
    });

    map.on("load", () => {
      for (const id of ["demand", "reach", "ring", "overlap", "competitors", "branches", "machines", "candidates"]) {
        map.addSource(id, { type: "geojson", data: EMPTY, promoteId: "id" });
      }

      map.addLayer({
        id: "demand-fill",
        type: "fill",
        source: "demand",
        paint: {
          "fill-color": MAP_COLORS.demand,
          "fill-opacity": ["interpolate", ["linear"], ["get", "score"], 0, 0, 40, 0.04, 70, 0.18, 100, 0.38],
        },
      });
      map.addLayer({ id: "reach-fill", type: "fill", source: "reach", paint: { "fill-color": MAP_COLORS.highlight, "fill-opacity": 0.06 } });
      map.addLayer({
        id: "reach-line",
        type: "line",
        source: "reach",
        paint: { "line-color": MAP_COLORS.highlight, "line-width": 1.5, "line-dasharray": [3, 2] },
      });
      map.addLayer({
        id: "ring-line",
        type: "line",
        source: "ring",
        paint: { "line-color": MAP_COLORS.highlight, "line-width": 1.2, "line-dasharray": [2, 2] },
      });
      map.addLayer({
        id: "overlap-line",
        type: "line",
        source: "overlap",
        paint: { "line-color": MAP_COLORS.overlap, "line-width": 1.2, "line-opacity": 0.85 },
      });
      map.addLayer({
        id: "competitors",
        type: "circle",
        source: "competitors",
        paint: {
          "circle-radius": 4,
          "circle-color": MAP_COLORS.competitor,
          "circle-stroke-color": MAP_COLORS.outline,
          "circle-stroke-width": 1,
        },
      });
      map.addLayer({
        id: "branches",
        type: "circle",
        source: "branches",
        paint: { "circle-radius": 6, "circle-color": "#ffffff", "circle-stroke-color": MAP_COLORS.highlight, "circle-stroke-width": 3 },
      });
      map.addLayer({
        id: "branch-labels",
        type: "symbol",
        source: "branches",
        minzoom: 12,
        layout: {
          "text-field": ["concat", ["get", "kind"], " ", ["get", "area"]],
          "text-size": 11,
          "text-offset": [0, 1.3],
          "text-anchor": "top",
        },
        paint: { "text-color": MAP_COLORS.highlight, "text-halo-color": "#ffffff", "text-halo-width": 1.4 },
      });
      map.addLayer({
        id: "machines",
        type: "circle",
        source: "machines",
        paint: {
          "circle-radius": ["case", SELECTED, 8, 5.5],
          "circle-stroke-color": ["case", SELECTED, MAP_COLORS.highlight, MAP_COLORS.outline],
          "circle-stroke-width": ["case", SELECTED, 2.5, 1.5],
        },
      });
      map.addLayer({
        id: "candidates",
        type: "circle",
        source: "candidates",
        paint: {
          "circle-radius": ["case", SELECTED, 11, 9],
          "circle-color": MAP_COLORS.accent,
          "circle-stroke-color": ["case", SELECTED, MAP_COLORS.highlight, MAP_COLORS.outline],
          "circle-stroke-width": ["case", SELECTED, 3, 1.5],
        },
      });
      map.addLayer({
        id: "candidate-labels",
        type: "symbol",
        source: "candidates",
        layout: { "text-field": ["to-string", ["get", "rank"]], "text-size": 11, "text-allow-overlap": true },
        paint: { "text-color": "#ffffff" },
      });

      for (const [layer, kind] of HOVERABLE) {
        map.on("mousemove", layer, (e: MapMouseEvent) => {
          const id = e.features?.[0]?.properties?.id;
          if (typeof id !== "string") return;
          map.getCanvas().style.cursor = kind === "machine" || kind === "candidate" ? "pointer" : "default";
          handlers.current.onHover({ kind, id, x: e.point.x, y: e.point.y });
        });
        map.on("mouseleave", layer, () => {
          map.getCanvas().style.cursor = "";
          handlers.current.onHover(null);
        });
      }
      for (const layer of ["machines", "candidates"]) {
        map.on("click", layer, (e: MapMouseEvent) => {
          const id = e.features?.[0]?.properties?.id;
          if (typeof id === "string") handlers.current.onSelect(id);
        });
      }
      setReady(true);
    });

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, [token]);

  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map) return;
    (map.getSource("demand") as GeoJSONSource).setData(demand);
    (map.getSource("branches") as GeoJSONSource).setData(branches);
    (map.getSource("competitors") as GeoJSONSource).setData(competitors);
  }, [ready, demand, branches, competitors]);

  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map) return;
    (map.getSource("machines") as GeoJSONSource).setData(machines);
    (map.getSource("candidates") as GeoJSONSource).setData(candidates);
    (map.getSource("overlap") as GeoJSONSource).setData(overlap);
  }, [ready, machines, candidates, overlap]);

  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map) return;
    (map.getSource("ring") as GeoJSONSource).setData(asCollection(ring));
    (map.getSource("reach") as GeoJSONSource).setData(asCollection(reach));
  }, [ready, ring, reach]);

  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map) return;
    for (const [key, ids] of Object.entries(LAYER_IDS) as [LayerKey, string[]][]) {
      for (const id of ids) map.setLayoutProperty(id, "visibility", layers[key] ? "visible" : "none");
    }
  }, [ready, layers]);

  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map) return;
    // In Opportunities, existing machines are context only, so they go grey.
    map.setPaintProperty(
      "machines",
      "circle-color",
      view === "opportunities"
        ? "#6b7280"
        : ["match", ["get", "rec"], "relocate", REC_COLORS.relocate, "upgrade_crm", REC_COLORS.upgrade_crm, "add_unit", REC_COLORS.add_unit, REC_COLORS.keep],
    );
  }, [ready, view]);

  const selectedKey = selected ? `${selected.source}:${selected.id}` : null;
  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map || !selected) return;
    const target = { source: selected.source, id: selected.id };
    map.setFeatureState(target, { selected: true });
    const camera = { center: selected.coordinates, zoom: Math.max(map.getZoom(), 14) };
    if (prefersReducedMotion()) map.jumpTo(camera);
    else map.easeTo({ ...camera, duration: 900 });
    return () => {
      if (mapRef.current?.getSource(target.source)) mapRef.current.setFeatureState(target, { selected: false });
    };
    // Camera moves only when the selection itself changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, selectedKey]);

  return (
    <>
      {/* mapbox-gl.css sets .mapboxgl-map to position: relative, so positioning lives on a wrapper. */}
      <div className="absolute inset-0">
        <div ref={container} className="h-full w-full" role="region" aria-label={props.messages.region} />
      </div>
      {failed && <MapNotice title={props.messages.rejectedTitle}>{props.messages.rejectedBody}</MapNotice>}
    </>
  );
}

function prefersReducedMotion() {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}
