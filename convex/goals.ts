import { v } from 'convex/values'
import { mutation, query } from './_generated/server'
import { requireUserId, userToday } from './lib/auth'
import { goalsSummary } from './reports'
import {
  createGoal,
  releaseFromGoal,
  removeGoal,
  reserveForGoal,
  updateGoal,
} from './lib/goalops'
import type { Id } from './_generated/dataModel'

export const list = query({
  args: {},
  handler: async (ctx) => {
    const userId = await requireUserId(ctx)
    const today = await userToday(ctx, userId)
    return await goalsSummary(ctx, userId, today)
  },
})

/** Reservation history and per-account holdings for one goal. */
export const detail = query({
  args: { id: v.id('goals') },
  handler: async (ctx, { id }) => {
    const userId = await requireUserId(ctx)
    const goal = await ctx.db.get('goals', id)
    if (!goal || goal.userId !== userId) return null
    const allocations = await ctx.db
      .query('goalAllocations')
      .withIndex('by_goal', (q) => q.eq('goalId', id))
      .order('desc')
      .take(200)
    const byAccount = new Map<string, number>()
    for (const a of allocations)
      byAccount.set(a.accountId, (byAccount.get(a.accountId) ?? 0) + a.amount)
    const accounts = await Promise.all(
      [...byAccount.entries()].map(async ([accountId, held]) => ({
        accountId: accountId as Id<'accounts'>,
        accountName:
          (await ctx.db.get('accounts', accountId as Id<'accounts'>))?.name ??
          'Cuenta',
        held,
      })),
    )
    return {
      goal,
      holdings: accounts.filter((a) => a.held > 0),
      allocations: await Promise.all(
        allocations.map(async (a) => ({
          ...a,
          accountName:
            (await ctx.db.get('accounts', a.accountId))?.name ?? 'Cuenta',
        })),
      ),
    }
  },
})

const vGoalFields = {
  name: v.string(),
  targetAmount: v.number(),
  deadline: v.optional(v.string()),
  isEmergencyFund: v.boolean(),
  plannedMonthly: v.optional(v.number()),
}

export const create = mutation({
  args: vGoalFields,
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx)
    return await createGoal(ctx, userId, args)
  },
})

export const update = mutation({
  args: { id: v.id('goals'), ...vGoalFields },
  handler: async (ctx, { id, ...args }) => {
    const userId = await requireUserId(ctx)
    await updateGoal(ctx, userId, id, args)
  },
})

const vMove = {
  goalId: v.id('goals'),
  accountId: v.id('accounts'),
  amount: v.number(),
  note: v.optional(v.string()),
}

/** Reserves money from an account for a goal (see `reserveForGoal`). */
export const reserve = mutation({
  args: vMove,
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx)
    await reserveForGoal(ctx, userId, args)
  },
})

/** Releases reserved money back to the account's free cash. */
export const release = mutation({
  args: vMove,
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx)
    await releaseFromGoal(ctx, userId, args)
  },
})

/** Deletes a goal, releasing every reservation it holds first. */
export const remove = mutation({
  args: { id: v.id('goals') },
  handler: async (ctx, { id }) => {
    const userId = await requireUserId(ctx)
    await removeGoal(ctx, userId, id)
  },
})
