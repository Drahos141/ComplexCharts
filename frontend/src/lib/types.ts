export type Symbol = "BTC" | "ETH" | "HYPE"
export type Timeframe = "1m" | "3m" | "5m" | "15m" | "30m" | "1h"
export type Signal = "bullish" | "bearish" | "neutral"

export const SYMBOLS: Symbol[] = ["BTC", "ETH", "HYPE"]
export const TIMEFRAMES: Timeframe[] = ["1m", "3m", "5m", "15m", "30m", "1h"]

export interface Candle {
  time: number
  open: number
  high: number
  low: number
  close: number
  volume: number
}

export interface Point {
  time: number
  value: number
}

export interface IndicatorReading {
  key: string
  name: string
  category: "trend" | "momentum" | "volatility" | "volume"
  value: number | null
  format: "price" | "number" | "percent"
  score: number
  signal: Signal
  text: string
}

export interface Analysis {
  indicators: IndicatorReading[]
  categories: Record<string, number>
  overall: number
  rating: string
  counts: { bullish: number; bearish: number; neutral: number }
  regime: { trending: boolean; adx: number | null; squeeze: boolean; atr_pct: number | null }
}

export interface ForecastPoint extends Point {
  upper68: number
  lower68: number
  upper95: number
  lower95: number
}

export interface ModelResult {
  key: string
  name: string
  family: string
  description: string
  weight: number
  change_pct: number
  mae_pct: number
  hit_rate: number
  skill: number
  path: Point[]
}

export interface Forecast {
  horizon: number
  step_seconds: number
  last_price: number
  target_price: number
  change_pct: number
  prob_up: number
  sigma_pct: number
  path: ForecastPoint[]
  models: ModelResult[]
  ensemble: { mae_pct: number | null; hit_rate: number | null; eval_points: number }
}

export interface TradeSignal {
  action: "BUY" | "SELL" | "WAIT"
  score: number
  confidence: number
  model_score: number
  indicator_score: number
  entry: number
  stop_loss: number
  take_profit: number
  stop_loss_short: number
  take_profit_short: number
  risk_reward: number
  atr: number
  reasons: string[]
}

export interface AnalysisResponse {
  symbol: Symbol
  tf: Timeframe
  source: string
  updated: number
  candles: Candle[]
  series: { overlays: Record<string, Point[]>; oscillators: Record<string, Point[]> }
  analysis: Analysis
  forecast: Forecast
  signal: TradeSignal
}

export interface OverviewTf {
  tf: Timeframe
  rating: string
  score: number
  change_pct: number
  prob_up: number
  hit_rate: number | null
  source: string
  spark: number[]
}

export interface OverviewCoin {
  symbol: Symbol
  price: number
  change24h: number
  high24h: number
  low24h: number
  timeframes: OverviewTf[]
}

export interface OverviewResponse {
  updated: number
  coins: OverviewCoin[]
}

export interface BacktestMetrics {
  total_return_pct: number
  buy_hold_pct: number
  trades: number
  win_rate: number
  profit_factor: number | null
  max_drawdown_pct: number
  sharpe: number
  avg_trade_pct: number
  exposure: number
  fees_pct: number
}

export interface Trade {
  side: "long" | "short"
  entry_time: number
  exit_time: number
  entry: number
  exit: number
  pnl_pct: number
  bars: number
}

export interface BacktestResponse {
  key: string
  name: string
  style: string
  lesson: string
  description: string
  metrics: BacktestMetrics
  equity: Point[]
  benchmark: Point[]
  trades: Trade[]
  open_trade: { side: string; entry_time: number; entry: number; pnl_pct: number } | null
  current_position: number
  source: string
  period: { start: number; end: number; bars: number }
}

export interface CompareRow extends BacktestMetrics {
  key: string
  name: string
  style: string
  lesson: string
  current_position: number
}

export interface CompareResponse {
  symbol: Symbol
  tf: Timeframe
  source: string
  rows: CompareRow[]
}

export type PracticePattern = "any" | "trend" | "pullback" | "ema_cross" | "macd_cross" | "rsi_extreme"
export type PracticeSeries = Record<"ema9" | "ema21" | "ema50" | "rsi" | "macd" | "macd_signal" | "macd_hist", (number | null)[]>

export interface PracticeReadout {
  price: number
  ema9: number
  ema21: number
  ema50: number
  ema_state: "bullish" | "bearish" | "mixed"
  rsi: number
  rsi_state: string
  macd_hist: number
  macd_state: string
  atr_pct: number
  lean: number
  lean_label: "up" | "down" | "mixed"
  hints: string[]
}

export interface PracticeStart {
  id: string
  symbol: Symbol
  tf: Timeframe
  horizon: number
  step_seconds: number
  pattern: PracticePattern
  pattern_label: string
  source: string
  candles: Candle[]
  series: PracticeSeries
  readout: PracticeReadout
  max_steps: number
}

export interface PracticeReveal {
  step: number
  decision_time: number
  exit_time: number
  entry: number
  exit: number
  change_pct: number
  max_up_pct: number
  max_down_pct: number
  direction: "up" | "down" | "flat"
  indicators_lean: "up" | "down" | "mixed"
  indicators_right: boolean | null
  source: string
  candles: Candle[]
  series: PracticeSeries
  has_more: boolean
  next_readout: PracticeReadout | null
}

export interface CandleExample {
  pattern: string
  symbol: Symbol
  tf: Timeframe
  source: string
  direction: 1 | -1 | 0
  length: number
  candles: Candle[]
  start: number
  end: number
  move_after_pct: number
  fwd_bars: number
  worked: boolean | null
  sample: { count: number; evaluated: number; hit_rate: number | null; avg_move_pct: number | null; bars: number; from: number; to: number }
}

export interface CandleScan {
  symbol: Symbol
  tf: Timeframe
  source: string
  candles: Candle[]
  patterns: { pattern: string; start: number; end: number; direction: 1 | -1 | 0 }[]
}
