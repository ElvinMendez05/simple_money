/**
 * Read-only internal queries behind the assistant's tools. They are not
 * callable from clients. Every function receives the userId resolved on the
 * server from the thread owner and only reads that user's rows. They reuse
 * the report functions the dashboard uses, so numbers match.
 *
 * Outputs are deliberately small: only the fields needed to answer.
 */
import { v } from 'convex/values'
import {  internalQuery } from './_generated/server'
import { getProfile } from './lib/auth'
import {  addDays, isDate, isMonth, monthOf, monthRange, periodContext, todayIn } from './lib/dates'
import { formatMoney, toMinor as toMinorUnits } from './lib/money'
import { goalProgress, projectInvestment } from './lib/plan'
import {
  accountsSummary,
  activeRecurring,
  budgetStatus,
  categoryMap,
  forecastsUntil,
  goalsSummary,
  investmentPlan,
  spendingSummary,
  toGoalInput,
} from './reports'
import { enrich } from './transactions'
import type {DateRange} from './lib/dates';
import type {QueryCtx} from './_generated/server';
import type { Doc, Id } from './_generated/dataModel'
import type { PlanLine } from './lib/plan'

type UserId = Id<'users'>

const norm = (s: string) =>
  s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim()

async function ctxInfo(ctx: QueryCtx, userId: UserId) {
  const profile = await getProfile(ctx, userId)
  const currency = profile?.currency ?? 'USD'
  const today = todayIn(profile?.timeZone ?? 'UTC')
  const fmt = (n: number) => formatMoney(n, currency, { locale: profile?.locale })
  return { profile, currency, today, fmt }
}

function validRange(r: DateRange): string | null {
  if (!isDate(r.from) || !isDate(r.to)) return 'Las fechas deben tener formato YYYY-MM-DD.'
  if (r.from > r.to) return 'La fecha inicial es posterior a la final.'
  return null
}

async function resolveCategory(ctx: QueryCtx, userId: UserId, name: string | undefined) {
  if (!name) return { category: null as Doc<'categories'> | null }
  const cats = [...(await categoryMap(ctx, userId)).values()].filter((c) => !c.archived)
  const n = norm(name)
  const exact = cats.filter((c) => norm(c.name) === n)
  const partial = exact.length ? exact : cats.filter((c) => norm(c.name).includes(n) || n.includes(norm(c.name)))
  if (partial.length === 1) return { category: partial[0] }
  return {
    category: null,
    error:
      partial.length > 1
        ? `"${name}" coincide con varias categorías.`
        : `No existe una categoría llamada "${name}".`,
    availableCategories: cats.map((c) => `${c.name} (${c.kind === 'income' ? 'ingreso' : 'gasto'})`),
  }
}

const txLink = (r: DateRange, extra: Record<string, string | undefined> = {}) => {
  const p = new URLSearchParams({ desde: r.from, hasta: r.to })
  for (const [k, val] of Object.entries(extra)) if (val) p.set(k, val)
  return `/transacciones?${p.toString()}`
}

export const context = internalQuery({
  args: { userId: v.id('users') },
  handler: async (ctx, { userId }) => {
    const { profile, currency, today } = await ctxInfo(ctx, userId)
    const cats = [...(await categoryMap(ctx, userId)).values()].filter((c) => !c.archived)
    const accounts = (await accountsSummary(ctx, userId)).accounts
    const goals = await goalsSummary(ctx, userId, today)
    return {
      currency,
      timeZone: profile?.timeZone ?? 'UTC',
      displayName: profile?.displayName ?? null,
      periods: periodContext(today),
      expenseCategories: cats.filter((c) => c.kind === 'expense').map((c) => c.name),
      incomeCategories: cats.filter((c) => c.kind === 'income').map((c) => c.name),
      accounts: accounts.map((a) => a.name),
      goals: goals.map((g) => g.name + (g.isEmergencyFund ? ' (fondo de emergencia)' : '')),
    }
  },
})

export const balances = internalQuery({
  args: { userId: v.id('users') },
  handler: async (ctx, { userId }) => {
    const { fmt, today } = await ctxInfo(ctx, userId)
    const { accounts, totals } = await accountsSummary(ctx, userId)
    return {
      asOf: today,
      accounts: accounts.map((a) => ({
        name: a.name,
        type: a.type,
        balance: fmt(a.balance),
        reservedForGoals: fmt(a.reserved),
        freeCash: fmt(a.free),
        link: `/transacciones?cuenta=${a._id}`,
      })),
      totals: {
        balance: fmt(totals.balance),
        reservedForGoals: fmt(totals.reserved),
        freeCash: fmt(totals.free),
      },
      note: 'freeCash = saldo − reservas para metas. Las reservas no cambian el saldo bancario.',
    }
  },
})

export const transactions = internalQuery({
  args: {
    userId: v.id('users'),
    from: v.string(),
    to: v.string(),
    type: v.optional(v.union(v.literal('income'), v.literal('expense'), v.literal('transfer'))),
    categoryName: v.optional(v.string()),
    accountName: v.optional(v.string()),
    text: v.optional(v.string()),
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const { fmt } = await ctxInfo(ctx, args.userId)
    const range = { from: args.from, to: args.to }
    const err = validRange(range)
    if (err) return { error: err }
    const cat = await resolveCategory(ctx, args.userId, args.categoryName)
    if (args.categoryName && !cat.category) return cat
    let accountId: Id<'accounts'> | undefined
    if (args.accountName) {
      const accounts = (await accountsSummary(ctx, args.userId, true)).accounts
      const match = accounts.filter((a) => norm(a.name).includes(norm(args.accountName!)))
      if (match.length !== 1) {
        return { error: `No pude identificar la cuenta "${args.accountName}".`, availableAccounts: accounts.map((a) => a.name) }
      }
      accountId = match[0]._id
    }
    const limit = Math.min(100, Math.max(1, args.limit ?? 40))
    const rows = cat.category
      ? await ctx.db
          .query('transactions')
          .withIndex('by_user_category_date', (q) =>
            q.eq('userId', args.userId).eq('categoryId', cat.category!._id).gte('date', range.from).lte('date', range.to),
          )
          .order('desc')
          .collect()
      : await ctx.db
          .query('transactions')
          .withIndex('by_user_date', (q) => q.eq('userId', args.userId).gte('date', range.from).lte('date', range.to))
          .order('desc')
          .collect()
    const text = args.text ? norm(args.text) : ''
    const filtered = rows.filter(
      (t) =>
        (!args.type || t.type === args.type) &&
        (!accountId || t.accountId === accountId) &&
        (accountId || t.transferSide !== 'in') &&
        (!text || t.searchText.includes(text)),
    )
    const enriched = await enrich(ctx, args.userId, filtered.slice(0, limit))
    const sum = (type: string) => filtered.filter((t) => t.type === type).reduce((s, t) => s + t.amount, 0)
    return {
      period: range,
      matched: filtered.length,
      shown: enriched.length,
      totals: { income: fmt(sum('income')), expense: fmt(sum('expense')), transfers: fmt(sum('transfer')) },
      transactions: enriched.map((t) => ({
        id: t._id,
        date: t.date,
        type: t.type,
        amount: fmt(t.amount),
        category: t.categoryName,
        account: t.type === 'transfer' && t.counterpart ? `${t.accountName} → ${t.counterpart.accountName}` : t.accountName,
        note: t.note,
        link: `/transacciones?id=${t._id}`,
      })),
      listLink: txLink(range, {
        categoria: cat.category?._id,
        tipo: args.type,
        cuenta: accountId,
        q: args.text,
      }),
    }
  },
})

async function summaryFor(ctx: QueryCtx, userId: UserId, range: DateRange, categoryName?: string) {
  const { fmt } = await ctxInfo(ctx, userId)
  const err = validRange(range)
  if (err) return { error: err }
  const cat = await resolveCategory(ctx, userId, categoryName)
  if (categoryName && !cat.category) return cat
  const s = await spendingSummary(ctx, userId, range, { categoryId: cat.category?._id })
  return {
    period: range,
    category: cat.category?.name ?? null,
    income: fmt(s.income),
    expense: fmt(s.expense),
    net: fmt(s.net),
    incomeMinor: s.income,
    expenseMinor: s.expense,
    transactionCount: s.count,
    byCategory: s.byCategory.slice(0, 12).map((c) => ({
      category: c.name ?? 'Sin categoría',
      expense: fmt(c.expense),
      income: fmt(c.income),
      count: c.count,
      link: txLink(range, { categoria: c.categoryId ?? undefined }),
    })),
    link: txLink(range, { categoria: cat.category?._id }),
    note: 'Las transferencias entre cuentas no cuentan como ingreso ni gasto.',
  }
}

export const spending = internalQuery({
  args: { userId: v.id('users'), from: v.string(), to: v.string(), categoryName: v.optional(v.string()) },
  handler: async (ctx, args) => await summaryFor(ctx, args.userId, args, args.categoryName),
})

export const compare = internalQuery({
  args: {
    userId: v.id('users'),
    categoryName: v.optional(v.string()),
    current: v.object({ from: v.string(), to: v.string() }),
    previous: v.object({ from: v.string(), to: v.string() }),
  },
  handler: async (ctx, args) => {
    const { fmt } = await ctxInfo(ctx, args.userId)
    const a = await summaryFor(ctx, args.userId, args.current, args.categoryName)
    const b = await summaryFor(ctx, args.userId, args.previous, args.categoryName)
    if ('error' in a) return a
    if ('error' in b) return b
    const diff = (a as { expenseMinor: number }).expenseMinor - (b as { expenseMinor: number }).expenseMinor
    const prev = (b as { expenseMinor: number }).expenseMinor
    return {
      category: (a as { category: string | null }).category,
      current: { period: args.current, expense: (a as { expense: string }).expense, income: (a as { income: string }).income, link: (a as { link: string }).link },
      previous: { period: args.previous, expense: (b as { expense: string }).expense, income: (b as { income: string }).income, link: (b as { link: string }).link },
      expenseChange: fmt(diff),
      expenseChangePct: prev > 0 ? Math.round((diff / prev) * 1000) / 10 : null,
    }
  },
})

export const budgets = internalQuery({
  args: { userId: v.id('users'), month: v.string() },
  handler: async (ctx, { userId, month }) => {
    const { fmt, today } = await ctxInfo(ctx, userId)
    if (!isMonth(month)) return { error: 'El mes debe tener formato YYYY-MM.' }
    const s = await budgetStatus(ctx, userId, month, today)
    return {
      month,
      isCurrentMonth: s.isCurrent,
      asOf: today,
      hasBudget: s.lines.length > 0,
      totals: { budgeted: fmt(s.totals.limit), spent: fmt(s.totals.spent), remaining: fmt(s.totals.remaining) },
      spentOutsideBudget: fmt(s.unbudgetedSpent),
      lines: s.lines.map((l) => ({
        category: l.categoryName,
        budgeted: fmt(l.limit),
        spent: fmt(l.spent),
        remaining: fmt(l.remaining),
        pctUsed: Math.round(l.pctUsed),
        status: l.status === 'over' ? 'EXCEDIDO' : l.status === 'warning' ? 'cerca del límite' : 'ok',
        forecastMonthEnd: l.projected === null ? null : fmt(l.projected),
        likelyToGoOver: l.likelyOver,
        forecastBasis: l.forecastMethod,
        pendingRecurringThisMonth: fmt(l.pendingRecurring),
        link: txLink(monthRange(month), { categoria: l.categoryId }),
      })),
      alreadyOver: s.lines.filter((l) => l.status === 'over').map((l) => l.categoryName),
      likelyToGoOverByMonthEnd: s.lines.filter((l) => l.likelyOver).map((l) => l.categoryName),
      link: `/presupuestos?mes=${month}`,
      forecastMethod: s.isCurrent
        ? 'PRONÓSTICO (estimación): categorías que se pagan ~1 vez al mes = máx(gastado, mes típico); compras frecuentes = gastado + ritmo diario típico de los últimos 3 meses por los días restantes; sin historial = ritmo actual (desde el día 7). Siempre se suman los pagos recurrentes pendientes del mes. Menciona también las categorías ya excedidas.'
        : 'Mes cerrado: sin pronóstico.',
    }
  },
})

export const goals = internalQuery({
  args: { userId: v.id('users'), goalName: v.optional(v.string()), targetDate: v.optional(v.string()) },
  handler: async (ctx, args) => {
    const { fmt, today } = await ctxInfo(ctx, args.userId)
    if (args.targetDate && !isDate(args.targetDate)) return { error: 'targetDate debe tener formato YYYY-MM-DD.' }
    const all = (
      await ctx.db
        .query('goals')
        .withIndex('by_user', (q) => q.eq('userId', args.userId))
        .collect()
    ).filter((g) => !g.archived)
    let list = all
    if (args.goalName) {
      const n = norm(args.goalName)
      const emergency = /emergenc/.test(n)
      list = all.filter((g) => norm(g.name).includes(n) || (emergency && g.isEmergencyFund))
      if (list.length === 0) {
        return { error: `No hay una meta llamada "${args.goalName}".`, availableGoals: all.map((g) => g.name) }
      }
    }
    const summaries = await goalsSummary(ctx, args.userId, today)
    return {
      asOf: today,
      goals: list.map((g) => {
        const input = toGoalInput(g)
        const p = goalProgress(args.targetDate ? { ...input, deadline: args.targetDate } : input, today)
        const s = summaries.find((x) => x._id === g._id)
        return {
          name: g.name,
          isEmergencyFund: g.isEmergencyFund,
          target: fmt(g.targetAmount),
          reserved: fmt(g.reserved),
          remaining: fmt(p.remaining),
          progressPct: Math.round(p.progressPct),
          deadlineUsed: p.deadline,
          deadlineIsHypothetical: Boolean(args.targetDate),
          monthsLeftIncludingCurrent: p.monthsLeft,
          monthlyContributionNeeded: fmt(p.monthlyNeeded),
          basis: p.basis,
          onTrack: s?.onTrack ?? null,
          link: `/metas?meta=${g._id}`,
        }
      }),
      method: 'Aporte mensual necesario = restante ÷ meses restantes (contando el mes actual).',
    }
  },
})

export const plan = internalQuery({
  args: {
    userId: v.id('users'),
    incomeDelta: v.optional(v.number()),
    expenseDelta: v.optional(v.number()),
    label: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const { fmt, today, currency } = await ctxInfo(ctx, args.userId)
    // Deltas arrive in major units (e.g. 150 = $150) from the model.
    const p = await investmentPlan(ctx, args.userId, today, {
      incomeDelta: args.incomeDelta ? toMinorUnits(args.incomeDelta, currency) : 0,
      expenseDelta: args.expenseDelta ? toMinorUnits(args.expenseDelta, currency) : 0,
      label: args.label,
    })
    const line = (l: PlanLine) => ({ item: l.label.es, monthly: fmt(l.amount), note: l.note?.es })
    return {
      month: p.month,
      isHypothetical: Boolean(args.incomeDelta || args.expenseDelta),
      currentFreeCash: fmt(p.freeCash),
      expectedMonthlyIncome: fmt(p.income.total),
      incomeBasis: p.income.basis,
      plannedMonthlyExpenses: fmt(p.expenses.total),
      remainingSavingsContributions: fmt(p.savings.total),
      ofWhichEmergencyFund: fmt(p.savings.emergencyFund),
      scenarioAdjustment: { income: fmt(p.adjustments.incomeDelta), expenses: fmt(p.adjustments.expenseDelta), label: p.adjustments.label },
      projectedMonthlySurplus: fmt(p.projectedSurplus),
      shortfall: fmt(p.shortfall),
      suggestedMonthlyInvestment: fmt(p.suggestedMonthlyInvestment),
      breakdown: {
        income: p.income.lines.map(line),
        expenses: p.expenses.lines.map(line),
        notDoubleCounted: p.expenses.excludedAsDuplicate.map(line),
        savings: p.savings.lines.map(line),
      },
      assumptions: p.assumptions.map((a) => a.es),
      missingData: p.missing.map((m) => m.es),
      link: '/inversion',
    }
  },
})

export const upcoming = internalQuery({
  args: { userId: v.id('users'), days: v.number() },
  handler: async (ctx, { userId, days }) => {
    const { fmt, today } = await ctxInfo(ctx, userId)
    const cats = await categoryMap(ctx, userId)
    const until = addDays(today, Math.min(90, Math.max(1, Math.round(days))))
    const f = forecastsUntil(await activeRecurring(ctx, userId), today, until)
    return {
      label: 'PRONÓSTICO: pagos recurrentes no confirmados (aún no son gastos reales).',
      from: today,
      to: until,
      items: f.map((x) => ({
        date: x.date,
        name: x.name,
        type: x.type,
        amount: fmt(x.amount),
        category: x.categoryId ? cats.get(x.categoryId)?.name ?? null : null,
        overdue: x.overdue,
      })),
      total: fmt(f.filter((x) => x.type === 'expense').reduce((s, x) => s + x.amount, 0)),
      link: '/transacciones?vista=recurrentes',
      month: monthOf(today),
    }
  },
})

export const simulate = internalQuery({
  args: {
    userId: v.id('users'),
    startingCapital: v.number(),
    monthlyContribution: v.number(),
    years: v.number(),
    annualReturnPct: v.number(),
  },
  handler: async (ctx, args) => {
    const { fmt, currency } = await ctxInfo(ctx, args.userId)
    const toMinor = (n: number) => toMinorUnits(Math.max(0, n), currency)
    const bps = Math.round(args.annualReturnPct * 100)
    const years = Math.max(1, Math.min(60, Math.round(args.years)))
    const r = projectInvestment({
      startingCapital: toMinor(args.startingCapital),
      monthlyContribution: toMinor(args.monthlyContribution),
      years,
      annualReturnBps: bps,
    })
    const q = new URLSearchParams({
      capital: String(args.startingCapital),
      aporte: String(args.monthlyContribution),
      anos: String(years),
      rend: String(args.annualReturnPct),
    })
    return {
      label: 'SIMULACIÓN (estimación, no garantizada)',
      inputs: { startingCapital: fmt(toMinor(args.startingCapital)), monthlyContribution: fmt(toMinor(args.monthlyContribution)), years, annualReturnPct: args.annualReturnPct },
      totalContributions: fmt(r.totalContributed),
      estimatedGrowth: fmt(r.estimatedGrowth),
      finalProjectedValue: fmt(r.finalValue),
      byYear: r.points.filter((p) => p.year > 0 && (p.year % Math.max(1, Math.ceil(years / 10)) === 0 || p.year === years)).map((p) => ({ year: p.year, value: fmt(p.value) })),
      assumptions: r.assumptions,
      link: `/inversion?${q.toString()}`,
    }
  },
})
