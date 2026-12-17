/**
 * Budget writes shared by the app's mutations (`budgets.ts`) and the
 * assistant's confirmed actions (`aiActions.ts`). Each validates before
 * writing.
 */
import { getOwned } from './auth'
import { addMonths, isMonth } from './dates'
import { fail } from './i18n'
import type { MutationCtx } from '../_generated/server'
import type { Id } from '../_generated/dataModel'

/** Creates or updates the limit of one expense category for a month. */
export async function setBudget(
  ctx: MutationCtx,
  userId: Id<'users'>,
  args: { month: string; categoryId: Id<'categories'>; limit: number },
) {
  if (!isMonth(args.month)) fail('Mes inválido.', 'Invalid month.')
  if (!Number.isSafeInteger(args.limit) || args.limit < 0)
    fail('Límite inválido.', 'Invalid limit.')
  const cat = await getOwned(ctx, 'categories', args.categoryId, userId)
  if (cat.kind !== 'expense')
    fail(
      'Solo se presupuestan categorías de gasto.',
      'Only expense categories can be budgeted.',
    )
  const existing = await ctx.db
    .query('budgets')
    .withIndex('by_user_month_category', (q) =>
      q
        .eq('userId', userId)
        .eq('month', args.month)
        .eq('categoryId', args.categoryId),
    )
    .unique()
  if (existing) {
    await ctx.db.patch('budgets', existing._id, { limit: args.limit })
    return existing._id
  }
  return await ctx.db.insert('budgets', {
    userId,
    month: args.month,
    categoryId: args.categoryId,
    limit: args.limit,
  })
}

export async function removeBudget(
  ctx: MutationCtx,
  userId: Id<'users'>,
  id: Id<'budgets'>,
) {
  await getOwned(ctx, 'budgets', id, userId)
  await ctx.db.delete('budgets', id)
}

/**
 * Copies every budget line from `fromMonth` (default: the month before) into
 * `toMonth`. Lines that already exist in the target month are overwritten
 * only when `overwrite`.
 */
export async function copyBudgetMonth(
  ctx: MutationCtx,
  userId: Id<'users'>,
  args: { fromMonth?: string; toMonth: string; overwrite?: boolean },
) {
  if (!isMonth(args.toMonth)) fail('Mes inválido.', 'Invalid month.')
  const fromMonth = args.fromMonth ?? addMonths(args.toMonth, -1)
  if (!isMonth(fromMonth) || fromMonth === args.toMonth)
    fail('Mes de origen inválido.', 'Invalid source month.')
  const source = await ctx.db
    .query('budgets')
    .withIndex('by_user_month_category', (q) =>
      q.eq('userId', userId).eq('month', fromMonth),
    )
    .collect()
  if (source.length === 0)
    fail(
      'El mes de origen no tiene presupuesto.',
      'The source month has no budget.',
    )
  let copied = 0
  for (const b of source) {
    const existing = await ctx.db
      .query('budgets')
      .withIndex('by_user_month_category', (q) =>
        q
          .eq('userId', userId)
          .eq('month', args.toMonth)
          .eq('categoryId', b.categoryId),
      )
      .unique()
    if (existing) {
      if (args.overwrite) {
        await ctx.db.patch('budgets', existing._id, { limit: b.limit })
        copied++
      }
      continue
    }
    await ctx.db.insert('budgets', {
      userId,
      month: args.toMonth,
      categoryId: b.categoryId,
      limit: b.limit,
    })
    copied++
  }
  return { copied, fromMonth }
}
