import { fail } from './i18n'
import type { Doc, Id } from '../_generated/dataModel'
import type { MutationCtx } from '../_generated/server'

/**
 * Single place where a transaction changes derived state. Every create,
 * edit and delete goes through `applyTransaction(ctx, tx, +1 | -1)` inside the
 * same mutation, so account balances and monthly totals are always
 * consistent with the transaction rows (Convex mutations are transactional).
 */

export type TxShape = Pick<
  Doc<'transactions'>,
  'userId' | 'type' | 'amount' | 'month' | 'accountId' | 'categoryId' | 'transferSide' | 'recurringId'
>

/** Effect of a transaction leg on its account balance. */
export function balanceEffect(tx: Pick<TxShape, 'type' | 'amount' | 'transferSide'>): number {
  if (tx.type === 'income') return tx.amount
  if (tx.type === 'expense') return -tx.amount
  return tx.transferSide === 'in' ? tx.amount : -tx.amount
}

export const categoryKey = (categoryId: Id<'categories'> | undefined) => categoryId ?? 'none'

export async function applyTransaction(ctx: MutationCtx, tx: TxShape, sign: 1 | -1) {
  const account = await ctx.db.get('accounts', tx.accountId)
  if (!account || account.userId !== tx.userId) fail('Cuenta no encontrada.', 'Account not found.')
  await ctx.db.patch('accounts', account._id, {
    balance: account.balance + sign * balanceEffect(tx),
  })

  // Transfers move money between accounts: they never count as income or expense.
  if (tx.type === 'transfer') return

  const key = categoryKey(tx.categoryId)
  const row = await ctx.db
    .query('monthlyStats')
    .withIndex('by_user_month_category', (q) =>
      q.eq('userId', tx.userId).eq('month', tx.month).eq('categoryKey', key),
    )
    .unique()
  const income = tx.type === 'income' ? sign * tx.amount : 0
  const expense = tx.type === 'expense' ? sign * tx.amount : 0
  const recurringExpense = tx.type === 'expense' && tx.recurringId ? sign * tx.amount : 0
  if (row) {
    const next = {
      income: row.income + income,
      expense: row.expense + expense,
      recurringExpense: row.recurringExpense + recurringExpense,
      count: row.count + sign,
    }
    if (next.count <= 0) await ctx.db.delete('monthlyStats', row._id)
    else await ctx.db.patch('monthlyStats', row._id, next)
  } else if (sign === 1) {
    await ctx.db.insert('monthlyStats', {
      userId: tx.userId,
      month: tx.month,
      categoryKey: key,
      income,
      expense,
      recurringExpense,
      count: 1,
    })
  }
}

export function assertAmount(amount: number) {
  if (!Number.isSafeInteger(amount) || amount <= 0) {
    fail('El monto debe ser mayor que cero.', 'The amount must be greater than zero.')
  }
}

export function buildSearchText(parts: Array<string | undefined>) {
  return parts
    .filter(Boolean)
    .join(' ')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
}
