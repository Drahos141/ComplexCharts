import { useCallback, useEffect, useState } from "react"

import { useL } from "@/lib/i18n"
import type { Symbol, Timeframe } from "@/lib/types"

export type Guess = "up" | "down" | "skip"
export type Outcome = "win" | "loss" | "push"

export interface Bucket {
  rounds: number // graded guesses (skips excluded)
  correct: number
  points: number
}

export interface HistoryItem {
  at: number
  key: string
  symbol: Symbol
  tf: Timeframe
  horizon: number
  guess: Guess
  outcome: Outcome
  change: number
  points: number
  when: number
  mods?: string[]
}

export interface Stats {
  points: number
  streak: number
  bestStreak: number
  lossStreak: number
  buckets: Record<string, Bucket>
  history: HistoryItem[]
  achievements: string[]
  counters: Record<string, number>
  daily: Record<string, { score: number; rounds: number; done: boolean }>
  quiz: { correct: number; total: number; streak: number; best: number }
}

const KEY = "cc-practice"
const EVENT = "cc-practice-change"
export const EMPTY_STATS: Stats = {
  points: 0,
  streak: 0,
  bestStreak: 0,
  lossStreak: 0,
  buckets: {},
  history: [],
  achievements: [],
  counters: {},
  daily: {},
  quiz: { correct: 0, total: 0, streak: 0, best: 0 },
}

function load(): Stats {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? "null")
    if (s && typeof s.points === "number") return { ...EMPTY_STATS, ...s, quiz: { ...EMPTY_STATS.quiz, ...s.quiz } }
  } catch {
    /* ignore */
  }
  return EMPTY_STATS
}

export interface Achievement {
  id: string
  icon: string
  name: { en: string; cs: string }
  desc: { en: string; cs: string }
  test: (s: Stats) => boolean
}

const graded = (s: Stats) => Object.values(s.buckets).reduce((a, b) => ({ r: a.r + b.rounds, c: a.c + b.correct }), { r: 0, c: 0 })
const c = (s: Stats, k: string) => s.counters[k] ?? 0

export const ACHIEVEMENTS: Achievement[] = [
  { id: "first_blood", icon: "🩸", name: { en: "First blood", cs: "První krev" }, desc: { en: "Win your first round.", cs: "Vyhraj první kolo." }, test: (s) => graded(s).c >= 1 },
  { id: "hot_streak", icon: "🔥", name: { en: "On fire", cs: "V jednom ohni" }, desc: { en: "5 correct calls in a row.", cs: "5 správných odhadů za sebou." }, test: (s) => s.bestStreak >= 5 },
  { id: "unstoppable", icon: "🚀", name: { en: "To the moon", cs: "Na Měsíc" }, desc: { en: "10 correct calls in a row.", cs: "10 správných odhadů za sebou." }, test: (s) => s.bestStreak >= 10 },
  { id: "centurion", icon: "💯", name: { en: "Centurion", cs: "Setník" }, desc: { en: "Play 100 graded rounds.", cs: "Odehraj 100 hodnocených kol." }, test: (s) => graded(s).r >= 100 },
  { id: "diamond_hands", icon: "💎", name: { en: "Diamond hands", cs: "Diamantové ruce" }, desc: { en: "Reach 1,000 points.", cs: "Dosáhni 1 000 bodů." }, test: (s) => s.points >= 1000 },
  { id: "exit_liquidity", icon: "🤡", name: { en: "Exit liquidity", cs: "Výstupní likvidita" }, desc: { en: "Fall to −100 points. Someone has to buy the top.", cs: "Spadni na −100 bodů. Někdo ten vrchol koupit musí." }, test: (s) => s.points <= -100 },
  { id: "rekt", icon: "📉", name: { en: "Rekt", cs: "Rozstřílen" }, desc: { en: "Lose 5 rounds in a row. It happens to everyone.", cs: "Prohraj 5 kol za sebou. Stává se to všem." }, test: (s) => c(s, "maxLossStreak") >= 5 },
  { id: "zen_master", icon: "🧘", name: { en: "Zen master", cs: "Zen mistr" }, desc: { en: "Skip 10 moves that turned out to be noise.", cs: "Přeskoč 10 pohybů, které byly jen šum." }, test: (s) => c(s, "zen") >= 10 },
  { id: "contrarian", icon: "🦄", name: { en: "Contrarian", cs: "Protisměrník" }, desc: { en: "Win 5 calls against the indicators.", cs: "Vyhraj 5 odhadů proti indikátorům." }, test: (s) => c(s, "contrarian") >= 5 },
  { id: "whale_hunter", icon: "🐋", name: { en: "Whale hunter", cs: "Lovec velryb" }, desc: { en: "Catch 5 big moves (> 1.5 ATR).", cs: "Chyť 5 velkých pohybů (> 1,5 ATR)." }, test: (s) => c(s, "whale") >= 5 },
  { id: "speed_demon", icon: "⚡", name: { en: "Speed demon", cs: "Rychlík" }, desc: { en: "10 lightning-fast correct calls.", cs: "10 bleskově rychlých správných odhadů." }, test: (s) => c(s, "lightning") >= 10 },
  { id: "gambler", icon: "🎲", name: { en: "Degen", cs: "Gambler" }, desc: { en: "Win a Double-or-nothing round.", cs: "Vyhraj kolo Vše nebo nic." }, test: (s) => c(s, "double") >= 1 },
  { id: "night_owl", icon: "🦉", name: { en: "Night owl", cs: "Noční sova" }, desc: { en: "Play a round between midnight and 5 am.", cs: "Odehraj kolo mezi půlnocí a pátou ranní." }, test: (s) => c(s, "night") >= 1 },
  { id: "candle_nerd", icon: "🕯️", name: { en: "Candle nerd", cs: "Svíčkový nerd" }, desc: { en: "Name 25 candle patterns correctly.", cs: "Správně pojmenuj 25 svíčkových vzorů." }, test: (s) => s.quiz.correct >= 25 },
  { id: "pattern_sensei", icon: "🥋", name: { en: "Pattern sensei", cs: "Sensei vzorů" }, desc: { en: "10 pattern names in a row.", cs: "10 názvů vzorů za sebou." }, test: (s) => s.quiz.best >= 10 },
  { id: "daily_grinder", icon: "📅", name: { en: "Daily grinder", cs: "Denní dříč" }, desc: { en: "Finish a daily challenge.", cs: "Dokonči denní výzvu." }, test: (s) => Object.values(s.daily).some((d) => d.done) },
  { id: "boss_slayer", icon: "👑", name: { en: "Boss slayer", cs: "Přemožitel bosse" }, desc: { en: "Win 10 rounds on the boss level.", cs: "Vyhraj 10 kol na úrovni bosse." }, test: (s) => (s.buckets["level:10"]?.correct ?? 0) >= 10 },
]

/** Practice stats shared by every component (persisted, synced across mounted instances). */
export function usePracticeStats() {
  const [stats, setStats] = useState<Stats>(load)
  const [toasts, setToasts] = useState<Achievement[]>([])

  useEffect(() => {
    const sync = () => setStats(load())
    window.addEventListener(EVENT, sync)
    return () => window.removeEventListener(EVENT, sync)
  }, [])

  const update = useCallback((fn: (s: Stats) => Stats) => {
    const prev = load()
    let next = fn(prev)
    const fresh = ACHIEVEMENTS.filter((a) => !next.achievements.includes(a.id) && a.test(next))
    if (fresh.length) {
      next = { ...next, achievements: [...next.achievements, ...fresh.map((a) => a.id)] }
      setToasts((t) => [...t, ...fresh])
    }
    try {
      localStorage.setItem(KEY, JSON.stringify(next))
    } catch {
      /* ignore */
    }
    setStats(next)
    window.dispatchEvent(new Event(EVENT))
  }, [])

  const dismiss = useCallback(() => setToasts((t) => t.slice(1)), [])
  return { stats, update, toasts, dismiss }
}

export function AchievementToast({ toasts, dismiss }: { toasts: Achievement[]; dismiss: () => void }) {
  const L = useL()
  const a = toasts[0]
  useEffect(() => {
    if (!a) return
    const id = setTimeout(dismiss, 4500)
    return () => clearTimeout(id)
  }, [a, dismiss])
  if (!a) return null
  return (
    <button
      onClick={dismiss}
      className="bg-card animate-in slide-in-from-bottom-4 fade-in fixed right-4 bottom-4 z-50 flex max-w-xs cursor-pointer items-center gap-3 rounded-xl border-2 border-amber-400/60 p-3 text-left shadow-xl"
    >
      <span className="text-3xl">{a.icon}</span>
      <span>
        <span className="block text-[11px] font-semibold tracking-wide text-amber-500 uppercase">{L({ en: "Achievement unlocked", cs: "Odznak odemčen" })}</span>
        <span className="block font-semibold">{L(a.name)}</span>
        <span className="text-muted-foreground block text-xs">{L(a.desc)}</span>
      </span>
    </button>
  )
}
