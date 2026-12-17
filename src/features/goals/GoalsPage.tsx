import { getRouteApi } from '@tanstack/react-router'
import { useQuery } from 'convex/react'
import { useEffect, useId, useRef, useState } from 'react'
import {
  History,
  Lock,
  Pencil,
  Plus,
  ShieldCheck,
  Target,
  Trash2,
  Unlock,
} from 'lucide-react'
import { api } from '@convex/_generated/api'
import { useAction, useApp } from '~/lib/app'
import { EmptyState, SkeletonRows } from '~/components/states'
import { Amount, MoneyField, ceilMajor, goalIcon } from '~/components/finance'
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
  Input,
  PageHeader,
  Progress,
  Section,
  Select,
  cx,
} from '~/components/ui'
import { common, useFormat, useT } from '~/i18n'
import { messages } from './messages'

const route = getRouteApi('/_app/metas')

type Goal = NonNullable<
  ReturnType<typeof useQuery<typeof api.goals.list>>
>[number]

export function GoalsPage() {
  const goals = useQuery(api.goals.list, {})
  const accounts = useQuery(api.accounts.list, {})
  const selected = route.useSearch().meta
  const navigate = route.useNavigate()
  const [editing, setEditing] = useState<Goal | 'new' | 'emergency' | null>(
    null,
  )
  const [moving, setMoving] = useState<{
    goal: Goal
    mode: 'reserve' | 'release'
  } | null>(null)
  const t = useT(messages).page
  const hasEmergency = goals?.some((g) => g.isEmergencyFund)
  // The emergency fund leads: it protects every other goal.
  const ordered = goals
    ? [
        ...goals.filter((g) => g.isEmergencyFund),
        ...goals.filter((g) => !g.isEmergencyFund),
      ]
    : []

  return (
    <>
      <PageHeader
        title={t.title}
        subtitle={t.subtitle}
        action={
          <Button variant="primary" onClick={() => setEditing('new')}>
            <Plus className="size-4" aria-hidden /> {t.newGoal}
          </Button>
        }
      />

      {accounts ? (
        <Card className="mb-10">
          <dl className="grid gap-4 sm:grid-cols-3">
            <div>
              <dt className="text-[13px] text-muted">{t.freeToSave}</dt>
              <dd>
                <Amount
                  value={accounts.totals.free}
                  size="lg"
                  tone={accounts.totals.free < 0 ? 'danger' : undefined}
                />
              </dd>
            </div>
            <div>
              <dt className="flex items-center gap-1.5 text-[13px] text-muted">
                <span className="size-2 rounded-full bg-sun" aria-hidden />{' '}
                {t.alreadyReserved}
              </dt>
              <dd>
                <Amount value={accounts.totals.reserved} size="lg" />
              </dd>
            </div>
            <div>
              <dt className="text-[13px] text-muted">{t.totalBalance}</dt>
              <dd>
                <Amount
                  value={accounts.totals.balance}
                  size="lg"
                  className="text-ink-soft"
                />
              </dd>
            </div>
          </dl>
        </Card>
      ) : null}

      {goals === undefined ? (
        <Card>
          <SkeletonRows rows={3} />
        </Card>
      ) : goals.length === 0 ? (
        <EmptyState
          icon={<Target className="size-8" />}
          title={t.emptyTitle}
          action={
            <Button variant="primary" onClick={() => setEditing('emergency')}>
              <ShieldCheck className="size-4" aria-hidden /> {t.createEmergency}
            </Button>
          }
        >
          {t.emptyBody}
        </EmptyState>
      ) : (
        <Section id="goals-title" title={t.yourGoals}>
          <div className="grid gap-4 md:grid-cols-2">
            {ordered.map((g) => (
              <GoalCard
                key={g._id}
                goal={g}
                selected={selected === g._id}
                onSelect={() =>
                  void navigate({
                    search: { meta: selected === g._id ? undefined : g._id },
                  })
                }
                onEdit={() => setEditing(g)}
                onReserve={() => setMoving({ goal: g, mode: 'reserve' })}
                onRelease={() => setMoving({ goal: g, mode: 'release' })}
              />
            ))}
            {!hasEmergency ? (
              <button
                type="button"
                onClick={() => setEditing('emergency')}
                className="flex min-h-48 flex-col items-center justify-center gap-3 rounded-[var(--radius-panel)] border border-dashed border-line-strong px-6 text-center transition-colors hover:bg-surface"
              >
                <span
                  className="flex size-12 items-center justify-center rounded-full bg-sun-soft text-sun-ink"
                  aria-hidden
                >
                  <ShieldCheck className="size-5" />
                </span>
                <span className="text-[15px] font-semibold text-ink">
                  {t.addEmergency}
                </span>
                <span className="max-w-xs text-sm text-muted">
                  {t.addEmergencyHint}
                </span>
              </button>
            ) : null}
          </div>
        </Section>
      )}

      <GoalDialog value={editing} onClose={() => setEditing(null)} />
      <MoveDialog value={moving} onClose={() => setMoving(null)} />
    </>
  )
}

/* ---------------------------------------------------------------- card */

function GoalStatus({ goal: g }: { goal: Goal }) {
  const t = useT(messages).status
  if (g.basis === 'complete') return <Badge tone="ok">{t.complete}</Badge>
  if (g.basis === 'overdue') return <Badge tone="danger">{t.overdue}</Badge>
  if (g.onTrack === true) return <Badge tone="ok">{t.onTrack}</Badge>
  if (g.onTrack === false) return <Badge tone="warn">{t.behind}</Badge>
  return null
}

function GoalCard({
  goal: g,
  selected,
  onSelect,
  onEdit,
  onReserve,
  onRelease,
}: {
  goal: Goal
  selected: boolean
  onSelect: () => void
  onEdit: () => void
  onReserve: () => void
  onRelease: () => void
}) {
  const { money, profile } = useApp()
  const t = useT(messages).card
  const { dateLabel } = useFormat()
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (selected)
      ref.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }, [selected])
  const detail = useQuery(api.goals.detail, selected ? { id: g._id } : 'skip')
  const historyId = `goal-history-${g._id}`

  return (
    <div ref={ref} className={cx(g.isEmergencyFund && 'md:col-span-2')}>
      <Card
        as="article"
        aria-labelledby={`goal-${g._id}`}
        className={cx(
          'h-full',
          g.isEmergencyFund &&
            'border-sun/50 bg-[linear-gradient(180deg,var(--color-sun-soft),var(--color-surface)_55%)]',
          selected && 'ring-2 ring-brand',
        )}
      >
        <div className="flex items-start gap-3">
          <span
            className={cx(
              'flex shrink-0 items-center justify-center rounded-full bg-sun-soft text-sun-ink',
              g.isEmergencyFund ? 'size-12 bg-sun/25' : 'size-10',
            )}
            aria-hidden
          >
            <GoalGlyph name={g.name} emergency={g.isEmergencyFund} />
          </span>
          <div className="min-w-0 flex-1">
            <h3
              id={`goal-${g._id}`}
              className="display truncate text-[18px] font-semibold text-ink"
            >
              {g.name}
            </h3>
            <div className="mt-1 flex flex-wrap gap-1.5">
              {g.isEmergencyFund && !/emergencia|emergency/i.test(g.name) ? (
                <Badge tone="brand">{t.emergencyFund}</Badge>
              ) : null}
              <GoalStatus goal={g} />
            </div>
          </div>
          <ActionMenu
            label={t.options(g.name)}
            items={[
              {
                label: t.editGoal,
                icon: <Pencil className="size-4" />,
                onSelect: onEdit,
              },
              {
                label: selected ? t.hideHistory : t.viewHistory,
                icon: <History className="size-4" />,
                onSelect: onSelect,
              },
            ]}
          />
        </div>

        <p className="mt-5 flex flex-wrap items-baseline gap-x-2">
          <Amount value={g.reserved} size="xl" />
          <span className="num text-[15px] text-muted">
            {t.of(money(g.targetAmount))}
          </span>
        </p>
        <div className="mt-3">
          <Progress
            value={g.progressPct}
            label={t.progress(g.name, Math.round(g.progressPct))}
            tone={
              g.basis === 'complete'
                ? 'ok'
                : g.onTrack === false
                  ? 'warn'
                  : 'save'
            }
          />
        </div>

        <dl
          className={cx(
            'mt-4 grid grid-cols-2 gap-x-4 gap-y-3 text-sm',
            g.isEmergencyFund && 'sm:grid-cols-3',
          )}
        >
          <div>
            <dt className="text-[13px] text-muted">{t.remaining}</dt>
            <dd>
              <Amount value={g.remaining} size="md" />
            </dd>
          </div>
          <div>
            <dt className="text-[13px] text-muted">
              {g.deadline ? t.setAsideMonthly : t.plannedContribution}
            </dt>
            <dd>
              {g.monthlyNeeded > 0 ? (
                <Amount
                  value={ceilMajor(g.monthlyNeeded, profile.currency)}
                  size="md"
                />
              ) : (
                <span className="text-muted">{t.notSet}</span>
              )}
            </dd>
          </div>
          <div
            className={cx('col-span-2', g.isEmergencyFund && 'sm:col-span-1')}
          >
            <dt className="text-[13px] text-muted">{t.deadline}</dt>
            <dd className="font-medium text-ink">
              {g.deadline ? dateLabel(g.deadline) : t.noDate}
              {g.deadline && g.monthsLeft ? (
                <span className="block text-[13px] font-normal text-muted">
                  {t.monthsLeft(g.monthsLeft)}
                </span>
              ) : null}
            </dd>
          </div>
        </dl>

        <div className="mt-5 flex flex-wrap gap-2">
          <Button
            size="sm"
            variant="primary"
            onClick={onReserve}
            disabled={g.remaining === 0}
          >
            <Lock className="size-3.5" aria-hidden /> {t.reserve}
          </Button>
          <Button size="sm" onClick={onRelease} disabled={g.reserved === 0}>
            <Unlock className="size-3.5" aria-hidden /> {t.release}
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={onSelect}
            aria-expanded={selected}
            aria-controls={selected ? historyId : undefined}
          >
            {selected ? t.hideHistory : t.history}
          </Button>
        </div>

        {selected ? (
          <div id={historyId} className="mt-5 border-t border-line pt-4">
            {detail === undefined ? (
              <SkeletonRows rows={2} />
            ) : !detail || detail.allocations.length === 0 ? (
              <p className="text-sm text-muted">{t.noMovements}</p>
            ) : (
              <div className="grid gap-5 sm:grid-cols-2">
                <div>
                  <h4 className="mb-2 text-[13px] font-semibold text-ink-soft">
                    {t.reservedByAccount}
                  </h4>
                  <ul className="space-y-1.5 text-sm">
                    {detail.holdings.map((h) => (
                      <li
                        key={h.accountId}
                        className="flex justify-between gap-2"
                      >
                        <span className="truncate text-ink">
                          {h.accountName}
                        </span>
                        <Amount value={h.held} size="sm" />
                      </li>
                    ))}
                  </ul>
                </div>
                <div>
                  <h4 className="mb-2 text-[13px] font-semibold text-ink-soft">
                    {t.movements}
                  </h4>
                  <ul className="space-y-2 text-sm">
                    {detail.allocations.map((a) => (
                      <li key={a._id} className="flex justify-between gap-2">
                        <span className="min-w-0">
                          <span className="block text-ink">
                            {a.amount > 0 ? t.reserved : t.released}
                          </span>
                          <span className="block truncate text-[13px] text-muted">
                            {dateLabel(a.date)}, {a.accountName}
                          </span>
                        </span>
                        <Amount
                          value={Math.abs(a.amount)}
                          size="sm"
                          className={
                            a.amount < 0 ? 'text-muted' : 'text-sun-ink'
                          }
                        />
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            )}
          </div>
        ) : null}
      </Card>
    </div>
  )
}

/* ------------------------------------------------------------- dialogs */

type GoalForm = {
  name: string
  target: number | null
  deadline: string
  planned: number | null
  emergency: boolean
}

function GoalDialog({
  value,
  onClose,
}: {
  value: Goal | 'new' | 'emergency' | null
  onClose: () => void
}) {
  const create = useAction(api.goals.create)
  const update = useAction(api.goals.update)
  const remove = useAction(api.goals.remove)
  const t = useT(messages).dialog
  const c = useT(common)
  const existing = value && typeof value === 'object' ? value : null
  const uid = useId()
  const [form, setForm] = useState<GoalForm>({
    name: '',
    target: null,
    deadline: '',
    planned: null,
    emergency: false,
  })
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    if (!value) return
    setError(null)
    setForm(
      existing
        ? {
            name: existing.name,
            target: existing.targetAmount,
            deadline: existing.deadline ?? '',
            planned: existing.plannedMonthly ?? null,
            emergency: existing.isEmergencyFund,
          }
        : value === 'emergency'
          ? {
              name: t.defaultEmergencyName,
              target: null,
              deadline: '',
              planned: null,
              emergency: true,
            }
          : {
              name: '',
              target: null,
              deadline: '',
              planned: null,
              emergency: false,
            },
    )
  }, [value])

  return (
    <Dialog
      open={value !== null}
      onClose={onClose}
      title={existing ? t.editTitle : t.newTitle}
    >
      <form
        noValidate
        className="flex flex-col gap-4"
        onSubmit={async (e) => {
          e.preventDefault()
          if (!form.name.trim()) return setError(t.nameRequired)
          if (!form.target) return setError(t.targetRequired)
          const args = {
            name: form.name,
            targetAmount: form.target,
            deadline: form.deadline || undefined,
            isEmergencyFund: form.emergency,
            plannedMonthly: form.planned ?? undefined,
          }
          const ok = existing
            ? await update.attempt({ id: existing._id, ...args }, t.updated)
            : await create.attempt(args, t.created)
          if (ok) onClose()
        }}
      >
        <Field label={t.name} htmlFor={`${uid}-n`}>
          <Input
            id={`${uid}-n`}
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
          />
        </Field>
        <MoneyField
          id={`${uid}-t`}
          label={t.target}
          value={form.target}
          onChange={(v) => setForm({ ...form, target: v })}
        />
        <DateField
          id={`${uid}-d`}
          label={t.deadline}
          value={form.deadline || null}
          onChange={(iso) => setForm({ ...form, deadline: iso ?? '' })}
          placeholder={t.noDate}
        />
        {!form.deadline ? (
          <MoneyField
            id={`${uid}-p`}
            label={t.planned}
            hint={t.plannedHint}
            value={form.planned}
            onChange={(v) => setForm({ ...form, planned: v })}
          />
        ) : null}
        <Checkbox
          label={t.isEmergency}
          checked={form.emergency}
          onChange={(v) => setForm({ ...form, emergency: v })}
        />
        {error ? (
          <p role="alert" className="text-sm font-semibold text-danger">
            {error}
          </p>
        ) : null}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          {existing ? (
            <ConfirmMorph
              label={t.delete}
              icon={<Trash2 className="size-4" aria-hidden />}
              prompt={t.deletePrompt}
              confirmLabel={c.delete}
              cancelLabel={c.cancel}
              pendingLabel={t.deleting}
              doneLabel={t.deletedFace}
              errorLabel={t.deleteFailed}
              retryLabel={c.retry}
              onConfirm={async () => {
                if (!(await remove.attempt({ id: existing._id }, t.deleted)))
                  throw new Error('No se pudo eliminar')
                onClose()
              }}
            />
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
      </form>
    </Dialog>
  )
}

function MoveDialog({
  value,
  onClose,
}: {
  value: { goal: Goal; mode: 'reserve' | 'release' } | null
  onClose: () => void
}) {
  const { money } = useApp()
  const t = useT(messages).move
  const accounts = useQuery(api.accounts.list, {})
  const detail = useQuery(
    api.goals.detail,
    value ? { id: value.goal._id } : 'skip',
  )
  const reserve = useAction(api.goals.reserve)
  const release = useAction(api.goals.release)
  const [accountId, setAccountId] = useState('')
  const [amount, setAmount] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)
  const uid = useId()
  const mode = value?.mode
  const options =
    mode === 'release'
      ? (detail?.holdings ?? []).map((h) => ({
          id: h.accountId,
          name: h.accountName,
          max: h.held,
        }))
      : (accounts?.accounts ?? []).map((a) => ({
          id: a._id,
          name: a.name,
          max: Math.min(Math.max(0, a.free), value?.goal.remaining ?? 0),
        }))
  useEffect(() => {
    setAmount(null)
    setError(null)
    setAccountId('')
  }, [value])
  const current: (typeof options)[number] | undefined =
    options.find((o) => o.id === accountId) ?? options.at(0)

  return (
    <Dialog
      open={value !== null}
      onClose={onClose}
      title={
        mode === 'release'
          ? t.releaseTitle(value?.goal.name ?? '')
          : t.reserveTitle(value?.goal.name ?? '')
      }
      description={
        mode === 'release' ? t.releaseDescription : t.reserveDescription
      }
    >
      {options.length === 0 ? (
        <p className="text-sm text-muted">
          {mode === 'release' ? t.nothingReserved : t.noAccounts}
        </p>
      ) : (
        <form
          noValidate
          className="flex flex-col gap-4"
          onSubmit={async (e) => {
            e.preventDefault()
            if (!amount) return setError(t.amountRequired)
            if (current && amount > current.max) {
              return setError(
                mode === 'release'
                  ? t.releaseMax(money(current.max))
                  : t.reserveMax(money(current.max)),
              )
            }
            setError(null)
            if (!value || !current) return
            const args = {
              goalId: value.goal._id,
              accountId: current.id,
              amount,
            }
            const ok =
              mode === 'release'
                ? await release.attempt(args, t.released)
                : await reserve.attempt(args, t.reserved)
            if (ok) onClose()
          }}
        >
          <Field label={t.account} htmlFor={`${uid}-a`}>
            <Select
              id={`${uid}-a`}
              value={current?.id ?? ''}
              onChange={(e) => setAccountId(e.target.value)}
            >
              {options.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name},{' '}
                  {mode === 'release' ? t.optionReserved : t.optionAvailable}{' '}
                  {money(o.max)}
                </option>
              ))}
            </Select>
          </Field>
          <div className="flex flex-col gap-2">
            <MoneyField
              size="lg"
              id={`${uid}-m`}
              label={t.amount}
              value={amount}
              onChange={setAmount}
              error={error}
              hint={current ? t.max(money(current.max)) : undefined}
            />
            {current && current.max > 0 ? (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="self-start"
                onClick={() => setAmount(current.max)}
              >
                {t.useMax}
              </Button>
            ) : null}
          </div>
          <Button
            type="submit"
            variant="primary"
            size="lg"
            loading={reserve.pending || release.pending}
          >
            {mode === 'release' ? t.release : t.reserve}
          </Button>
        </form>
      )}
    </Dialog>
  )
}

function GoalGlyph({ name, emergency }: { name: string; emergency: boolean }) {
  const Icon = goalIcon(name, emergency)
  return <Icon className={emergency ? 'size-5' : 'size-[18px]'} />
}
