import { v } from 'convex/values'
import { mutation, query } from './_generated/server'
import { internal } from './_generated/api'
import { getOwned, requireUserId, userToday } from './lib/auth'
import { projectInvestment } from './lib/plan'
import { investmentPlan } from './reports'
import { fail } from './lib/i18n'

/** Free cash now, plus the projected monthly surplus for this month. */
export const plan = query({
  args: {
    incomeDelta: v.optional(v.number()),
    expenseDelta: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx)
    const today = await userToday(ctx, userId)
    return await investmentPlan(ctx, userId, today, {
      incomeDelta: args.incomeDelta,
      expenseDelta: args.expenseDelta,
    })
  },
})

export const scenarios = query({
  args: {},
  handler: async (ctx) => {
    const userId = await requireUserId(ctx)
    const rows = await ctx.db
      .query('scenarios')
      .withIndex('by_user', (q) => q.eq('userId', userId))
      .order('desc')
      .collect()
    return rows.map((s) => ({ ...s, projection: projectInvestment(s) }))
  },
})

const vScenario = {
  name: v.string(),
  startingCapital: v.number(),
  monthlyContribution: v.number(),
  years: v.number(),
  annualReturnBps: v.number(),
  explanation: v.string(),
}

function clean(args: {
  name: string
  startingCapital: number
  monthlyContribution: number
  years: number
  annualReturnBps: number
  explanation: string
}) {
  const name = args.name.trim().slice(0, 80)
  if (!name) fail('El nombre es obligatorio.', 'Name is required.')
  for (const n of [args.startingCapital, args.monthlyContribution]) {
    if (!Number.isSafeInteger(n) || n < 0) fail('Monto inválido.', 'Invalid amount.')
  }
  if (!Number.isInteger(args.years) || args.years < 1 || args.years > 60) {
    fail('El horizonte debe estar entre 1 y 60 años.', 'The horizon must be between 1 and 60 years.')
  }
  if (!Number.isInteger(args.annualReturnBps) || args.annualReturnBps < -2000 || args.annualReturnBps > 3000) {
    fail('El rendimiento anual debe estar entre -20 % y 30 %.', 'The annual return must be between -20% and 30%.')
  }
  return { ...args, name, explanation: args.explanation.trim().slice(0, 4000) }
}

export const saveScenario = mutation({
  args: { id: v.optional(v.id('scenarios')), ...vScenario },
  handler: async (ctx, { id, ...args }) => {
    const userId = await requireUserId(ctx)
    const data = clean(args)
    let scenarioId = id
    if (scenarioId) {
      await getOwned(ctx, 'scenarios', scenarioId, userId)
      await ctx.db.patch('scenarios', scenarioId, { ...data, ragStatus: 'pending' })
    } else {
      scenarioId = await ctx.db.insert('scenarios', { userId, ...data, ragStatus: 'pending' })
    }
    await ctx.scheduler.runAfter(0, internal.knowledge.indexSource, {
      type: 'scenario',
      id: scenarioId,
      userId,
    })
    return scenarioId
  },
})

export const removeScenario = mutation({
  args: { id: v.id('scenarios') },
  handler: async (ctx, { id }) => {
    const userId = await requireUserId(ctx)
    await getOwned(ctx, 'scenarios', id, userId)
    await ctx.db.delete('scenarios', id)
    await ctx.scheduler.runAfter(0, internal.knowledge.removeSource, { type: 'scenario', id, userId })
  },
})
