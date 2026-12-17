import { getRouteApi } from '@tanstack/react-router'
import { usePaginatedQuery, useQuery } from 'convex/react'
import { useEffect, useId, useMemo, useState } from 'react'
import {
  ChevronDown,
  Plus,
  ReceiptText,
  Repeat,
  SlidersHorizontal,
  Trash2,
  X,
} from 'lucide-react'
import { api } from '@convex/_generated/api'
import { addDays, periodContext } from '@convex/lib/dates'
import { useAction, useApp } from '~/lib/app'
import { EmptyState, SkeletonRows } from '~/components/states'
import { Amount, CategoryIcon, MoneyField } from '~/components/finance'
import { common, useFormat, useT } from '~/i18n'
import { Switch as ArcSwitch } from '~/components/arc/switch/switch'
import {
  ActionMenu,
  Badge,
  Button,
  Card,
  Checkbox,
  ConfirmMorph,
  DateField,
  Dialog,
  Field,
  FilterChips,
  Input,
  PageHeader,
  SearchBox,
  Section,
  Select,
  Tabs,
  cx,
  linkClass,
} from '~/components/ui'
import { messages } from './messages'
import type { Id } from '@convex/_generated/dataModel'

const route = getRouteApi('/_app/transacciones')

export function TransactionsPage() {
  const search = route.useSearch()
  const navigate = route.useNavigate()
  const { openTransaction } = useApp()
  const t = useT(messages).page
  const view = search.vista ?? 'movimientos'
  return (
    <>
      <PageHeader
        title={t.title}
        subtitle={t.subtitle}
        action={
          <Button
            variant="primary"
            className="hidden lg:inline-flex"
            onClick={() => openTransaction()}
          >
            <Plus className="size-4" aria-hidden /> {t.newTx}
          </Button>
        }
      />
      <div className="mb-6">
        <Tabs
          label={t.viewLabel}
          value={view}
          onChange={(v) =>
            void navigate({
              search: (s) => ({
                ...s,
                vista: v === 'recurrentes' ? 'recurrentes' : undefined,
              }),
            })
          }
          options={[
            { value: 'movimientos', label: t.history },
            { value: 'recurrentes', label: t.recurring },
          ]}
        />
      </div>
      {view === 'recurrentes' ? <RecurringView /> : <MovementsView />}
    </>
  )
}

/* ------------------------------------------------------------ movements */

type Row = {
  _id: Id<'transactions'>
  type: 'income' | 'expense' | 'transfer'
  amount: number
  date: string
  note: string | null
  accountName: string
  categoryName: string | null
  categoryColor: string | null
  transferSide: 'in' | 'out' | null
  counterpart: { accountName: string } | null
  recurringId: string | null
}

function MovementsView() {
  const search = route.useSearch()
  const navigate = route.useNavigate()
  const { today, openTransaction } = useApp()
  const t = useT(messages).list
  const w = useT(common)
  const f = useFormat()
  const typeOptions = [
    { value: 'expense' as const, label: w.expenses },
    { value: 'income' as const, label: w.incomes },
    { value: 'transfer' as const, label: t.transfers },
  ]
  const accounts = useQuery(api.accounts.list, { includeArchived: true })
  const categories = useQuery(api.categories.list, { includeArchived: true })
  const [text, setText] = useState(search.q ?? '')
  const [deleting, setDeleting] = useState<Row | null>(null)
  const uid = useId()

  useEffect(() => setText(search.q ?? ''), [search.q])
  useEffect(() => {
    const timer = setTimeout(() => {
      if ((search.q ?? '') !== text)
        void navigate({
          search: (s) => ({ ...s, q: text || undefined }),
          replace: true,
        })
    }, 300)
    return () => clearTimeout(timer)
  }, [text])

  const setFilter = (patch: Partial<ReturnType<typeof route.useSearch>>) =>
    void navigate({ search: (s) => ({ ...s, ...patch, id: undefined }) })

  const filters = {
    from: search.desde,
    to: search.hasta,
    type: search.tipo,
    accountId: (search.cuenta as Id<'accounts'>) || undefined,
    categoryId: (search.categoria as Id<'categories'>) || undefined,
    search: search.q,
  }
  const { results, status, loadMore } = usePaginatedQuery(
    api.transactions.list,
    filters,
    { initialNumItems: 30 },
  )
  const highlighted = useQuery(
    api.transactions.get,
    search.id ? { id: search.id as Id<'transactions'> } : 'skip',
  )

  const periods = periodContext(today)
  const quick = [
    {
      value: 'this',
      label: t.thisMonth,
      from: periods.thisMonth.from,
      to: periods.thisMonth.to,
    },
    {
      value: 'last',
      label: t.lastMonth,
      from: periods.lastMonth.from,
      to: periods.lastMonth.to,
    },
    {
      value: '30',
      label: t.last30,
      from: periods.last30Days.from,
      to: periods.last30Days.to,
    },
  ]
  const activeQuick =
    quick.find((p) => search.desde === p.from && search.hasta === p.to)
      ?.value ?? null
  const activeCount = [
    search.desde,
    search.hasta,
    search.tipo,
    search.categoria,
    search.cuenta,
    search.q,
  ].filter(Boolean).length
  const moreCount = [
    !activeQuick && (search.desde || search.hasta),
    search.categoria,
    search.cuenta,
  ].filter(Boolean).length
  const [moreOpen, setMoreOpen] = useState(moreCount > 0)

  const totals = results.reduce(
    (acc, r) => {
      if (r.type === 'income') acc.income += r.amount
      if (r.type === 'expense') acc.expense += r.amount
      return acc
    },
    { income: 0, expense: 0 },
  )

  const totalNet = totals.income - totals.expense
  const partial = status === 'CanLoadMore' || status === 'LoadingMore'
  function clearFilters() {
    setText('')
    void navigate({ search: {} })
  }

  // Newest day first; search results (ranked by relevance) are regrouped by date too.
  const days = useMemo(() => {
    const map = new Map<string, Array<Row>>()
    for (const r of results) {
      const list = map.get(r.date)
      if (list) list.push(r)
      else map.set(r.date, [r])
    }
    return [...map.entries()].sort((a, b) => b[0].localeCompare(a[0]))
  }, [results])

  return (
    <>
      {search.id ? (
        <Card
          className="mb-6 border-brand/40 bg-brand-soft/50"
          aria-live="polite"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <p className="text-[13px] font-semibold text-brand-strong">
                {t.linked}
              </p>
              {highlighted === undefined ? (
                <p className="mt-1 text-sm text-muted">{w.loading}</p>
              ) : highlighted === null ? (
                <p className="mt-1 text-sm">{t.linkedMissing}</p>
              ) : (
                <div className="mt-2 flex items-center gap-3">
                  <CategoryIcon
                    name={highlighted.categoryName}
                    color={highlighted.categoryColor}
                    flow={highlighted.type}
                  />
                  <TxText t={highlighted} />
                </div>
              )}
            </div>
            <div className="flex shrink-0 gap-1">
              {highlighted ? (
                <Button
                  size="sm"
                  onClick={() => openTransaction({ id: highlighted._id })}
                >
                  {w.edit}
                </Button>
              ) : null}
              <Button
                size="sm"
                variant="ghost"
                aria-label={w.close}
                onClick={() => setFilter({})}
              >
                <X className="size-4" />
              </Button>
            </div>
          </div>
        </Card>
      ) : null}

      <div className="mb-6 flex flex-col gap-4">
        <SearchBox
          label={t.searchLabel}
          hideLabel
          placeholder={t.searchPlaceholder}
          value={text}
          onChange={setText}
        />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <FilterChips
            label={t.typeLabel}
            options={typeOptions}
            value={search.tipo ?? null}
            onChange={(v) => setFilter({ tipo: v ?? undefined })}
          />
          <div className="flex items-center gap-3">
            {activeCount ? (
              <button
                type="button"
                onClick={clearFilters}
                className={cx(linkClass, 'text-sm')}
              >
                {t.clearFilters}
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => setMoreOpen((o) => !o)}
              aria-expanded={moreOpen}
              aria-controls={`${uid}-more`}
              className="inline-flex items-center gap-2 rounded-full bg-surface px-3.5 py-2 text-sm font-medium text-ink ring-1 ring-line hover:ring-line-strong"
            >
              <SlidersHorizontal className="size-4 text-muted" aria-hidden />
              {t.moreFilters}
              {moreCount ? (
                <span className="rounded-full bg-brand px-1.5 text-[12px] font-semibold text-white">
                  {moreCount}
                </span>
              ) : null}
              <ChevronDown
                className={cx(
                  'size-4 text-muted transition-transform',
                  moreOpen && 'rotate-180',
                )}
                aria-hidden
              />
            </button>
          </div>
        </div>

        <FilterChips
          label={t.period}
          options={quick.map((p) => ({ value: p.value, label: p.label }))}
          value={activeQuick}
          onChange={(v) => {
            const p = quick.find((x) => x.value === v)
            setFilter(
              p
                ? { desde: p.from, hasta: p.to }
                : { desde: undefined, hasta: undefined },
            )
          }}
        />
        {moreOpen ? (
          <Card id={`${uid}-more`} className="flex flex-col gap-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={t.account} htmlFor={`${uid}-acc`}>
                <Select
                  id={`${uid}-acc`}
                  value={search.cuenta ?? ''}
                  onChange={(e) =>
                    setFilter({ cuenta: e.target.value || undefined })
                  }
                >
                  <option value="">{t.allAccounts}</option>
                  {accounts?.accounts.map((a) => (
                    <option key={a._id} value={a._id}>
                      {a.name}
                      {a.archived ? t.archived : ''}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label={t.category} htmlFor={`${uid}-cat`}>
                <Select
                  id={`${uid}-cat`}
                  value={search.categoria ?? ''}
                  onChange={(e) =>
                    setFilter({ categoria: e.target.value || undefined })
                  }
                >
                  <option value="">{t.allCategories}</option>
                  {categories?.map((c) => (
                    <option key={c._id} value={c._id}>
                      {c.name}
                    </option>
                  ))}
                </Select>
              </Field>
              <DateField
                label={t.from}
                value={search.desde ?? null}
                max={search.hasta}
                onChange={(iso) => setFilter({ desde: iso ?? undefined })}
              />
              <DateField
                label={t.to}
                value={search.hasta ?? null}
                min={search.desde}
                onChange={(iso) => setFilter({ hasta: iso ?? undefined })}
              />
            </div>
          </Card>
        ) : null}
      </div>

      {status === 'LoadingFirstPage' ? (
        <Card>
          <SkeletonRows rows={6} />
        </Card>
      ) : results.length === 0 && !partial ? (
        <EmptyState
          icon={<ReceiptText className="size-8" />}
          title={activeCount ? t.emptyFilteredTitle : t.emptyTitle}
          action={
            activeCount ? (
              <Button onClick={clearFilters}>{t.clearFilters}</Button>
            ) : (
              <Button variant="primary" onClick={() => openTransaction()}>
                {t.emptyAction}
              </Button>
            )
          }
        >
          {activeCount ? t.emptyFilteredBody : t.emptyBody}
        </EmptyState>
      ) : (
        <>
          <dl className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
            <div className="col-span-2 flex flex-wrap items-center justify-between gap-1 rounded-[var(--radius-panel)] border border-brand/20 bg-brand-soft/50 px-4 py-3 sm:col-span-1 sm:block">
              <dt className="text-[13px] text-brand-strong">{t.net}</dt>
              <dd>
                <Amount
                  value={Math.abs(totalNet)}
                  flow={
                    totalNet > 0
                      ? 'income'
                      : totalNet < 0
                        ? 'expense'
                        : 'neutral'
                  }
                  size="md"
                  className="sm:text-[19px]"
                />
              </dd>
            </div>
            <div className="rounded-[var(--radius-panel)] border border-line bg-surface px-4 py-3">
              <dt className="text-[13px] text-muted">{t.totalIn}</dt>
              <dd>
                <Amount
                  value={totals.income}
                  flow="income"
                  size="md"
                  className="sm:text-[19px]"
                />
              </dd>
            </div>
            <div className="rounded-[var(--radius-panel)] border border-line bg-surface px-4 py-3">
              <dt className="text-[13px] text-muted">{t.totalOut}</dt>
              <dd>
                <Amount
                  value={totals.expense}
                  flow="expense"
                  size="md"
                  className="sm:text-[19px]"
                />
              </dd>
            </div>
          </dl>
          <p role="status" className="-mt-3 mb-6 px-1 text-[13px] text-muted">
            {t.summary(
              results.length,
              partial,
              search.desde || search.hasta
                ? {
                    from: search.desde ? f.dateLabel(search.desde) : null,
                    to: search.hasta ? f.dateLabel(search.hasta) : null,
                  }
                : null,
            )}
          </p>

          <div className="flex flex-col gap-7">
            {days.map(([date, rows]) => {
              const net = rows.reduce(
                (n, r) =>
                  n +
                  (r.type === 'income'
                    ? r.amount
                    : r.type === 'expense'
                      ? -r.amount
                      : 0),
                0,
              )
              return (
                <section key={date} aria-labelledby={`${uid}-d-${date}`}>
                  <div className="mb-2 flex items-baseline justify-between gap-3 px-1">
                    <h2
                      id={`${uid}-d-${date}`}
                      className="display text-[16px] font-semibold text-ink"
                    >
                      {f.dayHeading(date, today)}
                    </h2>
                    {net !== 0 ? (
                      <Amount
                        value={Math.abs(net)}
                        flow={net > 0 ? 'income' : 'expense'}
                        size="sm"
                        className={net < 0 ? 'text-muted' : ''}
                      />
                    ) : null}
                  </div>
                  <Card className="!p-2 sm:!p-2">
                    <ul>
                      {rows.map((r) => (
                        <li
                          key={r._id}
                          className={cx(
                            'flex items-center gap-1 rounded-2xl pr-1',
                            search.id === r._id && 'bg-brand-soft/60',
                          )}
                        >
                          <button
                            type="button"
                            onClick={() => openTransaction({ id: r._id })}
                            className="flex min-w-0 flex-1 items-center gap-3 rounded-2xl px-3 py-3 text-left transition-colors hover:bg-paper"
                            aria-label={t.editRow(
                              r.type,
                              r.categoryName,
                              f.dateLabel(r.date),
                            )}
                          >
                            <CategoryIcon
                              name={r.categoryName}
                              color={r.categoryColor}
                              flow={r.type}
                            />
                            <TxText t={r} />
                          </button>
                          {/* Phones edit and delete from the sheet a tap opens; the menu would only squeeze the row. */}
                          <div className="hidden sm:block">
                            <ActionMenu
                              label={t.rowOptions}
                              items={[
                                {
                                  label: w.edit,
                                  onSelect: () =>
                                    openTransaction({ id: r._id }),
                                },
                                {
                                  label: w.delete,
                                  destructive: true,
                                  separatorBefore: true,
                                  icon: <Trash2 className="size-4" />,
                                  onSelect: () => setDeleting(r),
                                },
                              ]}
                            />
                          </div>
                        </li>
                      ))}
                    </ul>
                  </Card>
                </section>
              )
            })}
          </div>

          {partial ? (
            <div className="mt-6 text-center">
              <Button
                loading={status === 'LoadingMore'}
                onClick={() => loadMore(30)}
              >
                {t.loadMore}
              </Button>
            </div>
          ) : null}
        </>
      )}

      <DeleteDialog row={deleting} onClose={() => setDeleting(null)} />
    </>
  )
}

/** Title, sub line and signed amount of one movement. */
function TxText({ t }: { t: Row }) {
  const m = useT(messages).tx
  const w = useT(common)
  const title =
    t.type === 'transfer'
      ? t.transferSide === 'in'
        ? m.transferFrom(t.counterpart?.accountName ?? null)
        : m.transferTo(t.counterpart?.accountName ?? null)
      : t.note || t.categoryName || (t.type === 'income' ? w.income : w.expense)
  const sub = [
    t.type !== 'transfer' && t.note ? t.categoryName : null,
    t.accountName,
    t.recurringId ? m.recurring : null,
  ]
    .filter(Boolean)
    .join(', ')
  return (
    <span className="flex min-w-0 flex-1 items-center justify-between gap-3">
      <span className="min-w-0">
        <span className="block truncate text-[15px] font-medium text-ink">
          {title}
        </span>
        <span className="block truncate text-[13px] text-muted">{sub}</span>
      </span>
      {t.type === 'transfer' ? (
        <Amount value={t.amount} tone="muted" />
      ) : (
        <Amount value={t.amount} flow={t.type} />
      )}
    </span>
  )
}

function DeleteDialog({
  row,
  onClose,
}: {
  row: Row | null
  onClose: () => void
}) {
  const { today } = useApp()
  const t = useT(messages).del
  const w = useT(common)
  const f = useFormat()
  const remove = useAction(api.transactions.remove)
  return (
    <Dialog
      open={row !== null}
      onClose={onClose}
      title={t.title}
      description={t.description}
    >
      {row ? (
        <div className="flex flex-col gap-5">
          <div className="flex items-center gap-3 rounded-2xl bg-paper px-3 py-3">
            <CategoryIcon
              name={row.categoryName}
              color={row.categoryColor}
              flow={row.type}
            />
            <TxText t={row} />
          </div>
          <p className="-mt-2 px-1 text-[13px] text-muted">
            {f.relativeDay(row.date, today)}
          </p>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={onClose}>
              {w.cancel}
            </Button>
            <Button
              variant="danger"
              loading={remove.pending}
              onClick={async () => {
                if (await remove.attempt({ id: row._id }, t.done)) onClose()
              }}
            >
              {w.delete}
            </Button>
          </div>
        </div>
      ) : null}
    </Dialog>
  )
}

/* ------------------------------------------------------------ recurring */

type RecurringItem = {
  _id: Id<'recurring'>
  name: string
  type: 'income' | 'expense'
  amount: number
  accountId: Id<'accounts'>
  categoryId?: Id<'categories'>
  frequency: 'weekly' | 'monthly' | 'yearly'
  nextDate: string
  active: boolean
}

function RecurringView() {
  const { today } = useApp()
  const m = useT(messages)
  const t = m.rec
  const w = useT(common)
  const f = useFormat()
  /** Lower-cases "Hoy"/"Today"-style words so they read inside a sentence; dates stay as they are. */
  const whenInline = (date: string) => {
    const rel = f.relativeDay(date, today)
    return date === today ||
      date === addDays(today, -1) ||
      date === addDays(today, 1)
      ? rel.toLowerCase()
      : rel
  }
  const items = useQuery(api.recurring.list, {})
  const upcoming = useQuery(api.recurring.upcoming, { days: 45 })
  const categories = useQuery(api.categories.list, { includeArchived: true })
  const confirm = useAction(api.recurring.confirm)
  const skip = useAction(api.recurring.skip)
  const update = useAction(api.recurring.update)
  const [editing, setEditing] = useState<RecurringItem | 'new' | null>(null)
  const colorOf = (id?: string | null) =>
    (id ? categories?.find((c) => c._id === id)?.color : undefined) ?? null

  const setActive = (r: RecurringItem, active: boolean) =>
    void update.run(
      {
        id: r._id,
        active,
        input: {
          name: r.name,
          type: r.type,
          amount: r.amount,
          accountId: r.accountId,
          categoryId: r.categoryId,
          frequency: r.frequency,
          nextDate: r.nextDate,
        },
      },
      active ? t.resumed(r.name) : t.paused(r.name),
    )

  return (
    <div className="grid gap-x-5 gap-y-10 lg:grid-cols-[1.4fr_1fr]">
      <Section
        id="rec-title"
        title={t.title}
        action={
          <Button size="sm" variant="primary" onClick={() => setEditing('new')}>
            <Plus className="size-4" aria-hidden /> {t.new}
          </Button>
        }
      >
        {items === undefined ? (
          <Card>
            <SkeletonRows />
          </Card>
        ) : items.length === 0 ? (
          <EmptyState
            icon={<Repeat className="size-7" />}
            title={t.emptyTitle}
            action={
              <Button variant="primary" onClick={() => setEditing('new')}>
                {t.emptyAction}
              </Button>
            }
          >
            {t.emptyBody}
          </EmptyState>
        ) : (
          <Card className="!p-2 sm:!p-2">
            <ul>
              {items.map((r) => (
                <li
                  key={r._id}
                  className="flex items-center gap-2 rounded-2xl px-3 py-3"
                >
                  <CategoryIcon
                    name={r.categoryName ?? r.name}
                    color={colorOf(r.categoryId)}
                    flow={r.type}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-2 truncate text-[15px] font-medium text-ink">
                      <span className="truncate">{r.name}</span>
                      {!r.active ? <Badge>{t.pausedBadge}</Badge> : null}
                    </p>
                    <p className="truncate text-[13px] text-muted">
                      {t.next(m.freq[r.frequency], whenInline(r.nextDate))}
                    </p>
                    <p className="truncate text-[13px] text-muted">
                      {[r.accountName, r.categoryName]
                        .filter(Boolean)
                        .join(', ')}
                    </p>
                  </div>
                  <div className="flex flex-col items-end gap-1.5">
                    <Amount
                      value={r.amount}
                      flow={r.type}
                      className={r.active ? '' : 'opacity-60'}
                    />
                    <ArcSwitch
                      aria-label={t.activeLabel(r.name)}
                      checked={r.active}
                      disabled={update.pending}
                      onCheckedChange={(v) => setActive(r, v)}
                    />
                  </div>
                  <ActionMenu
                    label={t.options(r.name)}
                    items={[
                      { label: w.edit, onSelect: () => setEditing(r) },
                      {
                        label: r.active ? t.pause : t.resume,
                        onSelect: () => setActive(r, !r.active),
                      },
                    ]}
                  />
                </li>
              ))}
            </ul>
          </Card>
        )}
      </Section>

      <Section id="next-title" title={t.upcomingTitle}>
        <p className="-mt-1 mb-3 px-1 text-[13px] text-muted">
          {t.upcomingNote}
        </p>
        <Card className="!p-2 sm:!p-2">
          {upcoming === undefined ? (
            <div className="p-4">
              <SkeletonRows />
            </div>
          ) : upcoming.length === 0 ? (
            <p className="px-4 py-6 text-sm text-muted">{t.upcomingEmpty}</p>
          ) : (
            <ul>
              {upcoming.map((u, i) => {
                const isNext =
                  upcoming.findIndex((x) => x.recurringId === u.recurringId) ===
                  i
                return (
                  <li
                    key={u.recurringId + u.date}
                    className="rounded-2xl px-3 py-3"
                  >
                    <div className="flex items-center gap-3">
                      <CategoryIcon
                        name={u.categoryName ?? u.name}
                        color={colorOf(u.categoryId)}
                        flow={u.type}
                        size="sm"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[15px] font-medium text-ink">
                          {u.name}
                        </p>
                        <p
                          className={cx(
                            'text-[13px]',
                            u.overdue
                              ? 'font-semibold text-danger'
                              : 'text-muted',
                          )}
                        >
                          {u.overdue
                            ? t.overdue(whenInline(u.date))
                            : f.relativeDay(u.date, today)}
                        </p>
                      </div>
                      <Amount value={u.amount} flow={u.type} size="sm" />
                    </div>
                    {isNext ? (
                      <div className="mt-2 flex gap-2 pl-11">
                        <Button
                          size="sm"
                          loading={confirm.pending}
                          onClick={() =>
                            void confirm.run({ id: u.recurringId }, t.confirmed)
                          }
                        >
                          {t.confirm}
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          loading={skip.pending}
                          onClick={() =>
                            void skip.run({ id: u.recurringId }, t.skipped)
                          }
                        >
                          {t.skip}
                        </Button>
                      </div>
                    ) : null}
                  </li>
                )
              })}
            </ul>
          )}
        </Card>
      </Section>

      <RecurringDialog item={editing} onClose={() => setEditing(null)} />
    </div>
  )
}

function RecurringDialog({
  item,
  onClose,
}: {
  item: null | 'new' | RecurringItem
  onClose: () => void
}) {
  const { profile, today } = useApp()
  const m = useT(messages)
  const t = m.recDialog
  const w = useT(common)
  const accounts = useQuery(api.accounts.list, {})
  const categories = useQuery(api.categories.list, {})
  const create = useAction(api.recurring.create)
  const update = useAction(api.recurring.update)
  const remove = useAction(api.recurring.remove)
  const existing = item && item !== 'new' ? item : null
  const [form, setForm] = useState({
    name: '',
    type: 'expense' as 'income' | 'expense',
    amount: null as number | null,
    accountId: '',
    categoryId: '',
    frequency: 'monthly' as 'weekly' | 'monthly' | 'yearly',
    nextDate: today,
    active: true,
  })
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    if (!item) return
    setError(null)
    setForm(
      existing
        ? {
            name: existing.name,
            type: existing.type,
            amount: existing.amount,
            accountId: existing.accountId,
            categoryId: existing.categoryId ?? '',
            frequency: existing.frequency,
            nextDate: existing.nextDate,
            active: existing.active,
          }
        : {
            name: '',
            type: 'expense',
            amount: null,
            accountId: accounts?.accounts[0]?._id ?? '',
            categoryId: '',
            frequency: 'monthly',
            nextDate: today,
            active: true,
          },
    )
  }, [item])
  const uid = useId()
  const set = <TKey extends keyof typeof form>(
    k: TKey,
    v: (typeof form)[TKey],
  ) => setForm((f) => ({ ...f, [k]: v }))

  return (
    <Dialog
      open={item !== null}
      onClose={onClose}
      title={existing ? t.editTitle : t.newTitle}
      description={t.description}
    >
      <form
        noValidate
        className="flex flex-col gap-5"
        onSubmit={async (e) => {
          e.preventDefault()
          if (!form.name.trim()) return setError(t.errName)
          if (!form.amount || form.amount <= 0) return setError(t.errAmount)
          if (!form.accountId) return setError(t.errAccount)
          if (!form.nextDate) return setError(t.errNextDate)
          const input = {
            name: form.name,
            type: form.type,
            amount: form.amount,
            accountId: form.accountId as Id<'accounts'>,
            categoryId: (form.categoryId || undefined) as
              Id<'categories'> | undefined,
            frequency: form.frequency,
            nextDate: form.nextDate,
          }
          const ok = existing
            ? await update.attempt(
                { id: existing._id, input, active: form.active },
                t.updated,
              )
            : await create.attempt({ input }, t.created)
          if (ok) onClose()
        }}
      >
        <Tabs
          label={t.typeLabel}
          value={form.type}
          onChange={(v) => setForm((f) => ({ ...f, type: v, categoryId: '' }))}
          options={[
            { value: 'expense', label: t.payment },
            { value: 'income', label: w.income },
          ]}
        />
        <Field label={t.name} htmlFor={`${uid}-n`}>
          <Input
            id={`${uid}-n`}
            value={form.name}
            onChange={(e) => set('name', e.target.value)}
            placeholder={
              form.type === 'income'
                ? t.namePlaceholderIncome
                : t.namePlaceholderExpense
            }
          />
        </Field>
        <MoneyField
          label={t.amount}
          value={form.amount}
          onChange={(v) => set('amount', v)}
          currency={profile.currency}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t.frequency} htmlFor={`${uid}-f`}>
            <Select
              id={`${uid}-f`}
              value={form.frequency}
              onChange={(e) =>
                set('frequency', e.target.value as typeof form.frequency)
              }
            >
              <option value="monthly">{m.freq.monthly}</option>
              <option value="weekly">{m.freq.weekly}</option>
              <option value="yearly">{m.freq.yearly}</option>
            </Select>
          </Field>
          <DateField
            label={t.nextDate}
            value={form.nextDate || null}
            onChange={(iso) => set('nextDate', iso ?? '')}
          />
          <Field label={t.account} htmlFor={`${uid}-acc`}>
            <Select
              id={`${uid}-acc`}
              value={form.accountId}
              onChange={(e) => set('accountId', e.target.value)}
            >
              {accounts?.accounts.map((a) => (
                <option key={a._id} value={a._id}>
                  {a.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label={t.category} htmlFor={`${uid}-c`}>
            <Select
              id={`${uid}-c`}
              value={form.categoryId}
              onChange={(e) => set('categoryId', e.target.value)}
            >
              <option value="">{w.noCategory}</option>
              {categories
                ?.filter((c) => c.kind === form.type)
                .map((c) => (
                  <option key={c._id} value={c._id}>
                    {c.name}
                  </option>
                ))}
            </Select>
          </Field>
        </div>
        <p className="-mt-2 text-[13px] text-muted">{t.budgetNote}</p>
        {existing ? (
          <Checkbox
            label={t.active}
            checked={form.active}
            onChange={(v) => set('active', v)}
          />
        ) : null}
        {error ? (
          <p role="alert" className="text-sm font-semibold text-danger">
            {error}
          </p>
        ) : null}
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
          {existing ? (
            <ConfirmMorph
              label={w.delete}
              icon={<Trash2 className="size-4" aria-hidden />}
              prompt={t.deletePrompt(existing.name)}
              confirmLabel={w.delete}
              onConfirm={async () => {
                if (await remove.attempt({ id: existing._id }, t.deleted))
                  onClose()
                else throw new Error('remove failed')
              }}
            />
          ) : (
            <span className="hidden sm:block" />
          )}
          <Button
            type="submit"
            variant="primary"
            loading={create.pending || update.pending}
            className="w-full sm:w-auto"
          >
            {w.save}
          </Button>
        </div>
      </form>
    </Dialog>
  )
}
