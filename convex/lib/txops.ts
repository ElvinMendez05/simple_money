import { v } from 'convex/values'
import { vTxType } from '../schema'
import { getOwned, getProfile } from './auth'
import { isDate, monthOf } from './dates'
import { applyTransaction, assertAmount, buildSearchText } from './ledger'
import { fail } from './i18n'
import type {Infer} from 'convex/values';
import type { MutationCtx } from '../_generated/server'
import type { Doc, Id } from '../_generated/dataModel'

export const vTxInput = v.object({
  type: vTxType,
  amount: v.number(),
  date: v.string(),
  accountId: v.id('accounts'),
  toAccountId: v.optional(v.id('accounts')),
  categoryId: v.optional(v.id('categories')),
  note: v.optional(v.string()),
})
export type TxInput = Infer<typeof vTxInput>

type Validated = {
  input: TxInput
  account: Doc<'accounts'>
  toAccount?: Doc<'accounts'>
  category?: Doc<'categories'>
  note?: string
}

async function validate(
  ctx: MutationCtx,
  userId: Id<'users'>,
  input: TxInput,
  allowArchived: Set<string> = new Set(),
): Promise<Validated> {
  assertAmount(input.amount)
  if (!isDate(input.date)) fail('Fecha inválida.', 'Invalid date.')
  const account = await getOwned(ctx, 'accounts', input.accountId, userId)
  if (account.archived && !allowArchived.has(account._id)) {
    fail('La cuenta está archivada.', 'The account is archived.')
  }
  const note = input.note?.trim().slice(0, 200) || undefined
  if (input.type === 'transfer') {
    if (!input.toAccountId) fail('Elige la cuenta de destino.', 'Choose the destination account.')
    if (input.toAccountId === input.accountId) {
      fail('Las cuentas de origen y destino deben ser distintas.', 'The source and destination accounts must be different.')
    }
    const toAccount = await getOwned(ctx, 'accounts', input.toAccountId, userId)
    if (toAccount.archived && !allowArchived.has(toAccount._id)) {
      fail('La cuenta de destino está archivada.', 'The destination account is archived.')
    }
    return { input, account, toAccount, note }
  }
  let category: Doc<'categories'> | undefined
  if (input.categoryId) {
    category = await getOwned(ctx, 'categories', input.categoryId, userId)
    if (category.kind !== input.type) {
      if (input.type === 'income') {
        fail('Elige una categoría de ingresos.', 'Choose an income category.')
      }
      fail('Elige una categoría de gastos.', 'Choose an expense category.')
    }
  }
  return { input, account, category, note }
}

async function insertValidated(
  ctx: MutationCtx,
  userId: Id<'users'>,
  val: Validated,
  extra: { recurringId?: Id<'recurring'> } = {},
): Promise<Id<'transactions'>> {
  const { input, note } = val
  const base = {
    userId,
    amount: input.amount,
    date: input.date,
    month: monthOf(input.date),
    note,
  }
  if (input.type === 'transfer') {
    const searchText = buildSearchText([
      note,
      'transferencia',
      val.account.name,
      val.toAccount!.name,
    ])
    const outId = await ctx.db.insert('transactions', {
      ...base,
      type: 'transfer',
      accountId: val.account._id,
      transferSide: 'out',
      searchText,
    })
    const transferGroup = outId as string
    await ctx.db.patch('transactions', outId, { transferGroup })
    const inId = await ctx.db.insert('transactions', {
      ...base,
      type: 'transfer',
      accountId: val.toAccount!._id,
      transferSide: 'in',
      transferGroup,
      searchText,
    })
    const outLeg = (await ctx.db.get('transactions', outId))!
    const inLeg = (await ctx.db.get('transactions', inId))!
    await applyTransaction(ctx, outLeg, 1)
    await applyTransaction(ctx, inLeg, 1)
    return outId
  }
  const id = await ctx.db.insert('transactions', {
    ...base,
    type: input.type,
    accountId: val.account._id,
    categoryId: val.category?._id,
    recurringId: extra.recurringId,
    searchText: buildSearchText([note, val.category?.name]),
  })
  await applyTransaction(ctx, (await ctx.db.get('transactions', id))!, 1)
  return id
}

export async function createTransaction(
  ctx: MutationCtx,
  userId: Id<'users'>,
  input: TxInput,
  extra: { recurringId?: Id<'recurring'> } = {},
) {
  const val = await validate(ctx, userId, input)
  const id = await insertValidated(ctx, userId, val, extra)
  const profile = await getProfile(ctx, userId)
  if (profile && profile.onboardingStep === 'transaction') {
    await ctx.db.patch('profiles', profile._id, { onboardingStep: 'done' })
  }
  return id
}

/** Both legs of a transfer, or just the transaction itself. */
export async function legsOf(ctx: MutationCtx, tx: Doc<'transactions'>) {
  if (tx.type !== 'transfer' || !tx.transferGroup) return [tx]
  return await ctx.db
    .query('transactions')
    .withIndex('by_transferGroup', (q) => q.eq('transferGroup', tx.transferGroup))
    .collect()
}

export async function deleteTransaction(ctx: MutationCtx, userId: Id<'users'>, id: Id<'transactions'>) {
  const tx = await getOwned(ctx, 'transactions', id, userId)
  for (const leg of await legsOf(ctx, tx)) {
    if (leg.userId !== userId) continue
    await applyTransaction(ctx, leg, -1)
    await ctx.db.delete('transactions', leg._id)
  }
}

/**
 * Edits a transaction. Old effects are reversed and new ones applied in the
 * same mutation. The id is preserved unless the type changes to or from a
 * transfer (the old legs are replaced).
 */
export async function updateTransaction(
  ctx: MutationCtx,
  userId: Id<'users'>,
  id: Id<'transactions'>,
  input: TxInput,
): Promise<Id<'transactions'>> {
  const tx = await getOwned(ctx, 'transactions', id, userId)
  const legs = await legsOf(ctx, tx)
  // Editing a historic transaction in an archived account is allowed.
  const val = await validate(ctx, userId, input, new Set(legs.map((l) => l.accountId as string)))
  for (const leg of legs) await applyTransaction(ctx, leg, -1)

  const wasTransfer = tx.type === 'transfer'
  const isTransfer = input.type === 'transfer'
  if (wasTransfer !== isTransfer) {
    for (const leg of legs) await ctx.db.delete('transactions', leg._id)
    return await insertValidated(ctx, userId, val, { recurringId: tx.recurringId })
  }

  const month = monthOf(input.date)
  const note = val.note
  if (isTransfer) {
    const out = legs.find((l) => l.transferSide === 'out') ?? legs[0]
    const inn = legs.find((l) => l.transferSide === 'in')
    const searchText = buildSearchText([note, 'transferencia', val.account.name, val.toAccount!.name])
    await ctx.db.patch('transactions', out._id, {
      amount: input.amount, date: input.date, month, note, accountId: val.account._id, searchText,
    })
    if (inn) {
      await ctx.db.patch('transactions', inn._id, {
        amount: input.amount, date: input.date, month, note, accountId: val.toAccount!._id, searchText,
      })
    }
    for (const leg of await legsOf(ctx, (await ctx.db.get('transactions', out._id))!)) {
      await applyTransaction(ctx, leg, 1)
    }
    return out._id
  }

  await ctx.db.patch('transactions', tx._id, {
    type: input.type,
    amount: input.amount,
    date: input.date,
    month,
    note,
    accountId: val.account._id,
    categoryId: val.category?._id,
    searchText: buildSearchText([note, val.category?.name]),
  })
  await applyTransaction(ctx, (await ctx.db.get('transactions', tx._id))!, 1)
  return tx._id
}
