import { v } from 'convex/values'
import { mutation, query } from './_generated/server'
import { currentUser, getProfile, requireUserId } from './lib/auth'
import { CURRENCIES } from './lib/money'
import { todayIn } from './lib/dates'
import { bi, fail, vLanguage } from './lib/i18n'
import type { Bilingual } from './lib/i18n'

/** Starter categories, named in the language the user signed up with. */
const DEFAULT_CATEGORIES: Array<{
  name: Bilingual
  kind: 'income' | 'expense'
  color: string
}> = [
  { name: bi('Vivienda', 'Housing'), kind: 'expense', color: '#2f6690' },
  { name: bi('Supermercado', 'Groceries'), kind: 'expense', color: '#0a7a5a' },
  { name: bi('Restaurantes', 'Restaurants'), kind: 'expense', color: '#e0a030' },
  { name: bi('Transporte', 'Transportation'), kind: 'expense', color: '#5a9fc0' },
  { name: bi('Servicios', 'Utilities'), kind: 'expense', color: '#7c6aa8' },
  { name: bi('Salud', 'Health'), kind: 'expense', color: '#c0605a' },
  { name: bi('Ocio', 'Entertainment'), kind: 'expense', color: '#b86a92' },
  { name: bi('Educación', 'Education'), kind: 'expense', color: '#5a9e8c' },
  { name: bi('Otros gastos', 'Other expenses'), kind: 'expense', color: '#7a8a84' },
  { name: bi('Salario', 'Salary'), kind: 'income', color: '#0a7a5a' },
  { name: bi('Otros ingresos', 'Other income'), kind: 'income', color: '#6f9a3c' },
]

/** The signed-in user's profile and onboarding state (null when signed out). */
export const me = query({
  args: {},
  handler: async (ctx) => {
    const user = await currentUser(ctx)
    if (!user) return null
    const userId = user._id
    const profile = await getProfile(ctx, userId)
    return {
      userId,
      username: user.name ?? user.email ?? null,
      profile,
      today: todayIn(profile?.timeZone ?? 'UTC'),
    }
  },
})

/**
 * Onboarding step 1: choose currency (and record the browser time zone). A new
 * profile also stores the interface language, which names the starter
 * categories.
 */
export const setupCurrency = mutation({
  args: {
    currency: v.string(),
    timeZone: v.string(),
    locale: v.string(),
    language: v.optional(vLanguage),
  },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx)
    if (!CURRENCIES.some((c) => c.code === args.currency)) {
      fail('Moneda no soportada.', 'Unsupported currency.')
    }
    const existing = await getProfile(ctx, userId)
    if (existing) {
      const hasTx = await ctx.db
        .query('transactions')
        .withIndex('by_user_date', (q) => q.eq('userId', userId))
        .first()
      if (hasTx && existing.currency !== args.currency) {
        fail(
          'La moneda no se puede cambiar después de registrar transacciones.',
          'The currency can’t be changed after you’ve recorded transactions.',
        )
      }
      await ctx.db.patch('profiles', existing._id, {
        currency: args.currency,
        timeZone: safeTimeZone(args.timeZone),
        onboardingStep:
          existing.onboardingStep === 'currency'
            ? 'account'
            : existing.onboardingStep,
      })
      return
    }
    const language = args.language ?? 'es'
    await ctx.db.insert('profiles', {
      userId,
      currency: args.currency,
      timeZone: safeTimeZone(args.timeZone),
      locale: args.locale.slice(0, 20) || 'es',
      language,
      onboardingStep: 'account',
    })
    for (const c of DEFAULT_CATEGORIES) {
      await ctx.db.insert('categories', {
        userId,
        name: c.name[language],
        kind: c.kind,
        color: c.color,
        archived: false,
      })
    }
  },
})

export const updateSettings = mutation({
  args: {
    displayName: v.optional(v.string()),
    timeZone: v.optional(v.string()),
    expectedMonthlyIncome: v.optional(v.union(v.number(), v.null())),
  },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx)
    const profile = await getProfile(ctx, userId)
    if (!profile) fail('Perfil no encontrado.', 'Profile not found.')
    const patch: Record<string, unknown> = {}
    if (args.displayName !== undefined)
      patch.displayName = args.displayName.slice(0, 60)
    if (args.timeZone !== undefined)
      patch.timeZone = safeTimeZone(args.timeZone)
    if (args.expectedMonthlyIncome !== undefined) {
      if (
        args.expectedMonthlyIncome !== null &&
        (!Number.isSafeInteger(args.expectedMonthlyIncome) ||
          args.expectedMonthlyIncome < 0)
      ) {
        fail('Ingreso inválido.', 'Invalid income.')
      }
      patch.expectedMonthlyIncome = args.expectedMonthlyIncome ?? undefined
    }
    await ctx.db.patch('profiles', profile._id, patch)
  },
})

/** Saves the interface language so it follows the user to other devices. */
export const setLanguage = mutation({
  args: { language: vLanguage },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx)
    const profile = await getProfile(ctx, userId)
    if (!profile) return
    if (profile.language !== args.language)
      await ctx.db.patch('profiles', profile._id, { language: args.language })
  },
})

/** Lets a user skip the remaining onboarding steps. */
export const finishOnboarding = mutation({
  args: {},
  handler: async (ctx) => {
    const userId = await requireUserId(ctx)
    const profile = await getProfile(ctx, userId)
    if (!profile) fail('Perfil no encontrado.', 'Profile not found.')
    await ctx.db.patch('profiles', profile._id, { onboardingStep: 'done' })
  },
})

function safeTimeZone(tz: string): string {
  try {
    todayIn(tz)
    new Intl.DateTimeFormat('en', { timeZone: tz })
    return tz
  } catch {
    return 'UTC'
  }
}
