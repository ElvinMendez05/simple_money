import { useEffect } from 'react'
import { useMutation } from 'convex/react'
import { api } from '@convex/_generated/api'
import { getLanguage, setLanguage } from './language'
import type { Language } from './language'

/**
 * Signed-in shell only. Adopts the language saved on the profile when it loads
 * or changes on another device; if the profile has none yet, saves the one in
 * use (for example, picked on the sign-in page). Changing the language goes
 * through `useChangeLanguage`, which updates the local store first, so this
 * never fights the switch.
 */
export function useLanguageSync(
  profileLanguage: Language | undefined,
  profileLoaded: boolean,
) {
  const save = useMutation(api.profile.setLanguage)
  useEffect(() => {
    if (!profileLoaded) return
    if (profileLanguage) setLanguage(profileLanguage)
    else void save({ language: getLanguage() }).catch(() => undefined)
  }, [profileLanguage, profileLoaded, save])
}
