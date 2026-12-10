import { useEffect, useMemo, useState } from "react"
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Calculator,
  CandlestickChart,
  CircleCheck,
  Clock,
  Crosshair,
  GraduationCap,
  Lightbulb,
  ListChecks,
  Play,
  TriangleAlert,
  Trophy,
  X,
} from "lucide-react"

import type { Page } from "@/App"
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Progress } from "@/components/ui/progress"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useContent } from "@/data/content"
import type { Lesson, ModuleKey } from "@/data/lessons"
import { COMMON, defineStrings, useL, useT } from "@/lib/i18n"
import { cn } from "@/lib/utils"
import { CandlesPanel } from "@/pages/Candles"
import { DRILLS, PracticePanel } from "@/pages/Practice"

interface Props {
  initial: string | null
  tab: string | null
  practice: string | null
  candle: string | null
  navigate: (p: Page, params?: Record<string, string>) => void
}

interface ProgressState {
  done: string[]
  quiz: Record<string, number> // "lessonId:index" -> chosen option
}

const KEY = "cc-learning"

function loadProgress(): ProgressState {
  try {
    const p = JSON.parse(localStorage.getItem(KEY) ?? "null")
    if (p && Array.isArray(p.done)) return { done: p.done, quiz: p.quiz ?? {} }
  } catch {
    /* ignore */
  }
  return { done: [], quiz: {} }
}

const LEVEL_VARIANT = { Beginner: "bull", Intermediate: "warn", Advanced: "bear" } as const

const S = defineStrings({
  en: {
    academy: "Trading academy",
    heroTitle: "Learn scalping, day trading & short-term techniques",
    heroText: "{lessons} practical lessons across {modules} modules, a 100+ candlestick pattern atlas with real chart examples, and a chart-guessing game on real historic data.",
    continue: "Continue learning",
    start: "Start first lesson",
    practiceBtn: "Practice on real charts",
    candlesBtn: "Candle atlas",
    lab: "Open strategy lab",
    progress: "Your progress",
    lessonsDone: "Lessons completed",
    quizCorrect: "Quiz answers correct",
    reset: "Reset progress",
    lessons: "Lessons",
    candles: "Candles",
    practice: "Practice",
    tools: "Tools",
    glossary: "Glossary",
    allModules: "All modules",
    doneOf: "{done}/{total} done",
    min: "{n} min",
    minRead: "{n} min read",
    backtestable: "backtestable",
    allLessons: "All lessons",
    completed: "Completed",
    tradeSetup: "Trade setup",
    setupDesc: "Timeframes: {tf} · Indicators: {ind}",
    longEntry: "Long entry",
    shortEntry: "Short entry",
    exit: "Exit",
    stopLoss: "Stop loss",
    rules: "Rules to follow",
    mistakes: "Common mistakes",
    practiceTitle: "Practice: {title}",
    practiceText: "{text} Real historic candles, scored with points.",
    practiceThis: "Practice this setup",
    inAction: "See it in action",
    inActionText: "Backtest this strategy on live BTC / ETH / HYPE data in the Strategy lab.",
    backtest: "Backtest this strategy",
    check: "Check your understanding",
    questions: "{n} questions",
    question: "1 question",
    correct: "Correct. ",
    notQuite: "Not quite. ",
    tryAgain: "Try again",
    previous: "Previous",
    markDone: "Mark as complete",
    next: "Next",
    feeTitle: "Fee break-even",
    feeDesc: "What win rate do you need just to break even after fees?",
    stopDist: "Stop distance",
    feeSide: "Fee per side",
    rr: "Reward : risk",
    costTrade: "Cost per trade",
    beWin: "Break-even win rate",
    expTitle: "Expectancy",
    expDesc: "Average R gained per trade for your stats.",
    winRate: "Win rate",
    avgWin: "Average win",
    avgLoss: "Average loss",
    expectancy: "Expectancy",
    per100: "Per 100 trades",
    posTitle: "Position size",
    posDesc: "Size so a stop-out costs exactly your risk %.",
    account: "Account",
    risk: "Risk",
    entry: "Entry",
    stop: "Stop",
    units: "Size (units)",
    notional: "Notional",
  },
  cs: {
    academy: "Obchodní akademie",
    heroTitle: "Nauč se scalping, day trading a krátkodobé techniky",
    heroText: "{lessons} praktických lekcí v {modules} modulech, atlas 100+ svíčkových vzorů s reálnými grafy a hra na odhad pohybu na skutečných historických datech.",
    continue: "Pokračovat",
    start: "Začít první lekcí",
    practiceBtn: "Trénink na reálných grafech",
    candlesBtn: "Atlas svíček",
    lab: "Otevřít laboratoř strategií",
    progress: "Tvůj pokrok",
    lessonsDone: "Dokončené lekce",
    quizCorrect: "Správné odpovědi v kvízech",
    reset: "Vynulovat pokrok",
    lessons: "Lekce",
    candles: "Svíčky",
    practice: "Trénink",
    tools: "Nástroje",
    glossary: "Slovníček",
    allModules: "Všechny moduly",
    doneOf: "{done}/{total} hotovo",
    min: "{n} min",
    minRead: "{n} min čtení",
    backtestable: "s backtestem",
    allLessons: "Všechny lekce",
    completed: "Dokončeno",
    tradeSetup: "Obchodní setup",
    setupDesc: "Timeframy: {tf} · Indikátory: {ind}",
    longEntry: "Vstup long",
    shortEntry: "Vstup short",
    exit: "Výstup",
    stopLoss: "Stop loss",
    rules: "Pravidla",
    mistakes: "Časté chyby",
    practiceTitle: "Trénink: {title}",
    practiceText: "{text} Skutečné historické svíčky, hodnocené body.",
    practiceThis: "Trénovat tento setup",
    inAction: "Podívej se na to v akci",
    inActionText: "Otestuj tuto strategii na živých datech BTC / ETH / HYPE v Laboratoři strategií.",
    backtest: "Backtest strategie",
    check: "Ověř si, co víš",
    questions: "{n} otázky",
    question: "1 otázka",
    correct: "Správně. ",
    notQuite: "Ne tak docela. ",
    tryAgain: "Zkusit znovu",
    previous: "Předchozí",
    markDone: "Označit jako hotové",
    next: "Další",
    feeTitle: "Vyrovnání poplatků",
    feeDesc: "Jakou úspěšnost potřebuješ, abys po poplatcích vyšel nastejno?",
    stopDist: "Vzdálenost stopu",
    feeSide: "Poplatek za stranu",
    rr: "Zisk : riziko",
    costTrade: "Náklady na obchod",
    beWin: "Úspěšnost pro vyrovnání",
    expTitle: "Očekávaná hodnota",
    expDesc: "Průměrné R získané na obchod podle tvých statistik.",
    winRate: "Úspěšnost",
    avgWin: "Průměrná výhra",
    avgLoss: "Průměrná ztráta",
    expectancy: "Očekávaná hodnota",
    per100: "Na 100 obchodů",
    posTitle: "Velikost pozice",
    posDesc: "Velikost tak, aby stop stál přesně tvé riziko %.",
    account: "Účet",
    risk: "Riziko",
    entry: "Vstup",
    stop: "Stop",
    units: "Velikost (jednotky)",
    notional: "Hodnota",
  },
})

export function LearningPage({ initial, tab: tabParam, practice, candle, navigate }: Props) {
  const t = useT(S)
  const tc = useT(COMMON)
  const { LESSONS, MODULES, GLOSSARY } = useContent()
  const [progress, setProgress] = useState<ProgressState>(loadProgress)
  const [module, setModule] = useState<ModuleKey | "all">("all")
  const [tab, setTab] = useState(practice ? "practice" : candle ? "candles" : (tabParam ?? "lessons"))

  useEffect(() => {
    if (practice) setTab("practice")
    else if (candle) setTab("candles")
    else if (tabParam) setTab(tabParam)
  }, [practice, candle, tabParam])
  const lesson = LESSONS.find((l) => l.id === initial) ?? null

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(progress))
    } catch {
      /* ignore */
    }
  }, [progress])

  const totalQ = LESSONS.reduce((n, l) => n + l.quiz.length, 0)
  const correct = LESSONS.reduce((n, l) => n + l.quiz.filter((q, i) => progress.quiz[`${l.id}:${i}`] === q.answer).length, 0)
  const pct = Math.round((progress.done.length / LESSONS.length) * 100)
  const open = (id: string | null) => navigate("learning", id ? { lesson: id } : undefined)

  if (lesson) {
    return <LessonView lesson={lesson} progress={progress} setProgress={setProgress} open={open} navigate={navigate} />
  }

  const visible = MODULES.filter((m) => module === "all" || m.key === module)

  return (
    <div className="flex flex-col gap-5">
      <div className={cn("grid gap-5 lg:grid-cols-[1fr_340px]", (tab === "practice" || tab === "candles") && "hidden")}>
        <Card className="from-primary/15 via-card to-card bg-gradient-to-br">
          <CardContent className="flex flex-col gap-3 py-2">
            <div className="text-primary flex items-center gap-2 text-sm font-medium">
              <GraduationCap className="size-4" /> {t("academy")}
            </div>
            <h2 className="text-2xl font-semibold tracking-tight">{t("heroTitle")}</h2>
            <p className="text-muted-foreground max-w-2xl text-sm leading-relaxed">{t("heroText", { lessons: LESSONS.length, modules: MODULES.length })}</p>
            <div className="flex flex-wrap gap-2">
              <Button onClick={() => open(LESSONS.find((l) => !progress.done.includes(l.id))?.id ?? LESSONS[0].id)}>
                <Play /> {progress.done.length ? t("continue") : t("start")}
              </Button>
              <Button variant="outline" onClick={() => setTab("practice")}>
                <Crosshair /> {t("practiceBtn")}
              </Button>
              <Button variant="outline" onClick={() => setTab("candles")}>
                <CandlestickChart /> {t("candlesBtn")}
              </Button>
              <Button variant="ghost" onClick={() => navigate("strategies")}>
                {t("lab")}
              </Button>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Trophy className="size-4" /> {t("progress")}
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <div>
              <div className="mb-1.5 flex justify-between text-sm">
                <span>{t("lessonsDone")}</span>
                <span className="num font-medium">
                  {progress.done.length}/{LESSONS.length}
                </span>
              </div>
              <Progress value={pct} />
            </div>
            <div>
              <div className="mb-1.5 flex justify-between text-sm">
                <span>{t("quizCorrect")}</span>
                <span className="num font-medium">
                  {correct}/{totalQ}
                </span>
              </div>
              <Progress value={(correct / totalQ) * 100} indicatorClassName="bg-bull" />
            </div>
            {progress.done.length > 0 && (
              <Button size="sm" variant="ghost" className="self-start" onClick={() => setProgress({ done: [], quiz: {} })}>
                {t("reset")}
              </Button>
            )}
          </CardContent>
        </Card>
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="flex-wrap">
          <TabsTrigger value="lessons">
            <BookOpen /> {t("lessons")}
          </TabsTrigger>
          <TabsTrigger value="candles">
            <CandlestickChart /> {t("candles")}
          </TabsTrigger>
          <TabsTrigger value="practice">
            <Crosshair /> {t("practice")}
          </TabsTrigger>
          <TabsTrigger value="tools">
            <Calculator /> {t("tools")}
          </TabsTrigger>
          <TabsTrigger value="glossary">
            <ListChecks /> {t("glossary")}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="lessons" className="mt-3 flex flex-col gap-6">
          <div className="flex flex-wrap gap-2">
            {[{ key: "all", title: t("allModules") }, ...MODULES].map((m) => (
              <Button key={m.key} size="sm" variant={module === m.key ? "secondary" : "ghost"} onClick={() => setModule(m.key as ModuleKey | "all")}>
                {m.title}
              </Button>
            ))}
          </div>
          {visible.map((m) => {
            const ls = LESSONS.filter((l) => l.module === m.key)
            const done = ls.filter((l) => progress.done.includes(l.id)).length
            return (
              <section key={m.key} className="flex flex-col gap-3">
                <div className="flex items-end justify-between gap-4">
                  <div>
                    <h3 className="text-lg font-semibold">{m.title}</h3>
                    <p className="text-muted-foreground text-sm">{m.description}</p>
                  </div>
                  <span className="text-muted-foreground num shrink-0 text-xs">{t("doneOf", { done, total: ls.length })}</span>
                </div>
                <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                  {ls.map((l) => {
                    const isDone = progress.done.includes(l.id)
                    return (
                      <button
                        key={l.id}
                        onClick={() => open(l.id)}
                        className="bg-card hover:border-primary/50 group flex cursor-pointer flex-col gap-3 rounded-xl border p-4 text-left shadow-sm transition-all hover:shadow-md"
                      >
                        <div className="flex items-center gap-2">
                          <Badge variant={LEVEL_VARIANT[l.level]}>{tc(l.level)}</Badge>
                          <span className="text-muted-foreground flex items-center gap-1 text-xs">
                            <Clock className="size-3" /> {t("min", { n: l.minutes })}
                          </span>
                          {l.strategy && (
                            <Badge variant="outline" className="text-[10px]">
                              {t("backtestable")}
                            </Badge>
                          )}
                          {isDone && <CircleCheck className="text-bull ml-auto size-4" />}
                        </div>
                        <div className="group-hover:text-primary font-medium transition-colors">{l.title}</div>
                        <p className="text-muted-foreground line-clamp-3 text-sm leading-relaxed">{l.summary}</p>
                      </button>
                    )
                  })}
                </div>
              </section>
            )
          })}
        </TabsContent>

        <TabsContent value="candles" className="mt-3">
          <CandlesPanel initialPattern={candle} navigate={navigate} />
        </TabsContent>

        <TabsContent value="practice" className="mt-3">
          <PracticePanel initialDrill={practice} navigate={navigate} />
        </TabsContent>

        <TabsContent value="tools" className="mt-3">
          <Tools />
        </TabsContent>

        <TabsContent value="glossary" className="mt-3">
          <Card>
            <CardContent>
              <Accordion type="multiple">
                {GLOSSARY.map((g) => (
                  <AccordionItem key={g.term} value={g.term}>
                    <AccordionTrigger>{g.term}</AccordionTrigger>
                    <AccordionContent className="text-muted-foreground">{g.def}</AccordionContent>
                  </AccordionItem>
                ))}
              </Accordion>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}

function LessonView({
  lesson,
  progress,
  setProgress,
  open,
  navigate,
}: {
  lesson: Lesson
  progress: ProgressState
  setProgress: React.Dispatch<React.SetStateAction<ProgressState>>
  open: (id: string | null) => void
  navigate: Props["navigate"]
}) {
  const t = useT(S)
  const tc = useT(COMMON)
  const L = useL()
  const { LESSONS, MODULES } = useContent()
  const idx = LESSONS.findIndex((l) => l.id === lesson.id)
  const prev = LESSONS[idx - 1]
  const next = LESSONS[idx + 1]
  const isDone = progress.done.includes(lesson.id)
  const mod = MODULES.find((m) => m.key === lesson.module)!

  const markDone = (v: boolean) =>
    setProgress((p) => ({ ...p, done: v ? [...new Set([...p.done, lesson.id])] : p.done.filter((d) => d !== lesson.id) }))

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-5">
      <div className="flex items-center gap-2">
        <Button variant="ghost" size="sm" onClick={() => open(null)}>
          <ArrowLeft /> {t("allLessons")}
        </Button>
        <span className="text-muted-foreground text-sm">/ {mod.title}</span>
      </div>

      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={LEVEL_VARIANT[lesson.level]}>{tc(lesson.level)}</Badge>
          <span className="text-muted-foreground flex items-center gap-1 text-xs">
            <Clock className="size-3" /> {t("minRead", { n: lesson.minutes })}
          </span>
          {isDone && (
            <Badge variant="bull">
              <CircleCheck /> {t("completed")}
            </Badge>
          )}
        </div>
        <h2 className="text-3xl font-semibold tracking-tight">{lesson.title}</h2>
        <p className="text-muted-foreground text-lg leading-relaxed">{lesson.summary}</p>
      </div>

      {lesson.sections.map((s) => (
        <section key={s.heading} className="flex flex-col gap-2.5">
          <h3 className="text-lg font-semibold">{s.heading}</h3>
          {s.body.map((p, i) => (
            <p key={i} className="text-foreground/85 leading-relaxed">
              {p}
            </p>
          ))}
          {s.bullets && (
            <ul className="flex flex-col gap-1.5 pl-1">
              {s.bullets.map((b) => (
                <li key={b} className="text-foreground/85 flex gap-2.5 leading-relaxed">
                  <span className="bg-primary mt-2.5 size-1.5 shrink-0 rounded-full" />
                  {b}
                </li>
              ))}
            </ul>
          )}
        </section>
      ))}

      {lesson.setup && (
        <Card className="border-primary/30">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ListChecks className="size-4" /> {t("tradeSetup")}
            </CardTitle>
            <CardDescription>{t("setupDesc", { tf: lesson.setup.timeframes, ind: lesson.setup.indicators.join(", ") })}</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 md:grid-cols-2">
            <SetupList title={t("longEntry")} items={lesson.setup.long} className="text-bull" />
            <SetupList title={t("shortEntry")} items={lesson.setup.short} className="text-bear" />
            <SetupList title={t("exit")} items={lesson.setup.exit} />
            <SetupList title={t("stopLoss")} items={[lesson.setup.stop]} />
          </CardContent>
        </Card>
      )}

      <div className="grid gap-5 md:grid-cols-2">
        {lesson.rules && (
          <Card className="gap-3">
            <CardHeader>
              <CardTitle className="text-bull flex items-center gap-2 text-sm">
                <Lightbulb className="size-4" /> {t("rules")}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="flex flex-col gap-2 text-sm">
                {lesson.rules.map((r) => (
                  <li key={r} className="flex gap-2">
                    <CircleCheck className="text-bull mt-0.5 size-4 shrink-0" />
                    {r}
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        )}
        <Card className={cn("gap-3", !lesson.rules && "md:col-span-2")}>
          <CardHeader>
            <CardTitle className="text-bear flex items-center gap-2 text-sm">
              <TriangleAlert className="size-4" /> {t("mistakes")}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="flex flex-col gap-2 text-sm">
              {lesson.mistakes.map((r) => (
                <li key={r} className="flex gap-2">
                  <X className="text-bear mt-0.5 size-4 shrink-0" />
                  {r}
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>

      {DRILLS.filter((d) => d.lesson === lesson.id).map((d) => (
        <Card key={d.pattern} className="border-primary/30">
          <CardContent className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="font-medium">{t("practiceTitle", { title: L(d.title) })}</div>
              <p className="text-muted-foreground text-sm">{t("practiceText", { text: L(d.text) })}</p>
            </div>
            <Button variant="secondary" onClick={() => navigate("learning", { practice: d.pattern })}>
              <Crosshair /> {t("practiceThis")}
            </Button>
          </CardContent>
        </Card>
      ))}

      {lesson.strategy && (
        <Card className="bg-primary/8 border-primary/30">
          <CardContent className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="font-medium">{t("inAction")}</div>
              <p className="text-muted-foreground text-sm">{t("inActionText")}</p>
            </div>
            <Button onClick={() => navigate("strategies", { strategy: lesson.strategy! })}>
              <Play /> {t("backtest")}
            </Button>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>{t("check")}</CardTitle>
          <CardDescription>{lesson.quiz.length > 1 ? t("questions", { n: lesson.quiz.length }) : t("question")}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-6">
          {lesson.quiz.map((q, qi) => {
            const k = `${lesson.id}:${qi}`
            const chosen = progress.quiz[k]
            const answered = chosen !== undefined
            return (
              <div key={k} className="flex flex-col gap-2.5">
                <div className="font-medium">
                  {qi + 1}. {q.q}
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  {q.options.map((o, oi) => (
                    <button
                      key={oi}
                      disabled={answered}
                      onClick={() => setProgress((p) => ({ ...p, quiz: { ...p.quiz, [k]: oi } }))}
                      className={cn(
                        "rounded-lg border px-3 py-2 text-left text-sm transition-colors",
                        !answered && "hover:bg-accent cursor-pointer",
                        answered && oi === q.answer && "border-bull bg-bull/10 text-bull",
                        answered && oi === chosen && oi !== q.answer && "border-bear bg-bear/10 text-bear"
                      )}
                    >
                      {o}
                    </button>
                  ))}
                </div>
                {answered && (
                  <div className={cn("rounded-lg p-3 text-sm", chosen === q.answer ? "bg-bull/10" : "bg-bear/10")}>
                    <span className="font-medium">{chosen === q.answer ? t("correct") : t("notQuite")}</span>
                    {q.explain}
                    {chosen !== q.answer && (
                      <Button
                        variant="link"
                        size="sm"
                        className="h-auto px-1"
                        onClick={() =>
                          setProgress((p) => {
                            const quiz = { ...p.quiz }
                            delete quiz[k]
                            return { ...p, quiz }
                          })
                        }
                      >
                        {t("tryAgain")}
                      </Button>
                    )}
                  </div>
                )}
              </div>
            )
          })}
        </CardContent>
      </Card>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-5">
        <Button variant="ghost" disabled={!prev} onClick={() => prev && open(prev.id)}>
          <ArrowLeft /> {prev ? prev.title : t("previous")}
        </Button>
        <div className="flex gap-2">
          <Button variant={isDone ? "outline" : "default"} onClick={() => markDone(!isDone)}>
            <CircleCheck /> {isDone ? t("completed") : t("markDone")}
          </Button>
          {next && (
            <Button
              variant="secondary"
              onClick={() => {
                markDone(true)
                open(next.id)
              }}
            >
              {t("next")} <ArrowRight />
            </Button>
          )}
        </div>
      </div>
    </div>
  )
}

function SetupList({ title, items, className }: { title: string; items: string[]; className?: string }) {
  return (
    <div className="bg-muted/40 rounded-lg border p-3">
      <div className={cn("mb-2 text-xs font-semibold tracking-wide uppercase", className)}>{title}</div>
      <ul className="flex flex-col gap-1.5 text-sm">
        {items.map((i) => (
          <li key={i} className="flex gap-2">
            <span className="text-muted-foreground">•</span>
            {i}
          </li>
        ))}
      </ul>
    </div>
  )
}

function Field({ label, value, onChange, suffix }: { label: string; value: string; onChange: (v: string) => void; suffix?: string }) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label className="text-muted-foreground text-xs">{label}</Label>
      <div className="relative">
        <Input value={value} onChange={(e) => onChange(e.target.value)} inputMode="decimal" className="num pr-8" />
        {suffix && <span className="text-muted-foreground absolute top-2 right-3 text-sm">{suffix}</span>}
      </div>
    </div>
  )
}

function Result({ label, value, tone }: { label: string; value: string; tone?: "bull" | "bear" }) {
  return (
    <div className="bg-muted/50 rounded-lg p-3">
      <div className="text-muted-foreground text-xs">{label}</div>
      <div className={cn("num text-xl font-semibold", tone === "bull" && "text-bull", tone === "bear" && "text-bear")}>{value}</div>
    </div>
  )
}

function Tools() {
  const t = useT(S)
  const [stop, setStop] = useState("0.25")
  const [fee, setFee] = useState("0.045")
  const [rr, setRr] = useState("1.5")
  const [wr, setWr] = useState("45")
  const [avgW, setAvgW] = useState("1.8")
  const [avgL, setAvgL] = useState("1")
  const [acct, setAcct] = useState("1000")
  const [risk, setRisk] = useState("1")
  const [entry, setEntry] = useState("100000")
  const [sl, setSl] = useState("99700")

  const be = useMemo(() => {
    const cost = (2 * Number(fee)) / Number(stop)
    return { cost, wr: ((1 + cost) / (1 + Number(rr))) * 100 }
  }, [stop, fee, rr])
  const exp = (Number(wr) / 100) * Number(avgW) - (1 - Number(wr) / 100) * Number(avgL)
  const dist = Math.abs(Number(entry) - Number(sl))
  const size = dist > 0 ? (Number(acct) * Number(risk)) / 100 / dist : 0

  return (
    <div className="grid gap-5 lg:grid-cols-3">
      <Card>
        <CardHeader>
          <CardTitle>{t("feeTitle")}</CardTitle>
          <CardDescription>{t("feeDesc")}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <Field label={t("stopDist")} value={stop} onChange={setStop} suffix="%" />
          <Field label={t("feeSide")} value={fee} onChange={setFee} suffix="%" />
          <Field label={t("rr")} value={rr} onChange={setRr} suffix="R" />
          <div className="grid grid-cols-2 gap-2">
            <Result label={t("costTrade")} value={`${Number.isFinite(be.cost) ? be.cost.toFixed(2) : "–"}R`} tone={be.cost > 0.3 ? "bear" : undefined} />
            <Result label={t("beWin")} value={Number.isFinite(be.wr) ? `${be.wr.toFixed(1)}%` : "–"} tone={be.wr > 55 ? "bear" : "bull"} />
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>{t("expTitle")}</CardTitle>
          <CardDescription>{t("expDesc")}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <Field label={t("winRate")} value={wr} onChange={setWr} suffix="%" />
          <Field label={t("avgWin")} value={avgW} onChange={setAvgW} suffix="R" />
          <Field label={t("avgLoss")} value={avgL} onChange={setAvgL} suffix="R" />
          <div className="grid grid-cols-2 gap-2">
            <Result label={t("expectancy")} value={`${exp >= 0 ? "+" : ""}${exp.toFixed(3)}R`} tone={exp > 0 ? "bull" : "bear"} />
            <Result label={t("per100")} value={`${exp >= 0 ? "+" : ""}${(exp * 100).toFixed(0)}R`} tone={exp > 0 ? "bull" : "bear"} />
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>{t("posTitle")}</CardTitle>
          <CardDescription>{t("posDesc")}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <div className="grid grid-cols-2 gap-2">
            <Field label={t("account")} value={acct} onChange={setAcct} suffix="$" />
            <Field label={t("risk")} value={risk} onChange={setRisk} suffix="%" />
            <Field label={t("entry")} value={entry} onChange={setEntry} />
            <Field label={t("stop")} value={sl} onChange={setSl} />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Result label={t("units")} value={size ? size.toFixed(size < 1 ? 5 : 2) : "–"} />
            <Result label={t("notional")} value={size ? `$${(size * Number(entry)).toFixed(0)}` : "–"} />
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
