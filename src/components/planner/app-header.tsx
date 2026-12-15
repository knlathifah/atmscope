import Link from "next/link";
import { LANGS, useI18n, type Lang } from "@/i18n";
import type { View } from "@/lib/url-state";

type Props = { view: View; onView: (v: View) => void; onLang: (l: Lang) => void };

export function AppHeader({ view, onView, onLang }: Props) {
  const { lang, t } = useI18n();
  const views: { id: View; label: string }[] = [
    { id: "network", label: t.header.network },
    { id: "opportunities", label: t.header.opportunities },
  ];
  return (
    <header className="relative z-10 flex shrink-0 flex-wrap items-center justify-between gap-x-4 border-b border-line bg-surface grain px-4 pt-2 sm:h-16 sm:flex-nowrap sm:px-6 sm:pt-0 lg:px-6">
      <Link href="/" className="font-display text-lg font-semibold tracking-tight">
        ATMScope
      </Link>
      <div className="contents sm:flex sm:items-center sm:gap-6">
        <nav aria-label={t.header.views} className="order-3 flex w-full gap-6 sm:order-none sm:w-auto sm:gap-4">
          {views.map((v) => (
            <button
              key={v.id}
              type="button"
              aria-current={view === v.id ? "page" : undefined}
              onClick={() => onView(v.id)}
              className="h-11 border-b-2 border-transparent px-1 text-sm text-fg-2 transition-colors hover:text-fg aria-[current=page]:border-accent aria-[current=page]:text-fg aria-[current=page]:font-medium"
            >
              {v.label}
            </button>
          ))}
        </nav>
        <div role="group" aria-label={t.header.language} className="order-2 flex rounded-md bg-surface-2 p-0.5 sm:order-none">
          {LANGS.map((l) => (
            <button
              key={l}
              type="button"
              lang={l}
              aria-pressed={lang === l}
              onClick={() => onLang(l)}
              className="h-9 min-w-11 rounded px-2 text-sm font-medium text-fg-2 transition-colors hover:text-fg aria-pressed:bg-accent aria-pressed:text-white"
            >
              {l.toUpperCase()}
            </button>
          ))}
        </div>
      </div>
    </header>
  );
}
