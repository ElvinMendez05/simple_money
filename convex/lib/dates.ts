import type { Language } from './i18n'
/**
 * Calendar helpers on plain `YYYY-MM-DD` / `YYYY-MM` strings. They are pure
 * and shared by Convex functions, agent tools and the UI so every surface
 * resolves periods the same way.
 */

export type DateRange = { from: string; to: string }

const pad = (n: number) => String(n).padStart(2, '0')

export function isDate(s: string): boolean {
  return (
    /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s + 'T00:00:00Z'))
  )
}

export function isMonth(s: string): boolean {
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(s)
}

/** Today's local calendar date in the given IANA time zone. */
export function todayIn(timeZone: string, now: number = Date.now()): string {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date(now))
  } catch {
    return new Date(now).toISOString().slice(0, 10)
  }
}

export const monthOf = (date: string) => date.slice(0, 7)

export function parseYMD(date: string): [number, number, number] {
  const [y, m, d] = date.split('-').map(Number)
  return [y, m, d]
}

export function daysInMonth(month: string): number {
  const [y, m] = month.split('-').map(Number)
  return new Date(Date.UTC(y, m, 0)).getUTCDate()
}

export function addMonths(month: string, n: number): string {
  const [y, m] = month.split('-').map(Number)
  const total = y * 12 + (m - 1) + n
  return `${Math.floor(total / 12)}-${pad((total % 12) + 1)}`
}

export function monthRange(month: string): DateRange {
  return { from: `${month}-01`, to: `${month}-${pad(daysInMonth(month))}` }
}

export function addDays(date: string, n: number): string {
  const [y, m, d] = parseYMD(date)
  const t = new Date(Date.UTC(y, m - 1, d + n))
  return t.toISOString().slice(0, 10)
}

/** Adds months to a date, clamping the day (Jan 31 + 1 month = Feb 28/29). */
export function addMonthsToDate(date: string, n: number): string {
  const [, , d] = parseYMD(date)
  const month = addMonths(monthOf(date), n)
  return `${month}-${pad(Math.min(d, daysInMonth(month)))}`
}

export function diffDays(from: string, to: string): number {
  return Math.round(
    (Date.parse(to + 'T00:00:00Z') - Date.parse(from + 'T00:00:00Z')) /
      86_400_000,
  )
}

/** Whole calendar months from `fromMonth` to `toMonth` (same month = 0). */
export function monthDiff(fromMonth: string, toMonth: string): number {
  const [y1, m1] = fromMonth.split('-').map(Number)
  const [y2, m2] = toMonth.split('-').map(Number)
  return (y2 - y1) * 12 + (m2 - m1)
}

export type Frequency = 'weekly' | 'monthly' | 'yearly'

export function nextOccurrence(date: string, frequency: Frequency): string {
  if (frequency === 'weekly') return addDays(date, 7)
  if (frequency === 'monthly') return addMonthsToDate(date, 1)
  return addMonthsToDate(date, 12)
}

/** Occurrences of a recurring item from `start` up to and including `until`. */
export function occurrencesUntil(
  start: string,
  frequency: Frequency,
  until: string,
  max = 60,
): Array<string> {
  const out: Array<string> = []
  let d = start
  while (d <= until && out.length < max) {
    out.push(d)
    d = nextOccurrence(d, frequency)
  }
  return out
}

/** Named periods relative to `today`, used by the assistant and the UI. */
export function periodContext(today: string) {
  const thisMonth = monthOf(today)
  const lastMonth = addMonths(thisMonth, -1)
  const priorMonth = addMonths(thisMonth, -2)
  return {
    today,
    thisMonth: { month: thisMonth, ...monthRange(thisMonth), toDate: today },
    lastMonth: { month: lastMonth, ...monthRange(lastMonth) },
    monthBeforeLast: { month: priorMonth, ...monthRange(priorMonth) },
    yearToDate: { from: `${thisMonth.slice(0, 4)}-01-01`, to: today },
    last30Days: { from: addDays(today, -29), to: today },
  }
}

/** Months (YYYY-MM) touched by an inclusive date range. */
export function monthsInRange(range: DateRange, max = 36): Array<string> {
  const out: Array<string> = []
  let m = monthOf(range.from)
  const end = monthOf(range.to)
  while (m <= end && out.length < max) {
    out.push(m)
    m = addMonths(m, 1)
  }
  return out
}

const MONTHS: Record<Language, Array<string>> = {
  es: [
    'enero',
    'febrero',
    'marzo',
    'abril',
    'mayo',
    'junio',
    'julio',
    'agosto',
    'septiembre',
    'octubre',
    'noviembre',
    'diciembre',
  ],
  en: [
    'January',
    'February',
    'March',
    'April',
    'May',
    'June',
    'July',
    'August',
    'September',
    'October',
    'November',
    'December',
  ],
}

const WEEKDAYS: Record<Language, Array<string>> = {
  es: [
    'domingo',
    'lunes',
    'martes',
    'miércoles',
    'jueves',
    'viernes',
    'sábado',
  ],
  en: [
    'Sunday',
    'Monday',
    'Tuesday',
    'Wednesday',
    'Thursday',
    'Friday',
    'Saturday',
  ],
}

/** Full month name, e.g. "diciembre" / "December". */
export function monthName(m: number, lang: Language = 'es'): string {
  return MONTHS[lang][m - 1]
}

/** Three-letter month, e.g. "dic" / "Dec". */
export function monthShortName(m: number, lang: Language = 'es'): string {
  return MONTHS[lang][m - 1].slice(0, 3)
}

/** Weekday name for a YYYY-MM-DD date, e.g. "sábado" / "Saturday". */
export function weekdayName(date: string, lang: Language = 'es'): string {
  const [y, m, d] = parseYMD(date)
  return WEEKDAYS[lang][new Date(Date.UTC(y, m - 1, d)).getUTCDay()]
}

/** "diciembre 2026" / "December 2026". */
export function monthLabel(month: string, lang: Language = 'es'): string {
  const [y, m] = month.split('-').map(Number)
  return `${monthName(m, lang)} ${y}`
}

/** "dic" / "Dec". */
export function shortMonth(month: string, lang: Language = 'es'): string {
  const [, m] = month.split('-').map(Number)
  return monthShortName(m, lang)
}

/** "14 dic 2026" / "Dec 14, 2026". */
export function dateLabel(date: string, lang: Language = 'es'): string {
  const [y, m, d] = parseYMD(date)
  return lang === 'en'
    ? `${monthShortName(m, 'en')} ${d}, ${y}`
    : `${d} ${monthShortName(m, 'es')} ${y}`
}

/** Spanish shorthands kept for server code (assistant answers, reports). */
export const monthLabelEs = (month: string) => monthLabel(month, 'es')
export const shortMonthEs = (month: string) => shortMonth(month, 'es')
export const dateLabelEs = (date: string) => dateLabel(date, 'es')
