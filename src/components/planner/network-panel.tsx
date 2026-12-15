import { fmt, useI18n } from "@/i18n";
import { RECOMMENDATIONS, type NetworkAnalysis, type Recommendation } from "@/lib/analysis";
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

export function NetworkIntro({ all, analysis, state, update }: Props) {
  const { t, num } = useI18n();
  const counts = Object.fromEntries(RECOMMENDATIONS.map((r) => [r, 0])) as Record<Recommendation, number>;
  for (const i of analysis.insights.values()) counts[i.recommendation]++;

  return (
    <div className="space-y-6 border-b border-line p-6 lg:p-6">
      <div>
        <p className="text-xs font-medium text-muted">{t.common.sampleData}</p>
        <h1 className="mt-3 font-display text-3xl font-semibold leading-tight">
          {fmt(t.network.title, { n: num(all.length) })}
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-fg-2">{t.network.intro}</p>
      </div>

      <fieldset>
        <legend className="text-sm font-medium">{t.network.summary}</legend>
        <div className="mt-2 grid grid-cols-2 gap-px overflow-hidden rounded-md border border-line bg-line">
          {RECOMMENDATIONS.map((r) => (
            <button
              key={r}
              type="button"
              aria-pressed={state.rec === r}
              onClick={() => update({ rec: state.rec === r ? "all" : r, selected: null })}
              className="bg-surface p-3 text-left transition-colors hover:bg-surface-2 aria-pressed:bg-accent-soft aria-pressed:outline aria-pressed:outline-1 aria-pressed:-outline-offset-1 aria-pressed:outline-accent"
            >
              <span className="block text-xs text-fg-2">
                <RecLabel rec={r} />
              </span>
              <span className="mt-1 block font-mono text-xl">{num(counts[r])}</span>
            </button>
          ))}
        </div>
      </fieldset>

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
    </div>
  );
}

export function MachineList({ visible, analysis, state, update }: Props) {
  const { t, num } = useI18n();
  return (
    <div>
      <p className="px-6 pt-6 pb-2 text-xs text-muted lg:px-6" aria-live="polite">
        {fmt(t.network.listCount, { n: num(visible.length) })}
      </p>
      {visible.length === 0 ? (
        <div className="px-6 pb-6 lg:px-6">
          <p className="text-sm text-fg-2">{t.network.empty}</p>
          <button
            type="button"
            onClick={() => update({ type: "all", site: "all", rec: "all" })}
            className="mt-3 h-11 rounded-md border border-line-strong px-4 text-sm transition-colors hover:border-fg"
          >
            {t.network.clear}
          </button>
        </div>
      ) : (
        <ul className="pb-2">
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
                  className="flex min-h-14 w-full items-center justify-between gap-4 border-l-2 border-transparent px-5 py-3 text-left transition-colors hover:bg-surface-2 aria-[current=true]:border-accent aria-[current=true]:bg-surface-2 lg:px-6"
                >
                  <span className="min-w-0">
                    <span className={`block truncate font-medium ${active ? "text-accent-fg" : ""}`}>
                      {p.id} · {t.site[p.site]} {p.area}
                    </span>
                    <span className="block text-sm text-fg-2">
                      <RecLabel rec={insight.recommendation} /> · {p.type}
                    </span>
                  </span>
                  <span className="shrink-0 font-mono text-sm text-fg-2">{num(p.tx_per_day)}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
