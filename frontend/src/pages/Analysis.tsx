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
import { defineStrings, useCommon, useT } from "@/lib/i18n"

const S = defineStrings({
  en: {
    overall: "Overall rating",
    overallDesc: "Average of trend, momentum, volatility and volume category scores",
    regime: "Regime",
    trending: "Trending",
    ranging: "Ranging",
    atrHint: "ATR / price",
    squeeze: "Squeeze",
    yes: "Yes",
    no: "No",
    squeezeHint: "BB width bottom 20%",
    bullBear: "Bull / Bear",
    neutralN: "{n} neutral",
    topBull: "Strongest bullish signals",
    topBear: "Strongest bearish signals",
    breakdown: "Category breakdown",
    breakdownDesc: "Trend tools read direction; oscillators are read for short-term reversals (overbought = bearish).",
    catCounts: "{bull} bull · {bear} bear · {total} total",
    allInd: "All indicators ({n})",
    lastClose: "{coin} · {tf} · last close ${price}",
    search: "Search indicator…",
    indicator: "Indicator",
    category: "Category",
    value: "Value",
    signal: "Signal",
    strength: "Strength",
    interpretation: "Interpretation",
    learn: "Learn",
    noMatch: "No indicators match the filter.",
    none: "None right now.",
  },
  cs: {
    overall: "Celkové hodnocení",
    overallDesc: "Průměr skóre kategorií trend, momentum, volatilita a objem",
    regime: "Režim",
    trending: "Trend",
    ranging: "Do strany",
    atrHint: "ATR / cena",
    squeeze: "Squeeze",
    yes: "Ano",
    no: "Ne",
    squeezeHint: "Šířka BB ve spodních 20 %",
    bullBear: "Býci / Medvědi",
    neutralN: "{n} neutrálních",
    topBull: "Nejsilnější býčí signály",
    topBear: "Nejsilnější medvědí signály",
    breakdown: "Rozpad podle kategorií",
    breakdownDesc: "Trendové nástroje čtou směr; oscilátory se čtou pro krátkodobé obraty (překoupeno = medvědí).",
    catCounts: "{bull} býčích · {bear} medvědích · {total} celkem",
    allInd: "Všechny indikátory ({n})",
    lastClose: "{coin} · {tf} · poslední cena ${price}",
    search: "Hledat indikátor…",
    indicator: "Indikátor",
    category: "Kategorie",
    value: "Hodnota",
    signal: "Signál",
    strength: "Síla",
    interpretation: "Výklad",
    learn: "Lekce",
    noMatch: "Filtru neodpovídá žádný indikátor.",
    none: "Momentálně žádné.",
  },
})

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
  const t = useT(S)
  const tc = useCommon()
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
    return state.error ? <p className="text-bear">{tc("failed").replace("{error}", state.error)}</p> : <Skeleton className="h-[600px] w-full rounded-xl" />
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
            <CardTitle>{t("overall")}</CardTitle>
            <CardDescription>{t("overallDesc")}</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col items-center gap-4">
            <Gauge value={a.overall * 2} label={tc(a.rating)} size={220} />
            <div className="grid w-full grid-cols-2 gap-2">
              <Stat icon={a.regime.trending ? TrendingUp : Waves} label={t("regime")} value={a.regime.trending ? t("trending") : t("ranging")} hint={`ADX ${fmtNum(a.regime.adx, 1)}`} />
              <Stat icon={Flame} label={tc("volatility")} value={`${fmtNum(a.regime.atr_pct, 3)}%`} hint={t("atrHint")} />
              <Stat icon={GaugeIcon} label={t("squeeze")} value={a.regime.squeeze ? t("yes") : t("no")} hint={t("squeezeHint")} />
              <Stat icon={TrendingUp} label={t("bullBear")} value={`${a.counts.bullish} / ${a.counts.bearish}`} hint={t("neutralN", { n: a.counts.neutral })} />
            </div>
          </CardContent>
        </Card>

        <div className="grid gap-5 md:grid-cols-2">
          <TopList title={t("topBull")} icon={TrendingUp} items={topBull} positive />
          <TopList title={t("topBear")} icon={TrendingDown} items={topBear} />
          <Card className="md:col-span-2">
            <CardHeader>
              <CardTitle>{t("breakdown")}</CardTitle>
              <CardDescription>{t("breakdownDesc")}</CardDescription>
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
                      <span className="text-sm font-medium capitalize">{tc(k)}</span>
                      <span className={cn("num text-sm font-semibold", toneText[tone(v, 0.05)])}>{v.toFixed(2)}</span>
                    </div>
                    <ScoreBar value={v * 2} className="my-2" />
                    <div className="text-muted-foreground text-xs">
                      {t("catCounts", { bull: items.filter((i) => i.signal === "bullish").length, bear: items.filter((i) => i.signal === "bearish").length, total: items.length })}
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
          <CardTitle>{t("allInd", { n: a.indicators.length })}</CardTitle>
          <CardDescription>{t("lastClose", { coin: market.symbol, tf: market.tf, price: fmtPrice(price) })}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <Tabs value={cat} onValueChange={setCat}>
              <TabsList>
                {["all", "trend", "momentum", "volatility", "volume"].map((c) => (
                  <TabsTrigger key={c} value={c} className="capitalize">
                    {tc(c)}
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>
            <Tabs value={sig} onValueChange={setSig}>
              <TabsList>
                {["all", "bullish", "neutral", "bearish"].map((c) => (
                  <TabsTrigger key={c} value={c} className="capitalize">
                    {tc(c)}
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>
            <div className="relative ml-auto w-full sm:w-60">
              <Search className="text-muted-foreground absolute top-2.5 left-2.5 size-4" />
              <Input placeholder={t("search")} value={q} onChange={(e) => setQ(e.target.value)} className="pl-8" />
            </div>
          </div>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("indicator")}</TableHead>
                <TableHead>{t("category")}</TableHead>
                <TableHead className="text-right">{t("value")}</TableHead>
                <TableHead>{t("signal")}</TableHead>
                <TableHead className="w-[140px]">{t("strength")}</TableHead>
                <TableHead>{t("interpretation")}</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((i) => (
                <TableRow key={i.key}>
                  <TableCell className="font-medium">{i.name}</TableCell>
                  <TableCell>
                    <Badge variant="outline" className="capitalize">
                      {tc(i.category)}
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
                        <BookOpen /> {t("learn")}
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              ))}
              {rows.length === 0 && (
                <TableRow>
                  <TableCell colSpan={7} className="text-muted-foreground py-8 text-center">
                    {t("noMatch")}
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
  const t = useT(S)
  return (
    <Card className="gap-3">
      <CardHeader>
        <CardTitle className={cn("flex items-center gap-2 text-sm", positive ? "text-bull" : "text-bear")}>
          <Icon className="size-4" /> {title}
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-2.5">
        {items.length === 0 && <p className="text-muted-foreground text-sm">{t("none")}</p>}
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
