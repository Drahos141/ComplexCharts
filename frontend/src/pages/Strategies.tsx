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

interface Props {
  market: Market
  initial: string | null
  navigate: (p: Page, params?: Record<string, string>) => void
}

type SortKey = "total_return_pct" | "win_rate" | "sharpe" | "max_drawdown_pct" | "trades" | "profit_factor"

const FEES = [
  { v: "0", label: "No fees" },
  { v: "0.015", label: "Maker 0.015%" },
  { v: "0.045", label: "Taker 0.045%" },
  { v: "0.1", label: "Retail 0.1%" },
]

export function StrategiesPage({ market, initial, navigate }: Props) {
  const [fee, setFee] = useState("0.045")
  const [selected, setSelected] = useState<string>(initial ?? "ema_cross")
  const [sort, setSort] = useState<{ key: SortKey; desc: boolean }>({ key: "total_return_pct", desc: true })
  useEffect(() => {
    if (initial) setSelected(initial)
  }, [initial])

  const q = `symbol=${market.symbol}&tf=${market.tf}&fee=${fee}`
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
            { data: d.benchmark, color: "rgba(148,163,184,0.7)", title: "Buy & hold", dashed: true, width: 1 as const },
            { data: d.equity, color: CHART_COLORS.forecast, title: "Strategy", width: 2 as const },
          ]
        : [],
    [d]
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
            <Bot className="size-4" /> Strategy lab - {market.symbol} {market.tf}
          </CardTitle>
          <CardDescription>
            9 algorithmic strategies backtested on the last 1000 candles. Signals on bar close, position held next bar,
            fees on every position change. Click a row for details.
          </CardDescription>
          <CardAction>
            <Select value={fee} onValueChange={setFee}>
              <SelectTrigger size="sm" className="w-[150px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {FEES.map((f) => (
                  <SelectItem key={f.v} value={f.v}>
                    {f.label}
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
                  <TableHead>Strategy</TableHead>
                  <TableHead>Style</TableHead>
                  <TableHead>Now</TableHead>
                  {header("total_return_pct", "Return")}
                  <TableHead className="text-right">vs B&H</TableHead>
                  {header("trades", "Trades")}
                  {header("win_rate", "Win rate")}
                  {header("profit_factor", "Profit F.")}
                  {header("max_drawdown_pct", "Max DD")}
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
            <p className="text-bear text-sm">Failed to load: {compare.error}</p>
          ) : (
            <Skeleton className="h-72 w-full" />
          )}
        </CardContent>
      </Card>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_400px]">
        <Card>
          <CardHeader>
            <CardTitle>{d?.name ?? "Loading…"}</CardTitle>
            <CardDescription>{d?.description}</CardDescription>
            <CardAction>
              {d && (
                <Button size="sm" variant="outline" onClick={() => navigate("learning", { lesson: d.lesson })}>
                  <BookOpen /> Learn this strategy
                </Button>
              )}
            </CardAction>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            {d ? (
              <>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  <Kpi label="Total return" value={fmtPct(d.metrics.total_return_pct)} tn={tone(d.metrics.total_return_pct)} />
                  <Kpi label="Buy & hold" value={fmtPct(d.metrics.buy_hold_pct)} tn={tone(d.metrics.buy_hold_pct)} />
                  <Kpi label="Avg trade" value={fmtPct(d.metrics.avg_trade_pct, 3)} tn={tone(d.metrics.avg_trade_pct)} />
                  <Kpi label="Time in market" value={`${(d.metrics.exposure * 100).toFixed(0)}%`} />
                </div>
                <TimeLineChart lines={lines} height={300} percentBase={1} />
                <div className="text-muted-foreground flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
                  <span className="flex items-center gap-1.5">
                    <span className="h-0.5 w-4 rounded" style={{ background: CHART_COLORS.forecast }} /> Strategy equity
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="h-0.5 w-4 rounded bg-slate-400" /> Buy & hold
                  </span>
                  <span className="ml-auto">
                    {fmtTime(d.period.start)} → {fmtTime(d.period.end)} · {d.period.bars} bars · {d.source}
                  </span>
                </div>
                {d.metrics.trades > 0 && d.metrics.avg_trade_pct < 0 && (
                  <div className="bg-warn/10 text-warn flex gap-2 rounded-lg p-3 text-xs leading-relaxed">
                    <TriangleAlert className="mt-0.5 size-4 shrink-0" />
                    Average trade is negative after fees. On low timeframes fees and noise eat most edges - try a higher
                    timeframe, the maker-fee setting, or a strategy with fewer, larger trades.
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
            <CardTitle>Trades</CardTitle>
            <CardDescription>{d ? `${d.metrics.trades} closed${d.open_trade ? " + 1 open" : ""} (last 50 shown)` : ""}</CardDescription>
          </CardHeader>
          <CardContent>
            {d?.open_trade && (
              <div className="bg-primary/10 mb-3 flex items-center justify-between rounded-lg p-2.5 text-xs">
                <span>
                  <Badge variant={d.open_trade.side === "long" ? "bull" : "bear"} className="mr-2 uppercase">
                    {d.open_trade.side}
                  </Badge>
                  open @ {fmtPrice(d.open_trade.entry)}
                </span>
                <span className={cn("num font-semibold", toneText[tone(d.open_trade.pnl_pct)])}>{fmtPct(d.open_trade.pnl_pct)}</span>
              </div>
            )}
            <ScrollArea className="h-[400px] pr-3">
              <div className="flex flex-col gap-1.5">
                {[...(d?.trades ?? [])].reverse().map((t, i) => (
                  <div key={i} className="hover:bg-muted/50 grid grid-cols-[52px_1fr_auto] items-center gap-2 rounded-md px-1.5 py-1 text-xs">
                    <Badge variant={t.side === "long" ? "bull" : "bear"} className="w-full uppercase">
                      {t.side}
                    </Badge>
                    <div className="text-muted-foreground num">
                      <div>{fmtTime(t.entry_time)}</div>
                      <div>
                        {fmtPrice(t.entry)} → {fmtPrice(t.exit)} · {t.bars} bars
                      </div>
                    </div>
                    <span className={cn("num font-semibold", toneText[tone(t.pnl_pct)])}>{fmtPct(t.pnl_pct)}</span>
                  </div>
                ))}
                {d && d.trades.length === 0 && <p className="text-muted-foreground py-6 text-center text-sm">No closed trades in this window.</p>}
              </div>
            </ScrollArea>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

function PositionBadge({ pos }: { pos: CompareRow["current_position"] }) {
  if (pos > 0) return <Badge variant="bull">LONG</Badge>
  if (pos < 0) return <Badge variant="bear">SHORT</Badge>
  return <Badge variant="neutral">FLAT</Badge>
}

function Kpi({ label, value, tn = "neutral" }: { label: string; value: string; tn?: "bull" | "bear" | "neutral" }) {
  return (
    <div className="bg-muted/40 rounded-lg border p-2.5">
      <div className="text-muted-foreground text-[11px]">{label}</div>
      <div className={cn("num text-lg font-semibold", tn !== "neutral" && toneText[tn])}>{value}</div>
    </div>
  )
}
