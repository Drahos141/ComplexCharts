import { useEffect, useRef } from "react"
import {
  CandlestickSeries,
  ColorType,
  CrosshairMode,
  HistogramSeries,
  LineSeries,
  LineStyle,
  createChart,
  createSeriesMarkers,
  type IChartApi,
  type IPriceLine,
  type ISeriesApi,
  type ISeriesMarkersPluginApi,
  type SeriesMarker,
  type SeriesType,
  type Time,
  type UTCTimestamp,
} from "lightweight-charts"

import { CHART_COLORS } from "@/components/PriceChart"
import type { Candle, PracticeSeries } from "@/lib/types"

const TZ = -new Date().getTimezoneOffset() * 60
const t = (s: number) => (s + TZ) as UTCTimestamp

export interface GuessMarker {
  time: number
  guess: "up" | "down" | "skip"
  outcome: "win" | "loss" | "push"
  label: string
}

interface Props {
  candles: Candle[]
  series: PracticeSeries
  /** Empty slots after the last candle that the player is predicting. */
  futureTimes: number[]
  /** Candles revealed by the last guess, tinted by outcome. */
  revealed: { times: number[]; outcome: "win" | "loss" | "push" } | null
  entry: number | null
  markers: GuessMarker[]
  showEma: boolean
  showRsi: boolean
  showMacd: boolean
  resetKey: string
  height?: number
}

const ZONE = {
  future: "rgba(167,139,250,0.14)",
  win: "rgba(34,197,94,0.12)",
  loss: "rgba(239,68,68,0.12)",
  push: "rgba(148,163,184,0.12)",
}

export function PracticeChart(props: Props) {
  // Panes are fixed at creation, so toggling an oscillator remounts the chart.
  return <ChartInner key={`${props.showRsi}-${props.showMacd}-${props.height}`} {...props} />
}

function ChartInner({ candles, series, futureTimes, revealed, entry, markers, showEma, showRsi, showMacd, resetKey, height = 560 }: Props) {
  const el = useRef<HTMLDivElement>(null)
  const chart = useRef<IChartApi | null>(null)
  const s = useRef<Record<string, ISeriesApi<SeriesType>>>({})
  const markerApi = useRef<ISeriesMarkersPluginApi<Time> | null>(null)
  const entryLine = useRef<IPriceLine | null>(null)
  const lastView = useRef("")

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
      timeScale: { borderVisible: false, timeVisible: true, secondsVisible: false, rightOffset: 3 },
    })
    const line = (color: string, pane = 0, width: 1 | 2 = 1) =>
      c.addSeries(
        LineSeries,
        { color, lineWidth: width, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false },
        pane
      )

    const zone = c.addSeries(HistogramSeries, { priceScaleId: "zone", priceLineVisible: false, lastValueVisible: false, base: 0 })
    zone.priceScale().applyOptions({ scaleMargins: { top: 0, bottom: 0 }, visible: false })
    const candlesSeries = c.addSeries(CandlestickSeries, {
      upColor: CHART_COLORS.bull,
      downColor: CHART_COLORS.bear,
      wickUpColor: CHART_COLORS.bull,
      wickDownColor: CHART_COLORS.bear,
      borderVisible: false,
    })
    const S: Record<string, ISeriesApi<SeriesType>> = {
      zone,
      candles: candlesSeries,
      ema9: line(CHART_COLORS.ema9),
      ema21: line(CHART_COLORS.ema21),
      ema50: line(CHART_COLORS.sma50),
    }
    let pane = 1
    if (showRsi) {
      S.rsi = c.addSeries(LineSeries, { color: "#a78bfa", lineWidth: 2, priceLineVisible: false, title: "RSI" }, pane)
      S.rsi.createPriceLine({ price: 70, color: "rgba(239,68,68,0.6)", lineWidth: 1, lineStyle: LineStyle.Dashed, axisLabelVisible: false, title: "" })
      S.rsi.createPriceLine({ price: 30, color: "rgba(34,197,94,0.6)", lineWidth: 1, lineStyle: LineStyle.Dashed, axisLabelVisible: false, title: "" })
      pane++
    }
    if (showMacd) {
      S.macd_hist = c.addSeries(HistogramSeries, { priceLineVisible: false, lastValueVisible: false }, pane)
      S.macd = line("#38bdf8", pane, 2)
      S.macd_signal = line("#f59e0b", pane)
      S.macd.applyOptions({ title: "MACD", lastValueVisible: true })
    }
    s.current = S
    markerApi.current = createSeriesMarkers(candlesSeries, [])
    chart.current = c
    // Price pane gets ~60% of the height, each oscillator pane ~20%.
    c.panes().forEach((p, i) => p.setStretchFactor(i === 0 ? 3 : 1))
    return () => {
      c.remove()
      chart.current = null
      markerApi.current = null
      entryLine.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- remounted via key
  }, [])

  useEffect(() => {
    const c = chart.current
    if (!c || !candles.length) return
    const S = s.current
    const blanks = futureTimes.map((x) => ({ time: t(x) }))
    S.candles.setData([
      ...candles.map((k) => ({ time: t(k.time), open: k.open, high: k.high, low: k.low, close: k.close })),
      ...blanks,
    ])
    const toLine = (vals: (number | null)[]) => [
      ...vals.flatMap((v, i) => (v == null ? [] : [{ time: t(candles[i].time), value: v }])),
      ...blanks,
    ]
    for (const k of ["ema9", "ema21", "ema50"] as const) {
      S[k].setData(toLine(series[k]))
      S[k].applyOptions({ visible: showEma })
    }
    if (S.rsi) S.rsi.setData(toLine(series.rsi))
    if (S.macd) {
      S.macd.setData(toLine(series.macd))
      S.macd_signal.setData(toLine(series.macd_signal))
      S.macd_hist.setData([
        ...series.macd_hist.flatMap((v, i) =>
          v == null ? [] : [{ time: t(candles[i].time), value: v, color: v >= 0 ? "rgba(34,197,94,0.55)" : "rgba(239,68,68,0.55)" }]
        ),
        ...blanks,
      ])
    }

    const zone = [
      ...(revealed?.times ?? []).map((x) => ({ time: t(x), value: 1, color: ZONE[revealed!.outcome] })),
      ...futureTimes.map((x) => ({ time: t(x), value: 1, color: ZONE.future })),
    ]
    S.zone.setData(zone)

    if (entryLine.current) S.candles.removePriceLine(entryLine.current)
    entryLine.current =
      entry != null
        ? S.candles.createPriceLine({ price: entry, color: "#94a3b8", lineWidth: 1, lineStyle: LineStyle.Dashed, axisLabelVisible: true, title: "entry" })
        : null

    const ms: SeriesMarker<Time>[] = markers.map((m) => ({
      time: t(m.time),
      position: m.guess === "down" ? "aboveBar" : "belowBar",
      shape: m.guess === "up" ? "arrowUp" : m.guess === "down" ? "arrowDown" : "circle",
      color: m.outcome === "win" ? CHART_COLORS.bull : m.outcome === "loss" ? CHART_COLORS.bear : "#94a3b8",
      text: m.label,
    }))
    markerApi.current?.setMarkers(ms)

    // Keep the decision area in view: ~120 bars of history plus the prediction window.
    const view = `${resetKey}:${candles.length}`
    if (lastView.current !== view) {
      lastView.current = view
      const total = candles.length + futureTimes.length
      c.timeScale().setVisibleLogicalRange({ from: Math.max(0, total - 130), to: total + 2 })
    }
  }, [candles, series, futureTimes, revealed, entry, markers, showEma, resetKey])

  return <div ref={el} style={{ height }} className="w-full" />
}
