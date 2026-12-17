import { v } from 'convex/values'
import { mutation, query } from './_generated/server'
import { vCategoryKind } from './schema'
import { getOwned, requireUserId } from './lib/auth'
import { buildSearchText } from './lib/ledger'
import { fail } from './lib/i18n'

export const list = query({
  args: { includeArchived: v.optional(v.boolean()) },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx)
    const all = await ctx.db
      .query('categories')
      .withIndex('by_user', (q) => q.eq('userId', userId))
      .collect()
    return all
      .filter((c) => args.includeArchived || !c.archived)
      .sort((a, b) => a.kind.localeCompare(b.kind) || a.name.localeCompare(b.name, 'es'))
  },
})

export const create = mutation({
  args: { name: v.string(), kind: vCategoryKind, color: v.optional(v.string()) },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx)
    const name = args.name.trim().slice(0, 40)
    if (!name) fail('El nombre es obligatorio.', 'Name is required.')
    const existing = await ctx.db
      .query('categories')
      .withIndex('by_user', (q) => q.eq('userId', userId))
      .collect()
    if (existing.some((c) => c.name.toLowerCase() === name.toLowerCase() && c.kind === args.kind)) {
      fail('Ya existe una categoría con ese nombre.', 'A category with that name already exists.')
    }
    return await ctx.db.insert('categories', {
      userId,
      name,
      kind: args.kind,
      color: /^#[0-9a-f]{6}$/i.test(args.color ?? '') ? args.color! : '#7a8a84',
      archived: false,
    })
  },
})

export const update = mutation({
  args: {
    id: v.id('categories'),
    name: v.optional(v.string()),
    color: v.optional(v.string()),
    archived: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx)
    const cat = await getOwned(ctx, 'categories', args.id, userId)
    const patch: Partial<typeof cat> = {}
    if (args.color && /^#[0-9a-f]{6}$/i.test(args.color)) patch.color = args.color
    if (args.archived !== undefined) patch.archived = args.archived
    if (args.name !== undefined) {
      const name = args.name.trim().slice(0, 40)
      if (!name) fail('El nombre es obligatorio.', 'Name is required.')
      patch.name = name
    }
    await ctx.db.patch('categories', cat._id, patch)
    // Keep transaction search text in sync with the new category name.
    if (patch.name && patch.name !== cat.name) {
      const txs = await ctx.db
        .query('transactions')
        .withIndex('by_user_category_date', (q) => q.eq('userId', userId).eq('categoryId', cat._id))
        .take(2000)
      for (const tx of txs) {
        await ctx.db.patch('transactions', tx._id, {
          searchText: buildSearchText([tx.note, patch.name]),
        })
      }
    }
  },
})
