import { useQuery } from 'convex/react'
import { useClerk, useUser } from '@clerk/react'
import { useEffect, useId, useMemo, useState } from 'react'
import {
  Banknote,
  CreditCard,
  Landmark,
  LogOut,
  PiggyBank,
  Plus,
  ShieldCheck,
  Wallet,
} from 'lucide-react'
import { api } from '@convex/_generated/api'
import { minorToInput, parseAmount } from '@convex/lib/money'
import { useAction, useApp } from '~/lib/app'
import { SkeletonRows } from '~/components/states'
import { Amount, MoneyField, categoryTint } from '~/components/finance'
import { Switch } from '~/components/arc/switch/switch'
import {
  Avatar,
  Badge,
  Button,
  Card,
  Dialog,
  Field,
  Input,
  PageHeader,
  Section,
  Select,
  cx,
  linkClass,
} from '~/components/ui'
import { LanguageSwitch, common, useT } from '~/i18n'
import { messages } from './messages'
import type { ReactNode } from 'react'
import type { Doc, Id } from '@convex/_generated/dataModel'

type AccountType = Doc<'accounts'>['type']
const ACCOUNT_TYPES: Array<{
  value: AccountType
  icon: typeof Wallet
}> = [
  { value: 'checking', icon: Landmark },
  { value: 'savings', icon: PiggyBank },
  { value: 'cash', icon: Banknote },
  { value: 'credit', icon: CreditCard },
  { value: 'other', icon: Wallet },
]

export function SettingsPage() {
  const { signOut } = useClerk()
  const t = useT(messages)
  return (
    <>
      <PageHeader title={t.title} />
      <div className="flex flex-col gap-10">
        <AccountHeader />
        <div className="grid gap-x-5 gap-y-10 lg:grid-cols-2">
          <ProfileSection />
          <AccountsSection />
        </div>
        <CategoriesSection />
        <div className="flex justify-center pb-2">
          <Button onClick={() => void signOut()}>
            <LogOut className="size-4" aria-hidden /> {t.signOut}
          </Button>
        </div>
      </div>
    </>
  )
}

/** One settings row: what it is on the left, the control on the right. */
function Row({
  title,
  description,
  children,
  className,
}: {
  title: ReactNode
  description?: ReactNode
  children?: ReactNode
  className?: string
}) {
  return (
    <div
      className={cx(
        'flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-5 py-4',
        className,
      )}
    >
      <div className="min-w-0 flex-1">
        <div className="text-[15px] font-medium text-ink">{title}</div>
        {description ? (
          <div className="mt-0.5 text-[13px] text-muted">{description}</div>
        ) : null}
      </div>
      {children ? (
        <div className="flex shrink-0 items-center gap-2">{children}</div>
      ) : null}
    </div>
  )
}

/* ----------------------------------------------------- identity (Clerk) */

/** Email, password, sign-in methods and sessions are managed by Clerk. */
function AccountHeader() {
  const clerk = useClerk()
  const { user } = useUser()
  const { username, profile } = useApp()
  const t = useT(messages).identity
  const name =
    profile.displayName || user?.fullName || username || t.fallbackName
  const email = user?.primaryEmailAddress?.emailAddress
  return (
    <Card className="flex flex-wrap items-center gap-4">
      <Avatar name={name} src={user?.imageUrl} size="lg" />
      <div className="min-w-0 flex-1">
        <p className="display truncate text-[19px] font-semibold text-ink">
          {name}
        </p>
        {email ? (
          <p className="truncate text-[14px] text-muted">{email}</p>
        ) : null}
      </div>
      <Button onClick={() => clerk.openUserProfile()}>
        <ShieldCheck className="size-4" aria-hidden /> {t.manage}
      </Button>
      <p className="basis-full text-[13px] text-muted">{t.help}</p>
    </Card>
  )
}

/* --------------------------------------------------------------- profile */

function ProfileSection() {
  const { profile } = useApp()
  const t = useT(messages).profile
  const c = useT(common)
  const save = useAction(api.profile.updateSettings)
  const uid = useId()
  const [name, setName] = useState(profile.displayName ?? '')
  const [tz, setTz] = useState(profile.timeZone)
  const [income, setIncome] = useState<number | null>(
    profile.expectedMonthlyIncome ?? null,
  )
  const zones = useMemo(() => {
    try {
      const all = Intl.supportedValuesOf('timeZone')
      return all.includes(profile.timeZone) ? all : [profile.timeZone, ...all]
    } catch {
      return [profile.timeZone]
    }
  }, [profile.timeZone])
  return (
    <Section id="profile-title" title={t.title}>
      <Card>
        {/* Applies right away, apart from the form below. */}
        <Row
          className="mb-5 border-b border-line !px-0 !pb-5 !pt-0"
          title={t.language}
          description={t.languageHint}
        >
          <LanguageSwitch />
        </Row>
        <form
          className="flex flex-col gap-5"
          onSubmit={async (e) => {
            e.preventDefault()
            await save.attempt(
              {
                displayName: name,
                timeZone: tz,
                expectedMonthlyIncome: income,
              },
              t.saved,
            )
          }}
        >
          <Field label={t.displayName} htmlFor={`${uid}-n`}>
            <Input
              id={`${uid}-n`}
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={60}
            />
          </Field>
          <Field label={t.timeZone} htmlFor={`${uid}-tz`} hint={t.timeZoneHint}>
            <Select
              id={`${uid}-tz`}
              value={tz}
              onChange={(e) => setTz(e.target.value)}
            >
              {zones.map((z) => (
                <option key={z} value={z}>
                  {z}
                </option>
              ))}
            </Select>
          </Field>
          <MoneyField
            id={`${uid}-i`}
            label={t.income}
            value={income}
            onChange={setIncome}
            hint={t.incomeHint}
          />
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
            <p className="text-[13px] text-muted">
              {t.currency}{' '}
              <span className="font-semibold text-ink-soft">
                {profile.currency}
              </span>
              {t.currencyFixed}
            </p>
            <Button type="submit" variant="primary" loading={save.pending}>
              {c.saveChanges}
            </Button>
          </div>
        </form>
      </Card>
    </Section>
  )
}

/* -------------------------------------------------------------- accounts */

type AccountRow = NonNullable<
  ReturnType<typeof useQuery<typeof api.accounts.list>>
>['accounts'][number]

function AccountsSection() {
  const data = useQuery(api.accounts.list, { includeArchived: true })
  const t = useT(messages)
  const [editing, setEditing] = useState<AccountRow | 'new' | null>(null)
  return (
    <Section
      id="accounts-title"
      title={t.accounts.title}
      action={
        <button
          type="button"
          className={cx(linkClass, 'inline-flex items-center gap-1')}
          onClick={() => setEditing('new')}
        >
          <Plus className="size-4" aria-hidden /> {t.accounts.add}
        </button>
      }
    >
      <Card className="!p-0">
        {data === undefined ? (
          <div className="p-5">
            <SkeletonRows rows={3} />
          </div>
        ) : data.accounts.length === 0 ? (
          <p className="px-5 py-6 text-sm text-muted">{t.accounts.empty}</p>
        ) : (
          <ul className="divide-y divide-line">
            {data.accounts.map((a) => {
              const Icon =
                ACCOUNT_TYPES.find((x) => x.value === a.type)?.icon ?? Wallet
              return (
                <li key={a._id}>
                  <button
                    type="button"
                    onClick={() => setEditing(a)}
                    className={cx(
                      'flex w-full items-center gap-3 px-5 py-4 text-left transition-colors first:rounded-t-[var(--radius-panel)] last:rounded-b-[var(--radius-panel)] hover:bg-paper',
                      a.archived && 'opacity-60',
                    )}
                    aria-label={t.accounts.editLabel(a.name)}
                  >
                    <span
                      className="flex size-10 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand-strong"
                      aria-hidden
                    >
                      <Icon className="size-[18px]" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2">
                        <span className="truncate text-[15px] font-medium text-ink">
                          {a.name}
                        </span>
                        {a.archived ? (
                          <Badge>{t.accounts.archived}</Badge>
                        ) : null}
                      </span>
                      <span className="block text-[13px] text-muted">
                        {t.accountTypes[a.type]}
                        {a.reserved ? (
                          <>
                            ,{' '}
                            <Amount
                              value={a.reserved}
                              size="sm"
                              className="!text-[13px] font-normal"
                            />{' '}
                            {t.accounts.inGoals}
                          </>
                        ) : null}
                      </span>
                    </span>
                    <Amount
                      value={a.balance}
                      tone={a.balance < 0 ? 'danger' : undefined}
                    />
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </Card>
      <AccountDialog value={editing} onClose={() => setEditing(null)} />
    </Section>
  )
}

function AccountDialog({
  value,
  onClose,
}: {
  value: AccountRow | 'new' | null
  onClose: () => void
}) {
  const { profile } = useApp()
  const tt = useT(messages)
  const t = tt.dialog
  const c = useT(common)
  const create = useAction(api.accounts.create)
  const update = useAction(api.accounts.update)
  const remove = useAction(api.accounts.remove)
  const existing = value && value !== 'new' ? value : null
  const uid = useId()
  const [name, setName] = useState('')
  const [type, setType] = useState<AccountType>('checking')
  const [opening, setOpening] = useState('')
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    setError(null)
    setName(existing?.name ?? '')
    setType(existing?.type ?? 'checking')
    setOpening(
      existing
        ? minorToInput(
            existing.type === 'credit'
              ? -existing.openingBalance
              : existing.openingBalance,
            profile.currency,
          )
        : '',
    )
  }, [value])
  return (
    <Dialog
      open={value !== null}
      onClose={onClose}
      title={existing ? t.editTitle : t.newTitle}
    >
      <form
        className="flex flex-col gap-4"
        onSubmit={async (e) => {
          e.preventDefault()
          const neg = opening.trim().startsWith('-')
          const minor =
            opening.trim() === ''
              ? 0
              : parseAmount(
                  neg ? opening.trim().slice(1) : opening,
                  profile.currency,
                )
          if (minor === null) return setError(t.invalidBalance)
          const signed = (neg ? -minor : minor) * (type === 'credit' ? -1 : 1)
          const ok = existing
            ? await update.attempt(
                { id: existing._id, name, type, openingBalance: signed },
                t.updated,
              )
            : await create.attempt(
                { name, type, openingBalance: signed },
                t.created,
              )
          if (ok) onClose()
        }}
      >
        <Field label={t.name} htmlFor={`${uid}-n`}>
          <Input
            id={`${uid}-n`}
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            maxLength={60}
          />
        </Field>
        <Field label={t.type} htmlFor={`${uid}-t`}>
          <Select
            id={`${uid}-t`}
            value={type}
            onChange={(e) => setType(e.target.value as AccountType)}
          >
            {ACCOUNT_TYPES.map((a) => (
              <option key={a.value} value={a.value}>
                {tt.accountTypes[a.value]}
              </option>
            ))}
          </Select>
        </Field>
        <Field
          label={
            type === 'credit'
              ? t.openingDebt(profile.currency)
              : t.openingBalance(profile.currency)
          }
          htmlFor={`${uid}-o`}
          hint={existing ? t.editHint : t.newHint}
          error={error}
        >
          <Input
            id={`${uid}-o`}
            inputMode="decimal"
            className="num"
            value={opening}
            onChange={(e) => setOpening(e.target.value)}
          />
        </Field>
        <div className="flex flex-wrap justify-between gap-2 pt-1">
          {existing ? (
            <div className="flex gap-2">
              <Button
                type="button"
                variant="ghost"
                onClick={async () => {
                  if (
                    await update.attempt(
                      { id: existing._id, archived: !existing.archived },
                      existing.archived ? t.reactivated : t.archivedToast,
                    )
                  )
                    onClose()
                }}
              >
                {existing.archived ? t.reactivate : t.archive}
              </Button>
              <Button
                type="button"
                variant="danger"
                onClick={async () => {
                  if (await remove.attempt({ id: existing._id }, t.deleted))
                    onClose()
                }}
              >
                {c.delete}
              </Button>
            </div>
          ) : (
            <span />
          )}
          <Button
            type="submit"
            variant="primary"
            loading={create.pending || update.pending}
          >
            {c.save}
          </Button>
        </div>
        {existing ? (
          <p className="text-[13px] text-muted">{t.deleteHelp}</p>
        ) : null}
      </form>
    </Dialog>
  )
}

/* ------------------------------------------------------------ categories */

function CategoriesSection() {
  const cats = useQuery(api.categories.list, { includeArchived: true })
  const create = useAction(api.categories.create)
  const update = useAction(api.categories.update)
  const t = useT(messages).categories
  const w = useT(common)
  const uid = useId()
  const [name, setName] = useState('')
  const [kind, setKind] = useState<'expense' | 'income'>('expense')
  const [renaming, setRenaming] = useState<{
    id: Id<'categories'>
    name: string
  } | null>(null)
  return (
    <Section id="categories-title" title={t.title}>
      <Card className="!p-0">
        <form
          className="flex flex-wrap items-start gap-x-3 border-b border-line px-5 pb-2 pt-4"
          onSubmit={async (e) => {
            e.preventDefault()
            if (await create.attempt({ name, kind }, t.created)) setName('')
          }}
        >
          <div className="min-w-[12rem] flex-1">
            <Field label={t.newLabel} htmlFor={`${uid}-n`}>
              <Input
                id={`${uid}-n`}
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                maxLength={40}
                placeholder={t.placeholder}
              />
            </Field>
          </div>
          <div className="w-40">
            <Field label={t.type} htmlFor={`${uid}-k`}>
              <Select
                id={`${uid}-k`}
                value={kind}
                onChange={(e) =>
                  setKind(e.target.value as 'expense' | 'income')
                }
              >
                <option value="expense">{w.expense}</option>
                <option value="income">{w.income}</option>
              </Select>
            </Field>
          </div>
          <Button
            type="submit"
            loading={create.pending}
            className="mb-3 sm:mt-[calc(var(--text-sm)*var(--leading-body)+var(--space-2))]"
          >
            <Plus className="size-4" aria-hidden /> {w.add}
          </Button>
        </form>
        {cats === undefined ? (
          <div className="p-5">
            <SkeletonRows rows={3} />
          </div>
        ) : (
          <div className="grid lg:grid-cols-2 lg:divide-x lg:divide-line">
            {(['expense', 'income'] as const).map((k) => (
              <div key={k} className="min-w-0">
                <h3 className="px-5 pb-1 pt-4 text-[13px] font-medium text-muted">
                  {k === 'expense' ? w.expenses : w.incomes}
                </h3>
                <ul className="divide-y divide-line">
                  {cats
                    .filter((c) => c.kind === k)
                    .map((c) => (
                      <li
                        key={c._id}
                        className="flex items-center gap-3 px-5 py-3"
                      >
                        <span
                          className="size-3 shrink-0 rounded-full"
                          style={{ background: categoryTint(c.color) }}
                          aria-hidden
                        />
                        {renaming?.id === c._id ? (
                          <form
                            className="flex min-w-0 flex-1 flex-wrap gap-2"
                            onSubmit={async (e) => {
                              e.preventDefault()
                              if (
                                await update.attempt(
                                  { id: c._id, name: renaming.name },
                                  t.renamed,
                                )
                              )
                                setRenaming(null)
                            }}
                          >
                            <label htmlFor={`ren-${c._id}`} className="sr-only">
                              {t.newName}
                            </label>
                            <Input
                              id={`ren-${c._id}`}
                              value={renaming.name}
                              onChange={(e) =>
                                setRenaming({ id: c._id, name: e.target.value })
                              }
                              autoFocus
                              className="min-w-0 flex-1"
                            />
                            <Button size="sm" type="submit" variant="primary">
                              {w.save}
                            </Button>
                            <Button
                              size="sm"
                              type="button"
                              variant="ghost"
                              onClick={() => setRenaming(null)}
                            >
                              {w.cancel}
                            </Button>
                          </form>
                        ) : (
                          <>
                            <span
                              className={cx(
                                'min-w-0 flex-1 truncate text-[15px]',
                                c.archived ? 'text-muted' : 'text-ink',
                              )}
                            >
                              {c.name}
                            </span>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() =>
                                setRenaming({ id: c._id, name: c.name })
                              }
                            >
                              {t.rename}
                            </Button>
                            {/* Saves immediately: an inactive category is hidden from new movements. */}
                            <Switch
                              aria-label={t.activeLabel(c.name)}
                              checked={!c.archived}
                              onCheckedChange={(on) =>
                                void update.attempt(
                                  { id: c._id, archived: !on },
                                  on ? t.reactivated : t.archived,
                                )
                              }
                            />
                          </>
                        )}
                      </li>
                    ))}
                </ul>
              </div>
            ))}
          </div>
        )}
        <Row
          className="border-t border-line"
          title={t.activeTitle}
          description={t.activeHelp}
        />
      </Card>
    </Section>
  )
}
