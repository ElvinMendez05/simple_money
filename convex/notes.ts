import { v } from 'convex/values'
import { action, mutation, query } from './_generated/server'
import { api, internal } from './_generated/api'
import { getOwned, requireUserId } from './lib/auth'
import {  searchKnowledge } from './knowledge'
import { fail } from './lib/i18n'
import type {KnowledgeHit} from './knowledge';
import type { Id } from './_generated/dataModel'

export const list = query({
  args: {},
  handler: async (ctx) => {
    const userId = await requireUserId(ctx)
    const notes = await ctx.db
      .query('planningNotes')
      .withIndex('by_user', (q) => q.eq('userId', userId))
      .order('desc')
      .collect()
    return notes
  },
})

export const get = query({
  args: { id: v.id('planningNotes') },
  handler: async (ctx, { id }) => {
    const userId = await requireUserId(ctx)
    const note = await ctx.db.get('planningNotes', id)
    if (!note || note.userId !== userId) return null
    return note
  },
})

function clean(args: { title: string; body: string }) {
  const title = args.title.trim().slice(0, 120)
  const body = args.body.trim().slice(0, 20_000)
  if (!title) fail('El título es obligatorio.', 'Title is required.')
  if (!body) fail('La nota está vacía.', 'The note is empty.')
  return { title, body }
}

export const create = mutation({
  args: { title: v.string(), body: v.string() },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx)
    const id = await ctx.db.insert('planningNotes', { userId, ...clean(args), ragStatus: 'pending' })
    await ctx.scheduler.runAfter(0, internal.knowledge.indexSource, { type: 'note', id, userId })
    return id
  },
})

export const update = mutation({
  args: { id: v.id('planningNotes'), title: v.string(), body: v.string() },
  handler: async (ctx, { id, ...args }) => {
    const userId = await requireUserId(ctx)
    await getOwned(ctx, 'planningNotes', id, userId)
    await ctx.db.patch('planningNotes', id, { ...clean(args), ragStatus: 'pending' })
    await ctx.scheduler.runAfter(0, internal.knowledge.indexSource, { type: 'note', id, userId })
  },
})

export const remove = mutation({
  args: { id: v.id('planningNotes') },
  handler: async (ctx, { id }) => {
    const userId = await requireUserId(ctx)
    await getOwned(ctx, 'planningNotes', id, userId)
    await ctx.db.delete('planningNotes', id)
    await ctx.scheduler.runAfter(0, internal.knowledge.removeSource, { type: 'note', id, userId })
  },
})

/** Re-runs indexing for a note whose indexing failed. */
export const reindex = mutation({
  args: { id: v.id('planningNotes') },
  handler: async (ctx, { id }) => {
    const userId = await requireUserId(ctx)
    await getOwned(ctx, 'planningNotes', id, userId)
    await ctx.db.patch('planningNotes', id, { ragStatus: 'pending' })
    await ctx.scheduler.runAfter(0, internal.knowledge.indexSource, { type: 'note', id, userId })
  },
})

/** Lets the user test what the assistant would retrieve for a query. */
export const search = action({
  args: { query: v.string() },
  handler: async (ctx, { query: text }): Promise<Array<KnowledgeHit>> => {
    const me: { userId: Id<'users'> } | null = await ctx.runQuery(api.profile.me, {})
    if (!me) fail('No has iniciado sesión.', 'You’re not signed in.')
    const userId = me.userId
    if (!text.trim()) return []
    return await searchKnowledge(ctx, userId, text.slice(0, 500))
  },
})
