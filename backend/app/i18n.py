"""Czech translations for API text.

Analysis is computed and cached once in English; `translate(payload, lang)` rewrites the user-facing strings
at response time, so caches stay language-independent. Dynamic sentences are matched with regex templates.
"""
from __future__ import annotations

import re
from typing import Callable

W = {  # words that appear inside templated sentences
    "above": "nad", "below": "pod", "inside": "uvnitř", "rising": "roste", "falling": "klesá",
    "positive": "kladný", "negative": "záporný", "expanding": "se rozšiřuje", "contracting": "se zužuje",
    "up": "nahoru", "down": "dolů", "long": "long", "short": "short", "trending": "trendový", "weak/ranging": "slabý/do strany",
    "recent highs": "nedávná maxima", "recent lows": "nedávná minima", "oversold": "přeprodáno", "overbought": "překoupeno",
    "normal range": "normální rozsah", "mid range": "střední pásmo", "neutral": "neutrální", "Positive": "Kladné", "Negative": "Záporné",
    "buyers": "kupující", "sellers": "prodávající", "Buyers": "Kupující", "Sellers": "Prodávající",
    "Accumulation": "Akumulace", "Distribution": "Distribuce", "uptrend": "býčí", "downtrend": "medvědí",
    "green (long)": "zelený (long)", "red (short)": "červený (short)",
}


def _w(s: str) -> str:
    return W.get(s, s)


EXACT = {
    # strategies
    "EMA 9/21 Scalp + VWAP filter": "EMA 9/21 scalp + VWAP filtr",
    "VWAP Mean Reversion": "Návrat k VWAP",
    "Bollinger + RSI Reversal": "Obrat Bollinger + RSI",
    "Stoch RSI Trend Scalp": "Stoch RSI trendový scalp",
    "Supertrend Follow": "Sledování Supertrendu",
    "Donchian Breakout (Turtle-style)": "Donchian průraz (styl Turtle)",
    "MACD Momentum + ADX filter": "MACD momentum + ADX filtr",
    "Multi-Indicator Confluence": "Konfluence více indikátorů",
    "Walk-forward ML (Ridge)": "Walk-forward ML (Ridge)",
    "scalping": "scalping", "day trading": "day trading", "algorithmic": "algoritmický",
    "Long when EMA9 > EMA21 and price above VWAP, short in the mirror case, flat otherwise.":
        "Long, když EMA9 > EMA21 a cena je nad VWAP, short v zrcadlovém případě, jinak bez pozice.",
    "Fade stretches more than 1 ATR away from VWAP when RSI confirms exhaustion; exit at VWAP.":
        "Obchoduje proti výchylkám o více než 1 ATR od VWAP, když RSI potvrdí vyčerpání; výstup na VWAP.",
    "Buy closes below the lower band with RSI < 30, sell above upper band with RSI > 70; exit at mid band.":
        "Nákup při zavření pod dolním pásmem s RSI < 30, prodej nad horním pásmem s RSI > 70; výstup na středním pásmu.",
    "In the EMA50 trend direction, enter on Stoch RSI crossing out of the extreme zone; exit at the opposite extreme.":
        "Ve směru trendu EMA50 vstup, když Stoch RSI opustí extrémní zónu; výstup na opačném extrému.",
    "Always in the market in the Supertrend (10,3) direction - the line is the trailing stop.":
        "Vždy v trhu ve směru Supertrendu (10,3) - čára slouží jako posuvný stop.",
    "Enter on a close beyond the 20-bar channel, exit on a 10-bar opposite extreme.":
        "Vstup při zavření za 20svíčkovým kanálem, výstup na opačném 10svíčkovém extrému.",
    "Trade MACD histogram direction only when ADX > 20 and price is on the right side of EMA50.":
        "Obchoduje směr MACD histogramu jen při ADX > 20 a ceně na správné straně EMA50.",
    "Votes from RSI, MACD, Supertrend, EMA cross, CMF and VWAP; trade when 4+ of 6 agree.":
        "Hlasují RSI, MACD, Supertrend, křížení EMA, CMF a VWAP; obchod, když se shodne 4+ ze 6.",
    "Ridge model on 25 indicator features predicting the 3-bar move, retrained every 50 bars; trades only when the predicted move beats fees.":
        "Ridge model na 25 indikátorech predikuje pohyb za 3 svíčky, přeučuje se každých 50 svíček; obchoduje jen když predikce překoná poplatky.",
    # models
    "Random Walk + Drift": "Náhodná procházka + drift",
    "Holt Linear Trend (ETS)": "Holtův lineární trend (ETS)",
    "AR(8) Autoregression": "AR(8) autoregrese",
    "Kalman Local Trend": "Kalmanův lokální trend",
    "Ridge on 25 Indicators": "Ridge na 25 indikátorech",
    "Gradient Boosting on Indicators": "Gradient boosting na indikátorech",
    "baseline": "základ", "statistical": "statistický", "machine learning": "strojové učení", "foundation model": "foundation model",
    "Projects the recent average return forward. The benchmark every model must beat.":
        "Promítá nedávný průměrný výnos dopředu. Měřítko, které musí každý model překonat.",
    "Double exponential smoothing of log-price; captures level and local trend.":
        "Dvojité exponenciální vyhlazení log-ceny; zachycuje úroveň a lokální trend.",
    "Ridge-regularized autoregression on the last 8 log-returns, iterated forward.":
        "Ridge-regularizovaná autoregrese na posledních 8 log-výnosech, iterovaná dopředu.",
    "State-space filter estimating hidden price level and velocity under noise.":
        "Stavový filtr odhadující skrytou úroveň ceny a její rychlost v šumu.",
    "Direct multi-horizon linear model on normalized indicator features.":
        "Přímý lineární model pro více horizontů na normalizovaných indikátorech.",
    "Histogram gradient-boosted trees learning non-linear indicator interactions.":
        "Gradient-boosted stromy učící se nelineární vztahy mezi indikátory.",
    "Open-weights pretrained time-series transformer, zero-shot.": "Předtrénovaný open-weights transformer pro časové řady, zero-shot.",
    # indicator names that have a Czech name
    "EMA 9/21 Cross": "Křížení EMA 9/21", "Linear Regression Slope": "Sklon lineární regrese", "Rate of Change (12)": "Rychlost změny (12)",
    "Momentum (10)": "Momentum (10)", "Bollinger Bandwidth": "Šířka Bollingerových pásem", "Keltner Channels": "Keltnerovy kanály",
    "Donchian Channel (20)": "Donchianův kanál (20)", "Historical Volatility": "Historická volatilita",
    "On-Balance Volume": "On-Balance Volume", "Relative Volume": "Relativní objem", "Ichimoku Cloud": "Ichimoku oblak",
    # fixed indicator texts
    "Fast EMA above slow EMA - short-term bullish momentum.": "Rychlá EMA nad pomalou - krátkodobé býčí momentum.",
    "Fast EMA below slow EMA - short-term bearish momentum.": "Rychlá EMA pod pomalou - krátkodobé medvědí momentum.",
    "Percentage price oscillator - normalized MACD comparable across coins.": "Procentní cenový oscilátor - normalizovaný MACD srovnatelný mezi mincemi.",
    "Triple-smoothed rate of change - filters noise.": "Trojitě vyhlazená rychlost změny - filtruje šum.",
    "Oversold - bounce potential.": "Přeprodáno - potenciál k odrazu.",
    "Overbought - pullback risk.": "Překoupeno - riziko korekce.",
    "Multi-timeframe buying pressure.": "Nákupní tlak napříč timeframy.",
    "Below lower band - stretched to downside.": "Pod dolním pásmem - přetaženo dolů.",
    "Above upper band - stretched to upside.": "Nad horním pásmem - přetaženo nahoru.",
    "Squeeze - volatility contraction, breakout likely.": "Squeeze - stažení volatility, pravděpodobný průraz.",
    "Normal band width.": "Normální šířka pásem.",
    "Breakout above Keltner - strong momentum.": "Průraz nad Keltner - silné momentum.",
    "Breakdown below Keltner.": "Propad pod Keltner.",
    "Inside Keltner channel.": "Uvnitř Keltnerova kanálu.",
    "New 20-bar high - breakout.": "Nové 20svíčkové maximum - průraz.",
    "New 20-bar low - breakdown.": "Nové 20svíčkové minimum - propad.",
    "Inside 20-bar range.": "Uvnitř 20svíčkového rozpětí.",
    # signal reasons
    "Market is trending (ADX > 25) - favour continuation.": "Trh je v trendu (ADX > 25) - upřednostni pokračování.",
    "Market is ranging - favour mean reversion, tighter targets.": "Trh jde do strany - upřednostni návrat k průměru a bližší cíle.",
    "Bollinger squeeze detected - expect volatility expansion.": "Zjištěn Bollinger squeeze - čekej nárůst volatility.",
    "Model and indicators disagree - reduced confidence; consider smaller size.": "Model a indikátory se neshodují - nižší jistota; zvaž menší pozici.",
    # practice
    "EMAs stacked bullish (9 > 21 > 50): trend-followers look for longs, ideally on pullbacks.":
        "EMA seřazené býčím směrem (9 > 21 > 50): obchodníci s trendem hledají longy, ideálně na korekcích.",
    "EMAs stacked bearish (9 < 21 < 50): rallies into the EMAs often get sold.":
        "EMA seřazené medvědím směrem (9 < 21 < 50): růsty k EMA se často prodávají.",
    "EMAs are tangled: no clean trend, so direction calls are closer to a coin flip.":
        "EMA jsou propletené: žádný čistý trend, odhad směru je blíž hodu mincí.",
    "MACD histogram positive and growing: momentum is building.": "MACD histogram je kladný a roste: momentum sílí.",
    "MACD histogram positive and shrinking: upside momentum is fading.": "MACD histogram je kladný, ale zmenšuje se: růstové momentum slábne.",
    "MACD histogram negative and growing: selling momentum is building.": "MACD histogram je záporný a roste: prodejní tlak sílí.",
    "MACD histogram negative and shrinking: downside momentum is fading.": "MACD histogram je záporný, ale zmenšuje se: poklesové momentum slábne.",
    "round expired - start a new chart": "kolo vypršelo - načti nový graf",
    "no more candles in this session - start a new chart": "v této relaci už nejsou další svíčky - načti nový graf",
    "that moment is too recent - its future candles have not happened yet": "tento okamžik je příliš nedávný - jeho budoucí svíčky ještě nenastaly",
    "not enough candles after that date - pick an earlier date": "po tomto datu není dost svíček - zvol dřívější datum",
    "no real candles available around that date - try a later date or another coin": "kolem tohoto data nejsou dostupné reálné svíčky - zkus pozdější datum nebo jinou minci",
    "no real example found in the sampled history - try another timeframe": "v prohledané historii se nenašel reálný příklad - zkus jiný timeframe",
}

Rule = tuple[re.Pattern, Callable[[re.Match], str]]
RULES: list[Rule] = [
    (re.compile(r"^Price is (above|below) the (.+?) - (uptrend|downtrend) bias\.$"),
     lambda m: f"Cena je {_w(m[1])} {m[2]} - {_w(m[3])} sklon."),
    (re.compile(r"^Hull MA is (rising|falling) - low-lag trend direction\.$"),
     lambda m: f"Hull MA {_w(m[1])} - směr trendu s malým zpožděním."),
    (re.compile(r"^Price (above|below) VWAP - (buyers|sellers) in control intraday\.$"),
     lambda m: f"Cena {_w(m[1])} VWAP - během dne mají kontrolu {_w(m[2])}."),
    (re.compile(r"^Histogram (positive|negative) and (expanding|contracting)\.$"),
     lambda m: f"Histogram je {_w(m[1])} a {_w(m[2])}."),
    (re.compile(r"^ADX (\d+): (trending|weak/ranging) market, ([+-]DI) dominant\.$"),
     lambda m: f"ADX {m[1]}: {_w(m[2])} trh, převládá {m[3]}."),
    (re.compile(r"^Aroon Up (\d+) vs Down (\d+) - (recent highs|recent lows) dominate\.$"),
     lambda m: f"Aroon Up {m[1]} vs Down {m[2]} - převládají {_w(m[3])}."),
    (re.compile(r"^Price (above|below|inside) the cloud, Tenkan ([<>]) Kijun\.$"),
     lambda m: f"Cena {_w(m[1])} oblaku, Tenkan {m[2]} Kijun."),
    (re.compile(r"^SAR (below|above) price - (long|short) stop-and-reverse regime\.$"),
     lambda m: f"SAR {_w(m[1])} cenou - režim stop-and-reverse {m[2]}."),
    (re.compile(r"^Supertrend is (green \(long\)|red \(short\)); line acts as trailing stop\.$"),
     lambda m: f"Supertrend je {_w(m[1])}; čára slouží jako posuvný stop."),
    (re.compile(r"^20-bar regression slope is (up|down) \((.+) bp/bar\)\.$"),
     lambda m: f"Sklon regrese za 20 svíček míří {_w(m[1])} ({m[2]} bb/svíčku)."),
    (re.compile(r"^Neutral zone \((\d+)\)(, leaning overbought|, leaning oversold)?\.$"),
     lambda m: f"Neutrální zóna ({m[1]})" + {", leaning overbought": ", sklon k překoupení", ", leaning oversold": ", sklon k přeprodání"}.get(m[2] or "", "") + "."),
    (re.compile(r"^%K (\d+) (above|below) %D( - oversold| - overbought)?\.$"),
     lambda m: f"%K {m[1]} {_w(m[2])} %D" + {" - oversold": " - přeprodáno", " - overbought": " - překoupeno"}.get(m[3] or "", "") + "."),
    (re.compile(r"^Fast scalping oscillator at (\d+)\.$"), lambda m: f"Rychlý scalpovací oscilátor na {m[1]}."),
    (re.compile(r"^(CCI|%R|CMO|MFI) (-?\d+): (oversold|overbought|normal range|mid range|neutral)\.$"),
     lambda m: f"{m[1]} {m[2]}: {_w(m[3])}."),
    (re.compile(r"^Price changed (.+)% over 12 bars\.$"), lambda m: f"Cena se za 12 svíček změnila o {m[1]} %."),
    (re.compile(r"^(Positive|Negative) 10-bar momentum\.$"), lambda m: f"{_w(m[1])} momentum za 10 svíček."),
    (re.compile(r"^AO (above|below) zero and (rising|falling)\.$"), lambda m: f"AO {_w(m[1])} nulou a {_w(m[2])}."),
    (re.compile(r"^Bull power (.+), bear power (.+)\.$"), lambda m: f"Síla býků {m[1]}, síla medvědů {m[2]}."),
    (re.compile(r"^Inside bands \((.+)\)\.$"), lambda m: f"Uvnitř pásem ({m[1]})."),
    (re.compile(r"^Average true range = (.+)% of price; use it to size stops\.$"),
     lambda m: f"Průměrné skutečné rozpětí = {m[1]} % ceny; podle něj nastav stopy."),
    (re.compile(r"^Price is (.+) std devs from its 20-bar mean\.$"),
     lambda m: f"Cena je {m[1]} směrodatných odchylek od 20svíčkového průměru."),
    (re.compile(r"^Per-bar realized volatility (.+)%\.$"), lambda m: f"Realizovaná volatilita na svíčku {m[1]} %."),
    (re.compile(r"^OBV (rising|falling) over 10 bars - volume (confirms buyers|favours sellers)\.$"),
     lambda m: f"OBV za 10 svíček {_w(m[1])} - objem " + ("potvrzuje kupující." if m[2] == "confirms buyers" else "nahrává prodávajícím.")),
    (re.compile(r"^(Accumulation|Distribution) \((.+)\)\.$"), lambda m: f"{_w(m[1])} ({m[2]})."),
    (re.compile(r"^A/D momentum (positive|negative)\.$"), lambda m: f"A/D momentum je {_w(m[1])}."),
    (re.compile(r"^(Buyers|Sellers) pushing price with volume\.$"), lambda m: f"{_w(m[1])} tlačí cenu s objemem."),
    (re.compile(r"^Volume is (.+)x the 20-bar average( - high-conviction candle)?\.$"),
     lambda m: f"Objem je {m[1]}× 20svíčkového průměru" + (" - svíčka s vysokým přesvědčením." if m[2] else ".")),
    # signal reasons
    (re.compile(r"^Ensemble forecast (.+)% over (\d+) bars \(P\(up\) (\d+)%\)\.$"),
     lambda m: f"Ensemble předpověď {m[1]} % za {m[2]} svíček (P(růst) {m[3]} %)."),
    (re.compile(r"^Indicator consensus: (.+) \((\d+) bullish / (\d+) bearish\)\.$"),
     lambda m: f"Shoda indikátorů: {RATING.get(m[1], m[1])} ({m[2]} býčích / {m[3]} medvědích)."),
    # practice hints
    (re.compile(r"^RSI (\d+) is oversold\. Bounces are common, but in strong downtrends RSI can stay low\.$"),
     lambda m: f"RSI {m[1]} je v přeprodání. Odrazy jsou časté, ale v silném poklesu může RSI zůstat dole."),
    (re.compile(r"^RSI (\d+) is overbought\. Pullbacks are common, but strong trends can stay overbought\.$"),
     lambda m: f"RSI {m[1]} je v překoupení. Korekce jsou časté, ale silné trendy mohou zůstat překoupené."),
    (re.compile(r"^RSI (\d+) is neutral with a (bullish|bearish) tilt \(above/below 50\)\.$"),
     lambda m: f"RSI {m[1]} je neutrální s {'býčím' if m[2] == 'bullish' else 'medvědím'} sklonem (nad/pod 50)."),
    (re.compile(r"^MACD just crossed (above|below) its signal line: fresh (bullish|bearish) momentum\.$"),
     lambda m: f"MACD právě překřížil signální linii {'směrem nahoru' if m[1] == 'above' else 'směrem dolů'}: čerstvé {'býčí' if m[2] == 'bullish' else 'medvědí'} momentum."),
    (re.compile(r"^Average candle range is (.+)%\. Moves smaller than ~0\.1% are eaten by fees in real trading\.$"),
     lambda m: f"Průměrné rozpětí svíčky je {m[1]} %. Pohyby menší než ~0,1 % v reálném obchodování sežerou poplatky."),
    (re.compile(r"^Candle pattern on the decision bar: (.+)\.$"), lambda m: f"Svíčkový vzor na rozhodovací svíčce: {m[1]}."),
    (re.compile(r"^no (\w+) (\w+) candles around that date - history here starts around (.+)$"),
     lambda m: f"kolem tohoto data nejsou svíčky {m[1]} {m[2]} - historie zde začíná kolem {m[3]}"),
]

RATING = {"Strong Buy": "Silný nákup", "Buy": "Nákup", "Neutral": "Neutrální", "Sell": "Prodej", "Strong Sell": "Silný prodej"}
PATTERN_LABELS = {
    "Random moment": "Náhodný okamžik", "Established trend": "Zavedený trend", "Pullback to EMA 21": "Korekce k EMA 21",
    "EMA 9/21 crossover": "Křížení EMA 9/21", "MACD signal cross": "Křížení MACD se signálem",
    "RSI overbought / oversold": "RSI překoupeno / přeprodáno", "High volatility": "Vysoká volatilita",
    "Candle pattern": "Svíčkový vzor",
}

TEXT_KEYS = {"text", "name", "description", "style", "family", "detail", "pattern_label"}
LIST_KEYS = {"reasons", "hints"}


def tr(s: str, lang: str) -> str:
    if lang != "cs" or not isinstance(s, str):
        return s
    if s in EXACT:
        return EXACT[s]
    if s in PATTERN_LABELS:
        return PATTERN_LABELS[s]
    for rx, fn in RULES:
        m = rx.match(s)
        if m:
            return fn(m)
    return s


def translate(o, lang: str):
    """Return a copy of `o` with user-facing strings translated (no-op for English)."""
    if lang != "cs":
        return o
    if isinstance(o, dict):
        out = {}
        for k, v in o.items():
            if k in TEXT_KEYS and isinstance(v, str):
                out[k] = tr(v, lang)
            elif k in LIST_KEYS and isinstance(v, list):
                out[k] = [tr(x, lang) for x in v]
            else:
                out[k] = translate(v, lang)
        return out
    if isinstance(o, list):
        return [translate(v, lang) for v in o]
    return o
