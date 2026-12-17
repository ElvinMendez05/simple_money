/**
 * Read-side calculations shared by the dashboard queries and the assistant's
 * tools. Both surfaces call these exact functions, so the chat and the main
 * app always agree for the same user and period.
 */
import {
  
  addDays,
  addMonths,
  daysInMonth,
  monthOf,
  monthRange,
  monthsInRange,
  occurrencesUntil,
  parseYMD
} from './lib/dates'
import { computePlan, forecastCategory, goalOnTrack, goalProgress } from './lib/plan'
import { getProfile } from './lib/auth'
import type {DateRange} from './lib/dates';
import type { CategoryForecast, CategoryHistoryMonth, GoalInput } from './lib/plan'
import type { QueryCtx } from './_generated/server'
import type { Doc, Id } from './_generated/dataModel'

type UserId = Id<'users'>

export async function accountsSummary(ctx: QueryCtx, userId: UserId, includeArchived = false) {
  const accounts = (
    await ctx.db
      .query('accounts')
      .withIndex('by_user', (q) => q.eq('userId', userId))
      .collect()
  ).filter((a) => includeArchived || !a.archived)
  const rows = accounts.map((a) => ({
    _id: a._id,
    name: a.name,
    type: a.type,
    archived: a.archived,
    openingBalance: a.openingBalance,
    balance: a.balance,
    reserved: a.reserved,
    free: a.balance - a.reserved,
  }))
  const active = rows.filter((a) => !a.archived)
  return {
    accounts: rows,
    totals: {
      balance: active.reduce((s, a) => s + a.balance, 0),
      reserved: active.reduce((s, a) => s + a.reserved, 0),
      free: active.reduce((s, a) => s + a.free, 0),
    },
  }
}

export async function categoryMap(ctx: QueryCtx, userId: UserId) {
  const cats = await ctx.db
    .query('categories')
    .withIndex('by_user', (q) => q.eq('userId', userId))
    .collect()
  return new Map(cats.map((c) => [c._id as string, c]))
}

type CategoryTotal = {
  categoryId: Id<'categories'> | null
  /** null for uncategorized transactions. */
  name: string | null
  color: string
  income: number
  expense: number
  count: number
}

export type SpendingSummary = {
  range: DateRange
  income: number
  expense: number
  net: number
  count: number
  byCategory: Array<CategoryTotal>
}

/**
 * Income and expense totals for an inclusive date range. Whole months come
 * from the maintained monthly totals; partial months are summed from the
 * transactions themselves. Transfers are never counted.
 */
export async function spendingSummary(
  ctx: QueryCtx,
  userId: UserId,
  range: DateRange,
  opts: { categoryId?: Id<'categories'> } = {},
): Promise<SpendingSummary> {
  const cats = await categoryMap(ctx, userId)
  const totals = new Map<string, { income: number; expense: number; count: number }>()
  const add = (key: string, income: number, expense: number, count: number) => {
    const t = totals.get(key) ?? { income: 0, expense: 0, count: 0 }
    t.income += income
    t.expense += expense
    t.count += count
    totals.set(key, t)
  }

  for (const month of monthsInRange(range)) {
    const full = monthRange(month)
    const from = range.from > full.from ? range.from : full.from
    const to = range.to < full.to ? range.to : full.to
    if (from === full.from && to === full.to) {
      const rows = await ctx.db
        .query('monthlyStats')
        .withIndex('by_user_month_category', (q) => q.eq('userId', userId).eq('month', month))
        .collect()
      for (const r of rows) {
        if (opts.categoryId && r.categoryKey !== opts.categoryId) continue
        add(r.categoryKey, r.income, r.expense, r.count)
      }
    } else {
      const txs = opts.categoryId
        ? await ctx.db
            .query('transactions')
            .withIndex('by_user_category_date', (q) =>
              q.eq('userId', userId).eq('categoryId', opts.categoryId).gte('date', from).lte('date', to),
            )
            .collect()
        : await ctx.db
            .query('transactions')
            .withIndex('by_user_date', (q) => q.eq('userId', userId).gte('date', from).lte('date', to))
            .collect()
      for (const t of txs) {
        if (t.type === 'transfer') continue
        add(
          t.categoryId ?? 'none',
          t.type === 'income' ? t.amount : 0,
          t.type === 'expense' ? t.amount : 0,
          1,
        )
      }
    }
  }

  const byCategory: Array<CategoryTotal> = [...totals.entries()]
    .map(([key, t]) => {
      const cat = key === 'none' ? undefined : cats.get(key)
      return {
        categoryId: (cat?._id ?? null),
        // null = uncategorized; the client shows its own label.
        name: cat?.name ?? null,
        color: cat?.color ?? '#94a3b8',
        ...t,
      }
    })
    .filter((c) => c.count > 0)
    .sort((a, b) => b.expense - a.expense || b.income - a.income)

  const income = byCategory.reduce((s, c) => s + c.income, 0)
  const expense = byCategory.reduce((s, c) => s + c.expense, 0)
  return {
    range,
    income,
    expense,
    net: income - expense,
    count: byCategory.reduce((s, c) => s + c.count, 0),
    byCategory,
  }
}

/** Income/expense per month for the last `n` months ending at `endMonth`. */
export async function monthlyTrend(ctx: QueryCtx, userId: UserId, endMonth: string, n: number) {
  const out: Array<{ month: string; income: number; expense: number; net: number }> = []
  for (let i = n - 1; i >= 0; i--) {
    const month = addMonths(endMonth, -i)
    const rows = await ctx.db
      .query('monthlyStats')
      .withIndex('by_user_month_category', (q) => q.eq('userId', userId).eq('month', month))
      .collect()
    const income = rows.reduce((s, r) => s + r.income, 0)
    const expense = rows.reduce((s, r) => s + r.expense, 0)
    out.push({ month, income, expense, net: income - expense })
  }
  return out
}

export async function activeRecurring(ctx: QueryCtx, userId: UserId) {
  return (
    await ctx.db
      .query('recurring')
      .withIndex('by_user', (q) => q.eq('userId', userId))
      .collect()
  ).filter((r) => r.active)
}

export type Forecast = {
  recurringId: Id<'recurring'>
  name: string
  type: 'income' | 'expense'
  amount: number
  date: string
  accountId: Id<'accounts'>
  categoryId: Id<'categories'> | null
  overdue: boolean
}

/** Unconfirmed recurring occurrences up to `until` (forecasts, not actuals). */
export function forecastsUntil(items: Array<Doc<'recurring'>>, today: string, until: string): Array<Forecast> {
  const out: Array<Forecast> = []
  for (const r of items) {
    for (const date of occurrencesUntil(r.nextDate, r.frequency, until, 24)) {
      out.push({
        recurringId: r._id,
        name: r.name,
        type: r.type,
        amount: r.amount,
        date,
        accountId: r.accountId,
        categoryId: r.categoryId ?? null,
        overdue: date < today,
      })
    }
  }
  return out.sort((a, b) => a.date.localeCompare(b.date))
}

export type BudgetLine = {
  budgetId: Id<'budgets'>
  categoryId: Id<'categories'>
  categoryName: string
  color: string
  limit: number
  spent: number
  remaining: number
  pctUsed: number
  status: 'ok' | 'warning' | 'over'
  /** Forecast for month end (current month only). */
  projected: number | null
  likelyOver: boolean
  pendingRecurring: number
  forecastMethod: CategoryForecast['method'] | null
}

export async function budgetStatus(ctx: QueryCtx, userId: UserId, month: string, today: string) {
  const cats = await categoryMap(ctx, userId)
  const budgets = await ctx.db
    .query('budgets')
    .withIndex('by_user_month_category', (q) => q.eq('userId', userId).eq('month', month))
    .collect()
  const stats = await ctx.db
    .query('monthlyStats')
    .withIndex('by_user_month_category', (q) => q.eq('userId', userId).eq('month', month))
    .collect()
  const statByKey = new Map(stats.map((s) => [s.categoryKey, s]))

  const isCurrent = monthOf(today) === month
  const range = monthRange(month)
  const forecasts = isCurrent
    ? forecastsUntil(await activeRecurring(ctx, userId), today, range.to).filter(
        (f) => f.type === 'expense' && f.date >= range.from,
      )
    : []
  const elapsed = isCurrent ? parseYMD(today)[2] : daysInMonth(month)
  const total = daysInMonth(month)

  const historyMonths = isCurrent ? [1, 2, 3].map((n) => addMonths(month, -n)) : []
  const lines: Array<BudgetLine> = []
  for (const b of budgets) {
    const cat = cats.get(b.categoryId)
    const s = statByKey.get(b.categoryId)
    const spent = s?.expense ?? 0
    const pendingRecurring = forecasts
      .filter((f) => f.categoryId === b.categoryId)
      .reduce((sum, f) => sum + f.amount, 0)
    let projected: number | null = null
    let forecastMethod: CategoryForecast['method'] | null = null
    if (isCurrent) {
      const history: Array<CategoryHistoryMonth> = []
      for (const m of historyMonths) {
        const h = await ctx.db
          .query('monthlyStats')
          .withIndex('by_user_month_category', (q) =>
            q.eq('userId', userId).eq('month', m).eq('categoryKey', b.categoryId),
          )
          .unique()
        if (h) history.push({ expense: h.expense, recurringExpense: h.recurringExpense, count: h.count })
      }
      const f = forecastCategory({
        spent,
        recurringSpent: s?.recurringExpense ?? 0,
        pendingRecurring,
        elapsedDays: elapsed,
        daysInMonth: total,
        history,
      })
      projected = f.projected
      forecastMethod = f.method
    }
    const pctUsed = b.limit > 0 ? (spent / b.limit) * 100 : spent > 0 ? 100 : 0
    lines.push({
      budgetId: b._id,
      categoryId: b.categoryId,
      categoryName: cat?.name ?? 'Categoría eliminada',
      color: cat?.color ?? '#94a3b8',
      limit: b.limit,
      spent,
      remaining: b.limit - spent,
      pctUsed,
      status: spent > b.limit ? 'over' : pctUsed >= 85 ? 'warning' : 'ok',
      projected,
      likelyOver: projected !== null && projected > b.limit && spent <= b.limit,
      pendingRecurring,
      forecastMethod,
    })
  }
  lines.sort((a, b) => b.pctUsed - a.pctUsed)

  const budgetedKeys = new Set(budgets.map((b) => b.categoryId as string))
  const unbudgetedSpent = stats
    .filter((s) => !budgetedKeys.has(s.categoryKey))
    .reduce((sum, s) => sum + s.expense, 0)

  return {
    month,
    isCurrent,
    lines,
    totals: {
      limit: lines.reduce((s, l) => s + l.limit, 0),
      spent: lines.reduce((s, l) => s + l.spent, 0),
      remaining: lines.reduce((s, l) => s + l.remaining, 0),
    },
    unbudgetedSpent,
    overCount: lines.filter((l) => l.status === 'over').length,
    likelyOverCount: lines.filter((l) => l.likelyOver).length,
  }
}

export async function goalsSummary(ctx: QueryCtx, userId: UserId, today: string) {
  const goals = (
    await ctx.db
      .query('goals')
      .withIndex('by_user', (q) => q.eq('userId', userId))
      .collect()
  ).filter((g) => !g.archived)
  return goals
    .map((g) => {
      const input = toGoalInput(g)
      const createdAt = new Date(g._creationTime).toISOString().slice(0, 10)
      return {
        ...goalProgress(input, today),
        _id: g._id,
        plannedMonthly: g.plannedMonthly ?? null,
        onTrack: goalOnTrack(input, createdAt, today),
      }
    })
    .sort((a, b) => Number(b.isEmergencyFund) - Number(a.isEmergencyFund) || a.name.localeCompare(b.name))
}

export function toGoalInput(g: Doc<'goals'>): GoalInput {
  return {
    id: g._id,
    name: g.name,
    targetAmount: g.targetAmount,
    reserved: g.reserved,
    deadline: g.deadline,
    plannedMonthly: g.plannedMonthly,
    isEmergencyFund: g.isEmergencyFund,
  }
}

export async function investmentPlan(
  ctx: QueryCtx,
  userId: UserId,
  today: string,
  adjustments?: { incomeDelta?: number; expenseDelta?: number; label?: string },
) {
  const profile = await getProfile(ctx, userId)
  const cats = await categoryMap(ctx, userId)
  const month = monthOf(today)
  const recurring = await activeRecurring(ctx, userId)
  const budgets = await ctx.db
    .query('budgets')
    .withIndex('by_user_month_category', (q) => q.eq('userId', userId).eq('month', month))
    .collect()
  const goals = (
    await ctx.db
      .query('goals')
      .withIndex('by_user', (q) => q.eq('userId', userId))
      .collect()
  ).filter((g) => !g.archived)
  const { totals } = await accountsSummary(ctx, userId)

  return computePlan({
    today,
    expectedIncomeOverride: profile?.expectedMonthlyIncome,
    recurring: recurring.map((r) => ({
      id: r._id,
      name: r.name,
      type: r.type,
      amount: r.amount,
      frequency: r.frequency,
      categoryId: r.categoryId,
      categoryName: r.categoryId ? cats.get(r.categoryId)?.name : undefined,
    })),
    budgets: budgets.map((b) => ({
      categoryId: b.categoryId,
      categoryName: cats.get(b.categoryId)?.name,
      limit: b.limit,
    })),
    goals: goals.map(toGoalInput),
    freeCash: totals.free,
    adjustments,
  })
}

export function upcomingWindow(today: string, days = 30) {
  return { from: today, to: addDays(today, days) }
}
