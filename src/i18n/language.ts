/**
 * The interface language, kept in one small store so any component can read
 * it with `useLanguage()` and plain functions (error messages, page titles)
 * can read it with `getLanguage()`.
 *
 * Saved in localStorage so the sign-in page already knows it; when the user is
 * signed in it is also saved on their profile (see `useLanguageSync`).
 */
import { useSyncExternalStore } from 'react'
import type { Language } from '@convex/lib/i18n'

export type { Language }

export const LANGUAGES: ReadonlyArray<{
  code: Language
  /** Short code shown on the switch. */
  short: string
  /** Name in its own language, for screen readers and menus. */
  name: string
}> = [
  { code: 'es', short: 'ES', name: 'Español' },
  { code: 'en', short: 'EN', name: 'English' },
]

export const DEFAULT_LANGUAGE: Language = 'es'
const STORAGE_KEY = 'simple-money.lang'

let current: Language | null = null
const listeners = new Set<() => void>()

function isLanguage(v: unknown): v is Language {
  return v === 'es' || v === 'en'
}

function readSaved(): Language {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY)
    if (isLanguage(saved)) return saved
  } catch {
    // Storage can be blocked; fall back to the default.
  }
  return DEFAULT_LANGUAGE
}

/** Current language. Always Spanish on the server so hydration matches. */
export function getLanguage(): Language {
  if (typeof window === 'undefined') return DEFAULT_LANGUAGE
  return (current ??= readSaved())
}

export function setLanguage(lang: Language) {
  if (lang === getLanguage()) return
  current = lang
  try {
    window.localStorage.setItem(STORAGE_KEY, lang)
  } catch {
    // Not saved across reloads, but the switch still works now.
  }
  document.documentElement.lang = lang
  for (const fn of listeners) fn()
}

function subscribe(fn: () => void) {
  listeners.add(fn)
  // Another tab changed the language.
  const onStorage = (e: StorageEvent) => {
    if (e.key !== STORAGE_KEY) return
    current = isLanguage(e.newValue) ? e.newValue : DEFAULT_LANGUAGE
    document.documentElement.lang = current
    fn()
  }
  window.addEventListener('storage', onStorage)
  return () => {
    listeners.delete(fn)
    window.removeEventListener('storage', onStorage)
  }
}

export function useLanguage(): Language {
  return useSyncExternalStore(subscribe, getLanguage, () => DEFAULT_LANGUAGE)
}
