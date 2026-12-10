import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { ArrowLeft, BookOpen, LoaderCircle, Radar, RefreshCw, Search } from "lucide-react"

import type { Page } from "@/App"
import { CandleChart, type ChartMark, type Highlight } from "@/components/CandleChart"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { GROUPS, PATTERN_BY_ID, PATTERNS, type CandlePattern, type Kind, type OHLC } from "@/data/candles"
import { apiGet } from "@/lib/api"
import { fmtPct } from "@/lib/format"
import { COMMON, defineStrings, useL, useLang, useT } from "@/lib/i18n"
import { SYMBOLS, TIMEFRAMES, type CandleExample, type CandleScan, type Symbol, type Timeframe } from "@/lib/types"
import { cn } from "@/lib/utils"

const S = defineStrings({
  en: {
    atlas: "Atlas",
    scanner: "Scanner",
    search: "Search patterns…",
    single: "Single candle",
    double: "Two candles",
    triple: "Three candles",
    multi: "Four or more",
    R: "Reversal",
    C: "Continuation",
    I: "Indecision",
    rel1: "Low reliability",
    rel2: "Medium reliability",
    rel3: "High reliability",
    nCandles: "{n} candles",
    oneCandle: "1 candle",
    gap: "Needs a gap (rare in crypto)",
    art: "Illustration only",
    none: "No pattern matches the filter.",
    back: "All patterns",
    illustration: "Textbook shape",
    priorUp: "Appears after a rise",
    priorDown: "Appears after a decline",
    priorNone: "Any context",
    example: "Real chart example",
    exampleText: "A random real occurrence on {symbol} {tf}, with the candles that followed.",
    another: "Another example",
    artNote: "This pattern is shown as an illustration only - there is no detector for real charts.",
    after: "Next {bars} candles",
    worked: "worked",
    failedMove: "failed",
    hitRate: "Hit rate",
    hitRateHint: "{evaluated} of {count} occurrences in {bars} candles moved the expected way",
    avgMove: "Avg move",
    avgMoveDir: "in the expected direction over {fwd} candles",
    avgMoveAbs: "absolute, over {fwd} candles",
    found: "Found",
    foundHint: "times in the sampled history",
    scanTitle: "Pattern scanner",
    scanText: "A random stretch of real {symbol} {tf} history with every detected pattern marked. Click a pattern to read about it.",
    newChart: "New chart",
    noneFound: "No patterns detected in this stretch.",
    source: "Data: {source}",
  },
  cs: {
    atlas: "Atlas",
    scanner: "Skener",
    search: "Hledat formace…",
    single: "Jedna svíčka",
    double: "Dvě svíčky",
    triple: "Tři svíčky",
    multi: "Čtyři a více",
    R: "Obrat",
    C: "Pokračování",
    I: "Nerozhodnost",
    rel1: "Nízká spolehlivost",
    rel2: "Střední spolehlivost",
    rel3: "Vysoká spolehlivost",
    nCandles: "{n} svíčky",
    oneCandle: "1 svíčka",
    gap: "Potřebuje mezeru (v kryptu vzácné)",
    art: "Jen ilustrace",
    none: "Filtru neodpovídá žádná formace.",
    back: "Všechny formace",
    illustration: "Učebnicový tvar",
    priorUp: "Objevuje se po růstu",
    priorDown: "Objevuje se po poklesu",
    priorNone: "Libovolný kontext",
    example: "Příklad ze skutečného grafu",
    exampleText: "Náhodný skutečný výskyt na {symbol} {tf} i se svíčkami, které následovaly.",
    another: "Jiný příklad",
    artNote: "Tato formace je jen ilustrace - pro skutečné grafy nemá detektor.",
    after: "Dalších {bars} svíček",
    worked: "vyšlo",
    failedMove: "nevyšlo",
    hitRate: "Úspěšnost",
    hitRateHint: "{evaluated} z {count} výskytů v {bars} svíčkách se pohnulo očekávaným směrem",
    avgMove: "Prům. pohyb",
    avgMoveDir: "v očekávaném směru za {fwd} svíček",
    avgMoveAbs: "absolutně, za {fwd} svíček",
    found: "Nalezeno",
    foundHint: "krát ve vzorku historie",
    scanTitle: "Skener formací",
    scanText: "Náhodný úsek skutečné historie {symbol} {tf} se všemi nalezenými formacemi. Klikni na formaci a přečti si o ní.",
    newChart: "Nový graf",
    noneFound: "V tomto úseku nebyla nalezena žádná formace.",
    source: "Data: {source}",
  },
})

const ZONE = { 1: "rgba(34,197,94,0.14)", [-1]: "rgba(239,68,68,0.14)", 0: "rgba(148,163,184,0.14)" } as const
const KINDS: Kind[] = ["R", "C", "I"]

type GroupKey = (typeof GROUPS)[number]["key"]
const groupOf = (p: CandlePattern): GroupKey => GROUPS.find((g) => p.n >= g.min && p.n <= g.max)!.key

const dirVariant = (d: 1 | -1 | 0) => (d > 0 ? "bull" : d < 0 ? "bear" : "neutral")

// ----------------------------------------------------------------------------- root
interface Props {
  initialPattern: string | null
  navigate: (p: Page, params?: Record<string, string>) => void
}

export function CandlesPanel({ initialPattern, navigate }: Props) {
  const t = useT(S)
  const [mode, setMode] = useState<"atlas" | "scanner">("atlas")
  const [selected, setSelected] = useState<string | null>(initialPattern)
  const [symbol, setSymbol] = useState<Symbol>("BTC")
  const [tf, setTf] = useState<Timeframe>("15m")

  // Deep link from a lesson or the scanner: open that pattern.
  useEffect(() => {
    if (initialPattern && PATTERN_BY_ID[initialPattern]) {
      setSelected(initialPattern)
      setMode("atlas")
    }
  }, [initialPattern])

  const open = (id: string) => {
    setSelected(id)
    setMode("atlas")
    window.scrollTo({ top: 0, behavior: "smooth" })
  }
  const close = () => {
    setSelected(null)
    if (initialPattern) navigate("learning", { tab: "candles" })
  }

  const pattern = selected ? PATTERN_BY_ID[selected] : null

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" variant={mode === "atlas" ? "secondary" : "ghost"} onClick={() => setMode("atlas")}>
          <BookOpen /> {t("atlas")}
        </Button>
        <Button size="sm" variant={mode === "scanner" ? "secondary" : "ghost"} onClick={() => setMode("scanner")}>
          <Radar /> {t("scanner")}
        </Button>
        <div className="ml-auto flex gap-2">
          <Select value={symbol} onValueChange={(v) => setSymbol(v as Symbol)}>
            <SelectTrigger size="sm" className="w-24">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {SYMBOLS.map((s) => (
                <SelectItem key={s} value={s}>
                  {s}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={tf} onValueChange={(v) => setTf(v as Timeframe)}>
            <SelectTrigger size="sm" className="w-20 font-mono">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {TIMEFRAMES.map((x) => (
                <SelectItem key={x} value={x} className="font-mono">
                  {x}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {mode === "scanner" ? (
        <Scanner symbol={symbol} tf={tf} open={open} />
      ) : pattern ? (
        <PatternDetail pattern={pattern} symbol={symbol} tf={tf} back={close} />
      ) : (
        <Atlas open={open} />
      )}
    </div>
  )
}

// ----------------------------------------------------------------------------- atlas
function Atlas({ open }: { open: (id: string) => void }) {
  const t = useT(S)
  const tc = useT(COMMON)
  const L = useL()
  const [query, setQuery] = useState("")
  const [kind, setKind] = useState<Kind | "all">("all")
  const [dir, setDir] = useState<1 | -1 | 0 | "all">("all")

  const q = query.trim().toLowerCase()
  const visible = PATTERNS.filter(
    (p) =>
      (kind === "all" || p.kind === kind) &&
      (dir === "all" || p.dir === dir) &&
      (!q || p.name.en.toLowerCase().includes(q) || p.name.cs.toLowerCase().includes(q)),
  )

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative w-full sm:w-64">
          <Search className="text-muted-foreground absolute top-1/2 left-2.5 size-4 -translate-y-1/2" />
          <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("search")} className="pl-8" />
        </div>
        <div className="flex flex-wrap gap-1">
          <Chip active={kind === "all"} onClick={() => setKind("all")}>{tc("all")}</Chip>
          {KINDS.map((k) => (
            <Chip key={k} active={kind === k} onClick={() => setKind(k)}>
              {t(k)}
            </Chip>
          ))}
        </div>
        <div className="flex flex-wrap gap-1">
          <Chip active={dir === "all"} onClick={() => setDir("all")}>{tc("all")}</Chip>
          <Chip active={dir === 1} onClick={() => setDir(1)}>{tc("bullish")}</Chip>
          <Chip active={dir === -1} onClick={() => setDir(-1)}>{tc("bearish")}</Chip>
          <Chip active={dir === 0} onClick={() => setDir(0)}>{tc("neutral")}</Chip>
        </div>
      </div>

      {visible.length === 0 && <p className="text-muted-foreground text-sm">{t("none")}</p>}

      {GROUPS.map((g) => {
        const items = visible.filter((p) => groupOf(p) === g.key)
        if (!items.length) return null
        return (
          <section key={g.key} className="flex flex-col gap-3">
            <h3 className="text-lg font-semibold">
              {t(g.key)} <span className="text-muted-foreground text-sm font-normal">({items.length})</span>
            </h3>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {items.map((p) => (
                <button
                  key={p.id}
                  onClick={() => open(p.id)}
                  className="group bg-card hover:border-primary/50 flex flex-col gap-2 rounded-xl border p-3 text-left transition-colors"
                >
                  <PatternSvg pattern={p} className="h-20" />
                  <div className="group-hover:text-primary font-medium transition-colors">{L(p.name)}</div>
                  <PatternBadges pattern={p} />
                </button>
              ))}
            </div>
          </section>
        )
      })}
    </div>
  )
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <Button size="sm" variant={active ? "secondary" : "ghost"} className="h-7 px-2.5 text-xs" onClick={onClick}>
      {children}
    </Button>
  )
}

function PatternBadges({ pattern: p, full }: { pattern: CandlePattern; full?: boolean }) {
  const t = useT(S)
  const tc = useT(COMMON)
  return (
    <div className="flex flex-wrap gap-1.5">
      <Badge variant={dirVariant(p.dir)}>{tc(p.dir > 0 ? "bullish" : p.dir < 0 ? "bearish" : "neutral")}</Badge>
      <Badge variant="neutral">{t(p.kind)}</Badge>
      <Badge variant="outline" title={t(`rel${p.rel}`)}>
        {"★".repeat(p.rel)}
        <span className="text-muted-foreground/40">{"★".repeat(3 - p.rel)}</span>
      </Badge>
      {full && <Badge variant="neutral">{p.n === 1 ? t("oneCandle") : t("nCandles", { n: p.n })}</Badge>}
      {full && p.gap && <Badge variant="warn">{t("gap")}</Badge>}
      {p.art && <Badge variant="warn">{t("art")}</Badge>}
    </div>
  )
}

// ----------------------------------------------------------------------------- illustration
const SVG_TONE = { bull: "fill-bull stroke-bull", bear: "fill-bear stroke-bear", flat: "fill-muted-foreground stroke-muted-foreground" }

/** The textbook shape, with a few context candles for the prior trend and the pattern shaded. */
function PatternSvg({ pattern: p, className }: { pattern: CandlePattern; className?: string }) {
  const { all, ctx } = useMemo(() => {
    const lows = p.candles.map((c) => c[2])
    const highs = p.candles.map((c) => c[1])
    const span = Math.max(...highs) - Math.min(...lows) || 10
    const ctx: OHLC[] = []
    if (p.prior !== "none") {
      const d = p.prior === "up" ? 1 : -1
      const step = span * 0.2
      const first = p.candles[0][0]
      for (let k = 4; k >= 1; k--) {
        const c = first - d * step * (k - 1)
        const o = c - d * step * 0.85
        ctx.push([o, Math.max(o, c) + step * 0.25, Math.min(o, c) - step * 0.25, c])
      }
    }
    return { all: [...ctx, ...p.candles], ctx: ctx.length }
  }, [p])

  const hi = Math.max(...all.map((c) => c[1]))
  const lo = Math.min(...all.map((c) => c[2]))
  const slot = 14
  const W = all.length * slot + 8
  const H = 100
  const y = (v: number) => (hi === lo ? H / 2 : 8 + ((hi - v) / (hi - lo)) * (H - 16))

  return (
    <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid meet" className={cn("w-full", className)} aria-hidden>
      <rect x={4 + ctx * slot - 1} y={2} width={p.candles.length * slot + 2} height={H - 4} rx={4} className="fill-muted" />
      {all.map(([o, h, l, c], i) => {
        const x = 4 + i * slot + slot / 2
        const tone = c > o ? SVG_TONE.bull : c < o ? SVG_TONE.bear : SVG_TONE.flat
        const top = y(Math.max(o, c))
        return (
          <g key={i} className={cn(tone, i < ctx && "opacity-40")}>
            <line x1={x} x2={x} y1={y(h)} y2={y(l)} strokeWidth={1.2} />
            <rect x={x - 4} y={top} width={8} height={Math.max(1.2, y(Math.min(o, c)) - top)} strokeWidth={0} />
          </g>
        )
      })}
    </svg>
  )
}

// ----------------------------------------------------------------------------- detail
function useFetch<T>() {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const req = useRef(0)
  const load = useCallback(async (url: string | null) => {
    const id = ++req.current
    setError(null)
    if (!url) {
      setData(null)
      return
    }
    setLoading(true)
    try {
      const d = await apiGet<T>(url)
      if (id === req.current) setData(d)
    } catch (e) {
      if (id === req.current) {
        setData(null)
        setError(e instanceof Error ? e.message : String(e))
      }
    } finally {
      if (id === req.current) setLoading(false)
    }
  }, [])
  return { data, error, loading, load }
}

function PatternDetail({ pattern: p, symbol, tf, back }: { pattern: CandlePattern; symbol: Symbol; tf: Timeframe; back: () => void }) {
  const t = useT(S)
  const L = useL()
  const { lang } = useLang()
  const ex = useFetch<CandleExample>()
  const url = p.art ? null : `/api/candles/example?pattern=${p.id}&symbol=${symbol}&tf=${tf}&lang=${lang}`
  const { load } = ex
  const reload = useCallback(() => load(url), [load, url])

  useEffect(() => {
    reload()
  }, [reload])

  return (
    <div className="flex flex-col gap-5">
      <div>
        <Button size="sm" variant="ghost" onClick={back}>
          <ArrowLeft /> {t("back")}
        </Button>
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,360px)_1fr]">
        <Card>
          <CardHeader>
            <CardTitle className="text-xl">{L(p.name)}</CardTitle>
            <CardDescription>
              <PatternBadges pattern={p} full />
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <div>
              <div className="text-muted-foreground mb-1 text-xs tracking-wide uppercase">{t("illustration")}</div>
              <PatternSvg pattern={p} className="h-40" />
              <div className="text-muted-foreground mt-1 text-xs">
                {t(p.prior === "up" ? "priorUp" : p.prior === "down" ? "priorDown" : "priorNone")} · {t(`rel${p.rel}`)}
              </div>
            </div>
            <p className="leading-relaxed">{L(p.desc)}</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3">
            <div className="flex flex-col gap-1.5">
              <CardTitle>{t("example")}</CardTitle>
              <CardDescription>{p.art ? t("artNote") : t("exampleText", { symbol, tf })}</CardDescription>
            </div>
            {!p.art && (
              <Button size="sm" variant="outline" onClick={reload} disabled={ex.loading}>
                {ex.loading ? <LoaderCircle className="animate-spin" /> : <RefreshCw />} {t("another")}
              </Button>
            )}
          </CardHeader>
          {!p.art && (
            <CardContent className="flex flex-col gap-4">
              {ex.error && <p className="text-bear text-sm">{ex.error}</p>}
              {ex.data && <ExampleView ex={ex.data} pattern={p} />}
              {!ex.data && !ex.error && <div className="bg-muted/40 h-[360px] animate-pulse rounded-lg" />}
            </CardContent>
          )}
        </Card>
      </div>
    </div>
  )
}

function ExampleView({ ex, pattern: p }: { ex: CandleExample; pattern: CandlePattern }) {
  const t = useT(S)
  const L = useL()
  const highlights = useMemo<Highlight[]>(() => [{ start: ex.start, end: ex.end, color: ZONE[ex.direction] }], [ex])
  const marks = useMemo<ChartMark[]>(() => [{ index: ex.end, text: L(p.name), dir: ex.direction }], [ex, p, L])
  const s = ex.sample

  return (
    <>
      <CandleChart candles={ex.candles} highlights={highlights} marks={marks} height={360} fitKey={`${ex.pattern}:${ex.candles[0]?.time}`} />
      <div className="grid gap-3 sm:grid-cols-3">
        <Stat label={t("after", { bars: ex.fwd_bars })} value={fmtPct(ex.move_after_pct)} tone={ex.move_after_pct >= 0 ? "bull" : "bear"}>
          {ex.worked != null && <Badge variant={ex.worked ? "bull" : "bear"}>{t(ex.worked ? "worked" : "failedMove")}</Badge>}
        </Stat>
        {s.hit_rate != null ? (
          <Stat label={t("hitRate")} value={`${(s.hit_rate * 100).toFixed(0)}%`} tone={s.hit_rate >= 0.5 ? "bull" : "bear"}>
            {t("hitRateHint", { evaluated: Math.round(s.hit_rate * s.evaluated), count: s.evaluated, bars: s.bars })}
          </Stat>
        ) : (
          <Stat label={t("found")} value={String(s.count)}>
            {t("foundHint")}
          </Stat>
        )}
        <Stat label={t("avgMove")} value={fmtPct(s.avg_move_pct)}>
          {t(ex.direction === 0 ? "avgMoveAbs" : "avgMoveDir", { fwd: ex.fwd_bars })}
        </Stat>
      </div>
      <div className="text-muted-foreground text-xs">{t("source", { source: ex.source })}</div>
    </>
  )
}

function Stat({ label, value, tone, children }: { label: string; value: string; tone?: "bull" | "bear"; children?: React.ReactNode }) {
  return (
    <div className="bg-muted/40 flex flex-col gap-1 rounded-lg p-3">
      <div className="text-muted-foreground text-xs">{label}</div>
      <div className={cn("num text-lg font-semibold", tone === "bull" && "text-bull", tone === "bear" && "text-bear")}>{value}</div>
      {children && <div className="text-muted-foreground text-xs">{children}</div>}
    </div>
  )
}

// ----------------------------------------------------------------------------- scanner
function Scanner({ symbol, tf, open }: { symbol: Symbol; tf: Timeframe; open: (id: string) => void }) {
  const t = useT(S)
  const L = useL()
  const { lang } = useLang()
  const scan = useFetch<CandleScan>()
  const { load } = scan
  const url = `/api/candles/scan?symbol=${symbol}&tf=${tf}&lang=${lang}`
  const reload = useCallback(() => load(url), [load, url])

  useEffect(() => {
    reload()
  }, [reload])

  const found = useMemo(() => (scan.data?.patterns ?? []).filter((m) => PATTERN_BY_ID[m.pattern]), [scan.data])
  const highlights = useMemo<Highlight[]>(() => found.map((m) => ({ start: m.start, end: m.end, color: ZONE[m.direction] })), [found])
  const marks = useMemo<ChartMark[]>(() => found.map((m) => ({ index: m.end, text: L(PATTERN_BY_ID[m.pattern].name), dir: m.direction })), [found, L])

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-1.5">
          <CardTitle>{t("scanTitle")}</CardTitle>
          <CardDescription>{t("scanText", { symbol, tf })}</CardDescription>
        </div>
        <Button size="sm" variant="outline" onClick={reload} disabled={scan.loading}>
          {scan.loading ? <LoaderCircle className="animate-spin" /> : <RefreshCw />} {t("newChart")}
        </Button>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {scan.error && <p className="text-bear text-sm">{scan.error}</p>}
        {scan.data ? (
          <CandleChart candles={scan.data.candles} highlights={highlights} marks={marks} height={420} fitKey={`${scan.data.candles[0]?.time}:${tf}`} />
        ) : (
          !scan.error && <div className="bg-muted/40 h-[420px] animate-pulse rounded-lg" />
        )}
        {scan.data && (
          <>
            {found.length === 0 ? (
              <p className="text-muted-foreground text-sm">{t("noneFound")}</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {[...found].reverse().map((m) => {
                  const time = scan.data!.candles[m.end]?.time
                  return (
                    <Button key={`${m.pattern}:${m.end}`} size="sm" variant="outline" className="h-auto py-1.5" onClick={() => open(m.pattern)}>
                      <Badge variant={dirVariant(m.direction)} className="px-1.5">
                        {m.direction > 0 ? "▲" : m.direction < 0 ? "▼" : "●"}
                      </Badge>
                      {L(PATTERN_BY_ID[m.pattern].name)}
                      {time != null && (
                        <span className="text-muted-foreground num text-xs">
                          {new Date(time * 1000).toLocaleString(lang, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}
                        </span>
                      )}
                    </Button>
                  )
                })}
              </div>
            )}
            <div className="text-muted-foreground text-xs">{t("source", { source: scan.data.source })}</div>
          </>
        )}
      </CardContent>
    </Card>
  )
}
