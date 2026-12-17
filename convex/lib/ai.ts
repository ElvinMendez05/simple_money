import { convexGateway } from '@convex-dev/ai-sdk-provider'
import { anthropic } from '@ai-sdk/anthropic'
import { google } from '@ai-sdk/google'
import { groq } from '@ai-sdk/groq'
import { openai } from '@ai-sdk/openai'
import { env } from '../_generated/server'
import type { EmbeddingModelV4, LanguageModelV4 } from '@ai-sdk/provider'

/**
 * All model choices and credentials are server-side Convex environment
 * variables. Each model is a "provider:modelId" spec.
 *
 *   CHAT_MODEL           default "groq:openai/gpt-oss-120b"
 *   CHAT_MODEL_OPTIONS   comma-separated specs users may pick in the chat
 *                        (default: the tested list in CHAT_MODEL_CATALOG)
 *   CHAT_FALLBACK_MODEL  default "google:gemini-flash-lite-latest" (used once when
 *                        the primary model fails; set to "none" to disable)
 *   TITLE_MODEL          default "google:gemini-flash-lite-latest"
 *   EMBEDDING_MODEL      default "openai:text-embedding-3-small"
 *   EMBEDDING_DIMENSION  default 1536 (must match EMBEDDING_MODEL)
 *
 * Providers: groq (GROQ_API_KEY), google (GOOGLE_GENERATIVE_AI_API_KEY),
 * openai (OPENAI_API_KEY), anthropic (ANTHROPIC_API_KEY), gateway (Convex AI
 * Gateway, paid Convex plans only, no key).
 */

const DEFAULTS = {
  chat: 'groq:openai/gpt-oss-120b',
  fallback: 'google:gemini-flash-lite-latest',
  title: 'google:gemini-flash-lite-latest',
  embedding: 'openai:text-embedding-3-small',
}

function parseSpec(spec: string): { provider: string; model: string } {
  const i = spec.indexOf(':')
  if (i <= 0) throw new Error(`Invalid model spec "${spec}" (expected provider:model)`)
  return { provider: spec.slice(0, i), model: spec.slice(i + 1) }
}

// The default provider instances read their API key from the environment at
// call time (GROQ_API_KEY, GOOGLE_GENERATIVE_AI_API_KEY, OPENAI_API_KEY,
// ANTHROPIC_API_KEY), so nothing is read at module load.

export function languageModelFromSpec(spec: string): LanguageModelV4 {
  const { provider, model } = parseSpec(spec)
  switch (provider) {
    case 'groq':
      return groq(model)
    case 'google':
      return google(model)
    case 'openai':
      return openai(model)
    case 'anthropic':
      return anthropic(model)
    case 'gateway':
      return convexGateway.messages(model)
    default:
      throw new Error(`Unknown language model provider "${provider}"`)
  }
}

export function embeddingModelFromSpec(spec: string): EmbeddingModelV4 {
  const { provider, model } = parseSpec(spec)
  switch (provider) {
    case 'openai':
      return openai.embedding(model)
    case 'google':
      return google.embedding(model)
    case 'gateway':
      return convexGateway.embeddingModel(model)
    default:
      throw new Error(`Unknown embedding provider "${provider}"`)
  }
}

export const chatModelSpec = () => env.CHAT_MODEL ?? DEFAULTS.chat
export const fallbackModelSpec = (): string | null => {
  const spec = env.CHAT_FALLBACK_MODEL ?? DEFAULTS.fallback
  return spec === 'none' ? null : spec
}
export const titleModelSpec = () => env.TITLE_MODEL ?? DEFAULTS.title

export const chatModel = () => languageModelFromSpec(chatModelSpec())
export const titleModel = () => languageModelFromSpec(titleModelSpec())
export const embeddingModel = () =>
  embeddingModelFromSpec(env.EMBEDDING_MODEL ?? DEFAULTS.embedding)

export const EMBEDDING_DIMENSION = Number(env.EMBEDDING_DIMENSION ?? 1536)

// ---------------------------------------------------------------- overview

export type ModelRole = 'chat' | 'fallback' | 'title' | 'embedding'
export type ModelInfo = { role: ModelRole; provider: string; model: string; ready: boolean }

/** Whether the provider's credential is present. Never returns the value itself. */
function providerReady(provider: string): boolean {
  switch (provider) {
    case 'groq':
      return !!env.GROQ_API_KEY
    case 'google':
      return !!env.GOOGLE_GENERATIVE_AI_API_KEY
    case 'openai':
      return !!env.OPENAI_API_KEY
    case 'anthropic':
      return !!env.ANTHROPIC_API_KEY
    case 'gateway':
      return true
    default:
      return false
  }
}

/** Non-secret description of the configured models, for the UI. */
export function modelOverview(): Array<ModelInfo> {
  const specs: Array<[ModelRole, string | null]> = [
    ['chat', chatModelSpec()],
    ['fallback', fallbackModelSpec()],
    ['title', titleModelSpec()],
    ['embedding', env.EMBEDDING_MODEL ?? DEFAULTS.embedding],
  ]
  const out: Array<ModelInfo> = []
  for (const [role, spec] of specs) {
    if (!spec) continue
    try {
      const { provider, model } = parseSpec(spec)
      out.push({ role, provider, model, ready: providerReady(provider) })
    } catch {
      out.push({ role, provider: 'unknown', model: spec, ready: false })
    }
  }
  return out
}

// ------------------------------------------------------- user-selectable

export const EFFORTS = ['low', 'medium', 'high'] as const
export type Effort = (typeof EFFORTS)[number]

/**
 * Chat models users can pick, with display names. Each one was checked with
 * the app's keys for streaming + tool calls (2026-12-14). Models that take a
 * reasoning level get the Bajo/Medio/Alto control.
 */
const CHAT_MODEL_CATALOG: Record<string, { label: string; efforts: boolean }> = {
  'groq:openai/gpt-oss-120b': { label: 'GPT-OSS 120B', efforts: true },
  'groq:openai/gpt-oss-20b': { label: 'GPT-OSS 20B', efforts: true },
  'groq:qwen/qwen3.8-27b': { label: 'Qwen 3.8 27B', efforts: false },
  'openai:gpt-5.5': { label: 'GPT-5.5', efforts: true },
  'openai:gpt-5.4-mini': { label: 'GPT-5.4 mini', efforts: true },
  'google:gemini-3.5-flash-lite': { label: 'Gemini 3.5 Flash-Lite', efforts: true },
  'google:gemini-flash-lite-latest': { label: 'Gemini Flash-Lite', efforts: true },
}

export type ChatModelOption = {
  spec: string
  provider: string
  model: string
  label: string
  efforts: boolean
  ready: boolean
  isDefault: boolean
}

/** The allowlist of chat models; the configured default is always first. */
export function chatModelOptions(): Array<ChatModelOption> {
  const defaultSpec = chatModelSpec()
  const listed = env.CHAT_MODEL_OPTIONS
    ? env.CHAT_MODEL_OPTIONS.split(',').map((s) => s.trim()).filter(Boolean)
    : Object.keys(CHAT_MODEL_CATALOG)
  const specs = [defaultSpec, ...listed.filter((s) => s !== defaultSpec)]
  const out: Array<ChatModelOption> = []
  for (const spec of specs) {
    let parsed: { provider: string; model: string }
    try {
      parsed = parseSpec(spec)
    } catch {
      continue
    }
    const known = CHAT_MODEL_CATALOG[spec] as { label: string; efforts: boolean } | undefined
    out.push({
      spec,
      ...parsed,
      label: known?.label ?? parsed.model,
      efforts: known?.efforts ?? /gpt-oss|gpt-5|gpt-6|^o\d|gemini-3/.test(parsed.model),
      ready: providerReady(parsed.provider),
      isDefault: spec === defaultSpec,
    })
  }
  return out
}

/** Validates a user's pick against the allowlist; null means "use the default". */
export function resolveChatChoice(spec: string | undefined | null): ChatModelOption | null {
  if (!spec) return null
  return chatModelOptions().find((o) => o.spec === spec && o.ready) ?? null
}
