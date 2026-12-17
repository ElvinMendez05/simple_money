import { v } from 'convex/values'
import { paginationOptsValidator } from 'convex/server'
import {  mutation, query } from './_generated/server'
import { vTxType } from './schema'
import { getOwned, requireUserId } from './lib/auth'
import { buildSearchText } from './lib/ledger'
import { createTransaction, deleteTransaction, updateTransaction, vTxInput } from './lib/txops'
import type {QueryCtx} from './_generated/server';
import type { Doc, Id } from './_generated/dataModel'

export const create = mutation({
  args: { input: vTxInput },
  handler: async (ctx, { input }) => {
    const userId = await requireUserId(ctx)
    return await createTransaction(ctx, userId, input)
  },
})

export const update = mutation({
  args: { id: v.id('transactions'), input: vTxInput },
  handler: async (ctx, { id, input }) => {
    const userId = await requireUserId(ctx)
    return await updateTransaction(ctx, userId, id, input)
  },
})

export const remove = mutation({
  args: { id: v.id('transactions') },
  handler: async (ctx, { id }) => {
    const userId = await requireUserId(ctx)
    await deleteTransaction(ctx, userId, id)
  },
})

export const vTxFilters = {
  from: v.optional(v.string()),
  to: v.optional(v.string()),
  type: v.optional(vTxType),
  accountId: v.optional(v.id('accounts')),
  categoryId: v.optional(v.id('categories')),
  search: v.optional(v.string()),
}

/** Paginated, filtered transaction list (newest first). */
export const list = query({
  args: { paginationOpts: paginationOptsValidator, ...vTxFilters },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx)
    const from = args.from ?? '0000-01-01'
    const to = args.to ?? '9999-12-31'
    const search = args.search ? buildSearchText([args.search]).trim() : ''

    let q
    if (search) {
      q = ctx.db
        .query('transactions')
        .withSearchIndex('search_text', (s) => {
          const base = s.search('searchText', search).eq('userId', userId)
          return args.type ? base.eq('type', args.type) : base
        })
        // Search indexes can't range-filter; results are already scoped to this user.
        // eslint-disable-next-line @convex-dev/no-filter-in-query
        .filter((f) => f.and(f.gte(f.field('date'), from), f.lte(f.field('date'), to)))
    } else if (args.accountId) {
      q = ctx.db
        .query('transactions')
        .withIndex('by_user_account_date', (i) =>
          i.eq('userId', userId).eq('accountId', args.accountId!).gte('date', from).lte('date', to),
        )
        .order('desc')
    } else if (args.categoryId) {
      q = ctx.db
        .query('transactions')
        .withIndex('by_user_category_date', (i) =>
          i.eq('userId', userId).eq('categoryId', args.categoryId).gte('date', from).lte('date', to),
        )
        .order('desc')
    } else {
      q = ctx.db
        .query('transactions')
        .withIndex('by_user_date', (i) => i.eq('userId', userId).gte('date', from).lte('date', to))
        .order('desc')
    }

    // Secondary conditions on an already user/date-scoped index range (paginated).
    // eslint-disable-next-line @convex-dev/no-filter-in-query
    q = q.filter((f) => {
      const conds = []
      if (args.type && !search) conds.push(f.eq(f.field('type'), args.type))
      if (args.accountId && search) conds.push(f.eq(f.field('accountId'), args.accountId))
      if (args.categoryId && (search || args.accountId)) {
        conds.push(f.eq(f.field('categoryId'), args.categoryId))
      }
      // Without an account filter, show each transfer once (its outgoing leg).
      if (!args.accountId) conds.push(f.neq(f.field('transferSide'), 'in'))
      return conds.length ? f.and(...conds) : true
    })

    const page = await q.paginate(args.paginationOpts)
    return { ...page, page: await enrich(ctx, userId, page.page) }
  },
})

export const get = query({
  args: { id: v.id('transactions') },
  handler: async (ctx, { id }) => {
    const userId = await requireUserId(ctx)
    const tx = await ctx.db.get('transactions', id)
    if (!tx || tx.userId !== userId) return null
    const [row] = await enrich(ctx, userId, [tx])
    return row
  },
})

export type TxRow = Awaited<ReturnType<typeof enrich>>[number]

export async function enrich(ctx: QueryCtx, userId: Id<'users'>, txs: Array<Doc<'transactions'>>) {
  const accountCache = new Map<string, Doc<'accounts'> | null>()
  const categoryCache = new Map<string, Doc<'categories'> | null>()
  const account = async (id: Id<'accounts'>) => {
    if (!accountCache.has(id)) accountCache.set(id, await ctx.db.get('accounts', id))
    return accountCache.get(id) ?? null
  }
  const category = async (id: Id<'categories'>) => {
    if (!categoryCache.has(id)) categoryCache.set(id, await ctx.db.get('categories', id))
    return categoryCache.get(id) ?? null
  }
  return await Promise.all(
    txs
      .filter((t) => t.userId === userId)
      .map(async (t) => {
        const acc = await account(t.accountId)
        const cat = t.categoryId ? await category(t.categoryId) : null
        let counterpart: { accountId: Id<'accounts'>; accountName: string } | null = null
        if (t.type === 'transfer' && t.transferGroup) {
          const legs = await ctx.db
            .query('transactions')
            .withIndex('by_transferGroup', (q) => q.eq('transferGroup', t.transferGroup))
            .collect()
          const peer = legs.find((l) => l._id !== t._id && l.userId === userId)
          if (peer) {
            const pa = await account(peer.accountId)
            counterpart = { accountId: peer.accountId, accountName: pa?.name ?? 'Cuenta' }
          }
        }
        return {
          _id: t._id,
          type: t.type,
          amount: t.amount,
          date: t.date,
          note: t.note ?? null,
          accountId: t.accountId,
          accountName: acc?.name ?? 'Cuenta',
          categoryId: t.categoryId ?? null,
          categoryName: cat?.name ?? null,
          categoryColor: cat?.color ?? null,
          transferSide: t.transferSide ?? null,
          counterpart,
          recurringId: t.recurringId ?? null,
        }
      }),
  )
}

/** Small helper used by the UI to prefill the edit form. */
export const forEdit = query({
  args: { id: v.id('transactions') },
  handler: async (ctx, { id }) => {
    const userId = await requireUserId(ctx)
    const tx = await getOwned(ctx, 'transactions', id, userId).catch(() => null)
    if (!tx) return null
    let accountId = tx.accountId
    let toAccountId: Id<'accounts'> | undefined
    if (tx.type === 'transfer' && tx.transferGroup) {
      const legs = await ctx.db
        .query('transactions')
        .withIndex('by_transferGroup', (q) => q.eq('transferGroup', tx.transferGroup))
        .collect()
      accountId = legs.find((l) => l.transferSide === 'out')?.accountId ?? tx.accountId
      toAccountId = legs.find((l) => l.transferSide === 'in')?.accountId
    }
    return {
      _id: tx._id,
      type: tx.type,
      amount: tx.amount,
      date: tx.date,
      accountId,
      toAccountId,
      categoryId: tx.categoryId,
      note: tx.note,
    }
  },
})
