import { defineApp } from 'convex/server'
import { v } from 'convex/values'
import agent from '@convex-dev/agent/convex.config'
import rag from '@convex-dev/rag/convex.config.js'

// Model choices use "provider:model" specs (see convex/lib/ai.ts). Provider
// API keys (GROQ_API_KEY, GOOGLE_GENERATIVE_AI_API_KEY, OPENAI_API_KEY,
// ANTHROPIC_API_KEY) are read by the provider SDKs on the server only.
const app = defineApp({
  env: {
    // Clerk Frontend API URL (the token issuer). See convex/auth.config.ts.
    CLERK_JWT_ISSUER_DOMAIN: v.string(),
    CHAT_MODEL: v.optional(v.string()),
    CHAT_FALLBACK_MODEL: v.optional(v.string()),
    CHAT_MODEL_OPTIONS: v.optional(v.string()),
    TITLE_MODEL: v.optional(v.string()),
    EMBEDDING_MODEL: v.optional(v.string()),
    EMBEDDING_DIMENSION: v.optional(v.string()),
    GROQ_API_KEY: v.optional(v.string()),
    GOOGLE_GENERATIVE_AI_API_KEY: v.optional(v.string()),
    OPENAI_API_KEY: v.optional(v.string()),
    ANTHROPIC_API_KEY: v.optional(v.string()),
  },
})

app.use(agent)
app.use(rag)

export default app
