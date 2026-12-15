"use client";

import { createContext, useContext, useMemo } from "react";
import { en, type Dictionary } from "./en";
import { id } from "./id";

export const LANGS = ["en", "id"] as const;
export type Lang = (typeof LANGS)[number];
export const DEFAULT_LANG: Lang = "en";

const dictionaries: Record<Lang, Dictionary> = { en, id };

export function fmt(template: string, params: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (m, k: string) => (k in params ? String(params[k]) : m));
}

type I18n = { lang: Lang; t: Dictionary; num: (n: number, digits?: number) => string };
const I18nContext = createContext<I18n | null>(null);

export function I18nProvider({ lang, children }: { lang: Lang; children: React.ReactNode }) {
  const value = useMemo<I18n>(() => {
    const locale = lang === "id" ? "id-ID" : "en-US";
    return {
      lang,
      t: dictionaries[lang],
      num: (n, digits = 0) =>
        new Intl.NumberFormat(locale, { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(n),
    };
  }, [lang]);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18n {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error("useI18n must be used inside I18nProvider");
  return ctx;
}
