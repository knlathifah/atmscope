import { fmt, useI18n } from "@/i18n";
import { RULES, type Candidate } from "@/lib/analysis";
import type { WalkMinutes } from "@/lib/url-state";
import { CatchmentBlock, type ReachState } from "./catchment-block";

export function OpportunitiesIntro({ count }: { count: number }) {
  const { t, num } = useI18n();
  return (
    <div className="space-y-3 border-b border-line p-6 lg:p-6">
      <p className="text-xs font-medium text-muted">{t.opp.label}</p>
      <h1 className="font-display text-3xl font-semibold leading-tight">{t.opp.title}</h1>
      <p className="text-sm leading-relaxed text-fg-2">{fmt(t.opp.intro, { r: num(RULES.whitespaceCoverageM) })}</p>
      <p className="sr-only" aria-live="polite">
        {fmt(t.opp.candidates, { n: count })}
      </p>
    </div>
  );
}

type DetailProps = {
  candidate: Candidate;
  walk: WalkMinutes;
  onWalk: (m: WalkMinutes) => void;
  reach: ReachState;
  onClose: () => void;
};

export function CandidateDetail({ candidate, walk, onWalk, reach, onClose }: DetailProps) {
  const { t, num } = useI18n();
  const dist = (m: number) => (m >= 1000 ? fmt(t.common.km, { n: num(m / 1000, 1) }) : fmt(t.common.metres, { n: num(m) }));
  return (
    <section aria-labelledby="detail-title" className="border-b border-line bg-surface-2/50 p-6 lg:px-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-muted">{t.opp.label}</p>
          <h2 id="detail-title" className="mt-2 font-display text-2xl font-semibold">
            #{candidate.rank} {candidate.area}
          </h2>
          <p className="font-mono text-sm text-fg-2">
            {candidate.coordinates[1].toFixed(4)}, {candidate.coordinates[0].toFixed(4)}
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
      <dl className="mt-5 grid grid-cols-3 gap-px overflow-hidden rounded-md border border-line bg-line text-sm">
        {[
          [t.opp.score, num(candidate.score)],
          [t.opp.nearestMachine, dist(candidate.nearestMachineM)],
          [t.opp.nearestBranch, dist(candidate.nearestBranchM)],
        ].map(([k, v]) => (
          <div key={k} className="bg-surface p-3">
            <dt className="text-xs text-muted">{k}</dt>
            <dd className="mt-1 font-mono">{v}</dd>
          </div>
        ))}
      </dl>
      <CatchmentBlock walk={walk} onWalk={onWalk} reach={reach} />
    </section>
  );
}

type ListProps = { candidates: Candidate[]; selected: string | null; onSelect: (id: string) => void };

export function CandidateList({ candidates, selected, onSelect }: ListProps) {
  const { t, num } = useI18n();
  if (candidates.length === 0) return <p className="p-6 text-sm text-fg-2 lg:px-6">{t.opp.empty}</p>;
  return (
    <div>
      <p className="px-6 pt-6 pb-2 text-xs text-muted lg:px-6">{fmt(t.opp.candidates, { n: num(candidates.length) })}</p>
      <ol className="pb-2">
        {candidates.map((c) => {
          const active = selected === c.id;
          return (
            <li key={c.id}>
              <button
                type="button"
                aria-current={active ? "true" : undefined}
                onClick={() => onSelect(c.id)}
                className="flex min-h-14 w-full items-center justify-between gap-4 border-l-2 border-transparent px-5 py-3 text-left transition-colors hover:bg-surface-2 aria-[current=true]:border-accent aria-[current=true]:bg-surface-2 lg:px-6"
              >
                <span className={`font-medium ${active ? "text-accent-fg" : ""}`}>
                  #{c.rank} {c.area}
                </span>
                <span className="font-mono text-sm text-fg-2">
                  <span className="sr-only">{t.opp.score} </span>
                  {num(c.score)}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
