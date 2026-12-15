import { useI18n } from "@/i18n";
import { RECOMMENDATIONS } from "@/lib/analysis";
import type { View } from "@/lib/url-state";
import { RecLabel } from "./rec-label";

export function MapLegend({ view }: { view: View }) {
  const { t } = useI18n();
  return (
    <div className="pointer-events-none absolute right-3 bottom-9 max-w-56 rounded-md bg-surface/90 p-3 text-xs leading-relaxed shadow-lg backdrop-blur-sm">
      <p className="sr-only">{t.map.legendTitle}</p>
      <ul className="space-y-1">
        {view === "network" ? (
          RECOMMENDATIONS.map((r) => (
            <li key={r}>
              <RecLabel rec={r} />
            </li>
          ))
        ) : (
          <>
            <li className="flex items-center gap-2">
              <span aria-hidden="true" className="size-2.5 rounded-full bg-accent ring-1 ring-white" />
              {t.map.candidate}
            </li>
            <li className="text-fg-2">{t.map.demandScale}</li>
          </>
        )}
        <li className="flex items-center gap-2">
          <span aria-hidden="true" className="size-2.5 rounded-full border-2 border-white bg-surface" />
          {t.map.branch}
        </li>
      </ul>
    </div>
  );
}
