import { fmt, useI18n } from "@/i18n";
import { RULES, type MachineInsight, type ReasonCode } from "@/lib/analysis";
import type { Machine } from "@/lib/datasets/schemas";
import { CatchmentBlock, type ReachState } from "./catchment-block";
import { RecLabel, StatusLabel } from "./rec-label";
import type { WalkMinutes } from "@/lib/url-state";

type Props = {
  machine: Machine;
  insight: MachineInsight;
  medianTx: number;
  walk: WalkMinutes;
  onWalk: (m: WalkMinutes) => void;
  reach: ReachState;
  competitorsNearby: number;
  onClose: () => void;
};

export function MachineDetail({ machine, insight, medianTx, walk, onWalk, reach, competitorsNearby, onClose }: Props) {
  const { t, num } = useI18n();
  const p = machine.properties;

  const reasonText = (code: ReasonCode) => {
    switch (code) {
      case "low_util":
        return fmt(t.reason.low_util, { pct: num(insight.utilization * 100) });
      case "crowded":
        return fmt(t.reason.crowded, { n: insight.neighbours.length, r: RULES.overlapRadiusM });
      case "isolated":
        return fmt(t.reason.isolated, { n: RULES.minNeighboursToRelocate });
      case "branch_bound":
        return t.reason.branch_bound;
      case "busy":
        return fmt(t.reason.busy, { x: num(RULES.addUnitUtil, 2) });
      case "very_high_util":
        return fmt(t.reason.very_high_util, { x: num(insight.utilization, 1) });
      case "deposit_heavy":
        return fmt(t.reason.deposit_heavy, { pct: num(p.deposit_share * 100) });
      case "within_range":
        return t.reason.within_range;
    }
  };

  const stats: [string, React.ReactNode][] = [
    [t.machine.type, p.type],
    [t.machine.status, <StatusLabel key="s" status={p.status} />],
    [t.machine.hours, p.hours === "24h" ? t.machine.hours24 : t.machine.hoursMall],
    [
      t.machine.txPerDay,
      <span key="tx">
        {num(p.tx_per_day)} <span className="text-muted">· {fmt(t.machine.median, { n: num(medianTx) })}</span>
      </span>,
    ],
    [t.machine.depositShare, `${num(p.deposit_share * 100)}%`],
    [t.machine.availability, `${num(p.availability_30d * 100, 1)}%`],
  ];

  return (
    <section aria-labelledby="detail-title" className="rounded-lg border border-accent bg-surface p-4">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-xs font-medium text-muted">{t.machine.label}</p>
          <h2 id="detail-title" className="mt-1 font-display text-xl font-semibold">
            {p.id}
          </h2>
          <p className="text-sm text-fg-2">
            {t.site[p.site]} · {p.area}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="h-11 shrink-0 rounded-md border border-line-strong px-3 text-sm transition-colors hover:border-fg"
        >
          {t.common.close}
        </button>
      </div>

      <dl className="mt-4 grid grid-cols-2 gap-px overflow-hidden rounded-md border border-line bg-line text-sm">
        {stats.map(([k, v]) => (
          <div key={k} className="bg-surface p-3">
            <dt className="text-xs text-muted">{k}</dt>
            <dd className="mt-1 font-mono">{v}</dd>
          </div>
        ))}
      </dl>

      <div className="mt-4">
        <p className="text-xs text-muted">{t.machine.recommendation}</p>
        <p className="mt-1 font-display text-lg font-semibold">
          <RecLabel rec={insight.recommendation} />
        </p>
        <p className="mt-3 text-xs text-muted">{t.machine.why}</p>
        <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-fg-2">
          {insight.reasons.map((r) => (
            <li key={r}>{reasonText(r)}</li>
          ))}
        </ul>
        <p className="mt-3 text-sm text-fg-2">
          {fmt(t.machine.neighbours, { r: RULES.overlapRadiusM })}:{" "}
          <span className="font-mono text-fg">{insight.neighbours.length ? insight.neighbours.join(", ") : "0"}</span>
        </p>
        <p className="mt-1 text-sm text-fg-2">
          {fmt(t.machine.competitors, { r: RULES.overlapRadiusM })}:{" "}
          <span className="font-mono text-fg">{num(competitorsNearby)}</span>
        </p>
      </div>

      <CatchmentBlock walk={walk} onWalk={onWalk} reach={reach} />
    </section>
  );
}
