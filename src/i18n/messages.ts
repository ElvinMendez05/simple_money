/**
 * Typed message catalogs without a library.
 *
 * Each feature keeps its own catalog next to its components:
 *
 *   export const messages = defineMessages({
 *     es: { title: 'Metas', saved: (n: number) => `${n} metas` },
 *     en: { title: 'Goals', saved: (n: number) => `${n} goals` },
 *   })
 *
 *   const t = useT(messages)
 *   t.title; t.saved(3)
 *
 * Spanish is the source of truth: the English catalog must have exactly the
 * same keys and function signatures, or TypeScript reports it.
 */
import { getLanguage, useLanguage } from './language'
import type { Bilingual } from '@convex/lib/i18n'
import type { Language } from './language'

export type Catalog<T> = Record<Language, T>

export function defineMessages<T>(catalog: {
  es: T
  en: NoInfer<T>
}): Catalog<T> {
  return catalog
}

/** The catalog for the current language; re-renders when it changes. */
export function useT<T>(catalog: Catalog<T>): T {
  return catalog[useLanguage()]
}

/** For code outside components (event handlers, route `head`). */
export function tNow<T>(catalog: Catalog<T>): T {
  return catalog[getLanguage()]
}

/** Picks the current language from text the server sent in both languages. */
export function pick(text: Bilingual, lang: Language = getLanguage()): string {
  return text[lang]
}

export type { Bilingual }
