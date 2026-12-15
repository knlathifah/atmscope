import { fmt, useI18n } from "@/i18n";
import type { CatchmentSummary } from "@/lib/analysis";
import type { WalkMinutes } from "@/lib/url-state";
import { ChipGroup } from "./chip-group";

export type ReachState =
  | { status: "idle" | "loading" | "no-token" }
  | { status: "error"; detail: string }
  | { status: "ready"; summary: CatchmentSummary & { competitors: number } };

type Props = { walk: WalkMinutes; onWalk: (m: WalkMinutes) => void; reach: ReachState };

export function CatchmentBlock({ walk, onWalk, reach }: Props) {
  const { t, num } = useI18n();
  return (
    <div className="mt-4 border-t border-line pt-4">
      <ChipGroup
        legend={t.catchment.walk}
        value={walk}
        onChange={onWalk}
        options={[5, 10].map((m) => ({ value: m as WalkMinutes, label: fmt(t.catchment.minutes, { n: m }) }))}
      />
      <div className="mt-4 text-sm" aria-live="polite">
        {reach.status === "no-token" && <p className="text-fg-2">{t.catchment.noToken}</p>}
        {reach.status === "loading" && <p className="text-fg-2">{t.catchment.loading}</p>}
        {reach.status === "error" && <p role="alert">{fmt(t.catchment.error, { detail: reach.detail })}</p>}
        {reach.status === "ready" && (
          <>
            <p className="font-medium">{fmt(t.catchment.title, { n: walk })}</p>
            <dl className="mt-2 grid grid-cols-2 gap-px overflow-hidden rounded-md border border-line bg-line">
              {[
                [t.catchment.machinesInside, num(reach.summary.machineIds.length)],
                [t.catchment.competitorsInside, num(reach.summary.competitors)],
                [t.catchment.avgDemand, num(reach.summary.avgScore)],
                [t.catchment.peakDemand, num(reach.summary.peakScore)],
              ].map(([k, v]) => (
                <div key={k} className="bg-surface p-3">
                  <dt className="text-xs text-muted">{k}</dt>
                  <dd className="mt-1 font-mono">{v}</dd>
                </div>
              ))}
            </dl>
          </>
        )}
      </div>
    </div>
  );
}
