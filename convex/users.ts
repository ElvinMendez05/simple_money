import { mutation } from './_generated/server'
import { fail } from './lib/i18n'

/**
 * Creates or refreshes the app user for the signed-in Clerk identity.
 * The client calls this once after Clerk signs in; every other function
 * resolves the user from the same verified token (see lib/auth.ts).
 */
export const store = mutation({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity()
    if (!identity) fail('No has iniciado sesión.', 'You’re not signed in.')
    const name = identity.name ?? identity.preferredUsername ?? identity.nickname ?? undefined
    const email = identity.email ?? undefined
    const existing = await ctx.db
      .query('users')
      .withIndex('by_token', (q) => q.eq('tokenIdentifier', identity.tokenIdentifier))
      .unique()
    if (existing) {
      if (existing.name !== name || existing.email !== email) {
        await ctx.db.patch('users', existing._id, { name, email })
      }
      return existing._id
    }
    return await ctx.db.insert('users', { tokenIdentifier: identity.tokenIdentifier, name, email })
  },
})
