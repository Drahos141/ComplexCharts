import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  BookOpen,
  CalendarClock,
  Crosshair,
  Flame,
  Lock,
  LoaderCircle,
  RefreshCw,
  SkipForward,
  Target,
  Timer,
  Trophy,
} from "lucide-react"

import type { Page } from "@/App"
import { COIN_COLOR } from "@/App"
import { PracticeChart, type GuessMarker } from "@/components/PracticeChart"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Progress } from "@/components/ui/progress"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { LESSONS } from "@/data/lessons"
import { fmtPct, fmtPrice } from "@/lib/format"
import { useLang, type Lang } from "@/lib/i18n"
import {
  SYMBOLS,
  type Candle,
  type PracticePattern,
  type PracticeReadout,
  type PracticeReveal,
  type PracticeSeries,
  type PracticeStart,
  type Symbol,
  type Timeframe,
} from "@/lib/types"
import { cn } from "@/lib/utils"

// ----------------------------------------------------------------------------- config
type Guess = "up" | "down" | "skip"
type Outcome = "win" | "loss" | "push"
type CoinChoice = Symbol | "any"

interface SessionConfig {
  key: string // stats bucket: "level:1", "drill:trend", "free"
  title: string
  tf: Timeframe
  bars: number
  pattern: PracticePattern
  mult: number
  hints: boolean
  timer: number // seconds per guess, 0 = untimed
  symbol: CoinChoice
  at?: number
  lesson?: string
}

const TF_MIN: Partial<Record<Timeframe, number>> = { "1m": 1, "3m": 3, "5m": 5, "15m": 15, "30m": 30 }
const HORIZONS = [1, 3, 5, 15, 30]

const LEVELS = [
  { id: 1, name: "Trend spotter", tf: "5m", bars: 6, pattern: "trend", mult: 1, hints: true, timer: 0,
    blurb: "Clear trends on the 5m chart. Call where price is 30 minutes later." },
  { id: 2, name: "Momentum reader", tf: "3m", bars: 5, pattern: "macd_cross", mult: 1.5, hints: true, timer: 0,
    blurb: "Fresh MACD crosses on the 3m chart. Is the new momentum real over 15 minutes?" },
  { id: 3, name: "Scalper", tf: "1m", bars: 5, pattern: "rsi_extreme", mult: 2, hints: true, timer: 0,
    blurb: "RSI extremes on the 1m chart. Bounce or continuation in the next 5 minutes?" },
  { id: 4, name: "Fast scalper", tf: "1m", bars: 3, pattern: "any", mult: 3, hints: false, timer: 30,
    blurb: "Any moment, no hints, 30 seconds to decide. Next 3 minutes." },
  { id: 5, name: "Tick master", tf: "1m", bars: 1, pattern: "any", mult: 4, hints: false, timer: 15,
    blurb: "One candle, 15 seconds. The noisiest game there is." },
] as const

type Text = { en: string; cs: string }

export const DRILLS: { pattern: PracticePattern; title: Text; lesson: string; tf: Timeframe; bars: number; text: Text }[] = [
  { pattern: "trend", title: { en: "Ride the trend", cs: "Svézt se s trendem" }, lesson: "trend-following", tf: "5m", bars: 6,
    text: { en: "EMAs stacked and sloping. Does the trend carry on for another 30 min?",
      cs: "EMA seřazené a skloněné. Pokračuje trend dalších 30 minut?" } },
  { pattern: "pullback", title: { en: "Pullback to EMA 21", cs: "Návrat k EMA 21" }, lesson: "ema-ribbon-scalp", tf: "5m", bars: 3,
    text: { en: "Price dips into the 21 EMA inside a trend. Buy the dip or is the trend breaking?",
      cs: "Cena v trendu klesne k EMA 21. Koupit pokles, nebo se trend láme?" } },
  { pattern: "ema_cross", title: { en: "EMA 9/21 crossover", cs: "Překřížení EMA 9/21" }, lesson: "ema-ribbon-scalp", tf: "1m", bars: 5,
    text: { en: "The fast EMA just crossed the slow one. Real signal or whipsaw?",
      cs: "Rychlá EMA právě překřížila pomalou. Skutečný signál, nebo falešný pohyb?" } },
  { pattern: "macd_cross", title: { en: "MACD signal cross", cs: "Překřížení signální linie MACD" }, lesson: "momentum-oscillators", tf: "3m", bars: 5,
    text: { en: "MACD crosses its signal line. Follow the momentum for 15 min?",
      cs: "MACD překříží svou signální linii. Jít s momentem na 15 minut?" } },
  { pattern: "rsi_extreme", title: { en: "RSI extremes", cs: "Extrémy RSI" }, lesson: "mean-reversion", tf: "1m", bars: 5,
    text: { en: "RSI below 30 or above 70. Mean reversion or a trend that keeps going?",
      cs: "RSI pod 30 nebo nad 70. Návrat k průměru, nebo trend, který pokračuje?" } },
]

const PATTERN_LABEL: Record<PracticePattern, string> = {
  any: "Random moment",
  trend: "Established trend",
  pullback: "Pullback to EMA 21",
  ema_cross: "EMA 9/21 crossover",
  macd_cross: "MACD signal cross",
  rsi_extreme: "RSI overbought / oversold",
}

const RANKS = [
  { min: -Infinity, name: "Novice" },
  { min: 100, name: "Apprentice" },
  { min: 300, name: "Trader" },
  { min: 750, name: "Pro trader" },
  { min: 1500, name: "Market wizard" },
]

const horizonMin = (c: { tf: Timeframe; bars: number }) => (TF_MIN[c.tf] ?? 1) * c.bars

// ----------------------------------------------------------------------------- stats
interface Bucket {
  rounds: number // graded guesses (skips excluded)
  correct: number
  points: number
}

interface HistoryItem {
  at: number
  key: string
  symbol: Symbol
  tf: Timeframe
  horizon: number
  guess: Guess
  outcome: Outcome
  change: number
  points: number
  when: number
}

interface Stats {
  points: number
  streak: number
  bestStreak: number
  buckets: Record<string, Bucket>
  history: HistoryItem[]
}

const KEY = "cc-practice"
const EMPTY: Stats = { points: 0, streak: 0, bestStreak: 0, buckets: {}, history: [] }

function loadStats(): Stats {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? "null")
    if (s && typeof s.points === "number") return { ...EMPTY, ...s }
  } catch {
    /* ignore */
  }
  return EMPTY
}

function levelUnlocked(stats: Stats, id: number) {
  if (id === 1) return true
  const b = stats.buckets[`level:${id - 1}`]
  return !!b && b.rounds >= 10 && b.correct / b.rounds >= 0.5
}

function score(guess: Guess, direction: PracticeReveal["direction"], stake: number, mult: number, streak: number) {
  if (guess === "skip" || direction === "flat") return { outcome: "push" as Outcome, points: 0 }
  const base = Math.round(10 * stake * mult)
  if (guess === direction) return { outcome: "win" as Outcome, points: base + (streak + 1 >= 3 ? 5 : 0) }
  return { outcome: "loss" as Outcome, points: -base }
}

async function api<T>(url: string): Promise<T> {
  const res = await fetch(url)
  if (!res.ok) {
    let msg = `${res.status} ${res.statusText}`
    try {
      msg = (await res.json()).detail ?? msg
    } catch {
      /* ignore */
    }
    throw new Error(msg)
  }
  return res.json() as Promise<T>
}

const fmtDate = (ts: number) =>
  new Date(ts * 1000).toLocaleString(undefined, { year: "numeric", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })

// ----------------------------------------------------------------------------- root
interface Props {
  initialDrill: string | null
  navigate: (p: Page, params?: Record<string, string>) => void
}

export function PracticePanel({ initialDrill, navigate }: Props) {
  const [stats, setStats] = useState<Stats>(loadStats)
  const [coin, setCoin] = useState<CoinChoice>("any")
  const [session, setSession] = useState<SessionConfig | null>(null)
  const { lang } = useLang()

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(stats))
    } catch {
      /* ignore */
    }
  }, [stats])

  // Deep link from a lesson: start that drill straight away.
  useEffect(() => {
    const d = DRILLS.find((x) => x.pattern === initialDrill)
    if (d) setSession(drillConfig(d, "any", lang))
  }, [initialDrill]) // not on `lang`: switching language must not restart a running drill

  const record = useCallback((key: string, item: HistoryItem) => {
    setStats((s) => {
      const graded = item.guess !== "skip" && item.outcome !== "push"
      const b = s.buckets[key] ?? { rounds: 0, correct: 0, points: 0 }
      const timedOut = item.guess === "skip" && item.points < 0
      const streak = item.outcome === "win" ? s.streak + 1 : item.outcome === "loss" || timedOut ? 0 : s.streak
      return {
        points: s.points + item.points,
        streak,
        bestStreak: Math.max(s.bestStreak, streak),
        buckets: {
          ...s.buckets,
          [key]: {
            rounds: b.rounds + (graded ? 1 : 0),
            correct: b.correct + (item.outcome === "win" ? 1 : 0),
            points: b.points + item.points,
          },
        },
        history: [item, ...s.history].slice(0, 50),
      }
    })
  }, [])

  if (session) {
    return (
      <Session
        config={session}
        streak={stats.streak}
        onRecord={record}
        onExit={() => {
          setSession(null)
          if (initialDrill) navigate("learning", { tab: "practice" })
        }}
        navigate={navigate}
      />
    )
  }
  return <Hub stats={stats} setStats={setStats} coin={coin} setCoin={setCoin} start={setSession} navigate={navigate} />
}

function drillConfig(d: (typeof DRILLS)[number], symbol: CoinChoice, lang: Lang): SessionConfig {
  return { key: `drill:${d.pattern}`, title: d.title[lang], tf: d.tf, bars: d.bars, pattern: d.pattern, mult: 1, hints: true, timer: 0, symbol, lesson: d.lesson }
}

// ----------------------------------------------------------------------------- hub
function Hub({
  stats,
  setStats,
  coin,
  setCoin,
  start,
  navigate,
}: {
  stats: Stats
  setStats: (s: Stats) => void
  coin: CoinChoice
  setCoin: (c: CoinChoice) => void
  start: (c: SessionConfig) => void
  navigate: Props["navigate"]
}) {
  const graded = Object.values(stats.buckets).reduce((a, b) => ({ r: a.r + b.rounds, c: a.c + b.correct }), { r: 0, c: 0 })
  const acc = graded.r ? (graded.c / graded.r) * 100 : null
  const rankIdx = RANKS.reduce((idx, r, i) => (stats.points >= r.min ? i : idx), 0)
  const next = RANKS[rankIdx + 1]
  const { lang } = useLang()

  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatTile icon={Trophy} label="Points" value={stats.points.toLocaleString()} tone={stats.points < 0 ? "bear" : undefined}>
          <div className="text-muted-foreground text-xs">
            {RANKS[rankIdx].name}
            {next && ` · ${next.min - stats.points} to ${next.name}`}
          </div>
        </StatTile>
        <StatTile icon={Target} label="Accuracy" value={acc == null ? "–" : `${acc.toFixed(1)}%`} tone={acc == null ? undefined : acc > 50 ? "bull" : "bear"}>
          <div className="text-muted-foreground text-xs">
            {graded.c}/{graded.r} correct · coin flip is 50%
          </div>
        </StatTile>
        <StatTile icon={Flame} label="Streak" value={String(stats.streak)}>
          <div className="text-muted-foreground text-xs">Best {stats.bestStreak} · +5 bonus from 3 in a row</div>
        </StatTile>
        <Card className="gap-2 py-4">
          <CardContent className="flex flex-col gap-2 px-4">
            <div className="text-muted-foreground text-xs">Coin for new charts</div>
            <div className="bg-muted flex rounded-lg p-[3px]">
              {(["any", ...SYMBOLS] as CoinChoice[]).map((s) => (
                <button
                  key={s}
                  onClick={() => setCoin(s)}
                  className={cn(
                    "flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-md px-2 py-1 text-sm font-medium transition-colors",
                    coin === s ? "bg-background dark:bg-input/40 shadow-sm" : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  {s !== "any" && <span className="size-2 rounded-full" style={{ background: COIN_COLOR[s] }} />}
                  {s === "any" ? "Mix" : s}
                </button>
              ))}
            </div>
            <p className="text-muted-foreground text-[11px] leading-snug">Real historic candles from Binance (Hyperliquid fallback).</p>
          </CardContent>
        </Card>
      </div>

      <section className="flex flex-col gap-3">
        <div>
          <h3 className="text-lg font-semibold">Levels</h3>
          <p className="text-muted-foreground text-sm">
            Shorter horizons are noisier and pay more. Unlock the next level with 10 graded guesses at 50%+ accuracy.
          </p>
        </div>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
          {LEVELS.map((l) => {
            const b = stats.buckets[`level:${l.id}`]
            const open = levelUnlocked(stats, l.id)
            return (
              <button
                key={l.id}
                disabled={!open}
                onClick={() => start({ key: `level:${l.id}`, title: `Level ${l.id} · ${l.name}`, tf: l.tf, bars: l.bars, pattern: l.pattern, mult: l.mult, hints: l.hints, timer: l.timer, symbol: coin })}
                className={cn(
                  "bg-card group flex flex-col gap-3 rounded-xl border p-4 text-left shadow-sm transition-all",
                  open ? "hover:border-primary/50 cursor-pointer hover:shadow-md" : "cursor-not-allowed opacity-60"
                )}
              >
                <div className="flex items-center justify-between">
                  <span className="bg-primary/15 text-primary num flex size-8 items-center justify-center rounded-lg text-sm font-semibold">{l.id}</span>
                  {open ? <Badge variant="outline" className="num">{l.mult}× points</Badge> : <Lock className="text-muted-foreground size-4" />}
                </div>
                <div>
                  <div className="group-hover:text-primary font-medium transition-colors">{l.name}</div>
                  <div className="num text-2xl font-semibold tracking-tight">{horizonMin(l)} min</div>
                </div>
                <p className="text-muted-foreground text-sm leading-relaxed">{l.blurb}</p>
                <div className="mt-auto flex flex-wrap gap-1.5">
                  <Badge variant="neutral" className="font-mono">{l.tf} chart</Badge>
                  {l.hints ? <Badge variant="bull">hints</Badge> : <Badge variant="bear">no hints</Badge>}
                  {l.timer > 0 && (
                    <Badge variant="warn">
                      <Timer /> {l.timer}s
                    </Badge>
                  )}
                </div>
                {b && b.rounds > 0 ? (
                  <div>
                    <div className="text-muted-foreground mb-1 flex justify-between text-xs">
                      <span className="num">{((b.correct / b.rounds) * 100).toFixed(0)}% of {b.rounds}</span>
                      <span className={cn("num", b.points >= 0 ? "text-bull" : "text-bear")}>
                        {b.points >= 0 ? "+" : ""}
                        {b.points} pts
                      </span>
                    </div>
                    <Progress value={Math.min(100, (b.rounds / 10) * 100)} indicatorClassName={b.correct / b.rounds >= 0.5 ? "bg-bull" : "bg-bear"} />
                  </div>
                ) : (
                  !open && <div className="text-muted-foreground text-xs">Finish level {l.id - 1} to unlock</div>
                )}
              </button>
            )
          })}
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <div>
          <h3 className="text-lg font-semibold">Drills from the lessons</h3>
          <p className="text-muted-foreground text-sm">Each drill finds real moments where a setup from a lesson appeared. Test whether it worked.</p>
        </div>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
          {DRILLS.map((d) => {
            const b = stats.buckets[`drill:${d.pattern}`]
            const lesson = LESSONS.find((l) => l.id === d.lesson)
            return (
              <Card key={d.pattern} className="gap-3 py-4">
                <CardHeader className="px-4">
                  <CardTitle className="text-sm">{d.title[lang]}</CardTitle>
                  <CardDescription className="flex gap-1.5">
                    <Badge variant="neutral" className="font-mono">{d.tf}</Badge>
                    <Badge variant="neutral" className="num">{horizonMin(d)} min</Badge>
                    {b && b.rounds > 0 && <Badge variant={b.correct / b.rounds >= 0.5 ? "bull" : "bear"} className="num">{((b.correct / b.rounds) * 100).toFixed(0)}%</Badge>}
                  </CardDescription>
                </CardHeader>
                <CardContent className="flex flex-1 flex-col gap-3 px-4">
                  <p className="text-muted-foreground text-sm leading-relaxed">{d.text[lang]}</p>
                  <div className="mt-auto flex flex-wrap gap-2">
                    <Button size="sm" onClick={() => start(drillConfig(d, coin, lang))}>
                      <Crosshair /> Practice
                    </Button>
                    {lesson && (
                      <Button size="sm" variant="ghost" onClick={() => navigate("learning", { lesson: lesson.id })}>
                        <BookOpen /> Lesson
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </div>
      </section>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,420px)_1fr]">
        <FreePractice coin={coin} start={start} />
        <History stats={stats} reset={() => setStats(EMPTY)} />
      </div>
    </div>
  )
}

function StatTile({ icon: Icon, label, value, tone, children }: { icon: typeof Trophy; label: string; value: string; tone?: "bull" | "bear"; children?: React.ReactNode }) {
  return (
    <Card className="gap-1 py-4">
      <CardContent className="flex flex-col gap-1 px-4">
        <div className="text-muted-foreground flex items-center gap-1.5 text-xs">
          <Icon className="size-3.5" /> {label}
        </div>
        <div className={cn("num text-2xl font-semibold", tone === "bull" && "text-bull", tone === "bear" && "text-bear")}>{value}</div>
        {children}
      </CardContent>
    </Card>
  )
}

function FreePractice({ coin, start }: { coin: CoinChoice; start: (c: SessionConfig) => void }) {
  const [horizon, setHorizon] = useState(5)
  const tfs = (Object.keys(TF_MIN) as Timeframe[]).filter((tf) => horizon % TF_MIN[tf]! === 0 && horizon / TF_MIN[tf]! <= 30)
  const [tf, setTf] = useState<Timeframe>("1m")
  const [pattern, setPattern] = useState<PracticePattern>("any")
  const [hints, setHints] = useState(true)
  const [date, setDate] = useState("")
  const chartTf = tfs.includes(tf) ? tf : tfs[0]
  const at = date ? Math.floor(new Date(date).getTime() / 1000) : undefined
  const future = at != null && at > Date.now() / 1000 - 3600

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <CalendarClock className="size-4" /> Free practice
        </CardTitle>
        <CardDescription>Pick the horizon, chart and setup. Optionally jump to a specific date in the past.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <Label className="text-muted-foreground text-xs">Forecast horizon</Label>
          <div className="bg-muted flex rounded-lg p-[3px]">
            {HORIZONS.map((h) => (
              <button
                key={h}
                onClick={() => setHorizon(h)}
                className={cn(
                  "num flex-1 cursor-pointer rounded-md px-2 py-1 text-sm font-medium transition-colors",
                  horizon === h ? "bg-background dark:bg-input/40 shadow-sm" : "text-muted-foreground hover:text-foreground"
                )}
              >
                {h}m
              </button>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="flex flex-col gap-1.5">
            <Label className="text-muted-foreground text-xs">Chart</Label>
            <Select value={chartTf} onValueChange={(v) => setTf(v as Timeframe)}>
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {tfs.map((x) => (
                  <SelectItem key={x} value={x}>
                    {x} · {horizon / TF_MIN[x]!} candle{horizon / TF_MIN[x]! > 1 ? "s" : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label className="text-muted-foreground text-xs">Setup</Label>
            <Select value={pattern} onValueChange={(v) => setPattern(v as PracticePattern)} disabled={at != null}>
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {(Object.keys(PATTERN_LABEL) as PracticePattern[]).map((p) => (
                  <SelectItem key={p} value={p}>
                    {PATTERN_LABEL[p]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
        <div className="flex flex-col gap-1.5">
          <Label className="text-muted-foreground text-xs">Date (optional, your local time)</Label>
          <Input type="datetime-local" value={date} onChange={(e) => setDate(e.target.value)} />
          <span className={cn("text-[11px]", future ? "text-bear" : "text-muted-foreground")}>
            {future ? "Pick a moment at least an hour in the past." : "Empty = random moment. BTC/ETH go back years; HYPE only to its Binance listing."}
          </span>
        </div>
        <div className="flex items-center justify-between">
          <Label htmlFor="free-hints" className="text-sm">Show indicator hints</Label>
          <Switch id="free-hints" checked={hints} onCheckedChange={setHints} />
        </div>
        <Button
          disabled={future}
          onClick={() =>
            start({
              key: "free",
              title: `Free practice · ${horizon} min`,
              tf: chartTf,
              bars: horizon / TF_MIN[chartTf]!,
              pattern: at != null ? "any" : pattern,
              mult: 1,
              hints,
              timer: 0,
              symbol: coin,
              at,
            })
          }
        >
          <Crosshair /> Start
        </Button>
      </CardContent>
    </Card>
  )
}

function History({ stats, reset }: { stats: Stats; reset: () => void }) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-3">
        <div className="flex flex-col gap-1.5">
          <CardTitle>Recent guesses</CardTitle>
          <CardDescription>Your last {Math.min(stats.history.length, 12)} rounds on real historic candles.</CardDescription>
        </div>
        {stats.history.length > 0 && (
          <Button size="sm" variant="ghost" onClick={() => confirm("Reset all practice points and history?") && reset()}>
            Reset
          </Button>
        )}
      </CardHeader>
      <CardContent>
        {stats.history.length === 0 ? (
          <p className="text-muted-foreground text-sm">No rounds yet. Start with Level 1.</p>
        ) : (
          <div className="flex flex-col divide-y">
            {stats.history.slice(0, 12).map((h, i) => (
              <div key={i} className="flex items-center gap-3 py-2 text-sm">
                <span className="size-2 shrink-0 rounded-full" style={{ background: COIN_COLOR[h.symbol] }} />
                <span className="w-12 font-medium">{h.symbol}</span>
                <span className="text-muted-foreground num w-24 text-xs">
                  {h.tf} · {h.horizon}m
                </span>
                <span className="text-muted-foreground hidden w-36 text-xs sm:block">{fmtDate(h.when)}</span>
                <GuessBadge guess={h.guess} />
                <span className={cn("num ml-auto text-xs", h.change > 0 ? "text-bull" : h.change < 0 ? "text-bear" : "text-muted-foreground")}>
                  {fmtPct(h.change, 2)}
                </span>
                <span className={cn("num w-12 text-right font-medium", h.points > 0 ? "text-bull" : h.points < 0 ? "text-bear" : "text-muted-foreground")}>
                  {h.points > 0 ? "+" : ""}
                  {h.points}
                </span>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  )
}

function GuessBadge({ guess }: { guess: Guess }) {
  if (guess === "up")
    return (
      <Badge variant="bull">
        <ArrowUp /> Up
      </Badge>
    )
  if (guess === "down")
    return (
      <Badge variant="bear">
        <ArrowDown /> Down
      </Badge>
    )
  return <Badge variant="neutral">Skip</Badge>
}

// ----------------------------------------------------------------------------- session
interface RoundResult {
  reveal: PracticeReveal
  guess: Guess
  timedOut: boolean
  stake: number
  outcome: Outcome
  points: number
  readout: PracticeReadout
}

function Session({
  config,
  streak,
  onRecord,
  onExit,
  navigate,
}: {
  config: SessionConfig
  streak: number
  onRecord: (key: string, item: HistoryItem) => void
  onExit: () => void
  navigate: Props["navigate"]
}) {
  const [round, setRound] = useState<PracticeStart | null>(null)
  const [candles, setCandles] = useState<Candle[]>([])
  const [series, setSeries] = useState<PracticeSeries | null>(null)
  const [readout, setReadout] = useState<PracticeReadout | null>(null)
  const [step, setStep] = useState(0)
  const [phase, setPhase] = useState<"loading" | "guess" | "revealing" | "result">("loading")
  const [result, setResult] = useState<RoundResult | null>(null)
  const [markers, setMarkers] = useState<GuessMarker[]>([])
  const [error, setError] = useState<string | null>(null)
  const [stake, setStake] = useState(1)
  const [timeLeft, setTimeLeft] = useState(config.timer)
  const [show, setShow] = useState({ ema: true, rsi: true, macd: true })
  const [tally, setTally] = useState({ rounds: 0, correct: 0, points: 0 })
  const req = useRef(0)

  const horizon = horizonMin(config)

  const newChart = useCallback(async (useDate = false) => {
    const token = ++req.current
    setPhase("loading")
    setError(null)
    setResult(null)
    setMarkers([])
    const symbol = config.symbol === "any" ? SYMBOLS[Math.floor(Math.random() * SYMBOLS.length)] : config.symbol
    const params = new URLSearchParams({ symbol, tf: config.tf, horizon: String(config.bars), pattern: config.pattern })
    // A chosen date is used for the first chart only; "new chart" then goes random.
    if (useDate && config.at != null) params.set("at", String(config.at))
    try {
      const r = await api<PracticeStart>(`/api/practice/start?${params}`)
      if (token !== req.current) return
      setRound(r)
      setCandles(r.candles)
      setSeries(r.series)
      setReadout(r.readout)
      setStep(0)
      setTimeLeft(config.timer)
      setPhase("guess")
    } catch (e) {
      if (token === req.current) setError(e instanceof Error ? e.message : String(e))
    }
  }, [config])

  useEffect(() => {
    newChart(true)
  }, [newChart])

  const submit = useCallback(
    async (guess: Guess, timedOut = false) => {
      if (phase !== "guess" || !round || !readout) return
      setPhase("revealing")
      try {
        const rv = await api<PracticeReveal>(`/api/practice/reveal?id=${round.id}&step=${step}`)
        const s = score(guess, rv.direction, stake, config.mult, streak)
        const points = timedOut ? -5 : s.points
        setResult({ reveal: rv, guess, timedOut, stake, outcome: s.outcome, points, readout })
        setCandles((c) => [...c, ...rv.candles])
        setSeries((prev) => prev && (Object.fromEntries(Object.entries(prev).map(([k, v]) => [k, [...v, ...rv.series[k as keyof PracticeSeries]]])) as PracticeSeries))
        setMarkers((m) => [
          ...m,
          { time: rv.decision_time, guess, outcome: s.outcome, label: guess === "skip" ? "" : `${points > 0 ? "+" : ""}${points}` },
        ])
        if (guess !== "skip" && s.outcome !== "push") {
          setTally((t) => ({ rounds: t.rounds + 1, correct: t.correct + (s.outcome === "win" ? 1 : 0), points: t.points + points }))
        } else {
          setTally((t) => ({ ...t, points: t.points + points }))
        }
        onRecord(config.key, {
          at: Date.now(),
          key: config.key,
          symbol: round.symbol,
          tf: round.tf,
          horizon,
          guess,
          outcome: s.outcome,
          change: rv.change_pct,
          points,
          when: rv.decision_time,
        })
        setPhase("result")
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e))
        setPhase("guess")
      }
    },
    [phase, round, readout, step, stake, config, streak, onRecord, horizon]
  )

  const proceed = useCallback(() => {
    if (!result) return
    if (result.reveal.has_more && result.reveal.next_readout) {
      setReadout(result.reveal.next_readout)
      setStep((s) => s + 1)
      setResult(null)
      setTimeLeft(config.timer)
      setPhase("guess")
    } else {
      newChart()
    }
  }, [result, config.timer, newChart])

  // countdown
  useEffect(() => {
    if (!config.timer || phase !== "guess") return
    if (timeLeft <= 0) {
      submit("skip", true)
      return
    }
    const id = setTimeout(() => setTimeLeft((x) => x - 1), 1000)
    return () => clearTimeout(id)
  }, [config.timer, phase, timeLeft, submit])

  // keyboard: arrows guess, S skip, 1-3 stake, Enter continue, N new chart
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.metaKey || e.ctrlKey) return
      if (phase === "guess") {
        if (e.key === "ArrowUp") submit("up")
        else if (e.key === "ArrowDown") submit("down")
        else if (e.key.toLowerCase() === "s") submit("skip")
        else if (["1", "2", "3"].includes(e.key)) setStake(Number(e.key))
        else return
        e.preventDefault()
      } else if (phase === "result") {
        if (e.key === "Enter" || e.key === " ") proceed()
        else if (e.key.toLowerCase() === "n") newChart()
        else return
        e.preventDefault()
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [phase, submit, proceed, newChart])

  const futureTimes = useMemo(() => {
    if (!round || !candles.length || phase === "result") return []
    const last = candles[candles.length - 1].time
    return Array.from({ length: config.bars }, (_, i) => last + (i + 1) * round.step_seconds)
  }, [round, candles, phase, config.bars])

  const revealed = result ? { times: result.reveal.candles.map((c) => c.time), outcome: result.outcome } : null
  const entry = result ? result.reveal.entry : (readout?.price ?? null)
  const base = Math.round(10 * stake * config.mult)
  const lesson = config.lesson ? LESSONS.find((l) => l.id === config.lesson) : undefined

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="ghost" size="sm" onClick={onExit}>
          <ArrowLeft /> Practice hub
        </Button>
        <h3 className="mr-1 text-lg font-semibold">{config.title}</h3>
        {round && (
          <Badge variant="outline" className="gap-1.5">
            <span className="size-2 rounded-full" style={{ background: COIN_COLOR[round.symbol] }} />
            {round.symbol}
          </Badge>
        )}
        <Badge variant="neutral" className="font-mono">{config.tf}</Badge>
        <Badge variant="neutral">{PATTERN_LABEL[config.pattern]}</Badge>
        {round?.source === "synthetic" && <Badge variant="warn">Offline demo data</Badge>}
        <div className="ml-auto flex items-center gap-3 text-sm">
          <span className="text-muted-foreground">
            Session <span className="num text-foreground font-medium">{tally.correct}/{tally.rounds}</span>
          </span>
          <span className={cn("num font-semibold", tally.points > 0 ? "text-bull" : tally.points < 0 ? "text-bear" : "")}>
            {tally.points > 0 ? "+" : ""}
            {tally.points} pts
          </span>
          {streak >= 2 && (
            <Badge variant="warn">
              <Flame /> {streak}
            </Badge>
          )}
        </div>
      </div>

      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
        <Card className="gap-2 py-3">
          <CardContent className="flex flex-col gap-2 px-3">
            <div className="flex flex-wrap items-center gap-2 px-1">
              <span className="text-sm font-medium">
                Where will price be in <span className="text-primary">{horizon} min</span>?
              </span>
              <span className="text-muted-foreground text-xs">
                ({config.bars} × {config.tf} candle{config.bars > 1 ? "s" : ""}, shaded zone)
              </span>
              <div className="ml-auto flex gap-1">
                {(["ema", "rsi", "macd"] as const).map((k) => (
                  <Button key={k} size="sm" variant={show[k] ? "secondary" : "ghost"} className="h-7 px-2 text-xs uppercase" onClick={() => setShow((s) => ({ ...s, [k]: !s[k] }))}>
                    {k === "ema" ? "EMA 9/21/50" : k}
                  </Button>
                ))}
              </div>
            </div>
            <div className="relative">
              {series && candles.length > 0 && (
                <PracticeChart
                  candles={candles}
                  series={series}
                  futureTimes={futureTimes}
                  revealed={revealed}
                  entry={entry}
                  markers={markers}
                  showEma={show.ema}
                  showRsi={show.rsi}
                  showMacd={show.macd}
                  resetKey={round?.id ?? ""}
                />
              )}
              {(phase === "loading" || error) && (
                <div className="bg-background/70 absolute inset-0 flex min-h-[560px] flex-col items-center justify-center gap-3 text-sm">
                  {error ? (
                    <>
                      <span className="text-bear max-w-md text-center">{error}</span>
                      <Button size="sm" onClick={() => newChart()}>
                        <RefreshCw /> Try another chart
                      </Button>
                    </>
                  ) : (
                    <span className="text-muted-foreground flex items-center gap-2">
                      <LoaderCircle className="size-4 animate-spin" /> Loading a random moment from history…
                    </span>
                  )}
                </div>
              )}
            </div>
            <div className="text-muted-foreground flex flex-wrap gap-x-4 gap-y-1 px-1 text-[11px]">
              <Legend color="#38bdf8" label="EMA 9" />
              <Legend color="#f59e0b" label="EMA 21" />
              <Legend color="#e879f9" label="EMA 50" />
              <span className="ml-auto hidden sm:inline">↑ / ↓ guess · S skip · 1-3 confidence · Enter continue · N new chart</span>
            </div>
          </CardContent>
        </Card>

        <div className="flex flex-col gap-4">
          {phase === "result" && result ? (
            <ResultCard result={result} config={config} symbol={round!.symbol} onNext={proceed} onNew={() => newChart()} />
          ) : (
            <Card className="gap-4">
              <CardHeader>
                <CardTitle className="flex items-center justify-between">
                  Your call
                  {config.timer > 0 && (
                    <Badge variant={timeLeft <= 5 ? "bear" : "warn"} className="num">
                      <Timer /> {timeLeft}s
                    </Badge>
                  )}
                </CardTitle>
                <CardDescription>
                  Higher or lower than <span className="num text-foreground">{fmtPrice(readout?.price)}</span> after {horizon} min?
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-3">
                <div className="flex flex-col gap-1.5">
                  <Label className="text-muted-foreground text-xs">Confidence (stake)</Label>
                  <div className="bg-muted flex rounded-lg p-[3px]">
                    {[1, 2, 3].map((s) => (
                      <button
                        key={s}
                        onClick={() => setStake(s)}
                        className={cn(
                          "num flex-1 cursor-pointer rounded-md px-2 py-1 text-sm font-medium transition-colors",
                          stake === s ? "bg-background dark:bg-input/40 shadow-sm" : "text-muted-foreground hover:text-foreground"
                        )}
                      >
                        {s}×
                      </button>
                    ))}
                  </div>
                  <span className="text-muted-foreground num text-[11px]">
                    Win +{base}
                    {streak + 1 >= 3 && " (+5 streak)"} · Lose −{base}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <Button size="lg" disabled={phase !== "guess"} className="bg-bull hover:bg-bull/90 h-14 text-base text-white" onClick={() => submit("up")}>
                    <ArrowUp className="size-5" /> Up
                  </Button>
                  <Button size="lg" disabled={phase !== "guess"} className="bg-bear hover:bg-bear/90 h-14 text-base text-white" onClick={() => submit("down")}>
                    <ArrowDown className="size-5" /> Down
                  </Button>
                </div>
                <Button variant="outline" disabled={phase !== "guess"} onClick={() => submit("skip")}>
                  {phase === "revealing" ? <LoaderCircle className="animate-spin" /> : <SkipForward />} Skip, no clear setup
                </Button>
              </CardContent>
            </Card>
          )}
          {readout && <ReadoutCard readout={phase === "result" && result ? result.readout : readout} hints={config.hints} />}
          {lesson && (
            <Button variant="ghost" size="sm" className="self-start" onClick={() => navigate("learning", { lesson: lesson.id })}>
              <BookOpen /> Review lesson: {lesson.title}
            </Button>
          )}
        </div>
      </div>
    </div>
  )
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <span className="flex items-center gap-1.5">
      <span className="h-0.5 w-3 rounded" style={{ background: color }} /> {label}
    </span>
  )
}

const STATE_TONE = (s: string) => (s.startsWith("bull") || s === "oversold" ? "bull" : s.startsWith("bear") || s === "overbought" ? "bear" : "neutral")

function ReadoutCard({ readout: r, hints }: { readout: PracticeReadout; hints: boolean }) {
  const rows = [
    { name: "EMA 9 / 21 / 50", value: `${fmtPrice(r.ema9)} / ${fmtPrice(r.ema21)} / ${fmtPrice(r.ema50)}`, state: r.ema_state },
    { name: "RSI 14", value: r.rsi?.toFixed(1) ?? "–", state: r.rsi_state },
    { name: "MACD histogram", value: fmtPrice(r.macd_hist, r.price / 1000), state: r.macd_state },
  ]
  return (
    <Card className="gap-3">
      <CardHeader>
        <CardTitle className="flex items-center justify-between text-sm">
          Indicators at the decision candle
          {hints && (
            <Badge variant={r.lean_label === "up" ? "bull" : r.lean_label === "down" ? "bear" : "neutral"}>
              lean {r.lean_label}
            </Badge>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <div className="flex flex-col divide-y">
          {rows.map((row) => (
            <div key={row.name} className="flex items-center justify-between gap-2 py-1.5 text-sm">
              <div>
                <div className="text-muted-foreground text-xs">{row.name}</div>
                <div className="num text-[13px]">{row.value}</div>
              </div>
              <Badge variant={STATE_TONE(row.state)}>{row.state}</Badge>
            </div>
          ))}
        </div>
        {hints ? (
          <ul className="flex flex-col gap-1.5 text-[13px] leading-relaxed">
            {r.hints.map((h) => (
              <li key={h} className="text-foreground/85 flex gap-2">
                <span className="bg-primary mt-2 size-1.5 shrink-0 rounded-full" />
                {h}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-muted-foreground text-xs">Hints are off at this level. Read the chart yourself.</p>
        )}
      </CardContent>
    </Card>
  )
}

function coach(r: RoundResult): string {
  const { reveal: rv, guess, readout } = r
  const move = Math.abs(rv.change_pct)
  if (r.timedOut) return "Time ran out. In fast markets hesitation costs too. Have your plan ready before the candle closes."
  if (rv.direction === "flat") return "Price closed exactly where it started. No points either way."
  if (guess === "skip")
    return move < readout.atr_pct
      ? "Good patience. The move was smaller than one average candle, which is mostly noise."
      : `You sat this one out and price moved ${fmtPct(rv.change_pct)}. Skipping is fine when there's no clear setup.`
  if (move < readout.atr_pct * 0.5)
    return "The move was smaller than half an average candle. That's noise, and in real trading fees would decide the result."
  const against = (readout.ema_state === "bullish" && guess === "down") || (readout.ema_state === "bearish" && guess === "up")
  if (against && r.outcome === "loss") return "You traded against the EMA trend. Counter-trend calls need extra evidence such as a divergence or a key level."
  if (against && r.outcome === "win") return "A counter-trend call that worked. These are rarer, so check you had a reason beyond a hunch."
  if (r.outcome === "win" && readout.lean_label === guess) return "Your call agreed with the indicator confluence. Over many rounds, that's the edge you're testing."
  if (r.outcome === "loss" && readout.lean_label === guess) return "You followed the indicators and they were wrong. That happens often on short horizons. Judge it over 50+ rounds."
  if (r.outcome === "loss" && readout.lean_label !== "mixed") return `The indicators leaned ${readout.lean_label} and price went ${rv.direction}. Ask what made you go against them.`
  return r.outcome === "win" ? "Nice read." : "Mixed signals make short-term calls close to a coin flip. Consider skipping these."
}

function ResultCard({ result: r, config, symbol, onNext, onNew }: { result: RoundResult; config: SessionConfig; symbol: Symbol; onNext: () => void; onNew: () => void }) {
  const rv = r.reveal
  const title =
    r.timedOut ? "Too slow" : r.guess === "skip" ? "Skipped" : r.outcome === "push" ? "Flat, no points" : r.outcome === "win" ? "Correct!" : "Wrong call"
  return (
    <Card className={cn("gap-4 border-2", r.outcome === "win" ? "border-bull/50" : r.outcome === "loss" ? "border-bear/50" : "")}>
      <CardHeader>
        <CardTitle className="flex items-center justify-between">
          <span className={cn(r.outcome === "win" && "text-bull", r.outcome === "loss" && "text-bear")}>{title}</span>
          <span className={cn("num text-2xl", r.points > 0 ? "text-bull" : r.points < 0 ? "text-bear" : "text-muted-foreground")}>
            {r.points > 0 ? "+" : ""}
            {r.points}
          </span>
        </CardTitle>
        <CardDescription className="flex flex-wrap items-center gap-1.5">
          You said <GuessBadge guess={r.guess} />
          {r.guess !== "skip" && <span className="num">at {r.stake}×</span>}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <div className="bg-muted/50 rounded-lg p-3">
          <div className="text-muted-foreground text-xs">Price after {horizonMin(config)} min</div>
          <div className={cn("num flex items-center gap-1.5 text-xl font-semibold", rv.direction === "up" ? "text-bull" : rv.direction === "down" ? "text-bear" : "")}>
            {rv.direction === "up" ? <ArrowUp className="size-5" /> : rv.direction === "down" ? <ArrowDown className="size-5" /> : null}
            {fmtPct(rv.change_pct, 3)}
          </div>
          <div className="text-muted-foreground num mt-1 text-xs">
            {fmtPrice(rv.entry)} → {fmtPrice(rv.exit)} · best {fmtPct(rv.max_up_pct)} · worst {fmtPct(rv.max_down_pct)}
          </div>
        </div>
        {config.hints && rv.indicators_right != null && (
          <div className="text-sm">
            Indicators leaned <b>{rv.indicators_lean}</b>:{" "}
            <span className={rv.indicators_right ? "text-bull" : "text-bear"}>{rv.indicators_right ? "they were right" : "they were wrong"}</span>.
          </div>
        )}
        <p className="text-foreground/85 text-[13px] leading-relaxed">{coach(r)}</p>
        <div className="text-muted-foreground border-t pt-3 text-xs">
          Real data: <b className="text-foreground">{symbol}/USDT</b> on {rv.source}, {fmtDate(rv.decision_time)}
        </div>
        <div className="flex gap-2">
          <Button className="flex-1" onClick={onNext}>
            {rv.has_more ? (
              <>
                Continue this chart <ArrowRight />
              </>
            ) : (
              <>
                Next chart <ArrowRight />
              </>
            )}
          </Button>
          {rv.has_more && (
            <Button variant="outline" onClick={onNew}>
              <RefreshCw /> New
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  )
}
