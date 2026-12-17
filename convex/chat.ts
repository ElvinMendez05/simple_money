/**
 * Chat threads for the assistant.
 *
 * Flow: `send` saves the user message (once) and schedules `generate`, which
 * streams the reply as deltas stored in Convex. Clients subscribe with
 * `listMessages`, so the stream survives reloads and shows on every device.
 * `stop` aborts the active stream. `retry` regenerates from the same saved
 * prompt message, so the user's message is never duplicated.
 *
 * Proposed changes: a write tool needs approval, so generation stops after
 * the model proposes it. `respondToApproval` records the user's Confirm or
 * Cancel and, once every proposal in that step is decided, schedules
 * `generate` again from the decision to run the approved call and reply.
 */
import {
  abortStream,
  createThread,
  getThreadMetadata,
  listMessages as listMessageDocs,
  listStreams,
  listUIMessages,
  saveMessage,
  syncStreams,
  vStreamArgs,
} from '@convex-dev/agent'
import { paginationOptsValidator } from 'convex/server'
import { v } from 'convex/values'
import { generateText } from 'ai'
import { components, internal } from './_generated/api'
import {
  internalAction,
  internalMutation,
  internalQuery,
  mutation,
  query,
} from './_generated/server'
import { getProfile, requireUserId } from './lib/auth'
import { fail } from './lib/i18n'
import { todayIn } from './lib/dates'
import {
  chatModelOptions,
  chatModelSpec,
  fallbackModelSpec,
  languageModelFromSpec,
  modelOverview,
  resolveChatChoice,
  titleModel,
} from './lib/ai'
import { createFinanceAgent } from './assistant'
import type { Effort } from './lib/ai'
import type { MutationCtx, QueryCtx } from './_generated/server'
import type { Id } from './_generated/dataModel'
import type { MessageDoc } from '@convex-dev/agent'

const vEffort = v.union(
  v.literal('low'),
  v.literal('medium'),
  v.literal('high'),
)

/** Rejects model picks outside the server allowlist (or without a key). */
function checkChoice(model: string | undefined) {
  if (model !== undefined && !resolveChatChoice(model)) {
    fail(
      'Ese modelo no está disponible. Elige otro.',
      'That model isn’t available. Choose another one.',
    )
  }
}

/** Loads the caller's thread row; throws for missing or foreign threads. */
async function authorizeThread(ctx: QueryCtx | MutationCtx, threadId: string) {
  const userId = await requireUserId(ctx)
  const row = await ctx.db
    .query('chatThreads')
    .withIndex('by_threadId', (q) => q.eq('threadId', threadId))
    .unique()
  if (!row || row.userId !== userId)
    fail('Conversación no encontrada.', 'Conversation not found.')
  // Defense in depth: the Agent component's own record must agree.
  const meta = await getThreadMetadata(ctx, components.agent, { threadId })
  if (meta.userId !== userId)
    fail('Conversación no encontrada.', 'Conversation not found.')
  return { userId, row }
}

export const listThreads = query({
  args: {},
  handler: async (ctx) => {
    const userId = await requireUserId(ctx)
    return await ctx.db
      .query('chatThreads')
      .withIndex('by_user_activity', (q) => q.eq('userId', userId))
      .order('desc')
      .take(100)
  },
})

export const getThread = query({
  args: { threadId: v.string() },
  handler: async (ctx, { threadId }) => {
    const userId = await requireUserId(ctx)
    const row = await ctx.db
      .query('chatThreads')
      .withIndex('by_threadId', (q) => q.eq('threadId', threadId))
      .unique()
    if (!row || row.userId !== userId) return null
    return row
  },
})

/**
 * Stored title until the first question replaces it. Stored in Spanish; the
 * client shows it in the interface language (see assistant `messages.ts`).
 */
const DEFAULT_THREAD_TITLE = 'Nueva conversación'

export const createNewThread = mutation({
  args: {},
  handler: async (ctx) => {
    const userId = await requireUserId(ctx)
    const threadId = await createThread(ctx, components.agent, {
      userId,
      title: DEFAULT_THREAD_TITLE,
    })
    await ctx.db.insert('chatThreads', {
      userId,
      threadId,
      title: DEFAULT_THREAD_TITLE,
      lastActivityAt: Date.now(),
      status: 'idle',
    })
    return threadId
  },
})

export const listMessages = query({
  args: {
    threadId: v.string(),
    paginationOpts: paginationOptsValidator,
    streamArgs: vStreamArgs,
  },
  handler: async (ctx, args) => {
    const { row } = await authorizeThread(ctx, args.threadId)
    const paginated = await listUIMessages(ctx, components.agent, {
      threadId: args.threadId,
      paginationOpts: args.paginationOpts,
    })
    // Same page of raw docs, to tag each reply with the model that wrote it.
    const docs = await listMessageDocs(ctx, components.agent, {
      threadId: args.threadId,
      paginationOpts: args.paginationOpts,
    })
    const page = paginated.page.map((m) => {
      if (m.role !== 'assistant') return m
      const nextStep = paginated.page
        .filter((o) => o.order === m.order && o.stepOrder > m.stepOrder)
        .reduce((min, o) => Math.min(min, o.stepOrder), Infinity)
      const author = docs.page
        .filter(
          (d) =>
            d.order === m.order &&
            d.stepOrder >= m.stepOrder &&
            d.stepOrder < nextStep &&
            d.model,
        )
        .sort((a, b) => a.stepOrder - b.stepOrder)
        .at(-1)
      if (!author) return m
      const prompt = paginated.page.find(
        (o) => o.role === 'user' && o.order === m.order,
      )
      const fallback =
        !!prompt &&
        (row.fallbackReplies ?? []).some(
          (f) => f.promptMessageId === prompt.id && f.model === author.model,
        )
      return {
        ...m,
        metadata: { model: author.model, provider: author.provider, fallback },
      }
    })
    const streams = await syncStreams(ctx, components.agent, {
      threadId: args.threadId,
      streamArgs: args.streamArgs,
    })
    return { ...paginated, page, streams }
  },
})

/** Which models the assistant uses and which ones users may pick (no secrets). */
export const models = query({
  args: {},
  handler: async (ctx) => {
    await requireUserId(ctx)
    return { roles: modelOverview(), options: chatModelOptions() }
  },
})

export const send = mutation({
  args: {
    threadId: v.string(),
    prompt: v.string(),
    model: v.optional(v.string()),
    effort: v.optional(vEffort),
  },
  handler: async (ctx, { threadId, prompt, model, effort }) => {
    const { userId, row } = await authorizeThread(ctx, threadId)
    checkChoice(model)
    const text = prompt.trim()
    if (!text) fail('Escribe una pregunta.', 'Type a question.')
    if (text.length > 4000)
      fail('El mensaje es demasiado largo.', 'That message is too long.')
    if (row.status === 'generating') {
      fail(
        'Espera a que termine la respuesta actual o detenla.',
        'Wait for the current reply to finish, or stop it.',
      )
    }
    const { messageId } = await saveMessage(ctx, components.agent, {
      threadId,
      userId,
      prompt: text,
    })
    const isFirst = !row.lastPromptMessageId
    await ctx.db.patch('chatThreads', row._id, {
      status: 'generating',
      lastPromptMessageId: messageId,
      lastActivityAt: Date.now(),
      lastError: undefined,
      modelSpec: model,
      effort,
      ...(isFirst ? { title: text.slice(0, 60) } : {}),
    })
    await ctx.scheduler.runAfter(0, internal.chat.generate, {
      threadId,
      promptMessageId: messageId,
      userId,
    })
    if (isFirst) {
      await ctx.scheduler.runAfter(0, internal.chat.generateTitle, {
        threadId,
        prompt: text.slice(0, 500),
      })
    }
    return messageId
  },
})

/** Regenerates the answer to the last saved prompt without re-saving it. */
export const retry = mutation({
  args: {
    threadId: v.string(),
    model: v.optional(v.string()),
    effort: v.optional(vEffort),
  },
  handler: async (ctx, { threadId, model, effort }) => {
    const { userId, row } = await authorizeThread(ctx, threadId)
    checkChoice(model)
    if (row.status === 'generating')
      fail(
        'Ya se está generando una respuesta.',
        'A reply is already being generated.',
      )
    if (!row.lastPromptMessageId)
      fail('No hay un mensaje para reintentar.', 'There’s no message to retry.')
    await ctx.db.patch('chatThreads', row._id, {
      status: 'generating',
      lastError: undefined,
      lastActivityAt: Date.now(),
      modelSpec: model,
      effort,
    })
    await ctx.scheduler.runAfter(0, internal.chat.generate, {
      threadId,
      promptMessageId: row.lastPromptMessageId,
      userId,
    })
  },
})

type ContentPart = { type: string; approvalId?: string }

function partsOf(doc: MessageDoc): Array<ContentPart> {
  const content = doc.message?.content
  return Array.isArray(content) ? content : []
}

/**
 * Confirms or cancels a change the assistant proposed. Only the latest turn's
 * undecided proposals can be answered: once the user has moved on, an old
 * card can't be approved. The decided tool call runs inside the scheduled
 * generation (see `aiActions.execute`), never here.
 */
export const respondToApproval = mutation({
  args: {
    threadId: v.string(),
    approvalId: v.string(),
    approved: v.boolean(),
  },
  handler: async (ctx, { threadId, approvalId, approved }) => {
    const { userId, row } = await authorizeThread(ctx, threadId)
    if (row.status === 'generating')
      fail(
        'Espera a que termine la respuesta actual.',
        'Wait for the current reply to finish.',
      )
    const recent = await listMessageDocs(ctx, components.agent, {
      threadId,
      paginationOpts: { numItems: 40, cursor: null },
    })
    const latestOrder = recent.page[0]?.order
    const decided = new Set(
      recent.page.flatMap((d) =>
        partsOf(d)
          .filter((p) => p.type === 'tool-approval-response' && p.approvalId)
          .map((p) => p.approvalId!),
      ),
    )
    // Every proposal of the latest turn, oldest first.
    const requests = recent.page
      .filter((d) => d.order === latestOrder)
      .flatMap((d) =>
        partsOf(d)
          .filter((p) => p.type === 'tool-approval-request' && p.approvalId)
          .map((p) => p.approvalId!),
      )
    if (!requests.includes(approvalId) || decided.has(approvalId)) {
      fail(
        'Esa propuesta ya no está pendiente.',
        'That proposal is no longer pending.',
      )
    }
    const profile = await getProfile(ctx, userId)
    const agent = createFinanceAgent({
      today: todayIn(profile?.timeZone ?? 'UTC'),
      timeZone: profile?.timeZone ?? 'UTC',
      currency: profile?.currency ?? 'USD',
      language: profile?.language ?? 'es',
    })
    const { messageId } = approved
      ? await agent.approveToolCall(ctx, { threadId, approvalId })
      : await agent.denyToolCall(ctx, {
          threadId,
          approvalId,
          reason: 'The user cancelled this change.',
        })
    const stillOpen = requests.filter(
      (id) => id !== approvalId && !decided.has(id),
    )
    if (stillOpen.length > 0) return { continued: false }
    await ctx.db.patch('chatThreads', row._id, {
      status: 'generating',
      lastPromptMessageId: messageId,
      lastError: undefined,
      lastActivityAt: Date.now(),
    })
    await ctx.scheduler.runAfter(0, internal.chat.generate, {
      threadId,
      promptMessageId: messageId,
      userId,
    })
    return { continued: true }
  },
})

/** Stops the reply that is currently streaming. */
export const stop = mutation({
  args: { threadId: v.string() },
  handler: async (ctx, { threadId }) => {
    const { row } = await authorizeThread(ctx, threadId)
    const streams = await listStreams(ctx, components.agent, {
      threadId,
      includeStatuses: ['streaming'],
    })
    for (const s of streams) {
      await abortStream(ctx, components.agent, {
        streamId: s.streamId,
        reason: 'Detenido por el usuario',
      })
    }
    await ctx.db.patch('chatThreads', row._id, { status: 'idle' })
  },
})

export const removeThread = mutation({
  args: { threadId: v.string() },
  handler: async (ctx, { threadId }) => {
    const { row } = await authorizeThread(ctx, threadId)
    await ctx.db.delete('chatThreads', row._id)
    await ctx.runMutation(components.agent.threads.deleteAllForThreadIdAsync, {
      threadId,
    })
  },
})

// ---------------- internal ----------------

export const generationContext = internalQuery({
  args: {
    threadId: v.string(),
    userId: v.id('users'),
    promptMessageId: v.string(),
  },
  handler: async (ctx, { threadId, userId, promptMessageId }) => {
    const row = await ctx.db
      .query('chatThreads')
      .withIndex('by_threadId', (q) => q.eq('threadId', threadId))
      .unique()
    const profile = await getProfile(ctx, userId)
    const stillWanted =
      !!row &&
      row.userId === userId &&
      row.status === 'generating' &&
      row.lastPromptMessageId === promptMessageId
    return {
      stillWanted,
      today: todayIn(profile?.timeZone ?? 'UTC'),
      timeZone: profile?.timeZone ?? 'UTC',
      currency: profile?.currency ?? 'USD',
      language: profile?.language ?? 'es',
      modelSpec: row?.modelSpec,
      effort: row?.effort,
    }
  },
})

export const markFallback = internalMutation({
  args: {
    threadId: v.string(),
    promptMessageId: v.string(),
    model: v.string(),
  },
  handler: async (ctx, { threadId, promptMessageId, model }) => {
    const row = await ctx.db
      .query('chatThreads')
      .withIndex('by_threadId', (q) => q.eq('threadId', threadId))
      .unique()
    if (!row) return
    const list = (row.fallbackReplies ?? []).filter(
      (f) => f.promptMessageId !== promptMessageId,
    )
    await ctx.db.patch('chatThreads', row._id, {
      fallbackReplies: [...list, { promptMessageId, model }].slice(-100),
    })
  },
})

export const finish = internalMutation({
  args: {
    threadId: v.string(),
    promptMessageId: v.string(),
    error: v.optional(v.string()),
  },
  handler: async (ctx, { threadId, promptMessageId, error }) => {
    const row = await ctx.db
      .query('chatThreads')
      .withIndex('by_threadId', (q) => q.eq('threadId', threadId))
      .unique()
    if (!row || row.lastPromptMessageId !== promptMessageId) return
    // A user "stop" already set the thread to idle: keep it that way.
    if (row.status !== 'generating') return
    await ctx.db.patch('chatThreads', row._id, {
      status: error ? 'error' : 'idle',
      lastError: error,
      lastActivityAt: Date.now(),
    })
  },
})

export const generate = internalAction({
  args: {
    threadId: v.string(),
    promptMessageId: v.string(),
    userId: v.id('users'),
  },
  handler: async (ctx, { threadId, promptMessageId, userId }) => {
    const info = await ctx.runQuery(internal.chat.generationContext, {
      threadId,
      userId,
      promptMessageId,
    })
    if (!info.stillWanted) return
    const agent = createFinanceAgent(info)
    const choice = resolveChatChoice(info.modelSpec)
    const primarySpec = choice?.spec ?? chatModelSpec()
    const reasoning: Effort | undefined = choice?.efforts
      ? info.effort
      : undefined

    const attempt = async (modelSpec: string | null, effort?: Effort) => {
      let failure: unknown = null
      // A stalled provider must not leave the thread "generating" forever.
      const timeout = new AbortController()
      const timer = setTimeout(
        () => timeout.abort(new Error(GENERATION_TIMEOUT)),
        ATTEMPT_TIMEOUT_MS,
      )
      const result = await agent.streamText(
        ctx,
        { threadId, userId },
        {
          promptMessageId,
          abortSignal: timeout.signal,
          ...(modelSpec ? { model: languageModelFromSpec(modelSpec) } : {}),
          ...(effort ? { reasoning: effort } : {}),
          onError: ({ error }) => {
            failure = error
          },
        },
        { saveStreamDeltas: { chunking: 'word', throttleMs: 120 } },
      )
      try {
        await result.consumeStream()
      } catch (error) {
        failure ??= error
      }
      const text = await Promise.resolve(result.text).catch(
        (error: unknown) => {
          failure ??= error
          return ''
        },
      )
      clearTimeout(timer)
      if (timeout.signal.aborted) failure = new Error(GENERATION_TIMEOUT)
      return { failure, producedText: text.length > 0 }
    }

    const first = await attempt(choice ? choice.spec : null, reasoning)
    let failure = first.failure
    const producedText = first.producedText
    // Back up with the fallback model, or with the default if the pick *was* the fallback.
    const configuredFallback = fallbackModelSpec()
    const fallback =
      configuredFallback === primarySpec
        ? primarySpec === chatModelSpec()
          ? null
          : chatModelSpec()
        : configuredFallback
    if (failure && !producedText && fallback && !isAbort(failure)) {
      const recheck = await ctx.runQuery(internal.chat.generationContext, {
        threadId,
        userId,
        promptMessageId,
      })
      if (recheck.stillWanted) {
        console.warn(
          'Primary model failed, retrying with fallback',
          describe(failure),
        )
        ;({ failure } = await attempt(fallback))
        if (!failure) {
          await ctx.runMutation(internal.chat.markFallback, {
            threadId,
            promptMessageId,
            model: fallback.slice(fallback.indexOf(':') + 1),
          })
        }
      }
    }
    if (failure && !isAbort(failure))
      console.error('Generation failed', describe(failure))
    await ctx.runMutation(internal.chat.finish, {
      threadId,
      promptMessageId,
      error:
        failure && !isAbort(failure) ? userFacingError(failure) : undefined,
    })
  },
})

export const setTitle = internalMutation({
  args: { threadId: v.string(), title: v.string() },
  handler: async (ctx, { threadId, title }) => {
    const row = await ctx.db
      .query('chatThreads')
      .withIndex('by_threadId', (q) => q.eq('threadId', threadId))
      .unique()
    if (row) await ctx.db.patch('chatThreads', row._id, { title })
  },
})

/** Short title from the first question only (no financial data is sent). */
export const generateTitle = internalAction({
  args: { threadId: v.string(), prompt: v.string() },
  handler: async (ctx, { threadId, prompt }) => {
    try {
      const { text } = await generateText({
        model: titleModel(),
        prompt: `Write a title of at most 6 words, in the same language as this question, with no quotes or trailing punctuation:\n\n${prompt}`,
      })
      const title = text
        .trim()
        .replace(/^["'«]|["'»]$/g, '')
        .slice(0, 60)
      if (title)
        await ctx.runMutation(internal.chat.setTitle, { threadId, title })
    } catch (error) {
      console.warn('Title generation failed', describe(error))
    }
  },
})

const GENERATION_TIMEOUT = 'GenerationTimeout'
const ATTEMPT_TIMEOUT_MS = 90_000

/** A user pressed stop (not a timeout). */
function isAbort(error: unknown) {
  const s = describe(error)
  if (s.includes(GENERATION_TIMEOUT)) return false
  return s.toLowerCase().includes('abort')
}

function describe(error: unknown): string {
  if (error instanceof Error) return `${error.name}: ${error.message}`
  return String(error)
}

/**
 * Stored on the thread in Spanish; the client maps these exact strings to the
 * interface language (assistant `messages.ts`), so keep both in sync.
 */
function userFacingError(error: unknown): string {
  const s = describe(error).toLowerCase()
  if (s.includes(GENERATION_TIMEOUT.toLowerCase()))
    return 'El modelo tardó demasiado en responder. Puedes reintentar.'
  if (s.includes('rate') || s.includes('429'))
    return 'El modelo está recibiendo demasiadas solicitudes. Intenta de nuevo en unos segundos.'
  if (s.includes('api key') || s.includes('401') || s.includes('403'))
    return 'El servicio de IA no está configurado correctamente en el servidor.'
  return 'No se pudo generar la respuesta por un error del modelo. Puedes reintentar.'
}

export type ThreadId = Id<'chatThreads'>
