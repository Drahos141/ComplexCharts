# ComplexCharts

AI-assisted short-term crypto trading dashboard for **BTC, ETH and HYPE** on **1m, 3m, 5m, 15m, 30m and 1h** charts.
React + shadcn/ui frontend and a Python (FastAPI) backend, shipped as **one container**.

> ⚠️ Educational software. Forecasts are statistical estimates and are frequently wrong. Not financial advice.

## Run

```bash
docker compose up --build        # or:
docker build -t complexcharts . && docker run -p 8000:8000 complexcharts
```

Open http://localhost:8000.

Behind TLS-inspecting antivirus or a corporate proxy, `npm`/`pip` and the exchange calls fail with certificate errors.
Put the root CA as a `.crt` file in [certs/](certs/README.md) and rebuild.

### Optional: Amazon Chronos foundation model

```bash
docker build --build-arg WITH_CHRONOS=1 -t complexcharts .
```

This adds CPU PyTorch and `amazon/chronos-bolt-tiny` (about 1 GB). Chronos then joins the ensemble as a seventh model.

## Features

| Section | What it does |
|---|---|
| **Dashboard** | Live candles (Hyperliquid, with Binance fallback), overlays (EMA 9/21, SMA 50, Bollinger, VWAP, Supertrend), RSI/MACD/Stoch pane. Ensemble forecast path with 68%/95% bands. Algo trade signal with entry/SL/TP and position sizing. Multi-timeframe prediction matrix for all coins. Indicator consensus gauge. Model leaderboard. |
| **Analysis** | 44 indicators in trend, momentum, volatility and volume groups. Each has a value, a bullish/bearish/neutral signal, a strength score and a plain-English reading, plus a link to the matching lesson. |
| **Strategies** | 9 algorithmic strategies backtested on the last 1000 candles with configurable fees: EMA scalp, VWAP reversion, BB+RSI, Stoch RSI, Supertrend, Donchian, MACD+ADX, confluence and walk-forward ML. Shows equity vs buy & hold, KPIs and the trade log. |
| **Learning** | 18 lessons across 5 modules (foundations, scalping, day trading, risk and psychology, algo). Includes setups, rules, mistakes, quizzes and progress tracking, plus fee break-even, expectancy and position-size calculators and a glossary. Strategy lessons link to a live backtest. |
| **Practice** | Guess the next 1, 3, 5, 15 or 30 minutes on **real historic candles** (Binance, Hyperliquid fallback) with EMA 9/21/50, RSI and MACD. 5 unlockable levels, drills that find setups from the lessons (trend, EMA 21 pullback, EMA cross, MACD cross, RSI extremes), and free practice on any past date. Confidence stakes, ± points, streaks, coaching after each reveal. Future candles stay on the server until you guess. |

## Prediction models

All models are open and transparent. Each is evaluated **walk-forward** on the most recent ~40 forecast origins. The ensemble weight is proportional to 1/MAE, with a bonus for directional hit rate.

- Random walk + drift (baseline)
- Holt linear trend / ETS (damped)
- AR(8) autoregression
- Kalman local-trend filter
- Ridge regression on 25 indicator features (direct multi-horizon)
- Histogram gradient boosting on indicator features
- *(optional)* Chronos-Bolt

The trade signal blends the ensemble's P(up) with the indicator consensus. The weighting depends on regime (trending vs ranging), and stops and targets are ATR-based.

## Development

```bash
# backend (Python 3.12)
cd backend && pip install -r requirements.txt && uvicorn app.main:app --reload
# frontend (proxies /api to :8000)
cd frontend && npm install && npm run dev
```

## API

| Endpoint | Description |
|---|---|
| `GET /api/analysis?symbol=BTC&tf=5m&horizon=12` | Candles, overlays, 44 indicators, forecast and signal |
| `GET /api/overview` | All coins × all timeframes summary |
| `GET /api/backtest?symbol&tf&strategy&fee` | Single strategy backtest |
| `GET /api/backtest/compare?symbol&tf&fee` | All strategies |
| `GET /api/meta` | Symbols, timeframes, models and strategies |
| `GET /api/practice/start?symbol&tf&horizon&pattern&at` | Random (or dated) real historic chart up to a decision candle |
| `GET /api/practice/reveal?id&step` | Next `horizon` candles and the outcome; `step` continues the same chart |

## Layout

```
backend/app/   data.py (market data) · indicators.py · models.py (forecasting) · strategies.py (algo + backtest) · practice.py (chart guessing) · main.py
frontend/src/  pages/ (Dashboard, Analysis, Strategies, Learning, Practice) · components/ (charts, shadcn ui) · data/lessons.ts
Dockerfile     multi-stage: node build → python runtime serving API + SPA on :8000
```
