import { useEffect, useRef } from "react"
import { ColorType, LineSeries, LineStyle, createChart, type IChartApi, type UTCTimestamp } from "lightweight-charts"

import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"
import type { Point, Signal } from "@/lib/types"
import { CHART_COLORS } from "@/components/PriceChart"
import { useCommon } from "@/lib/i18n"

const TZ = -new Date().getTimezoneOffset() * 60

export interface LineSpec {
  data: Point[]
  color: string
  title?: string
  dashed?: boolean
  width?: 1 | 2 | 3
}

/** Minimal multi-line time chart (equity curves etc). */
export function TimeLineChart({ lines, height = 260, percentBase }: { lines: LineSpec[]; height?: number; percentBase?: number }) {
  const el = useRef<HTMLDivElement>(null)
  const chart = useRef<IChartApi | null>(null)

  useEffect(() => {
    if (!el.current) return
    const c = createChart(el.current, {
      autoSize: true,
      layout: {
        background: { type: ColorType.Solid, color: "transparent" },
        textColor: CHART_COLORS.text,
        fontSize: 11,
        attributionLogo: false,
      },
      grid: { vertLines: { color: CHART_COLORS.grid }, horzLines: { color: CHART_COLORS.grid } },
      rightPriceScale: { borderVisible: false },
      timeScale: { borderVisible: false, timeVisible: true },
    })
    chart.current = c
    return () => c.remove()
  }, [])

  useEffect(() => {
    const c = chart.current
    if (!c) return
    const created = lines.map((l) => {
      const se = c.addSeries(LineSeries, {
        color: l.color,
        lineWidth: l.width ?? 2,
        lineStyle: l.dashed ? LineStyle.Dashed : LineStyle.Solid,
        priceLineVisible: false,
        title: l.title,
        priceFormat: percentBase
          ? { type: "custom", formatter: (v: number) => `${((v / percentBase - 1) * 100).toFixed(2)}%` }
          : undefined,
      })
      se.setData(l.data.map((p) => ({ time: (p.time + TZ) as UTCTimestamp, value: p.value })))
      return se
    })
    c.timeScale().fitContent()
    return () => created.forEach((se) => c.removeSeries(se))
  }, [lines, percentBase])

  return <div ref={el} style={{ height }} className="w-full" />
}

export function Sparkline({ values, className, height = 36 }: { values: number[]; className?: string; height?: number }) {
  if (values.length < 2) return null
  const w = 120
  const min = Math.min(...values)
  const max = Math.max(...values)
  const rng = max - min || 1
  const d = values.map((v, i) => `${(i / (values.length - 1)) * w},${height - ((v - min) / rng) * (height - 4) - 2}`).join(" ")
  const up = values[values.length - 1] >= values[0]
  const color = up ? CHART_COLORS.bull : CHART_COLORS.bear
  const id = `sg-${up ? "u" : "d"}`
  return (
    <svg viewBox={`0 0 ${w} ${height}`} preserveAspectRatio="none" className={cn("w-full", className)} style={{ height }}>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity={0.3} />
          <stop offset="100%" stopColor={color} stopOpacity={0} />
        </linearGradient>
      </defs>
      <polygon points={`0,${height} ${d} ${w},${height}`} fill={`url(#${id})`} />
      <polyline points={d} fill="none" stroke={color} strokeWidth={1.5} vectorEffect="non-scaling-stroke" />
    </svg>
  )
}

/** Semicircle gauge for a score in [-1, 1]. */
export function Gauge({ value, label, size = 180 }: { value: number; label: string; size?: number }) {
  const tc = useCommon()
  const v = Math.max(-1, Math.min(1, value))
  const angle = Math.PI * (1 - (v + 1) / 2)
  const r = size / 2 - 12
  const cx = size / 2
  const cy = size / 2 + 4
  const nx = cx + Math.cos(angle) * (r - 14)
  const ny = cy - Math.sin(angle) * (r - 14)
  const seg = (a0: number, a1: number) => {
    const p = (a: number) => `${cx + Math.cos(a) * r},${cy - Math.sin(a) * r}`
    return `M ${p(a0)} A ${r} ${r} 0 0 1 ${p(a1)}`
  }
  const stops = [
    { a0: Math.PI, a1: Math.PI * 0.8, c: CHART_COLORS.bear },
    { a0: Math.PI * 0.8, a1: Math.PI * 0.6, c: "rgba(239,68,68,0.55)" },
    { a0: Math.PI * 0.6, a1: Math.PI * 0.4, c: "rgba(148,163,184,0.5)" },
    { a0: Math.PI * 0.4, a1: Math.PI * 0.2, c: "rgba(34,197,94,0.55)" },
    { a0: Math.PI * 0.2, a1: 0, c: CHART_COLORS.bull },
  ]
  return (
    <div className="flex flex-col items-center">
      <svg width={size} height={size / 2 + 16} viewBox={`0 0 ${size} ${size / 2 + 16}`}>
        {stops.map((s, i) => (
          <path key={i} d={seg(s.a0 - 0.015, s.a1 + 0.015)} stroke={s.c} strokeWidth={10} fill="none" strokeLinecap="butt" />
        ))}
        <line x1={cx} y1={cy} x2={nx} y2={ny} stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" />
        <circle cx={cx} cy={cy} r={5} fill="currentColor" />
      </svg>
      <div className="-mt-1 text-center">
        <div className="text-lg font-semibold">{label}</div>
        <div className="text-muted-foreground num text-xs">{tc("score")} {v >= 0 ? "+" : ""}{v.toFixed(2)}</div>
      </div>
    </div>
  )
}

export function SignalBadge({ signal }: { signal: Signal }) {
  const tc = useCommon()
  const variant = signal === "bullish" ? "bull" : signal === "bearish" ? "bear" : "neutral"
  return (
    <Badge variant={variant} className="capitalize">
      {tc(signal)}
    </Badge>
  )
}

/** Horizontal diverging bar for scores in [-1, 1]. */
export function ScoreBar({ value, className }: { value: number; className?: string }) {
  const v = Math.max(-1, Math.min(1, value))
  return (
    <div className={cn("bg-muted relative h-1.5 w-full overflow-hidden rounded-full", className)}>
      <div className="bg-border absolute top-0 left-1/2 h-full w-px" />
      <div
        className={cn("absolute top-0 h-full rounded-full", v >= 0 ? "bg-bull" : "bg-bear")}
        style={v >= 0 ? { left: "50%", width: `${v * 50}%` } : { right: "50%", width: `${-v * 50}%` }}
      />
    </div>
  )
}
