import { useEffect, useState } from "react"
import { Activity, Bot, GraduationCap, LayoutDashboard, RefreshCw, TriangleAlert } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import { usePoll } from "@/lib/api"
import { LANGS, defineStrings, useLang, useT } from "@/lib/i18n"
import { cn } from "@/lib/utils"
import { SYMBOLS, TIMEFRAMES, type AnalysisResponse, type Symbol, type Timeframe } from "@/lib/types"
import { Dashboard } from "@/pages/Dashboard"
import { AnalysisPage } from "@/pages/Analysis"
import { StrategiesPage } from "@/pages/Strategies"
import { LearningPage } from "@/pages/Learning"

export type Page = "dashboard" | "analysis" | "strategies" | "learning"

const NAV: { key: Page; icon: typeof Activity }[] = [
  { key: "dashboard", icon: LayoutDashboard },
  { key: "analysis", icon: Activity },
  { key: "strategies", icon: Bot },
  { key: "learning", icon: GraduationCap },
]

const S = defineStrings({
  en: {
    dashboard: "Dashboard",
    dashboardHint: "Charts, forecasts & signals",
    analysis: "Analysis",
    analysisHint: "44 indicators explained",
    strategies: "Strategies",
    strategiesHint: "Algo backtests",
    learning: "Learning",
    learningHint: "Lessons, candles & practice",
    tagline: "AI crypto forecasting",
    nfa: "Not financial advice",
    nfaText: "Forecasts are statistical estimates and are frequently wrong. Trade small, use stops.",
    forecastBars: "Forecast {h} bars",
    offline: "Offline demo data",
    live: "Live · {source}",
    offlineTip: "Exchanges unreachable - showing a simulated random walk.",
    liveTip: "Candles from {source}, refreshed every {s}s.",
    refresh: "Refresh",
    language: "Language",
  },
  cs: {
    dashboard: "Přehled",
    dashboardHint: "Grafy, předpovědi a signály",
    analysis: "Analýza",
    analysisHint: "44 indikátorů s vysvětlením",
    strategies: "Strategie",
    strategiesHint: "Backtesty algoritmů",
    learning: "Učení",
    learningHint: "Lekce, svíčky a trénink",
    tagline: "AI předpovědi kryptoměn",
    nfa: "Nejde o investiční radu",
    nfaText: "Předpovědi jsou statistické odhady a často se mýlí. Obchoduj malé pozice a používej stopy.",
    forecastBars: "Předpověď {h} svíček",
    offline: "Offline demo data",
    live: "Živě · {source}",
    offlineTip: "Burzy nejsou dostupné - zobrazuji simulovanou náhodnou procházku.",
    liveTip: "Svíčky z {source}, obnova každých {s} s.",
    refresh: "Obnovit",
    language: "Jazyk",
  },
})

export const COIN_COLOR: Record<Symbol, string> = { BTC: "#f7931a", ETH: "#8c8cf7", HYPE: "#50e3c2" }

const POLL: Record<Timeframe, number> = { "1m": 10000, "3m": 15000, "5m": 20000, "15m": 30000, "30m": 45000, "1h": 60000 }

function readHash() {
  const [page, q] = window.location.hash.replace(/^#\/?/, "").split("?")
  const params = new URLSearchParams(q ?? "")
  return { page: (NAV.some((n) => n.key === page) ? page : "dashboard") as Page, params }
}

export interface Market {
  symbol: Symbol
  tf: Timeframe
  horizon: number
}

export default function App() {
  const t = useT(S)
  const { lang } = useLang()
  const init = readHash()
  const [page, setPage] = useState<Page>(init.page)
  const [lessonParam, setLessonParam] = useState<string | null>(init.params.get("lesson"))
  const [strategyParam, setStrategyParam] = useState<string | null>(init.params.get("strategy"))
  const [learnTab, setLearnTab] = useState<string | null>(init.params.get("tab"))
  const [practiceParam, setPracticeParam] = useState<string | null>(init.params.get("practice"))
  const [candleParam, setCandleParam] = useState<string | null>(init.params.get("candle"))
  const [market, setMarket] = useState<Market>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem("cc-market") ?? "null")
      if (saved && SYMBOLS.includes(saved.symbol) && TIMEFRAMES.includes(saved.tf)) return saved
    } catch {
      /* ignore */
    }
    return { symbol: "BTC", tf: "5m", horizon: 12 }
  })

  useEffect(() => {
    try {
      localStorage.setItem("cc-market", JSON.stringify(market))
    } catch {
      /* ignore */
    }
  }, [market])

  useEffect(() => {
    const onHash = () => {
      const h = readHash()
      setPage(h.page)
      setLessonParam(h.params.get("lesson"))
      setStrategyParam(h.params.get("strategy"))
      setLearnTab(h.params.get("tab"))
      setPracticeParam(h.params.get("practice"))
      setCandleParam(h.params.get("candle"))
    }
    window.addEventListener("hashchange", onHash)
    return () => window.removeEventListener("hashchange", onHash)
  }, [])

  const navigate = (p: Page, params?: Record<string, string>) => {
    const q = params ? `?${new URLSearchParams(params)}` : ""
    window.location.hash = `/${p}${q}`
    window.scrollTo({ top: 0 })
  }

  const needsAnalysis = page === "dashboard" || page === "analysis"
  const url = needsAnalysis ? `/api/analysis?symbol=${market.symbol}&tf=${market.tf}&horizon=${market.horizon}&lang=${lang}` : null
  const analysis = usePoll<AnalysisResponse>(url, POLL[market.tf])
  const current = NAV.find((n) => n.key === page)!
  const showMarketBar = page !== "learning"

  return (
    <TooltipProvider>
      <div className="flex min-h-screen">
        {/* Sidebar */}
        <aside className="bg-sidebar sticky top-0 hidden h-screen w-60 shrink-0 flex-col border-r lg:flex">
          <div className="flex items-center gap-2.5 px-5 py-5">
            <Logo />
            <div>
              <div className="text-[15px] leading-tight font-semibold">ComplexCharts</div>
              <div className="text-muted-foreground text-[11px]">{t("tagline")}</div>
            </div>
          </div>
          <nav className="flex flex-col gap-1 px-3">
            {NAV.map((n) => (
              <button
                key={n.key}
                onClick={() => navigate(n.key)}
                className={cn(
                  "group flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm transition-colors",
                  page === n.key ? "bg-primary/12 text-primary font-medium" : "text-muted-foreground hover:bg-accent hover:text-foreground"
                )}
              >
                <n.icon className="size-4" />
                <div className="flex flex-col">
                  <span>{t(n.key)}</span>
                  <span className="text-muted-foreground text-[11px] font-normal">{t(`${n.key}Hint`)}</span>
                </div>
              </button>
            ))}
          </nav>
          <div className="mt-auto flex flex-col gap-3 p-4">
            <LangSwitch />
            <div className="bg-warn/10 text-warn rounded-lg p-3 text-[11px] leading-relaxed">
              <div className="mb-1 flex items-center gap-1.5 font-medium">
                <TriangleAlert className="size-3.5" /> {t("nfa")}
              </div>
              {t("nfaText")}
            </div>
          </div>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          {/* Mobile nav */}
          <div className="bg-sidebar flex items-center gap-2 overflow-x-auto border-b px-3 py-2 lg:hidden">
            <Logo />
            {NAV.map((n) => (
              <Button key={n.key} size="sm" variant={page === n.key ? "secondary" : "ghost"} onClick={() => navigate(n.key)}>
                <n.icon /> {t(n.key)}
              </Button>
            ))}
            <div className="ml-auto">
              <LangSwitch />
            </div>
          </div>

          {/* Header */}
          <header className="bg-background/80 sticky top-0 z-30 border-b backdrop-blur">
            <div className="flex flex-wrap items-center gap-3 px-4 py-3 md:px-6">
              <h1 className="mr-2 text-lg font-semibold">{t(current.key)}</h1>
              {showMarketBar && (
                <>
                  <div className="bg-muted flex rounded-lg p-[3px]">
                    {SYMBOLS.map((s) => (
                      <button
                        key={s}
                        onClick={() => setMarket((m) => ({ ...m, symbol: s }))}
                        className={cn(
                          "flex cursor-pointer items-center gap-1.5 rounded-md px-3 py-1 text-sm font-medium transition-colors",
                          market.symbol === s ? "bg-background shadow-sm dark:bg-input/40" : "text-muted-foreground hover:text-foreground"
                        )}
                      >
                        <span className="size-2 rounded-full" style={{ background: COIN_COLOR[s] }} />
                        {s}
                      </button>
                    ))}
                  </div>
                  <Tabs value={market.tf} onValueChange={(v) => setMarket((m) => ({ ...m, tf: v as Timeframe }))}>
                    <TabsList>
                      {TIMEFRAMES.map((tf) => (
                        <TabsTrigger key={tf} value={tf} className="px-2.5 font-mono text-xs">
                          {tf}
                        </TabsTrigger>
                      ))}
                    </TabsList>
                  </Tabs>
                  {needsAnalysis && (
                    <Select value={String(market.horizon)} onValueChange={(v) => setMarket((m) => ({ ...m, horizon: Number(v) }))}>
                      <SelectTrigger size="sm" className="w-[150px]">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {[3, 6, 12, 24, 36, 48].map((h) => (
                          <SelectItem key={h} value={String(h)}>
                            {t("forecastBars", { h })}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                </>
              )}
              <div className="ml-auto flex items-center gap-2">
                {needsAnalysis && analysis.data && (
                  <>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Badge variant={analysis.data.source === "synthetic" ? "warn" : "outline"} className="gap-1.5">
                          <span
                            className={cn(
                              "size-1.5 rounded-full",
                              analysis.data.source === "synthetic" ? "bg-warn" : "bg-bull animate-pulse"
                            )}
                          />
                          {analysis.data.source === "synthetic" ? t("offline") : t("live", { source: analysis.data.source })}
                        </Badge>
                      </TooltipTrigger>
                      <TooltipContent>
                        {analysis.data.source === "synthetic"
                          ? t("offlineTip")
                          : t("liveTip", { source: analysis.data.source, s: POLL[market.tf] / 1000 })}
                      </TooltipContent>
                    </Tooltip>
                    <Button size="icon" variant="ghost" onClick={analysis.reload} aria-label={t("refresh")}>
                      <RefreshCw className={cn(analysis.loading && "animate-spin")} />
                    </Button>
                  </>
                )}
              </div>
            </div>
          </header>

          <main className="flex-1 px-4 py-5 md:px-6">
            {page === "dashboard" && <Dashboard market={market} setMarket={setMarket} state={analysis} navigate={navigate} />}
            {page === "analysis" && <AnalysisPage market={market} state={analysis} navigate={navigate} />}
            {page === "strategies" && <StrategiesPage market={market} initial={strategyParam} navigate={navigate} />}
            {page === "learning" && <LearningPage initial={lessonParam} tab={learnTab} practice={practiceParam} candle={candleParam} navigate={navigate} />}
          </main>
        </div>
      </div>
    </TooltipProvider>
  )
}

function LangSwitch() {
  const { lang, setLang } = useLang()
  const t = useT(S)
  return (
    <div className="bg-muted flex w-fit rounded-lg p-[3px]" role="group" aria-label={t("language")}>
      {LANGS.map((l) => (
        <button
          key={l}
          onClick={() => setLang(l)}
          aria-pressed={lang === l}
          className={cn(
            "cursor-pointer rounded-md px-2.5 py-1 text-xs font-semibold uppercase transition-colors",
            lang === l ? "bg-background dark:bg-input/40 shadow-sm" : "text-muted-foreground hover:text-foreground"
          )}
        >
          {l === "cs" ? "CZ" : "EN"}
        </button>
      ))}
    </div>
  )
}

function Logo() {
  return (
    <div className="bg-primary/15 text-primary flex size-9 items-center justify-center rounded-xl">
      <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round">
        <path d="M3 17l5-6 4 3 8-9" />
        <path d="M15 5h5v5" />
      </svg>
    </div>
  )
}
