import { fmt, useI18n } from "@/i18n";
import { RULES, type Candidate } from "@/lib/analysis";
import type { WalkMinutes } from "@/lib/url-state";
import { CatchmentBlock, type ReachState } from "./catchment-block";
import { Card } from "./network-panel";

export function OpportunitiesIntro() {
  const { t, num } = useI18n();
  return (
    <Card>
      <p className="text-xs font-medium text-muted">{t.opp.label}</p>
      <h1 className="mt-1 font-display text-xl font-semibold">{t.opp.title}</h1>
      <p className="mt-2 text-sm leading-relaxed text-fg-2">{fmt(t.opp.intro, { r: num(RULES.whitespaceCoverageM) })}</p>
    </Card>
  );
}

type DetailProps = {
  candidate: Candidate;
  competitorsNearby: number;
  walk: WalkMinutes;
  onWalk: (m: WalkMinutes) => void;
  reach: ReachState;
  onClose: () => void;
};

export function CandidateDetail({ candidate, competitorsNearby, walk, onWalk, reach, onClose }: DetailProps) {
  const { t, num } = useI18n();
  const dist = (m: number) => (m >= 1000 ? fmt(t.common.km, { n: num(m / 1000, 1) }) : fmt(t.common.metres, { n: num(m) }));
  return (
    <section aria-labelledby="detail-title" className="rounded-lg border border-accent bg-surface p-4">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-muted">{t.opp.label}</p>
          <h2 id="detail-title" className="mt-1 font-display text-xl font-semibold">
            #{candidate.rank} {candidate.area}
          </h2>
          <p className="font-mono text-xs text-fg-2">
            {candidate.coordinates[1].toFixed(4)}, {candidate.coordinates[0].toFixed(4)}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="h-10 shrink-0 rounded-md border border-line-strong px-3 text-sm transition-colors hover:border-fg"
        >
          {t.common.close}
        </button>
      </div>
      <dl className="mt-4 grid grid-cols-2 gap-px overflow-hidden rounded-md border border-line bg-line text-sm">
        {[
          [t.opp.score, num(candidate.score)],
          [fmt(t.opp.competitors, { r: RULES.overlapRadiusM }), num(competitorsNearby)],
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
  return (
    <Card aria-labelledby="w-cand" className="px-0 pb-2">
      <div className="flex items-baseline justify-between px-4">
        <h2 id="w-cand" className="text-sm font-semibold">
          {t.layers.candidates}
        </h2>
        <p className="text-xs text-muted" aria-live="polite">
          {fmt(t.opp.candidates, { n: num(candidates.length) })}
        </p>
      </div>
      {candidates.length === 0 ? (
        <p className="px-4 pt-3 text-sm text-fg-2">{t.opp.empty}</p>
      ) : (
        <ol className="mt-2">
          {candidates.map((c) => {
            const active = selected === c.id;
            return (
              <li key={c.id}>
                <button
                  type="button"
                  aria-current={active ? "true" : undefined}
                  onClick={() => onSelect(c.id)}
                  className="block w-full border-l-2 border-transparent px-4 py-2 text-left transition-colors hover:bg-surface-2 aria-[current=true]:border-accent aria-[current=true]:bg-accent-soft"
                >
                  <span className="flex items-center justify-between text-sm">
                    <span className={`font-medium ${active ? "text-accent-fg" : ""}`}>
                      #{c.rank} {c.area}
                    </span>
                    <span className="font-mono text-fg-2">
                      <span className="sr-only">{t.opp.score} </span>
                      {num(c.score)}
                    </span>
                  </span>
                  <span aria-hidden="true" className="mt-1 block h-1.5 rounded-full bg-surface-2">
                    <span className="block h-1.5 rounded-full bg-accent" style={{ width: `${c.score}%` }} />
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      )}
    </Card>
  );
}
