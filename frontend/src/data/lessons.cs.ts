import type { Lesson, ModuleKey } from "@/data/lessons"

// Czech edition of lessons.ts - same ids, structure and quiz answers.

export const MODULES: { key: ModuleKey; title: string; description: string }[] = [
  { key: "foundations", title: "Základy", description: "Struktura trhu, timeframy, svíčky, objem a klíčové úrovně." },
  { key: "scalping", title: "Scalping", description: "Obchody na sekundy až minuty na grafech 1m-5m, kde rozhodují náklady a exekuce." },
  { key: "daytrading", title: "Day trading", description: "Intradenní trendové, průrazové a reverzní setupy na grafech 5m-1h." },
  { key: "risk", title: "Riziko a psychologie", description: "Velikost pozice, očekávaná hodnota, páka a mentální stránka." },
  { key: "algo", title: "Algoritmické obchodování", description: "Jak fungují modely v této aplikaci a jak poctivě testovat nápady." },
]

export const LESSONS: Lesson[] = [
  // ------------------------------------------------------------------ ZÁKLADY
  {
    id: "market-structure",
    module: "foundations",
    title: "Struktura trhu a analýza více timeframů",
    level: "Beginner",
    minutes: 8,
    summary: "Čti směr trendu ze swingových maxim a minim a slaď timeframe vstupu se sklonem vyššího timeframu.",
    sections: [
      {
        heading: "Swingy určují trend",
        body: [
          "Cena se pohybuje ve vlnách. Rostoucí trend tvoří vyšší maxima (HH) a vyšší minima (HL); klesající trend nižší maxima (LH) a nižší minima (LL). Když neplatí ani jedno, trh jde do strany.",
          "Break of structure (BOS) nastane, když cena zavře za posledním swingem ve směru trendu - potvrzení pokračování. Change of character (CHoCH) je první prolomení proti trendu - včasné varování, samo o sobě ne obrat.",
        ],
      },
      {
        heading: "Analýza shora dolů",
        body: [
          "I krátkodobí obchodníci potřebují mapu z vyššího timeframu (HTF). Běžná sestava je 1h pro sklon, 15m pro strukturu a úrovně a 1-5m pro exekuci. Obchody ve směru HTF trendu mají vítr v zádech; scalpy proti trendu potřebují bližší cíle.",
        ],
        bullets: [
          "1h: je cena nad, nebo pod EMA 50? Trend, nebo pohyb do strany (ADX)?",
          "15m: kde jsou nejbližší swingová maxima/minima a VWAP?",
          "1-5m: čekej na spouštěč ve směru HTF (křížení EMA, návrat nad VWAP, průraz).",
        ],
      },
      {
        heading: "Klouzavé průměry jako zkratka ke struktuře",
        body: [
          "SMA/EMA 20 a 50 shrnují strukturu: cena nad rostoucím MA 50 obvykle tvoří HH/HL. EMA 200 je nejsledovanější dlouhodobá linie - mnoho algoritmů ji bere jako hranici mezi býčím a medvědím trhem.",
        ],
      },
    ],
    rules: [
      "Před obchodem na 1m-5m vždy znej trend na 1h.",
      "Obchoduj se strukturou; proti ní jen na silných úrovních s jasnou invalidací.",
      "Jedno prolomení struktury je informace, ne signál - počkej na potvrzení.",
    ],
    mistakes: [
      "Přiblížit si 1m graf a shortovat každou zelenou svíčku v silném 1h růstu.",
      "Kreslit trendy z knotů na náhodných timeframech, dokud graf neřekne, co chceš.",
      "Brát každý CHoCH jako obrat.",
    ],
    quiz: [
      {
        q: "Rostoucí trend je definován…",
        options: ["Nižšími maximy a nižšími minimy", "Vyššími maximy a vyššími minimy", "Jen cenou nad EMA 200", "Rostoucím objemem"],
        answer: 1,
        explain: "Vyšší maxima a vyšší minima jsou strukturální definice rostoucího trendu.",
      },
      {
        q: "V analýze shora dolů slouží graf 1-5m hlavně k…",
        options: ["Určení směru", "Exekuci / načasování vstupu", "Fundamentální analýze", "Měření fundingu"],
        answer: 1,
        explain: "Vyšší timeframy dávají směr; nižší timeframy přesné vstupy.",
      },
    ],
  },
  {
    id: "candles-volume",
    module: "foundations",
    title: "Svíčky, objem a tok peněz",
    level: "Beginner",
    minutes: 7,
    summary: "Price action ukazuje, kdo svíčku vyhrál; objem ukazuje, jak velké přesvědčení za tím bylo.",
    sections: [
      {
        heading: "Svíčky, na kterých v krátkodobém obchodování záleží",
        body: ["Většina jednosvíčkových vzorů je na 1m grafu šum. Smysl dostávají na úrovních (VWAP, předchozí maximum/minimum, kulatá čísla) a s objemem. Kompletní atlas 100+ vzorů najdeš v záložce Svíčky."],
        bullets: [
          "Pohlcení (engulfing): tělo zcela překryje předchozí tělo - silná změna kontroly.",
          "Pin bar / kladivo: dlouhý knot odmítající úroveň - sběr likvidity a obrat.",
          "Inside bar: stažení rozpětí - často předchází průrazu.",
          "Marubozu: plné tělo bez knotů - svíčka momenta; pokračování je pravděpodobné.",
        ],
      },
      {
        heading: "Objem potvrzuje",
        body: [
          "Relativní objem (aktuální / průměr 20 svíček) nad ~1,8× značí institucionální aktivitu nebo likvidace. Průrazy na nízkém objemu selhávají častěji.",
          "OBV přičítá objem při růstových zavřeních a odečítá při poklesových - rostoucí OBV při stagnující ceně často předchází růstu. MFI je RSI vážené objemem; CMF měří akumulaci (zavření u maxima) vs distribuci (zavření u minima) za 20 svíček.",
        ],
      },
    ],
    rules: ["Vzory platí jen na úrovních.", "Upřednostňuj průrazy s rostoucím relativním objemem.", "Sleduj divergenci mezi OBV/CMF a cenou."],
    mistakes: ["Obchodovat každé doji.", "Ignorovat, že objem v kryptu skáče kolem fundingu a likvidací."],
    quiz: [
      {
        q: "Relativní objem 2,3× na průrazové svíčce naznačuje…",
        options: ["Nízké přesvědčení", "Silnou účast za pohybem", "Blížící se obrat", "Vůbec nic"],
        answer: 1,
        explain: "Vysoký relativní objem znamená, že se do pohybu zapojilo hodně účastníků, což zvyšuje šanci na pokračování.",
      },
    ],
  },
  {
    id: "support-resistance",
    module: "foundations",
    title: "Support, rezistence a likvidita",
    level: "Beginner",
    minutes: 7,
    summary: "Cena reaguje tam, kde se shlukují příkazy: předchozí maxima/minima, kulatá čísla, VWAP a denní open.",
    sections: [
      {
        heading: "Kde leží příkazy",
        body: [
          "Support a rezistence jsou zóny, kde se hromadí čekající příkazy - a stop lossy. Nejsledovanější úrovně jsou maximum/minimum předchozího dne, maxima/minima seance, kulatá čísla (BTC 100k, ETH 4k) a VWAP.",
          "Stopy se shlukují těsně za zřejmými maximy a minimy. Rychlé pohyby přes tyto úrovně, které se okamžitě otočí, jsou 'liquidity sweep' - oblíbený scalp: počkej na sweep a návrat, pak obchoduj zpět do rozpětí.",
        ],
      },
      {
        heading: "Výměna rolí",
        body: ["Prolomená rezistence se často stává supportem (a naopak). Retest prolomené úrovně s odmítavou svíčkou je jeden z nejčistších vstupů s nízkým rizikem."],
      },
    ],
    rules: ["Úrovně si vyznač před seancí, ne během obchodu.", "Používej zóny, ne jednotlivé ceny.", "Stop dej za úroveň plus malou rezervu podle ATR, ne přesně na ni."],
    mistakes: ["Dát stop přesně na zřejmé maximum - tam, kde ho mají všichni ostatní.", "Nakreslit 20 čar, aby cena byla vždycky 'na úrovni'."],
    quiz: [
      {
        q: "Cena vystřelí nad maximum předchozího dne a do dvou svíček zavře zpět pod ním. Tomu se běžně říká…",
        options: ["Průraz", "Liquidity sweep / lov stopů", "Golden cross", "Squeeze"],
        answer: 1,
        explain: "Výstřel spustil stopy nad maximem a pak selhal - sweep. Obchodovat návrat do rozpětí je klasický scalp.",
      },
    ],
  },

  // ------------------------------------------------------------------ SCALPING
  {
    id: "scalping-fundamentals",
    module: "scalping",
    title: "Základy scalpingu: rozhodují náklady",
    level: "Beginner",
    minutes: 10,
    summary: "Scalpy berou malé pohyby mnohokrát denně. U malých cílů se poplatky, spread a skluz stávají největším zabijákem výhody.",
    sections: [
      {
        heading: "Co je scalping",
        body: [
          "Scalping cílí na pohyby o několik ticků až ~0,5 % držené sekundy až minuty na grafech 1m-5m. Výhoda plyne z vysoké frekvence a těsného rizika, ne z velkých výher.",
        ],
      },
      {
        heading: "Matematika nákladů",
        body: [
          "Je-li tvůj stop 0,20 % daleko a obchod tam a zpět stojí 0,09 % (0,045 % taker na každé straně), náklady činí 0,45R na každý obchod. S cílem 1,5R je úspěšnost pro vyrovnání (1 + 0,45) / (1 + 1,5) = 58 % - ještě před skluzem.",
          "Kde to jde, používej maker (limitní) příkazy, rozšiř cíle nebo obchoduj vyšší timeframe. Svá čísla si ověř v kalkulačce Fee break-even v záložce Nástroje.",
        ],
        bullets: [
          "Úspěšnost pro vyrovnání = (1 + náklady v R) / (1 + poměr zisk:riziko)",
          "Náklady v R = poplatek za obchod tam a zpět % / vzdálenost stopu %",
        ],
      },
      {
        heading: "Kdy scalpovat",
        body: ["Scalpy fungují nejlépe v likvidních, aktivních seancích (překryv Londýna a NY), s jasnými intradenními úrovněmi a dostatečným ATR, aby cíle pohodlně pokryly náklady. Vyhni se mrtvým hodinám a vteřinám kolem důležitých zpráv."],
      },
    ],
    rules: ["Cíl ≥ 3× poplatky tam a zpět.", "Po 3 ztrátových obchodech v řadě pro dnešek konec.", "Obchoduj jen nejlikvidnější páry (BTC, ETH)."],
    mistakes: ["50 obchodů denně s taker poplatky a cíli 0,1 %.", "Posouvat stopy, aby měl obchod 'prostor' - scalp musí mít pravdu rychle."],
    quiz: [
      {
        q: "Stop 0,2 %, poplatky tam a zpět 0,09 %, cíl 2R. Jaká je úspěšnost pro vyrovnání?",
        options: ["33 %", "48 %", "58 %", "65 %"],
        answer: 1,
        explain: "Náklady = 0,09 / 0,2 = 0,45R. BE = (1 + 0,45) / (1 + 2) = 48,3 %.",
      },
      {
        q: "Která změna nejvíc zlepší ziskovost scalpingu retailového obchodníka?",
        options: ["Vyšší páka", "Limitní (maker) příkazy a větší cíle", "Obchodovat víc párů", "Zrušit stopy"],
        answer: 1,
        explain: "Snížení nákladů a zvýšení zisku vůči nákladům přímo snižuje potřebnou úspěšnost.",
      },
    ],
  },
  {
    id: "ema-ribbon-scalp",
    module: "scalping",
    title: "Trendový scalp EMA 9/21 s filtrem VWAP",
    level: "Beginner",
    minutes: 8,
    summary: "Jeď krátké výtrysky momenta, když je rychlá EMA nad pomalou a cena na správné straně VWAP.",
    strategy: "ema_cross",
    sections: [
      {
        heading: "Logika",
        body: [
          "EMA 9 reaguje rychle, EMA 21 určuje krátkodobý trend. Když je 9 > 21, momentum míří nahoru. VWAP filtruje intradenní 'férovou cenu': longy jen nad VWAP, shorty jen pod ním.",
          "Nejlepší vstupy jsou korekce k EMA 9 nebo 21 po křížení, ne samotná svíčka křížení (bývá přetažená).",
        ],
      },
    ],
    setup: {
      timeframes: "exekuce 1m-5m, směr 15m-1h",
      indicators: ["EMA 9", "EMA 21", "VWAP", "Relativní objem"],
      long: ["EMA 9 překříží EMA 21 nahoru", "Cena nad VWAP", "Vstup na první korekci k EMA 9/21, která vydrží"],
      short: ["EMA 9 překříží EMA 21 dolů", "Cena pod VWAP", "Vstup na první korekci k EMA 9/21, která je odmítnuta"],
      exit: ["Cíl 1,5-2R nebo předchozí swing", "Výstup, když svíčka zavře za EMA 21 proti tobě"],
      stop: "Za swingem korekce nebo 1-1,5 ATR",
    },
    mistakes: ["Obchodovat křížení v trhu do strany (zkontroluj ADX > 20).", "Honit třetí nebo čtvrtý impuls - trendy na 1m se rychle vyčerpají."],
    quiz: [
      {
        q: "Proč se v tomto setupu používá VWAP jako filtr?",
        options: ["Předpovídá další svíčku", "Odděluje intradenní kontrolu kupujících a prodávajících", "Vyžadují ho burzy", "Nahrazuje stop loss"],
        answer: 1,
        explain: "Cena nad VWAP znamená, že průměrný dnešní účastník je v zisku na longu - kontrolu mají kupující.",
      },
    ],
  },
  {
    id: "vwap-trading",
    module: "scalping",
    title: "Odrazy od VWAP a návrat k průměru",
    level: "Intermediate",
    minutes: 9,
    summary: "VWAP je objemem vážená férová cena seance. Při přetažení se k ní cena vrací a v trendu se od ní odráží.",
    strategy: "vwap_reversion",
    sections: [
      {
        heading: "Dva způsoby obchodování VWAP",
        body: [
          "Trendové dny: cena zůstává na jedné straně VWAP; korekce k VWAP jsou vstupy ve směru trendu (odraz od VWAP).",
          "Dny do strany: cena osciluje kolem VWAP; výchylky o 1-2 ATR (nebo za pásma směrodatné odchylky VWAP) se obvykle vracejí (návrat k VWAP).",
          "Rozlišíš je pomocí ADX a sklonu VWAP: plochý VWAP + nízké ADX = den pro návrat k průměru.",
        ],
      },
      {
        heading: "Specifika krypta",
        body: ["Krypto se obchoduje 24/7, takže 'seanční' VWAP se obvykle kotví v 00:00 UTC (jako v této aplikaci). Někteří obchodníci kotví VWAP i k důležitým událostem, třeba k týdennímu openu nebo velké likvidační svíčce."],
      },
    ],
    setup: {
      timeframes: "1m-5m",
      indicators: ["VWAP (denní)", "ATR 14", "RSI 14"],
      long: ["Cena ≥ 1 ATR pod VWAP", "RSI < 35", "Býčí odmítavá svíčka"],
      short: ["Cena ≥ 1 ATR nad VWAP", "RSI > 65", "Medvědí odmítavá svíčka"],
      exit: ["Take profit na VWAP"],
      stop: "1 ATR za vstupem nebo za extrémním knotem",
    },
    mistakes: ["Opakovaně obchodovat proti silnému trendovému dni zpět k VWAP.", "Používat VWAP v 00:30 UTC, kdy má ještě skoro žádná data."],
    quiz: [
      {
        q: "VWAP strmě roste, ADX je 35. Lepší přístup k VWAP je…",
        options: ["Shortovat každou výchylku nad VWAP", "Nakupovat korekce k VWAP", "Ignorovat VWAP", "Obchodovat jen v čase fundingu"],
        answer: 1,
        explain: "Silný trend + skloněný VWAP = trendový den; obchodovat proti němu znamená bojovat s proudem.",
      },
    ],
  },
  {
    id: "momentum-oscillators",
    module: "scalping",
    title: "Oscilátory momenta: RSI, Stoch RSI, MACD",
    level: "Intermediate",
    minutes: 10,
    summary: "Oscilátory měří rychlost ceny. Používej je k načasování uvnitř trendu, ne jako samostatné signály obratu.",
    strategy: "stochrsi_scalp",
    sections: [
      {
        heading: "RSI a Stochastic RSI",
        body: [
          "RSI (14) porovnává průměrné zisky a ztráty; > 70 je překoupeno, < 30 přeprodáno. V silných trendech může RSI zůstat překoupené celé hodiny - ber ho jako nástroj načasování, ne jako tlačítko 'teď shortuj'.",
          "Stochastic RSI aplikuje stochastický vzorec na RSI, takže je velmi rychlý - ideální pro scalpy 1-5m. Osvědčená praxe: ber křížení Stoch RSI jen ve směru vyššího trendu (např. nad EMA 50).",
        ],
      },
      {
        heading: "MACD",
        body: [
          "MACD = EMA12 − EMA26, signál = EMA9 z MACD, histogram = rozdíl. Rostoucí histogram znamená zrychlující momentum. Kombinuj s ADX > 20, abys se vyhnul pohybu do strany (viz strategie MACD + ADX).",
        ],
      },
      {
        heading: "Divergence",
        body: ["Když cena udělá nové maximum, ale RSI/MACD nižší maximum, momentum slábne - varování utáhnout stopy nebo se připravit na setup obratu na úrovni."],
      },
    ],
    setup: {
      timeframes: "1m-15m",
      indicators: ["Stoch RSI", "EMA 50", "RSI 14"],
      long: ["Cena nad EMA 50", "Stoch RSI %K překříží %D nahoru pod 30"],
      short: ["Cena pod EMA 50", "Stoch RSI %K překříží %D dolů nad 70"],
      exit: ["Opačný extrém Stoch RSI (80 / 20)", "Zavření zpět přes EMA 50"],
      stop: "Pod/nad posledním swingem, ~1 ATR",
    },
    mistakes: ["Shortovat, protože RSI je 75 v parabolickém růstu.", "Používat 5 oscilátorů, které měří totéž, a nazývat to konfluencí."],
    quiz: [
      {
        q: "Cena udělá vyšší maximum, RSI nižší maximum. To je…",
        options: ["Býčí divergence", "Medvědí divergence", "Golden cross", "Skrytá býčí divergence"],
        answer: 1,
        explain: "Slábnoucí momentum při rostoucí ceně = medvědí (klasická) divergence.",
      },
      {
        q: "Proč filtrovat signály Stoch RSI pomocí EMA 50?",
        options: ["Aby se obchodovalo jen ve směru převládajícího trendu", "Kvůli nižším poplatkům", "Protože EMA 50 předpovídá vrcholy", "Signály jsou rychlejší"],
        answer: 0,
        explain: "Rychlé oscilátory dávají signály neustále; trendový filtr tě drží na straně s větrem v zádech.",
      },
    ],
  },
  {
    id: "orderflow-perps",
    module: "scalping",
    title: "Order flow, funding a likvidace (krypto perpy)",
    level: "Advanced",
    minutes: 9,
    summary: "Perpetual futures přidávají unikátní signály: nerovnováhu v knize příkazů, funding, open interest a likvidační kaskády.",
    sections: [
      {
        heading: "Kniha příkazů a páska",
        body: [
          "Kniha příkazů ukazuje čekající limitní příkazy; páska (time & sales) ukazuje provedené tržní příkazy. Velké čekající nákupní příkazy mohou fungovat jako support, ale mohou být i staženy (spoofing). Agresivní tržní nákupy beroucí nabídky jsou spolehlivější než čekající objem.",
        ],
      },
      {
        heading: "Funding a open interest",
        body: [
          "Perpy používají platby fundingu, aby držely cenu u spotu: kladný funding znamená, že longy platí shortům, což signalizuje přeplněné longy. Extrémní funding + rostoucí open interest + stagnující cena = palivo pro squeeze opačným směrem.",
        ],
      },
      {
        heading: "Likvidační kaskády",
        body: [
          "Pozice s pákou jsou násilně uzavřeny na likvidační ceně, což vytváří tržní příkazy, které tlačí cenu dál a likvidují další obchodníky. Tyto kaskády tvoří dlouhé knoty, které vidíš na 1m grafech. Scalpeři často čekají, až se kaskáda vyčerpá (obrovský relativní objem, dlouhý knot), a obchodují odraz zpět.",
        ],
      },
    ],
    rules: ["Nikdy nedrž scalpy s maximální pákou přes čas fundingu.", "Likvidační knoty ber jako události volatility: menší pozice, širší stopy, nebo stát stranou."],
    mistakes: ["Věřit velké nákupní zdi, aniž bys viděl, že pohlcuje prodeje.", "Nechat se zlikvidovat, protože stop ležel až za likvidační cenou."],
    quiz: [
      {
        q: "Funding je silně kladný a open interest roste, zatímco cena stagnuje. Jaké riziko se buduje?",
        options: ["Short squeeze", "Long squeeze / likvidace longů", "Žádné riziko", "Výpadek burzy"],
        answer: 1,
        explain: "Přeplněné longy, které platí funding, jsou při stagnující ceně náchylné k propláchnutí dolů.",
      },
    ],
  },

  // ------------------------------------------------------------------ DAY TRADING
  {
    id: "trend-following",
    module: "daytrading",
    title: "Sledování trendu: Supertrend, ADX a korekce",
    level: "Intermediate",
    minutes: 9,
    summary: "Nech zisky běžet v trendovém trhu pomocí posuvného stopu podle ATR a vyhni se pohybu do strany pomocí ADX.",
    strategy: "supertrend",
    sections: [
      {
        heading: "Supertrend a Parabolic SAR",
        body: [
          "Supertrend kreslí čáru ve vzdálenosti ATR × násobitel od ceny, která se otočí, když cena zavře přes ni. Slouží jako filtr směru i posuvný stop. Parabolic SAR se s dozráváním trendu zrychluje směrem k ceně - dobrý pro výstupy.",
        ],
      },
      {
        heading: "ADX: je tu trend?",
        body: [
          "ADX měří sílu trendu bez ohledu na směr: < 20 slabý/do strany, > 25 trend, > 40 velmi silný. +DI vs −DI určuje směr. Trendové systémy v rozpětí prodělávají; vypnout je při ADX < 20 je nejjednodušší zlepšení.",
        ],
      },
      {
        heading: "Ichimoku v jednom odstavci",
        body: ["Cena nad oblakem a Tenkan nad Kijun = býčí režim. Oblak funguje jako dynamický support/rezistence; tlustý oblak je silnější než tenký."],
      },
    ],
    setup: {
      timeframes: "5m-1h",
      indicators: ["Supertrend (10,3)", "ADX 14", "EMA 50"],
      long: ["Supertrend zelený", "ADX > 20 a +DI > -DI", "Vstup na korekci k EMA 21/čáře Supertrendu"],
      short: ["Supertrend červený", "ADX > 20 a -DI > +DI", "Vstup na korekci k EMA 21/čáře Supertrendu"],
      exit: ["Supertrend se otočí", "Volitelně částečný výběr zisku na 2R"],
      stop: "Čára Supertrendu (posuvná)",
    },
    mistakes: ["Provozovat trendové systémy v rozpětí 0,3 %.", "Brát zisky příliš brzy - trendové systémy potřebují velké výhry, aby zaplatily mnoho malých ztrát."],
    quiz: [
      {
        q: "ADX = 14. Co ti to říká?",
        options: ["Silný růst", "Silný pokles", "Slabý trend / pohyb do strany", "Překoupeno"],
        answer: 2,
        explain: "ADX < 20 značí slabý nebo žádný trend; o směru neříká nic.",
      },
    ],
  },
  {
    id: "breakout-trading",
    module: "daytrading",
    title: "Průrazy: Donchianovy kanály, squeeze a falešné průrazy",
    level: "Intermediate",
    minutes: 9,
    summary: "Volatilita se stahuje, než se rozšíří. Obchoduj rozšíření s potvrzením a nauč se poznat selhané průrazy.",
    strategy: "donchian",
    sections: [
      {
        heading: "Donchian / Turtle průraz",
        body: [
          "Donchianův kanál je nejvyšší maximum a nejnižší minimum za posledních N svíček. Turtle obchodníci kupovali 20denní maxima a vystupovali na 10denních minimech. Stejná logika funguje intradenně na svíčkách 15m-1h v kryptu.",
        ],
      },
      {
        heading: "Squeeze",
        body: [
          "Když šířka Bollingerových pásem klesne do svých nejnižších 20 % (Bollinger uvnitř Keltneru = 'TTM squeeze'), je volatilita stlačená. Následné rozšíření bývá velké. Směr není známý, dokud cena neprorazí - počkej tedy na zavření mimo rozpětí s objemem.",
        ],
      },
      {
        heading: "Falešné průrazy",
        body: ["Mnoho průrazů selže - hlavně na nízkém objemu a proti HTF trendu. Průraz, který zavře zpět uvnitř rozpětí, je silný signál obratu (viz liquidity sweep)."],
      },
    ],
    setup: {
      timeframes: "15m-1h",
      indicators: ["Donchian 20", "Šířka Bollingerových pásem", "Relativní objem"],
      long: ["Zavření nad 20svíčkovým maximem", "Relativní objem > 1,5×", "Nejlépe po squeeze"],
      short: ["Zavření pod 20svíčkovým minimem", "Relativní objem > 1,5×"],
      exit: ["Opačný 10svíčkový extrém", "Nebo zavření zpět v rozpětí (selhaný průraz)"],
      stop: "Střed rozpětí nebo 1,5 ATR",
    },
    mistakes: ["Kupovat knot, ne zavření.", "Ignorovat objem na průrazové svíčce."],
    quiz: [
      {
        q: "Šířka Bollingerových pásem je na 5denním minimu. Co čekat?",
        options: ["Nízkou volatilitu navždy", "Brzké rozšíření volatility, směr neznámý", "Zaručený průraz nahoru", "Vyšší poplatky"],
        answer: 1,
        explain: "Volatilita se vrací k průměru; po stlačení obvykle přijde rozšíření, ale squeeze nepředpovídá směr.",
      },
    ],
  },
  {
    id: "mean-reversion",
    module: "daytrading",
    title: "Návrat k průměru: Bollingerova pásma + RSI",
    level: "Intermediate",
    minutes: 8,
    summary: "V rozpětí se cena vychýlená o dvě směrodatné odchylky od průměru obvykle vrací. Kombinuj pásma s oscilátory pro vyšší šanci.",
    strategy: "bb_rsi",
    sections: [
      {
        heading: "Logika",
        body: [
          "Bollingerova pásma = SMA 20 ± 2 směrodatné odchylky. Při stabilním rozdělení padne asi 95 % zavření dovnitř; zavření venku jsou statisticky přetažená. %B < 0 znamená pod dolním pásmem. Z-skóre vyjadřuje totéž ve směrodatných odchylkách.",
          "Požadavek RSI < 30 zároveň odfiltruje výchylky, za kterými je stále silné momentum.",
        ],
      },
      {
        heading: "Na režimu záleží",
        body: ["Návrat k průměru vydělává v rozpětí a prodělává v trendu ('chůze po pásmu'). Používej ho jen při ADX < 20-25 a plochých nebo se stahujících pásmech."],
      },
    ],
    setup: {
      timeframes: "5m-30m",
      indicators: ["Bollinger 20,2", "RSI 14", "ADX 14"],
      long: ["Zavření pod dolním pásmem", "RSI < 30", "ADX < 25"],
      short: ["Zavření nad horním pásmem", "RSI > 70", "ADX < 25"],
      exit: ["Střední pásmo (SMA 20)"],
      stop: "1-1,5 ATR za extrémem vstupní svíčky",
    },
    mistakes: ["Obchodovat proti chůzi po pásmu při průrazu.", "Průměrovat dolů, protože 'to se přece musí vrátit'."],
    quiz: [
      {
        q: "Reverze Bollinger + RSI funguje nejlépe, když…",
        options: ["ADX > 40", "Trh jde do strany", "Vycházejí důležité zprávy", "Objem skáče 5×"],
        answer: 1,
        explain: "Návrat k průměru předpokládá, že se cena vrací k průměru - platí v rozpětí, ne v silném trendu.",
      },
    ],
  },
  {
    id: "confluence",
    module: "daytrading",
    title: "Budování konfluence (bez klamání sebe sama)",
    level: "Intermediate",
    minutes: 7,
    summary: "Kombinuj nezávislé důkazy - trend, momentum, objem, úroveň - místo vršení pěti podobných oscilátorů.",
    strategy: "confluence",
    sections: [
      {
        heading: "Nezávislé důkazy",
        body: [
          "RSI, Stochastic, CCI a Williams %R jsou všechno oscilátory momenta - shoda pěti z nich je jeden důkaz, ne pět. Dobrá konfluence míchá kategorie: trend (EMA/Supertrend), momentum (RSI/MACD), objem (CMF/OBV), poloha (VWAP/úroveň).",
          "Stránka Analýza v této aplikaci řadí 44 indikátorů do těchto kategorií a nejprve průměruje uvnitř každé kategorie, aby jedna rodina nemohla převážit.",
        ],
      },
      {
        heading: "Jednoduchý checklist",
        body: [],
        bullets: [
          "Trend: směr EMA na HTF a na 5m se shoduje",
          "Poloha: na VWAP, klíčové úrovni nebo extrému pásma",
          "Spouštěč: svíčkový vzor nebo křížení oscilátoru",
          "Objem: relativní objem ≥ 1,2× nebo souhlasí CMF",
          "Riziko: stop definován, R:R ≥ 1,5 po poplatcích",
        ],
      },
    ],
    mistakes: ["Počítat korelované indikátory jako samostatná potvrzení.", "Přidávat indikátory, dokud každý obchod 'nemá konfluenci'."],
    quiz: [
      {
        q: "Která sada dává nejvíc nezávislé potvrzení?",
        options: ["RSI + Stoch + CCI", "Trend EMA + CMF + poloha vůči VWAP", "MACD + PPO + TRIX", "SMA 20 + SMA 21 + EMA 20"],
        answer: 1,
        explain: "Trend, objem a poloha měří různé věci; ostatní jsou téměř duplikáty.",
      },
    ],
  },
  {
    id: "session-trading",
    module: "daytrading",
    title: "Krypto seance a průrazy otevíracího rozpětí",
    level: "Beginner",
    minutes: 6,
    summary: "Krypto nikdy nezavírá, ale likvidita stále sleduje asijské, londýnské a newyorské hodiny. Načasuj obchodování na dobu, kdy se trh hýbe.",
    sections: [
      {
        heading: "Seance",
        body: [
          "Asie (00:00-08:00 UTC) bývá do strany; otevření Londýna (07:00-08:00 UTC) a New Yorku (13:30-14:30 UTC, včetně amerických akcií) přináší objem a směrové pohyby. Víkendy jsou řidší a náchylné k falešným pohybům.",
        ],
      },
      {
        heading: "Průraz otevíracího rozpětí (ORB)",
        body: [
          "Vyznač si maximum a minimum prvních 15-30 minut po otevření seance. Zavření mimo toto rozpětí s objemem často určí směr na několik dalších hodin. Stop na druhé straně rozpětí nebo v jeho středu.",
        ],
      },
    ],
    rules: ["Znej časy amerických makro dat (CPI, FOMC) - prvních pár minut stůj stranou.", "O víkendu zmenši pozice."],
    mistakes: ["Obchodovat průrazy v neděli ve 03:00 UTC.", "Zapomenout na posun časů seancí kvůli letnímu času."],
    quiz: [
      {
        q: "Které období má obvykle nejvyšší volatilitu krypta?",
        options: ["Neděle 03:00 UTC", "Otevření USA ~13:30-15:00 UTC", "Asijský oběd", "Všechny hodiny jsou stejné"],
        answer: 1,
        explain: "Otevření amerických akcií a makro data se překrývají s londýnským odpolednem - vrchol likvidity a volatility.",
      },
    ],
  },

  // ------------------------------------------------------------------ RIZIKO
  {
    id: "risk-management",
    module: "risk",
    title: "Řízení rizika a velikost pozice",
    level: "Beginner",
    minutes: 10,
    summary: "Stop určuje riziko; velikost pozice z něj dělá pevné % účtu. Je to nejdůležitější dovednost vůbec.",
    sections: [
      {
        heading: "Vzorec velikosti pozice",
        body: [
          "Velikost pozice = (Účet × Riziko %) / |Vstup − Stop|. S účtem $1 000, rizikem 1 % a vzdáleností stopu $150 na BTC je velikost = $10 / $150 = 0,0667 BTC. Signální karta na Přehledu to spočítá za tebe.",
          "Páka je důsledek velikosti a vzdálenosti stopu, ne volba. Těsné scalpovací stopy přirozeně dávají vysokou nominální páku - což je v pořádku, jen když je stop dodržen a likvidační cena leží daleko za ním.",
        ],
      },
      {
        heading: "Stopy podle ATR",
        body: ["Stopy na 1-2 × ATR se přizpůsobují volatilitě: širší, když je trh divoký, těsnější, když je klidný. Stopy uvnitř běžného šumu (< 0,5 ATR) tě vyhodí náhodně."],
      },
      {
        heading: "R-násobky a očekávaná hodnota",
        body: [
          "Měř obchody v R (násobcích počátečního rizika). Očekávaná hodnota = Win% × Průměrná výhra (R) − Loss% × Průměrná ztráta (R). Systém se 40 % výher v průměru 2R a 60 % ztrát po 1R má očekávanou hodnotu +0,2R na obchod.",
        ],
      },
    ],
    rules: [
      "Riskuj 0,5-1 % na obchod; nikdy víc než 2 %.",
      "Denní limit ztráty: −3R → pro dnešek konec.",
      "Nikdy neposouvej stop dál od ceny.",
      "Před vstupem znej svou likvidační cenu.",
    ],
    mistakes: ["Určovat velikost 'od oka' nebo pevnou pákou místo podle vzdálenosti stopu.", "Riskovat 10 %, abys to 'vrátil'."],
    quiz: [
      {
        q: "Účet $2 000, riziko 1 %, vstup 3 000, stop 2 970 (ETH). Velikost pozice?",
        options: ["0,33 ETH", "0,67 ETH", "1 ETH", "2 ETH"],
        answer: 1,
        explain: "Riziko $20 / vzdálenost stopu $30 = 0,667 ETH.",
      },
      {
        q: "Úspěšnost 35 %, průměrná výhra 2,5R, průměrná ztráta 1R. Očekávaná hodnota?",
        options: ["-0,125R", "+0,225R", "+0,875R", "0R"],
        answer: 1,
        explain: "0,35 × 2,5 − 0,65 × 1 = 0,875 − 0,65 = +0,225R.",
      },
    ],
  },
  {
    id: "trading-psychology",
    module: "risk",
    title: "Psychologie obchodování: tilt, FOMO a deník",
    level: "Beginner",
    minutes: 7,
    summary: "Krátkodobé obchodování zesiluje emoční chyby. Procesní pravidla a deník tě chrání před sebou samým.",
    sections: [
      {
        heading: "Běžné pasti",
        body: [],
        bullets: [
          "Revenge trading: zvětšování pozic po ztrátě, abys ji vrátil.",
          "FOMO: honění svíčky, která už ujela 3 ATR.",
          "Overtrading: brát B a C setupy, protože se nudíš.",
          "Outcome bias: hodnotit obchod podle výsledku místo podle toho, jestli jsi dodržel plán.",
        ],
      },
      {
        heading: "Proces nad výsledkem",
        body: [
          "Napiš si obchodní plán: které setupy, které seance, maximum obchodů denně, maximální denní ztráta. Zapisuj každý obchod se screenshotem, názvem setupu, výsledkem v R a tím, zda odpovídal plánu. Jednou týdně vše projdi - většina obchodníků zjistí, že 1-2 setupy tvoří skoro celý zisk.",
        ],
      },
    ],
    rules: ["Po 3 ztrátách v řadě konec.", "Neobchoduj unavený, naštvaný ani po alkoholu.", "Deník procházej každý týden."],
    mistakes: ["Vynechat deník po ztrátových dnech.", "Měnit strategii po každé sérii ztrát."],
    quiz: [
      {
        q: "Dodržel jsi plán přesně a obchod skončil na stop lossu. Byl to…",
        options: ["Špatný obchod", "Dobrý obchod se ztrátovým výsledkem", "Důvod změnit strategii", "Důvod zdvojnásobit pozici"],
        answer: 1,
        explain: "Hodnoť proces, ne jednotlivý výsledek. Ztráty jsou běžná cena systému s kladnou očekávanou hodnotou.",
      },
    ],
  },
  {
    id: "trading-plan",
    module: "risk",
    title: "Sestavení krátkodobého obchodního plánu",
    level: "Intermediate",
    minutes: 6,
    summary: "Převeď všechno do jednostránkového plánu, který dokážeš dodržet i pod tlakem.",
    sections: [
      {
        heading: "Šablona",
        body: [],
        bullets: [
          "Trhy: BTC, ETH (HYPE jen s poloviční pozicí - vyšší volatilita)",
          "Seance: jen otevření Londýna a USA",
          "Setupy (max 2): např. korekce EMA 9/21 s trendem, návrat k VWAP ve dnech do strany",
          "Směr: EMA 50 + Supertrend na 1h; scalpy proti trendu vynechat",
          "Riziko: 0,5 % na obchod, denní stop −2 %, max 6 obchodů",
          "Exekuce: limitní vstupy, kde to jde, stop vždy zadaný spolu s příkazem",
          "Revize: deník každého obchodu; týdenní přehled R podle setupu",
        ],
      },
      {
        heading: "Jak tuto aplikaci zapojit do plánu",
        body: [
          "Zkontroluj matici předpovědí napříč timeframy kvůli souladu směru, shodu indikátorů kvůli režimu (trend vs rozpětí) a v Laboratoři strategií ověř, že tvůj setup byl na dané minci a timeframu v poslední době po poplatcích ziskový.",
        ],
      },
    ],
    mistakes: ["Plán, který existuje jen v hlavě.", "Příliš mnoho setupů na to, abys některý zvládl."],
    quiz: [
      {
        q: "Na kolik setupů by se měl začínající krátkodobý obchodník soustředit?",
        options: ["1-2", "5-10", "Co nejvíc", "Žádný - stačí sledovat signály"],
        answer: 0,
        explain: "Mistrovství v jednom či dvou setupech porazí povrchní znalost mnoha.",
      },
    ],
  },

  // ------------------------------------------------------------------ ALGO
  {
    id: "algo-ml",
    module: "algo",
    title: "Jak fungují predikční modely této aplikace",
    level: "Advanced",
    minutes: 11,
    summary: "Šest otevřených modelů - od náhodné procházky po gradient boosting - se hodnotí walk-forward a mísí podle nedávné přesnosti.",
    strategy: "ml_ridge",
    sections: [
      {
        heading: "Modely",
        body: [],
        bullets: [
          "Náhodná procházka + drift: měřítko. Trhy jsou blízko náhodné procházce, takže ji porazit je těžké.",
          "Holtův lineární trend (ETS): exponenciální vyhlazení úrovně a trendu, tlumené pro dlouhé horizonty.",
          "AR(8): regrese dalšího výnosu na posledních 8 výnosech.",
          "Kalmanův lokální trend: stavový filtr odhadující skrytou 'skutečnou' cenu a rychlost.",
          "Ridge regrese na 25 normalizovaných indikátorech (RSI, MACD, Bollinger %B, ADX, odstup od VWAP…).",
          "Gradient-boosted stromy na stejných vstupech - zachytí nelineární vztahy.",
          "Volitelně: Amazon Chronos-Bolt, open-weights předtrénovaný foundation model pro časové řady (zapneš přes WITH_CHRONOS=1).",
        ],
      },
      {
        heading: "Walk-forward hodnocení a ensemble",
        body: [
          "Pro posledních ~40 svíček, u kterých je budoucnost už známá, předpoví každý model H svíček dopředu jen z dat dostupných v tu chvíli. Měříme MAE (průměrnou chybu), úspěšnost (správný směr) a skill (zlepšení oproti 'beze změny').",
          "Váhy v ensemble jsou úměrné 1/MAE s bonusem za úspěšnost nad 50 %. Modely, které se v poslední době mýlily, dostanou malou váhu - ensemble se přizpůsobuje změnám režimu.",
          "Pásma spolehlivosti vycházejí z nedávné realizované volatility škálované √horizontu: pásmo 68 % je ±1σ, pásmo 95 % ±1,96σ.",
        ],
      },
      {
        heading: "Jak předpověď používat (a jak ne)",
        body: [
          "Krátkodobým cenám krypta dominuje šum. Úspěšnost směru 55 % je opravdu dobrá; 90 %+ na malém překrývajícím se vzorku je štěstí. Ber předpověď jako jeden vstup (směr), kombinuj ji s indikátory a úrovněmi a vždy si definuj riziko.",
        ],
      },
    ],
    mistakes: ["Brát čáru předpovědi jako místo, kam cena půjde.", "Ignorovat pásmo spolehlivosti - obvykle je širší než předpovězený pohyb."],
    quiz: [
      {
        q: "Proč je zahrnut model náhodné procházky + driftu?",
        options: ["Je nejpřesnější", "Jako měřítko, které musí ostatní modely porazit", "Vyžadují ho burzy", "Aby graf vypadal hezčí"],
        answer: 1,
        explain: "Pokud sofistikovaný model neporazí naivní základ mimo vzorek, nemá skutečnou výhodu.",
      },
      {
        q: "Model má úspěšnost 52 % a kladný skill na 500 hodnoceních. Je to užitečné?",
        options: ["Ne, 52 % je hod mincí", "Možná - malé trvalé výhody mohou mít hodnotu, pokud jsou nízké náklady", "Jen se 100× pákou", "Je to zaručený zisk"],
        answer: 1,
        explain: "Malé výhody se sčítají, ale jen pokud je nesežerou náklady na obchodování.",
      },
    ],
  },
  {
    id: "backtesting-pitfalls",
    module: "algo",
    title: "Backtesting bez lhaní sám sobě",
    level: "Advanced",
    minutes: 8,
    summary: "Většina backtestů vypadá skvěle a obchoduje se špatně. Poznej zkreslení, která nafukují výsledky, a jak se jim bránit.",
    sections: [
      {
        heading: "Obvyklí podezřelí",
        body: [],
        bullets: [
          "Look-ahead bias: použití informací, které v okamžiku rozhodnutí nebyly k dispozici (např. zavření svíčky pro vstup na jejím otevření).",
          "Přeučení: ladění parametrů, dokud historie nevypadá dokonale - křivka napasovaná na šum.",
          "Ignorování nákladů: poplatky, spread, skluz a funding snadno změní +20% backtest na 1m grafu na záporný.",
          "Malé vzorky: 15 obchodů nedokazuje nic. Míři na 100+ napříč různými režimy.",
          "Survivorship a výběr: testovat jen minci, která vystřelila.",
        ],
      },
      {
        heading: "Jak to řeší Laboratoř strategií",
        body: [
          "Signály používají jen uzavřenou svíčku; pozice se drží přes další svíčku. Poplatky se účtují při každé změně pozice, nastavitelně od 0 do 0,1 %. ML strategie se přeučuje walk-forward každých 50 svíček jen na minulých datech. Přesto: 1000 svíček je krátké okno - než výsledku uvěříš, zkontroluj víc timeframů a mincí.",
        ],
      },
    ],
    rules: ["Mimo vzorek, jinak se to nestalo.", "Vždy porovnávej s buy & hold.", "Upřednostňuj jednoduchá pravidla s málo parametry."],
    mistakes: ["Optimalizovat 6 parametrů na 1000 svíčkách.", "Spustit backtest s nulovými poplatky a nazvat to výhodou."],
    quiz: [
      {
        q: "Strategie ukazuje +40 % s 0% poplatky a −15 % s poplatky 0,045 %. Co ti to říká?",
        options: ["Burza podvádí", "Výhoda je menší než náklady - takhle se obchodovat nedá", "Použij větší páku", "Na poplatcích nezáleží"],
        answer: 1,
        explain: "Pokud náklady smažou výhodu, strategie potřebuje méně obchodů, větší cíle nebo maker exekuci.",
      },
    ],
  },
]

export const GLOSSARY: { term: string; def: string }[] = [
  { term: "ATR", def: "Average True Range - průměrné rozpětí svíčky včetně mezer; standardní jednotka volatility pro stopy a cíle." },
  { term: "R / R-násobek", def: "Zisk nebo ztráta vyjádřená v jednotkách počátečního rizika. +2R = vydělal jsi dvojnásobek toho, co jsi riskoval." },
  { term: "VWAP", def: "Volume-Weighted Average Price - průměrná dnes zaplacená cena vážená objemem." },
  { term: "Skluz (slippage)", def: "Rozdíl mezi očekávanou a skutečnou cenou plnění, nejhorší v rychlém trhu a řídké knize." },
  { term: "Maker / Taker", def: "Maker příkazy přidávají likviditu (limitní příkazy v knize, levnější); taker příkazy ji odebírají (tržní příkazy)." },
  { term: "Funding", def: "Pravidelná platba mezi longy a shorty u perpetual futures, která drží perp blízko spotu." },
  { term: "Open interest", def: "Celkový počet otevřených futures kontraktů - rostoucí OI znamená příliv nových peněz." },
  { term: "Likvidace", def: "Nucené uzavření pozice s pákou při nedostatečné marži." },
  { term: "Drawdown", def: "Pokles kapitálu od vrcholu ke dnu. Max drawdown je nejhorší takový pokles." },
  { term: "Sharpe ratio", def: "Výnos na jednotku volatility, anualizovaný. Nad 1 je dobré, nad 2 výborné (a vzácné)." },
  { term: "Profit factor", def: "Hrubý zisk / hrubá ztráta. Nad 1,3 po nákladech je slušný krátkodobý systém." },
  { term: "Očekávaná hodnota", def: "Průměrné R vydělané na obchod = Win% × PrůměrnáVýhra − Loss% × PrůměrnáZtráta." },
  { term: "Walk-forward", def: "Testování opakovaným učením na minulosti a hodnocením na následujícím neviděném období." },
  { term: "Squeeze", def: "Stažení volatility (Bollingerova pásma uvnitř Keltnerových kanálů), které často předchází rozšíření." },
  { term: "Divergence", def: "Cena a oscilátor se pohybují opačnými směry - známka slábnoucího momenta." },
  { term: "Svíčkový vzor", def: "Tvar jedné až osmi svíček (např. kladivo, pohlcení, ranní hvězda), který naznačuje změnu nebo pokračování nálady trhu." },
]
