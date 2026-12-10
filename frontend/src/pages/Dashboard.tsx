import { useMemo, useState } from "react"
import { ArrowDownRight, ArrowUpRight, Brain, Calculator, Minus, ShieldAlert, Sparkles, Target } from "lucide-react"

import type { Market, Page } from "@/App"
import { COIN_COLOR } from "@/App"
import { Gauge, ScoreBar, Sparkline } from "@/components/charts"
import { PriceChart, type Oscillator, type Overlay, CHART_COLORS } from "@/components/PriceChart"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Progress } from "@/components/ui/progress"
import { Separator } from "@/components/ui/separator"
import { Skeleton } from "@/components/ui/skeleton"
import { Switch } from "@/components/ui/switch"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { usePoll } from "@/lib/api"
import { fmtPct, fmtPrice, horizonLabel, ratingTone, tfLabel, tone, toneText } from "@/lib/format"
import { TIMEFRAMES, type AnalysisResponse, type OverviewResponse } from "@/lib/types"
import { cn } from "@/lib/utils"
import { defineStrings, useCommon, useT } from "@/lib/i18n"

const S = defineStrings({
  en: {
    perp: "/ USD perp",
    last5h: "5m · last 5h",
    chartDesc: "Candles with ensemble forecast for the next {h} bars{span} and 68% / 95% confidence bands",
    forecast: "Forecast",
    off: "off",
    mtf: "Multi-timeframe predictions",
    mtfDesc: "Fast ensemble forecast for the next 5 bars on every timeframe. Click a cell to open that chart.",
    coin: "Coin",
    cellTip: "{coin} {tf}: indicators say {rating} ({score}); recent directional hit-rate {hit}.",
    consensus: "Indicator consensus",
    consensusDesc: "{n} indicators on {coin} {tf}",
    details: "Details",
    signal: "Algo trade signal",
    signalDesc: "Forecast + indicator blend, ATR-based risk",
    confidence: "Confidence",
    model: "Model",
    indicators: "Indicators",
    entry: "Entry",
    stopLoss: "Stop loss",
    takeProfit: "Take profit",
    positionSize: "Position size",
    account: "Account $",
    risk: "Risk %",
    size: "Size",
    notional: "Notional",
    leverage: "Leverage",
    highLev: "High leverage - consider lower risk % or wider timeframe.",
    ensemble: "Ensemble forecast",
    ensembleDesc: "{n} models · +{h} ahead",
    how: "How?",
    target: "Target price",
    pDown: "P(down)",
    pUp: "P(up)",
    range68: "68% range",
    hitRate: "Hit rate",
    footnote: "Hit rate / MAE measured out-of-sample on the last {n} overlapping forecast origins - a rough guide, not a guarantee.",
    models: "Prediction models",
    modelsDesc: "Each model is evaluated walk-forward on recent data; ensemble weight ∝ 1 / error. Skill > 0 means it beat the 'no change' forecast.",
    family: "Family",
    skill: "Skill",
    weight: "Ensemble weight",
  },
  cs: {
    perp: "/ USD perp",
    last5h: "5m · posledních 5 h",
    chartDesc: "Svíčky s ensemble předpovědí na dalších {h} svíček{span} a pásmy spolehlivosti 68 % / 95 %",
    forecast: "Předpověď",
    off: "vyp",
    mtf: "Předpovědi napříč timeframy",
    mtfDesc: "Rychlá ensemble předpověď na dalších 5 svíček na každém timeframu. Kliknutím na buňku otevřeš graf.",
    coin: "Mince",
    cellTip: "{coin} {tf}: indikátory říkají {rating} ({score}); nedávná úspěšnost směru {hit}.",
    consensus: "Shoda indikátorů",
    consensusDesc: "{n} indikátorů na {coin} {tf}",
    details: "Detail",
    signal: "Algo obchodní signál",
    signalDesc: "Kombinace předpovědi a indikátorů, riziko podle ATR",
    confidence: "Jistota",
    model: "Model",
    indicators: "Indikátory",
    entry: "Vstup",
    stopLoss: "Stop loss",
    takeProfit: "Take profit",
    positionSize: "Velikost pozice",
    account: "Účet $",
    risk: "Riziko %",
    size: "Velikost",
    notional: "Hodnota",
    leverage: "Páka",
    highLev: "Vysoká páka - zvaž nižší riziko % nebo vyšší timeframe.",
    ensemble: "Ensemble předpověď",
    ensembleDesc: "{n} modelů · +{h} dopředu",
    how: "Jak?",
    target: "Cílová cena",
    pDown: "P(pokles)",
    pUp: "P(růst)",
    range68: "Rozpětí 68 %",
    hitRate: "Úspěšnost",
    footnote: "Úspěšnost / MAE měřené mimo vzorek na posledních {n} překrývajících se předpovědích - orientační, ne záruka.",
    models: "Predikční modely",
    modelsDesc: "Každý model se hodnotí walk-forward na nedávných datech; váha v ensemble ∝ 1 / chyba. Skill > 0 znamená, že porazil předpověď 'beze změny'.",
    family: "Typ",
    skill: "Skill",
    weight: "Váha v ensemble",
  },
})

interface Props {
  market: Market
  setMarket: React.Dispatch<React.SetStateAction<Market>>
  state: { data: AnalysisResponse | null; error: string | null; loading: boolean }
  navigate: (p: Page, params?: Record<string, string>) => void
}

const OVERLAYS: { key: Overlay; label: string; color: string }[] = [
  { key: "ema", label: "EMA 9/21", color: CHART_COLORS.ema9 },
  { key: "sma50", label: "SMA 50", color: CHART_COLORS.sma50 },
  { key: "bb", label: "Bollinger", color: CHART_COLORS.bb },
  { key: "vwap", label: "VWAP", color: CHART_COLORS.vwap },
  { key: "supertrend", label: "Supertrend", color: CHART_COLORS.supertrend },
]

export function Dashboard({ market, setMarket, state, navigate }: Props) {
  const t = useT(S)
  const tc = useCommon()
  const overview = usePoll<OverviewResponse>("/api/overview", 30000)
  const [overlays, setOverlays] = useState<Set<Overlay>>(new Set(["ema", "vwap"]))
  const [osc, setOsc] = useState<Oscillator>("rsi")
  const [showForecast, setShowForecast] = useState(true)
  const [showLevels, setShowLevels] = useState(true)
  const data = state.data && state.data.symbol === market.symbol && state.data.tf === market.tf ? state.data : null

  const toggle = (k: Overlay) =>
    setOverlays((s) => {
      const n = new Set(s)
      if (n.has(k)) n.delete(k)
      else n.add(k)
      return n
    })

  return (
    <div className="flex flex-col gap-5">
      {/* Coin cards */}
      <div className="grid gap-4 md:grid-cols-3">
        {(overview.data?.coins ?? []).map((c) => {
          const tf5 = c.timeframes.find((t) => t.tf === "5m") ?? c.timeframes[0]
          const selected = c.symbol === market.symbol
          return (
            <button
              key={c.symbol}
              onClick={() => setMarket((m) => ({ ...m, symbol: c.symbol }))}
              className={cn(
                "bg-card cursor-pointer rounded-xl border p-4 text-left shadow-sm transition-all hover:shadow-md",
                selected && "ring-primary/60 ring-2"
              )}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="size-2.5 rounded-full" style={{ background: COIN_COLOR[c.symbol] }} />
                    <span className="font-semibold">{c.symbol}</span>
                    <span className="text-muted-foreground text-xs">{t("perp")}</span>
                  </div>
                  <div className="num mt-1.5 text-2xl font-semibold tracking-tight">${fmtPrice(c.price)}</div>
                  <div className={cn("num text-sm font-medium", toneText[tone(c.change24h)])}>{fmtPct(c.change24h)} 24h</div>
                </div>
                <Badge variant={ratingTone(tf5.rating)}>{tc(tf5.rating)}</Badge>
              </div>
              <Sparkline values={tf5.spark} className="mt-2" />
              <div className="text-muted-foreground num mt-1 flex justify-between text-[11px]">
                <span>L {fmtPrice(c.low24h)}</span>
                <span>{t("last5h")}</span>
                <span>H {fmtPrice(c.high24h)}</span>
              </div>
            </button>
          )
        })}
        {!overview.data &&
          [0, 1, 2].map((i) => <Skeleton key={i} className="h-[150px] rounded-xl" />)}
      </div>

      {/* Chart + side panels */}
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_370px]">
        <Card className="gap-3 overflow-hidden pb-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <span className="size-2.5 rounded-full" style={{ background: COIN_COLOR[market.symbol] }} />
              {market.symbol}/USD · {tfLabel(market.tf)}
              {data && <span className="num text-muted-foreground ml-1 text-sm font-normal">${fmtPrice(data.forecast.last_price)}</span>}
            </CardTitle>
            <CardDescription>
              {t("chartDesc", { h: market.horizon, span: data ? ` (${horizonLabel(data.forecast.step_seconds, market.horizon)})` : "" })}
            </CardDescription>
            <CardAction className="flex items-center gap-4">
              <Label className="text-muted-foreground text-xs">
                <Switch checked={showForecast} onCheckedChange={setShowForecast} /> {t("forecast")}
              </Label>
              <Label className="text-muted-foreground text-xs">
                <Switch checked={showLevels} onCheckedChange={setShowLevels} /> SL / TP
              </Label>
            </CardAction>
          </CardHeader>
          <CardContent className="flex flex-col gap-3 px-3 md:px-5">
            <div className="flex flex-wrap items-center gap-2">
              {OVERLAYS.map((o) => (
                <button
                  key={o.key}
                  onClick={() => toggle(o.key)}
                  className={cn(
                    "flex cursor-pointer items-center gap-1.5 rounded-md border px-2 py-1 text-xs transition-colors",
                    overlays.has(o.key) ? "bg-accent text-foreground" : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  <span className="h-0.5 w-3 rounded" style={{ background: o.color }} />
                  {o.label}
                </button>
              ))}
              <Tabs value={osc} onValueChange={(v) => setOsc(v as Oscillator)} className="ml-auto">
                <TabsList className="h-8">
                  {(["rsi", "macd", "stoch", "none"] as const).map((k) => (
                    <TabsTrigger key={k} value={k} className="px-2 text-xs uppercase">
                      {k === "none" ? t("off") : k}
                    </TabsTrigger>
                  ))}
                </TabsList>
              </Tabs>
            </div>
            {data ? (
              <PriceChart
                data={data}
                overlays={overlays}
                oscillator={osc}
                showForecast={showForecast}
                showLevels={showLevels}
                resetKey={`${market.symbol}-${market.tf}-${market.horizon}`}
              />
            ) : state.error ? (
              <div className="text-bear flex h-[600px] items-center justify-center text-sm">{tc("failed").replace("{error}", state.error)}</div>
            ) : (
              <Skeleton className="h-[600px] w-full" />
            )}
          </CardContent>
        </Card>

        <div className="flex flex-col gap-5">
          <SignalCard data={data} />
          <ForecastCard data={data} navigate={navigate} />
        </div>
      </div>

      {/* Matrix + consensus */}
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_370px]">
        <Card>
          <CardHeader>
            <CardTitle>{t("mtf")}</CardTitle>
            <CardDescription>{t("mtfDesc")}</CardDescription>
          </CardHeader>
          <CardContent>
            {overview.data ? (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("coin")}</TableHead>
                    {TIMEFRAMES.map((tf) => (
                      <TableHead key={tf} className="text-center">
                        {tf} <span className="text-muted-foreground/60 normal-case">→ +{horizonLabel(tfSeconds(tf), 5)}</span>
                      </TableHead>
                    ))}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {overview.data.coins.map((c) => (
                    <TableRow key={c.symbol}>
                      <TableCell className="font-medium">
                        <span className="mr-2 inline-block size-2 rounded-full" style={{ background: COIN_COLOR[c.symbol] }} />
                        {c.symbol}
                      </TableCell>
                      {c.timeframes.map((tfr) => {
                        const tn = tone(tfr.prob_up - 0.5, 0.02)
                        const active = c.symbol === market.symbol && tfr.tf === market.tf
                        return (
                          <TableCell key={tfr.tf} className="p-1">
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <button
                                  onClick={() => setMarket((m) => ({ ...m, symbol: c.symbol, tf: tfr.tf }))}
                                  className={cn(
                                    "flex w-full cursor-pointer flex-col items-center rounded-md px-2 py-1.5 transition-colors",
                                    tn === "bull" ? "bg-bull/10 hover:bg-bull/20" : tn === "bear" ? "bg-bear/10 hover:bg-bear/20" : "bg-muted/50 hover:bg-muted",
                                    active && "ring-primary ring-1"
                                  )}
                                >
                                  <span className={cn("num flex items-center gap-0.5 text-sm font-semibold", toneText[tn])}>
                                    {tn === "bull" ? <ArrowUpRight className="size-3.5" /> : tn === "bear" ? <ArrowDownRight className="size-3.5" /> : <Minus className="size-3.5" />}
                                    {fmtPct(tfr.change_pct, 3)}
                                  </span>
                                  <span className="text-muted-foreground num text-[10px]">P↑ {(tfr.prob_up * 100).toFixed(0)}% · {tc(tfr.rating)}</span>
                                </button>
                              </TooltipTrigger>
                              <TooltipContent>
                                {t("cellTip", { coin: c.symbol, tf: tfr.tf, rating: tc(tfr.rating), score: tfr.score.toFixed(2), hit: tfr.hit_rate != null ? `${(tfr.hit_rate * 100).toFixed(0)}%` : "n/a" })}
                              </TooltipContent>
                            </Tooltip>
                          </TableCell>
                        )
                      })}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : (
              <Skeleton className="h-40 w-full" />
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t("consensus")}</CardTitle>
            <CardDescription>{data ? t("consensusDesc", { n: data.analysis.indicators.length, coin: market.symbol, tf: market.tf }) : tc("loading")}</CardDescription>
            <CardAction>
              <Button size="sm" variant="outline" onClick={() => navigate("analysis")}>
                {t("details")}
              </Button>
            </CardAction>
          </CardHeader>
          <CardContent>
            {data ? (
              <div className="flex flex-col gap-4">
                <Gauge value={data.analysis.overall * 2} label={tc(data.analysis.rating)} />
                <div className="grid grid-cols-3 gap-2 text-center text-xs">
                  <div className="bg-bull/10 text-bull rounded-md py-1.5">
                    <div className="num text-base font-semibold">{data.analysis.counts.bullish}</div>{tc("bullish")}
                  </div>
                  <div className="bg-muted text-muted-foreground rounded-md py-1.5">
                    <div className="num text-base font-semibold">{data.analysis.counts.neutral}</div>{tc("neutral")}
                  </div>
                  <div className="bg-bear/10 text-bear rounded-md py-1.5">
                    <div className="num text-base font-semibold">{data.analysis.counts.bearish}</div>{tc("bearish")}
                  </div>
                </div>
                <div className="flex flex-col gap-2.5">
                  {Object.entries(data.analysis.categories).map(([k, v]) => (
                    <div key={k} className="grid grid-cols-[80px_1fr_44px] items-center gap-2 text-xs">
                      <span className="text-muted-foreground capitalize">{tc(k)}</span>
                      <ScoreBar value={v * 2} />
                      <span className={cn("num text-right", toneText[tone(v, 0.05)])}>{v.toFixed(2)}</span>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <Skeleton className="h-64 w-full" />
            )}
          </CardContent>
        </Card>
      </div>

      {/* Model leaderboard */}
      <ModelTable data={data} />
    </div>
  )
}

function tfSeconds(tf: string) {
  return { "1m": 60, "3m": 180, "5m": 300, "15m": 900, "30m": 1800, "1h": 3600 }[tf] ?? 60
}

function SignalCard({ data }: { data: AnalysisResponse | null }) {
  const tr = useT(S)
  const tc = useCommon()
  const [account, setAccount] = useState("1000")
  const [risk, setRisk] = useState("1")
  if (!data) return <Skeleton className="h-[330px] rounded-xl" />
  const s = data.signal
  const t = s.action === "BUY" ? "bull" : s.action === "SELL" ? "bear" : "neutral"
  const stopDist = Math.abs(s.entry - s.stop_loss)
  const riskAmt = (Number(account) || 0) * ((Number(risk) || 0) / 100)
  const qty = stopDist > 0 ? riskAmt / stopDist : 0
  const notional = qty * s.entry
  const lev = Number(account) > 0 ? notional / Number(account) : 0
  const sl = s.action === "WAIT" ? null : s.stop_loss
  const tp = s.action === "WAIT" ? null : s.take_profit

  return (
    <Card className="gap-4">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Target className="size-4" /> {tr("signal")}
        </CardTitle>
        <CardDescription>{tr("signalDesc")}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <div
            className={cn(
              "rounded-lg px-4 py-2 text-2xl font-bold tracking-wide",
              t === "bull" ? "bg-bull/15 text-bull" : t === "bear" ? "bg-bear/15 text-bear" : "bg-muted text-muted-foreground"
            )}
          >
            {tc(s.action)}
          </div>
          <div className="text-right">
            <div className="text-muted-foreground text-xs">{tr("confidence")}</div>
            <div className="num text-xl font-semibold">{(s.confidence * 100).toFixed(0)}%</div>
          </div>
        </div>
        <Progress
          value={s.confidence * 100}
          indicatorClassName={t === "bull" ? "bg-bull" : t === "bear" ? "bg-bear" : "bg-muted-foreground"}
        />
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="text-muted-foreground flex items-center justify-between rounded-md border px-2 py-1.5">
            {tr("model")} <span className={cn("num font-medium", toneText[tone(s.model_score, 0.05)])}>{s.model_score.toFixed(2)}</span>
          </div>
          <div className="text-muted-foreground flex items-center justify-between rounded-md border px-2 py-1.5">
            {tr("indicators")} <span className={cn("num font-medium", toneText[tone(s.indicator_score, 0.05)])}>{s.indicator_score.toFixed(2)}</span>
          </div>
        </div>
        <div className="grid grid-cols-3 gap-2 text-center">
          <Level label={tr("entry")} value={fmtPrice(s.entry)} />
          <Level label={tr("stopLoss")} value={sl != null ? fmtPrice(sl) : "–"} className="text-bear" />
          <Level label={tr("takeProfit")} value={tp != null ? fmtPrice(tp) : "–"} className="text-bull" />
        </div>
        <div className="text-muted-foreground flex justify-between text-xs">
          <span>R:R 1 : {s.risk_reward.toFixed(2)}</span>
          <span className="num">ATR {fmtPrice(s.atr, s.entry)}</span>
        </div>
        <ul className="text-muted-foreground flex flex-col gap-1.5 text-xs leading-relaxed">
          {s.reasons.map((r) => (
            <li key={r} className="flex gap-2">
              <span className="bg-primary/70 mt-1.5 size-1 shrink-0 rounded-full" />
              {r}
            </li>
          ))}
        </ul>
        <Separator />
        <div>
          <div className="mb-2 flex items-center gap-1.5 text-xs font-medium">
            <Calculator className="size-3.5" /> {tr("positionSize")}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="flex flex-col gap-1">
              <Label className="text-muted-foreground text-[11px]">{tr("account")}</Label>
              <Input value={account} onChange={(e) => setAccount(e.target.value)} className="num h-8" inputMode="decimal" />
            </div>
            <div className="flex flex-col gap-1">
              <Label className="text-muted-foreground text-[11px]">{tr("risk")}</Label>
              <Input value={risk} onChange={(e) => setRisk(e.target.value)} className="num h-8" inputMode="decimal" />
            </div>
          </div>
          <div className="num mt-2 grid grid-cols-3 gap-2 text-center text-xs">
            <Level label={tr("size")} value={`${qty.toFixed(qty < 1 ? 4 : 2)} ${data.symbol}`} />
            <Level label={tr("notional")} value={`$${notional.toFixed(0)}`} />
            <Level label={tr("leverage")} value={`${lev.toFixed(1)}x`} className={lev > 10 ? "text-bear" : undefined} />
          </div>
          {lev > 10 && (
            <p className="text-bear mt-2 flex items-center gap-1 text-[11px]">
              <ShieldAlert className="size-3" /> {tr("highLev")}
            </p>
          )}
        </div>
      </CardContent>
    </Card>
  )
}

function Level({ label, value, className }: { label: string; value: string; className?: string }) {
  return (
    <div className="bg-muted/50 rounded-md px-2 py-1.5">
      <div className="text-muted-foreground text-[10px] uppercase">{label}</div>
      <div className={cn("num text-sm font-medium", className)}>{value}</div>
    </div>
  )
}

function ForecastCard({ data, navigate }: { data: AnalysisResponse | null; navigate: Props["navigate"] }) {
  const t = useT(S)
  if (!data) return <Skeleton className="h-[220px] rounded-xl" />
  const f = data.forecast
  const tn = tone(f.change_pct)
  return (
    <Card className="gap-4">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Sparkles className="size-4" /> {t("ensemble")}
        </CardTitle>
        <CardDescription>
          {t("ensembleDesc", { n: f.models.length, h: horizonLabel(f.step_seconds, f.horizon) })}
        </CardDescription>
        <CardAction>
          <Button size="sm" variant="ghost" onClick={() => navigate("learning", { lesson: "algo-ml" })}>
            <Brain /> {t("how")}
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <div className="flex items-end justify-between">
          <div>
            <div className="text-muted-foreground text-xs">{t("target")}</div>
            <div className="num text-2xl font-semibold">${fmtPrice(f.target_price)}</div>
          </div>
          <div className={cn("num text-xl font-semibold", toneText[tn])}>{fmtPct(f.change_pct, 3)}</div>
        </div>
        <div>
          <div className="text-muted-foreground mb-1 flex justify-between text-xs">
            <span>{t("pDown")} {((1 - f.prob_up) * 100).toFixed(0)}%</span>
            <span>{t("pUp")} {(f.prob_up * 100).toFixed(0)}%</span>
          </div>
          <div className="bg-bear/60 flex h-2 overflow-hidden rounded-full">
            <div className="bg-bull ml-auto h-full" style={{ width: `${f.prob_up * 100}%` }} />
          </div>
        </div>
        <div className="num grid grid-cols-3 gap-2 text-center text-xs">
          <Level label={t("range68")} value={`±${(f.sigma_pct * Math.sqrt(f.horizon)).toFixed(2)}%`} />
          <Level label={t("hitRate")} value={f.ensemble.hit_rate != null ? `${(f.ensemble.hit_rate * 100).toFixed(0)}%` : "–"} />
          <Level label="MAE" value={f.ensemble.mae_pct != null ? `${f.ensemble.mae_pct.toFixed(3)}%` : "–"} />
        </div>
        <p className="text-muted-foreground text-[11px] leading-relaxed">
          {t("footnote", { n: f.ensemble.eval_points })}
        </p>
      </CardContent>
    </Card>
  )
}

function ModelTable({ data }: { data: AnalysisResponse | null }) {
  const t = useT(S)
  const models = useMemo(() => [...(data?.forecast.models ?? [])].sort((a, b) => b.weight - a.weight), [data])
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("models")}</CardTitle>
        <CardDescription>{t("modelsDesc")}</CardDescription>
      </CardHeader>
      <CardContent>
        {data ? (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("model")}</TableHead>
                <TableHead>{t("family")}</TableHead>
                <TableHead className="text-right">{t("forecast")}</TableHead>
                <TableHead className="text-right">{t("hitRate")}</TableHead>
                <TableHead className="text-right">MAE</TableHead>
                <TableHead className="text-right">{t("skill")}</TableHead>
                <TableHead className="w-[180px]">{t("weight")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {models.map((m) => (
                <TableRow key={m.key}>
                  <TableCell>
                    <Tooltip>
                      <TooltipTrigger className="cursor-help text-left font-medium">{m.name}</TooltipTrigger>
                      <TooltipContent>{m.description}</TooltipContent>
                    </Tooltip>
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline" className="capitalize">
                      {m.family}
                    </Badge>
                  </TableCell>
                  <TableCell className={cn("num text-right font-medium", toneText[tone(m.change_pct)])}>{fmtPct(m.change_pct, 3)}</TableCell>
                  <TableCell className={cn("num text-right", m.hit_rate >= 0.55 ? "text-bull" : m.hit_rate < 0.45 ? "text-bear" : "")}>
                    {(m.hit_rate * 100).toFixed(0)}%
                  </TableCell>
                  <TableCell className="num text-right">{m.mae_pct.toFixed(3)}%</TableCell>
                  <TableCell className={cn("num text-right", toneText[tone(m.skill, 0.01)])}>{m.skill.toFixed(2)}</TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <Progress value={m.weight * 100} className="h-1.5" />
                      <span className="num w-10 text-right text-xs">{(m.weight * 100).toFixed(0)}%</span>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : (
          <Skeleton className="h-48 w-full" />
        )}
      </CardContent>
    </Card>
  )
}
