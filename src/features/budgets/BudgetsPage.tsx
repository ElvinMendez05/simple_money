import { Link, getRouteApi } from '@tanstack/react-router'
import { useQuery } from 'convex/react'
import { useId, useState } from 'react'
import {
  ChevronLeft,
  ChevronRight,
  Copy,
  Pencil,
  PiggyBank,
  Trash2,
} from 'lucide-react'
import { api } from '@convex/_generated/api'
import { addMonths, monthOf, monthRange } from '@convex/lib/dates'
import { useAction, useApp } from '~/lib/app'
import { EmptyState, SkeletonRows } from '~/components/states'
import {
  Amount,
  BudgetMeter,
  CategoryIcon,
  MoneyField,
  SpendingDonut,
  ceilMajor,
} from '~/components/finance'
import {
  ActionMenu,
  Button,
  Card,
  Field,
  Notice,
  PageHeader,
  Section,
  Select,
  cx,
  linkClass,
} from '~/components/ui'
import { common, useFormat, useT } from '~/i18n'
import { messages } from './messages'
import type { Id } from '@convex/_generated/dataModel'

const route = getRouteApi('/_app/presupuestos')

type Status = NonNullable<
  ReturnType<typeof useQuery<typeof api.budgets.status>>
>
type Line = Status['lines'][number]

/** Projected spend left this month, on top of what is already spent (minor units). */
function forecastFor(l: Line, isCurrent: boolean) {
  if (!isCurrent || l.projected === null) return undefined
  return Math.max(0, l.projected - l.spent)
}

export function BudgetsPage() {
  const { today } = useApp()
  const navigate = route.useNavigate()
  const month = route.useSearch().mes ?? monthOf(today)
  const status = useQuery(api.budgets.status, { month })
  const categories = useQuery(api.categories.list, {})
  const copy = useAction(api.budgets.copyMonth)
  const go = (m: string) => void navigate({ search: { mes: m } })
  const prev = addMonths(month, -1)
  const range = monthRange(month)
  const isThisMonth = month === monthOf(today)
  const t = useT(messages).page
  const { monthLabel } = useFormat()

  return (
    <>
      <PageHeader
        title={t.title}
        subtitle={t.subtitle}
        action={
          <Button
            loading={copy.pending}
            onClick={() =>
              void copy.run(
                { toMonth: month, fromMonth: prev },
                t.copied(monthLabel(prev)),
              )
            }
          >
            <Copy className="size-4" aria-hidden /> {t.copyFrom}{' '}
            {monthLabel(prev)}
          </Button>
        }
      />

      <div className="mb-6 flex flex-wrap items-center gap-2">
        <div
          className="flex items-center gap-1 rounded-full bg-surface p-1 ring-1 ring-line"
          role="group"
          aria-label={t.month}
        >
          <button
            type="button"
            aria-label={t.prevMonth}
            onClick={() => go(prev)}
            className="flex size-9 items-center justify-center rounded-full text-ink-soft hover:bg-paper hover:text-ink"
          >
            <ChevronLeft className="size-[18px]" aria-hidden />
          </button>
          <span
            className="display min-w-40 text-center text-[16px] font-semibold capitalize text-ink"
            aria-live="polite"
          >
            {monthLabel(month)}
          </span>
          <button
            type="button"
            aria-label={t.nextMonth}
            onClick={() => go(addMonths(month, 1))}
            className="flex size-9 items-center justify-center rounded-full text-ink-soft hover:bg-paper hover:text-ink"
          >
            <ChevronRight className="size-[18px]" aria-hidden />
          </button>
        </div>
        {!isThisMonth ? (
          <button
            type="button"
            onClick={() => go(monthOf(today))}
            className={cx(linkClass, 'px-2 text-sm')}
          >
            {t.backToCurrent}
          </button>
        ) : null}
      </div>

      {status === undefined ? (
        <Card>
          <SkeletonRows rows={5} />
        </Card>
      ) : (
        <>
          {status.lines.length > 0 ? (
            <Summary status={status} month={month} />
          ) : null}

          {status.overCount > 0 ||
          (status.isCurrent && status.likelyOverCount > 0) ? (
            <div className="mt-5 flex flex-col gap-3">
              {status.overCount > 0 ? (
                <Notice tone="danger" title={t.overTitle(status.overCount)}>
                  {t.overBody}
                </Notice>
              ) : null}
              {status.isCurrent && status.likelyOverCount > 0 ? (
                <Notice
                  tone="warn"
                  title={t.likelyOverTitle(status.likelyOverCount)}
                >
                  {t.likelyOverBody}
                </Notice>
              ) : null}
            </div>
          ) : null}

          <Section id="cats-title" title={t.byCategory} className="mt-10">
            {status.lines.length === 0 ? (
              <EmptyState
                icon={<PiggyBank className="size-8" />}
                title={t.emptyTitle(monthLabel(month))}
              >
                {t.emptyBody}
              </EmptyState>
            ) : (
              <Card className="!p-2 sm:!p-2">
                <ul className="divide-y divide-line">
                  {status.lines.map((l) => (
                    <BudgetRow
                      key={l.budgetId}
                      line={l}
                      month={month}
                      isCurrent={status.isCurrent}
                      from={range.from}
                      to={range.to}
                    />
                  ))}
                </ul>
              </Card>
            )}

            {status.unbudgetedSpent > 0 ? (
              <p className="mt-3 px-1 text-sm text-muted">
                {t.unbudgetedBefore}{' '}
                <Amount
                  value={status.unbudgetedSpent}
                  size="sm"
                  className="text-ink"
                />{' '}
                {t.unbudgetedAfter}{' '}
                <Link
                  to="/transacciones"
                  search={{
                    desde: range.from,
                    hasta: range.to,
                    tipo: 'expense',
                  }}
                  className={linkClass}
                >
                  {t.seeExpenses}
                </Link>
              </p>
            ) : null}
          </Section>

          <AddBudget
            month={month}
            used={new Set(status.lines.map((l) => l.categoryId))}
            categories={categories ?? []}
          />
        </>
      )}
    </>
  )
}

/* -------------------------------------------------------------- summary */

function Summary({ status, month }: { status: Status; month: string }) {
  const t = useT(messages).summary
  const { monthLabel } = useFormat()
  const forecast = status.isCurrent
    ? status.lines.reduce((sum, l) => sum + (forecastFor(l, true) ?? 0), 0)
    : 0
  const donut = status.lines
    .filter((l) => l.spent > 0)
    .map((l): { key: string; label: string; value: number; color: string } => ({
      key: l.categoryId,
      label: l.categoryName,
      value: l.spent,
      color: l.color,
    }))
  if (status.unbudgetedSpent > 0) {
    donut.push({
      key: 'unbudgeted',
      label: t.unbudgeted,
      value: status.unbudgetedSpent,
      color: '#b5c0bb',
    })
  }
  const over = status.totals.remaining < 0

  return (
    <div className="grid gap-5 lg:grid-cols-[1.55fr_1fr]">
      <Card aria-labelledby="sum-title">
        <h2
          id="sum-title"
          className="display text-[17px] font-semibold text-ink"
        >
          {t.monthTotal}
        </h2>
        <dl className="mt-4 grid gap-2 sm:grid-cols-3 sm:gap-3">
          <div className="flex min-w-0 items-baseline justify-between gap-3 sm:block">
            <dt className="text-[13px] text-muted">{t.budgeted}</dt>
            <dd className="sm:truncate">
              <Amount value={status.totals.limit} size="ml" />
            </dd>
          </div>
          <div className="flex min-w-0 items-baseline justify-between gap-3 sm:block">
            <dt className="text-[13px] text-muted">{t.spent}</dt>
            <dd className="sm:truncate">
              <Amount value={status.totals.spent} size="ml" />
            </dd>
          </div>
          <div className="flex min-w-0 items-baseline justify-between gap-3 sm:block">
            <dt
              className={cx(
                'text-[13px]',
                over ? 'font-semibold text-danger' : 'text-muted',
              )}
            >
              {over ? t.over : t.left}
            </dt>
            <dd className="sm:truncate">
              <Amount
                value={Math.abs(status.totals.remaining)}
                size="ml"
                tone={over ? 'danger' : undefined}
              />
            </dd>
          </div>
        </dl>
        <div className="mt-6">
          <BudgetMeter
            label={t.spentOf(monthLabel(month))}
            spent={status.totals.spent}
            limit={status.totals.limit}
          />
        </div>
        {status.isCurrent && forecast > 0 ? (
          <ForecastNote
            spent={status.totals.spent}
            forecast={forecast}
            limit={status.totals.limit}
          />
        ) : null}
      </Card>

      <Card aria-labelledby="donut-title">
        <h2
          id="donut-title"
          className="display text-[17px] font-semibold text-ink"
        >
          {t.whereItWent}
        </h2>
        <p className="text-[13px] text-muted">{t.whereItWentHint}</p>
        <div className="mt-4">
          {donut.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted">
              {t.noExpenses}
            </p>
          ) : (
            <SpendingDonut
              label={t.donutLabel(monthLabel(month))}
              items={donut}
              size={184}
            />
          )}
        </div>
      </Card>
    </div>
  )
}

function ForecastNote({
  spent,
  forecast,
  limit,
}: {
  spent: number
  forecast: number
  limit: number
}) {
  const { money, profile } = useApp()
  const t = useT(messages).summary
  const projected = ceilMajor(spent + forecast, profile.currency)
  const over = projected > limit
  return (
    <p
      className={cx(
        'mt-3 text-[13px]',
        over ? 'font-medium text-warn' : 'text-muted',
      )}
    >
      {t.forecast(money(projected))}
      {over ? t.forecastOver(money(projected - limit)) : '.'}
    </p>
  )
}

/* ----------------------------------------------------------------- rows */

function BudgetRow({
  line: l,
  month,
  isCurrent,
  from,
  to,
}: {
  line: Line
  month: string
  isCurrent: boolean
  from: string
  to: string
}) {
  const { money, profile } = useApp()
  const t = useT(messages).row
  const c = useT(common)
  const set = useAction(api.budgets.set)
  const remove = useAction(api.budgets.remove)
  const [editing, setEditing] = useState(false)
  const [value, setValue] = useState<number | null>(l.limit)
  const id = useId()

  return (
    <li className="flex gap-3 px-3 py-4 sm:gap-4">
      <CategoryIcon name={l.categoryName} color={l.color} />
      <div className="min-w-0 flex-1">
        <BudgetMeter label={l.categoryName} spent={l.spent} limit={l.limit} />

        <div className="mt-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <p className="text-[13px] text-muted">
            {isCurrent && l.projected !== null ? (
              <span
                className={l.likelyOver ? 'font-semibold text-warn' : undefined}
              >
                {l.likelyOver
                  ? t.likelyOver(
                      money(ceilMajor(l.projected, profile.currency)),
                    )
                  : t.forecast(money(ceilMajor(l.projected, profile.currency)))}
              </span>
            ) : (
              <span>{t.limitOf(money(l.limit))}</span>
            )}
          </p>
          <div className="flex items-center gap-1">
            <Link
              to="/transacciones"
              search={{
                desde: from,
                hasta: to,
                categoria: l.categoryId,
                tipo: 'expense',
              }}
              className={cx(linkClass, 'text-[13px]')}
            >
              {t.seeExpenses}
            </Link>
            <ActionMenu
              label={t.options(l.categoryName)}
              items={[
                {
                  label: t.editLimit,
                  icon: <Pencil className="size-4" />,
                  onSelect: () => {
                    setValue(l.limit)
                    setEditing(true)
                  },
                },
                {
                  label: t.remove,
                  icon: <Trash2 className="size-4" />,
                  destructive: true,
                  onSelect: () =>
                    void remove.run({ id: l.budgetId }, t.removed),
                },
              ]}
            />
          </div>
        </div>

        {editing ? (
          <form
            className="mt-3 flex flex-wrap items-start gap-x-2 rounded-2xl bg-paper p-3 pb-1"
            onSubmit={async (e) => {
              e.preventDefault()
              if (value === null) return
              if (
                await set.attempt(
                  { month, categoryId: l.categoryId, limit: value },
                  t.updated,
                )
              )
                setEditing(false)
            }}
          >
            <div className="min-w-44 flex-1">
              <MoneyField
                id={id}
                label={t.newLimitFor(l.categoryName)}
                value={value}
                onChange={setValue}
              />
            </div>
            <div className="mb-3 flex gap-2 sm:mt-[calc(var(--text-sm)*var(--leading-body)+var(--space-2))]">
              <Button type="submit" variant="primary" loading={set.pending}>
                {c.save}
              </Button>
              <Button
                type="button"
                variant="ghost"
                onClick={() => setEditing(false)}
              >
                {c.cancel}
              </Button>
            </div>
          </form>
        ) : null}
      </div>
    </li>
  )
}

/* ------------------------------------------------------------------ add */

function AddBudget({
  month,
  used,
  categories,
}: {
  month: string
  used: Set<string>
  categories: Array<{ _id: Id<'categories'>; name: string; kind: string }>
}) {
  const t = useT(messages).add
  const cm = useT(common)
  const set = useAction(api.budgets.set)
  const available = categories.filter(
    (c) => c.kind === 'expense' && !used.has(c._id),
  )
  const [categoryId, setCategoryId] = useState('')
  const [limit, setLimit] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)
  const uid = useId()
  if (available.length === 0) return null
  return (
    <Section id={`${uid}-title`} title={t.title} className="mt-10">
      <Card>
        <form
          noValidate
          className="grid grid-cols-1 items-start gap-x-4 gap-y-2 sm:grid-cols-[1fr_1fr_auto]"
          onSubmit={async (e) => {
            e.preventDefault()
            const cat = categoryId || available[0]._id
            if (!limit) return setError(t.limitRequired)
            setError(null)
            const ok = await set.attempt(
              { month, categoryId: cat as Id<'categories'>, limit },
              t.added,
            )
            if (ok) {
              setLimit(null)
              setCategoryId('')
            }
          }}
        >
          <Field label={t.category} htmlFor={`${uid}-c`}>
            <Select
              id={`${uid}-c`}
              value={categoryId || available[0]._id}
              onChange={(e) => setCategoryId(e.target.value)}
            >
              {available.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.name}
                </option>
              ))}
            </Select>
          </Field>
          <MoneyField
            id={`${uid}-l`}
            label={t.monthlyLimit}
            value={limit}
            onChange={setLimit}
            error={error}
          />
          <Button
            type="submit"
            variant="primary"
            loading={set.pending}
            className="sm:mt-[calc(var(--text-sm)*var(--leading-body)+var(--space-2))]"
          >
            {cm.add}
          </Button>
        </form>
      </Card>
    </Section>
  )
}
