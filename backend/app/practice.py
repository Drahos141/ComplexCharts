"""Chart-reading practice on real historic candles.

A round is a random window of real past candles (Binance klines, Hyperliquid fallback). The player sees the
chart up to a decision bar and guesses whether price is higher or lower `horizon` bars later. Future candles
stay server-side until revealed, and a session can continue on the same chart step after step.
"""
from __future__ import annotations

import math
import secrets
import time
import zlib

import httpx
import numpy as np
import pandas as pd

from . import data
from .indicators import ema, rsi

CHUNK = 1000  # bars fetched per round (Binance max per request)
WARMUP = 80  # bars hidden at the start so EMA50 / MACD have settled
CONTEXT = 150  # bars of history visible at the first decision
MAX_STEPS = 25
YEARS_BACK = 3  # random rounds for BTC/ETH are drawn from this many years

PATTERNS = {
    "any": "Random moment",
    "trend": "Established trend",
    "pullback": "Pullback to EMA 21",
    "ema_cross": "EMA 9/21 crossover",
    "macd_cross": "MACD signal cross",
    "rsi_extreme": "RSI overbought / oversold",
    "volatile": "High volatility",
    "candle": "Candle pattern",
}

_ROUNDS: dict[str, dict] = {}
_ROUND_TTL = 3 * 3600
_LISTED: dict[str, int] = {}  # symbol -> first Binance candle (ms)


# ----------------------------------------------------------------------------- data
async def _first_listed(client: httpx.AsyncClient, symbol: str) -> int:
    if symbol not in _LISTED:
        r = await client.get(data.BINANCE_URL, params={"symbol": f"{symbol}USDT", "interval": "1d", "startTime": 0, "limit": 1})
        r.raise_for_status()
        _LISTED[symbol] = int(r.json()[0][0])
    return _LISTED[symbol]


async def _binance_range(client: httpx.AsyncClient, symbol: str, tf: str, start_ms: int) -> pd.DataFrame:
    r = await client.get(
        data.BINANCE_URL, params={"symbol": f"{symbol}USDT", "interval": tf, "startTime": start_ms, "limit": CHUNK}
    )
    r.raise_for_status()
    rows = [{"time": k[0], "open": k[1], "high": k[2], "low": k[3], "close": k[4], "volume": k[5]} for k in r.json()]
    if not rows:
        raise ValueError("empty binance response")
    return data._to_frame(rows)


async def _hyperliquid_range(client: httpx.AsyncClient, symbol: str, tf: str, start_ms: int) -> pd.DataFrame:
    end = start_ms + data.TIMEFRAMES[tf] * 1000 * CHUNK
    payload = {"type": "candleSnapshot", "req": {"coin": symbol, "interval": tf, "startTime": start_ms, "endTime": end}}
    r = await client.post(data.HYPERLIQUID_URL, json=payload)
    r.raise_for_status()
    rows = [{"time": c["t"], "open": c["o"], "high": c["h"], "low": c["l"], "close": c["c"], "volume": c["v"]} for c in r.json()]
    if not rows:
        raise ValueError("empty hyperliquid response")
    return data._to_frame(rows)


def _healthy(df: pd.DataFrame) -> bool:
    """Reject illiquid stretches where most candles are flat and empty."""
    dead = ((df["high"] == df["low"]) & (df["volume"] == 0)).mean()
    return len(df) >= WARMUP + CONTEXT + 60 and dead < 0.03


async def _load(symbol: str, tf: str, at: int | None, rng: np.random.Generator) -> tuple[pd.DataFrame, str]:
    step_ms = data.TIMEFRAMES[tf] * 1000
    now = int(time.time() * 1000)
    latest_start = now - step_ms * (CHUNK + 5)
    async with httpx.AsyncClient(timeout=10, verify=data._SSL) as client:
        try:
            earliest = max(await _first_listed(client, symbol), now - YEARS_BACK * 365 * 86400_000)
        except Exception:
            earliest = latest_start - 4000 * step_ms  # roughly what Hyperliquid keeps
        for _ in range(4):
            if at is not None:
                start = at * 1000 - step_ms * (WARMUP + CONTEXT)
            else:
                start = int(rng.integers(earliest, max(earliest + 1, latest_start)))
            start -= start % step_ms
            for name, fn in (("binance", _binance_range), ("hyperliquid", _hyperliquid_range)):
                try:
                    df = await fn(client, symbol, tf, start)
                except Exception:
                    continue
                if _healthy(df):
                    return df, name
            if at is not None:
                break
    if at is not None:
        raise ValueError("no real candles available around that date - try a later date or another coin")
    return data._synthetic(symbol, tf, CHUNK), "synthetic"


# ----------------------------------------------------------------------------- analysis
def _series(df: pd.DataFrame) -> dict[str, np.ndarray]:
    c = df["close"]
    macd = ema(c, 12) - ema(c, 26)
    sig = ema(macd, 9)
    return {
        "ema9": ema(c, 9).to_numpy(),
        "ema21": ema(c, 21).to_numpy(),
        "ema50": ema(c, 50).to_numpy(),
        "rsi": rsi(c, 14).to_numpy(),
        "macd": macd.to_numpy(),
        "macd_signal": sig.to_numpy(),
        "macd_hist": (macd - sig).to_numpy(),
    }


def _matches(pattern: str, s: dict[str, np.ndarray], c: np.ndarray, lo: np.ndarray, hi: np.ndarray, i: int) -> bool:
    e9, e21, e50 = s["ema9"][i], s["ema21"][i], s["ema50"][i]
    bull_stack, bear_stack = e9 > e21 > e50, e9 < e21 < e50
    if pattern == "any":
        return True
    if pattern == "trend":
        slope = (s["ema21"][i] - s["ema21"][i - 10]) / c[i]
        return (bull_stack and c[i] > e21 and slope > 0.001) or (bear_stack and c[i] < e21 and slope < -0.001)
    if pattern == "pullback":
        return (bull_stack and lo[i] <= e21 < c[i]) or (bear_stack and hi[i] >= e21 > c[i])
    if pattern == "ema_cross":
        d0, d1 = s["ema9"][i] - s["ema21"][i], s["ema9"][i - 1] - s["ema21"][i - 1]
        return d0 * d1 < 0
    if pattern == "macd_cross":
        h0, h1 = s["macd_hist"][i], s["macd_hist"][i - 1]
        return h0 * h1 < 0
    if pattern == "rsi_extreme":
        return s["rsi"][i] < 30 or s["rsi"][i] > 70
    return True


def _f(v) -> float | None:
    v = float(v)
    return v if math.isfinite(v) else None


def _readout(r: dict, i: int) -> dict:
    """What the indicators say at bar i, a lean (-1..1) and plain-English hints."""
    s, c, hi, lo = r["series"], r["close"], r["high"], r["low"]
    price = c[i]
    e9, e21, e50 = s["ema9"][i], s["ema21"][i], s["ema50"][i]
    rv, mh, mh1 = s["rsi"][i], s["macd_hist"][i], s["macd_hist"][i - 1]
    atr_pct = 100 * float(np.mean(hi[i - 13 : i + 1] - lo[i - 13 : i + 1])) / price
    hints: list[str] = []

    if e9 > e21 > e50:
        ema_state, ema_vote = "bullish", 1.0
        hints.append("EMAs stacked bullish (9 > 21 > 50): trend-followers look for longs, ideally on pullbacks.")
    elif e9 < e21 < e50:
        ema_state, ema_vote = "bearish", -1.0
        hints.append("EMAs stacked bearish (9 < 21 < 50): rallies into the EMAs often get sold.")
    else:
        ema_state, ema_vote = "mixed", 0.5 if price > e21 else -0.5
        hints.append("EMAs are tangled: no clean trend, so direction calls are closer to a coin flip.")

    if rv < 30:
        rsi_state, rsi_vote = "oversold", 1.0
        hints.append(f"RSI {rv:.0f} is oversold. Bounces are common, but in strong downtrends RSI can stay low.")
    elif rv > 70:
        rsi_state, rsi_vote = "overbought", -1.0
        hints.append(f"RSI {rv:.0f} is overbought. Pullbacks are common, but strong trends can stay overbought.")
    else:
        rsi_state, rsi_vote = ("bullish", 0.5) if rv >= 50 else ("bearish", -0.5)
        hints.append(f"RSI {rv:.0f} is neutral with a {'bullish' if rv >= 50 else 'bearish'} tilt (above/below 50).")

    if mh * mh1 < 0:
        macd_state, macd_vote = ("bull cross", 1.0) if mh > 0 else ("bear cross", -1.0)
        hints.append(f"MACD just crossed {'above' if mh > 0 else 'below'} its signal line: fresh {'bullish' if mh > 0 else 'bearish'} momentum.")
    elif mh > 0:
        rising = mh > mh1
        macd_state, macd_vote = ("bullish, rising" if rising else "bullish, fading"), (1.0 if rising else 0.25)
        hints.append("MACD histogram positive and " + ("growing: momentum is building." if rising else "shrinking: upside momentum is fading."))
    else:
        falling = mh < mh1
        macd_state, macd_vote = ("bearish, falling" if falling else "bearish, fading"), (-1.0 if falling else -0.25)
        hints.append("MACD histogram negative and " + ("growing: selling momentum is building." if falling else "shrinking: downside momentum is fading."))

    hints.append(f"Average candle range is {atr_pct:.2f}%. Moves smaller than ~0.1% are eaten by fees in real trading.")
    lean = (ema_vote + rsi_vote + macd_vote) / 3
    from .candles import DETECTORS

    candle_patterns = [pid for pid, hits in r["cp"].items() if hits[i] and DETECTORS[pid][1] != 0]
    return {
        "price": _f(price),
        "ema9": _f(e9), "ema21": _f(e21), "ema50": _f(e50), "ema_state": ema_state,
        "rsi": _f(rv), "rsi_state": rsi_state,
        "macd_hist": _f(mh), "macd_state": macd_state,
        "atr_pct": _f(atr_pct),
        "lean": round(float(lean), 3),
        "lean_label": "up" if lean > 0.3 else "down" if lean < -0.3 else "mixed",
        "hints": hints,
        "candle_patterns": candle_patterns,
    }


def _bars(r: dict, a: int, b: int) -> dict:
    """Candles and indicator values for bars [a, b)."""
    return {
        "candles": [
            {"time": int(r["time"][k]), "open": float(r["open"][k]), "high": float(r["high"][k]),
             "low": float(r["low"][k]), "close": float(r["close"][k]), "volume": float(r["volume"][k])}
            for k in range(a, b)
        ],
        "series": {name: [_f(v) for v in arr[a:b]] for name, arr in r["series"].items()},
    }


def _gc():
    now = time.time()
    for k in [k for k, v in _ROUNDS.items() if now - v["created"] > _ROUND_TTL]:
        del _ROUNDS[k]
    while len(_ROUNDS) > 500:
        del _ROUNDS[next(iter(_ROUNDS))]


# ----------------------------------------------------------------------------- public API
async def start(symbol: str, tf: str, horizon: int, pattern: str, at: int | None, seed: str | None = None) -> dict:
    if at is not None and at > time.time() - data.TIMEFRAMES[tf] * (horizon + 1):
        raise ValueError("that moment is too recent - its future candles have not happened yet")
    from .candles import DETECTORS, detect_all

    rng = np.random.default_rng(zlib.crc32(seed.encode()) if seed else None)
    df, source = await _load(symbol, tf, at, rng)
    s = _series(df)
    r = {
        "created": time.time(), "symbol": symbol, "tf": tf, "horizon": horizon, "source": source,
        "time": np.array([int(t.timestamp()) for t in df.index]),
        "open": df["open"].to_numpy(), "high": df["high"].to_numpy(), "low": df["low"].to_numpy(),
        "close": df["close"].to_numpy(), "volume": df["volume"].to_numpy(), "series": s,
        "cp": detect_all(df),
    }
    n = len(df)
    first = WARMUP + CONTEXT
    if n < first + horizon + 1:
        raise ValueError("not enough candles after that date - pick an earlier date")

    if at is not None:
        # Exchanges answer a pre-listing start with their earliest candles, so check we got the asked-for date.
        if not r["time"][first] <= at <= r["time"][n - horizon - 1]:
            earliest = time.strftime("%Y-%m-%d", time.gmtime(int(r["time"][first])))
            raise ValueError(f"no {symbol} {tf} candles around that date - history here starts around {earliest}")
        d = int(np.searchsorted(r["time"], at, side="right")) - 1
    else:
        # keep room to continue the session for a few steps
        last = max(first, min(n - horizon - 1, n - horizon * 6))
        if pattern == "volatile":
            rngpct = (r["high"] - r["low"]) / r["close"]
            atr = pd.Series(rngpct).rolling(14).mean().to_numpy()
            cut = np.nanquantile(atr[first:], 0.85)
            cand = [i for i in range(first, last + 1) if atr[i] >= cut]
        elif pattern == "candle":
            strong = [h for pid, h in r["cp"].items() if DETECTORS[pid][1] != 0 and DETECTORS[pid][0] >= 2]
            any_hit = np.logical_or.reduce(strong)
            cand = [i for i in range(first, last + 1) if any_hit[i]]
        else:
            cand = [i for i in range(first, last + 1) if _matches(pattern, s, r["close"], r["low"], r["high"], i)]
        d = int(rng.choice(cand)) if cand else int(rng.integers(first, last + 1))

    r["d0"] = d
    rid = secrets.token_urlsafe(9)
    _gc()
    _ROUNDS[rid] = r
    return {
        "id": rid, "symbol": symbol, "tf": tf, "horizon": horizon, "step_seconds": data.TIMEFRAMES[tf],
        "pattern": pattern, "pattern_label": PATTERNS[pattern], "source": source,
        **_bars(r, WARMUP, d + 1),
        "readout": _readout(r, d),
        "max_steps": min(MAX_STEPS, (n - 1 - d) // horizon),
    }


def reveal(rid: str, step: int) -> dict:
    r = _ROUNDS.get(rid)
    if r is None:
        raise KeyError("round expired - start a new chart")
    h, n = r["horizon"], len(r["close"])
    d = r["d0"] + step * h
    if step < 0 or d + h >= n or step >= MAX_STEPS:
        raise ValueError("no more candles in this session - start a new chart")
    c = r["close"]
    entry, exit_ = float(c[d]), float(c[d + h])
    hi, lo = float(r["high"][d + 1 : d + h + 1].max()), float(r["low"][d + 1 : d + h + 1].min())
    direction = "up" if exit_ > entry else "down" if exit_ < entry else "flat"
    ro = _readout(r, d)
    nd = d + h
    has_more = step + 1 < MAX_STEPS and nd + h < n
    return {
        "step": step,
        "decision_time": int(r["time"][d]),
        "exit_time": int(r["time"][d + h]),
        "entry": entry, "exit": exit_,
        "change_pct": 100 * (exit_ / entry - 1),
        "max_up_pct": 100 * (hi / entry - 1),
        "max_down_pct": 100 * (lo / entry - 1),
        "direction": direction,
        "indicators_lean": ro["lean_label"],
        "indicators_right": None if ro["lean_label"] == "mixed" or direction == "flat" else ro["lean_label"] == direction,
        "source": r["source"],
        **_bars(r, d + 1, d + h + 1),
        "has_more": has_more,
        "next_readout": _readout(r, nd) if has_more else None,
    }


def peek(rid: str, step: int) -> dict:
    """The first candle of the prediction window, for the Peek power-up."""
    r = _ROUNDS.get(rid)
    if r is None:
        raise KeyError("round expired - start a new chart")
    d = r["d0"] + step * r["horizon"]
    if step < 0 or d + r["horizon"] >= len(r["close"]):
        raise ValueError("no more candles in this session - start a new chart")
    return _bars(r, d + 1, d + 2)
