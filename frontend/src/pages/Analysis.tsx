import { useMemo, useState } from "react"
import { BookOpen, Flame, Gauge as GaugeIcon, Search, TrendingDown, TrendingUp, Waves } from "lucide-react"

import type { Market, Page } from "@/App"
import { Gauge, ScoreBar, SignalBadge } from "@/components/charts"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { fmtNum, fmtPct, fmtPrice, tone, toneText } from "@/lib/format"
import type { AnalysisResponse, IndicatorReading } from "@/lib/types"
import { cn } from "@/lib/utils"

/** Which Learning lesson explains each indicator. */
const LESSON_FOR: Record<string, string> = {
  ema_cross: "ema-ribbon-scalp",
  ema50: "trend-following",
  ema200: "trend-following",
  sma20: "market-structure",
  sma50: "market-structure",
  vwap: "vwap-trading",
  vwma20: "vwap-trading",
  macd: "momentum-oscillators",
  ppo: "momentum-oscillators",
  rsi: "momentum-oscillators",
  stoch: "momentum-oscillators",
  stochrsi: "momentum-oscillators",
  cci: "momentum-oscillators",
  willr: "momentum-oscillators",
  adx: "trend-following",
  supertrend: "trend-following",
  psar: "trend-following",
  ichimoku: "trend-following",
  bb_pctb: "mean-reversion",
  bb_width: "breakout-trading",
  zscore: "mean-reversion",
  donchian: "breakout-trading",
  keltner: "breakout-trading",
  atr: "risk-management",
  obv: "candles-volume",
  mfi: "candles-volume",
  cmf: "candles-volume",
  vol_spike: "candles-volume",
}

interface Props {
  market: Market
  state: { data: AnalysisResponse | null; error: string | null }
  navigate: (p: Page, params?: Record<string, string>) => void
}

export function AnalysisPage({ market, state, navigate }: Props) {
  const [cat, setCat] = useState("all")
  const [sig, setSig] = useState("all")
  const [q, setQ] = useState("")
  const data = state.data && state.data.symbol === market.symbol && state.data.tf === market.tf ? state.data : null

  const rows = useMemo(() => {
    if (!data) return []
    return data.analysis.indicators.filter(
      (i) =>
        (cat === "all" || i.category === cat) &&
        (sig === "all" || i.signal === sig) &&
        (!q || i.name.toLowerCase().includes(q.toLowerCase()))
    )
  }, [data, cat, sig, q])

  if (!data) {
    return state.error ? <p className="text-bear">Failed to load: {state.error}</p> : <Skeleton className="h-[600px] w-full rounded-xl" />
  }
  const a = data.analysis
  const sorted = [...a.indicators].sort((x, y) => y.score - x.score)
  const topBull = sorted.filter((i) => i.score > 0.15).slice(0, 5)
  const topBear = sorted.filter((i) => i.score < -0.15).reverse().slice(0, 5)
  const price = data.forecast.last_price

  return (
    <div className="flex flex-col gap-5">
      <div className="grid gap-5 lg:grid-cols-[320px_1fr]">
        <Card>
          <CardHeader>
            <CardTitle>Overall rating</CardTitle>
            <CardDescription>
              Average of trend, momentum, volatility and volume category scores
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col items-center gap-4">
            <Gauge value={a.overall * 2} label={a.rating} size={220} />
            <div className="grid w-full grid-cols-2 gap-2">
              <Stat icon={a.regime.trending ? TrendingUp : Waves} label="Regime" value={a.regime.trending ? "Trending" : "Ranging"} hint={`ADX ${fmtNum(a.regime.adx, 1)}`} />
              <Stat icon={Flame} label="Volatility" value={`${fmtNum(a.regime.atr_pct, 3)}%`} hint="ATR / price" />
              <Stat icon={GaugeIcon} label="Squeeze" value={a.regime.squeeze ? "Yes" : "No"} hint="BB width bottom 20%" />
              <Stat icon={TrendingUp} label="Bull / Bear" value={`${a.counts.bullish} / ${a.counts.bearish}`} hint={`${a.counts.neutral} neutral`} />
            </div>
          </CardContent>
        </Card>

        <div className="grid gap-5 md:grid-cols-2">
          <TopList title="Strongest bullish signals" icon={TrendingUp} items={topBull} positive />
          <TopList title="Strongest bearish signals" icon={TrendingDown} items={topBear} />
          <Card className="md:col-span-2">
            <CardHeader>
              <CardTitle>Category breakdown</CardTitle>
              <CardDescription>
                Trend tools read direction; oscillators are read for short-term reversals (overbought = bearish).
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {Object.entries(a.categories).map(([k, v]) => {
                const items = a.indicators.filter((i) => i.category === k)
                return (
                  <button
                    key={k}
                    onClick={() => setCat(k)}
                    className={cn("bg-muted/40 hover:bg-muted cursor-pointer rounded-lg border p-3 text-left transition-colors", cat === k && "ring-primary ring-1")}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium capitalize">{k}</span>
                      <span className={cn("num text-sm font-semibold", toneText[tone(v, 0.05)])}>{v.toFixed(2)}</span>
                    </div>
                    <ScoreBar value={v * 2} className="my-2" />
                    <div className="text-muted-foreground text-xs">
                      {items.filter((i) => i.signal === "bullish").length} bull · {items.filter((i) => i.signal === "bearish").length} bear ·{" "}
                      {items.length} total
                    </div>
                  </button>
                )
              })}
            </CardContent>
          </Card>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>All indicators ({a.indicators.length})</CardTitle>
          <CardDescription>
            {market.symbol} · {market.tf} · last close ${fmtPrice(price)}
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <Tabs value={cat} onValueChange={setCat}>
              <TabsList>
                {["all", "trend", "momentum", "volatility", "volume"].map((c) => (
                  <TabsTrigger key={c} value={c} className="capitalize">
                    {c}
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>
            <Tabs value={sig} onValueChange={setSig}>
              <TabsList>
                {["all", "bullish", "neutral", "bearish"].map((c) => (
                  <TabsTrigger key={c} value={c} className="capitalize">
                    {c}
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>
            <div className="relative ml-auto w-full sm:w-60">
              <Search className="text-muted-foreground absolute top-2.5 left-2.5 size-4" />
              <Input placeholder="Search indicator…" value={q} onChange={(e) => setQ(e.target.value)} className="pl-8" />
            </div>
          </div>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Indicator</TableHead>
                <TableHead>Category</TableHead>
                <TableHead className="text-right">Value</TableHead>
                <TableHead>Signal</TableHead>
                <TableHead className="w-[140px]">Strength</TableHead>
                <TableHead>Interpretation</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((i) => (
                <TableRow key={i.key}>
                  <TableCell className="font-medium">{i.name}</TableCell>
                  <TableCell>
                    <Badge variant="outline" className="capitalize">
                      {i.category}
                    </Badge>
                  </TableCell>
                  <TableCell className="num text-right">{fmtValue(i, price)}</TableCell>
                  <TableCell>
                    <SignalBadge signal={i.signal} />
                  </TableCell>
                  <TableCell>
                    <ScoreBar value={i.score} />
                  </TableCell>
                  <TableCell className="text-muted-foreground max-w-[420px] text-xs whitespace-normal">{i.text}</TableCell>
                  <TableCell>
                    {LESSON_FOR[i.key] && (
                      <Button size="sm" variant="ghost" onClick={() => navigate("learning", { lesson: LESSON_FOR[i.key] })}>
                        <BookOpen /> Learn
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              ))}
              {rows.length === 0 && (
                <TableRow>
                  <TableCell colSpan={7} className="text-muted-foreground py-8 text-center">
                    No indicators match the filter.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  )
}

function fmtValue(i: IndicatorReading, price: number) {
  if (i.format === "price") return fmtPrice(i.value, price)
  if (i.format === "percent") return fmtPct(i.value, 3, false)
  return fmtNum(i.value)
}

function Stat({ icon: Icon, label, value, hint }: { icon: typeof TrendingUp; label: string; value: string; hint: string }) {
  return (
    <div className="bg-muted/40 rounded-lg border p-2.5">
      <div className="text-muted-foreground flex items-center gap-1.5 text-[11px]">
        <Icon className="size-3.5" /> {label}
      </div>
      <div className="num mt-0.5 font-semibold">{value}</div>
      <div className="text-muted-foreground text-[10px]">{hint}</div>
    </div>
  )
}

function TopList({ title, icon: Icon, items, positive }: { title: string; icon: typeof TrendingUp; items: IndicatorReading[]; positive?: boolean }) {
  return (
    <Card className="gap-3">
      <CardHeader>
        <CardTitle className={cn("flex items-center gap-2 text-sm", positive ? "text-bull" : "text-bear")}>
          <Icon className="size-4" /> {title}
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-2.5">
        {items.length === 0 && <p className="text-muted-foreground text-sm">None right now.</p>}
        {items.map((i) => (
          <div key={i.key} className="flex flex-col gap-1">
            <div className="flex items-center justify-between text-sm">
              <span className="font-medium">{i.name}</span>
              <span className={cn("num text-xs", positive ? "text-bull" : "text-bear")}>{i.score.toFixed(2)}</span>
            </div>
            <p className="text-muted-foreground text-xs">{i.text}</p>
          </div>
        ))}
      </CardContent>
    </Card>
  )
}
