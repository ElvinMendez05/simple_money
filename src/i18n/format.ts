/**
 * Language-aware date labels. Components call `useFormat()`; code outside
 * components can call the plain functions with an explicit language.
 * Money keeps using `useApp().money`, which follows the profile's locale.
 */
import { useMemo } from 'react'
import {
  addDays,
  dateLabel,
  monthLabel,
  monthName,
  monthShortName,
  parseYMD,
  shortMonth,
  weekdayName,
} from '@convex/lib/dates'
import { useLanguage } from './language'
import type { Language } from './language'

const cap = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s)

const REL: Record<
  Language,
  { today: string; yesterday: string; tomorrow: string }
> = {
  es: { today: 'Hoy', yesterday: 'Ayer', tomorrow: 'Mañana' },
  en: { today: 'Today', yesterday: 'Yesterday', tomorrow: 'Tomorrow' },
}

/** "Hoy" / "Ayer" / "Mañana", else "12 dic" ("Dec 12"), with the year when it differs. */
export function relativeDay(
  date: string,
  today: string,
  lang: Language,
): string {
  const r = REL[lang]
  if (date === today) return r.today
  if (date === addDays(today, -1)) return r.yesterday
  if (date === addDays(today, 1)) return r.tomorrow
  const [y, m, d] = parseYMD(date)
  const [ty] = parseYMD(today)
  const year = y === ty ? '' : lang === 'en' ? `, ${y}` : ` ${y}`
  return lang === 'en'
    ? `${monthShortName(m, 'en')} ${d}${year}`
    : `${d} ${monthShortName(m, 'es')}${year}`
}

/** "Hoy", else "Sábado, 12 dic" / "Saturday, Dec 12": headings for lists grouped by day. */
export function dayHeading(
  date: string,
  today: string,
  lang: Language,
): string {
  const rel = relativeDay(date, today, lang)
  const r = REL[lang]
  if (rel === r.today || rel === r.yesterday || rel === r.tomorrow) return rel
  return `${cap(weekdayName(date, lang))}, ${rel}`
}

/** "Abr 2027" / "Apr 2027", for goal deadlines and other month-level dates. */
export function shortMonthYear(date: string, lang: Language): string {
  const [y, m] = parseYMD(date)
  return `${cap(monthShortName(m, lang))} ${y}`
}

/** "Lunes 14 de diciembre" / "Monday, December 14". */
export function longDate(date: string, lang: Language): string {
  const [, m, d] = parseYMD(date)
  const wd = cap(weekdayName(date, lang))
  return lang === 'en'
    ? `${wd}, ${monthName(m, 'en')} ${d}`
    : `${wd} ${d} de ${monthName(m, 'es')}`
}

export function useFormat() {
  const lang = useLanguage()
  return useMemo(
    () => ({
      lang,
      /** "diciembre 2026" / "December 2026" (Spanish is lower case; add `capitalize` where it starts a line). */
      monthLabel: (month: string) => monthLabel(month, lang),
      /** "dic" / "Dec". */
      shortMonth: (month: string) => shortMonth(month, lang),
      /** "14 dic 2026" / "Dec 14, 2026". */
      dateLabel: (date: string) => dateLabel(date, lang),
      relativeDay: (date: string, today: string) =>
        relativeDay(date, today, lang),
      dayHeading: (date: string, today: string) =>
        dayHeading(date, today, lang),
      shortMonthYear: (date: string) => shortMonthYear(date, lang),
      longDate: (date: string) => longDate(date, lang),
    }),
    [lang],
  )
}
