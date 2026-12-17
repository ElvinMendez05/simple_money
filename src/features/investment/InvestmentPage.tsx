import { Link, getRouteApi } from '@tanstack/react-router'
import { useQuery } from 'convex/react'
import { useEffect, useId, useMemo, useState } from 'react'
import { BookmarkPlus, Wallet } from 'lucide-react'
import { api } from '@convex/_generated/api'
import { toMajor, toMinor } from '@convex/lib/money'
import { projectInvestment } from '@convex/lib/plan'
import { useAction, useApp } from '~/lib/app'
import { ProjectionChart } from '~/components/charts'
import { SkeletonRows } from '~/components/states'
import { Amount, MoneyField } from '~/components/finance'
import {
  Accordion,
  ActionMenu,
  Badge,
  Button,
  Card,
  Dialog,
  Field,
  Input,
  Notice,
  PageHeader,
  Section,
  Slider,
  Textarea,
  cx,
  linkClass,
} from '~/components/ui'
import { common, pick, useFormat, useLanguage, useT } from '~/i18n'
import { messages } from './messages'
import type { PlanLine } from '@convex/lib/plan'

const route = getRouteApi('/_app/inversion')

const YEARS = { min: 1, max: 60 }
const RETURN = { min: -20, max: 30 }

const clamp = (v: number, lo: number, hi: number) =>
  Math.min(hi, Math.max(lo, v))
/** The number part of a percentage; the catalog adds the sign ("5 %" / "5%"). */
const pctNum = (v: number) =>
  v.toLocaleString('es-DO', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })

/** A round slider step for a money range: about a hundredth of it, on a 1/2/5 grid. */
function niceStep(range: number) {
  const raw = Math.max(1, range / 100)
  const pow = 10 ** Math.floor(Math.log10(raw))
  const m = raw / pow
  return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10) * pow
}

export function InvestmentPage() {
  const t = useT(messages)
  return (
    <>
      <PageHeader title={t.page.title} subtitle={t.page.subtitle} />
      <PlanSection />
      <Simulator />
    </>
  )
}

/* ------------------------------------------------------------------ plan */

function PlanSection() {
  const { money } = useApp()
  const t = useT(messages)
  const { lang, monthLabel } = useFormat()
  const base = useQuery(api.planning.plan, {})
  const [deltas, setDeltas] = useState<{
    incomeDelta?: number
    expenseDelta?: number
  }>({})
  const whatIf = Boolean(deltas.incomeDelta || deltas.expenseDelta)
  const adjusted = useQuery(api.planning.plan, whatIf ? deltas : 'skip')
  const plan = whatIf ? (adjusted ?? base) : base

  if (plan === undefined) {
    return (
      <Card>
        <SkeletonRows rows={4} />
      </Card>
    )
  }

  const negative = plan.projectedSurplus < 0
  return (
    <>
      <section aria-labelledby="plan-h">
        <h2 id="plan-h" className="sr-only">
          {t.plan.heading(monthLabel(plan.month))}
        </h2>
        <Card className="grid gap-6 sm:p-8 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] xl:items-center">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-[15px] text-ink-soft">
                {negative ? t.plan.shortEachMonth : t.plan.canInvestEachMonth}
              </p>
              {whatIf ? <Badge tone="warn">{t.plan.whatIfBadge}</Badge> : null}
            </div>
            <p className="mt-2">
              {negative ? (
                <Amount value={-plan.shortfall} size="hero" tone="danger" />
              ) : (
                <Amount value={plan.suggestedMonthlyInvestment} size="hero" />
              )}
            </p>
            <p className="mt-3 max-w-[52ch] text-sm text-muted">
              {negative
                ? t.plan.negativeHint
                : t.plan.positiveHint(monthLabel(plan.month))}
            </p>
          </div>
          <div className="min-w-0 rounded-xl border border-line bg-paper px-5 py-4">
            <p className="flex items-center gap-2 text-[14px] text-ink-soft">
              <Wallet className="size-4 text-muted" aria-hidden />{' '}
              {t.plan.freeCash}
            </p>
            <p className="mt-1">
              <Amount
                value={plan.freeCash}
                size="lg"
                tone={plan.freeCash < 0 ? 'danger' : undefined}
              />
            </p>
            <p className="mt-1 text-[13px] text-muted">{t.plan.freeCashHint}</p>
          </div>
        </Card>
      </section>

      {plan.missing.length > 0 ? (
        <Notice tone="warn" title={t.plan.missingTitle} className="mt-4">
          <ul className="mt-1 list-disc space-y-1 pl-5">
            {plan.missing.map((m) => (
              <li key={m.es}>{pick(m, lang)}</li>
            ))}
          </ul>
          <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
            <Link to="/ajustes" className={linkClass}>
              {t.plan.setIncome}
            </Link>
            <Link
              to="/transacciones"
              search={{ vista: 'recurrentes' }}
              className={linkClass}
            >
              {t.plan.addRecurring}
            </Link>
            <Link to="/presupuestos" className={linkClass}>
              {t.plan.createBudget}
            </Link>
          </p>
        </Notice>
      ) : null}

      <div className="mt-10 grid gap-x-5 gap-y-10 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <Section id="calc-h" title={t.plan.calcTitle}>
          <Card className="!p-2 sm:!p-2">
            <dl>
              <Block
                title={t.plan.income}
                flow="income"
                total={plan.income.total}
                lines={plan.income.lines}
                empty={
                  plan.income.basis === 'override'
                    ? t.plan.incomeOverride
                    : t.plan.incomeEmpty
                }
              />
              <Block
                title={t.plan.expenses}
                flow="expense"
                total={plan.expenses.total}
                lines={plan.expenses.lines}
                empty={t.plan.expensesEmpty}
                link={{ to: '/presupuestos', label: t.plan.seeBudgets }}
              />
              <Block
                title={t.plan.savings}
                flow="expense"
                total={plan.savings.total}
                lines={plan.savings.lines}
                empty={t.plan.savingsEmpty}
                link={{ to: '/metas', label: t.plan.seeGoals }}
                save
              />
              {whatIf ? (
                <div className="flex items-center justify-between gap-3 border-t border-line px-4 py-3.5">
                  <dt className="text-[15px] text-ink-soft">
                    {t.plan.yourChanges}
                  </dt>
                  <dd className="num text-right text-[14px] text-ink-soft">
                    <span className="block">
                      {t.plan.incomeDelta}{' '}
                      {money(plan.adjustments.incomeDelta, {
                        signDisplay: 'always',
                      })}
                    </span>
                    <span className="block">
                      {t.plan.expenseDelta}{' '}
                      {money(plan.adjustments.expenseDelta, {
                        signDisplay: 'always',
                      })}
                    </span>
                  </dd>
                </div>
              ) : null}
              <div className="mt-1 flex items-center justify-between gap-3 rounded-2xl bg-paper px-4 py-4">
                <dt className="text-[15px] font-semibold text-ink">
                  {negative ? t.plan.short : t.plan.surplus}
                </dt>
                <dd>
                  <Amount
                    value={Math.abs(plan.projectedSurplus)}
                    flow={
                      negative
                        ? 'expense'
                        : plan.projectedSurplus > 0
                          ? 'income'
                          : 'neutral'
                    }
                    tone={negative ? 'danger' : undefined}
                    size="lg"
                  />
                </dd>
              </div>
            </dl>
          </Card>
          <div className="mt-4">
            <Accordion
              defaultOpen={-1}
              items={[
                {
                  title: t.plan.formulaTitle,
                  content: (
                    <p className="text-sm text-ink-soft">{t.plan.formula}</p>
                  ),
                },
                ...(plan.expenses.excludedAsDuplicate.length > 0
                  ? [
                      {
                        title: t.plan.duplicates(
                          plan.expenses.excludedAsDuplicate.length,
                        ),
                        content: (
                          <ul className="space-y-2 text-sm">
                            {plan.expenses.excludedAsDuplicate.map((l) => (
                              <li
                                key={l.label.es}
                                className="flex justify-between gap-3"
                              >
                                <span className="min-w-0">
                                  <span className="block text-ink">
                                    {pick(l.label, lang)}
                                  </span>
                                  <span className="block text-[13px] text-muted">
                                    {l.note ? pick(l.note, lang) : null}
                                  </span>
                                </span>
                                <span className="num shrink-0 text-muted line-through">
                                  {money(l.amount)}
                                </span>
                              </li>
                            ))}
                          </ul>
                        ),
                      },
                    ]
                  : []),
                {
                  title: t.plan.assumptions,
                  content: (
                    <ul className="list-disc space-y-1 pl-5 text-sm text-ink-soft">
                      {plan.assumptions.map((a) => (
                        <li key={a.es}>{pick(a, lang)}</li>
                      ))}
                    </ul>
                  ),
                },
              ]}
            />
          </div>
        </Section>

        <WhatIf
          income={base?.income.total ?? 0}
          expenses={base?.expenses.total ?? 0}
          onChange={setDeltas}
          active={whatIf}
        />
      </div>
    </>
  )
}

function Block({
  title,
  flow,
  total,
  lines,
  empty,
  link,
  save,
}: {
  title: string
  flow: 'income' | 'expense'
  total: number
  lines: Array<PlanLine>
  empty: string
  link?: { to: '/presupuestos' | '/metas'; label: string }
  save?: boolean
}) {
  const { money } = useApp()
  const lang = useLanguage()
  return (
    <div className="border-b border-line px-4 py-3.5 last:border-b-0">
      <div className="flex items-center justify-between gap-3">
        <dt className="flex items-center gap-2 text-[15px] font-semibold text-ink">
          {save ? (
            <span className="size-2 rounded-full bg-sun" aria-hidden />
          ) : null}
          {title}
        </dt>
        <dd>
          <Amount value={total} flow={total === 0 ? 'neutral' : flow} />
        </dd>
      </div>
      {lines.length ? (
        <ul className="mt-2 space-y-1.5 text-[14px]">
          {lines.map((l, i) => (
            <li
              key={`${l.label.es}-${i}`}
              className="flex justify-between gap-3"
            >
              <span className="min-w-0">
                <span className="block text-ink-soft">
                  {pick(l.label, lang)}
                </span>
                {l.note ? (
                  <span className="block text-[13px] text-muted">
                    {pick(l.note, lang)}
                  </span>
                ) : null}
              </span>
              <span className="num shrink-0 text-ink-soft">
                {money(l.amount)}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-1 text-[14px] text-muted">{empty}</p>
      )}
      {link ? (
        <Link
          to={link.to}
          className={cx(linkClass, 'mt-2 inline-block text-[13px]')}
        >
          {link.label}
        </Link>
      ) : null}
    </div>
  )
}

/* ---------------------------------------------------------------- what-if */

function WhatIf({
  income,
  expenses,
  onChange,
  active,
}: {
  income: number
  expenses: number
  onChange: (d: { incomeDelta?: number; expenseDelta?: number }) => void
  active: boolean
}) {
  const { money, profile } = useApp()
  const t = useT(messages)
  // Symmetric range around today's figures: half of the larger one, at least 10,000 in major units.
  const floor = toMinor(10_000, profile.currency)
  const span = Math.max(floor, Math.ceil(Math.max(income, expenses) / 2))
  const step = niceStep(span * 2)
  const limit = Math.ceil(span / step) * step
  const [inc, setInc] = useState(0)
  const [exp, setExp] = useState(0)
  const commit = (i: number, e: number) =>
    onChange({ incomeDelta: i || undefined, expenseDelta: e || undefined })
  const fmt = (v: number) => money(v, { signDisplay: 'exceptZero' })

  return (
    <Section id="whatif-h" title={t.whatIf.title}>
      <Card>
        <p className="mb-5 text-sm text-muted">{t.whatIf.hint}</p>
        <div className="flex flex-col gap-6">
          <Slider
            label={t.whatIf.income}
            min={-limit}
            max={limit}
            step={step}
            value={inc}
            onValueChange={setInc}
            onValueCommit={(v) => commit(v, exp)}
            format={fmt}
            marks={[0]}
          />
          <Slider
            label={t.whatIf.expenses}
            min={-limit}
            max={limit}
            step={step}
            value={exp}
            onValueChange={setExp}
            onValueCommit={(v) => commit(inc, v)}
            format={fmt}
            marks={[0]}
          />
        </div>
        {active ? (
          <Button
            size="sm"
            variant="ghost"
            className="mt-4"
            onClick={() => {
              setInc(0)
              setExp(0)
              commit(0, 0)
            }}
          >
            {t.whatIf.reset}
          </Button>
        ) : null}
      </Card>
    </Section>
  )
}

/* ------------------------------------------------------------- simulator */

type SimForm = {
  capital: number | null
  aporte: number | null
  anos: number
  rend: number
}

function Simulator() {
  const { money, profile } = useApp()
  const t = useT(messages)
  const yearsLabel = t.units.years
  const pct = (v: number) => t.units.pct(pctNum(v))
  const search = route.useSearch()
  const navigate = route.useNavigate()
  const plan = useQuery(api.planning.plan, {})
  const scenarios = useQuery(api.planning.scenarios, {})
  const remove = useAction(api.planning.removeScenario)
  const cur = profile.currency

  const [form, setForm] = useState<SimForm>({
    capital: null,
    aporte: null,
    anos: 10,
    rend: 5,
  })
  const [initialized, setInitialized] = useState(false)
  const [compareId, setCompareId] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  // Prefill from link params (major units), a saved scenario, or the plan's suggestion.
  useEffect(() => {
    if (search.escenario && scenarios) {
      const s = scenarios.find((x) => x._id === search.escenario)
      if (s) {
        setForm({
          capital: s.startingCapital,
          aporte: s.monthlyContribution,
          anos: clamp(s.years, YEARS.min, YEARS.max),
          rend: clamp(s.annualReturnBps / 100, RETURN.min, RETURN.max),
        })
        setInitialized(true)
        return
      }
    }
    if (
      search.capital !== undefined ||
      search.aporte !== undefined ||
      search.anos !== undefined ||
      search.rend !== undefined
    ) {
      setForm((f) => ({
        capital:
          search.capital !== undefined
            ? toMinor(Math.max(0, search.capital), cur)
            : f.capital,
        aporte:
          search.aporte !== undefined
            ? toMinor(Math.max(0, search.aporte), cur)
            : f.aporte,
        anos:
          search.anos !== undefined
            ? clamp(Math.round(search.anos), YEARS.min, YEARS.max)
            : f.anos,
        rend:
          search.rend !== undefined
            ? clamp(search.rend, RETURN.min, RETURN.max)
            : f.rend,
      }))
      setInitialized(true)
      return
    }
    if (!initialized && plan) {
      setForm((f) => ({
        ...f,
        capital: 0,
        aporte: plan.suggestedMonthlyInvestment,
      }))
      setInitialized(true)
    }
  }, [
    search.escenario,
    search.capital,
    search.aporte,
    search.anos,
    search.rend,
    scenarios,
    plan,
  ])

  const parsed = useMemo(
    () => ({
      capital: form.capital ?? 0,
      aporte: form.aporte ?? 0,
      anos: form.anos,
      bps: Math.round(form.rend * 100),
    }),
    [form],
  )
  const result = useMemo(
    () =>
      projectInvestment({
        startingCapital: parsed.capital,
        monthlyContribution: parsed.aporte,
        years: parsed.anos,
        annualReturnBps: parsed.bps,
      }),
    [parsed],
  )
  const compare = scenarios?.find((s) => s._id === compareId)
  const fmt = (n: number, o?: { compact?: boolean }) => money(n, o)

  return (
    <>
      <Section id="sim-h" title={t.sim.title} className="mt-10">
        <Card>
          <p className="mb-5 text-sm text-muted">{t.sim.hint}</p>
          <div className="grid gap-x-6 gap-y-5 md:grid-cols-2">
            <MoneyField
              label={t.sim.capital}
              value={form.capital}
              onChange={(v) => setForm({ ...form, capital: v })}
            />
            <MoneyField
              label={t.sim.contribution}
              value={form.aporte}
              onChange={(v) => setForm({ ...form, aporte: v })}
            />
            <Slider
              label={t.sim.years}
              min={YEARS.min}
              max={YEARS.max}
              step={1}
              value={form.anos}
              onValueChange={(v) => setForm((f) => ({ ...f, anos: v }))}
              format={yearsLabel}
              marks={[
                { value: 1, label: '1' },
                { value: 10, label: '10' },
                { value: 20, label: '20' },
                { value: 30, label: '30' },
                { value: 60, label: '60' },
              ]}
            />
            <Slider
              label={t.sim.rate}
              min={RETURN.min}
              max={RETURN.max}
              step={0.25}
              value={form.rend}
              onValueChange={(v) => setForm((f) => ({ ...f, rend: v }))}
              format={pct}
              marks={[
                { value: -20, label: t.units.pct('−20') },
                { value: 0, label: t.units.pct('0') },
                { value: 10, label: t.units.pct('10') },
                { value: 30, label: t.units.pct('30') },
              ]}
            />
          </div>
          {plan ? (
            <div className="mt-5 flex flex-wrap gap-2">
              <Button
                size="sm"
                onClick={() =>
                  setForm({ ...form, aporte: plan.suggestedMonthlyInvestment })
                }
              >
                {t.sim.useSurplus(money(plan.suggestedMonthlyInvestment))}
              </Button>
              <Button
                size="sm"
                onClick={() =>
                  setForm({ ...form, capital: Math.max(0, plan.freeCash) })
                }
              >
                {t.sim.useFreeCash(money(Math.max(0, plan.freeCash)))}
              </Button>
            </div>
          ) : null}

          <dl className="mt-7 grid gap-px overflow-hidden rounded-2xl bg-line sm:grid-cols-3">
            <div className="bg-paper px-5 py-4">
              <dt className="text-[13px] text-muted">{t.sim.contributed}</dt>
              <dd>
                <Amount value={result.totalContributed} size="ml" />
              </dd>
            </div>
            <div className="bg-paper px-5 py-4">
              <dt className="text-[13px] text-muted">{t.sim.growth}</dt>
              <dd>
                <Amount
                  value={Math.abs(result.estimatedGrowth)}
                  flow={
                    result.estimatedGrowth > 0
                      ? 'income'
                      : result.estimatedGrowth < 0
                        ? 'expense'
                        : 'neutral'
                  }
                  tone={result.estimatedGrowth < 0 ? 'danger' : undefined}
                  size="ml"
                />
              </dd>
            </div>
            <div className="bg-paper px-5 py-4">
              <dt className="text-[13px] text-muted">
                {t.sim.finalIn(yearsLabel(parsed.anos))}
              </dt>
              <dd>
                <Amount value={result.finalValue} size="lg" />
              </dd>
            </div>
          </dl>

          <div className="mt-6">
            <ProjectionChart
              data={result.points}
              fmt={fmt}
              compare={
                compare
                  ? { name: compare.name, data: compare.projection.points }
                  : undefined
              }
            />
          </div>

          <div className="mt-5">
            <Accordion
              defaultOpen={-1}
              items={[
                {
                  title: t.sim.assumptionsTitle,
                  content: (
                    <ul className="list-disc space-y-1 pl-5 text-sm text-ink-soft">
                      {t.sim
                        .assumptions((parsed.bps / 100).toFixed(2))
                        .map((a) => (
                          <li key={a}>{a}</li>
                        ))}
                    </ul>
                  ),
                },
              ]}
            />
          </div>

          <div className="mt-5">
            <Button variant="primary" onClick={() => setSaving(true)}>
              <BookmarkPlus className="size-4" aria-hidden /> {t.sim.save}
            </Button>
          </div>
        </Card>
      </Section>

      <Section id="saved-h" title={t.saved.title} className="mt-10">
        <Card className="!p-2 sm:!p-2">
          {scenarios === undefined ? (
            <div className="p-4">
              <SkeletonRows rows={2} />
            </div>
          ) : scenarios.length === 0 ? (
            <div className="px-4 py-6">
              <p className="text-[15px] font-semibold text-ink">
                {t.saved.emptyTitle}
              </p>
              <p className="mt-1 text-sm text-muted">{t.saved.emptyHint}</p>
            </div>
          ) : (
            <ul>
              {scenarios.map((s) => {
                const comparing = compareId === s._id
                return (
                  <li
                    key={s._id}
                    className={cx(
                      'flex items-start gap-3 rounded-2xl px-4 py-3.5',
                      search.escenario === s._id && 'bg-brand-soft/60',
                    )}
                  >
                    <div className="min-w-0 flex-1">
                      <p className="flex flex-wrap items-center gap-2 text-[15px] font-semibold text-ink">
                        <span className="min-w-0 truncate">{s.name}</span>
                        {comparing ? (
                          <Badge tone="sample">{t.saved.comparing}</Badge>
                        ) : null}
                        {s.ragStatus === 'error' ? (
                          <Badge tone="danger">{t.saved.ragError}</Badge>
                        ) : s.ragStatus === 'ready' ? null : (
                          <Badge>{t.saved.ragPending}</Badge>
                        )}
                      </p>
                      <p className="num mt-0.5 text-[13px] text-muted">
                        {t.saved.summary(
                          money(s.startingCapital),
                          money(s.monthlyContribution),
                        )}
                      </p>
                      <p className="num text-[13px] text-muted">
                        {t.saved.outcome(
                          yearsLabel(s.years),
                          pct(s.annualReturnBps / 100),
                          money(s.projection.finalValue),
                        )}
                      </p>
                      {s.explanation ? (
                        <p className="mt-1.5 line-clamp-2 text-sm text-ink-soft">
                          {s.explanation}
                        </p>
                      ) : null}
                    </div>
                    <ActionMenu
                      label={t.saved.options(s.name)}
                      items={[
                        {
                          label: t.saved.load,
                          onSelect: () =>
                            void navigate({ search: { escenario: s._id } }),
                        },
                        {
                          label: comparing
                            ? t.saved.stopCompare
                            : t.saved.compare,
                          onSelect: () =>
                            setCompareId(comparing ? null : s._id),
                        },
                        {
                          label: t.saved.delete,
                          destructive: true,
                          separatorBefore: true,
                          onSelect: () => {
                            if (comparing) setCompareId(null)
                            void remove.attempt({ id: s._id }, t.saved.deleted)
                          },
                        },
                      ]}
                    />
                  </li>
                )
              })}
            </ul>
          )}
        </Card>
      </Section>

      <SaveScenarioDialog
        open={saving}
        onClose={() => setSaving(false)}
        values={{
          startingCapital: parsed.capital,
          monthlyContribution: parsed.aporte,
          years: parsed.anos,
          annualReturnBps: parsed.bps,
          finalValue: result.finalValue,
        }}
        onSaved={(id) => void navigate({ search: { escenario: id } })}
      />
    </>
  )
}

function SaveScenarioDialog({
  open,
  onClose,
  values,
  onSaved,
}: {
  open: boolean
  onClose: () => void
  values: {
    startingCapital: number
    monthlyContribution: number
    years: number
    annualReturnBps: number
    finalValue: number
  }
  onSaved: (id: string) => void
}) {
  const { money, profile } = useApp()
  const t = useT(messages)
  const c = useT(common)
  const { lang } = useFormat()
  const save = useAction(api.planning.saveScenario)
  const uid = useId()
  const [name, setName] = useState('')
  const [explanation, setExplanation] = useState('')
  useEffect(() => {
    if (open) {
      const years = t.units.years(values.years)
      setName(
        t.dialog.defaultName(
          toMajor(values.monthlyContribution, profile.currency).toLocaleString(
            lang,
          ),
          years,
        ),
      )
      setExplanation(
        t.dialog.defaultExplanation({
          monthly: money(values.monthlyContribution),
          years,
          capital: money(values.startingCapital),
          rate: t.units.pct(pctNum(values.annualReturnBps / 100)),
          final: money(values.finalValue),
        }),
      )
    }
  }, [open])
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={t.dialog.title}
      description={t.dialog.description}
    >
      <form
        className="flex flex-col gap-4"
        onSubmit={async (e) => {
          e.preventDefault()
          const id = await save.run(
            {
              name,
              explanation,
              startingCapital: values.startingCapital,
              monthlyContribution: values.monthlyContribution,
              years: values.years,
              annualReturnBps: values.annualReturnBps,
            },
            t.dialog.saved,
          )
          if (id) {
            onSaved(id)
            onClose()
          }
        }}
      >
        <Field label={t.dialog.name} htmlFor={`${uid}-n`}>
          <Input
            id={`${uid}-n`}
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            maxLength={80}
          />
        </Field>
        <Field label={t.dialog.why} htmlFor={`${uid}-x`}>
          <Textarea
            id={`${uid}-x`}
            value={explanation}
            onChange={(e) => setExplanation(e.target.value)}
            maxLength={4000}
            className="min-h-32"
          />
        </Field>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>
            {c.cancel}
          </Button>
          <Button type="submit" variant="primary" loading={save.pending}>
            {t.dialog.title}
          </Button>
        </div>
      </form>
    </Dialog>
  )
}
