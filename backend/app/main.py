"""FastAPI entrypoint: JSON API under /api and the built React SPA at /."""
from __future__ import annotations

import asyncio
import math
import os
import time
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from . import data, indicators, models, strategies


@asynccontextmanager
async def lifespan(_: FastAPI):
    async def warm():
        """Pre-compute the overview so the first page load is instant."""
        try:
            await overview()
            await analysis(symbol="BTC", tf="5m", horizon=12, bars=240)
        except Exception as exc:  # network may be down at boot; requests will retry lazily
            print(f"[warmup] skipped: {exc}")

    task = asyncio.create_task(warm())
    yield
    task.cancel()


app = FastAPI(title="ComplexCharts API", version="1.0.0", lifespan=lifespan)
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])

_RESULT_CACHE: dict[tuple, tuple[float, dict]] = {}


async def _cached(key: tuple, ttl: float, fn):
    hit = _RESULT_CACHE.get(key)
    if hit and time.time() - hit[0] < ttl:
        return hit[1]
    value = await fn()
    _RESULT_CACHE[key] = (time.time(), value)
    return value


def _clean(o):
    """Replace NaN/inf with None so the payload is valid JSON."""
    if isinstance(o, float):
        return o if math.isfinite(o) else None
    if isinstance(o, dict):
        return {k: _clean(v) for k, v in o.items()}
    if isinstance(o, (list, tuple)):
        return [_clean(v) for v in o]
    return o


def _check(symbol: str, tf: str) -> str:
    symbol = symbol.upper()
    if symbol not in data.SYMBOLS:
        raise HTTPException(400, f"symbol must be one of {data.SYMBOLS}")
    if tf not in data.TIMEFRAMES:
        raise HTTPException(400, f"tf must be one of {list(data.TIMEFRAMES)}")
    return symbol


@app.get("/api/health")
async def health():
    return {"ok": True}


@app.get("/api/meta")
async def meta():
    return {
        "symbols": data.SYMBOLS,
        "timeframes": list(data.TIMEFRAMES),
        "models": [m.__dict__ for m in models.MODELS],
        "strategies": [{"key": k, **v} for k, v in strategies.STRATEGIES.items()],
        "indicator_count": 44,
    }


@app.get("/api/analysis")
async def analysis(symbol: str = "BTC", tf: str = "5m", horizon: int = Query(12, ge=1, le=60), bars: int = Query(240, ge=50, le=480)):
    symbol = _check(symbol, tf)

    async def build():
        df, source = await data.get_candles(symbol, tf, 500)

        def work():
            x = indicators.compute(df)
            a = indicators.analyze(df, x)
            fc = models.forecast(df, x, H=horizon)
            sig = strategies.trade_signal(df, x, a, fc)
            tail = df.tail(bars)
            candles = [
                {"time": int(t.timestamp()), "open": r.open, "high": r.high, "low": r.low, "close": r.close, "volume": r.volume}
                for t, r in tail.iterrows()
            ]
            return {
                "symbol": symbol, "tf": tf, "source": source, "updated": int(time.time()),
                "candles": candles, "series": indicators.chart_series(df, x, bars),
                "analysis": a, "forecast": fc, "signal": sig,
            }

        return _clean(await asyncio.to_thread(work))

    return await _cached(("analysis", symbol, tf, horizon, bars), 8, build)


@app.get("/api/overview")
async def overview():
    """Every coin x every timeframe: fast ensemble forecast + indicator rating."""

    async def one(symbol: str, tf: str):
        df, source = await data.get_candles(symbol, tf, 500)

        def work():
            x = indicators.compute(df)
            a = indicators.analyze(df, x)
            fc = models.forecast(df, x, H=5, n_eval=30, fast=True)
            return {"tf": tf, "rating": a["rating"], "score": a["overall"], "change_pct": fc["change_pct"],
                    "prob_up": fc["prob_up"], "hit_rate": fc["ensemble"]["hit_rate"], "source": source,
                    "spark": [float(v) for v in df["close"].tail(60)]}

        return await asyncio.to_thread(work)

    async def coin(symbol: str):
        rows = await asyncio.gather(*(one(symbol, tf) for tf in data.TIMEFRAMES))
        h1, _ = await data.get_candles(symbol, "1h", 500)
        last = float(h1["close"].iloc[-1])
        prev = float(h1["close"].iloc[-25]) if len(h1) > 25 else float(h1["close"].iloc[0])
        return {"symbol": symbol, "price": last, "change24h": (last / prev - 1) * 100,
                "high24h": float(h1["high"].tail(24).max()), "low24h": float(h1["low"].tail(24).min()),
                "timeframes": rows}

    async def build():
        coins = await asyncio.gather(*(coin(s) for s in data.SYMBOLS))
        return _clean({"updated": int(time.time()), "coins": coins})

    return await _cached(("overview",), 20, build)


@app.get("/api/backtest")
async def backtest(symbol: str = "BTC", tf: str = "5m", strategy: str = "ema_cross", fee: float = Query(0.045, ge=0, le=1)):
    symbol = _check(symbol, tf)
    if strategy not in strategies.STRATEGIES:
        raise HTTPException(400, f"strategy must be one of {list(strategies.STRATEGIES)}")

    async def build():
        df, source = await data.get_candles(symbol, tf, 1000)

        def work():
            x = indicators.compute(df)
            res = strategies.backtest(strategy, df, x, tf, fee / 100)
            res["source"] = source
            res["symbol"], res["tf"] = symbol, tf
            res["period"] = {"start": int(df.index[0].timestamp()), "end": int(df.index[-1].timestamp()), "bars": len(df)}
            return res

        return _clean(await asyncio.to_thread(work))

    return await _cached(("bt", symbol, tf, strategy, fee), 30, build)


@app.get("/api/backtest/compare")
async def backtest_compare(symbol: str = "BTC", tf: str = "5m", fee: float = Query(0.045, ge=0, le=1)):
    symbol = _check(symbol, tf)

    async def build():
        df, source = await data.get_candles(symbol, tf, 1000)

        def work():
            x = indicators.compute(df)
            rows = []
            for key in strategies.STRATEGIES:
                r = strategies.backtest(key, df, x, tf, fee / 100)
                rows.append({"key": key, "name": r["name"], "style": r["style"], "lesson": r["lesson"],
                             "current_position": r["current_position"], **r["metrics"]})
            return {"symbol": symbol, "tf": tf, "source": source, "rows": rows}

        return _clean(await asyncio.to_thread(work))

    return await _cached(("btc", symbol, tf, fee), 30, build)


# ----------------------------------------------------------------------------- static SPA
STATIC_DIR = Path(os.getenv("STATIC_DIR", Path(__file__).resolve().parent.parent / "static"))
if STATIC_DIR.exists():
    app.mount("/assets", StaticFiles(directory=STATIC_DIR / "assets"), name="assets")

    @app.get("/{path:path}", include_in_schema=False)
    async def spa(path: str):
        if path.startswith("api/"):
            raise HTTPException(404)
        f = STATIC_DIR / path
        if path and f.is_file():
            return FileResponse(f)
        return FileResponse(STATIC_DIR / "index.html")
