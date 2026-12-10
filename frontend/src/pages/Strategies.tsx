import { useEffect, useMemo, useState } from "react"
import { ArrowDown, ArrowUp, BookOpen, Bot, TriangleAlert } from "lucide-react"

import type { Market, Page } from "@/App"
import { TimeLineChart } from "@/components/charts"
import { CHART_COLORS } from "@/components/PriceChart"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { usePoll } from "@/lib/api"
import { fmtPct, fmtPrice, fmtTime, tone, toneText } from "@/lib/format"
import type { BacktestResponse, CompareResponse, CompareRow } from "@/lib/types"
import { cn } from "@/lib/utils"
import { defineStrings, useCommon, useLang, useT } from "@/lib/i18n"

const S = defineStrings({
  en: {
    noFees: "No fees",
    maker: "Maker 0.015%",
    taker: "Taker 0.045%",
    retail: "Retail 0.1%",
    lab: "Strategy lab - {coin} {tf}",
    labDesc: "9 algorithmic strategies backtested on the last 1000 candles. Signals on bar close, position held next bar, fees on every position change. Click a row for details.",
    strategy: "Strategy",
    style: "Style",
    now: "Now",
    ret: "Return",
    vsBh: "vs B&H",
    trades: "Trades",
    winRate: "Win rate",
    pf: "Profit F.",
    maxDd: "Max DD",
    learn: "Learn this strategy",
    totalReturn: "Total return",
    buyHold: "Buy & hold",
    avgTrade: "Avg trade",
    exposure: "Time in market",
    equity: "Strategy equity",
    period: "{from} → {to} · {bars} bars · {source}",
    negAvg: "Average trade is negative after fees. On low timeframes fees and noise eat most edges - try a higher timeframe, the maker-fee setting, or a strategy with fewer, larger trades.",
    closed: "{n} closed{open} (last 50 shown)",
    plusOpen: " + 1 open",
    openAt: "open @ {price}",
    bars: "{n} bars",
    noTrades: "No closed trades in this window.",
    LONG: "LONG",
    SHORT: "SHORT",
    FLAT: "FLAT",
  },
  cs: {
    noFees: "Bez poplatků",
    maker: "Maker 0,015 %",
    taker: "Taker 0,045 %",
    retail: "Retail 0,1 %",
    lab: "Laboratoř strategií - {coin} {tf}",
    labDesc: "9 algoritmických strategií otestovaných na posledních 1000 svíčkách. Signály při zavření svíčky, pozice držená další svíčku, poplatky při každé změně pozice. Kliknutím na řádek zobrazíš detail.",
    strategy: "Strategie",
    style: "Styl",
    now: "Teď",
    ret: "Výnos",
    vsBh: "vs B&H",
    trades: "Obchody",
    winRate: "Úspěšnost",
    pf: "Profit F.",
    maxDd: "Max DD",
    learn: "Lekce k této strategii",
    totalReturn: "Celkový výnos",
    buyHold: "Buy & hold",
    avgTrade: "Průměrný obchod",
    exposure: "Čas v trhu",
    equity: "Kapitál strategie",
    period: "{from} → {to} · {bars} svíček · {source}",
    negAvg: "Průměrný obchod je po poplatcích záporný. Na nízkých timeframech sežerou poplatky a šum většinu výhody - zkus vyšší timeframe, maker poplatky nebo strategii s menším počtem větších obchodů.",
    closed: "{n} uzavřených{open} (zobrazeno posledních 50)",
    plusOpen: " + 1 otevřený",
    openAt: "otevřeno @ {price}",
    bars: "{n} svíček",
    noTrades: "V tomto okně nejsou žádné uzavřené obchody.",
    LONG: "LONG",
    SHORT: "SHORT",
    FLAT: "BEZ POZICE",
  },
})

interface Props {
  market: Market
  initial: string | null
  navigate: (p: Page, params?: Record<string, string>) => void
}

type SortKey = "total_return_pct" | "win_rate" | "sharpe" | "max_drawdown_pct" | "trades" | "profit_factor"

const FEES = [
  { v: "0", label: "noFees" },
  { v: "0.015", label: "maker" },
  { v: "0.045", label: "taker" },
  { v: "0.1", label: "retail" },
] as const

export function StrategiesPage({ market, initial, navigate }: Props) {
  const t = useT(S)
  const tc = useCommon()
  const { lang } = useLang()
  const [fee, setFee] = useState("0.045")
  const [selected, setSelected] = useState<string>(initial ?? "ema_cross")
  const [sort, setSort] = useState<{ key: SortKey; desc: boolean }>({ key: "total_return_pct", desc: true })
  useEffect(() => {
    if (initial) setSelected(initial)
  }, [initial])

  const q = `symbol=${market.symbol}&tf=${market.tf}&fee=${fee}&lang=${lang}`
  const compare = usePoll<CompareResponse>(`/api/backtest/compare?${q}`, 60000)
  const detail = usePoll<BacktestResponse>(`/api/backtest?${q}&strategy=${selected}`, 60000)

  const rows = useMemo(() => {
    const r = [...(compare.data?.rows ?? [])]
    r.sort((a, b) => {
      const av = (a[sort.key] ?? -Infinity) as number
      const bv = (b[sort.key] ?? -Infinity) as number
      return sort.desc ? bv - av : av - bv
    })
    return r
  }, [compare.data, sort])

  const d = detail.data && detail.data.key === selected ? detail.data : null
  const lines = useMemo(
    () =>
      d
        ? [
            { data: d.benchmark, color: "rgba(148,163,184,0.7)", title: t("buyHold"), dashed: true, width: 1 as const },
            { data: d.equity, color: CHART_COLORS.forecast, title: t("strategy"), width: 2 as const },
          ]
        : [],
    [d, t]
  )

  const header = (k: SortKey, label: string) => (
    <TableHead className="cursor-pointer text-right select-none" onClick={() => setSort((s) => ({ key: k, desc: s.key === k ? !s.desc : true }))}>
      <span className="inline-flex items-center gap-1">
        {label}
        {sort.key === k && (sort.desc ? <ArrowDown className="size-3" /> : <ArrowUp className="size-3" />)}
      </span>
    </TableHead>
  )

  return (
    <div className="flex flex-col gap-5">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Bot className="size-4" /> {t("lab", { coin: market.symbol, tf: market.tf })}
          </CardTitle>
          <CardDescription>{t("labDesc")}</CardDescription>
          <CardAction>
            <Select value={fee} onValueChange={setFee}>
              <SelectTrigger size="sm" className="w-[150px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {FEES.map((f) => (
                  <SelectItem key={f.v} value={f.v}>
                    {t(f.label)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </CardAction>
        </CardHeader>
        <CardContent>
          {compare.data ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("strategy")}</TableHead>
                  <TableHead>{t("style")}</TableHead>
                  <TableHead>{t("now")}</TableHead>
                  {header("total_return_pct", t("ret"))}
                  <TableHead className="text-right">{t("vsBh")}</TableHead>
                  {header("trades", t("trades"))}
                  {header("win_rate", t("winRate"))}
                  {header("profit_factor", t("pf"))}
                  {header("max_drawdown_pct", t("maxDd"))}
                  {header("sharpe", "Sharpe")}
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((r) => (
                  <TableRow
                    key={r.key}
                    onClick={() => setSelected(r.key)}
                    data-state={r.key === selected ? "selected" : undefined}
                    className="cursor-pointer"
                  >
                    <TableCell className="font-medium">{r.name}</TableCell>
                    <TableCell>
                      <Badge variant="outline" className="capitalize">
                        {r.style}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <PositionBadge pos={r.current_position} />
                    </TableCell>
                    <TableCell className={cn("num text-right font-semibold", toneText[tone(r.total_return_pct)])}>{fmtPct(r.total_return_pct)}</TableCell>
                    <TableCell className={cn("num text-right", toneText[tone(r.total_return_pct - r.buy_hold_pct)])}>
                      {fmtPct(r.total_return_pct - r.buy_hold_pct)}
                    </TableCell>
                    <TableCell className="num text-right">{r.trades}</TableCell>
                    <TableCell className="num text-right">{(r.win_rate * 100).toFixed(0)}%</TableCell>
                    <TableCell className="num text-right">{r.profit_factor != null ? r.profit_factor.toFixed(2) : "–"}</TableCell>
                    <TableCell className="num text-bear text-right">{r.max_drawdown_pct.toFixed(2)}%</TableCell>
                    <TableCell className={cn("num text-right", toneText[tone(r.sharpe, 0.1)])}>{r.sharpe.toFixed(2)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : compare.error ? (
            <p className="text-bear text-sm">{tc("failed").replace("{error}", compare.error)}</p>
          ) : (
            <Skeleton className="h-72 w-full" />
          )}
        </CardContent>
      </Card>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_400px]">
        <Card>
          <CardHeader>
            <CardTitle>{d?.name ?? tc("loading")}</CardTitle>
            <CardDescription>{d?.description}</CardDescription>
            <CardAction>
              {d && (
                <Button size="sm" variant="outline" onClick={() => navigate("learning", { lesson: d.lesson })}>
                  <BookOpen /> {t("learn")}
                </Button>
              )}
            </CardAction>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            {d ? (
              <>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  <Kpi label={t("totalReturn")} value={fmtPct(d.metrics.total_return_pct)} tn={tone(d.metrics.total_return_pct)} />
                  <Kpi label={t("buyHold")} value={fmtPct(d.metrics.buy_hold_pct)} tn={tone(d.metrics.buy_hold_pct)} />
                  <Kpi label={t("avgTrade")} value={fmtPct(d.metrics.avg_trade_pct, 3)} tn={tone(d.metrics.avg_trade_pct)} />
                  <Kpi label={t("exposure")} value={`${(d.metrics.exposure * 100).toFixed(0)}%`} />
                </div>
                <TimeLineChart lines={lines} height={300} percentBase={1} />
                <div className="text-muted-foreground flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
                  <span className="flex items-center gap-1.5">
                    <span className="h-0.5 w-4 rounded" style={{ background: CHART_COLORS.forecast }} /> {t("equity")}
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="h-0.5 w-4 rounded bg-slate-400" /> {t("buyHold")}
                  </span>
                  <span className="ml-auto">
                    {t("period", { from: fmtTime(d.period.start), to: fmtTime(d.period.end), bars: d.period.bars, source: d.source })}
                  </span>
                </div>
                {d.metrics.trades > 0 && d.metrics.avg_trade_pct < 0 && (
                  <div className="bg-warn/10 text-warn flex gap-2 rounded-lg p-3 text-xs leading-relaxed">
                    <TriangleAlert className="mt-0.5 size-4 shrink-0" />
                    {t("negAvg")}
                  </div>
                )}
              </>
            ) : (
              <Skeleton className="h-[400px] w-full" />
            )}
          </CardContent>
        </Card>

        <Card className="gap-3">
          <CardHeader>
            <CardTitle>{t("trades")}</CardTitle>
            <CardDescription>{d ? t("closed", { n: d.metrics.trades, open: d.open_trade ? t("plusOpen") : "" }) : ""}</CardDescription>
          </CardHeader>
          <CardContent>
            {d?.open_trade && (
              <div className="bg-primary/10 mb-3 flex items-center justify-between rounded-lg p-2.5 text-xs">
                <span>
                  <Badge variant={d.open_trade.side === "long" ? "bull" : "bear"} className="mr-2 uppercase">
                    {tc(d.open_trade.side)}
                  </Badge>
                  {t("openAt", { price: fmtPrice(d.open_trade.entry) })}
                </span>
                <span className={cn("num font-semibold", toneText[tone(d.open_trade.pnl_pct)])}>{fmtPct(d.open_trade.pnl_pct)}</span>
              </div>
            )}
            <ScrollArea className="h-[400px] pr-3">
              <div className="flex flex-col gap-1.5">
                {[...(d?.trades ?? [])].reverse().map((tr, i) => (
                  <div key={i} className="hover:bg-muted/50 grid grid-cols-[52px_1fr_auto] items-center gap-2 rounded-md px-1.5 py-1 text-xs">
                    <Badge variant={tr.side === "long" ? "bull" : "bear"} className="w-full uppercase">
                      {tc(tr.side)}
                    </Badge>
                    <div className="text-muted-foreground num">
                      <div>{fmtTime(tr.entry_time)}</div>
                      <div>
                        {fmtPrice(tr.entry)} → {fmtPrice(tr.exit)} · {t("bars", { n: tr.bars })}
                      </div>
                    </div>
                    <span className={cn("num font-semibold", toneText[tone(tr.pnl_pct)])}>{fmtPct(tr.pnl_pct)}</span>
                  </div>
                ))}
                {d && d.trades.length === 0 && <p className="text-muted-foreground py-6 text-center text-sm">{t("noTrades")}</p>}
              </div>
            </ScrollArea>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

function PositionBadge({ pos }: { pos: CompareRow["current_position"] }) {
  const t = useT(S)
  if (pos > 0) return <Badge variant="bull">{t("LONG")}</Badge>
  if (pos < 0) return <Badge variant="bear">{t("SHORT")}</Badge>
  return <Badge variant="neutral">{t("FLAT")}</Badge>
}

function Kpi({ label, value, tn = "neutral" }: { label: string; value: string; tn?: "bull" | "bear" | "neutral" }) {
  return (
    <div className="bg-muted/40 rounded-lg border p-2.5">
      <div className="text-muted-foreground text-[11px]">{label}</div>
      <div className={cn("num text-lg font-semibold", tn !== "neutral" && toneText[tn])}>{value}</div>
    </div>
  )
}
