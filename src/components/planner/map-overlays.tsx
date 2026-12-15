import { useId, useState } from "react";
import type { HoverInfo, LayerKey, LayerVisibility } from "@/components/map/map-view";
import { fmt, useI18n } from "@/i18n";
import { RECOMMENDATIONS, RULES } from "@/lib/analysis";
import { MAP_COLORS, REC_COLORS } from "@/lib/config";
import type { View } from "@/lib/url-state";

export type SearchItem = { id: string; label: string; detail: string };

export function SearchBox({ items, onPick }: { items: SearchItem[]; onPick: (id: string) => void }) {
  const { t } = useI18n();
  const [q, setQ] = useState("");
  const inputId = useId();
  const query = q.trim().toLowerCase();
  const matches = query
    ? items.filter((i) => `${i.label} ${i.detail}`.toLowerCase().includes(query)).slice(0, 6)
    : [];
  const pick = (id: string) => {
    onPick(id);
    setQ("");
  };

  return (
    <div className="absolute top-3 left-3 z-10 w-64 max-w-[calc(100%-1.5rem)]">
      <label htmlFor={inputId} className="sr-only">
        {t.search.label}
      </label>
      <input
        id={inputId}
        type="search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && matches[0]) pick(matches[0].id);
          if (e.key === "Escape") setQ("");
        }}
        placeholder={t.search.label}
        autoComplete="off"
        className="h-10 w-full rounded-md border border-line-strong bg-surface px-3 text-sm shadow-sm placeholder:text-muted"
      />
      {query && (
        <ul className="mt-1 overflow-hidden rounded-md border border-line bg-surface shadow-lg" aria-label={t.search.label}>
          {matches.length === 0 ? (
            <li className="px-3 py-2 text-sm text-fg-2">{t.search.none}</li>
          ) : (
            matches.map((m) => (
              <li key={m.id}>
                <button
                  type="button"
                  onClick={() => pick(m.id)}
                  className="block w-full px-3 py-2 text-left text-sm hover:bg-surface-2"
                >
                  <span className="font-medium">{m.label}</span> <span className="text-fg-2">{m.detail}</span>
                </button>
              </li>
            ))
          )}
        </ul>
      )}
    </div>
  );
}

type LayersProps = {
  view: View;
  layers: LayerVisibility;
  onToggle: (key: LayerKey) => void;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

function Dot({ color, ring = false }: { color: string; ring?: boolean }) {
  return (
    <span
      aria-hidden="true"
      className="inline-block size-2.5 shrink-0 rounded-full"
      style={ring ? { backgroundColor: "#fff", boxShadow: `inset 0 0 0 2.5px ${color}` } : { backgroundColor: color }}
    />
  );
}

export function LayersPanel({ view, layers, onToggle, open, onOpenChange }: LayersProps) {
  const { t } = useI18n();
  if (!open) {
    return (
      <button
        type="button"
        onClick={() => onOpenChange(true)}
        className="absolute top-3 right-3 z-10 h-10 rounded-md border border-line bg-surface px-3 text-sm font-medium shadow-sm hover:bg-surface-2"
      >
        {t.layers.show}
      </button>
    );
  }

  const sections: { key: LayerKey; title: string; items: React.ReactNode[] }[] =
    view === "network"
      ? [
          {
            key: "recommendation",
            title: t.layers.recommendation,
            items: RECOMMENDATIONS.map((r) => (
              <span key={r} className="flex items-center gap-2">
                <Dot color={REC_COLORS[r]} />
                {t.rec[r]}
              </span>
            )),
          },
          {
            key: "overlap",
            title: t.layers.overlap,
            items: [
              <span key="o" className="flex items-center gap-2">
                <span aria-hidden="true" className="inline-block h-0.5 w-3 shrink-0" style={{ backgroundColor: MAP_COLORS.overlap }} />
                {fmt(t.layers.overlapItem, { r: RULES.overlapRadiusM })}
              </span>,
            ],
          },
        ]
      : [
          {
            key: "candidates",
            title: t.layers.candidates,
            items: [
              <span key="c" className="flex items-center gap-2">
                <Dot color={MAP_COLORS.accent} />
                {t.map.candidate}
              </span>,
            ],
          },
          {
            key: "recommendation",
            title: t.layers.machines,
            items: [
              <span key="m" className="flex items-center gap-2">
                <Dot color="#6b7280" />
                ATM / CDM / CRM
              </span>,
            ],
          },
        ];

  sections.push(
    {
      key: "branches",
      title: t.layers.branches,
      items: [
        <span key="b" className="flex items-center gap-2">
          <Dot color={MAP_COLORS.highlight} ring />
          {t.layers.branchItem}
        </span>,
      ],
    },
    {
      key: "competitors",
      title: t.layers.competitors,
      items: [
        <span key="k" className="flex items-center gap-2">
          <Dot color={MAP_COLORS.competitor} />
          {t.layers.competitorItem}
        </span>,
      ],
    },
    {
      key: "demand",
      title: t.layers.demand,
      items: [<span key="d">{t.map.demandScale}</span>],
    },
  );

  return (
    <section
      aria-labelledby="layers-title"
      className="absolute top-3 right-3 z-10 max-h-[calc(100%-1.5rem)] w-64 overflow-y-auto rounded-md border border-line bg-surface text-sm shadow-lg"
    >
      <div className="flex items-center justify-between border-b border-line px-3 py-2">
        <h2 id="layers-title" className="font-semibold">
          {t.layers.title}
        </h2>
        <button
          type="button"
          onClick={() => onOpenChange(false)}
          aria-label={t.layers.hide}
          className="grid size-8 place-items-center rounded text-fg-2 hover:bg-surface-2 hover:text-fg"
        >
          <span aria-hidden="true">×</span>
        </button>
      </div>
      {sections.map((s) => (
        <div key={s.key} className="border-b border-line px-3 py-2.5 last:border-b-0">
          <label className="flex items-center gap-2 font-medium">
            <input
              type="checkbox"
              checked={layers[s.key]}
              onChange={() => onToggle(s.key)}
              className="size-4 accent-accent"
            />
            {s.title}
          </label>
          <div className={`mt-1.5 space-y-1 pl-6 text-xs text-fg-2 ${layers[s.key] ? "" : "opacity-60"}`}>{s.items}</div>
        </div>
      ))}
    </section>
  );
}

export type TooltipRow = [string, string];

export function HoverTooltip({ hover, rows }: { hover: HoverInfo; rows: TooltipRow[] }) {
  if (!hover || rows.length === 0) return null;
  return (
    <div
      className="pointer-events-none absolute z-20 max-w-56 rounded-md border border-line bg-surface px-3 py-2 text-xs shadow-lg"
      style={{ left: hover.x + 14, top: hover.y + 14 }}
      role="tooltip"
    >
      <dl className="space-y-1">
        {rows.map(([k, v]) => (
          <div key={k}>
            <dt className="text-muted">{k}</dt>
            <dd className="font-medium text-fg">{v}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
