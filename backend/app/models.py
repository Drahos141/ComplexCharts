"""Forecasting models + skill-weighted ensemble.

Every model produces, for a set of forecast origins, the predicted cumulative log-return path
for steps 1..H. The same code path is used for:
  * out-of-sample evaluation on the most recent `n_eval` origins (the targets are known), and
  * the live forecast from the last bar.
Ensemble weights are the inverse of each model's holdout MAE, so models that have not been
predictive lately get little say.
"""
from __future__ import annotations

import math
import os
from dataclasses import dataclass

import numpy as np
import pandas as pd
from sklearn.ensemble import HistGradientBoostingRegressor
from sklearn.linear_model import Ridge

from . import indicators as ind

_CHRONOS = None
if os.getenv("ENABLE_CHRONOS", "0") == "1":
    try:  # optional foundation model, only present when the image is built with WITH_CHRONOS=1
        import torch
        from chronos import BaseChronosPipeline

        _CHRONOS = BaseChronosPipeline.from_pretrained(
            os.getenv("CHRONOS_MODEL", "amazon/chronos-bolt-tiny"), device_map="cpu", torch_dtype=torch.float32
        )
    except Exception as exc:  # pragma: no cover
        print(f"[models] Chronos disabled: {exc}")
        _CHRONOS = None


@dataclass
class ModelInfo:
    key: str
    name: str
    family: str
    description: str


MODELS = [
    ModelInfo("drift", "Random Walk + Drift", "baseline", "Projects the recent average return forward. The benchmark every model must beat."),
    ModelInfo("holt", "Holt Linear Trend (ETS)", "statistical", "Double exponential smoothing of log-price; captures level and local trend."),
    ModelInfo("ar", "AR(8) Autoregression", "statistical", "Ridge-regularized autoregression on the last 8 log-returns, iterated forward."),
    ModelInfo("kalman", "Kalman Local Trend", "statistical", "State-space filter estimating hidden price level and velocity under noise."),
    ModelInfo("ridge", "Ridge on 25 Indicators", "machine learning", "Direct multi-horizon linear model on normalized indicator features."),
    ModelInfo("gbm", "Gradient Boosting on Indicators", "machine learning", "Histogram gradient-boosted trees learning non-linear indicator interactions."),
]
if _CHRONOS is not None:
    MODELS.append(ModelInfo("chronos", "Chronos-Bolt (Amazon)", "foundation model", "Open-weights pretrained time-series transformer, zero-shot."))


# ----------------------------------------------------------------------------- univariate models
def _drift(lp: np.ndarray, origins: np.ndarray, H: int) -> np.ndarray:
    r = np.diff(lp, prepend=lp[0])
    cs = np.cumsum(r)
    w = 50
    mu = np.array([(cs[t] - cs[max(t - w, 0)]) / max(min(w, t), 1) for t in origins])
    return mu[:, None] * np.arange(1, H + 1)[None, :]


def _holt_states(lp: np.ndarray, a: float, b: float) -> tuple[np.ndarray, np.ndarray, float]:
    lvl, tr = np.empty_like(lp), np.empty_like(lp)
    lvl[0], tr[0] = lp[0], 0.0
    sse = 0.0
    for t in range(1, len(lp)):
        pred = lvl[t - 1] + tr[t - 1]
        sse += (lp[t] - pred) ** 2
        lvl[t] = a * lp[t] + (1 - a) * pred
        tr[t] = b * (lvl[t] - lvl[t - 1]) + (1 - b) * tr[t - 1]
    return lvl, tr, sse


def _holt(lp: np.ndarray, origins: np.ndarray, H: int, train_end: int) -> np.ndarray:
    best = None
    for a in (0.2, 0.4, 0.6, 0.8):
        for b in (0.01, 0.05, 0.15):
            _, _, sse = _holt_states(lp[:train_end], a, b)
            if best is None or sse < best[0]:
                best = (sse, a, b)
    lvl, tr, _ = _holt_states(lp, best[1], best[2])
    steps = np.arange(1, H + 1)[None, :]
    # damped trend keeps long horizons from exploding
    phi = 0.9
    damp = np.cumsum(phi ** steps, axis=1)
    return (lvl[origins] - lp[origins])[:, None] + tr[origins][:, None] * damp


def _ar(lp: np.ndarray, origins: np.ndarray, H: int, train_end: int, p: int = 8) -> np.ndarray:
    r = np.diff(lp, prepend=lp[0])
    X = np.column_stack([np.roll(r, k) for k in range(1, p + 1)])[p + 1:train_end]
    y = r[p + 1:train_end]
    m = Ridge(alpha=1e-6 * len(y)).fit(X, y)
    out = np.zeros((len(origins), H))
    for i, t in enumerate(origins):
        hist = list(r[t - p + 1:t + 1][::-1])  # most recent first
        cum = 0.0
        for h in range(H):
            nxt = float(m.intercept_ + np.dot(m.coef_, hist[:p]))
            cum += nxt
            out[i, h] = cum
            hist.insert(0, nxt)
    return out


def _kalman(lp: np.ndarray, origins: np.ndarray, H: int) -> np.ndarray:
    r = np.diff(lp)
    q_lvl, q_tr = np.var(r) * 0.5, np.var(r) * 1e-3
    R = np.var(r) * 0.5
    F = np.array([[1.0, 1.0], [0.0, 1.0]])
    Q = np.diag([q_lvl, q_tr])
    xs, P = np.array([lp[0], 0.0]), np.eye(2) * 1e-2
    states = np.zeros((len(lp), 2))
    for t in range(len(lp)):
        xs = F @ xs
        P = F @ P @ F.T + Q
        S = P[0, 0] + R
        K = P[:, 0] / S
        xs = xs + K * (lp[t] - xs[0])
        P = P - np.outer(K, P[0, :])
        states[t] = xs
    steps = np.arange(1, H + 1)[None, :]
    return (states[origins, 0] - lp[origins])[:, None] + states[origins, 1][:, None] * steps * 0.85


# ----------------------------------------------------------------------------- feature models
def _targets(lp: np.ndarray, H: int) -> np.ndarray:
    n = len(lp)
    Y = np.full((n, H), np.nan)
    for h in range(1, H + 1):
        Y[: n - h, h - 1] = lp[h:] - lp[: n - h]
    return Y


def _feature_model(kind: str, F: np.ndarray, Y: np.ndarray, origins: np.ndarray, train_end: int, H: int) -> np.ndarray:
    valid = ~np.isnan(F).any(axis=1)
    rows = np.where(valid & ~np.isnan(Y).any(axis=1))[0]
    rows = rows[rows + H < train_end]  # no target leakage into evaluation window
    if len(rows) < 60:
        raise ValueError("not enough rows")
    Xtr, Ytr = F[rows], Y[rows]
    Xo = np.nan_to_num(F[origins])
    if kind == "ridge":
        m = Ridge(alpha=1.0).fit(Xtr, Ytr)
        return m.predict(Xo)
    anchors = sorted({1, max(1, math.ceil(H / 2)), H})
    preds = {}
    for h in anchors:
        m = HistGradientBoostingRegressor(max_iter=80, learning_rate=0.06, max_leaf_nodes=15, min_samples_leaf=20,
                                          l2_regularization=1.0, random_state=0)
        m.fit(Xtr, Ytr[:, h - 1])
        preds[h] = m.predict(Xo)
    steps = np.arange(0, H + 1)
    anchor_x = [0] + anchors
    out = np.zeros((len(origins), H))
    for i in range(len(origins)):
        out[i] = np.interp(steps, anchor_x, [0.0] + [preds[h][i] for h in anchors])[1:]
    return out


def _chronos(lp: np.ndarray, origins: np.ndarray, H: int) -> np.ndarray:  # pragma: no cover
    import torch

    price = np.exp(lp)
    ctx = [torch.tensor(price[max(0, t - 511): t + 1], dtype=torch.float32) for t in origins]
    _, mean = _CHRONOS.predict_quantiles(context=ctx, prediction_length=H, quantile_levels=[0.5])
    m = mean.numpy()
    return np.log(np.clip(m, 1e-12, None)) - lp[origins][:, None]


# ----------------------------------------------------------------------------- orchestration
def _run(key, lp, F, Y, origins, H, train_end):
    if key == "drift":
        return _drift(lp, origins, H)
    if key == "holt":
        return _holt(lp, origins, H, train_end)
    if key == "ar":
        return _ar(lp, origins, H, train_end)
    if key == "kalman":
        return _kalman(lp, origins, H)
    if key in ("ridge", "gbm"):
        return _feature_model(key, F, Y, origins, train_end, H)
    if key == "chronos":
        return _chronos(lp, origins, H)
    raise KeyError(key)


def forecast(df: pd.DataFrame, x: pd.DataFrame, H: int = 12, n_eval: int = 40, fast: bool = False) -> dict:
    close = df["close"].to_numpy(dtype=float)
    lp = np.log(close)
    n = len(lp)
    fr = ind.features(df, x)
    F = fr[ind.FEATURES].to_numpy()
    Y = _targets(lp, H)

    # Evaluation origins: recent bars whose H-step future is already known.
    last_eval = n - 1 - H
    eval_origins = np.arange(last_eval - n_eval + 1, last_eval + 1)
    eval_origins = eval_origins[eval_origins > 210]
    train_end = int(eval_origins[0]) if len(eval_origins) else n - H
    actual = Y[eval_origins]
    live = np.array([n - 1])

    keys = [m.key for m in MODELS if not (fast and m.key in ("gbm", "chronos"))]
    paths, metrics = {}, {}
    naive_mae = float(np.mean(np.abs(actual[:, -1]))) if len(eval_origins) else 1.0
    for key in keys:
        try:
            ev = _run(key, lp, F, Y, eval_origins, H, train_end) if len(eval_origins) else None
            # live forecast trained on everything available
            lv = _run(key, lp, F, Y, live, H, n)[0]
        except Exception as exc:  # a single failing model must not break the ensemble
            print(f"[models] {key} failed: {exc}")
            continue
        if ev is not None:
            err = ev[:, -1] - actual[:, -1]
            mae = float(np.mean(np.abs(err)))
            hit = float(np.mean(np.sign(ev[:, -1]) == np.sign(actual[:, -1])))
        else:
            mae, hit = naive_mae, 0.5
        paths[key] = lv
        metrics[key] = {"mae_pct": mae * 100, "hit_rate": hit, "skill": 1 - mae / naive_mae if naive_mae else 0.0}

    # Inverse-MAE weights, with a small bonus for directional accuracy above coin-flip.
    raw = {k: (1 / max(m["mae_pct"], 1e-6)) * (1 + max(m["hit_rate"] - 0.5, 0)) for k, m in metrics.items()}
    tot = sum(raw.values()) or 1.0
    weights = {k: v / tot for k, v in raw.items()}
    ens = sum(weights[k] * paths[k] for k in paths)

    # Uncertainty: recent per-bar volatility, sqrt-time scaled.
    r = np.diff(lp[-150:])
    sigma = float(np.std(r)) if len(r) > 2 else 0.001
    steps = np.arange(1, H + 1)
    band = sigma * np.sqrt(steps)

    step_s = int((df.index[-1] - df.index[-2]).total_seconds())
    t0 = int(df.index[-1].timestamp())
    last = close[-1]
    path = [
        {
            "time": t0 + step_s * int(h),
            "value": float(last * math.exp(ens[h - 1])),
            "upper68": float(last * math.exp(ens[h - 1] + band[h - 1])),
            "lower68": float(last * math.exp(ens[h - 1] - band[h - 1])),
            "upper95": float(last * math.exp(ens[h - 1] + 1.96 * band[h - 1])),
            "lower95": float(last * math.exp(ens[h - 1] - 1.96 * band[h - 1])),
        }
        for h in steps
    ]
    mu_h = float(ens[-1])
    p_up = 0.5 * (1 + math.erf(mu_h / (band[-1] * math.sqrt(2)))) if band[-1] > 0 else 0.5
    ens_hit = None
    if len(eval_origins) and paths:
        ens_ev_mae = sum(weights[k] * metrics[k]["mae_pct"] for k in weights)
        ens_hit = sum(weights[k] * metrics[k]["hit_rate"] for k in weights)
    else:
        ens_ev_mae = None

    models_out = []
    for m in MODELS:
        if m.key not in paths:
            continue
        p = paths[m.key]
        models_out.append({
            "key": m.key, "name": m.name, "family": m.family, "description": m.description,
            "weight": weights[m.key],
            "change_pct": float((math.exp(p[-1]) - 1) * 100),
            "path": [{"time": t0 + step_s * int(h), "value": float(last * math.exp(p[h - 1]))} for h in steps],
            **metrics[m.key],
        })
    return {
        "horizon": H,
        "step_seconds": step_s,
        "last_price": float(last),
        "target_price": float(last * math.exp(mu_h)),
        "change_pct": float((math.exp(mu_h) - 1) * 100),
        "prob_up": p_up,
        "sigma_pct": sigma * 100,
        "path": path,
        "models": models_out,
        "ensemble": {"mae_pct": ens_ev_mae, "hit_rate": ens_hit, "eval_points": int(len(eval_origins))},
    }
