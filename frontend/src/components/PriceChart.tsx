import { useEffect, useRef } from "react"
import {
  CandlestickSeries,
  ColorType,
  CrosshairMode,
  HistogramSeries,
  LineSeries,
  LineStyle,
  createChart,
  type IChartApi,
  type IPriceLine,
  type ISeriesApi,
  type SeriesType,
  type UTCTimestamp,
} from "lightweight-charts"

import type { AnalysisResponse, Point } from "@/lib/types"

export const CHART_COLORS = {
  bull: "#22c55e",
  bear: "#ef4444",
  text: "#9ca3af",
  grid: "rgba(148,163,184,0.08)",
  forecast: "#a78bfa",
  band68: "rgba(167,139,250,0.65)",
  band95: "rgba(167,139,250,0.35)",
  ema9: "#38bdf8",
  ema21: "#f59e0b",
  sma50: "#e879f9",
  bb: "rgba(148,163,184,0.55)",
  vwap: "#fbbf24",
  supertrend: "#34d399",
}

export type Overlay = "ema" | "sma50" | "bb" | "vwap" | "supertrend"
export type Oscillator = "rsi" | "macd" | "stoch" | "none"

// lightweight-charts renders in UTC; shift timestamps so the axis shows the viewer's local time.
const TZ = -new Date().getTimezoneOffset() * 60
const t = (s: number) => (s + TZ) as UTCTimestamp
const pts = (p: Point[] = []) => p.map((d) => ({ time: t(d.time), value: d.value }))

interface Props {
  data: AnalysisResponse
  overlays: Set<Overlay>
  oscillator: Oscillator
  showForecast: boolean
  showLevels: boolean
  resetKey: string
  height?: number
}

export function PriceChart({ data, overlays, oscillator, showForecast, showLevels, resetKey, height = 600 }: Props) {
  const el = useRef<HTMLDivElement>(null)
  const chart = useRef<IChartApi | null>(null)
  const s = useRef<Record<string, ISeriesApi<SeriesType>>>({})
  const osc = useRef<ISeriesApi<SeriesType>[]>([])
  const levels = useRef<IPriceLine[]>([])
  const lastReset = useRef("")

  // create chart once
  useEffect(() => {
    if (!el.current) return
    const c = createChart(el.current, {
      autoSize: true,
      layout: {
        background: { type: ColorType.Solid, color: "transparent" },
        textColor: CHART_COLORS.text,
        fontFamily: "Inter, system-ui, sans-serif",
        fontSize: 11,
        panes: { separatorColor: "rgba(148,163,184,0.15)", enableResize: true },
        attributionLogo: false,
      },
      grid: { vertLines: { color: CHART_COLORS.grid }, horzLines: { color: CHART_COLORS.grid } },
      crosshair: { mode: CrosshairMode.Normal },
      rightPriceScale: { borderVisible: false },
      timeScale: { borderVisible: false, timeVisible: true, secondsVisible: false, rightOffset: 4 },
    })
    const line = (color: string, width: 1 | 2 = 1, style: LineStyle = LineStyle.Solid) =>
      c.addSeries(LineSeries, {
        color,
        lineWidth: width,
        lineStyle: style,
        priceLineVisible: false,
        lastValueVisible: false,
        crosshairMarkerVisible: false,
      })
    s.current = {
      candles: c.addSeries(CandlestickSeries, {
        upColor: CHART_COLORS.bull,
        downColor: CHART_COLORS.bear,
        wickUpColor: CHART_COLORS.bull,
        wickDownColor: CHART_COLORS.bear,
        borderVisible: false,
      }),
      volume: c.addSeries(HistogramSeries, { priceFormat: { type: "volume" }, priceScaleId: "vol", lastValueVisible: false, priceLineVisible: false }),
      ema9: line(CHART_COLORS.ema9),
      ema21: line(CHART_COLORS.ema21),
      sma50: line(CHART_COLORS.sma50),
      bb_upper: line(CHART_COLORS.bb, 1, LineStyle.Dotted),
      bb_lower: line(CHART_COLORS.bb, 1, LineStyle.Dotted),
      vwap: line(CHART_COLORS.vwap, 1, LineStyle.Dashed),
      supertrend: line(CHART_COLORS.supertrend, 1),
      up95: line(CHART_COLORS.band95, 1, LineStyle.Dotted),
      lo95: line(CHART_COLORS.band95, 1, LineStyle.Dotted),
      up68: line(CHART_COLORS.band68, 1, LineStyle.Dashed),
      lo68: line(CHART_COLORS.band68, 1, LineStyle.Dashed),
      forecast: c.addSeries(LineSeries, {
        color: CHART_COLORS.forecast,
        lineWidth: 2,
        lineStyle: LineStyle.Dashed,
        priceLineVisible: false,
        title: "forecast",
      }),
    }
    s.current.volume.priceScale().applyOptions({ scaleMargins: { top: 0.84, bottom: 0 } })
    chart.current = c
    return () => {
      c.remove()
      chart.current = null
      osc.current = []
      levels.current = []
    }
  }, [])

  // price data, overlays, forecast
  useEffect(() => {
    const c = chart.current
    if (!c) return
    const S = s.current
    S.candles.setData(data.candles.map((k) => ({ time: t(k.time), open: k.open, high: k.high, low: k.low, close: k.close })))
    S.volume.setData(
      data.candles.map((k) => ({
        time: t(k.time),
        value: k.volume,
        color: k.close >= k.open ? "rgba(34,197,94,0.35)" : "rgba(239,68,68,0.35)",
      }))
    )
    const ov = data.series.overlays
    const vis: Record<string, boolean> = {
      ema9: overlays.has("ema"),
      ema21: overlays.has("ema"),
      sma50: overlays.has("sma50"),
      bb_upper: overlays.has("bb"),
      bb_lower: overlays.has("bb"),
      vwap: overlays.has("vwap"),
      supertrend: overlays.has("supertrend"),
    }
    for (const k of Object.keys(vis)) {
      S[k].setData(pts(ov[k]))
      S[k].applyOptions({ visible: vis[k] })
    }

    const last = data.candles[data.candles.length - 1]
    const anchor = { time: t(last.time), value: last.close }
    const fp = data.forecast.path
    S.forecast.setData([anchor, ...fp.map((p) => ({ time: t(p.time), value: p.value }))])
    S.up95.setData([anchor, ...fp.map((p) => ({ time: t(p.time), value: p.upper95 }))])
    S.lo95.setData([anchor, ...fp.map((p) => ({ time: t(p.time), value: p.lower95 }))])
    S.up68.setData([anchor, ...fp.map((p) => ({ time: t(p.time), value: p.upper68 }))])
    S.lo68.setData([anchor, ...fp.map((p) => ({ time: t(p.time), value: p.lower68 }))])
    for (const k of ["forecast", "up95", "lo95", "up68", "lo68"]) S[k].applyOptions({ visible: showForecast })

    // signal levels
    levels.current.forEach((l) => S.candles.removePriceLine(l))
    levels.current = []
    if (showLevels && data.signal.action !== "WAIT") {
      const sig = data.signal
      const mk = (price: number, color: string, title: string) =>
        S.candles.createPriceLine({ price, color, lineWidth: 1, lineStyle: LineStyle.Dashed, axisLabelVisible: true, title })
      levels.current = [
        mk(sig.entry, "#94a3b8", "entry"),
        mk(sig.stop_loss, CHART_COLORS.bear, "SL"),
        mk(sig.take_profit, CHART_COLORS.bull, "TP"),
      ]
    }

    if (lastReset.current !== resetKey) {
      lastReset.current = resetKey
      c.timeScale().fitContent()
    }
  }, [data, overlays, showForecast, showLevels, resetKey])

  // oscillator pane
  useEffect(() => {
    const c = chart.current
    if (!c) return
    osc.current.forEach((se) => c.removeSeries(se))
    osc.current = []
    if (oscillator === "none") return
    const o = data.series.oscillators
    const add = (color: string, d: Point[], width: 1 | 2 = 1) => {
      const se = c.addSeries(LineSeries, { color, lineWidth: width, priceLineVisible: false, lastValueVisible: true }, 1)
      se.setData(pts(d))
      osc.current.push(se)
      return se
    }
    if (oscillator === "rsi") {
      const r = add("#a78bfa", o.rsi, 2)
      r.createPriceLine({ price: 70, color: "rgba(239,68,68,0.6)", lineWidth: 1, lineStyle: LineStyle.Dashed, axisLabelVisible: false, title: "" })
      r.createPriceLine({ price: 30, color: "rgba(34,197,94,0.6)", lineWidth: 1, lineStyle: LineStyle.Dashed, axisLabelVisible: false, title: "" })
    } else if (oscillator === "macd") {
      const h = c.addSeries(HistogramSeries, { priceLineVisible: false, lastValueVisible: false }, 1)
      h.setData(
        (o.macd_hist ?? []).map((p) => ({
          time: t(p.time),
          value: p.value,
          color: p.value >= 0 ? "rgba(34,197,94,0.55)" : "rgba(239,68,68,0.55)",
        }))
      )
      osc.current.push(h)
      add("#38bdf8", o.macd, 2)
      add("#f59e0b", o.macd_signal)
    } else if (oscillator === "stoch") {
      const k = add("#38bdf8", o.stoch_k, 2)
      add("#f59e0b", o.stoch_d)
      k.createPriceLine({ price: 80, color: "rgba(239,68,68,0.6)", lineWidth: 1, lineStyle: LineStyle.Dashed, axisLabelVisible: false, title: "" })
      k.createPriceLine({ price: 20, color: "rgba(34,197,94,0.6)", lineWidth: 1, lineStyle: LineStyle.Dashed, axisLabelVisible: false, title: "" })
    }
    const panes = c.panes()
    if (panes[1]) panes[1].setHeight(Math.round(height * 0.24))
  }, [data, oscillator, height])

  return <div ref={el} style={{ height }} className="w-full" />
}
