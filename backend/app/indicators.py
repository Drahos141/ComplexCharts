"""40+ technical indicators, their signal interpretation and ML feature engineering.

Every indicator is implemented directly on pandas/numpy so the image stays slim and has no native TA deps.
Convention for `score`: +1 strongly bullish ... -1 strongly bearish. Oscillators use the short-term
mean-reversion reading (overbought = bearish), trend tools use the trend-following reading.
"""
from __future__ import annotations

import math

import numpy as np
import pandas as pd


# ----------------------------------------------------------------------------- primitives
def sma(s: pd.Series, n: int) -> pd.Series:
    return s.rolling(n).mean()


def ema(s: pd.Series, n: int) -> pd.Series:
    return s.ewm(span=n, adjust=False).mean()


def rma(s: pd.Series, n: int) -> pd.Series:
    """Wilder's smoothing."""
    return s.ewm(alpha=1 / n, adjust=False).mean()


def wma(s: pd.Series, n: int) -> pd.Series:
    w = np.arange(1, n + 1, dtype=float)
    return s.rolling(n).apply(lambda x: np.dot(x, w) / w.sum(), raw=True)


def true_range(df: pd.DataFrame) -> pd.Series:
    prev = df["close"].shift()
    return pd.concat([df["high"] - df["low"], (df["high"] - prev).abs(), (df["low"] - prev).abs()], axis=1).max(axis=1)


def rsi(s: pd.Series, n: int = 14) -> pd.Series:
    d = s.diff()
    up, down = rma(d.clip(lower=0), n), rma(-d.clip(upper=0), n)
    return 100 - 100 / (1 + up / down.replace(0, np.nan))


def _clip(x: float, lo: float = -1.0, hi: float = 1.0) -> float:
    if x is None or not math.isfinite(x):
        return 0.0
    return max(lo, min(hi, x))


def _f(x) -> float | None:
    try:
        x = float(x)
    except (TypeError, ValueError):
        return None
    return x if math.isfinite(x) else None


# ----------------------------------------------------------------------------- full computation
def compute(df: pd.DataFrame) -> pd.DataFrame:
    """Return a frame with every indicator column needed for analysis, charts and features."""
    o, h, l, c, v = df["open"], df["high"], df["low"], df["close"], df["volume"]
    x = pd.DataFrame(index=df.index)
    tr = true_range(df)

    # --- trend
    for n in (20, 50):
        x[f"sma{n}"] = sma(c, n)
    for n in (9, 21, 50, 200):
        x[f"ema{n}"] = ema(c, n)
    x["wma20"] = wma(c, 20)
    half = wma(c, 10)
    x["hma21"] = wma(2 * half - wma(c, 21), int(math.sqrt(21)))
    e1 = ema(c, 21)
    e2 = ema(e1, 21)
    x["dema21"] = 2 * e1 - e2
    x["tema21"] = 3 * e1 - 3 * e2 + ema(e2, 21)

    tp = (h + l + c) / 3
    day = df.index.floor("D")
    x["vwap"] = (tp * v).groupby(day).cumsum() / v.groupby(day).cumsum().replace(0, np.nan)
    x["vwma20"] = (c * v).rolling(20).sum() / v.rolling(20).sum()

    x["macd"] = ema(c, 12) - ema(c, 26)
    x["macd_signal"] = ema(x["macd"], 9)
    x["macd_hist"] = x["macd"] - x["macd_signal"]
    x["ppo"] = 100 * x["macd"] / ema(c, 26)

    atr14 = rma(tr, 14)
    x["atr"] = atr14
    up_move, down_move = h.diff(), -l.diff()
    plus_dm = np.where((up_move > down_move) & (up_move > 0), up_move, 0.0)
    minus_dm = np.where((down_move > up_move) & (down_move > 0), down_move, 0.0)
    x["plus_di"] = 100 * rma(pd.Series(plus_dm, index=df.index), 14) / atr14
    x["minus_di"] = 100 * rma(pd.Series(minus_dm, index=df.index), 14) / atr14
    dx = 100 * (x["plus_di"] - x["minus_di"]).abs() / (x["plus_di"] + x["minus_di"]).replace(0, np.nan)
    x["adx"] = rma(dx, 14)

    x["aroon_up"] = 100 * h.rolling(26).apply(np.argmax, raw=True) / 25
    x["aroon_down"] = 100 * l.rolling(26).apply(np.argmin, raw=True) / 25

    x["tenkan"] = (h.rolling(9).max() + l.rolling(9).min()) / 2
    x["kijun"] = (h.rolling(26).max() + l.rolling(26).min()) / 2
    x["span_a"] = ((x["tenkan"] + x["kijun"]) / 2).shift(26)
    x["span_b"] = ((h.rolling(52).max() + l.rolling(52).min()) / 2).shift(26)

    x["psar"] = _psar(df)
    x["supertrend"], x["st_dir"] = _supertrend(df, 10, 3.0)
    t1 = ema(ema(ema(c, 15), 15), 15)
    x["trix"] = 100 * t1.pct_change()
    x["linreg_slope"] = c.rolling(20).apply(lambda y: np.polyfit(np.arange(len(y)), y, 1)[0], raw=True) / c

    # --- momentum
    x["rsi"] = rsi(c, 14)
    ll14, hh14 = l.rolling(14).min(), h.rolling(14).max()
    x["stoch_k"] = sma(100 * (c - ll14) / (hh14 - ll14).replace(0, np.nan), 3)
    x["stoch_d"] = sma(x["stoch_k"], 3)
    r = x["rsi"]
    srsi = 100 * (r - r.rolling(14).min()) / (r.rolling(14).max() - r.rolling(14).min()).replace(0, np.nan)
    x["stochrsi_k"] = sma(srsi, 3)
    x["stochrsi_d"] = sma(x["stochrsi_k"], 3)
    md = tp.rolling(20).apply(lambda y: np.mean(np.abs(y - y.mean())), raw=True)
    x["cci"] = (tp - sma(tp, 20)) / (0.015 * md)
    x["willr"] = -100 * (hh14 - c) / (hh14 - ll14).replace(0, np.nan)
    x["roc"] = 100 * c.pct_change(12)
    x["mom"] = c - c.shift(10)
    mp = (h + l) / 2
    x["ao"] = sma(mp, 5) - sma(mp, 34)
    bp = c - pd.concat([l, c.shift()], axis=1).min(axis=1)
    trr = pd.concat([h, c.shift()], axis=1).max(axis=1) - pd.concat([l, c.shift()], axis=1).min(axis=1)
    avg = lambda n: bp.rolling(n).sum() / trr.rolling(n).sum()  # noqa: E731
    x["uo"] = 100 * (4 * avg(7) + 2 * avg(14) + avg(28)) / 7
    x["bull_power"] = h - ema(c, 13)
    x["bear_power"] = l - ema(c, 13)
    d = c.diff()
    su, sd = d.clip(lower=0).rolling(14).sum(), (-d.clip(upper=0)).rolling(14).sum()
    x["cmo"] = 100 * (su - sd) / (su + sd).replace(0, np.nan)

    # --- volatility
    mid, sd20 = sma(c, 20), c.rolling(20).std()
    x["bb_mid"], x["bb_upper"], x["bb_lower"] = mid, mid + 2 * sd20, mid - 2 * sd20
    x["bb_pctb"] = (c - x["bb_lower"]) / (x["bb_upper"] - x["bb_lower"]).replace(0, np.nan)
    x["bb_width"] = (x["bb_upper"] - x["bb_lower"]) / mid
    kc_mid, atr10 = ema(c, 20), rma(tr, 10)
    x["kc_upper"], x["kc_lower"] = kc_mid + 2 * atr10, kc_mid - 2 * atr10
    x["dc_upper"], x["dc_lower"] = h.rolling(20).max().shift(), l.rolling(20).min().shift()
    x["atr_pct"] = 100 * atr14 / c
    x["zscore"] = (c - mid) / sd20.replace(0, np.nan)
    x["hv"] = 100 * np.log(c).diff().rolling(20).std()

    # --- volume
    x["obv"] = (np.sign(c.diff()).fillna(0) * v).cumsum()
    mf = tp * v
    pos = mf.where(tp > tp.shift(), 0.0).rolling(14).sum()
    neg = mf.where(tp < tp.shift(), 0.0).rolling(14).sum()
    x["mfi"] = 100 - 100 / (1 + pos / neg.replace(0, np.nan))
    mfm = ((c - l) - (h - c)) / (h - l).replace(0, np.nan)
    adl = (mfm.fillna(0) * v).cumsum()
    x["cmf"] = (mfm.fillna(0) * v).rolling(20).sum() / v.rolling(20).sum().replace(0, np.nan)
    x["chaikin"] = ema(adl, 3) - ema(adl, 10)
    x["force"] = ema(c.diff() * v, 13)
    x["vol_ratio"] = v / sma(v, 20).replace(0, np.nan)
    return x


def _psar(df: pd.DataFrame, step: float = 0.02, max_step: float = 0.2) -> pd.Series:
    h, l = df["high"].to_numpy(), df["low"].to_numpy()
    n = len(df)
    out = np.full(n, np.nan)
    if n < 3:
        return pd.Series(out, index=df.index)
    bull, af, ep, sar = True, step, h[0], l[0]
    for i in range(1, n):
        sar = sar + af * (ep - sar)
        if bull:
            sar = min(sar, l[i - 1], l[i - 2] if i > 1 else l[i - 1])
            if l[i] < sar:
                bull, sar, ep, af = False, ep, l[i], step
            elif h[i] > ep:
                ep, af = h[i], min(af + step, max_step)
        else:
            sar = max(sar, h[i - 1], h[i - 2] if i > 1 else h[i - 1])
            if h[i] > sar:
                bull, sar, ep, af = True, ep, h[i], step
            elif l[i] < ep:
                ep, af = l[i], min(af + step, max_step)
        out[i] = sar
    return pd.Series(out, index=df.index)


def _supertrend(df: pd.DataFrame, n: int, mult: float) -> tuple[pd.Series, pd.Series]:
    atr = rma(true_range(df), n).to_numpy()
    hl2 = ((df["high"] + df["low"]) / 2).to_numpy()
    c = df["close"].to_numpy()
    upper, lower = hl2 + mult * atr, hl2 - mult * atr
    st, direction = np.full(len(df), np.nan), np.ones(len(df))
    for i in range(1, len(df)):
        if np.isnan(atr[i - 1]):
            continue
        lower[i] = max(lower[i], lower[i - 1]) if c[i - 1] > lower[i - 1] else lower[i]
        upper[i] = min(upper[i], upper[i - 1]) if c[i - 1] < upper[i - 1] else upper[i]
        if c[i] > upper[i - 1]:
            direction[i] = 1
        elif c[i] < lower[i - 1]:
            direction[i] = -1
        else:
            direction[i] = direction[i - 1]
        st[i] = lower[i] if direction[i] == 1 else upper[i]
    return pd.Series(st, index=df.index), pd.Series(direction, index=df.index)


# ----------------------------------------------------------------------------- interpretation
def _osc(value: float, low: float, high: float) -> float:
    """Map an oscillator to a reversal score: at/below `low` -> +1, at/above `high` -> -1, linear between."""
    mid = (low + high) / 2
    x = _clip((mid - value) / ((high - low) / 2))
    return x ** 3  # mid-range readings stay near neutral, extremes saturate


def _vs(price: float, line: float, scale: float) -> float:
    """Price relative to a line, scaled by ATR so the score saturates at ~1 ATR away."""
    if line is None or not math.isfinite(line) or scale <= 0:
        return 0.0
    return _clip((price - line) / scale)


def analyze(df: pd.DataFrame, x: pd.DataFrame) -> dict:
    last, prev = x.iloc[-1], x.iloc[-2]
    c = float(df["close"].iloc[-1])
    atr = float(last["atr"]) if math.isfinite(last["atr"]) else c * 0.001
    out: list[dict] = []

    def add(key, name, category, value, score, text, fmt="price"):
        score = _clip(score)
        sig = "bullish" if score > 0.15 else "bearish" if score < -0.15 else "neutral"
        out.append({"key": key, "name": name, "category": category, "value": _f(value), "format": fmt,
                    "score": round(score, 3), "signal": sig, "text": text})

    # Trend ------------------------------------------------------------------------------------
    for k, label in (("sma20", "SMA 20"), ("sma50", "SMA 50"), ("ema50", "EMA 50"), ("ema200", "EMA 200"),
                     ("wma20", "WMA 20"), ("dema21", "DEMA 21"), ("tema21", "TEMA 21"), ("vwma20", "VWMA 20")):
        val = last[k]
        rel = "above" if c > val else "below"
        add(k, label, "trend", val, _vs(c, val, atr), f"Price is {rel} the {label} - {'uptrend bias' if c > val else 'downtrend bias'}.")
    add("ema_cross", "EMA 9/21 Cross", "trend", last["ema9"] - last["ema21"], _vs(last["ema9"], last["ema21"], atr * 0.5),
        "Fast EMA above slow EMA - short-term bullish momentum." if last["ema9"] > last["ema21"]
        else "Fast EMA below slow EMA - short-term bearish momentum.")
    hma_slope = last["hma21"] - prev["hma21"]
    add("hma21", "Hull MA 21", "trend", last["hma21"], _clip(hma_slope / (atr * 0.2)),
        f"Hull MA is {'rising' if hma_slope > 0 else 'falling'} - low-lag trend direction.")
    add("vwap", "VWAP (daily)", "trend", last["vwap"], _vs(c, last["vwap"], atr),
        f"Price {'above' if c > last['vwap'] else 'below'} VWAP - {'buyers' if c > last['vwap'] else 'sellers'} in control intraday.")
    hist, phist = last["macd_hist"], prev["macd_hist"]
    add("macd", "MACD (12,26,9)", "trend", hist, _clip(hist / (atr * 0.15)) * 0.7 + (0.3 if hist > phist else -0.3),
        f"Histogram {'positive' if hist > 0 else 'negative'} and {'expanding' if abs(hist) > abs(phist) else 'contracting'}.", "number")
    add("ppo", "PPO", "trend", last["ppo"], _clip(last["ppo"] / 0.2),
        "Percentage price oscillator - normalized MACD comparable across coins.", "number")
    adx, pdi, mdi = last["adx"], last["plus_di"], last["minus_di"]
    strength = _clip((adx - 15) / 20, 0, 1)
    add("adx", "ADX / DMI (14)", "trend", adx, strength * (1 if pdi > mdi else -1),
        f"ADX {adx:.0f}: {'trending' if adx > 25 else 'weak/ranging'} market, {'+DI' if pdi > mdi else '-DI'} dominant.", "number")
    au, ad = last["aroon_up"], last["aroon_down"]
    add("aroon", "Aroon (25)", "trend", au - ad, (au - ad) / 100,
        f"Aroon Up {au:.0f} vs Down {ad:.0f} - {'recent highs' if au > ad else 'recent lows'} dominate.", "number")
    cloud_top, cloud_bot = max(last["span_a"], last["span_b"]), min(last["span_a"], last["span_b"])
    ichi = (0.5 if last["tenkan"] > last["kijun"] else -0.5) + (0.5 if c > cloud_top else -0.5 if c < cloud_bot else 0)
    add("ichimoku", "Ichimoku Cloud", "trend", last["kijun"], ichi,
        f"Price {'above' if c > cloud_top else 'below' if c < cloud_bot else 'inside'} the cloud, Tenkan {'>' if last['tenkan'] > last['kijun'] else '<'} Kijun.")
    add("psar", "Parabolic SAR", "trend", last["psar"], 0.8 if c > last["psar"] else -0.8,
        f"SAR {'below' if c > last['psar'] else 'above'} price - {'long' if c > last['psar'] else 'short'} stop-and-reverse regime.")
    add("supertrend", "Supertrend (10,3)", "trend", last["supertrend"], 0.9 * last["st_dir"],
        f"Supertrend is {'green (long)' if last['st_dir'] > 0 else 'red (short)'}; line acts as trailing stop.")
    add("trix", "TRIX (15)", "trend", last["trix"], _clip(last["trix"] / 0.02),
        "Triple-smoothed rate of change - filters noise.", "number")
    add("linreg", "Linear Regression Slope", "trend", last["linreg_slope"] * 1e4, _clip(last["linreg_slope"] * c / (atr * 0.1)),
        f"20-bar regression slope is {'up' if last['linreg_slope'] > 0 else 'down'} ({last['linreg_slope'] * 1e4:.2f} bp/bar).", "number")

    # Momentum ---------------------------------------------------------------------------------
    rv = last["rsi"]
    add("rsi", "RSI (14)", "momentum", rv, _osc(rv, 30, 70),
        "Oversold - bounce potential." if rv < 30 else "Overbought - pullback risk." if rv > 70
        else f"Neutral zone ({rv:.0f}){', leaning overbought' if rv > 55 else ', leaning oversold' if rv < 45 else ''}.", "number")
    k, dd = last["stoch_k"], last["stoch_d"]
    add("stoch", "Stochastic (14,3,3)", "momentum", k, _osc(k, 20, 80) * 0.7 + (0.3 if k > dd else -0.3),
        f"%K {k:.0f} {'above' if k > dd else 'below'} %D{' - oversold' if k < 20 else ' - overbought' if k > 80 else ''}.", "number")
    sk, sd_ = last["stochrsi_k"], last["stochrsi_d"]
    add("stochrsi", "Stochastic RSI", "momentum", sk, _osc(sk, 20, 80) * 0.7 + (0.3 if sk > sd_ else -0.3),
        f"Fast scalping oscillator at {sk:.0f}.", "number")
    add("cci", "CCI (20)", "momentum", last["cci"], _osc(last["cci"], -100, 100),
        f"CCI {last['cci']:.0f}: {'oversold' if last['cci'] < -100 else 'overbought' if last['cci'] > 100 else 'normal range'}.", "number")
    add("willr", "Williams %R (14)", "momentum", last["willr"], _osc(last["willr"], -80, -20),
        f"%R {last['willr']:.0f}: {'oversold' if last['willr'] < -80 else 'overbought' if last['willr'] > -20 else 'mid range'}.", "number")
    add("roc", "Rate of Change (12)", "momentum", last["roc"], _clip(last["roc"] / (100 * atr / c * 2)),
        f"Price changed {last['roc']:.2f}% over 12 bars.", "percent")
    add("mom", "Momentum (10)", "momentum", last["mom"], _clip(last["mom"] / (atr * 2)),
        f"{'Positive' if last['mom'] > 0 else 'Negative'} 10-bar momentum.", "price")
    ao, pao = last["ao"], prev["ao"]
    add("ao", "Awesome Oscillator", "momentum", ao, _clip(ao / atr) * 0.6 + (0.4 if ao > pao else -0.4),
        f"AO {'above' if ao > 0 else 'below'} zero and {'rising' if ao > pao else 'falling'}.", "price")
    add("uo", "Ultimate Oscillator", "momentum", last["uo"], _osc(last["uo"], 30, 70),
        "Multi-timeframe buying pressure.", "number")
    bull, bear = last["bull_power"], last["bear_power"]
    add("elder", "Elder Ray", "momentum", bull + bear, _clip((bull + bear) / atr),
        f"Bull power {bull:.2f}, bear power {bear:.2f}.", "price")
    add("cmo", "Chande Momentum (14)", "momentum", last["cmo"], _osc(last["cmo"], -50, 50),
        f"CMO {last['cmo']:.0f}: {'oversold' if last['cmo'] < -50 else 'overbought' if last['cmo'] > 50 else 'neutral'}.", "number")

    # Volatility -------------------------------------------------------------------------------
    pb = last["bb_pctb"]
    add("bb_pctb", "Bollinger %B", "volatility", pb, _osc(pb, 0, 1),
        "Below lower band - stretched to downside." if pb < 0 else "Above upper band - stretched to upside." if pb > 1 else f"Inside bands ({pb:.2f}).", "number")
    bw = last["bb_width"]
    squeeze = bw < x["bb_width"].tail(120).quantile(0.2)
    add("bb_width", "Bollinger Bandwidth", "volatility", bw * 100, 0,
        "Squeeze - volatility contraction, breakout likely." if squeeze else "Normal band width.", "percent")
    kc = 0.8 if c > last["kc_upper"] else -0.8 if c < last["kc_lower"] else 0
    add("keltner", "Keltner Channels", "volatility", last["kc_upper"], kc,
        "Breakout above Keltner - strong momentum." if kc > 0 else "Breakdown below Keltner." if kc < 0 else "Inside Keltner channel.")
    dc = 0.9 if c > last["dc_upper"] else -0.9 if c < last["dc_lower"] else 0
    add("donchian", "Donchian Channel (20)", "volatility", last["dc_upper"], dc,
        "New 20-bar high - breakout." if dc > 0 else "New 20-bar low - breakdown." if dc < 0 else "Inside 20-bar range.")
    add("atr", "ATR (14)", "volatility", last["atr_pct"], 0,
        f"Average true range = {last['atr_pct']:.3f}% of price; use it to size stops.", "percent")
    add("zscore", "Z-Score (20)", "volatility", last["zscore"], _osc(last["zscore"], -2, 2),
        f"Price is {last['zscore']:.2f} std devs from its 20-bar mean.", "number")
    add("hv", "Historical Volatility", "volatility", last["hv"], 0,
        f"Per-bar realized volatility {last['hv']:.3f}%.", "percent")

    # Volume -----------------------------------------------------------------------------------
    obv_slope = x["obv"].diff(10).iloc[-1]
    add("obv", "On-Balance Volume", "volume", obv_slope, _clip(obv_slope / (df["volume"].tail(20).mean() * 3)),
        f"OBV {'rising' if obv_slope > 0 else 'falling'} over 10 bars - volume {'confirms buyers' if obv_slope > 0 else 'favours sellers'}.", "number")
    add("mfi", "Money Flow Index (14)", "volume", last["mfi"], _osc(last["mfi"], 20, 80),
        f"MFI {last['mfi']:.0f}: {'oversold' if last['mfi'] < 20 else 'overbought' if last['mfi'] > 80 else 'neutral'}.", "number")
    add("cmf", "Chaikin Money Flow (20)", "volume", last["cmf"], _clip(last["cmf"] / 0.15),
        f"{'Accumulation' if last['cmf'] > 0 else 'Distribution'} ({last['cmf']:.3f}).", "number")
    ch = last["chaikin"]
    add("chaikin", "Chaikin Oscillator", "volume", ch, _clip(ch / (df["volume"].tail(20).mean() + 1e-9)),
        f"A/D momentum {'positive' if ch > 0 else 'negative'}.", "number")
    fi = last["force"]
    add("force", "Force Index (13)", "volume", fi, _clip(fi / (atr * df["volume"].tail(20).mean() + 1e-9) * 3),
        f"{'Buyers' if fi > 0 else 'Sellers'} pushing price with volume.", "number")
    vr = last["vol_ratio"]
    candle = 1 if c >= df["open"].iloc[-1] else -1
    add("vol_spike", "Relative Volume", "volume", vr, candle * _clip((vr - 1) / 2, 0, 1),
        f"Volume is {vr:.2f}x the 20-bar average{' - high-conviction candle' if vr > 1.8 else ''}.", "number")

    # Summary ----------------------------------------------------------------------------------
    cats: dict[str, list[float]] = {}
    for item in out:
        cats.setdefault(item["category"], []).append(item["score"])
    cat_scores = {k: round(float(np.mean(v)), 3) for k, v in cats.items()}
    overall = float(np.mean(list(cat_scores.values())))
    counts = {s: sum(1 for i in out if i["signal"] == s) for s in ("bullish", "bearish", "neutral")}
    return {
        "indicators": out,
        "categories": cat_scores,
        "overall": round(overall, 3),
        "rating": rating(overall),
        "counts": counts,
        "regime": {
            "trending": bool(adx > 25),
            "adx": _f(adx),
            "squeeze": bool(squeeze),
            "atr_pct": _f(last["atr_pct"]),
        },
    }


def rating(score: float) -> str:
    if score > 0.35:
        return "Strong Buy"
    if score > 0.1:
        return "Buy"
    if score < -0.35:
        return "Strong Sell"
    if score < -0.1:
        return "Sell"
    return "Neutral"


# ----------------------------------------------------------------------------- ML features
FEATURES = [
    "r1", "r2", "r3", "r5", "r10", "rsi_n", "stoch_n", "willr_n", "cci_n", "mfi_n", "macd_n", "bb_pctb",
    "bb_width", "atr_n", "adx_n", "di_n", "ema_gap", "sma50_gap", "vwap_gap", "zscore", "cmf", "vol_n",
    "st_dir", "aroon_n", "uo_n",
]


def features(df: pd.DataFrame, x: pd.DataFrame) -> pd.DataFrame:
    c = df["close"]
    lr = np.log(c).diff()
    f = pd.DataFrame(index=df.index)
    for n in (1, 2, 3, 5, 10):
        f[f"r{n}"] = np.log(c / c.shift(n))
    f["rsi_n"] = x["rsi"] / 100 - 0.5
    f["stoch_n"] = x["stoch_k"] / 100 - 0.5
    f["willr_n"] = x["willr"] / 100 + 0.5
    f["cci_n"] = x["cci"] / 200
    f["mfi_n"] = x["mfi"] / 100 - 0.5
    f["macd_n"] = x["macd_hist"] / c
    f["bb_pctb"] = x["bb_pctb"] - 0.5
    f["bb_width"] = x["bb_width"]
    f["atr_n"] = x["atr"] / c
    f["adx_n"] = x["adx"] / 100
    f["di_n"] = (x["plus_di"] - x["minus_di"]) / 100
    f["ema_gap"] = x["ema9"] / x["ema21"] - 1
    f["sma50_gap"] = c / x["sma50"] - 1
    f["vwap_gap"] = c / x["vwap"] - 1
    f["zscore"] = x["zscore"] / 3
    f["cmf"] = x["cmf"]
    f["vol_n"] = np.log(x["vol_ratio"].clip(lower=1e-3))
    f["st_dir"] = x["st_dir"]
    f["aroon_n"] = (x["aroon_up"] - x["aroon_down"]) / 100
    f["uo_n"] = x["uo"] / 100 - 0.5
    f["_vol"] = lr.rolling(20).std()
    return f.replace([np.inf, -np.inf], np.nan)


def chart_series(df: pd.DataFrame, x: pd.DataFrame, tail: int) -> dict:
    """Overlay and oscillator series for the frontend chart."""
    idx = df.index[-tail:]
    ts = idx.as_unit("s").asi8.tolist()

    def ser(col):
        vals = x[col].iloc[-tail:].tolist()
        return [{"time": t, "value": float(vv)} for t, vv in zip(ts, vals) if vv is not None and math.isfinite(vv)]

    return {
        "overlays": {k: ser(k) for k in ("ema9", "ema21", "sma50", "bb_upper", "bb_lower", "vwap", "supertrend")},
        "oscillators": {k: ser(k) for k in ("rsi", "macd", "macd_signal", "macd_hist", "stoch_k", "stoch_d")},
    }
