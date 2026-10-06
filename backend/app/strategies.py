"""Algorithmic trading strategies, a vectorized backtester, and the live trade-signal engine.

Backtest model: a signal is computed on the close of bar t and the position is held over bar t+1
(close-to-close). A taker fee is charged on each unit of position change. This is deliberately simple
and conservative (no intrabar fills), so results are comparable across strategies.
"""
from __future__ import annotations

import math

import numpy as np
import pandas as pd
from sklearn.linear_model import Ridge

from . import indicators as ind

BARS_PER_YEAR = {"1m": 525600, "3m": 175200, "5m": 105120, "15m": 35040, "30m": 17520, "1h": 8760}

STRATEGIES = {
    "ema_cross": {
        "name": "EMA 9/21 Scalp + VWAP filter",
        "style": "scalping",
        "lesson": "ema-ribbon-scalp",
        "description": "Long when EMA9 > EMA21 and price above VWAP, short in the mirror case, flat otherwise.",
    },
    "vwap_reversion": {
        "name": "VWAP Mean Reversion",
        "style": "scalping",
        "lesson": "vwap-trading",
        "description": "Fade stretches more than 1 ATR away from VWAP when RSI confirms exhaustion; exit at VWAP.",
    },
    "bb_rsi": {
        "name": "Bollinger + RSI Reversal",
        "style": "scalping",
        "lesson": "mean-reversion",
        "description": "Buy closes below the lower band with RSI < 30, sell above upper band with RSI > 70; exit at mid band.",
    },
    "stochrsi_scalp": {
        "name": "Stoch RSI Trend Scalp",
        "style": "scalping",
        "lesson": "momentum-oscillators",
        "description": "In the EMA50 trend direction, enter on Stoch RSI crossing out of the extreme zone; exit at the opposite extreme.",
    },
    "supertrend": {
        "name": "Supertrend Follow",
        "style": "day trading",
        "lesson": "trend-following",
        "description": "Always in the market in the Supertrend (10,3) direction - the line is the trailing stop.",
    },
    "donchian": {
        "name": "Donchian Breakout (Turtle-style)",
        "style": "day trading",
        "lesson": "breakout-trading",
        "description": "Enter on a close beyond the 20-bar channel, exit on a 10-bar opposite extreme.",
    },
    "macd_adx": {
        "name": "MACD Momentum + ADX filter",
        "style": "day trading",
        "lesson": "momentum-oscillators",
        "description": "Trade MACD histogram direction only when ADX > 20 and price is on the right side of EMA50.",
    },
    "confluence": {
        "name": "Multi-Indicator Confluence",
        "style": "day trading",
        "lesson": "confluence",
        "description": "Votes from RSI, MACD, Supertrend, EMA cross, CMF and VWAP; trade when 4+ of 6 agree.",
    },
    "ml_ridge": {
        "name": "Walk-forward ML (Ridge)",
        "style": "algorithmic",
        "lesson": "algo-ml",
        "description": "Ridge model on 25 indicator features predicting the 3-bar move, retrained every 50 bars; trades only when the predicted move beats fees.",
    },
}


def _stateful(long_in, long_out, short_in, short_out) -> np.ndarray:
    pos = np.zeros(len(long_in))
    cur = 0.0
    for i in range(len(pos)):
        if cur == 1 and long_out[i]:
            cur = 0
        elif cur == -1 and short_out[i]:
            cur = 0
        if cur == 0:
            if long_in[i]:
                cur = 1
            elif short_in[i]:
                cur = -1
        pos[i] = cur
    return pos


def _b(s: pd.Series) -> np.ndarray:
    return s.fillna(False).to_numpy(dtype=bool)


def positions(key: str, df: pd.DataFrame, x: pd.DataFrame, fee: float) -> np.ndarray:
    c = df["close"]
    if key == "ema_cross":
        up = (x["ema9"] > x["ema21"]) & (c > x["vwap"])
        dn = (x["ema9"] < x["ema21"]) & (c < x["vwap"])
        return np.where(_b(up), 1.0, np.where(_b(dn), -1.0, 0.0))
    if key == "vwap_reversion":
        dev = (c - x["vwap"]) / x["atr"]
        return _stateful(_b((dev < -1) & (x["rsi"] < 35)), _b(c >= x["vwap"]),
                         _b((dev > 1) & (x["rsi"] > 65)), _b(c <= x["vwap"]))
    if key == "bb_rsi":
        return _stateful(_b((c < x["bb_lower"]) & (x["rsi"] < 30)), _b(c >= x["bb_mid"]),
                         _b((c > x["bb_upper"]) & (x["rsi"] > 70)), _b(c <= x["bb_mid"]))
    if key == "stochrsi_scalp":
        k, d = x["stochrsi_k"], x["stochrsi_d"]
        cross_up = (k > d) & (k.shift() <= d.shift()) & (k < 30)
        cross_dn = (k < d) & (k.shift() >= d.shift()) & (k > 70)
        return _stateful(_b(cross_up & (c > x["ema50"])), _b((k > 80) | (c < x["ema50"])),
                         _b(cross_dn & (c < x["ema50"])), _b((k < 20) | (c > x["ema50"])))
    if key == "supertrend":
        return x["st_dir"].fillna(0).to_numpy()
    if key == "donchian":
        lo10, hi10 = df["low"].rolling(10).min().shift(), df["high"].rolling(10).max().shift()
        return _stateful(_b(c > x["dc_upper"]), _b(c < lo10), _b(c < x["dc_lower"]), _b(c > hi10))
    if key == "macd_adx":
        trend = x["adx"] > 20
        up = trend & (x["macd_hist"] > 0) & (c > x["ema50"])
        dn = trend & (x["macd_hist"] < 0) & (c < x["ema50"])
        return np.where(_b(up), 1.0, np.where(_b(dn), -1.0, 0.0))
    if key == "confluence":
        votes = (
            np.sign(50 - x["rsi"]).where((x["rsi"] < 35) | (x["rsi"] > 65), np.sign(x["rsi"] - 50))
            + np.sign(x["macd_hist"]) + x["st_dir"] + np.sign(x["ema9"] - x["ema21"])
            + np.sign(x["cmf"]) + np.sign(c - x["vwap"])
        ).fillna(0)
        return _stateful(_b(votes >= 4), _b(votes <= 0), _b(votes <= -4), _b(votes >= 0))
    if key == "ml_ridge":
        return _ml_positions(df, x, fee)
    raise KeyError(key)


def _ml_positions(df: pd.DataFrame, x: pd.DataFrame, fee: float) -> np.ndarray:
    F = ind.features(df, x)[ind.FEATURES].to_numpy()
    lp = np.log(df["close"].to_numpy())
    hold = 3
    y = np.append(lp[hold:] - lp[:-hold], [np.nan] * hold)  # forward 3-bar return
    pos = np.zeros(len(lp))
    ok = ~np.isnan(F).any(axis=1)
    start, step = 200, 50
    for s in range(start, len(lp), step):
        tr = np.where(ok[:s] & ~np.isnan(y[:s]))[0]
        tr = tr[tr < s - hold]
        if len(tr) < 100:
            continue
        m = Ridge(alpha=3.0).fit(F[tr], y[tr])
        seg = np.arange(s, min(s + step, len(lp)))
        seg = seg[ok[seg]]
        if not len(seg):
            continue
        pred = m.predict(F[seg])
        thr = fee * 1.2
        pos[seg] = np.where(pred > thr, 1.0, np.where(pred < -thr, -1.0, 0.0))
    return pos


def backtest(key: str, df: pd.DataFrame, x: pd.DataFrame, tf: str, fee: float = 0.00045) -> dict:
    pos = np.array(positions(key, df, x, fee), dtype=float)
    c = df["close"].to_numpy(dtype=float)
    ret = np.append(np.diff(c) / c[:-1], 0.0)  # return of bar t+1 attributed to position at t
    warm = 60
    pos[:warm] = 0
    turnover = np.abs(np.diff(pos, prepend=0))
    strat = pos * ret - turnover * fee
    equity = np.cumprod(1 + strat)
    bh = c / c[warm]

    # Trade list
    trades = []
    cur, entry_i = 0.0, None
    times = df.index.as_unit("s").asi8
    for i in range(len(pos)):
        if pos[i] != cur:
            if cur != 0 and entry_i is not None:
                # entered at close of entry_i, exited at close of i, round-trip fees
                pnl = float(cur * (c[i] / c[entry_i] - 1)) - 2 * fee
                trades.append({"side": "long" if cur > 0 else "short", "entry_time": int(times[entry_i]),
                               "exit_time": int(times[i]), "entry": float(c[entry_i]), "exit": float(c[i]),
                               "pnl_pct": pnl * 100, "bars": int(i - entry_i)})
            cur, entry_i = pos[i], (i if pos[i] != 0 else None)
    open_trade = None
    if cur != 0 and entry_i is not None:
        open_trade = {"side": "long" if cur > 0 else "short", "entry_time": int(times[entry_i]), "entry": float(c[entry_i]),
                      "pnl_pct": float((c[-1] / c[entry_i] - 1) * 100 * cur)}

    wins = [t for t in trades if t["pnl_pct"] > 0]
    losses = [t for t in trades if t["pnl_pct"] <= 0]
    gp, gl = sum(t["pnl_pct"] for t in wins), -sum(t["pnl_pct"] for t in losses)
    peak = np.maximum.accumulate(equity)
    dd = float(np.min(equity / peak - 1)) * 100
    live = strat[warm:]
    sharpe = float(np.mean(live) / np.std(live) * math.sqrt(BARS_PER_YEAR[tf])) if np.std(live) > 0 else 0.0
    sample = max(1, len(c) // 400)
    return {
        "key": key,
        **STRATEGIES[key],
        "metrics": {
            "total_return_pct": float((equity[-1] - 1) * 100),
            "buy_hold_pct": float((bh[-1] - 1) * 100),
            "trades": len(trades),
            "win_rate": len(wins) / len(trades) if trades else 0.0,
            "profit_factor": gp / gl if gl > 0 else None,
            "max_drawdown_pct": dd,
            "sharpe": sharpe,
            "avg_trade_pct": float(np.mean([t["pnl_pct"] for t in trades])) if trades else 0.0,
            "exposure": float(np.mean(pos[warm:] != 0)),
            "fees_pct": fee * 100,
        },
        "equity": [{"time": int(t), "value": float(e)} for t, e in zip(times[warm::sample], equity[warm::sample])],
        "benchmark": [{"time": int(t), "value": float(b)} for t, b in zip(times[warm::sample], bh[warm::sample])],
        "trades": trades[-50:],
        "open_trade": open_trade,
        "current_position": float(pos[-1]),
    }


def trade_signal(df: pd.DataFrame, x: pd.DataFrame, analysis: dict, fc: dict) -> dict:
    """Blend the model forecast and indicator consensus into an actionable, risk-defined signal."""
    c = float(df["close"].iloc[-1])
    atr = float(x["atr"].iloc[-1])
    model_score = max(-1.0, min(1.0, (fc["prob_up"] - 0.5) * 4))
    ind_score = analysis["overall"]
    trending = analysis["regime"]["trending"]
    # In trends trust the forecast/trend more; in ranges trust oscillators (already in ind_score).
    w_model = 0.55 if trending else 0.45
    score = w_model * model_score + (1 - w_model) * ind_score
    agree = np.sign(model_score) == np.sign(ind_score) and abs(model_score) > 0.1 and abs(ind_score) > 0.05
    action = "BUY" if score > 0.15 else "SELL" if score < -0.15 else "WAIT"
    conf = min(0.95, abs(score) * (1.25 if agree else 0.8))
    side = 1 if action == "BUY" else -1 if action == "SELL" else 0
    stop_dist = 1.5 * atr
    target_dist = max(2.25 * atr, abs(fc["target_price"] - c))
    reasons = []
    reasons.append(f"Ensemble forecast {fc['change_pct']:+.3f}% over {fc['horizon']} bars (P(up) {fc['prob_up'] * 100:.0f}%).")
    reasons.append(f"Indicator consensus: {analysis['rating']} ({analysis['counts']['bullish']} bullish / {analysis['counts']['bearish']} bearish).")
    reasons.append("Market is trending (ADX > 25) - favour continuation." if trending else "Market is ranging - favour mean reversion, tighter targets.")
    if analysis["regime"]["squeeze"]:
        reasons.append("Bollinger squeeze detected - expect volatility expansion.")
    if not agree and action != "WAIT":
        reasons.append("Model and indicators disagree - reduced confidence; consider smaller size.")
    return {
        "action": action,
        "score": round(score, 3),
        "confidence": round(conf, 3),
        "model_score": round(model_score, 3),
        "indicator_score": round(ind_score, 3),
        "entry": c,
        "stop_loss": c - side * stop_dist if side else c - stop_dist,
        "take_profit": c + side * target_dist if side else c + target_dist,
        "stop_loss_short": c + stop_dist,
        "take_profit_short": c - target_dist,
        "risk_reward": target_dist / stop_dist,
        "atr": atr,
        "reasons": reasons,
    }
