import { useMutation } from 'convex/react'
import { useClerk } from '@clerk/react'
import { useEffect, useMemo, useState } from 'react'
import { Banknote, CreditCard, Landmark, PiggyBank, Wallet } from 'lucide-react'
import { api } from '@convex/_generated/api'
import { CURRENCIES } from '@convex/lib/money'
import { todayIn } from '@convex/lib/dates'
import { Logo } from '~/components/Logo'
import { errorMessage } from '~/components/states'
import { TransactionForm } from '~/features/transactions/TransactionForm'
import { MoneyField } from '~/components/finance'
import {
  Button,
  Card,
  Field,
  Input,
  RadioCards,
  Select,
  Stepper,
} from '~/components/ui'
import { LanguageSwitch, getLanguage, useLanguage, useT } from '~/i18n'
import { messages } from './messages'
import type { Doc } from '@convex/_generated/dataModel'

const STEPS = ['currency', 'account', 'transaction'] as const

export function Onboarding({
  profile,
  username,
}: {
  profile: Doc<'profiles'> | null
  username: string | null
}) {
  const t = useT(messages)
  const step = profile?.onboardingStep ?? 'currency'
  const index = STEPS.findIndex((s) => s === step)
  const { signOut } = useClerk()
  const first = username?.split(/[\s@]/)[0]
  return (
    <main className="min-h-dvh pb-14">
      <header className="bg-forest px-4 pb-28 pt-[calc(1.5rem+env(safe-area-inset-top))] text-white sm:pb-32">
        <div className="mx-auto max-w-xl">
          <div className="flex items-center justify-between gap-3">
            {/* Mark only on narrow phones, so the language switch and sign-out fit beside it. */}
            <span className="min-[420px]:hidden">
              <Logo inverted compact />
            </span>
            <span className="hidden min-[420px]:inline-flex">
              <Logo inverted />
            </span>
            <div className="flex items-center gap-2">
              {/* Tinted for the dark header; the chosen option keeps its light chip. */}
              <LanguageSwitch className="[--border:rgb(255_255_255/0.2)] [--surface-muted:rgb(255_255_255/0.1)] [--text-muted:rgb(255_255_255/0.8)] [&_button:not([aria-pressed=true]):hover]:text-white!" />
              <button
                type="button"
                className="rounded-full px-3 py-1.5 text-sm font-medium text-white/80 ring-1 ring-white/20 hover:bg-white/10 hover:text-white"
                onClick={() => void signOut()}
              >
                {t.signOut}
              </button>
            </div>
          </div>
          <h1 className="display mt-10 text-[32px] font-bold leading-[1.05] sm:text-[40px]">
            {t.hello(first)}
            <br />
            {t.headline}
          </h1>
          <p className="mt-3 max-w-md text-[15px] text-white/75">{t.intro}</p>
        </div>
      </header>

      <div className="mx-auto -mt-20 max-w-xl px-4">
        <Card className="rise">
          <Stepper
            steps={STEPS.map((id) => ({
              id,
              label: t.steps[id].label,
              description: t.steps[id].description,
            }))}
            current={index}
            label={t.progress}
            details="current"
          />
          <div className="mt-6 border-t border-line pt-6">
            {step === 'currency' ? <CurrencyStep /> : null}
            {step === 'account' && profile ? (
              <AccountStep
                currency={profile.currency}
                locale={profile.locale}
              />
            ) : null}
            {step === 'transaction' && profile ? (
              <FirstTransactionStep profile={profile} />
            ) : null}
          </div>
        </Card>
      </div>
    </main>
  )
}

function StepTitle({ title, children }: { title: string; children: string }) {
  return (
    <div>
      <h2 className="display text-[20px] font-semibold text-ink">{title}</h2>
      <p className="mt-1 text-[14px] text-muted">{children}</p>
    </div>
  )
}

function CurrencyStep() {
  const t = useT(messages).currency
  const lang = useLanguage()
  const setup = useMutation(api.profile.setupCurrency)
  // CURRENCIES carries Spanish names; other languages use the browser's own.
  const currencyName = useMemo(() => {
    if (lang === 'es') return (c: (typeof CURRENCIES)[number]) => c.name
    let names: Intl.DisplayNames | null = null
    try {
      names = new Intl.DisplayNames([lang], { type: 'currency' })
    } catch {
      names = null
    }
    return (c: (typeof CURRENCIES)[number]) => {
      try {
        return names?.of(c.code) ?? c.name
      } catch {
        return c.name
      }
    }
  }, [lang])
  const guess = (() => {
    try {
      const loc = navigator.language
      const region = new Intl.Locale(loc).maximize().region
      const byRegion: Record<string, string> = {
        DO: 'DOP',
        MX: 'MXN',
        CO: 'COP',
        AR: 'ARS',
        CL: 'CLP',
        PE: 'PEN',
        ES: 'EUR',
        GT: 'GTQ',
        CR: 'CRC',
        UY: 'UYU',
        BR: 'BRL',
        GB: 'GBP',
        CA: 'CAD',
        JP: 'JPY',
      }
      return byRegion[region ?? ''] ?? 'USD'
    } catch {
      return 'USD'
    }
  })()
  const [currency, setCurrency] = useState(guess)
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  return (
    <form
      className="flex flex-col gap-5"
      onSubmit={async (e) => {
        e.preventDefault()
        setPending(true)
        setError(null)
        try {
          await setup({
            currency,
            timeZone: tz,
            locale: navigator.language || 'es',
            language: getLanguage(),
          })
        } catch (err) {
          setError(errorMessage(err))
        } finally {
          setPending(false)
        }
      }}
    >
      <StepTitle title={t.title}>{t.body}</StepTitle>
      <Field label={t.label} htmlFor="currency" hint={t.hint(tz)}>
        <Select
          id="currency"
          value={currency}
          onChange={(e) => setCurrency(e.target.value)}
        >
          {CURRENCIES.map((c) => (
            <option key={c.code} value={c.code}>
              {currencyName(c)} ({c.code})
            </option>
          ))}
        </Select>
      </Field>
      {error ? (
        <p role="alert" className="text-sm font-semibold text-danger">
          {error}
        </p>
      ) : null}
      <Button type="submit" variant="primary" size="lg" loading={pending}>
        {t.submit}
      </Button>
    </form>
  )
}

const ACCOUNT_TYPES = [
  { value: 'checking', icon: <Landmark className="size-5" /> },
  { value: 'savings', icon: <PiggyBank className="size-5" /> },
  { value: 'cash', icon: <Banknote className="size-5" /> },
  { value: 'credit', icon: <CreditCard className="size-5" /> },
  { value: 'other', icon: <Wallet className="size-5" /> },
] as const

type AccountType = (typeof ACCOUNT_TYPES)[number]['value']

function AccountStep({
  currency,
  locale,
}: {
  currency: string
  locale: string
}) {
  const t = useT(messages).account
  const create = useMutation(api.accounts.create)
  const [name, setName] = useState(t.defaultName)
  // Follow a language change while the suggested name is untouched.
  useEffect(() => {
    setName((n) =>
      n === messages.es.account.defaultName ||
      n === messages.en.account.defaultName
        ? t.defaultName
        : n,
    )
  }, [t.defaultName])
  const [type, setType] = useState<AccountType>('checking')
  const [balance, setBalance] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  return (
    <form
      noValidate
      className="flex flex-col gap-5"
      onSubmit={async (e) => {
        e.preventDefault()
        const minor = balance ?? 0
        if (!name.trim()) return setError(t.nameRequired)
        setPending(true)
        setError(null)
        try {
          await create({
            name,
            type,
            openingBalance: type === 'credit' ? -minor : minor,
          })
        } catch (err) {
          setError(errorMessage(err))
        } finally {
          setPending(false)
        }
      }}
    >
      <StepTitle title={t.title}>{t.body}</StepTitle>
      <RadioCards
        aria-label={t.typeLabel}
        options={ACCOUNT_TYPES.map((a) => ({
          value: a.value,
          label: t.types[a.value].label,
          description: t.types[a.value].description,
          icon: a.icon,
        }))}
        value={type}
        onValueChange={(v) => setType(v as AccountType)}
        layout="grid"
        minColumnWidth={150}
      />
      <Field label={t.name} htmlFor="acc-name">
        <Input
          id="acc-name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={60}
        />
      </Field>
      <MoneyField
        id="acc-balance"
        label={type === 'credit' ? t.debt : t.balance}
        value={balance}
        onChange={setBalance}
        currency={currency}
        locale={locale}
        hint={type === 'credit' ? t.debtHint : t.balanceHint}
      />
      {error ? (
        <p role="alert" className="text-sm font-semibold text-danger">
          {error}
        </p>
      ) : null}
      <Button type="submit" variant="primary" size="lg" loading={pending}>
        {t.submit}
      </Button>
    </form>
  )
}

function FirstTransactionStep({ profile }: { profile: Doc<'profiles'> }) {
  const t = useT(messages).transaction
  const finish = useMutation(api.profile.finishOnboarding)
  return (
    <div className="flex flex-col gap-5">
      <StepTitle title={t.title}>{t.body}</StepTitle>
      <TransactionForm
        initial={{ type: 'expense' }}
        currency={profile.currency}
        today={todayIn(profile.timeZone)}
        onDone={() => undefined}
        submitLabel={t.submit}
      />
      <button
        type="button"
        onClick={() => void finish({})}
        className="self-center text-sm font-medium text-muted underline underline-offset-4 hover:text-ink"
      >
        {t.later}
      </button>
    </div>
  )
}
