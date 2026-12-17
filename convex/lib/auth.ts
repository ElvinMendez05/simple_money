import { fail } from './i18n'
import { todayIn } from './dates'
import type { Doc, Id, TableNames } from '../_generated/dataModel'
import type { MutationCtx, QueryCtx } from '../_generated/server'

type Ctx = QueryCtx | MutationCtx

/** The app user for the verified Clerk token, or null (signed out or not stored yet). */
export async function currentUser(ctx: Ctx): Promise<Doc<'users'> | null> {
  const identity = await ctx.auth.getUserIdentity()
  if (!identity) return null
  return await ctx.db
    .query('users')
    .withIndex('by_token', (q) => q.eq('tokenIdentifier', identity.tokenIdentifier))
    .unique()
}

/** Resolves the signed-in user on the server. Never trust a client user id. */
export async function requireUserId(ctx: Ctx): Promise<Id<'users'>> {
  const user = await currentUser(ctx)
  if (!user) fail('No has iniciado sesión.', 'You’re not signed in.')
  return user._id
}

export async function optionalUserId(ctx: Ctx): Promise<Id<'users'> | null> {
  return (await currentUser(ctx))?._id ?? null
}

type OwnedTable = {
  [T in TableNames]: Doc<T> extends { userId: Id<'users'> } ? T : never
}[TableNames]

/**
 * Loads a document and checks it belongs to `userId`. Missing and foreign
 * documents produce the same error so ids cannot be probed.
 */
export async function getOwned<T extends OwnedTable>(
  ctx: Ctx,
  table: T,
  id: Id<T>,
  userId: Id<'users'>,
): Promise<Doc<T>> {
  const doc = (await ctx.db.get(table, id)) as (Doc<T> & { userId: Id<'users'> }) | null
  if (!doc || doc.userId !== userId) fail('Registro no encontrado.', 'Record not found.')
  return doc
}

export async function getProfile(ctx: Ctx, userId: Id<'users'>) {
  return await ctx.db
    .query('profiles')
    .withIndex('by_user', (q) => q.eq('userId', userId))
    .unique()
}

export async function requireProfile(ctx: Ctx, userId: Id<'users'>) {
  const profile = await getProfile(ctx, userId)
  if (!profile) fail('Completa la configuración inicial primero.', 'Finish the initial setup first.')
  return profile
}

export async function userToday(ctx: Ctx, userId: Id<'users'>): Promise<string> {
  const profile = await getProfile(ctx, userId)
  return todayIn(profile?.timeZone ?? 'UTC')
}
