import { Link } from '@tanstack/react-router'
import { useMutation, useQuery } from 'convex/react'
import { useState } from 'react'
import { useUser } from '@clerk/react'
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  CalendarClock,
  Info,
  PiggyBank,
  Sparkles,
} from 'lucide-react'
import { api } from '@convex/_generated/api'
import { monthRange } from '@convex/lib/dates'
import { useAction, useApp } from '~/lib/app'
import { MonthlyBars } from '~/components/charts'
import {
  ModelsInUse,
  choiceArgs,
  readSavedChoice,
} from '~/features/assistant/Chat'
import { EmptyState, SkeletonRows, errorMessage } from '~/components/states'
import {
  Amount,
  CategoryIcon,
  SpendingDonut,
  ceilMajor,
  goalIcon,
} from '~/components/finance'
import {
  Badge,
  Button,
  Card,
  Input,
  Progress,
  Section,
  Tooltip,
  cx,
  linkClass,
} from '~/components/ui'
import { common, pick, useFormat, useLanguage, useT } from '~/i18n'
import { messages } from './messages'
import type { ReactNode } from 'react'

const SAMPLE_TREND = [
  { month: '2026-07', income: 320000, expense: 251000 },
  { month: '2026-08', income: 320000, expense: 287000 },
  { month: '2026-09', income: 335000, expense: 242000 },
  { month: '2026-10', income: 320000, expense: 298000 },
  { month: '2026-11', income: 320000, expense: 263000 },
  { month: '2026-12', income: 350000, expense: 231000 },
]

type Overview = NonNullable<ReturnType<typeof useOverview>>

function useOverview() {
  return useQuery(api.dashboard.overview, {})
}

export function DashboardPage() {
  const data = useOverview()
  const { user } = useUser()
  const { username } = useApp()
  const firstName = user?.firstName || username?.split(/[\s@]/)[0] || null
  const t = useT(messages)
  const { longDate } = useFormat()

  if (data === undefined) {
    return (
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <div className="h-[300px] animate-pulse rounded-[var(--radius-hero)] bg-forest/15" />
        <Card>
          <SkeletonRows rows={5} />
        </Card>
      </div>
    )
  }
  if (data === null) return null

  return (
    <>
      <header className="mb-6 sm:mb-8">
        <p className="text-[15px] text-muted">{longDate(data.today)}</p>
        <h1 className="display mt-1 text-[28px] font-bold leading-tight text-ink sm:text-[32px]">
          {t.hello(firstName)}
        </h1>
      </header>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <BalanceCard data={data} />
        <ThisMonth data={data} />
      </div>

      <Goals goals={data.goals} />

      <div className="mt-8 grid items-start gap-6 xl:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <Trend data={data} />
        <BudgetSnapshot data={data} />
      </div>

      <div className="mt-8 grid items-start gap-6 xl:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <Recent />
        <div className="flex min-w-0 flex-col gap-6">
          <Upcoming items={data.upcoming} />
          <Investable plan={data.plan} />
        </div>
      </div>

      <AskAssistant />
    </>
  )
}

/* ------------------------------------------------------------ balance */

/**
 * The one raised, coloured surface in the app: what you can spend right now,
 * with the split between free money and money already promised to goals.
 */
function BalanceCard({ data }: { data: Overview }) {
  const { openTransaction } = useApp()
  const t = useT(messages).balance
  const { free, balance, reserved } = data.accounts.totals
  const reservedShare =
    balance > 0 ? Math.min(100, Math.max(0, (reserved / balance) * 100)) : 0

  return (
    <section
      aria-labelledby="balance-title"
      className="relative flex min-w-0 flex-col overflow-hidden rounded-[var(--radius-hero)] bg-forest p-6 text-white sm:p-8"
    >
      <div className="relative flex flex-1 flex-col">
        <div className="flex items-center gap-1.5">
          <h2
            id="balance-title"
            className="text-[15px] font-medium text-white/75"
          >
            {t.title}
          </h2>
          <Tooltip content={t.tooltip}>
            <button
              type="button"
              aria-label={t.whatIs}
              className="rounded-full p-0.5 text-white/60 hover:text-white"
            >
              <Info className="size-4" aria-hidden />
            </button>
          </Tooltip>
        </div>
        <p className="mt-2">
          <Amount
            value={free}
            size="hero"
            className={free < 0 ? 'text-[#ffb4a6]' : 'text-white'}
          />
        </p>

        <div className="mt-6" aria-hidden>
          <div className="flex h-2.5 overflow-hidden rounded-full bg-white/15">
            <span
              className="h-full bg-white"
              style={{ width: `${100 - reservedShare}%` }}
            />
            <span
              className="h-full bg-sun"
              style={{ width: `${reservedShare}%` }}
            />
          </div>
        </div>
        <dl className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-[14px]">
          <div className="flex items-center gap-2">
            <span className="size-2 rounded-full bg-white" aria-hidden />
            <dt className="text-white/70">{t.total}</dt>
            <dd className="money text-[14px]">{<AmountText v={balance} />}</dd>
          </div>
          <div className="flex items-center gap-2">
            <span className="size-2 rounded-full bg-sun" aria-hidden />
            <dt className="text-white/70">{t.reserved}</dt>
            <dd className="money text-[14px]">{<AmountText v={reserved} />}</dd>
          </div>
        </dl>

        <div className="mt-7 grid grid-cols-4 gap-2 sm:max-w-md">
          <QuickAction
            label={t.expense}
            onClick={() => openTransaction({ type: 'expense' })}
          >
            <ArrowUpRight className="size-5" aria-hidden />
          </QuickAction>
          <QuickAction
            label={t.income}
            onClick={() => openTransaction({ type: 'income' })}
          >
            <ArrowDownLeft className="size-5" aria-hidden />
          </QuickAction>
          <QuickAction
            label={t.transfer}
            onClick={() => openTransaction({ type: 'transfer' })}
          >
            <ArrowLeftRight className="size-5" aria-hidden />
          </QuickAction>
          <QuickAction label={t.save} to="/metas">
            <PiggyBank className="size-5" aria-hidden />
          </QuickAction>
        </div>

        {data.accounts.accounts.length > 0 ? (
          <div className="mt-7 lg:mt-auto lg:pt-8">
            <h3 className="mb-2 hidden text-[13px] font-medium text-white/60 lg:block">
              {t.yourAccounts}
            </h3>
            <ul
              className="grid grid-cols-2 gap-2 lg:grid-cols-1 lg:gap-1.5"
              aria-label={t.accounts}
            >
              {data.accounts.accounts.map((a) => (
                <li key={a._id} className="min-w-0">
                  <Link
                    to="/transacciones"
                    search={{ cuenta: a._id }}
                    className="flex h-full flex-col rounded-2xl bg-white/[0.08] px-4 py-3 lg:flex-row lg:items-center lg:justify-between lg:gap-4 ring-1 ring-white/10 transition-colors hover:bg-white/[0.14]"
                  >
                    <span className="truncate text-[13px] text-white/70 lg:text-[14px] lg:text-white/80">
                      {a.name}
                    </span>
                    <span
                      className={cx(
                        'money mt-0.5 whitespace-nowrap text-[15px] sm:text-[16px] lg:mt-0',
                        a.free < 0 && 'text-[#ffb4a6]',
                      )}
                    >
                      <AmountText v={a.free} />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>
    </section>
  )
}

function AmountText({ v }: { v: number }) {
  const { money } = useApp()
  return <>{money(v)}</>
}

function QuickAction({
  label,
  onClick,
  to,
  children,
}: {
  label: string
  onClick?: () => void
  to?: string
  children: ReactNode
}) {
  const inner = (
    <>
      <span className="flex size-12 items-center justify-center rounded-full bg-white/12 ring-1 ring-white/15 transition-colors group-hover:bg-white/20">
        {children}
      </span>
      <span className="text-[13px] font-medium text-white/85">{label}</span>
    </>
  )
  const cls =
    'group flex flex-col items-center gap-1.5 rounded-2xl py-1 focus-visible:outline-white'
  return to ? (
    <Link to={to} className={cls}>
      {inner}
    </Link>
  ) : (
    <button type="button" onClick={onClick} className={cls}>
      {inner}
    </button>
  )
}

/* ---------------------------------------------------------- this month */

function ThisMonth({ data }: { data: Overview }) {
  const t = useT(messages).month
  const c = useT(common)
  const { monthLabel } = useFormat()
  const range = monthRange(data.month)
  const cats = data.spending.byCategory.filter((cat) => cat.expense > 0)
  return (
    <Card aria-labelledby="month-title" className="flex flex-col">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2
            id="month-title"
            className="display text-[17px] font-semibold capitalize text-ink"
          >
            {monthLabel(data.month)}
          </h2>
          <p className="text-[13px] text-muted">{t.byCategory}</p>
        </div>
        <Link
          to="/transacciones"
          search={{ desde: range.from, hasta: range.to }}
          className={cx(linkClass, 'text-sm')}
        >
          {c.seeAll}
        </Link>
      </div>
      <dl className="mt-4 divide-y divide-line rounded-2xl bg-paper px-4">
        <div className="flex items-baseline justify-between gap-3 py-3">
          <dt className="text-[14px] text-ink-soft">{t.spent}</dt>
          <dd>
            <Amount value={data.spending.expense} size="ml" />
          </dd>
        </div>
        <div className="flex items-baseline justify-between gap-3 py-3">
          <dt className="text-[14px] text-ink-soft">{t.received}</dt>
          <dd>
            <Amount
              value={data.spending.income}
              size="ml"
              className="text-income"
            />
          </dd>
        </div>
      </dl>
      <div className="mt-5 flex-1">
        {cats.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted">{t.empty}</p>
        ) : (
          <SpendingDonut
            label={t.donutLabel(monthLabel(data.month))}
            items={cats.map((cat) => ({
              key: cat.categoryId ?? 'none',
              label: cat.name ?? c.noCategory,
              value: cat.expense,
              color: cat.color,
            }))}
            size={188}
          />
        )}
      </div>
    </Card>
  )
}

/* --------------------------------------------------------------- goals */

function GoalStatus({
  onTrack,
  basis,
}: {
  onTrack: boolean | null
  basis: string
}) {
  const t = useT(messages).goals.status
  if (basis === 'complete') return <Badge tone="ok">{t.complete}</Badge>
  if (basis === 'overdue') return <Badge tone="danger">{t.overdue}</Badge>
  if (onTrack === true) return <Badge tone="ok">{t.onTrack}</Badge>
  if (onTrack === false) return <Badge tone="warn">{t.behind}</Badge>
  return <Badge>{t.noDate}</Badge>
}

function Goals({ goals }: { goals: Overview['goals'] }) {
  const { money, profile } = useApp()
  const t = useT(messages).goals
  return (
    <Section
      id="goals-title"
      title={t.title}
      className="mt-8"
      action={
        <Link to="/metas" className={linkClass}>
          {t.seeGoals}
        </Link>
      }
    >
      {goals.length === 0 ? (
        <EmptyState
          title={t.emptyTitle}
          action={
            <Link to="/metas" className={linkClass}>
              {t.createGoal}
            </Link>
          }
        >
          {t.emptyBody}
        </EmptyState>
      ) : (
        <ul
          className="-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 2xl:grid-cols-4"
          aria-label={t.listLabel}
        >
          {goals.slice(0, 4).map((g) => (
            <li
              key={g._id}
              className="min-w-0 w-[76%] shrink-0 snap-start sm:w-auto"
            >
              <Link
                to="/metas"
                search={{ meta: g._id }}
                className="flex h-full flex-col rounded-[var(--radius-panel)] border border-line bg-surface p-5 transition-colors hover:border-line-strong"
              >
                <div className="flex items-start justify-between gap-2">
                  <span
                    className="flex size-10 items-center justify-center rounded-full bg-sun-soft text-sun-ink"
                    aria-hidden
                  >
                    <GoalGlyph name={g.name} emergency={g.isEmergencyFund} />
                  </span>
                  <GoalStatus onTrack={g.onTrack} basis={g.basis} />
                </div>
                <p className="mt-4 truncate text-[15px] font-semibold text-ink">
                  {g.name}
                </p>
                <p className="mt-1">
                  <Amount value={g.reserved} size="lg" />
                </p>
                <p className="num mb-3 text-[13px] text-muted">
                  {t.of(money(g.targetAmount))}
                </p>
                <div className="mt-auto">
                  <Progress
                    value={g.progressPct}
                    label={t.progress(g.name)}
                    tone={g.onTrack === false ? 'warn' : 'save'}
                  />
                  <p className="num mt-2 text-[13px] text-muted">
                    {g.monthlyNeeded > 0
                      ? t.setAside(
                          money(ceilMajor(g.monthlyNeeded, profile.currency)),
                        )
                      : t.saved(Math.round(g.progressPct))}
                  </p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Section>
  )
}

/* -------------------------------------------------------------- recent */

function Recent() {
  const { today, openTransaction } = useApp()
  const t = useT(messages).recent
  const c = useT(common)
  const { relativeDay } = useFormat()
  const recent = useQuery(api.transactions.list, {
    paginationOpts: { numItems: 8, cursor: null },
  })
  return (
    <Section
      id="recent-title"
      title={t.title}
      action={
        <Link to="/transacciones" className={linkClass}>
          {t.seeAll}
        </Link>
      }
    >
      <Card className="!p-2 sm:!p-2">
        {recent === undefined ? (
          <div className="p-4">
            <SkeletonRows rows={4} />
          </div>
        ) : recent.page.length === 0 ? (
          <div className="flex flex-col items-center gap-3 px-6 py-10 text-center">
            <p className="text-[15px] font-semibold text-ink">{t.emptyTitle}</p>
            <p className="max-w-xs text-sm text-muted">{t.emptyBody}</p>
            <Button
              variant="primary"
              onClick={() => openTransaction({ type: 'expense' })}
            >
              {t.addExpense}
            </Button>
          </div>
        ) : (
          <ul>
            {recent.page.slice(0, 8).map((tx) => {
              const flow = tx.type
              const title =
                tx.type === 'transfer'
                  ? t.transfer(tx.counterpart?.accountName || null)
                  : tx.note ||
                    tx.categoryName ||
                    (tx.type === 'income' ? c.income : c.expense)
              const sub = [
                tx.type === 'transfer'
                  ? tx.accountName
                  : tx.note
                    ? tx.categoryName
                    : tx.accountName,
                relativeDay(tx.date, today),
              ]
                .filter(Boolean)
                .join(', ')
              return (
                <li key={tx._id}>
                  <button
                    type="button"
                    onClick={() => openTransaction({ id: tx._id })}
                    className="flex w-full items-center gap-3 rounded-2xl px-3 py-3 text-left transition-colors hover:bg-paper"
                  >
                    <CategoryIcon
                      name={tx.categoryName}
                      color={tx.categoryColor}
                      flow={flow}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[15px] font-medium text-ink">
                        {title}
                      </span>
                      <span className="block truncate text-[13px] text-muted">
                        {sub}
                      </span>
                    </span>
                    <Amount
                      value={tx.amount}
                      flow={flow === 'transfer' ? 'neutral' : flow}
                    />
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </Card>
    </Section>
  )
}

/* -------------------------------------------------------------- budget */

function BudgetSnapshot({ data }: { data: Overview }) {
  const b = data.budgets
  const t = useT(messages).budget
  const c = useT(common)
  return (
    <Section
      id="budget-title"
      title={t.title}
      action={
        <Link
          to="/presupuestos"
          search={{ mes: data.month }}
          className={linkClass}
        >
          {b.hasBudget ? c.open : c.create}
        </Link>
      }
    >
      <Card>
        {!b.hasBudget ? (
          <div>
            <p className="text-[15px] font-semibold text-ink">{t.emptyTitle}</p>
            <p className="mt-1 text-sm text-muted">{t.emptyBody}</p>
            <Link
              to="/presupuestos"
              search={{ mes: data.month }}
              className={cx(linkClass, 'mt-3 inline-block text-sm')}
            >
              {t.create}
            </Link>
          </div>
        ) : (
          <div className="flex flex-col gap-5">
            <DashboardBudget
              label={t.total}
              spent={b.totals.spent}
              limit={b.totals.limit}
            />
            {b.top.slice(0, 2).map((l) => (
              <DashboardBudget
                key={l.budgetId}
                label={l.categoryName}
                spent={l.spent}
                limit={l.limit}
              />
            ))}
            {b.overCount > 0 || b.likelyOverCount > 0 ? (
              <p className="text-[13px] text-muted">
                {b.overCount > 0 ? t.over(b.overCount) : ''}
                {b.likelyOverCount > 0 ? t.likelyOver(b.likelyOverCount) : ''}
              </p>
            ) : null}
          </div>
        )}
      </Card>
    </Section>
  )
}

function DashboardBudget({
  label,
  spent,
  limit,
}: {
  label: string
  spent: number
  limit: number
}) {
  const t = useT(messages).budget
  const { money } = useApp()
  const over = spent > limit
  const pct = limit > 0 ? (spent / limit) * 100 : spent > 0 ? 100 : 0
  return (
    <div className="min-w-0">
      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <p className="text-sm font-medium text-ink">{label}</p>
        <p className="num text-xs text-muted [overflow-wrap:anywhere]">
          <span
            className={cx('font-semibold', over ? 'text-danger' : 'text-ink')}
          >
            {money(spent)}
          </span>
          {' / '}
          {money(limit)}
        </p>
      </div>
      <Progress
        value={pct}
        tone={over ? 'danger' : pct >= 85 ? 'warn' : 'brand'}
        label={`${label}: ${money(spent)} / ${money(limit)}`}
      />
      {over ? (
        <p className="mt-1.5 text-xs font-medium text-danger">{t.over(1)}</p>
      ) : null}
    </div>
  )
}

/* ----------------------------------------------------------- investable */

function Investable({ plan }: { plan: Overview['plan'] }) {
  const t = useT(messages).invest
  const c = useT(common)
  const lang = useLanguage()
  return (
    <Section
      id="invest-title"
      title={t.title}
      action={
        <Link to="/inversion" className={linkClass}>
          {t.simulate}
        </Link>
      }
    >
      <Card>
        {plan.shortfall > 0 ? (
          <>
            <p className="display text-[22px] font-semibold text-ink">
              {t.nothing}
            </p>
            <p className="mt-2 text-sm text-ink-soft">
              {t.shortfallBefore}{' '}
              <Amount value={plan.shortfall} size="sm" tone="danger" />{' '}
              {t.shortfallAfter}
            </p>
          </>
        ) : (
          <>
            <p>
              <Amount value={plan.suggestedMonthlyInvestment} size="xl" />
              <span className="ml-1 text-[15px] text-muted">{c.perMonth}</span>
            </p>
            <p className="mt-2 text-sm text-muted">{t.leftover}</p>
          </>
        )}
        {plan.missing.length ? (
          <ul className="mt-4 space-y-1.5 border-t border-line pt-4 text-[13px] text-warn">
            {plan.missing.map((m) => (
              <li key={m.es}>{pick(m, lang)}</li>
            ))}
          </ul>
        ) : null}
      </Card>
    </Section>
  )
}

/* --------------------------------------------------------------- trend */

function Trend({ data }: { data: Overview }) {
  const { money } = useApp()
  const t = useT(messages).trend
  const c = useT(common)
  const hasActivity = data.trend.some((m) => m.income || m.expense)
  return (
    <Section
      id="trend-title"
      title={t.title}
      action={hasActivity ? null : <Badge tone="sample">{c.sample}</Badge>}
    >
      <Card>
        <p className="mb-3 text-[13px] text-muted">{t.note}</p>
        {hasActivity ? (
          <MonthlyBars data={data.trend} fmt={money} />
        ) : (
          <>
            <div className="opacity-50">
              <MonthlyBars data={SAMPLE_TREND} fmt={money} />
            </div>
            <p className="mt-2 text-[13px] text-muted">{t.sampleNote}</p>
          </>
        )}
      </Card>
    </Section>
  )
}

/* ------------------------------------------------------------ upcoming */

function Upcoming({ items }: { items: Overview['upcoming'] }) {
  const { today } = useApp()
  const t = useT(messages).upcoming
  const c = useT(common)
  const { relativeDay } = useFormat()
  const confirm = useAction(api.recurring.confirm)
  return (
    <Section
      id="upcoming-title"
      title={t.title}
      action={
        <Link
          to="/transacciones"
          search={{ vista: 'recurrentes' }}
          className={linkClass}
        >
          {c.manage}
        </Link>
      }
    >
      <Card className="!p-2 sm:!p-2">
        {items.length === 0 ? (
          <p className="flex items-center gap-2 px-4 py-6 text-sm text-muted">
            <CalendarClock className="size-4" aria-hidden /> {t.empty}
          </p>
        ) : (
          <ul>
            {items.map((f, i) => (
              <li
                key={f.recurringId + f.date}
                className="flex items-center gap-3 rounded-2xl px-3 py-3"
              >
                <CategoryIcon name={f.categoryName ?? f.name} flow={f.type} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[15px] font-medium text-ink">
                    {f.name}
                  </p>
                  <p
                    className={cx(
                      'text-[13px]',
                      f.overdue ? 'font-semibold text-danger' : 'text-muted',
                    )}
                  >
                    {f.overdue
                      ? t.overdue(relativeDay(f.date, today))
                      : relativeDay(f.date, today)}
                  </p>
                </div>
                <div className="flex flex-col items-end gap-1">
                  <Amount value={f.amount} flow={f.type} />
                  {items.findIndex((x) => x.recurringId === f.recurringId) ===
                  i ? (
                    <button
                      type="button"
                      disabled={confirm.pending}
                      onClick={() =>
                        void confirm.run({ id: f.recurringId }, t.paid)
                      }
                      className={cx(
                        linkClass,
                        'text-[13px] disabled:opacity-50',
                      )}
                    >
                      {t.recordPayment}
                    </button>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </Section>
  )
}

/* ------------------------------------------------------------ assistant */

function AskAssistant() {
  const { setChatThread } = useApp()
  const t = useT(messages).ask
  const models = useQuery(api.chat.models, {})
  const createThread = useMutation(api.chat.createNewThread)
  const send = useMutation(api.chat.send)
  const [q, setQ] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const ask = async (question: string) => {
    if (!question.trim()) return
    setPending(true)
    setError(null)
    try {
      const threadId = await createThread({})
      await send({
        threadId,
        prompt: question,
        ...choiceArgs(readSavedChoice(), models?.options),
      })
      setChatThread(threadId)
      setQ('')
    } catch (e) {
      setError(errorMessage(e))
    }
    setPending(false)
  }
  return (
    <Section id="ask-title" title={t.title} className="mt-8">
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="flex items-center gap-2 text-sm text-ink-soft">
            <Sparkles className="size-4 text-sun-ink" aria-hidden />{' '}
            {t.realData}
          </p>
          <ModelsInUse align="left" />
        </div>
        <form
          className="mt-4 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            void ask(q)
          }}
        >
          <label htmlFor="ask-input" className="sr-only">
            {t.inputLabel}
          </label>
          <Input
            id="ask-input"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={t.placeholder}
          />
          <Button type="submit" variant="primary" loading={pending}>
            {t.submit}
          </Button>
        </form>
        {error ? (
          <p role="alert" className="mt-2 text-sm text-danger">
            {error}
          </p>
        ) : null}
        <div className="mt-3 flex flex-wrap gap-2">
          {t.suggestions.map((s) => (
            <button
              key={s}
              type="button"
              disabled={pending}
              onClick={() => void ask(s)}
              className="rounded-full bg-paper px-3 py-1.5 text-[13px] font-medium text-ink-soft ring-1 ring-line hover:bg-mist hover:text-ink disabled:opacity-50"
            >
              {s}
            </button>
          ))}
        </div>
      </Card>
    </Section>
  )
}

function GoalGlyph({ name, emergency }: { name: string; emergency: boolean }) {
  const Icon = goalIcon(name, emergency)
  return <Icon className="size-[18px]" />
}
