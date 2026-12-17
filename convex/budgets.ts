import { v } from 'convex/values'
import { mutation, query } from './_generated/server'
import { requireUserId, userToday } from './lib/auth'
import { isMonth, monthOf } from './lib/dates'
import { budgetStatus } from './reports'
import { copyBudgetMonth, removeBudget, setBudget } from './lib/budgetops'

export const status = query({
  args: { month: v.optional(v.string()) },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx)
    const today = await userToday(ctx, userId)
    const month =
      args.month && isMonth(args.month) ? args.month : monthOf(today)
    return await budgetStatus(ctx, userId, month, today)
  },
})

/** Months that have at least one budget line (for the history picker). */
export const months = query({
  args: {},
  handler: async (ctx) => {
    const userId = await requireUserId(ctx)
    const rows = await ctx.db
      .query('budgets')
      .withIndex('by_user_month_category', (q) => q.eq('userId', userId))
      .order('desc')
      .take(500)
    return [...new Set(rows.map((r) => r.month))]
  },
})

export const set = mutation({
  args: {
    month: v.string(),
    categoryId: v.id('categories'),
    limit: v.number(),
  },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx)
    return await setBudget(ctx, userId, args)
  },
})

export const remove = mutation({
  args: { id: v.id('budgets') },
  handler: async (ctx, { id }) => {
    const userId = await requireUserId(ctx)
    await removeBudget(ctx, userId, id)
  },
})

/** Copies a month's budget lines into another month (see `copyBudgetMonth`). */
export const copyMonth = mutation({
  args: {
    fromMonth: v.optional(v.string()),
    toMonth: v.string(),
    overwrite: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx)
    return await copyBudgetMonth(ctx, userId, args)
  },
})
