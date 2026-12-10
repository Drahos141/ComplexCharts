import * as en from "@/data/lessons"
import * as cs from "@/data/lessons.cs"
import { useLang } from "@/lib/i18n"

/** Lessons, modules and glossary in the current UI language. */
export function useContent() {
  const { lang } = useLang()
  const src = lang === "cs" ? cs : en
  return { MODULES: src.MODULES, LESSONS: src.LESSONS, GLOSSARY: src.GLOSSARY }
}
