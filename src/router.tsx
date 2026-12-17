import { createRouter } from '@tanstack/react-router'
import { ClerkProvider, useAuth } from '@clerk/react'
import { enUS, esES } from '@clerk/localizations'
import { ConvexReactClient } from 'convex/react'
import { ConvexProviderWithClerk } from 'convex/react-clerk'
import { routeTree } from '~/routeTree.gen'
import { ErrorState, NotFound } from '~/components/states'
import { useLanguage } from '~/i18n'
import type { Language } from '~/i18n'
import type { ReactNode } from 'react'

/**
 * Clerk's packs leave the combined sign-in/sign-up titles generic and fill
 * subtitles with the Clerk app name, so Simple Money names itself here.
 */
const CLERK_TEXT = {
  es: {
    base: esES,
    signIn: 'Entra a Simple Money',
    signInSub: 'Usa tu correo o tu cuenta de Google.',
    signUp: 'Crea tu cuenta de Simple Money',
    signUpSub: 'Tarda menos de un minuto.',
  },
  en: {
    base: enUS,
    signIn: 'Sign in to Simple Money',
    signInSub: 'Use your email or your Google account.',
    signUp: 'Create your Simple Money account',
    signUpSub: 'It takes less than a minute.',
  },
} as const

function clerkLocalization(lang: Language) {
  const t = CLERK_TEXT[lang]
  return {
    ...t.base,
    signIn: {
      ...t.base.signIn,
      start: {
        ...t.base.signIn?.start,
        title: t.signIn,
        titleCombined: t.signIn,
        subtitle: t.signInSub,
        subtitleCombined: t.signInSub,
      },
    },
    signUp: {
      ...t.base.signUp,
      start: {
        ...t.base.signUp?.start,
        title: t.signUp,
        titleCombined: t.signUp,
        subtitle: t.signUpSub,
        subtitleCombined: t.signUpSub,
      },
    },
  }
}

const CLERK_LOCALIZATION = {
  es: clerkLocalization('es'),
  en: clerkLocalization('en'),
}

/** Clerk follows the interface language. */
function LocalizedClerk({
  publishableKey,
  children,
}: {
  publishableKey: string
  children: ReactNode
}) {
  const lang = useLanguage()
  return (
    <ClerkProvider
      publishableKey={publishableKey}
      localization={CLERK_LOCALIZATION[lang]}
      signInUrl="/entrar"
      signUpUrl="/entrar"
      afterSignOutUrl="/entrar"
      appearance={{
        variables: {
          colorPrimary: '#0a7a5a',
          colorForeground: '#0f2a24',
          colorBackground: '#ffffff',
          colorDanger: '#c8402c',
          fontFamily: 'Archivo, ui-sans-serif, system-ui, sans-serif',
          borderRadius: '0.75rem',
        },
      }}
    >
      {children}
    </ClerkProvider>
  )
}

export function getRouter() {
  const CONVEX_URL = import.meta.env.VITE_CONVEX_URL as string | undefined
  if (!CONVEX_URL) console.error('Missing VITE_CONVEX_URL')
  // Clerk publishable keys are public by design (pk_test_… / pk_live_…).
  const CLERK_KEY = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY as
    string | undefined
  if (!CLERK_KEY) console.error('Missing VITE_CLERK_PUBLISHABLE_KEY')
  const convex = new ConvexReactClient(
    CONVEX_URL ?? 'https://invalid.convex.cloud',
    {
      unsavedChangesWarning: false,
    },
  )
  // Dev only: lets scripted end-to-end checks call the real public functions
  // as the signed-in user. Never included in production builds.
  if (import.meta.env.DEV && typeof window !== 'undefined') {
    ;(window as unknown as { __convex?: ConvexReactClient }).__convex = convex
  }

  return createRouter({
    routeTree,
    defaultPreload: 'intent',
    context: {},
    scrollRestoration: true,
    defaultErrorComponent: ({ error, reset }) => (
      <ErrorState error={error} onRetry={reset} />
    ),
    defaultNotFoundComponent: () => <NotFound />,
    Wrap: ({ children }) => (
      <LocalizedClerk publishableKey={CLERK_KEY ?? ''}>
        <ConvexProviderWithClerk client={convex} useAuth={useAuth}>
          {children}
        </ConvexProviderWithClerk>
      </LocalizedClerk>
    ),
  })
}

declare module '@tanstack/react-router' {
  interface Register {
    router: ReturnType<typeof getRouter>
  }
}
