import { ConvexError, v } from 'convex/values'

/** Interface languages. Spanish is the default. */
export type Language = 'es' | 'en'
export const vLanguage = v.union(v.literal('es'), v.literal('en'))

/** Text the server sends to the UI in both languages; the client shows one. */
export type Bilingual = { es: string; en: string }

export function bi(es: string, en: string): Bilingual {
  return { es, en }
}

/**
 * Throws a user-facing error in both languages. The client's `errorMessage`
 * picks the one matching the interface language.
 */
export function fail(es: string, en: string): never {
  throw new ConvexError({ es, en })
}
