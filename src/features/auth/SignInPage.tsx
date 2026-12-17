import { useNavigate } from '@tanstack/react-router'
import { SignIn } from '@clerk/react'
import { useConvexAuth } from 'convex/react'
import { useEffect } from 'react'
import { Logo } from '~/components/Logo'
import { LanguageSwitch, useT } from '~/i18n'
import { messages } from './messages'

export function SignInPage() {
  const { isAuthenticated } = useConvexAuth()
  const navigate = useNavigate()
  const t = useT(messages)
  useEffect(() => {
    if (isAuthenticated) void navigate({ to: '/' })
  }, [isAuthenticated, navigate])

  return (
    <main className="grid min-h-dvh lg:grid-cols-[1.1fr_1fr]">
      <section className="relative hidden overflow-hidden bg-forest p-12 text-white lg:flex lg:flex-col">
        <Logo inverted />
        <div className="relative z-10 my-auto max-w-md pb-44 pt-10">
          <h1 className="display text-[44px] font-bold leading-[1.02]">
            {t.headline}
          </h1>
          <p className="mt-5 text-[16px] leading-relaxed text-white/75">
            {t.intro}
          </p>
          <ul className="mt-8 flex flex-col gap-3 text-[15px] text-white/85">
            <li className="flex items-center gap-3">
              <span className="size-2 rounded-full bg-white" aria-hidden />{' '}
              {t.features.free}
            </li>
            <li className="flex items-center gap-3">
              <span className="size-2 rounded-full bg-brand" aria-hidden />{' '}
              {t.features.budgets}
            </li>
            <li className="flex items-center gap-3">
              <span className="size-2 rounded-full bg-sun" aria-hidden />{' '}
              {t.features.goals}
            </li>
          </ul>
        </div>
        <svg
          aria-hidden
          className="absolute inset-x-0 bottom-0 h-56 w-full"
          viewBox="0 0 800 230"
          preserveAspectRatio="none"
        >
          <circle cx="600" cy="175" r="70" fill="#f5b53d" opacity="0.9" />
          <path
            d="M0 180 C 150 150, 300 190, 450 165 S 700 140, 800 155 L 800 230 L 0 230 Z"
            fill="#0a7a5a"
          />
          <path
            d="M0 205 C 180 185, 330 220, 520 195 S 720 185, 800 190 L 800 230 L 0 230 Z"
            fill="#075e45"
          />
        </svg>
      </section>

      <section className="relative flex items-center justify-center bg-paper px-4 pb-10 pt-20 sm:px-8 lg:pt-10">
        {/* Before signing in, so Clerk's form and the app open in the chosen language. */}
        <LanguageSwitch className="absolute right-4 top-[calc(1rem+env(safe-area-inset-top))] sm:right-6 sm:top-6" />
        <div className="flex w-full max-w-md flex-col items-center">
          <div className="mb-8 self-start lg:hidden">
            <Logo />
            <p className="display mt-6 text-[28px] font-bold leading-[1.05] text-ink">
              {t.headline}
            </p>
          </div>
          {/* Clerk handles sign-in, sign-up, verification and password reset. */}
          <SignIn
            routing="hash"
            withSignUp
            forceRedirectUrl="/"
            signUpForceRedirectUrl="/"
          />
        </div>
      </section>
    </main>
  )
}
