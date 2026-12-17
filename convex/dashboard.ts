import { query } from './_generated/server'
import { getProfile, requireUserId } from './lib/auth'
import { addDays, monthOf, monthRange, todayIn } from './lib/dates'
import {
  accountsSummary,
  activeRecurring,
  budgetStatus,
  categoryMap,
  forecastsUntil,
  goalsSummary,
  investmentPlan,
  monthlyTrend,
  spendingSummary,
} from './reports'

/**
 * Everything the overview needs, computed with the same report functions the
 * assistant uses:
 *  1. How much money is available now (free cash).
 *  2. Where it went this month.
 *  3. Whether savings goals are on track.
 *  4. How much could be invested later.
 */
export const overview = query({
  args: {},
  handler: async (ctx) => {
    const userId = await requireUserId(ctx)
    const profile = await getProfile(ctx, userId)
    if (!profile) return null
    const today = todayIn(profile.timeZone)
    const month = monthOf(today)
    const cats = await categoryMap(ctx, userId)

    const [accounts, spending, budgets, goals, plan, trend] = await Promise.all([
      accountsSummary(ctx, userId),
      spendingSummary(ctx, userId, monthRange(month)),
      budgetStatus(ctx, userId, month, today),
      goalsSummary(ctx, userId, today),
      investmentPlan(ctx, userId, today),
      monthlyTrend(ctx, userId, month, 6),
    ])
    const upcoming = forecastsUntil(await activeRecurring(ctx, userId), today, addDays(today, 14)).map(
      (f) => ({ ...f, categoryName: f.categoryId ? cats.get(f.categoryId)?.name ?? null : null }),
    )

    return {
      currency: profile.currency,
      today,
      month,
      accounts,
      spending,
      budgets: {
        totals: budgets.totals,
        overCount: budgets.overCount,
        likelyOverCount: budgets.likelyOverCount,
        top: budgets.lines.slice(0, 4),
        hasBudget: budgets.lines.length > 0,
      },
      goals,
      plan: {
        freeCash: plan.freeCash,
        projectedSurplus: plan.projectedSurplus,
        shortfall: plan.shortfall,
        suggestedMonthlyInvestment: plan.suggestedMonthlyInvestment,
        missing: plan.missing,
      },
      upcoming,
      trend,
    }
  },
})
