import { useEffect, useRef } from "react"
import {
  CandlestickSeries,
  ColorType,
  CrosshairMode,
  HistogramSeries,
  createChart,
  createSeriesMarkers,
  type IChartApi,
  type ISeriesApi,
  type ISeriesMarkersPluginApi,
  type SeriesMarker,
  type Time,
  type UTCTimestamp,
} from "lightweight-charts"

import { CHART_COLORS } from "@/components/PriceChart"
import type { Candle } from "@/lib/types"

const TZ = -new Date().getTimezoneOffset() * 60
const t = (s: number) => (s + TZ) as UTCTimestamp

export interface Highlight {
  start: number // candle index
  end: number
  color: string
}

export interface ChartMark {
  index: number
  text: string
  dir: 1 | -1 | 0
}

const MARK_COLOR = { 1: CHART_COLORS.bull, [-1]: CHART_COLORS.bear, 0: "#94a3b8" } as const

/** Candles with shaded pattern zones and labelled markers (candle atlas examples and scanner). */
export function CandleChart({ candles, highlights, marks, height = 380, fitKey }: { candles: Candle[]; highlights: Highlight[]; marks: ChartMark[]; height?: number; fitKey: string }) {
  const el = useRef<HTMLDivElement>(null)
  const chart = useRef<IChartApi | null>(null)
  const series = useRef<{ c: ISeriesApi<"Candlestick">; z: ISeriesApi<"Histogram">; m: ISeriesMarkersPluginApi<Time> } | null>(null)
  const lastFit = useRef("")

  useEffect(() => {
    if (!el.current) return
    const c = createChart(el.current, {
      autoSize: true,
      layout: { background: { type: ColorType.Solid, color: "transparent" }, textColor: CHART_COLORS.text, fontSize: 11, attributionLogo: false },
      grid: { vertLines: { color: CHART_COLORS.grid }, horzLines: { color: CHART_COLORS.grid } },
      crosshair: { mode: CrosshairMode.Normal },
      rightPriceScale: { borderVisible: false },
      timeScale: { borderVisible: false, timeVisible: true, secondsVisible: false, rightOffset: 2 },
    })
    const z = c.addSeries(HistogramSeries, { priceScaleId: "zone", priceLineVisible: false, lastValueVisible: false })
    z.priceScale().applyOptions({ scaleMargins: { top: 0, bottom: 0 }, visible: false })
    const cs = c.addSeries(CandlestickSeries, {
      upColor: CHART_COLORS.bull,
      downColor: CHART_COLORS.bear,
      wickUpColor: CHART_COLORS.bull,
      wickDownColor: CHART_COLORS.bear,
      borderVisible: false,
    })
    series.current = { c: cs, z, m: createSeriesMarkers(cs, []) }
    chart.current = c
    return () => {
      c.remove()
      chart.current = null
      series.current = null
    }
  }, [])

  useEffect(() => {
    const S = series.current
    if (!S || !chart.current || !candles.length) return
    S.c.setData(candles.map((k) => ({ time: t(k.time), open: k.open, high: k.high, low: k.low, close: k.close })))
    const zone = new Map<number, string>()
    for (const h of highlights) for (let i = Math.max(0, h.start); i <= Math.min(candles.length - 1, h.end); i++) zone.set(i, h.color)
    S.z.setData(candles.map((k, i) => (zone.has(i) ? { time: t(k.time), value: 1, color: zone.get(i) } : { time: t(k.time) })))
    const ms: SeriesMarker<Time>[] = marks
      .filter((m) => m.index >= 0 && m.index < candles.length)
      .map((m) => ({
        time: t(candles[m.index].time),
        position: m.dir < 0 ? "aboveBar" : "belowBar",
        shape: m.dir > 0 ? "arrowUp" : m.dir < 0 ? "arrowDown" : "circle",
        color: MARK_COLOR[m.dir],
        text: m.text,
      }))
    S.m.setMarkers(ms)
    if (lastFit.current !== fitKey) {
      lastFit.current = fitKey
      chart.current.timeScale().fitContent()
    }
  }, [candles, highlights, marks, fitKey])

  return <div ref={el} style={{ height }} className="w-full" />
}
