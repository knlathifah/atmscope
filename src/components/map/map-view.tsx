"use client";

import mapboxgl, { type GeoJSONSource, type MapMouseEvent } from "mapbox-gl";
import type { Feature, FeatureCollection, Point, Polygon } from "geojson";
import { useEffect, useRef, useState } from "react";
import { MAP_COLORS, MAP_DEFAULTS, REC_COLORS } from "@/lib/config";
import type { LngLat } from "@/lib/geo";
import { MapNotice } from "./map-notice";

export type MapMachineProps = { id: string; rec: keyof typeof REC_COLORS };
export type MapCandidateProps = { id: string; rank: number };

type Props = {
  token: string;
  view: "network" | "opportunities";
  machines: FeatureCollection<Point, MapMachineProps>;
  branches: FeatureCollection<Point>;
  demand: FeatureCollection<Polygon>;
  candidates: FeatureCollection<Point, MapCandidateProps>;
  selected: { id: string; source: "machines" | "candidates"; coordinates: LngLat } | null;
  ring: Feature<Polygon> | null;
  reach: Feature<Polygon> | null;
  onSelect: (id: string) => void;
  messages: { rejectedTitle: string; rejectedBody: string; region: string };
};

const EMPTY: FeatureCollection = { type: "FeatureCollection", features: [] };
const asCollection = (f: Feature | null): FeatureCollection => (f ? { type: "FeatureCollection", features: [f] } : EMPTY);

export default function MapView(props: Props) {
  const { token, view, machines, branches, demand, candidates, selected, ring, reach, onSelect, messages } = props;
  const container = useRef<HTMLDivElement>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const onSelectRef = useRef(onSelect);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    onSelectRef.current = onSelect;
  }, [onSelect]);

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
    map.addControl(new mapboxgl.NavigationControl({ showCompass: false }), "top-right");
    map.addControl(new mapboxgl.ScaleControl({ unit: "metric" }), "bottom-left");

    map.on("error", (e) => {
      // 401/403 means the token is wrong or not allowed on this URL; the map can't recover.
      const status = (e.error as { status?: number } | undefined)?.status;
      if (status === 401 || status === 403) setFailed(true);
    });

    // On desktop the panel floats over the left of the map; pad the camera so targets land in the visible part.
    const syncPadding = () =>
      map.setPadding({ top: 0, right: 0, bottom: 0, left: window.matchMedia("(min-width: 1024px)").matches ? 440 : 0 });
    syncPadding();
    map.on("resize", syncPadding);

    map.on("load", () => {
      for (const id of ["demand", "reach", "ring", "branches", "machines", "candidates"]) {
        map.addSource(id, { type: "geojson", data: EMPTY, promoteId: "id" });
      }

      map.addLayer({
        id: "demand-fill",
        type: "fill",
        source: "demand",
        paint: {
          "fill-color": MAP_COLORS.demand,
          "fill-opacity": ["interpolate", ["linear"], ["get", "score"], 0, 0, 40, 0.05, 70, 0.25, 100, 0.5],
        },
      });
      map.addLayer({ id: "reach-fill", type: "fill", source: "reach", paint: { "fill-color": MAP_COLORS.highlight, "fill-opacity": 0.12 } });
      map.addLayer({
        id: "reach-line",
        type: "line",
        source: "reach",
        paint: { "line-color": MAP_COLORS.highlight, "line-width": 2, "line-dasharray": [3, 2] },
      });
      map.addLayer({
        id: "ring-line",
        type: "line",
        source: "ring",
        paint: { "line-color": MAP_COLORS.highlight, "line-width": 1.5, "line-dasharray": [2, 2] },
      });
      map.addLayer({
        id: "branches",
        type: "circle",
        source: "branches",
        paint: { "circle-radius": 7, "circle-color": MAP_COLORS.outline, "circle-stroke-color": MAP_COLORS.highlight, "circle-stroke-width": 2 },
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
        paint: { "text-color": "#ffffff", "text-halo-color": MAP_COLORS.outline, "text-halo-width": 1.4 },
      });
      map.addLayer({
        id: "machines",
        type: "circle",
        source: "machines",
        paint: {
          "circle-radius": ["case", ["boolean", ["feature-state", "selected"], false], 8, 5],
          "circle-stroke-color": ["case", ["boolean", ["feature-state", "selected"], false], MAP_COLORS.highlight, MAP_COLORS.outline],
          "circle-stroke-width": ["case", ["boolean", ["feature-state", "selected"], false], 2.5, 1.5],
        },
      });
      map.addLayer({
        id: "candidates",
        type: "circle",
        source: "candidates",
        paint: {
          "circle-radius": ["case", ["boolean", ["feature-state", "selected"], false], 11, 9],
          "circle-color": MAP_COLORS.accent,
          "circle-stroke-color": MAP_COLORS.highlight,
          "circle-stroke-width": ["case", ["boolean", ["feature-state", "selected"], false], 3, 1.5],
        },
      });
      map.addLayer({
        id: "candidate-labels",
        type: "symbol",
        source: "candidates",
        layout: { "text-field": ["to-string", ["get", "rank"]], "text-size": 11, "text-allow-overlap": true },
        paint: { "text-color": "#ffffff" },
      });

      for (const layer of ["machines", "candidates"]) {
        map.on("mouseenter", layer, () => (map.getCanvas().style.cursor = "pointer"));
        map.on("mouseleave", layer, () => (map.getCanvas().style.cursor = ""));
        map.on("click", layer, (e: MapMouseEvent) => {
          const id = e.features?.[0]?.properties?.id;
          if (typeof id === "string") onSelectRef.current(id);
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
    const set = (id: string, data: FeatureCollection) => (map.getSource(id) as GeoJSONSource).setData(data);
    set("demand", demand);
    set("branches", branches);
  }, [ready, demand, branches]);

  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map) return;
    (map.getSource("machines") as GeoJSONSource).setData(machines);
    (map.getSource("candidates") as GeoJSONSource).setData(candidates);
  }, [ready, machines, candidates]);

  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map) return;
    (map.getSource("ring") as GeoJSONSource).setData(asCollection(ring));
    (map.getSource("reach") as GeoJSONSource).setData(asCollection(reach));
  }, [ready, ring, reach]);

  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map) return;
    const opp = view === "opportunities";
    const vis = (show: boolean) => (show ? "visible" : "none");
    map.setLayoutProperty("demand-fill", "visibility", vis(opp));
    map.setLayoutProperty("candidates", "visibility", vis(opp));
    map.setLayoutProperty("candidate-labels", "visibility", vis(opp));
    // In Opportunities, existing machines are context only, so they go grey.
    map.setPaintProperty(
      "machines",
      "circle-color",
      opp
        ? "#94a3b8"
        : ["match", ["get", "rec"], "relocate", REC_COLORS.relocate, "upgrade_crm", REC_COLORS.upgrade_crm, "add_unit", REC_COLORS.add_unit, REC_COLORS.keep],
    );
  }, [ready, view]);

  const selectedKey = selected ? `${selected.source}:${selected.id}` : null;
  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map || !selected) return;
    const target = { source: selected.source, id: selected.id };
    map.setFeatureState(target, { selected: true });
    const camera = { center: selected.coordinates, zoom: Math.max(map.getZoom(), 13.5) };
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
        <div ref={container} className="h-full w-full" role="region" aria-label={messages.region} />
      </div>
      {failed && <MapNotice title={messages.rejectedTitle}>{messages.rejectedBody}</MapNotice>}
    </>
  );
}

function prefersReducedMotion() {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}
