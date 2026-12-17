import { v } from 'convex/values'
import { mutation, query } from './_generated/server'
import { vFrequency } from './schema'
import { getOwned, requireUserId, userToday } from './lib/auth'
import { addDays, isDate, nextOccurrence } from './lib/dates'
import { assertAmount } from './lib/ledger'
import { monthlyEquivalent } from './lib/plan'
import { createTransaction } from './lib/txops'
import { activeRecurring, categoryMap, forecastsUntil } from './reports'
import { fail } from './lib/i18n'

const vRecurringInput = v.object({
  name: v.string(),
  type: v.union(v.literal('income'), v.literal('expense')),
  amount: v.number(),
  accountId: v.id('accounts'),
  categoryId: v.optional(v.id('categories')),
  frequency: vFrequency,
  nextDate: v.string(),
})

export const list = query({
  args: {},
  handler: async (ctx) => {
    const userId = await requireUserId(ctx)
    const cats = await categoryMap(ctx, userId)
    const items = await ctx.db
      .query('recurring')
      .withIndex('by_user', (q) => q.eq('userId', userId))
      .collect()
    return await Promise.all(
      items.map(async (r) => ({
        ...r,
        accountName: (await ctx.db.get('accounts', r.accountId))?.name ?? 'Cuenta',
        categoryName: r.categoryId ? cats.get(r.categoryId)?.name ?? null : null,
        monthlyEquivalent: monthlyEquivalent(r.amount, r.frequency),
      })),
    )
  },
})

/** Upcoming unconfirmed occurrences (forecasts) for the next `days` days. */
export const upcoming = query({
  args: { days: v.optional(v.number()) },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx)
    const today = await userToday(ctx, userId)
    const cats = await categoryMap(ctx, userId)
    const until = addDays(today, Math.min(90, Math.max(1, args.days ?? 30)))
    const forecasts = forecastsUntil(await activeRecurring(ctx, userId), today, until)
    return forecasts.map((f) => ({
      ...f,
      categoryName: f.categoryId ? cats.get(f.categoryId)?.name ?? null : null,
    }))
  },
})

async function validateInput(ctx: Parameters<typeof getOwned>[0], userId: Parameters<typeof getOwned>[3], input: typeof vRecurringInput.type) {
  assertAmount(input.amount)
  if (!isDate(input.nextDate)) fail('Fecha inválida.', 'Invalid date.')
  const name = input.name.trim().slice(0, 60)
  if (!name) fail('El nombre es obligatorio.', 'Name is required.')
  await getOwned(ctx, 'accounts', input.accountId, userId)
  if (input.categoryId) {
    const cat = await getOwned(ctx, 'categories', input.categoryId, userId)
    if (cat.kind !== input.type) fail('La categoría no coincide con el tipo.', 'The category doesn’t match the type.')
  }
  return { ...input, name }
}

export const create = mutation({
  args: { input: vRecurringInput },
  handler: async (ctx, { input }) => {
    const userId = await requireUserId(ctx)
    const clean = await validateInput(ctx, userId, input)
    return await ctx.db.insert('recurring', { userId, ...clean, active: true })
  },
})

export const update = mutation({
  args: { id: v.id('recurring'), input: vRecurringInput, active: v.optional(v.boolean()) },
  handler: async (ctx, { id, input, active }) => {
    const userId = await requireUserId(ctx)
    await getOwned(ctx, 'recurring', id, userId)
    const clean = await validateInput(ctx, userId, input)
    await ctx.db.patch('recurring', id, { ...clean, ...(active === undefined ? {} : { active }) })
  },
})

export const remove = mutation({
  args: { id: v.id('recurring') },
  handler: async (ctx, { id }) => {
    const userId = await requireUserId(ctx)
    await getOwned(ctx, 'recurring', id, userId)
    // Confirmed transactions keep their history; only the schedule goes away.
    await ctx.db.delete('recurring', id)
  },
})

/**
 * Confirms the next occurrence: it becomes a real transaction (counted as
 * actual income/expense) and the schedule advances.
 */
export const confirm = mutation({
  args: {
    id: v.id('recurring'),
    amount: v.optional(v.number()),
    date: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx)
    const r = await getOwned(ctx, 'recurring', args.id, userId)
    if (!r.active) fail('Este pago recurrente está pausado.', 'This recurring payment is paused.')
    const txId = await createTransaction(
      ctx,
      userId,
      {
        type: r.type,
        amount: args.amount ?? r.amount,
        date: args.date ?? r.nextDate,
        accountId: r.accountId,
        categoryId: r.categoryId,
        note: r.name,
      },
      { recurringId: r._id },
    )
    await ctx.db.patch('recurring', r._id, { nextDate: nextOccurrence(r.nextDate, r.frequency) })
    return txId
  },
})

/** Skips the next occurrence without recording anything. */
export const skip = mutation({
  args: { id: v.id('recurring') },
  handler: async (ctx, { id }) => {
    const userId = await requireUserId(ctx)
    const r = await getOwned(ctx, 'recurring', id, userId)
    await ctx.db.patch('recurring', r._id, { nextDate: nextOccurrence(r.nextDate, r.frequency) })
  },
})
