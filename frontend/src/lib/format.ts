let LANG: "en" | "cs" = "en"

/** Called by the i18n provider so plain formatting helpers follow the UI language. */
export function setFormatLang(l: "en" | "cs") {
  LANG = l
}

export function dateLocale() {
  return LANG === "cs" ? "cs-CZ" : "en-GB"
}

export function fmtPrice(v: number | null | undefined, ref?: number): string {
  if (v == null || !Number.isFinite(v)) return "–"
  const base = Math.abs(ref ?? v)
  const digits = base >= 1000 ? 2 : base >= 100 ? 2 : base >= 10 ? 3 : base >= 1 ? 4 : 5
  return v.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits })
}

export function fmtPct(v: number | null | undefined, digits = 2, sign = true): string {
  if (v == null || !Number.isFinite(v)) return "–"
  return `${sign && v > 0 ? "+" : ""}${v.toFixed(digits)}%`
}

export function fmtNum(v: number | null | undefined, digits = 2): string {
  if (v == null || !Number.isFinite(v)) return "–"
  const a = Math.abs(v)
  if (a >= 1e9) return `${(v / 1e9).toFixed(2)}B`
  if (a >= 1e6) return `${(v / 1e6).toFixed(2)}M`
  if (a >= 1e4) return `${(v / 1e3).toFixed(1)}K`
  return v.toFixed(digits)
}

export function fmtTime(ts: number): string {
  return new Date(ts * 1000).toLocaleString(dateLocale(), { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })
}

export function fmtDateTime(ts: number): string {
  return new Date(ts * 1000).toLocaleString(dateLocale(), { year: "numeric", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })
}

export function tone(v: number | null | undefined, eps = 0): "bull" | "bear" | "neutral" {
  if (v == null || !Number.isFinite(v)) return "neutral"
  return v > eps ? "bull" : v < -eps ? "bear" : "neutral"
}

export const toneText = { bull: "text-bull", bear: "text-bear", neutral: "text-muted-foreground" } as const

export function ratingTone(r: string): "bull" | "bear" | "neutral" {
  return r.includes("Buy") ? "bull" : r.includes("Sell") ? "bear" : "neutral"
}

export function tfLabel(tf: string): string {
  return { "1m": "1 min", "3m": "3 min", "5m": "5 min", "15m": "15 min", "30m": "30 min", "1h": LANG === "cs" ? "1 hodina" : "1 hour" }[tf] ?? tf
}

export function horizonLabel(stepSeconds: number, steps: number): string {
  const s = stepSeconds * steps
  if (s < 3600) return `${Math.round(s / 60)} min`
  const h = s / 3600
  return `${Number.isInteger(h) ? h : h.toFixed(1)} h`
}
