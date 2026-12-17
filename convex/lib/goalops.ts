/**
 * Goal writes shared by the app's mutations (`goals.ts`) and the assistant's
 * confirmed actions (`aiActions.ts`), so both follow exactly the same rules.
 * Every function validates before it writes anything.
 */
import { getOwned, userToday } from './auth'
import { isDate } from './dates'
import { assertAmount } from './ledger'
import { fail } from './i18n'
import type { MutationCtx, QueryCtx } from '../_generated/server'
import type { Id } from '../_generated/dataModel'

export type GoalFields = {
  name: string
  targetAmount: number
  deadline?: string
  isEmergencyFund: boolean
  plannedMonthly?: number
}

export function cleanGoal(args: GoalFields) {
  const name = args.name.trim().slice(0, 60)
  if (!name) fail('El nombre es obligatorio.', 'Name is required.')
  assertAmount(args.targetAmount)
  if (args.deadline && !isDate(args.deadline))
    fail('Fecha límite inválida.', 'Invalid deadline.')
  if (
    args.plannedMonthly !== undefined &&
    (!Number.isSafeInteger(args.plannedMonthly) || args.plannedMonthly < 0)
  ) {
    fail('Aporte mensual inválido.', 'Invalid monthly contribution.')
  }
  return { name, deadline: args.deadline || undefined }
}

export async function createGoal(
  ctx: MutationCtx,
  userId: Id<'users'>,
  args: GoalFields,
) {
  const { name, deadline } = cleanGoal(args)
  return await ctx.db.insert('goals', {
    userId,
    name,
    targetAmount: args.targetAmount,
    deadline,
    isEmergencyFund: args.isEmergencyFund,
    plannedMonthly: args.plannedMonthly,
    reserved: 0,
    archived: false,
  })
}

export async function updateGoal(
  ctx: MutationCtx,
  userId: Id<'users'>,
  id: Id<'goals'>,
  args: GoalFields,
) {
  await getOwned(ctx, 'goals', id, userId)
  const { name, deadline } = cleanGoal(args)
  await ctx.db.patch('goals', id, {
    name,
    targetAmount: args.targetAmount,
    deadline,
    isEmergencyFund: args.isEmergencyFund,
    plannedMonthly: args.plannedMonthly,
  })
}

/** Amount of `goalId` currently held in `accountId`. */
export async function heldIn(
  ctx: QueryCtx,
  goalId: Id<'goals'>,
  accountId: Id<'accounts'>,
) {
  const rows = await ctx.db
    .query('goalAllocations')
    .withIndex('by_goal_account', (q) =>
      q.eq('goalId', goalId).eq('accountId', accountId),
    )
    .collect()
  return rows.reduce((s, r) => s + r.amount, 0)
}

type MoveArgs = {
  goalId: Id<'goals'>
  accountId: Id<'accounts'>
  amount: number
  note?: string
}

/**
 * Reserves money from an account for a goal. The account balance does not
 * change; its free cash (balance − reserved) goes down. Reservations cannot
 * exceed the account's free cash or what's left to reach the goal.
 */
export async function reserveForGoal(
  ctx: MutationCtx,
  userId: Id<'users'>,
  args: MoveArgs,
) {
  assertAmount(args.amount)
  const goal = await getOwned(ctx, 'goals', args.goalId, userId)
  const account = await getOwned(ctx, 'accounts', args.accountId, userId)
  if (goal.archived) fail('La meta está archivada.', 'The goal is archived.')
  if (account.archived)
    fail('La cuenta está archivada.', 'The account is archived.')
  const free = account.balance - account.reserved
  if (args.amount > free) {
    fail(
      'No hay suficiente dinero libre en esa cuenta para reservar ese monto.',
      'There isn’t enough free money in that account to set aside that amount.',
    )
  }
  const remaining = goal.targetAmount - goal.reserved
  if (args.amount > remaining) {
    fail(
      'Ese monto supera lo que falta para completar la meta.',
      'That amount is more than what’s left to reach the goal.',
    )
  }
  await ctx.db.insert('goalAllocations', {
    userId,
    goalId: goal._id,
    accountId: account._id,
    amount: args.amount,
    date: await userToday(ctx, userId),
    note: args.note?.trim().slice(0, 120) || undefined,
  })
  await ctx.db.patch('accounts', account._id, {
    reserved: account.reserved + args.amount,
  })
  await ctx.db.patch('goals', goal._id, {
    reserved: goal.reserved + args.amount,
  })
}

/** Releases reserved money back to the account's free cash. */
export async function releaseFromGoal(
  ctx: MutationCtx,
  userId: Id<'users'>,
  args: MoveArgs,
) {
  assertAmount(args.amount)
  const goal = await getOwned(ctx, 'goals', args.goalId, userId)
  const account = await getOwned(ctx, 'accounts', args.accountId, userId)
  const held = await heldIn(ctx, goal._id, account._id)
  if (args.amount > held) {
    fail(
      'No puedes liberar más de lo reservado en esa cuenta para esta meta.',
      'You can’t release more than is set aside in that account for this goal.',
    )
  }
  await ctx.db.insert('goalAllocations', {
    userId,
    goalId: goal._id,
    accountId: account._id,
    amount: -args.amount,
    date: await userToday(ctx, userId),
    note: args.note?.trim().slice(0, 120) || undefined,
  })
  await ctx.db.patch('accounts', account._id, {
    reserved: account.reserved - args.amount,
  })
  await ctx.db.patch('goals', goal._id, {
    reserved: goal.reserved - args.amount,
  })
}

/** Deletes a goal, releasing every reservation it holds first. */
export async function removeGoal(
  ctx: MutationCtx,
  userId: Id<'users'>,
  id: Id<'goals'>,
) {
  const goal = await getOwned(ctx, 'goals', id, userId)
  const allocations = await ctx.db
    .query('goalAllocations')
    .withIndex('by_goal', (q) => q.eq('goalId', goal._id))
    .collect()
  const byAccount = new Map<Id<'accounts'>, number>()
  for (const a of allocations)
    byAccount.set(a.accountId, (byAccount.get(a.accountId) ?? 0) + a.amount)
  for (const [accountId, held] of byAccount) {
    const account = await ctx.db.get('accounts', accountId)
    if (account && held !== 0) {
      await ctx.db.patch('accounts', accountId, {
        reserved: account.reserved - held,
      })
    }
  }
  for (const a of allocations) await ctx.db.delete('goalAllocations', a._id)
  await ctx.db.delete('goals', goal._id)
}
