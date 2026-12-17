/**
 * Retrieval-augmented generation over user-written planning notes, saved
 * scenario explanations, and shared budgeting reference material.
 *
 * Isolation: each user's content lives in its own RAG namespace
 * ("user:<userId>"). Searches only ever target the caller's namespace (the
 * userId is resolved on the server) plus the shared, non-personal
 * "reference" namespace. Results are re-checked against the source tables
 * before they are returned.
 */
import { RAG } from '@convex-dev/rag'
import { v } from 'convex/values'
import { components, internal } from './_generated/api'
import {  internalAction, internalMutation, internalQuery } from './_generated/server'
import { EMBEDDING_DIMENSION, embeddingModel } from './lib/ai'
import { formatMoney } from './lib/money'
import type {ActionCtx} from './_generated/server';
import type { Id } from './_generated/dataModel'

type SourceType = 'note' | 'scenario' | 'reference'
type Metadata = { sourceType: SourceType; sourceId: string; title: string; href: string }

export const rag = new RAG<{ sourceType: string }, Metadata>(components.rag, {
  textEmbeddingModel: embeddingModel(),
  embeddingDimension: EMBEDDING_DIMENSION,
  filterNames: ['sourceType'],
})

export const userNamespace = (userId: Id<'users'>) => `user:${userId}`
export const REFERENCE_NAMESPACE = 'reference'
const keyFor = (type: SourceType, id: string) => `${type}:${id}`

// ---------- Source loading (internal, never exposed to clients) ----------

export const loadSource = internalQuery({
  args: { type: v.union(v.literal('note'), v.literal('scenario'), v.literal('reference')), id: v.string() },
  handler: async (ctx, { type, id }) => {
    if (type === 'note') {
      const nid = ctx.db.normalizeId('planningNotes', id)
      const note = nid ? await ctx.db.get('planningNotes', nid) : null
      if (!note) return null
      return {
        userId: note.userId,
        title: note.title,
        text: `${note.title}\n\n${note.body}`,
        href: `/notas?nota=${note._id}`,
      }
    }
    if (type === 'scenario') {
      const sid = ctx.db.normalizeId('scenarios', id)
      const s = sid ? await ctx.db.get('scenarios', sid) : null
      if (!s) return null
      const profile = await ctx.db
        .query('profiles')
        .withIndex('by_user', (q) => q.eq('userId', s.userId))
        .unique()
      const fmt = (n: number) => formatMoney(n, profile?.currency ?? 'USD')
      const text = [
        `Escenario de inversión guardado: ${s.name}`,
        `Capital inicial: ${fmt(s.startingCapital)}`,
        `Aporte mensual: ${fmt(s.monthlyContribution)}`,
        `Horizonte: ${s.years} años; rendimiento anual supuesto: ${(s.annualReturnBps / 100).toFixed(2)} %`,
        s.explanation ? `Explicación del usuario: ${s.explanation}` : '',
      ].join('\n')
      return { userId: s.userId, title: s.name, text, href: `/inversion?escenario=${s._id}` }
    }
    const doc = await ctx.db
      .query('referenceDocs')
      .withIndex('by_slug', (q) => q.eq('slug', id))
      .unique()
    if (!doc) return null
    return { userId: null, title: doc.title, text: `${doc.title}\n\n${doc.body}`, href: `/referencia/${doc.slug}` }
  },
})

export const setStatus = internalMutation({
  args: {
    type: v.union(v.literal('note'), v.literal('scenario')),
    id: v.string(),
    status: v.union(v.literal('pending'), v.literal('ready'), v.literal('error')),
  },
  handler: async (ctx, { type, id, status }) => {
    if (type === 'note') {
      const nid = ctx.db.normalizeId('planningNotes', id)
      if (nid && (await ctx.db.get('planningNotes', nid))) await ctx.db.patch('planningNotes', nid, { ragStatus: status })
    } else {
      const sid = ctx.db.normalizeId('scenarios', id)
      if (sid && (await ctx.db.get('scenarios', sid))) await ctx.db.patch('scenarios', sid, { ragStatus: status })
    }
  },
})

// ---------- Indexing ----------

/**
 * (Re)indexes one source. Using the source key means an edit replaces the
 * previous entry; the replaced entry is then deleted. If the source was
 * deleted in the meantime, its entries are removed instead.
 */
export const indexSource = internalAction({
  args: {
    type: v.union(v.literal('note'), v.literal('scenario'), v.literal('reference')),
    id: v.string(),
    userId: v.optional(v.id('users')),
  },
  handler: async (ctx, { type, id, userId }) => {
    const source = await ctx.runQuery(internal.knowledge.loadSource, { type, id })
    const namespace = type === 'reference' ? REFERENCE_NAMESPACE : userId ? userNamespace(userId) : null
    if (!namespace) return
    if (!source || (type !== 'reference' && source.userId !== userId)) {
      await removeKey(ctx, namespace, keyFor(type, id))
      return
    }
    try {
      const { replacedEntry } = await rag.add(ctx, {
        namespace,
        key: keyFor(type, id),
        title: source.title,
        text: source.text,
        metadata: { sourceType: type, sourceId: id, title: source.title, href: source.href },
        filterValues: [{ name: 'sourceType', value: type }],
      })
      if (replacedEntry) await rag.delete(ctx, { entryId: replacedEntry.entryId })
      // The source may have been deleted while we were embedding it.
      const still = await ctx.runQuery(internal.knowledge.loadSource, { type, id })
      if (!still) {
        await removeKey(ctx, namespace, keyFor(type, id))
        return
      }
      if (type !== 'reference') {
        await ctx.runMutation(internal.knowledge.setStatus, { type, id, status: 'ready' })
      }
    } catch (error) {
      console.error('RAG indexing failed', type, id, error)
      if (type !== 'reference') {
        await ctx.runMutation(internal.knowledge.setStatus, { type, id, status: 'error' })
      }
      throw error
    }
  },
})

async function removeKey(ctx: ActionCtx, namespace: string, key: string) {
  const ns = await rag.getNamespace(ctx, { namespace })
  if (ns) await rag.deleteByKey(ctx, { namespaceId: ns.namespaceId, key })
}

/** Removes a deleted source from the index. */
export const removeSource = internalAction({
  args: {
    type: v.union(v.literal('note'), v.literal('scenario')),
    id: v.string(),
    userId: v.id('users'),
  },
  handler: async (ctx, { type, id, userId }) => {
    await removeKey(ctx, userNamespace(userId), keyFor(type, id))
  },
})

// ---------- Retrieval ----------

export type KnowledgeHit = {
  sourceType: SourceType
  title: string
  href: string
  score: number
  text: string
}

/**
 * Searches the given user's private namespace and the shared reference
 * namespace. `userId` must come from server-side identity (agent thread
 * owner or auth), never from model or client input.
 */
export async function searchKnowledge(
  ctx: ActionCtx,
  userId: Id<'users'>,
  query: string,
  opts: { limit?: number; includeReference?: boolean } = {},
): Promise<Array<KnowledgeHit>> {
  const limit = Math.min(8, opts.limit ?? 5)
  const namespaces = [userNamespace(userId)]
  if (opts.includeReference !== false) namespaces.push(REFERENCE_NAMESPACE)
  const hits: Array<KnowledgeHit> = []
  for (const namespace of namespaces) {
    const { entries, results } = await rag.search(ctx, {
      namespace,
      query,
      limit,
      vectorScoreThreshold: 0.25,
      chunkContext: { before: 1, after: 1 },
    })
    for (const entry of entries) {
      const meta = entry.metadata
      if (!meta) continue
      // Defense in depth: the source must still exist and belong to the user.
      const source = await ctx.runQuery(internal.knowledge.loadSource, {
        type: meta.sourceType,
        id: meta.sourceId,
      })
      if (!source) continue
      if (meta.sourceType !== 'reference' && source.userId !== userId) continue
      const score = Math.max(0, ...results.filter((r) => r.entryId === entry.entryId).map((r) => r.score))
      hits.push({
        sourceType: meta.sourceType,
        title: meta.title,
        href: meta.href,
        score: Math.round(score * 1000) / 1000,
        text: entry.text.slice(0, 2000),
      })
    }
  }
  return hits.sort((a, b) => b.score - a.score).slice(0, limit)
}
