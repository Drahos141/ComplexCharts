"""Candlestick pattern detectors and real-chart example search.

Rules follow the classic (Nison / Bulkowski) definitions, relaxed for 24/7 crypto where a candle almost always
opens at the previous close: "gap" patterns keep a strict gap and are simply rare. Each detector returns a
boolean array marking the LAST candle of the pattern. Direction: +1 bullish, -1 bearish, 0 neutral/indecision.
"""
from __future__ import annotations

import time
from typing import Callable

import numpy as np
import pandas as pd

from . import practice

FWD = 5  # bars ahead used for follow-through statistics


class C:
    """Shifted views of candle features: c.body(1) is the previous candle's body, etc."""

    def __init__(self, df: pd.DataFrame):
        o, h, l, cl = (df[k].to_numpy(dtype=float) for k in ("open", "high", "low", "close"))
        rng = np.maximum(h - l, 1e-12)
        top, bot = np.maximum(o, cl), np.minimum(o, cl)
        body = top - bot
        sma = pd.Series(cl).rolling(10).mean()
        self.n = len(df)
        self.a = {
            "o": o, "h": h, "l": l, "c": cl, "rng": rng, "body": body, "top": top, "bot": bot,
            "up": h - top, "lo": bot - l, "mid": (top + bot) / 2,
            "avg": pd.Series(body).rolling(14, min_periods=5).mean().shift(1).bfill().to_numpy(),
            "avgr": pd.Series(rng).rolling(14, min_periods=5).mean().shift(1).bfill().to_numpy(),
            "tup": ((pd.Series(cl) > sma) & (sma > sma.shift(4))).to_numpy(),
            "tdn": ((pd.Series(cl) < sma) & (sma < sma.shift(4))).to_numpy(),
        }

    def _s(self, name: str, k: int) -> np.ndarray:
        a = self.a[name]
        if k == 0:
            return a
        out = np.empty_like(a)
        out[:k] = False if a.dtype == bool else np.nan
        out[k:] = a[:-k]
        return out

    def __getattr__(self, name):
        if name in ("a", "n", "_s"):
            raise AttributeError(name)
        return lambda k=0: self._s(name, k)

    # building blocks ---------------------------------------------------------------------------
    def B(self, k=0):
        return self.c(k) > self.o(k)

    def R(self, k=0):
        return self.c(k) < self.o(k)

    def doji(self, k=0):
        return self.body(k) <= 0.1 * self.rng(k)

    def small(self, k=0):
        return self.body(k) <= 0.6 * self.avg(k)

    def big(self, k=0):
        return (self.body(k) >= 1.2 * self.avg(k)) & (self.body(k) >= 0.55 * self.rng(k))

    def maru(self, k=0):
        return self.big(k) & (self.up(k) + self.lo(k) <= 0.08 * self.rng(k))

    def inside(self, k, j):
        """Body of candle k inside body of candle j."""
        return (self.top(k) <= self.top(j)) & (self.bot(k) >= self.bot(j))

    def engulf(self, k, j):
        return (self.top(k) >= self.top(j)) & (self.bot(k) <= self.bot(j)) & (self.body(k) > self.body(j))

    def near(self, x, y, f=0.05):
        return np.abs(x - y) <= f * self.avgr(0)

    def within(self, x, k):
        return (x >= self.bot(k)) & (x <= self.top(k))


Det = Callable[[C], np.ndarray]
# id -> (candles in pattern, direction, detector)
DETECTORS: dict[str, tuple[int, int, Det]] = {}


def p(pid: str, n: int, d: int):
    def wrap(fn: Det):
        DETECTORS[pid] = (n, d, fn)
        return fn
    return wrap


# ----------------------------------------------------------------------------- single candle
p("doji", 1, 0)(lambda x: x.doji() & (x.rng() >= 0.5 * x.avgr()))
p("long_legged_doji", 1, 0)(lambda x: x.doji() & (x.rng() >= 1.3 * x.avgr()) & (x.up() >= 0.3 * x.rng()) & (x.lo() >= 0.3 * x.rng()))
p("rickshaw_man", 1, 0)(lambda x: x.doji() & (np.abs(x.mid() - (x.h() + x.l()) / 2) <= 0.08 * x.rng()) & (x.rng() >= x.avgr()))
p("dragonfly_doji", 1, 1)(lambda x: x.tdn(1) & x.doji() & (x.up() <= 0.1 * x.rng()) & (x.lo() >= 0.6 * x.rng()))
p("gravestone_doji", 1, -1)(lambda x: x.tup(1) & x.doji() & (x.lo() <= 0.1 * x.rng()) & (x.up() >= 0.6 * x.rng()))
p("four_price_doji", 1, 0)(lambda x: (x.h() - x.l()) <= 1e-9 * x.c())
_hammer = lambda x: (x.lo() >= 2 * x.body()) & (x.up() <= 0.1 * x.rng()) & (x.body() >= 0.08 * x.rng())
_star = lambda x: (x.up() >= 2 * x.body()) & (x.lo() <= 0.1 * x.rng()) & (x.body() >= 0.08 * x.rng())
p("hammer", 1, 1)(lambda x: x.tdn(1) & _hammer(x))
p("hanging_man", 1, -1)(lambda x: x.tup(1) & _hammer(x))
p("inverted_hammer", 1, 1)(lambda x: x.tdn(1) & _star(x))
p("shooting_star", 1, -1)(lambda x: x.tup(1) & _star(x))
p("bullish_marubozu", 1, 1)(lambda x: x.maru() & x.B())
p("bearish_marubozu", 1, -1)(lambda x: x.maru() & x.R())
p("opening_marubozu_bull", 1, 1)(lambda x: x.big() & x.B() & (x.lo() <= 0.03 * x.rng()) & (x.up() > 0.08 * x.rng()))
p("opening_marubozu_bear", 1, -1)(lambda x: x.big() & x.R() & (x.up() <= 0.03 * x.rng()) & (x.lo() > 0.08 * x.rng()))
p("closing_marubozu_bull", 1, 1)(lambda x: x.big() & x.B() & (x.up() <= 0.03 * x.rng()) & (x.lo() > 0.08 * x.rng()))
p("closing_marubozu_bear", 1, -1)(lambda x: x.big() & x.R() & (x.lo() <= 0.03 * x.rng()) & (x.up() > 0.08 * x.rng()))
p("spinning_top", 1, 0)(lambda x: (x.body() > 0.1 * x.rng()) & (x.body() <= 0.3 * x.rng()) & (x.up() > x.body()) & (x.lo() > x.body()))
p("high_wave", 1, 0)(lambda x: (x.body() <= 0.2 * x.rng()) & (x.up() >= 0.35 * x.rng()) & (x.lo() >= 0.35 * x.rng()) & (x.rng() >= 1.5 * x.avgr()))
p("long_bull_candle", 1, 1)(lambda x: x.B() & (x.body() >= 2 * x.avg()))
p("long_bear_candle", 1, -1)(lambda x: x.R() & (x.body() >= 2 * x.avg()))
p("short_line", 1, 0)(lambda x: (x.body() <= 0.4 * x.avg()) & (x.rng() <= 0.6 * x.avgr()) & (x.body() > 0.1 * x.rng()))
p("bullish_belt_hold", 1, 1)(lambda x: x.tdn(1) & x.B() & (x.lo() <= 0.02 * x.rng()) & (x.body() >= 1.5 * x.avg()))
p("bearish_belt_hold", 1, -1)(lambda x: x.tup(1) & x.R() & (x.up() <= 0.02 * x.rng()) & (x.body() >= 1.5 * x.avg()))
p("takuri", 1, 1)(lambda x: x.tdn(1) & (x.lo() >= 3 * x.body()) & (x.up() <= 0.05 * x.rng()) & (x.body() >= 0.05 * x.rng()))
p("pin_bar_bull", 1, 1)(lambda x: (x.lo() >= 0.66 * x.rng()) & (x.body() <= 0.25 * x.rng())
                         & (x.l() < np.fmin.reduce([x.l(k) for k in range(1, 6)])))
p("pin_bar_bear", 1, -1)(lambda x: (x.up() >= 0.66 * x.rng()) & (x.body() <= 0.25 * x.rng())
                          & (x.h() > np.fmax.reduce([x.h(k) for k in range(1, 6)])))
p("wide_range_bar", 1, 0)(lambda x: x.rng() >= 2.5 * x.avgr())
p("nr7", 1, 0)(lambda x: x.rng() < np.fmin.reduce([x.rng(k) for k in range(1, 7)]))

# ----------------------------------------------------------------------------- two candles
p("bullish_engulfing", 2, 1)(lambda x: x.tdn(2) & x.R(1) & x.B() & x.engulf(0, 1))
p("bearish_engulfing", 2, -1)(lambda x: x.tup(2) & x.B(1) & x.R() & x.engulf(0, 1))
p("bullish_harami", 2, 1)(lambda x: x.tdn(2) & x.R(1) & x.big(1) & x.B() & x.inside(0, 1) & (x.body() <= 0.5 * x.body(1)) & ~x.doji())
p("bearish_harami", 2, -1)(lambda x: x.tup(2) & x.B(1) & x.big(1) & x.R() & x.inside(0, 1) & (x.body() <= 0.5 * x.body(1)) & ~x.doji())
p("bullish_harami_cross", 2, 1)(lambda x: x.tdn(2) & x.R(1) & x.big(1) & x.doji() & x.inside(0, 1))
p("bearish_harami_cross", 2, -1)(lambda x: x.tup(2) & x.B(1) & x.big(1) & x.doji() & x.inside(0, 1))
p("piercing_line", 2, 1)(lambda x: x.tdn(2) & x.R(1) & x.big(1) & x.B() & (x.o() <= x.c(1) * 1.0002) & (x.c() > x.mid(1)) & (x.c() < x.o(1)))
p("dark_cloud_cover", 2, -1)(lambda x: x.tup(2) & x.B(1) & x.big(1) & x.R() & (x.o() >= x.c(1) * 0.9998) & (x.c() < x.mid(1)) & (x.c() > x.o(1)))
p("tweezer_bottom", 2, 1)(lambda x: x.tdn(2) & x.R(1) & x.B() & x.near(x.l(), x.l(1)))
p("tweezer_top", 2, -1)(lambda x: x.tup(2) & x.B(1) & x.R() & x.near(x.h(), x.h(1)))
p("bullish_kicker", 2, 1)(lambda x: x.R(1) & x.big(1) & x.B() & x.big() & (x.l() > x.o(1)))
p("bearish_kicker", 2, -1)(lambda x: x.B(1) & x.big(1) & x.R() & x.big() & (x.h() < x.o(1)))
p("bullish_counterattack", 2, 1)(lambda x: x.tdn(2) & x.R(1) & x.big(1) & x.B() & x.big() & x.near(x.c(), x.c(1)) & (x.o() < x.c(1) - 0.5 * x.body(1)))
p("bearish_counterattack", 2, -1)(lambda x: x.tup(2) & x.B(1) & x.big(1) & x.R() & x.big() & x.near(x.c(), x.c(1)) & (x.o() > x.c(1) + 0.5 * x.body(1)))
p("on_neck", 2, -1)(lambda x: x.tdn(2) & x.R(1) & x.big(1) & x.B() & x.small() & (x.o() < x.l(1)) & x.near(x.c(), x.l(1)))
p("in_neck", 2, -1)(lambda x: x.tdn(2) & x.R(1) & x.big(1) & x.B() & (x.o() < x.l(1)) & (x.c() >= x.c(1)) & (x.c() <= x.c(1) + 0.1 * x.body(1)))
p("thrusting", 2, -1)(lambda x: x.tdn(2) & x.R(1) & x.big(1) & x.B() & (x.o() < x.l(1)) & (x.c() > x.c(1) + 0.1 * x.body(1)) & (x.c() < x.mid(1)))
p("bullish_separating_lines", 2, 1)(lambda x: x.tup(2) & x.R(1) & x.B() & x.big() & x.near(x.o(), x.o(1)))
p("bearish_separating_lines", 2, -1)(lambda x: x.tdn(2) & x.B(1) & x.R() & x.big() & x.near(x.o(), x.o(1)))
p("matching_low", 2, 1)(lambda x: x.tdn(2) & x.R(1) & x.R() & x.big(1) & x.near(x.c(), x.c(1), 0.03))
p("matching_high", 2, -1)(lambda x: x.tup(2) & x.B(1) & x.B() & x.big(1) & x.near(x.c(), x.c(1), 0.03))
p("homing_pigeon", 2, 1)(lambda x: x.tdn(2) & x.R(1) & x.big(1) & x.R() & x.inside(0, 1) & (x.body() < 0.6 * x.body(1)))
p("descending_hawk", 2, -1)(lambda x: x.tup(2) & x.B(1) & x.big(1) & x.B() & x.inside(0, 1) & (x.body() < 0.6 * x.body(1)))
p("bullish_doji_star", 2, 1)(lambda x: x.tdn(2) & x.R(1) & x.big(1) & x.doji() & (x.top() <= x.c(1) + 0.05 * x.avgr()))
p("bearish_doji_star", 2, -1)(lambda x: x.tup(2) & x.B(1) & x.big(1) & x.doji() & (x.bot() >= x.c(1) - 0.05 * x.avgr()))
p("inside_bar", 2, 0)(lambda x: (x.h() < x.h(1)) & (x.l() > x.l(1)))
p("outside_bar", 2, 0)(lambda x: (x.h() > x.h(1)) & (x.l() < x.l(1)) & (x.body() > x.body(1)))
p("last_engulfing_bottom", 2, 1)(lambda x: x.tdn(2) & x.B(1) & x.R() & x.engulf(0, 1))
p("last_engulfing_top", 2, -1)(lambda x: x.tup(2) & x.R(1) & x.B() & x.engulf(0, 1))
p("rising_window", 2, 1)(lambda x: x.l() > x.h(1))
p("falling_window", 2, -1)(lambda x: x.h() < x.l(1))
p("above_the_stomach", 2, 1)(lambda x: x.tdn(2) & x.R(1) & x.big(1) & x.B() & (x.o() >= x.mid(1)) & (x.c() >= x.mid(1)))
p("below_the_stomach", 2, -1)(lambda x: x.tup(2) & x.B(1) & x.big(1) & x.R() & (x.o() <= x.mid(1)) & (x.c() <= x.mid(1)))

# ----------------------------------------------------------------------------- three candles
_ms = lambda x: x.tdn(3) & x.R(2) & x.big(2) & (x.top(1) <= x.c(2) + 0.1 * x.body(2)) & x.B() & (x.c() > x.mid(2))
_es = lambda x: x.tup(3) & x.B(2) & x.big(2) & (x.bot(1) >= x.c(2) - 0.1 * x.body(2)) & x.R() & (x.c() < x.mid(2))
p("morning_star", 3, 1)(lambda x: _ms(x) & x.small(1) & ~x.doji(1))
p("evening_star", 3, -1)(lambda x: _es(x) & x.small(1) & ~x.doji(1))
p("morning_doji_star", 3, 1)(lambda x: _ms(x) & x.doji(1))
p("evening_doji_star", 3, -1)(lambda x: _es(x) & x.doji(1))
p("bullish_abandoned_baby", 3, 1)(lambda x: x.tdn(3) & x.R(2) & x.doji(1) & (x.h(1) < x.l(2)) & (x.l() > x.h(1)) & x.B())
p("bearish_abandoned_baby", 3, -1)(lambda x: x.tup(3) & x.B(2) & x.doji(1) & (x.l(1) > x.h(2)) & (x.h() < x.l(1)) & x.R())
p("three_white_soldiers", 3, 1)(lambda x: x.B(2) & x.B(1) & x.B() & (x.c() > x.c(1)) & (x.c(1) > x.c(2))
                                 & x.within(x.o(1), 2) & x.within(x.o(), 1)
                                 & (np.fmin.reduce([x.body(k) / x.avg(k) for k in range(3)]) >= 0.8)
                                 & (np.fmax.reduce([x.up(k) / x.rng(k) for k in range(3)]) <= 0.25))
p("three_black_crows", 3, -1)(lambda x: x.R(2) & x.R(1) & x.R() & (x.c() < x.c(1)) & (x.c(1) < x.c(2))
                               & x.within(x.o(1), 2) & x.within(x.o(), 1)
                               & (np.fmin.reduce([x.body(k) / x.avg(k) for k in range(3)]) >= 0.8)
                               & (np.fmax.reduce([x.lo(k) / x.rng(k) for k in range(3)]) <= 0.25))
p("three_inside_up", 3, 1)(lambda x: x.tdn(3) & x.R(2) & x.big(2) & x.B(1) & x.inside(1, 2) & x.B() & (x.c() > x.o(2)))
p("three_inside_down", 3, -1)(lambda x: x.tup(3) & x.B(2) & x.big(2) & x.R(1) & x.inside(1, 2) & x.R() & (x.c() < x.o(2)))
p("three_outside_up", 3, 1)(lambda x: x.tdn(3) & x.R(2) & x.B(1) & x.engulf(1, 2) & x.B() & (x.c() > x.c(1)))
p("three_outside_down", 3, -1)(lambda x: x.tup(3) & x.B(2) & x.R(1) & x.engulf(1, 2) & x.R() & (x.c() < x.c(1)))
p("bullish_tri_star", 3, 1)(lambda x: x.tdn(3) & x.doji(2) & x.doji(1) & x.doji() & (x.bot(1) < np.fmin(x.bot(2), x.bot())) & (x.rng(1) >= 0.5 * x.avgr()))
p("bearish_tri_star", 3, -1)(lambda x: x.tup(3) & x.doji(2) & x.doji(1) & x.doji() & (x.top(1) > np.fmax(x.top(2), x.top())) & (x.rng(1) >= 0.5 * x.avgr()))
p("upside_gap_two_crows", 3, -1)(lambda x: x.tup(3) & x.B(2) & x.big(2) & x.R(1) & (x.bot(1) > x.c(2)) & x.R() & (x.o() > x.o(1)) & (x.c() < x.c(1)) & (x.c() > x.c(2)))
p("two_crows", 3, -1)(lambda x: x.tup(3) & x.B(2) & x.big(2) & x.R(1) & (x.bot(1) > x.c(2)) & x.R() & x.within(x.o(), 1) & x.within(x.c(), 2))
# crypto opens at the prior close, so the classic "harami" second candle is relaxed to a small hammer-like candle
p("unique_three_river", 3, 1)(lambda x: x.tdn(3) & x.R(2) & x.big(2) & x.R(1) & x.small(1) & (x.l(1) < x.l(2)) & (x.lo(1) >= 0.5 * x.rng(1))
                               & x.B() & x.small() & (x.c() < x.c(1)))
p("three_stars_in_the_south", 3, 1)(lambda x: x.tdn(3) & x.R(2) & x.R(1) & x.R() & (x.lo(2) >= 0.5 * x.body(2)) & (x.l(1) > x.l(2)) & (x.body(1) < x.body(2))
                                     & x.small() & (x.up() + x.lo() <= 0.3 * x.rng()) & (x.l() >= x.l(1)))
p("advance_block", 3, -1)(lambda x: x.tup(3) & x.B(2) & x.B(1) & x.B() & (x.c() > x.c(1)) & (x.c(1) > x.c(2))
                           & (x.body() < x.body(1)) & (x.body(1) < x.body(2)) & (x.up() >= 0.3 * x.rng()))
p("deliberation", 3, -1)(lambda x: x.tup(3) & x.B(2) & x.big(2) & x.B(1) & x.big(1) & x.B() & x.small() & (x.c() > x.c(1)))
p("upside_tasuki_gap", 3, 1)(lambda x: x.tup(3) & x.B(2) & x.B(1) & (x.bot(1) > x.top(2)) & x.R() & x.within(x.o(), 1) & (x.c() > x.top(2)) & (x.c() < x.bot(1)))
p("downside_tasuki_gap", 3, -1)(lambda x: x.tdn(3) & x.R(2) & x.R(1) & (x.top(1) < x.bot(2)) & x.B() & x.within(x.o(), 1) & (x.c() < x.bot(2)) & (x.c() > x.top(1)))
p("stick_sandwich", 3, 1)(lambda x: x.tdn(3) & x.R(2) & x.B(1) & x.R() & x.near(x.c(), x.c(2), 0.03) & (x.c(1) > x.o(2) * 0.999))
p("bullish_side_by_side", 3, 1)(lambda x: x.tup(3) & x.B(2) & x.B(1) & (x.bot(1) > x.top(2)) & x.B() & x.near(x.o(), x.o(1)) & (np.abs(x.body() - x.body(1)) <= 0.3 * x.body(1)))
p("bearish_side_by_side", 3, -1)(lambda x: x.tdn(3) & x.R(2) & x.B(1) & (x.top(1) < x.bot(2)) & x.B() & x.near(x.o(), x.o(1)) & (np.abs(x.body() - x.body(1)) <= 0.3 * x.body(1)))
p("identical_three_crows", 3, -1)(lambda x: x.tup(3) & x.R(2) & x.R(1) & x.R() & x.big(2) & x.big(1) & x.big() & x.near(x.o(1), x.c(2), 0.03) & x.near(x.o(), x.c(1), 0.03))
p("bullish_hikkake", 3, 1)(lambda x: (x.h(1) < x.h(2)) & (x.l(1) > x.l(2)) & (x.l() < x.l(1)) & (x.h() < x.h(1)))
p("bearish_hikkake", 3, -1)(lambda x: (x.h(1) < x.h(2)) & (x.l(1) > x.l(2)) & (x.h() > x.h(1)) & (x.l() > x.l(1)))
p("upside_gap_three_methods", 3, 1)(lambda x: x.tup(3) & x.B(2) & x.B(1) & (x.bot(1) > x.top(2)) & x.R() & x.within(x.o(), 1) & x.within(x.c(), 2))
p("downside_gap_three_methods", 3, -1)(lambda x: x.tdn(3) & x.R(2) & x.R(1) & (x.top(1) < x.bot(2)) & x.B() & x.within(x.o(), 1) & x.within(x.c(), 2))
p("two_black_gapping", 3, -1)(lambda x: (x.h(1) < x.l(2)) & x.R(1) & x.R() & (x.c() < x.c(1)))

# ----------------------------------------------------------------------------- four+ candles
p("bullish_three_line_strike", 4, 1)(lambda x: x.R(3) & x.R(2) & x.R(1) & (x.c(2) < x.c(3)) & (x.c(1) < x.c(2)) & x.B() & (x.c() > x.o(3)))
p("bearish_three_line_strike", 4, -1)(lambda x: x.B(3) & x.B(2) & x.B(1) & (x.c(2) > x.c(3)) & (x.c(1) > x.c(2)) & x.R() & (x.c() < x.o(3)))
p("concealing_baby_swallow", 4, 1)(lambda x: x.tdn(4) & x.maru(3) & x.R(3) & x.maru(2) & x.R(2) & x.R(1) & (x.h(1) > x.c(2)) & x.R() & (x.h() >= x.h(1)) & (x.l() <= x.l(1)))
p("three_gaps_up", 4, -1)(lambda x: (x.bot(2) > x.top(3)) & (x.bot(1) > x.top(2)) & (x.bot() > x.top(1)))
p("three_gaps_down", 4, 1)(lambda x: (x.top(2) < x.bot(3)) & (x.top(1) < x.bot(2)) & (x.top() < x.bot(1)))
p("eight_new_highs", 8, -1)(lambda x: np.logical_and.reduce([x.h(k) > x.h(k + 1) for k in range(8)]))
p("eight_new_lows", 8, 1)(lambda x: np.logical_and.reduce([x.l(k) < x.l(k + 1) for k in range(8)]))


def _mid3_small(x: C, lo_k=1, hi_k=3) -> np.ndarray:
    return np.logical_and.reduce([x.small(k) for k in range(lo_k, hi_k + 1)])


p("rising_three_methods", 5, 1)(lambda x: x.B(4) & x.big(4) & _mid3_small(x)
                                 & np.logical_and.reduce([(x.c(k) <= x.h(4)) & (x.c(k) >= x.l(4)) for k in (1, 2, 3)])
                                 & x.B() & (x.c() > x.c(4)))
p("falling_three_methods", 5, -1)(lambda x: x.R(4) & x.big(4) & _mid3_small(x)
                                   & np.logical_and.reduce([(x.c(k) <= x.h(4)) & (x.c(k) >= x.l(4)) for k in (1, 2, 3)])
                                   & x.R() & (x.c() < x.c(4)))
p("mat_hold", 5, 1)(lambda x: x.tup(5) & x.B(4) & x.big(4) & _mid3_small(x)
                     & np.logical_and.reduce([x.l(k) > x.bot(4) + 0.5 * x.body(4) for k in (1, 2, 3)])
                     & x.B() & (x.c() > np.fmax.reduce([x.h(k) for k in (1, 2, 3)])))
p("bullish_breakaway", 5, 1)(lambda x: x.tdn(5) & x.R(4) & x.big(4) & x.R(3) & (x.top(3) <= x.c(4)) & (x.c(1) < x.c(3)) & x.B() & x.big() & (x.c() > x.o(3)) & (x.c() < x.o(4)))
p("bearish_breakaway", 5, -1)(lambda x: x.tup(5) & x.B(4) & x.big(4) & x.B(3) & (x.bot(3) >= x.c(4)) & (x.c(1) > x.c(3)) & x.R() & x.big() & (x.c() < x.o(3)) & (x.c() > x.o(4)))
p("ladder_bottom", 5, 1)(lambda x: x.tdn(5) & x.R(4) & x.R(3) & x.R(2) & (x.c(3) < x.c(4)) & (x.c(2) < x.c(3)) & x.R(1) & (x.up(1) >= 0.3 * x.rng(1)) & x.B() & (x.c() > x.o(1)))
p("ladder_top", 5, -1)(lambda x: x.tup(5) & x.B(4) & x.B(3) & x.B(2) & (x.c(3) > x.c(4)) & (x.c(2) > x.c(3)) & x.B(1) & (x.lo(1) >= 0.3 * x.rng(1)) & x.R() & (x.c() < x.o(1)))
p("tower_bottom", 5, 1)(lambda x: x.R(4) & (x.body(4) >= 1.5 * x.avg(4)) & _mid3_small(x) & x.B() & (x.body() >= 1.5 * x.avg()) & (x.c() >= x.mid(4)))
p("tower_top", 5, -1)(lambda x: x.B(4) & (x.body(4) >= 1.5 * x.avg(4)) & _mid3_small(x) & x.R() & (x.body() >= 1.5 * x.avg()) & (x.c() <= x.mid(4)))


# ----------------------------------------------------------------------------- search
def detect_all(df: pd.DataFrame) -> dict[str, np.ndarray]:
    x = C(df)
    with np.errstate(all="ignore"):
        return {pid: np.nan_to_num(fn(x), nan=0).astype(bool) for pid, (_, _, fn) in DETECTORS.items()}


def _stats(hits: np.ndarray, close: np.ndarray, d: int) -> dict:
    idx = np.flatnonzero(hits[: len(close) - FWD])
    if len(idx) == 0:
        return {"count": int(hits.sum()), "evaluated": 0, "hit_rate": None, "avg_move_pct": None}
    fwd = 100 * (close[idx + FWD] / close[idx] - 1)
    if d == 0:
        return {"count": int(hits.sum()), "evaluated": int(len(idx)), "hit_rate": None, "avg_move_pct": float(np.mean(np.abs(fwd)))}
    return {"count": int(hits.sum()), "evaluated": int(len(idx)), "hit_rate": float(np.mean(np.sign(fwd) == d)),
            "avg_move_pct": float(np.mean(fwd * d))}


def _candles(df: pd.DataFrame, a: int, b: int) -> list[dict]:
    sub = df.iloc[a:b]
    return [{"time": int(t.timestamp()), "open": float(r.open), "high": float(r.high), "low": float(r.low),
             "close": float(r.close), "volume": float(r.volume)} for t, r in sub.iterrows()]


async def example(pid: str, symbol: str, tf: str) -> dict:
    n, d, fn = DETECTORS[pid]
    rng = np.random.default_rng()
    for _ in range(6):
        df, source = await practice._load(symbol, tf, None, rng)
        if source == "synthetic":
            break
        with np.errstate(all="ignore"):
            hits = np.nan_to_num(fn(C(df)), nan=0).astype(bool)
        hits[:20] = False
        idx = np.flatnonzero(hits[60 : len(df) - 16]) + 60
        if len(idx) == 0:
            continue
        i = int(rng.choice(idx))
        close = df["close"].to_numpy()
        a, b = i - 60, i + 16
        after = 100 * (close[i + FWD] / close[i] - 1)
        return {
            "pattern": pid, "symbol": symbol, "tf": tf, "source": source, "direction": d, "length": n,
            "candles": _candles(df, a, b),
            "start": i - n + 1 - a, "end": i - a,  # pattern candle indices inside `candles`
            "move_after_pct": float(after), "fwd_bars": FWD,
            "worked": None if d == 0 else bool(np.sign(after) == d),
            "sample": {**_stats(hits, close, d), "bars": len(df),
                       "from": int(df.index[0].timestamp()), "to": int(df.index[-1].timestamp())},
        }
    raise ValueError("no real example found in the sampled history - try another timeframe")


async def scan(symbol: str, tf: str, at: int | None) -> dict:
    rng = np.random.default_rng()
    df, source = await practice._load(symbol, tf, at, rng)
    found = detect_all(df)
    n = len(df)
    if at is not None:
        times = np.array([int(t.timestamp()) for t in df.index])
        end = int(np.searchsorted(times, at)) + 40
        end = max(150, min(n, end))
    else:
        end = int(rng.integers(150, n + 1))
    a = end - 150
    marks = []
    for pid, hits in found.items():
        ln, d, _ = DETECTORS[pid]
        for i in np.flatnonzero(hits[a + 20 : end]) + a + 20:
            marks.append({"pattern": pid, "end": int(i - a), "start": int(i - a - ln + 1), "direction": d})
    marks.sort(key=lambda m: m["end"])
    return {"symbol": symbol, "tf": tf, "source": source, "candles": _candles(df, a, end), "patterns": marks,
            "generated": int(time.time())}
