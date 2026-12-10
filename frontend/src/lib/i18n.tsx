import { createContext, useCallback, useContext, useEffect, useState } from "react"

import { setFormatLang } from "@/lib/format"

export type Lang = "en" | "cs"
export const LANGS: Lang[] = ["en", "cs"]

/** A string table: Czech must provide every English key (checked by the compiler). */
export type Strings<E extends Record<string, string>> = { en: E; cs: { [K in keyof E]: string } }

export function defineStrings<const E extends Record<string, string>>(d: Strings<E>): Strings<E> {
  return d
}

/** Replace {name} placeholders. */
export function fill(s: string, vars?: Record<string, string | number>) {
  return vars ? s.replace(/\{(\w+)\}/g, (_, k) => (k in vars ? String(vars[k]) : `{${k}}`)) : s
}

const KEY = "cc-lang"

function initialLang(): Lang {
  try {
    const saved = localStorage.getItem(KEY)
    if (saved === "en" || saved === "cs") return saved
  } catch {
    /* ignore */
  }
  return navigator.language?.toLowerCase().startsWith("cs") || navigator.language?.toLowerCase().startsWith("sk") ? "cs" : "en"
}

const Ctx = createContext<{ lang: Lang; setLang: (l: Lang) => void }>({ lang: "en", setLang: () => {} })

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLang] = useState<Lang>(() => {
    const l = initialLang()
    setFormatLang(l)
    return l
  })
  useEffect(() => {
    setFormatLang(lang)
    document.documentElement.lang = lang
    try {
      localStorage.setItem(KEY, lang)
    } catch {
      /* ignore */
    }
  }, [lang])
  return <Ctx.Provider value={{ lang, setLang }}>{children}</Ctx.Provider>
}

export function useLang() {
  return useContext(Ctx)
}

export function useT<E extends Record<string, string>>(d: Strings<E>) {
  const { lang } = useLang()
  return useCallback((k: keyof E, vars?: Record<string, string | number>) => fill((d[lang] as E)[k] ?? d.en[k], vars), [lang, d])
}

/** Pick the right language from an inline {en, cs} pair. */
export function useL() {
  const { lang } = useLang()
  return useCallback(<T,>(v: { en: T; cs: T }) => v[lang], [lang])
}

/** Terms shared by several pages. */
export const COMMON = defineStrings({
  en: {
    bullish: "bullish",
    bearish: "bearish",
    neutral: "neutral",
    trend: "trend",
    momentum: "momentum",
    volatility: "volatility",
    volume: "volume",
    all: "all",
    "Strong Buy": "Strong Buy",
    Buy: "Buy",
    Neutral: "Neutral",
    Sell: "Sell",
    "Strong Sell": "Strong Sell",
    BUY: "BUY",
    SELL: "SELL",
    WAIT: "WAIT",
    Beginner: "Beginner",
    Intermediate: "Intermediate",
    Advanced: "Advanced",
    failed: "Failed to load: {error}",
    loading: "Loading…",
    score: "score",
    long: "long",
    short: "short",
  },
  cs: {
    bullish: "býčí",
    bearish: "medvědí",
    neutral: "neutrální",
    trend: "trend",
    momentum: "momentum",
    volatility: "volatilita",
    volume: "objem",
    all: "vše",
    "Strong Buy": "Silný nákup",
    Buy: "Nákup",
    Neutral: "Neutrální",
    Sell: "Prodej",
    "Strong Sell": "Silný prodej",
    BUY: "NÁKUP",
    SELL: "PRODEJ",
    WAIT: "ČEKAT",
    Beginner: "Začátečník",
    Intermediate: "Pokročilý",
    Advanced: "Expert",
    failed: "Načtení selhalo: {error}",
    loading: "Načítám…",
    score: "skóre",
    long: "long",
    short: "short",
  },
})

/** Translate a value that may or may not be a COMMON key (ratings, signals, categories). */
export function useCommon() {
  const t = useT(COMMON)
  return useCallback((k: string) => (k in COMMON.en ? t(k as keyof typeof COMMON.en) : k), [t])
}
