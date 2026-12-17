import { v } from 'convex/values'
import { mutation, query } from './_generated/server'
import { vAccountType } from './schema'
import { getOwned, getProfile, requireUserId } from './lib/auth'
import { accountsSummary } from './reports'
import { fail } from './lib/i18n'

export const list = query({
  args: { includeArchived: v.optional(v.boolean()) },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx)
    const summary = await accountsSummary(ctx, userId, args.includeArchived ?? false)
    return summary
  },
})

export const create = mutation({
  args: { name: v.string(), type: vAccountType, openingBalance: v.number() },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx)
    const profile = await getProfile(ctx, userId)
    if (!profile) fail('Elige tu moneda primero.', 'Choose your currency first.')
    const name = args.name.trim()
    if (!name) fail('El nombre es obligatorio.', 'Name is required.')
    if (!Number.isSafeInteger(args.openingBalance)) fail('Saldo inválido.', 'Invalid balance.')
    const id = await ctx.db.insert('accounts', {
      userId,
      name: name.slice(0, 60),
      type: args.type,
      openingBalance: args.openingBalance,
      balance: args.openingBalance,
      reserved: 0,
      archived: false,
    })
    if (profile.onboardingStep === 'account') {
      await ctx.db.patch('profiles', profile._id, { onboardingStep: 'transaction' })
    }
    return id
  },
})

export const update = mutation({
  args: {
    id: v.id('accounts'),
    name: v.optional(v.string()),
    type: v.optional(vAccountType),
    openingBalance: v.optional(v.number()),
    archived: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx)
    const account = await getOwned(ctx, 'accounts', args.id, userId)
    const patch: Partial<typeof account> = {}
    if (args.name !== undefined) {
      const name = args.name.trim()
      if (!name) fail('El nombre es obligatorio.', 'Name is required.')
      patch.name = name.slice(0, 60)
    }
    if (args.type !== undefined) patch.type = args.type
    if (args.openingBalance !== undefined) {
      if (!Number.isSafeInteger(args.openingBalance)) fail('Saldo inválido.', 'Invalid balance.')
      patch.openingBalance = args.openingBalance
      patch.balance = account.balance + (args.openingBalance - account.openingBalance)
    }
    if (args.archived !== undefined) {
      if (args.archived && account.reserved > 0) {
        fail('Libera las reservas de metas de esta cuenta antes de archivarla.', 'Release this account’s goal set-asides before archiving it.')
      }
      patch.archived = args.archived
    }
    await ctx.db.patch('accounts', account._id, patch)
  },
})

/** Deletes an account only when nothing references it. */
export const remove = mutation({
  args: { id: v.id('accounts') },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx)
    const account = await getOwned(ctx, 'accounts', args.id, userId)
    const tx = await ctx.db
      .query('transactions')
      .withIndex('by_user_account_date', (q) => q.eq('userId', userId).eq('accountId', account._id))
      .first()
    if (tx) fail('La cuenta tiene transacciones. Archívala en su lugar.', 'This account has transactions. Archive it instead.')
    const alloc = await ctx.db
      .query('goalAllocations')
      .withIndex('by_user_account', (q) => q.eq('userId', userId).eq('accountId', account._id))
      .first()
    if (alloc) fail('La cuenta tiene historial de reservas. Archívala en su lugar.', 'This account has set-aside history. Archive it instead.')
    const rec = (
      await ctx.db
        .query('recurring')
        .withIndex('by_user', (q) => q.eq('userId', userId))
        .collect()
    ).some((r) => r.accountId === account._id)
    if (rec) fail('Hay pagos recurrentes que usan esta cuenta.', 'Some recurring payments use this account.')
    await ctx.db.delete('accounts', account._id)
  },
})
