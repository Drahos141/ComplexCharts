export type ModuleKey = "foundations" | "scalping" | "daytrading" | "risk" | "algo"

export interface QuizItem {
  q: string
  options: string[]
  answer: number
  explain: string
}

export interface Setup {
  timeframes: string
  indicators: string[]
  long: string[]
  short: string[]
  exit: string[]
  stop: string
}

export interface Lesson {
  id: string
  module: ModuleKey
  title: string
  level: "Beginner" | "Intermediate" | "Advanced"
  minutes: number
  summary: string
  sections: { heading: string; body: string[]; bullets?: string[] }[]
  setup?: Setup
  rules?: string[]
  mistakes: string[]
  strategy?: string
  quiz: QuizItem[]
}

export const MODULES: { key: ModuleKey; title: string; description: string }[] = [
  { key: "foundations", title: "Foundations", description: "Market structure, timeframes, candles, volume and key levels." },
  { key: "scalping", title: "Scalping", description: "Seconds-to-minutes trades on 1m-5m charts where costs and execution decide everything." },
  { key: "daytrading", title: "Day trading", description: "Intraday trend, breakout and reversion setups on 5m-1h charts." },
  { key: "risk", title: "Risk & psychology", description: "Position sizing, expectancy, leverage and the mental game." },
  { key: "algo", title: "Algorithmic trading", description: "How the models in this app work, and how to test ideas honestly." },
]

export const LESSONS: Lesson[] = [
  // ------------------------------------------------------------------ FOUNDATIONS
  {
    id: "market-structure",
    module: "foundations",
    title: "Market structure & multi-timeframe analysis",
    level: "Beginner",
    minutes: 8,
    summary: "Read trend direction from swing highs and lows, and align your entry timeframe with the higher-timeframe bias.",
    sections: [
      {
        heading: "Swings define the trend",
        body: [
          "Price moves in waves. An uptrend prints higher highs (HH) and higher lows (HL); a downtrend prints lower highs (LH) and lower lows (LL). When neither pattern holds, the market is ranging.",
          "A break of structure (BOS) happens when price closes beyond the last swing in the trend direction - confirmation the trend continues. A change of character (CHoCH) is the first break against the trend - an early warning, not a reversal by itself.",
        ],
      },
      {
        heading: "Top-down analysis",
        body: [
          "Short-term traders still need a higher-timeframe (HTF) map. A common stack is 1h for bias, 15m for structure/levels, and 1-5m for execution. Trades taken in the direction of the HTF trend have a tailwind; counter-trend scalps need tighter targets.",
        ],
        bullets: [
          "1h: is price above or below the 50 EMA? Trending or ranging (ADX)?",
          "15m: where are the nearest swing highs/lows and VWAP?",
          "1-5m: wait for a trigger in the HTF direction (EMA cross, reclaim of VWAP, breakout).",
        ],
      },
      {
        heading: "Moving averages as a structure shortcut",
        body: [
          "SMA/EMA 20 and 50 summarise structure: price above a rising 50 MA is usually making HH/HL. The 200 EMA is the most-watched long-term line - many algos treat it as the bull/bear divider.",
        ],
      },
    ],
    rules: [
      "Always know the 1h trend before taking a 1m-5m trade.",
      "Trade with structure; fade it only at strong levels with a clear invalidation.",
      "A single break of structure is information, not a signal - wait for confirmation.",
    ],
    mistakes: [
      "Zooming into the 1m chart and shorting every green candle in a strong 1h uptrend.",
      "Drawing trends from wicks on random timeframes until the chart says what you want.",
      "Treating every CHoCH as a reversal.",
    ],
    quiz: [
      {
        q: "An uptrend is defined by…",
        options: ["Lower highs and lower lows", "Higher highs and higher lows", "Price above the 200 EMA only", "Rising volume"],
        answer: 1,
        explain: "Higher highs and higher lows is the structural definition of an uptrend.",
      },
      {
        q: "In top-down analysis, the 1-5m chart is mainly used for…",
        options: ["Directional bias", "Execution / entry timing", "Fundamental analysis", "Measuring funding"],
        answer: 1,
        explain: "Higher timeframes give the bias; lower timeframes give precise entries.",
      },
    ],
  },
  {
    id: "candles-volume",
    module: "foundations",
    title: "Candles, volume & money flow",
    level: "Beginner",
    minutes: 7,
    summary: "Price action patterns tell you who won the bar; volume tells you how much conviction was behind it.",
    sections: [
      {
        heading: "Candles that matter for short-term trading",
        body: ["Most single-candle patterns are noise on 1m charts. They become meaningful at levels (VWAP, prior high/low, round numbers) and with volume. The full atlas of 100+ patterns is in the Candles tab."],
        bullets: [
          "Engulfing: body fully covers the prior body - strong shift of control.",
          "Pin bar / hammer: long wick rejecting a level - liquidity grab and reversal.",
          "Inside bar: range contraction - often precedes a breakout.",
          "Marubozu: full body, no wicks - momentum candle; continuation is likely.",
        ],
      },
      {
        heading: "Volume confirms",
        body: [
          "Relative volume (current / 20-bar average) above ~1.8x marks institutional or liquidation activity. Breakouts on low volume fail more often.",
          "OBV adds volume on up-closes and subtracts on down-closes - a rising OBV during a flat price often precedes an up-move. MFI is a volume-weighted RSI; CMF measures accumulation (close near high) vs distribution (close near low) over 20 bars.",
        ],
      },
    ],
    rules: ["Patterns only count at levels.", "Prefer breakouts on rising relative volume.", "Watch for divergence between OBV/CMF and price."],
    mistakes: ["Trading every doji.", "Ignoring that crypto volume spikes around funding times and liquidations."],
    quiz: [
      {
        q: "Relative volume of 2.3x on a breakout candle suggests…",
        options: ["Low conviction", "Strong participation behind the move", "An imminent reversal", "Nothing at all"],
        answer: 1,
        explain: "High relative volume means many participants committed to the move, increasing follow-through odds.",
      },
    ],
  },
  {
    id: "support-resistance",
    module: "foundations",
    title: "Support, resistance & liquidity",
    level: "Beginner",
    minutes: 7,
    summary: "Price reacts where orders cluster: prior highs/lows, round numbers, VWAP and the daily open.",
    sections: [
      {
        heading: "Where orders sit",
        body: [
          "Support and resistance are zones where resting orders - and stop losses - accumulate. Prior day high/low, session highs/lows, round numbers (BTC 100k, ETH 4k) and VWAP are the levels most traders watch.",
          "Stops cluster just beyond obvious highs and lows. Fast moves through those levels that immediately reverse are 'liquidity sweeps' - a favourite scalp setup: wait for the sweep and the reclaim, then trade back into the range.",
        ],
      },
      {
        heading: "Role reversal",
        body: ["Broken resistance often becomes support (and vice versa). A retest of the broken level with a rejection candle is one of the cleanest low-risk entries."],
      },
    ],
    rules: ["Mark levels before the session, not during a trade.", "Use zones, not single prices.", "Put stops beyond the level plus a small ATR buffer, not exactly on it."],
    mistakes: ["Placing stops exactly at the obvious high - where everyone else's stop is.", "Drawing 20 lines so that price is always 'at a level'."],
    quiz: [
      {
        q: "Price spikes above the prior day high, then closes back below within two bars. This is commonly called…",
        options: ["A breakout", "A liquidity sweep / stop hunt", "A golden cross", "A squeeze"],
        answer: 1,
        explain: "The spike triggered stops above the high, then failed - a sweep. Fading it back into range is a classic scalp.",
      },
    ],
  },

  // ------------------------------------------------------------------ SCALPING
  {
    id: "scalping-fundamentals",
    module: "scalping",
    title: "Scalping fundamentals: costs decide everything",
    level: "Beginner",
    minutes: 10,
    summary: "Scalps capture small moves many times a day. With tiny targets, fees, spread and slippage become the biggest edge killer.",
    sections: [
      {
        heading: "What scalping is",
        body: [
          "Scalping targets moves of a few ticks to ~0.5% held for seconds to minutes, on 1m-5m charts. The edge comes from high frequency and tight risk, not from big winners.",
        ],
      },
      {
        heading: "The cost math",
        body: [
          "If your stop is 0.20% away and a round trip costs 0.09% (0.045% taker each side), costs equal 0.45R on every trade. With a 1.5R target, your break-even win rate is (1 + 0.45) / (1 + 1.5) = 58% - before slippage.",
          "Use maker (limit) orders when possible, widen targets, or trade a higher timeframe. Use the Fee break-even calculator in the Tools tab to check your own numbers.",
        ],
        bullets: [
          "Break-even win rate = (1 + cost in R) / (1 + reward:risk)",
          "Cost in R = round-trip fee % / stop distance %",
        ],
      },
      {
        heading: "When to scalp",
        body: ["Scalps work best in liquid, active sessions (London/NY overlap), with clear intraday levels and ATR high enough that targets clear costs comfortably. Avoid dead hours and major news seconds."],
      },
    ],
    rules: ["Target ≥ 3x round-trip fees.", "After 3 consecutive losing trades, stop for the day.", "Only trade the most liquid pairs (BTC, ETH)."],
    mistakes: ["Taking 50 trades a day at taker fees with 0.1% targets.", "Moving stops to 'give it room' - scalps must be right quickly."],
    quiz: [
      {
        q: "Stop 0.2%, round-trip fees 0.09%, target 2R. What is the break-even win rate?",
        options: ["33%", "48%", "58%", "65%"],
        answer: 1,
        explain: "Cost = 0.09 / 0.2 = 0.45R. BE = (1 + 0.45) / (1 + 2) = 48.3%.",
      },
      {
        q: "Which change most improves scalping profitability for a retail trader?",
        options: ["More leverage", "Using limit (maker) orders and larger targets", "Trading more pairs", "Removing stops"],
        answer: 1,
        explain: "Cutting costs and raising reward relative to cost directly lowers the break-even win rate.",
      },
    ],
  },
  {
    id: "ema-ribbon-scalp",
    module: "scalping",
    title: "EMA 9/21 trend scalp with VWAP filter",
    level: "Beginner",
    minutes: 8,
    summary: "Ride short bursts of momentum when the fast EMA is above the slow EMA and price is on the right side of VWAP.",
    strategy: "ema_cross",
    sections: [
      {
        heading: "Logic",
        body: [
          "The 9 EMA reacts quickly, the 21 EMA defines the short-term trend. When 9 > 21, momentum is up. VWAP filters for the intraday 'fair value': longs only above VWAP, shorts only below.",
          "Best entries are pullbacks to the 9 or 21 EMA after the cross, not the cross candle itself (which is often extended).",
        ],
      },
    ],
    setup: {
      timeframes: "1m-5m execution, 15m-1h bias",
      indicators: ["EMA 9", "EMA 21", "VWAP", "Relative volume"],
      long: ["EMA 9 crosses above EMA 21", "Price above VWAP", "Enter on first pullback to EMA 9/21 that holds"],
      short: ["EMA 9 crosses below EMA 21", "Price below VWAP", "Enter on first pullback to EMA 9/21 that rejects"],
      exit: ["Target 1.5-2R or prior swing", "Exit if a candle closes beyond EMA 21 against you"],
      stop: "Beyond the pullback swing or 1-1.5 ATR",
    },
    mistakes: ["Trading the cross in a choppy range (check ADX > 20).", "Chasing the third or fourth push - trends on 1m exhaust quickly."],
    quiz: [
      {
        q: "Why is VWAP used as a filter in this setup?",
        options: ["It predicts the next candle", "It separates intraday buyer vs seller control", "It is required by exchanges", "It replaces the stop loss"],
        answer: 1,
        explain: "Price above VWAP means the average participant today is in profit on longs - buyers have control.",
      },
    ],
  },
  {
    id: "vwap-trading",
    module: "scalping",
    title: "VWAP bounces & mean reversion",
    level: "Intermediate",
    minutes: 9,
    summary: "VWAP is the volume-weighted fair price of the session. Price tends to revert to it when overstretched, and bounce off it in trends.",
    strategy: "vwap_reversion",
    sections: [
      {
        heading: "Two ways to trade VWAP",
        body: [
          "Trend days: price stays on one side of VWAP; pullbacks to VWAP are entries in the trend direction (VWAP bounce).",
          "Range days: price oscillates around VWAP; stretches of 1-2 ATR (or VWAP standard-deviation bands) away from it tend to revert (VWAP reversion).",
          "Tell the two apart with ADX and the slope of VWAP: flat VWAP + low ADX = reversion day.",
        ],
      },
      {
        heading: "Crypto nuance",
        body: ["Crypto trades 24/7, so 'session' VWAP is usually anchored at 00:00 UTC (as in this app). Some traders also anchor VWAP to major events like a weekly open or a big liquidation candle."],
      },
    ],
    setup: {
      timeframes: "1m-5m",
      indicators: ["VWAP (daily)", "ATR 14", "RSI 14"],
      long: ["Price ≥ 1 ATR below VWAP", "RSI < 35", "Bullish rejection candle"],
      short: ["Price ≥ 1 ATR above VWAP", "RSI > 65", "Bearish rejection candle"],
      exit: ["Take profit at VWAP"],
      stop: "1 ATR beyond entry or beyond the extreme wick",
    },
    mistakes: ["Fading a strong trend day back to VWAP repeatedly.", "Using VWAP at 00:30 UTC when it has almost no data yet."],
    quiz: [
      {
        q: "VWAP is sloping steeply up, ADX is 35. The better VWAP approach is…",
        options: ["Short every stretch above VWAP", "Buy pullbacks to VWAP", "Ignore VWAP", "Trade only at funding time"],
        answer: 1,
        explain: "Strong trend + sloping VWAP = trend day; fading it fights the flow.",
      },
    ],
  },
  {
    id: "momentum-oscillators",
    module: "scalping",
    title: "Momentum oscillators: RSI, Stoch RSI, MACD",
    level: "Intermediate",
    minutes: 10,
    summary: "Oscillators measure speed of price. Use them for timing inside a trend, not as stand-alone reversal signals.",
    strategy: "stochrsi_scalp",
    sections: [
      {
        heading: "RSI & Stochastic RSI",
        body: [
          "RSI (14) compares average gains vs losses; > 70 is overbought, < 30 oversold. In strong trends RSI can stay overbought for hours - use it as a timing tool, not a 'short now' button.",
          "Stochastic RSI applies the stochastic formula to RSI, making it very fast - ideal for 1-5m scalps. Best practice: take Stoch RSI crosses only in the direction of the higher-timeframe trend (e.g. above EMA 50).",
        ],
      },
      {
        heading: "MACD",
        body: [
          "MACD = EMA12 − EMA26, signal = EMA9 of MACD, histogram = difference. A rising histogram means momentum is accelerating. Combine with ADX > 20 to avoid chop (see the MACD + ADX strategy).",
        ],
      },
      {
        heading: "Divergence",
        body: ["When price makes a new high but RSI/MACD makes a lower high, momentum is fading - a warning to tighten stops or prepare for a reversal setup at a level."],
      },
    ],
    setup: {
      timeframes: "1m-15m",
      indicators: ["Stoch RSI", "EMA 50", "RSI 14"],
      long: ["Price above EMA 50", "Stoch RSI %K crosses above %D below 30"],
      short: ["Price below EMA 50", "Stoch RSI %K crosses below %D above 70"],
      exit: ["Opposite Stoch RSI extreme (80 / 20)", "Close back through EMA 50"],
      stop: "Below/above the most recent swing, ~1 ATR",
    },
    mistakes: ["Shorting because RSI is 75 in a parabolic move.", "Using 5 oscillators that all measure the same thing and calling it confluence."],
    quiz: [
      {
        q: "Price makes a higher high, RSI makes a lower high. This is…",
        options: ["Bullish divergence", "Bearish divergence", "A golden cross", "Hidden bullish divergence"],
        answer: 1,
        explain: "Weakening momentum while price rises = bearish (regular) divergence.",
      },
      {
        q: "Why filter Stoch RSI signals with EMA 50?",
        options: ["To trade only in the prevailing trend direction", "To reduce fees", "Because EMA 50 predicts tops", "It makes signals faster"],
        answer: 0,
        explain: "Fast oscillators trigger constantly; the trend filter keeps you on the side with the tailwind.",
      },
    ],
  },
  {
    id: "orderflow-perps",
    module: "scalping",
    title: "Order flow, funding & liquidations (crypto perps)",
    level: "Advanced",
    minutes: 9,
    summary: "Perpetual futures add unique signals: order book imbalance, funding rates, open interest and liquidation cascades.",
    sections: [
      {
        heading: "Order book & tape",
        body: [
          "The order book shows resting limit orders; the tape (time & sales) shows executed market orders. Large resting bids can act as support, but can also be pulled (spoofing). Aggressive market buying lifting offers is more reliable than resting size.",
        ],
      },
      {
        heading: "Funding & open interest",
        body: [
          "Perps use funding payments to keep price near spot: positive funding means longs pay shorts, signalling crowded longs. Extreme funding + rising open interest + stalling price = fuel for a squeeze in the opposite direction.",
        ],
      },
      {
        heading: "Liquidation cascades",
        body: [
          "Leveraged positions get force-closed at their liquidation price, which creates market orders that push price further and liquidate more traders. These cascades produce the long wicks you see on 1m charts. Scalpers often wait for the cascade to exhaust (huge relative volume, long wick) and trade the snap-back.",
        ],
      },
    ],
    rules: ["Never hold max-leverage scalps through funding times.", "Treat liquidation wicks as volatility events: smaller size, wider stops, or stand aside."],
    mistakes: ["Trusting a large bid wall without seeing it absorb selling.", "Getting liquidated because the stop sat beyond the liquidation price."],
    quiz: [
      {
        q: "Funding is strongly positive and open interest is rising while price stalls. What risk is building?",
        options: ["Short squeeze", "Long squeeze / long liquidations", "No risk", "Exchange outage"],
        answer: 1,
        explain: "Crowded, paying longs with stalling price are vulnerable to a flush down.",
      },
    ],
  },

  // ------------------------------------------------------------------ DAY TRADING
  {
    id: "trend-following",
    module: "daytrading",
    title: "Trend following: Supertrend, ADX & pullbacks",
    level: "Intermediate",
    minutes: 9,
    summary: "Let winners run in trending markets using an ATR-based trailing stop, and avoid chop with ADX.",
    strategy: "supertrend",
    sections: [
      {
        heading: "Supertrend & Parabolic SAR",
        body: [
          "Supertrend plots a line ATR × multiplier away from price that flips when price closes through it. It doubles as direction filter and trailing stop. Parabolic SAR accelerates toward price as the trend matures - good for exits.",
        ],
      },
      {
        heading: "ADX: is there a trend?",
        body: [
          "ADX measures trend strength regardless of direction: < 20 weak/range, > 25 trending, > 40 very strong. +DI vs −DI tells direction. Trend systems lose money in ranges; switching them off when ADX < 20 is the simplest improvement.",
        ],
      },
      {
        heading: "Ichimoku in one paragraph",
        body: ["Price above the cloud and Tenkan above Kijun = bullish regime. The cloud acts as dynamic support/resistance; a thick cloud is stronger than a thin one."],
      },
    ],
    setup: {
      timeframes: "5m-1h",
      indicators: ["Supertrend (10,3)", "ADX 14", "EMA 50"],
      long: ["Supertrend green", "ADX > 20 and +DI > -DI", "Enter on pullback toward EMA 21/Supertrend line"],
      short: ["Supertrend red", "ADX > 20 and -DI > +DI", "Enter on pullback toward EMA 21/Supertrend line"],
      exit: ["Supertrend flips", "Optional partial take-profit at 2R"],
      stop: "Supertrend line (trailing)",
    },
    mistakes: ["Running trend systems in a 0.3% range.", "Taking profits too early - trend systems need the big winners to pay for many small losses."],
    quiz: [
      {
        q: "ADX = 14. What does this tell you?",
        options: ["Strong uptrend", "Strong downtrend", "Weak trend / ranging", "Overbought"],
        answer: 2,
        explain: "ADX < 20 indicates a weak or absent trend; it says nothing about direction.",
      },
    ],
  },
  {
    id: "breakout-trading",
    module: "daytrading",
    title: "Breakouts: Donchian channels, squeezes & fakeouts",
    level: "Intermediate",
    minutes: 9,
    summary: "Volatility contracts before it expands. Trade the expansion with confirmation, and learn to recognise failed breakouts.",
    strategy: "donchian",
    sections: [
      {
        heading: "Donchian / Turtle breakout",
        body: [
          "The Donchian channel is the highest high and lowest low of the last N bars. The Turtle traders bought 20-day highs and exited on 10-day lows. The same logic works intraday on 15m-1h bars for crypto.",
        ],
      },
      {
        heading: "The squeeze",
        body: [
          "When Bollinger Band width falls to its lowest 20% (Bollinger inside Keltner = 'TTM squeeze'), volatility is compressed. The next expansion is often large. Direction is unknown until price breaks - so wait for the close outside the range with volume.",
        ],
      },
      {
        heading: "Fakeouts",
        body: ["Many breakouts fail - especially in low volume and against the HTF trend. A breakout that closes back inside the range is a strong reversal signal (see liquidity sweeps)."],
      },
    ],
    setup: {
      timeframes: "15m-1h",
      indicators: ["Donchian 20", "Bollinger bandwidth", "Relative volume"],
      long: ["Close above 20-bar high", "Relative volume > 1.5x", "Preferably after a squeeze"],
      short: ["Close below 20-bar low", "Relative volume > 1.5x"],
      exit: ["Opposite 10-bar extreme", "Or close back inside the range (failed breakout)"],
      stop: "Middle of the range or 1.5 ATR",
    },
    mistakes: ["Buying the wick, not the close.", "Ignoring volume on the breakout bar."],
    quiz: [
      {
        q: "Bollinger bandwidth is at a 5-day low. What should you expect?",
        options: ["Lower volatility forever", "A volatility expansion soon, direction unknown", "A guaranteed upside breakout", "Higher fees"],
        answer: 1,
        explain: "Volatility is mean-reverting; compression tends to be followed by expansion, but the squeeze doesn't predict direction.",
      },
    ],
  },
  {
    id: "mean-reversion",
    module: "daytrading",
    title: "Mean reversion: Bollinger Bands + RSI",
    level: "Intermediate",
    minutes: 8,
    summary: "In ranges, price stretched two standard deviations from its mean tends to snap back. Combine bands with oscillators for higher odds.",
    strategy: "bb_rsi",
    sections: [
      {
        heading: "Logic",
        body: [
          "Bollinger Bands = 20-period SMA ± 2 standard deviations. About 95% of closes fall inside in a stable distribution; closes outside are statistically stretched. %B < 0 means below the lower band. The Z-score expresses the same idea in standard deviations.",
          "Requiring RSI < 30 at the same time filters out stretches that still have strong momentum behind them.",
        ],
      },
      {
        heading: "Regime matters",
        body: ["Mean reversion makes money in ranges and loses in trends ('band walking'). Only use it when ADX < 20-25 and the bands are flat or contracting."],
      },
    ],
    setup: {
      timeframes: "5m-30m",
      indicators: ["Bollinger 20,2", "RSI 14", "ADX 14"],
      long: ["Close below lower band", "RSI < 30", "ADX < 25"],
      short: ["Close above upper band", "RSI > 70", "ADX < 25"],
      exit: ["Middle band (SMA 20)"],
      stop: "1-1.5 ATR beyond the entry candle extreme",
    },
    mistakes: ["Fading band-walks in a breakout.", "Averaging down because 'it has to come back'."],
    quiz: [
      {
        q: "Bollinger + RSI reversion works best when…",
        options: ["ADX > 40", "The market is ranging", "There's major news", "Volume is spiking 5x"],
        answer: 1,
        explain: "Mean reversion assumes price returns to its mean - true in ranges, false in strong trends.",
      },
    ],
  },
  {
    id: "confluence",
    module: "daytrading",
    title: "Building confluence (without fooling yourself)",
    level: "Intermediate",
    minutes: 7,
    summary: "Combine independent evidence - trend, momentum, volume, level - instead of stacking five similar oscillators.",
    strategy: "confluence",
    sections: [
      {
        heading: "Independent evidence",
        body: [
          "RSI, Stochastic, CCI and Williams %R are all momentum oscillators - five of them agreeing is one piece of evidence, not five. Good confluence mixes categories: trend (EMA/Supertrend), momentum (RSI/MACD), volume (CMF/OBV), location (VWAP/level).",
          "This app's Analysis page groups 44 indicators into these categories and averages within each category first, so a single family can't dominate.",
        ],
      },
      {
        heading: "A simple checklist",
        body: [],
        bullets: [
          "Trend: HTF and 5m EMA direction agree",
          "Location: at VWAP, a key level, or a band extreme",
          "Trigger: candle pattern or oscillator cross",
          "Volume: relative volume ≥ 1.2x or CMF agrees",
          "Risk: stop defined, R:R ≥ 1.5 after fees",
        ],
      },
    ],
    mistakes: ["Counting correlated indicators as separate confirmations.", "Adding indicators until every trade 'has confluence'."],
    quiz: [
      {
        q: "Which set gives the most independent confirmation?",
        options: ["RSI + Stoch + CCI", "EMA trend + CMF + VWAP location", "MACD + PPO + TRIX", "SMA 20 + SMA 21 + EMA 20"],
        answer: 1,
        explain: "Trend, volume and location measure different things; the others are near-duplicates.",
      },
    ],
  },
  {
    id: "session-trading",
    module: "daytrading",
    title: "Crypto sessions & opening-range breakouts",
    level: "Beginner",
    minutes: 6,
    summary: "Crypto never closes, but liquidity still follows Asian, London and New York hours. Time your trading to when the market moves.",
    sections: [
      {
        heading: "Sessions",
        body: [
          "Asia (00:00-08:00 UTC) is often range-bound; London open (07:00-08:00 UTC) and New York open (13:30-14:30 UTC, including US equities) bring volume and directional moves. Weekends are thinner and prone to fake moves.",
        ],
      },
      {
        heading: "Opening range breakout (ORB)",
        body: [
          "Mark the high and low of the first 15-30 minutes after a session opens. A close outside that range with volume often sets the direction for the next few hours. Stop on the other side of the range or at its midpoint.",
        ],
      },
    ],
    rules: ["Know when US macro data is released (CPI, FOMC) - stand aside for the first minutes.", "Reduce size on weekends."],
    mistakes: ["Trading breakouts at 03:00 UTC on a Sunday.", "Forgetting daylight-saving shifts in session times."],
    quiz: [
      {
        q: "Which period typically has the most crypto volatility?",
        options: ["Sunday 03:00 UTC", "US open ~13:30-15:00 UTC", "Asian lunch", "All hours are equal"],
        answer: 1,
        explain: "US equity open and macro releases overlap with London afternoon - peak liquidity and volatility.",
      },
    ],
  },

  // ------------------------------------------------------------------ RISK
  {
    id: "risk-management",
    module: "risk",
    title: "Risk management & position sizing",
    level: "Beginner",
    minutes: 10,
    summary: "Your stop defines risk; your position size makes that risk a fixed % of your account. This is the single most important skill.",
    sections: [
      {
        heading: "Position sizing formula",
        body: [
          "Position size = (Account × Risk %) / |Entry − Stop|. With $1,000, 1% risk and a $150 stop distance on BTC, size = $10 / $150 = 0.0667 BTC. The signal card on the Dashboard calculates this for you.",
          "Leverage is a consequence of size and stop distance, not a choice. Tight scalping stops naturally produce high notional leverage - which is fine only if the stop is honoured and the liquidation price is far beyond it.",
        ],
      },
      {
        heading: "ATR-based stops",
        body: ["Stops at 1-2 × ATR adapt to volatility: wider when the market is wild, tighter when calm. Placing stops inside normal noise (< 0.5 ATR) gets you stopped out randomly."],
      },
      {
        heading: "R-multiples & expectancy",
        body: [
          "Measure trades in R (multiples of initial risk). Expectancy = Win% × Avg win (R) − Loss% × Avg loss (R). A system with 40% wins averaging 2R and 60% losses at 1R has expectancy +0.2R per trade.",
        ],
      },
    ],
    rules: [
      "Risk 0.5-1% per trade; never more than 2%.",
      "Daily loss limit: −3R → stop trading for the day.",
      "Never move a stop further away.",
      "Know your liquidation price before entering.",
    ],
    mistakes: ["Sizing by 'feel' or fixed leverage instead of by stop distance.", "Risking 10% to 'make it back'."],
    quiz: [
      {
        q: "Account $2,000, risk 1%, entry 3,000, stop 2,970 (ETH). Position size?",
        options: ["0.33 ETH", "0.67 ETH", "1 ETH", "2 ETH"],
        answer: 1,
        explain: "$20 risk / $30 stop distance = 0.667 ETH.",
      },
      {
        q: "Win rate 35%, avg win 2.5R, avg loss 1R. Expectancy?",
        options: ["-0.125R", "+0.225R", "+0.875R", "0R"],
        answer: 1,
        explain: "0.35 × 2.5 − 0.65 × 1 = 0.875 − 0.65 = +0.225R.",
      },
    ],
  },
  {
    id: "trading-psychology",
    module: "risk",
    title: "Trading psychology: tilt, FOMO & journaling",
    level: "Beginner",
    minutes: 7,
    summary: "Short-term trading amplifies emotional mistakes. Process rules and a journal protect you from yourself.",
    sections: [
      {
        heading: "Common traps",
        body: [],
        bullets: [
          "Revenge trading: increasing size after a loss to win it back.",
          "FOMO: chasing a candle that already moved 3 ATR.",
          "Overtrading: taking B and C setups because you're bored.",
          "Outcome bias: judging a trade by its result instead of whether you followed the plan.",
        ],
      },
      {
        heading: "Process over outcome",
        body: [
          "Write a trading plan: which setups, which sessions, max trades per day, max daily loss. Log every trade with screenshot, setup name, R result and whether it followed the plan. Review weekly - most traders discover 1-2 setups produce nearly all the profit.",
        ],
      },
    ],
    rules: ["Stop after 3 consecutive losses.", "No trading when tired, angry or after alcohol.", "Review your journal weekly."],
    mistakes: ["Skipping the journal after losing days.", "Changing strategy after every losing streak."],
    quiz: [
      {
        q: "You followed your plan perfectly and the trade hit stop loss. It was…",
        options: ["A bad trade", "A good trade with a losing outcome", "A reason to change strategy", "A reason to double size"],
        answer: 1,
        explain: "Judge the process, not a single outcome. Losses are a normal cost of a positive-expectancy system.",
      },
    ],
  },
  {
    id: "trading-plan",
    module: "risk",
    title: "Building your short-term trading plan",
    level: "Intermediate",
    minutes: 6,
    summary: "Turn everything into a one-page plan you can follow under pressure.",
    sections: [
      {
        heading: "Template",
        body: [],
        bullets: [
          "Markets: BTC, ETH (HYPE only with half size - higher volatility)",
          "Sessions: London open and US open only",
          "Setups (max 2): e.g. EMA 9/21 pullback with trend, VWAP reversion on range days",
          "Bias: 1h EMA 50 + Supertrend; skip counter-trend scalps",
          "Risk: 0.5% per trade, −2% daily stop, max 6 trades",
          "Execution: limit entries where possible, stop always placed with the order",
          "Review: journal every trade; weekly review of R by setup",
        ],
      },
      {
        heading: "Using this app in your plan",
        body: [
          "Check the multi-timeframe prediction matrix for bias alignment, the indicator consensus for regime (trend vs range), then use the Strategies lab to confirm your chosen setup has been positive after fees on that coin/timeframe recently.",
        ],
      },
    ],
    mistakes: ["A plan that lives in your head.", "Too many setups to master any of them."],
    quiz: [
      {
        q: "How many setups should a new short-term trader focus on?",
        options: ["1-2", "5-10", "As many as possible", "None - just follow signals"],
        answer: 0,
        explain: "Mastery of one or two setups beats shallow knowledge of many.",
      },
    ],
  },

  // ------------------------------------------------------------------ ALGO
  {
    id: "algo-ml",
    module: "algo",
    title: "How this app's prediction models work",
    level: "Advanced",
    minutes: 11,
    summary: "Six open models - from a random-walk baseline to gradient boosting - are scored walk-forward and blended by recent accuracy.",
    strategy: "ml_ridge",
    sections: [
      {
        heading: "The models",
        body: [],
        bullets: [
          "Random walk + drift: the benchmark. Markets are close to a random walk, so beating it is hard.",
          "Holt linear trend (ETS): exponential smoothing of level and trend, damped for long horizons.",
          "AR(8): regression of the next return on the last 8 returns.",
          "Kalman local trend: a state-space filter estimating hidden 'true' price and velocity.",
          "Ridge regression on 25 normalised indicator features (RSI, MACD, Bollinger %B, ADX, VWAP gap…).",
          "Gradient-boosted trees on the same features - captures non-linear interactions.",
          "Optional: Amazon Chronos-Bolt, an open-weights pre-trained time-series foundation model (enable with WITH_CHRONOS=1).",
        ],
      },
      {
        heading: "Walk-forward evaluation & ensemble",
        body: [
          "For the most recent ~40 bars where the future is already known, each model forecasts H bars ahead using only data available at that time. We measure MAE (average error), hit rate (correct direction) and skill (improvement over 'no change').",
          "Ensemble weights are proportional to 1/MAE, with a bonus for hit rate above 50%. Models that have been wrong lately get little weight - the ensemble adapts to regime changes.",
          "Confidence bands come from recent realised volatility scaled by √horizon: the 68% band is ±1σ, the 95% band ±1.96σ.",
        ],
      },
      {
        heading: "How to use (and not use) the forecast",
        body: [
          "Short-term crypto prices are dominated by noise. A 55% directional hit rate is genuinely good; 90%+ on a small overlapping sample is luck. Treat the forecast as one input (bias), combine it with indicators and levels, and always define risk.",
        ],
      },
    ],
    mistakes: ["Treating the forecast line as where price will go.", "Ignoring the confidence band - it is usually wider than the predicted move."],
    quiz: [
      {
        q: "Why is the random walk + drift model included?",
        options: ["It is the most accurate", "As a benchmark that other models must beat", "Because exchanges require it", "To make the chart look nicer"],
        answer: 1,
        explain: "If a sophisticated model can't beat a naive baseline out-of-sample, it has no real edge.",
      },
      {
        q: "A model has 52% hit rate and positive skill over 500 evaluations. Is that useful?",
        options: ["No, 52% is a coin flip", "Possibly - small persistent edges can be valuable if costs are low", "Only with 100x leverage", "It's guaranteed profit"],
        answer: 1,
        explain: "Small edges compound, but only if trading costs don't consume them.",
      },
    ],
  },
  {
    id: "backtesting-pitfalls",
    module: "algo",
    title: "Backtesting without lying to yourself",
    level: "Advanced",
    minutes: 8,
    summary: "Most backtests look great and trade badly. Learn the biases that inflate results and how to guard against them.",
    sections: [
      {
        heading: "The usual suspects",
        body: [],
        bullets: [
          "Look-ahead bias: using information not available at decision time (e.g. the bar's close to enter at its open).",
          "Overfitting: tuning parameters until history looks perfect - the curve fits noise.",
          "Ignoring costs: fees, spread, slippage and funding easily turn a +20% backtest negative on 1m charts.",
          "Small samples: 15 trades prove nothing. Aim for 100+ across different regimes.",
          "Survivorship & selection: only testing the coin that pumped.",
        ],
      },
      {
        heading: "How the Strategy lab handles it",
        body: [
          "Signals use only the closed bar; the position is held over the next bar. Fees are charged on every position change, adjustable from 0 to 0.1%. The ML strategy retrains walk-forward every 50 bars on past data only. Still: 1000 bars is a short window - check several timeframes and coins before trusting any result.",
        ],
      },
    ],
    rules: ["Out-of-sample or it didn't happen.", "Always compare against buy & hold.", "Prefer simple rules with few parameters."],
    mistakes: ["Optimising 6 parameters on 1000 bars.", "Running a backtest with zero fees and calling it an edge."],
    quiz: [
      {
        q: "A strategy shows +40% with 0% fees and −15% with 0.045% fees. What does this tell you?",
        options: ["The exchange is cheating", "The edge is smaller than trading costs - it's not tradable as-is", "Use more leverage", "Fees don't matter"],
        answer: 1,
        explain: "If costs eliminate the edge, the strategy needs fewer trades, bigger targets or maker execution.",
      },
    ],
  },
]

export const GLOSSARY: { term: string; def: string }[] = [
  { term: "ATR", def: "Average True Range - average bar range including gaps; the standard volatility unit for stops and targets." },
  { term: "R / R-multiple", def: "Profit or loss expressed in units of initial risk. +2R = made twice what you risked." },
  { term: "VWAP", def: "Volume-Weighted Average Price - the average price paid today, weighted by volume." },
  { term: "Slippage", def: "Difference between expected and actual fill price, worst in fast markets and thin books." },
  { term: "Maker / Taker", def: "Maker orders add liquidity (limit orders resting in the book, cheaper); taker orders remove it (market orders)." },
  { term: "Funding rate", def: "Periodic payment between longs and shorts on perpetual futures that keeps the perp near spot." },
  { term: "Open interest", def: "Total number of open futures contracts - rising OI means new money entering." },
  { term: "Liquidation", def: "Forced closure of a leveraged position when margin is insufficient." },
  { term: "Drawdown", def: "Peak-to-trough decline of equity. Max drawdown is the worst such decline." },
  { term: "Sharpe ratio", def: "Return per unit of volatility, annualised. Above 1 is good, above 2 is excellent (and rare)." },
  { term: "Profit factor", def: "Gross profit / gross loss. Above 1.3 after costs is a decent short-term system." },
  { term: "Expectancy", def: "Average R won per trade = Win% × AvgWin − Loss% × AvgLoss." },
  { term: "Walk-forward", def: "Testing by repeatedly training on the past and evaluating on the following unseen period." },
  { term: "Squeeze", def: "Volatility contraction (Bollinger Bands inside Keltner Channels) that often precedes expansion." },
  { term: "Divergence", def: "Price and an oscillator moving in opposite directions - a sign of weakening momentum." },
  { term: "Candlestick pattern", def: "A shape of one to eight candles (e.g. hammer, engulfing, morning star) that hints at a shift or continuation in market mood." },
]
