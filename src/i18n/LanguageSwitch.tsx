import { useCallback, useEffect, useRef } from 'react'
import { useConvexAuth, useMutation } from 'convex/react'
import { useRouter } from '@tanstack/react-router'
import { api } from '@convex/_generated/api'
import SegmentedControl from '~/components/arc/segmented-control/segmented-control'
import { LANGUAGES, setLanguage, useLanguage } from './language'
import { common } from './common'
import type { Language } from './language'

/**
 * Changes the interface language. When signed in it also saves the choice on
 * the profile, so the assistant answers in it and other devices follow.
 */
export function useChangeLanguage() {
  const { isAuthenticated } = useConvexAuth()
  const save = useMutation(api.profile.setLanguage)
  return useCallback(
    (lang: Language) => {
      setLanguage(lang)
      if (isAuthenticated) void save({ language: lang }).catch(() => undefined)
    },
    [isAuthenticated, save],
  )
}

/** "ES | EN" switch. */
export function LanguageSwitch({ className }: { className?: string }) {
  const lang = useLanguage()
  const change = useChangeLanguage()
  return (
    <SegmentedControl
      label={common[lang].language}
      className={className}
      value={lang}
      onValueChange={(v) => change(v as Language)}
      options={LANGUAGES.map((l) => ({ value: l.code, label: l.short }))}
    />
  )
}

/**
 * Keeps the page in step with the language: the `<html lang>` attribute and
 * the route titles (each route's `head` reads the language when it runs).
 */
export function useLanguageEffects() {
  const lang = useLanguage()
  const router = useRouter()
  const first = useRef(true)
  useEffect(() => {
    document.documentElement.lang = lang
    if (first.current) {
      first.current = false
      return
    }
    void router.invalidate()
  }, [lang, router])
}
