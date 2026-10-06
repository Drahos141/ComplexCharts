"""Market data: Hyperliquid (primary, all coins), Binance (fallback for BTC/ETH), synthetic (offline demo)."""
from __future__ import annotations

import asyncio
import os
import ssl
import time

import httpx
import numpy as np
import pandas as pd

SYMBOLS = ["BTC", "ETH", "HYPE"]
TIMEFRAMES = {"1m": 60, "3m": 180, "5m": 300, "15m": 900, "30m": 1800, "1h": 3600}

HYPERLIQUID_URL = "https://api.hyperliquid.xyz/info"
BINANCE_URL = "https://api.binance.com/api/v3/klines"

# Short TTL cache so many UI widgets polling at once hit the exchange only once.
_CACHE: dict[tuple[str, str, int], tuple[float, pd.DataFrame, str]] = {}
_CACHE_TTL = 10.0
# Honour SSL_CERT_FILE so the container works behind TLS-inspecting proxies/antivirus (see certs/README).
_SSL = ssl.create_default_context(cafile=os.getenv("SSL_CERT_FILE") or None)
_LOCKS: dict[tuple[str, str, int], asyncio.Lock] = {}


def _to_frame(rows: list[dict]) -> pd.DataFrame:
    df = pd.DataFrame(rows)
    df["time"] = pd.to_datetime(df["time"], unit="ms", utc=True)
    for col in ("open", "high", "low", "close", "volume"):
        df[col] = df[col].astype(float)
    return df.drop_duplicates("time").sort_values("time").set_index("time")


async def _fetch_hyperliquid(client: httpx.AsyncClient, symbol: str, tf: str, limit: int) -> pd.DataFrame:
    end = int(time.time() * 1000)
    start = end - TIMEFRAMES[tf] * 1000 * (limit + 5)
    payload = {"type": "candleSnapshot", "req": {"coin": symbol, "interval": tf, "startTime": start, "endTime": end}}
    r = await client.post(HYPERLIQUID_URL, json=payload)
    r.raise_for_status()
    data = r.json()
    if not data:
        raise ValueError("empty hyperliquid response")
    rows = [
        {"time": c["t"], "open": c["o"], "high": c["h"], "low": c["l"], "close": c["c"], "volume": c["v"]}
        for c in data
    ]
    return _to_frame(rows).tail(limit)


async def _fetch_binance(client: httpx.AsyncClient, symbol: str, tf: str, limit: int) -> pd.DataFrame:
    if symbol not in ("BTC", "ETH"):
        raise ValueError("binance fallback only for BTC/ETH")
    r = await client.get(BINANCE_URL, params={"symbol": f"{symbol}USDT", "interval": tf, "limit": min(limit, 1000)})
    r.raise_for_status()
    rows = [
        {"time": k[0], "open": k[1], "high": k[2], "low": k[3], "close": k[4], "volume": k[5]}
        for k in r.json()
    ]
    return _to_frame(rows)


def _synthetic(symbol: str, tf: str, limit: int) -> pd.DataFrame:
    """Geometric random walk so the app still works fully offline. Clearly flagged as 'synthetic' in the UI."""
    base = {"BTC": 85000.0, "ETH": 3200.0, "HYPE": 40.0}[symbol]
    step = TIMEFRAMES[tf]
    seed = int(time.time() // step) + hash(symbol + tf) % 1000
    rng = np.random.default_rng(seed)
    vol = 0.0012 * np.sqrt(step / 60)
    rets = rng.normal(0, vol, limit) + 0.15 * vol * np.sin(np.arange(limit) / 25)
    close = base * np.exp(np.cumsum(rets))
    open_ = np.concatenate([[base], close[:-1]])
    spread = np.abs(rng.normal(0, vol, limit)) * close
    end = int(time.time() // step) * step
    times = (np.arange(limit) - limit + 1) * step + end
    rows = [
        {
            "time": int(t) * 1000,
            "open": o,
            "high": max(o, c) + s,
            "low": min(o, c) - s,
            "close": c,
            "volume": float(rng.lognormal(3, 0.6)),
        }
        for t, o, c, s in zip(times, open_, close, spread)
    ]
    return _to_frame(rows)


async def get_candles(symbol: str, tf: str, limit: int = 500) -> tuple[pd.DataFrame, str]:
    symbol = symbol.upper()
    if symbol not in SYMBOLS:
        raise ValueError(f"unsupported symbol {symbol}")
    if tf not in TIMEFRAMES:
        raise ValueError(f"unsupported timeframe {tf}")

    key = (symbol, tf, limit)
    async with _LOCKS.setdefault(key, asyncio.Lock()):
        hit = _CACHE.get(key)
        if hit and time.time() - hit[0] < _CACHE_TTL:
            return hit[1], hit[2]

        df, source = None, "synthetic"
        async with httpx.AsyncClient(timeout=10, verify=_SSL) as client:
            for name, fn in (("hyperliquid", _fetch_hyperliquid), ("binance", _fetch_binance)):
                try:
                    df = await fn(client, symbol, tf, limit)
                    if len(df) >= 60:
                        source = name
                        break
                except Exception:
                    df = None
        if df is None or source == "synthetic":
            df = _synthetic(symbol, tf, limit)
        _CACHE[key] = (time.time(), df, source)
        return df, source
