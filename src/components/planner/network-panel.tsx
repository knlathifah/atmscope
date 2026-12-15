import { fmt, useI18n } from "@/i18n";
import { RECOMMENDATIONS, type NetworkAnalysis, type Recommendation } from "@/lib/analysis";
import { REC_COLORS } from "@/lib/config";
import { MACHINE_TYPES, type Machine, type MachineType } from "@/lib/datasets/schemas";
import type { PlannerState, SiteFilter } from "@/lib/url-state";
import { ChipGroup } from "./chip-group";
import { RecLabel } from "./rec-label";

type Props = {
  all: Machine[];
  visible: Machine[];
  analysis: NetworkAnalysis;
  state: PlannerState;
  update: (patch: Partial<PlannerState>) => void;
};

export function Card({ children, className = "", ...rest }: React.HTMLAttributes<HTMLElement>) {
  return (
    <section className={`rounded-lg border border-line bg-surface p-4 ${className}`} {...rest}>
      {children}
    </section>
  );
}

function Bar({ value, max, color }: { value: number; max: number; color: string }) {
  return (
    <span aria-hidden="true" className="mt-1 block h-1.5 rounded-full bg-surface-2">
      <span
        className="block h-1.5 rounded-full"
        style={{ width: `${max ? Math.max(3, (value / max) * 100) : 0}%`, backgroundColor: color }}
      />
    </span>
  );
}

export function NetworkIntro({ all }: { all: Machine[] }) {
  const { t, num } = useI18n();
  return (
    <Card>
      <p className="text-xs font-medium text-muted">{t.common.sampleData}</p>
      <h1 className="mt-1 font-display text-xl font-semibold">{fmt(t.network.title, { n: num(all.length) })}</h1>
      <p className="mt-2 text-sm leading-relaxed text-fg-2">{t.network.intro}</p>
    </Card>
  );
}

export function RecommendationWidget({ analysis, state, update }: Props) {
  const { t, num } = useI18n();
  const counts = Object.fromEntries(RECOMMENDATIONS.map((r) => [r, 0])) as Record<Recommendation, number>;
  for (const i of analysis.insights.values()) counts[i.recommendation]++;
  const rows = [...RECOMMENDATIONS].sort((a, b) => counts[b] - counts[a]);
  const max = Math.max(...Object.values(counts));

  return (
    <Card aria-labelledby="w-rec">
      <h2 id="w-rec" className="text-sm font-semibold">
        {t.network.summary}
      </h2>
      <ul className="mt-2 space-y-1">
        {rows.map((r) => (
          <li key={r}>
            <button
              type="button"
              aria-pressed={state.rec === r}
              onClick={() => update({ rec: state.rec === r ? "all" : r, selected: null })}
              className="block w-full rounded-md px-2 py-1.5 text-left text-sm transition-colors hover:bg-surface-2 aria-pressed:bg-accent-soft aria-pressed:outline aria-pressed:outline-1 aria-pressed:outline-accent"
            >
              <span className="flex items-center justify-between">
                <RecLabel rec={r} />
                <span className="font-mono">{num(counts[r])}</span>
              </span>
              <Bar value={counts[r]} max={max} color={REC_COLORS[r]} />
            </button>
          </li>
        ))}
      </ul>
    </Card>
  );
}

export function FiltersWidget({ state, update }: Props) {
  const { t } = useI18n();
  return (
    <Card aria-labelledby="w-filters" className="space-y-4">
      <h2 id="w-filters" className="text-sm font-semibold">
        {t.widgets.filters}
      </h2>
      <ChipGroup<MachineType | "all">
        legend={t.network.type}
        value={state.type}
        onChange={(type) => update({ type, selected: null })}
        options={[{ value: "all", label: t.common.all }, ...MACHINE_TYPES.map((m) => ({ value: m, label: m }))]}
      />
      <ChipGroup<SiteFilter>
        legend={t.network.location}
        value={state.site}
        onChange={(site) => update({ site, selected: null })}
        options={[
          { value: "all", label: t.common.all },
          { value: "onsite", label: t.network.onsite },
          { value: "offsite", label: t.network.offsite },
        ]}
      />
    </Card>
  );
}

export function AreaWidget({ visible }: Props) {
  const { t, num } = useI18n();
  const counts = new Map<string, number>();
  for (const m of visible) counts.set(m.properties.area, (counts.get(m.properties.area) ?? 0) + 1);
  const rows = [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  const max = rows[0]?.[1] ?? 0;

  return (
    <Card aria-labelledby="w-area">
      <h2 id="w-area" className="text-sm font-semibold">
        {t.widgets.perArea}
      </h2>
      <ul className="mt-2 space-y-2 text-sm">
        {rows.map(([area, n]) => (
          <li key={area} className="px-2">
            <span className="flex justify-between">
              <span>{area}</span>
              <span className="font-mono">{num(n)}</span>
            </span>
            <Bar value={n} max={max} color="#4264fb" />
          </li>
        ))}
      </ul>
    </Card>
  );
}

export function MachineList({ visible, analysis, state, update }: Props) {
  const { t, num } = useI18n();
  return (
    <Card aria-labelledby="w-list" className="px-0 pb-2">
      <div className="flex items-baseline justify-between px-4">
        <h2 id="w-list" className="text-sm font-semibold">
          {t.widgets.machines}
        </h2>
        <p className="text-xs text-muted" aria-live="polite">
          {fmt(t.network.listCount, { n: num(visible.length) })}
        </p>
      </div>
      {visible.length === 0 ? (
        <div className="px-4 pt-3">
          <p className="text-sm text-fg-2">{t.network.empty}</p>
          <button
            type="button"
            onClick={() => update({ type: "all", site: "all", rec: "all" })}
            className="mt-3 h-10 rounded-md border border-line-strong px-4 text-sm transition-colors hover:border-fg"
          >
            {t.network.clear}
          </button>
        </div>
      ) : (
        <ul className="mt-2">
          {visible.map((m) => {
            const p = m.properties;
            const insight = analysis.insights.get(p.id)!;
            const active = state.selected === p.id;
            return (
              <li key={p.id}>
                <button
                  type="button"
                  aria-current={active ? "true" : undefined}
                  onClick={() => update({ selected: p.id })}
                  className="flex min-h-12 w-full items-center justify-between gap-3 border-l-2 border-transparent px-4 py-2 text-left transition-colors hover:bg-surface-2 aria-[current=true]:border-accent aria-[current=true]:bg-accent-soft"
                >
                  <span className="min-w-0">
                    <span className={`block truncate text-sm font-medium ${active ? "text-accent-fg" : ""}`}>
                      {p.id} · {t.site[p.site]} {p.area}
                    </span>
                    <span className="block text-xs text-fg-2">
                      <RecLabel rec={insight.recommendation} /> · {p.type}
                    </span>
                  </span>
                  <span className="shrink-0 font-mono text-xs text-fg-2">{num(p.tx_per_day)}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
