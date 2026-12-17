/**
 * Changes the assistant can propose: create/edit/delete goals, reserve and
 * release goal money, create/edit/delete transactions, and set, remove or
 * copy budgets.
 *
 * Flow and safety:
 * 1. The model calls a write tool (`assistant.ts`, `needsApproval: true`), so
 *    generation pauses and nothing is written.
 * 2. The chat shows a confirmation card. Its contents come from `preview`,
 *    which resolves names to the signed-in user's own records, formats the
 *    amounts and runs the same checks as the real write. The user sees what
 *    the server will do, not what the model claims.
 * 3. Only after the user confirms (`chat.respondToApproval`) does the tool run
 *    `execute`, which plans again from fresh data and calls the same shared
 *    helpers as the app's own mutations (`lib/goalops`, `lib/budgetops`,
 *    `lib/txops`). Each approved call writes at most once (`aiActions`).
 *
 * The user id always comes from the server (auth, or the thread owner); the
 * model can only refer to records by name, or to a transaction by the id the
 * read tools returned, and every lookup is scoped to that user.
 */
import { ConvexError, v } from 'convex/values'
import { z } from 'zod'
import { internalMutation, query } from './_generated/server'
import { currentUser, getProfile } from './lib/auth'
import {
  addMonths,
  dateLabel,
  isDate,
  isMonth,
  monthLabel,
  todayIn,
} from './lib/dates'
import { formatMoney, toMinor } from './lib/money'
import { goalProgress } from './lib/plan'
import { toGoalInput } from './reports'
import {
  cleanGoal,
  createGoal,
  heldIn,
  releaseFromGoal,
  removeGoal,
  reserveForGoal,
  updateGoal,
} from './lib/goalops'
import { copyBudgetMonth, removeBudget, setBudget } from './lib/budgetops'
import {
  createTransaction,
  deleteTransaction,
  updateTransaction,
} from './lib/txops'
import { fail } from './lib/i18n'
import type { Bilingual, Language } from './lib/i18n'
import type { TxInput } from './lib/txops'
import type { MutationCtx, QueryCtx } from './_generated/server'
import type { Doc, Id } from './_generated/dataModel'

// ------------------------------------------------------------------ inputs

const money = z.number().positive().max(1e12)
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)
const month = z.string().regex(/^\d{4}-\d{2}$/)
const name = z.string().trim().min(1).max(80)
const note = z.string().max(200)

/** Input schemas of the write tools; shared with `assistant.ts`. */
export const ACTION_INPUTS = {
  createGoal: z.object({
    name: name.describe('Goal name, e.g. "Viaje a Samaná"'),
    targetAmount: money.describe(
      'Target amount in major currency units, e.g. 50000',
    ),
    deadline: date.nullish().describe('Optional deadline, YYYY-MM-DD'),
    isEmergencyFund: z
      .boolean()
      .nullish()
      .describe('True if this goal is the emergency fund'),
    plannedMonthly: money
      .nullish()
      .describe('Optional planned monthly contribution, major units'),
  }),
  updateGoal: z.object({
    goal: name.describe(
      'Current name of the goal to change, exactly as listed by getDateContext',
    ),
    newName: name.nullish(),
    targetAmount: money.nullish().describe('New target, major units'),
    deadline: date.nullish().describe('New deadline, YYYY-MM-DD'),
    clearDeadline: z
      .boolean()
      .nullish()
      .describe('True to remove the deadline'),
    isEmergencyFund: z.boolean().nullish(),
    plannedMonthly: money
      .nullish()
      .describe('New planned monthly contribution, major units'),
    clearPlannedMonthly: z
      .boolean()
      .nullish()
      .describe('True to remove the planned contribution'),
  }),
  reserveForGoal: z.object({
    goal: name.describe('Goal name'),
    account: name.describe('Account to set the money aside from'),
    amount: money.describe('Amount, major units'),
    note: note.nullish(),
  }),
  releaseFromGoal: z.object({
    goal: name.describe('Goal name'),
    account: name.describe('Account holding the reserved money'),
    amount: money.describe('Amount, major units'),
    note: note.nullish(),
  }),
  deleteGoal: z.object({ goal: name.describe('Goal name') }),
  createTransaction: z.object({
    type: z.enum(['expense', 'income', 'transfer']),
    amount: money.describe('Amount, major units, always positive'),
    date: date.describe(
      'Transaction date, YYYY-MM-DD (usually today from getDateContext)',
    ),
    account: name.describe('Account name (the source account for transfers)'),
    toAccount: name.nullish().describe('Destination account; transfers only'),
    category: name
      .nullish()
      .describe('Category name matching the type; not for transfers'),
    note: note.nullish(),
  }),
  updateTransaction: z.object({
    transactionId: z
      .string()
      .min(1)
      .max(64)
      .describe('The `id` returned by listTransactions'),
    type: z.enum(['expense', 'income', 'transfer']).nullish(),
    amount: money.nullish(),
    date: date.nullish(),
    account: name.nullish(),
    toAccount: name.nullish(),
    category: name.nullish(),
    clearCategory: z.boolean().nullish(),
    note: note.nullish().describe('New note; an empty string removes it'),
  }),
  deleteTransaction: z.object({
    transactionId: z
      .string()
      .min(1)
      .max(64)
      .describe('The `id` returned by listTransactions'),
  }),
  setBudget: z.object({
    month: month.describe('Budget month, YYYY-MM'),
    category: name.describe('Expense category name'),
    limit: z.number().min(0).max(1e12).describe('Monthly limit, major units'),
  }),
  removeBudget: z.object({
    month: month.describe('Budget month, YYYY-MM'),
    category: name.describe('Expense category name'),
  }),
  copyBudget: z.object({
    toMonth: month.describe('Month to fill, YYYY-MM'),
    fromMonth: month
      .nullish()
      .describe('Month to copy from; defaults to the month before'),
    overwrite: z
      .boolean()
      .nullish()
      .describe('Replace limits that already exist in the target month'),
  }),
} as const

export type ActionName = keyof typeof ACTION_INPUTS
export const ACTION_NAMES = Object.keys(ACTION_INPUTS) as Array<ActionName>
const isAction = (s: string): s is ActionName => s in ACTION_INPUTS

// ----------------------------------------------------------------- preview

export type PreviewLine = { label: string; value: string; from?: string }
export type ActionPreview = {
  /** Drives the card's color and icon. */
  tone: 'create' | 'update' | 'delete' | 'move'
  title: string
  lines: Array<PreviewLine>
  /** A consequence the user should notice before confirming. */
  warning?: string
}
type Outcome = { done: string; link?: string }
type Plan = {
  preview: ActionPreview
  run: (ctx: MutationCtx) => Promise<Outcome>
}

type Env = {
  userId: Id<'users'>
  lang: Language
  currency: string
  today: string
  L: (es: string, en: string) => string
  fmt: (minor: number) => string
  minor: (major: number) => number
}

async function envFor(ctx: QueryCtx, userId: Id<'users'>): Promise<Env> {
  const profile = await getProfile(ctx, userId)
  if (!profile)
    fail(
      'Completa la configuración inicial primero.',
      'Finish the initial setup first.',
    )
  const lang = profile.language ?? 'es'
  const currency = profile.currency
  return {
    userId,
    lang,
    currency,
    today: todayIn(profile.timeZone),
    L: (es, en) => (lang === 'en' ? en : es),
    // Same locale as the app's own figures (e.g. es-DO → RD$).
    fmt: (m) => formatMoney(m, currency, { locale: profile.locale }),
    minor: (major) => toMinor(major, currency),
  }
}

const norm = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()

/** Finds one record by name: exact match first, then a unique partial match. */
function pickByName<T extends { name: string }>(
  items: Array<T>,
  wanted: string,
  what: Bilingual,
): T {
  const n = norm(wanted)
  const exact = items.filter((i) => norm(i.name) === n)
  if (exact.length === 1) return exact[0]
  const partial = exact.length
    ? exact
    : items.filter((i) => norm(i.name).includes(n))
  if (partial.length === 1) return partial[0]
  const names = items.map((i) => i.name).join(', ') || '—'
  if (partial.length > 1) {
    fail(
      `"${wanted}" coincide con varias ${what.es}: ${partial.map((i) => i.name).join(', ')}. ¿Cuál?`,
      `"${wanted}" matches several ${what.en}: ${partial.map((i) => i.name).join(', ')}. Which one?`,
    )
  }
  fail(
    `No encontré ${what.es} llamada "${wanted}". Opciones: ${names}.`,
    `I couldn't find ${what.en} called "${wanted}". Options: ${names}.`,
  )
}

async function accountsOf(ctx: QueryCtx, userId: Id<'users'>) {
  return (
    await ctx.db
      .query('accounts')
      .withIndex('by_user', (q) => q.eq('userId', userId))
      .collect()
  ).filter((a) => !a.archived)
}

async function categoriesOf(
  ctx: QueryCtx,
  userId: Id<'users'>,
  kind: 'expense' | 'income',
) {
  return (
    await ctx.db
      .query('categories')
      .withIndex('by_user', (q) => q.eq('userId', userId))
      .collect()
  ).filter((c) => !c.archived && c.kind === kind)
}

async function goalsOf(ctx: QueryCtx, userId: Id<'users'>) {
  return (
    await ctx.db
      .query('goals')
      .withIndex('by_user', (q) => q.eq('userId', userId))
      .collect()
  ).filter((g) => !g.archived)
}

const ACCOUNT = { es: 'una cuenta', en: 'an account' }
const GOAL = { es: 'una meta', en: 'a goal' }
const CATEGORY = { es: 'una categoría', en: 'a category' }

const pickAccount = async (ctx: QueryCtx, e: Env, n: string) =>
  pickByName(await accountsOf(ctx, e.userId), n, ACCOUNT)
const pickGoal = async (ctx: QueryCtx, e: Env, n: string) =>
  pickByName(await goalsOf(ctx, e.userId), n, GOAL)
const pickCategory = async (
  ctx: QueryCtx,
  e: Env,
  n: string,
  kind: 'expense' | 'income',
) => pickByName(await categoriesOf(ctx, e.userId, kind), n, CATEGORY)

/** A positive amount that is still positive in minor units. */
function amountOf(e: Env, major: number) {
  const m = e.minor(major)
  if (m <= 0)
    fail(
      'El monto debe ser mayor que cero.',
      'The amount must be greater than zero.',
    )
  return m
}

const goalLink = (id: Id<'goals'>) => `/metas?meta=${id}`
const txLink = (id: Id<'transactions'>) => `/transacciones?id=${id}`
const budgetLink = (m: string) => `/presupuestos?mes=${m}`

function typeLabel(e: Env, t: Doc<'transactions'>['type']) {
  return t === 'expense'
    ? e.L('Gasto', 'Expense')
    : t === 'income'
      ? e.L('Ingreso', 'Income')
      : e.L('Transferencia', 'Transfer')
}

// ------------------------------------------------------------------- goals

async function planCreateGoal(
  ctx: QueryCtx,
  e: Env,
  a: z.infer<(typeof ACTION_INPUTS)['createGoal']>,
): Promise<Plan> {
  const fields = {
    name: a.name,
    targetAmount: amountOf(e, a.targetAmount),
    deadline: a.deadline ?? undefined,
    isEmergencyFund: a.isEmergencyFund ?? false,
    plannedMonthly: a.plannedMonthly ? e.minor(a.plannedMonthly) : undefined,
  }
  cleanGoal(fields)
  if (fields.deadline && fields.deadline < e.today)
    fail(
      'La fecha límite ya pasó. Elige una fecha futura.',
      'That deadline has passed. Choose a future date.',
    )
  const progress = goalProgress(
    {
      id: 'new',
      name: fields.name,
      targetAmount: fields.targetAmount,
      reserved: 0,
      deadline: fields.deadline,
      plannedMonthly: fields.plannedMonthly,
      isEmergencyFund: fields.isEmergencyFund,
    },
    e.today,
  )
  const lines: Array<PreviewLine> = [
    { label: e.L('Nombre', 'Name'), value: fields.name.trim() },
    { label: e.L('Objetivo', 'Target'), value: e.fmt(fields.targetAmount) },
  ]
  if (fields.deadline)
    lines.push({
      label: e.L('Fecha límite', 'Deadline'),
      value: dateLabel(fields.deadline, e.lang),
    })
  if (fields.plannedMonthly)
    lines.push({
      label: e.L('Aporte planificado', 'Planned contribution'),
      value: `${e.fmt(fields.plannedMonthly)}/${e.L('mes', 'mo')}`,
    })
  if (progress.basis === 'deadline')
    lines.push({
      label: e.L('Aporte mensual necesario', 'Monthly contribution needed'),
      value: `${e.fmt(progress.monthlyNeeded)} × ${progress.monthsLeft} ${e.L('meses', 'months')}`,
    })
  if (fields.isEmergencyFund)
    lines.push({
      label: e.L('Tipo', 'Type'),
      value: e.L('Fondo de emergencia', 'Emergency fund'),
    })
  const dup = (await goalsOf(ctx, e.userId)).some(
    (g) => norm(g.name) === norm(fields.name),
  )
  return {
    preview: {
      tone: 'create',
      title: e.L('Crear meta de ahorro', 'Create savings goal'),
      lines,
      warning: dup
        ? e.L(
            'Ya tienes una meta con ese nombre.',
            'You already have a goal with that name.',
          )
        : undefined,
    },
    run: async (m) => {
      const id = await createGoal(m, e.userId, fields)
      return {
        done: e.L(
          `Meta «${fields.name.trim()}» creada`,
          `Goal “${fields.name.trim()}” created`,
        ),
        link: goalLink(id),
      }
    },
  }
}

async function planUpdateGoal(
  ctx: QueryCtx,
  e: Env,
  a: z.infer<(typeof ACTION_INPUTS)['updateGoal']>,
): Promise<Plan> {
  const goal = await pickGoal(ctx, e, a.goal)
  const next = {
    name: a.newName ?? goal.name,
    targetAmount: a.targetAmount
      ? amountOf(e, a.targetAmount)
      : goal.targetAmount,
    deadline: a.clearDeadline ? undefined : (a.deadline ?? goal.deadline),
    isEmergencyFund: a.isEmergencyFund ?? goal.isEmergencyFund,
    plannedMonthly: a.clearPlannedMonthly
      ? undefined
      : a.plannedMonthly
        ? e.minor(a.plannedMonthly)
        : goal.plannedMonthly,
  }
  cleanGoal(next)
  if (
    next.deadline &&
    next.deadline !== goal.deadline &&
    next.deadline < e.today
  )
    fail(
      'La fecha límite ya pasó. Elige una fecha futura.',
      'That deadline has passed. Choose a future date.',
    )
  const none = e.L('sin definir', 'not set')
  const lines: Array<PreviewLine> = [
    { label: e.L('Meta', 'Goal'), value: goal.name },
  ]
  const diff = (label: string, from: string, to: string) => {
    if (from !== to) lines.push({ label, from, value: to })
  }
  diff(e.L('Nombre', 'Name'), goal.name, next.name.trim())
  diff(
    e.L('Objetivo', 'Target'),
    e.fmt(goal.targetAmount),
    e.fmt(next.targetAmount),
  )
  diff(
    e.L('Fecha límite', 'Deadline'),
    goal.deadline ? dateLabel(goal.deadline, e.lang) : none,
    next.deadline ? dateLabel(next.deadline, e.lang) : none,
  )
  diff(
    e.L('Aporte planificado', 'Planned contribution'),
    goal.plannedMonthly ? e.fmt(goal.plannedMonthly) : none,
    next.plannedMonthly ? e.fmt(next.plannedMonthly) : none,
  )
  diff(
    e.L('Fondo de emergencia', 'Emergency fund'),
    goal.isEmergencyFund ? e.L('Sí', 'Yes') : 'No',
    next.isEmergencyFund ? e.L('Sí', 'Yes') : 'No',
  )
  if (lines.length === 1)
    fail(
      'No hay ningún cambio que aplicar a esa meta.',
      'There’s nothing to change on that goal.',
    )
  return {
    preview: {
      tone: 'update',
      title: e.L('Editar meta', 'Edit goal'),
      lines,
      warning:
        next.targetAmount < goal.reserved
          ? e.L(
              'El nuevo objetivo es menor que lo ya reservado.',
              'The new target is below what’s already set aside.',
            )
          : undefined,
    },
    run: async (m) => {
      await updateGoal(m, e.userId, goal._id, next)
      return {
        done: e.L(
          `Meta «${next.name.trim()}» actualizada`,
          `Goal “${next.name.trim()}” updated`,
        ),
        link: goalLink(goal._id),
      }
    },
  }
}

async function planMoveGoalMoney(
  ctx: QueryCtx,
  e: Env,
  a: z.infer<(typeof ACTION_INPUTS)['reserveForGoal']>,
  direction: 'reserve' | 'release',
): Promise<Plan> {
  const goal = await pickGoal(ctx, e, a.goal)
  const account = await pickAccount(ctx, e, a.account)
  const amount = amountOf(e, a.amount)
  const free = account.balance - account.reserved
  const sign = direction === 'reserve' ? 1 : -1
  if (direction === 'reserve') {
    if (amount > free)
      fail(
        `No hay suficiente dinero libre en «${account.name}»: hay ${e.fmt(free)} disponibles.`,
        `There isn’t enough free money in “${account.name}”: ${e.fmt(free)} is available.`,
      )
    if (amount > goal.targetAmount - goal.reserved)
      fail(
        `Ese monto supera lo que falta para la meta (${e.fmt(goal.targetAmount - goal.reserved)}).`,
        `That’s more than what’s left to reach the goal (${e.fmt(goal.targetAmount - goal.reserved)}).`,
      )
  } else {
    const held = await heldIn(ctx, goal._id, account._id)
    if (amount > held)
      fail(
        `Solo hay ${e.fmt(held)} reservados para «${goal.name}» en «${account.name}».`,
        `Only ${e.fmt(held)} is set aside for “${goal.name}” in “${account.name}”.`,
      )
  }
  const before = goalProgress(toGoalInput(goal), e.today)
  const after = goalProgress(
    { ...toGoalInput(goal), reserved: goal.reserved + sign * amount },
    e.today,
  )
  const pct = (p: number) => `${Math.round(p)} %`
  const args = {
    goalId: goal._id,
    accountId: account._id,
    amount,
    note: a.note ?? undefined,
  }
  return {
    preview: {
      tone: 'move',
      title:
        direction === 'reserve'
          ? e.L('Reservar dinero para una meta', 'Set money aside for a goal')
          : e.L('Liberar dinero de una meta', 'Release money from a goal'),
      lines: [
        { label: e.L('Meta', 'Goal'), value: goal.name },
        {
          label:
            direction === 'reserve'
              ? e.L('Desde la cuenta', 'From account')
              : e.L('Vuelve a la cuenta', 'Back to account'),
          value: account.name,
        },
        { label: e.L('Monto', 'Amount'), value: e.fmt(amount) },
        {
          label: e.L('Dinero libre en la cuenta', 'Free money in the account'),
          from: e.fmt(free),
          value: e.fmt(free - sign * amount),
        },
        {
          label: e.L('Progreso de la meta', 'Goal progress'),
          from: `${e.fmt(goal.reserved)} (${pct(before.progressPct)})`,
          value: `${e.fmt(goal.reserved + sign * amount)} (${pct(after.progressPct)})`,
        },
      ],
      warning: e.L(
        'El saldo de la cuenta no cambia; solo cambia cuánto queda libre.',
        'The account balance doesn’t change; only how much is free.',
      ),
    },
    run: async (m) => {
      if (direction === 'reserve') await reserveForGoal(m, e.userId, args)
      else await releaseFromGoal(m, e.userId, args)
      return {
        done:
          direction === 'reserve'
            ? e.L(
                `${e.fmt(amount)} reservados para «${goal.name}»`,
                `${e.fmt(amount)} set aside for “${goal.name}”`,
              )
            : e.L(
                `${e.fmt(amount)} liberados de «${goal.name}»`,
                `${e.fmt(amount)} released from “${goal.name}”`,
              ),
        link: goalLink(goal._id),
      }
    },
  }
}

async function planDeleteGoal(
  ctx: QueryCtx,
  e: Env,
  a: z.infer<(typeof ACTION_INPUTS)['deleteGoal']>,
): Promise<Plan> {
  const goal = await pickGoal(ctx, e, a.goal)
  const lines: Array<PreviewLine> = [
    { label: e.L('Meta', 'Goal'), value: goal.name },
    { label: e.L('Objetivo', 'Target'), value: e.fmt(goal.targetAmount) },
  ]
  if (goal.reserved > 0)
    lines.push({
      label: e.L(
        'Reservado (vuelve a quedar libre)',
        'Set aside (becomes free again)',
      ),
      value: e.fmt(goal.reserved),
    })
  return {
    preview: {
      tone: 'delete',
      title: e.L('Eliminar meta', 'Delete goal'),
      lines,
      warning: e.L(
        'Se borra la meta y su historial de reservas. No se puede deshacer.',
        'The goal and its reservation history are deleted. This can’t be undone.',
      ),
    },
    run: async (m) => {
      await removeGoal(m, e.userId, goal._id)
      return {
        done: e.L(
          `Meta «${goal.name}» eliminada`,
          `Goal “${goal.name}” deleted`,
        ),
        link: '/metas',
      }
    },
  }
}

// ------------------------------------------------------------ transactions

/** The transaction as the app shows it: transfers by their outgoing leg. */
async function loadTransaction(ctx: QueryCtx, e: Env, rawId: string) {
  const id = ctx.db.normalizeId('transactions', rawId.replace(/^.*[?&]id=/, ''))
  const tx = id ? await ctx.db.get('transactions', id) : null
  if (!tx || tx.userId !== e.userId)
    fail(
      'No encontré esa transacción. Búscala de nuevo.',
      'I couldn’t find that transaction. Look it up again.',
    )
  if (tx.type !== 'transfer' || !tx.transferGroup)
    return { tx, toAccountId: undefined }
  const legs = await ctx.db
    .query('transactions')
    .withIndex('by_transferGroup', (q) =>
      q.eq('transferGroup', tx.transferGroup),
    )
    .collect()
  const out =
    legs.find((l) => l.transferSide === 'out' && l.userId === e.userId) ?? tx
  const inn = legs.find((l) => l.transferSide === 'in' && l.userId === e.userId)
  return { tx: out, toAccountId: inn?.accountId }
}

async function describeTx(
  ctx: QueryCtx,
  e: Env,
  input: TxInput,
): Promise<Array<PreviewLine>> {
  const account = await ctx.db.get('accounts', input.accountId)
  const to = input.toAccountId
    ? await ctx.db.get('accounts', input.toAccountId)
    : null
  const cat = input.categoryId
    ? await ctx.db.get('categories', input.categoryId)
    : null
  const lines: Array<PreviewLine> = [
    { label: e.L('Tipo', 'Type'), value: typeLabel(e, input.type) },
    { label: e.L('Monto', 'Amount'), value: e.fmt(input.amount) },
    { label: e.L('Fecha', 'Date'), value: dateLabel(input.date, e.lang) },
    {
      label: e.L('Cuenta', 'Account'),
      value:
        input.type === 'transfer'
          ? `${account?.name ?? '—'} → ${to?.name ?? '—'}`
          : (account?.name ?? '—'),
    },
  ]
  if (input.type !== 'transfer')
    lines.push({
      label: e.L('Categoría', 'Category'),
      value: cat?.name ?? e.L('Sin categoría', 'Uncategorized'),
    })
  if (input.note) lines.push({ label: e.L('Nota', 'Note'), value: input.note })
  return lines
}

async function txInputFrom(
  ctx: QueryCtx,
  e: Env,
  a: {
    type: TxInput['type']
    amount: number
    date: string
    account: string
    toAccount?: string | null
    category?: string | null
    note?: string | null
  },
): Promise<TxInput> {
  if (!isDate(a.date)) fail('Fecha inválida.', 'Invalid date.')
  // Ids only come from the stored transaction being edited; the model passes
  // names. Either way the record must belong to this user.
  const resolveAccount = async (x: string) => {
    const id = ctx.db.normalizeId('accounts', x)
    if (!id) return (await pickAccount(ctx, e, x))._id
    const doc = await ctx.db.get('accounts', id)
    if (!doc || doc.userId !== e.userId)
      fail('Cuenta no encontrada.', 'Account not found.')
    return id
  }
  const accountId = await resolveAccount(a.account)
  if (a.type === 'transfer') {
    if (!a.toAccount)
      fail(
        'Falta la cuenta de destino de la transferencia.',
        'The transfer needs a destination account.',
      )
    const toAccountId = await resolveAccount(a.toAccount)
    if (toAccountId === accountId)
      fail(
        'Las cuentas de origen y destino deben ser distintas.',
        'The source and destination accounts must be different.',
      )
    return {
      type: 'transfer',
      amount: a.amount,
      date: a.date,
      accountId,
      toAccountId,
      note: a.note?.trim() || undefined,
    }
  }
  let categoryId: Id<'categories'> | undefined
  if (a.category) {
    const asId = ctx.db.normalizeId('categories', a.category)
    if (asId) {
      const doc = await ctx.db.get('categories', asId)
      if (!doc || doc.userId !== e.userId)
        fail('Categoría no encontrada.', 'Category not found.')
      categoryId = asId
    } else {
      categoryId = (await pickCategory(ctx, e, a.category, a.type))._id
    }
  }
  return {
    type: a.type,
    amount: a.amount,
    date: a.date,
    accountId,
    categoryId,
    note: a.note?.trim() || undefined,
  }
}

async function planCreateTransaction(
  ctx: QueryCtx,
  e: Env,
  a: z.infer<(typeof ACTION_INPUTS)['createTransaction']>,
): Promise<Plan> {
  const input = await txInputFrom(ctx, e, {
    ...a,
    amount: amountOf(e, a.amount),
  })
  const lines = await describeTx(ctx, e, input)
  const account = await ctx.db.get('accounts', input.accountId)
  let warning: string | undefined
  if (account && input.type !== 'income') {
    const free = account.balance - account.reserved
    if (input.amount > free)
      warning = e.L(
        `Supera el dinero libre de «${account.name}» (${e.fmt(free)}).`,
        `It’s more than the free money in “${account.name}” (${e.fmt(free)}).`,
      )
  }
  if (input.date > e.today)
    warning = e.L('La fecha es futura.', 'The date is in the future.')
  return {
    preview: {
      tone: 'create',
      title: e.L('Registrar movimiento', 'Record transaction'),
      lines,
      warning,
    },
    run: async (m) => {
      const id = await createTransaction(m, e.userId, input)
      return {
        done: e.L(
          `${typeLabel(e, input.type)} de ${e.fmt(input.amount)} registrado`,
          `${typeLabel(e, input.type)} of ${e.fmt(input.amount)} recorded`,
        ),
        link: txLink(id),
      }
    },
  }
}

async function planUpdateTransaction(
  ctx: QueryCtx,
  e: Env,
  a: z.infer<(typeof ACTION_INPUTS)['updateTransaction']>,
): Promise<Plan> {
  const { tx, toAccountId } = await loadTransaction(ctx, e, a.transactionId)
  const type = a.type ?? tx.type
  const keepCategory = !a.clearCategory && type === tx.type
  const input = await txInputFrom(ctx, e, {
    type,
    amount: a.amount ? amountOf(e, a.amount) : tx.amount,
    date: a.date ?? tx.date,
    account: a.account ?? tx.accountId,
    toAccount: a.toAccount ?? toAccountId,
    category: a.category ?? (keepCategory ? tx.categoryId : undefined),
    note: a.note ?? tx.note,
  })
  const current: TxInput = {
    type: tx.type,
    amount: tx.amount,
    date: tx.date,
    accountId: tx.accountId,
    toAccountId,
    categoryId: tx.categoryId,
    note: tx.note,
  }
  const was = await describeTx(ctx, e, current)
  const now = await describeTx(ctx, e, input)
  const lines: Array<PreviewLine> = now.map((l) => {
    const old = was.find((w) => w.label === l.label)
    return old && old.value !== l.value ? { ...l, from: old.value } : l
  })
  for (const w of was)
    if (!now.some((l) => l.label === w.label))
      lines.push({ label: w.label, from: w.value, value: '—' })
  if (!lines.some((l) => l.from !== undefined))
    fail(
      'No hay ningún cambio que aplicar a esa transacción.',
      'There’s nothing to change on that transaction.',
    )
  return {
    preview: {
      tone: 'update',
      title: e.L('Editar movimiento', 'Edit transaction'),
      lines,
    },
    run: async (m) => {
      const id = await updateTransaction(m, e.userId, tx._id, input)
      return {
        done: e.L('Movimiento actualizado', 'Transaction updated'),
        link: txLink(id),
      }
    },
  }
}

async function planDeleteTransaction(
  ctx: QueryCtx,
  e: Env,
  a: z.infer<(typeof ACTION_INPUTS)['deleteTransaction']>,
): Promise<Plan> {
  const { tx, toAccountId } = await loadTransaction(ctx, e, a.transactionId)
  const lines = await describeTx(ctx, e, {
    type: tx.type,
    amount: tx.amount,
    date: tx.date,
    accountId: tx.accountId,
    toAccountId,
    categoryId: tx.categoryId,
    note: tx.note,
  })
  return {
    preview: {
      tone: 'delete',
      title: e.L('Eliminar movimiento', 'Delete transaction'),
      lines,
      warning: e.L(
        'Los saldos, totales y presupuestos se recalculan. No se puede deshacer.',
        'Balances, totals and budgets are recalculated. This can’t be undone.',
      ),
    },
    run: async (m) => {
      await deleteTransaction(m, e.userId, tx._id)
      return {
        done: e.L('Movimiento eliminado', 'Transaction deleted'),
        link: `/transacciones?desde=${tx.date}&hasta=${tx.date}`,
      }
    },
  }
}

// ----------------------------------------------------------------- budgets

async function budgetLine(
  ctx: QueryCtx,
  userId: Id<'users'>,
  m: string,
  categoryId: Id<'categories'>,
) {
  return await ctx.db
    .query('budgets')
    .withIndex('by_user_month_category', (q) =>
      q.eq('userId', userId).eq('month', m).eq('categoryId', categoryId),
    )
    .unique()
}

function checkMonth(m: string) {
  if (!isMonth(m)) fail('Mes inválido.', 'Invalid month.')
}

async function planSetBudget(
  ctx: QueryCtx,
  e: Env,
  a: z.infer<(typeof ACTION_INPUTS)['setBudget']>,
): Promise<Plan> {
  checkMonth(a.month)
  const cat = await pickCategory(ctx, e, a.category, 'expense')
  const limit = e.minor(a.limit)
  const existing = await budgetLine(ctx, e.userId, a.month, cat._id)
  if (existing?.limit === limit)
    fail('Ese límite ya está configurado.', 'That limit is already set.')
  return {
    preview: {
      tone: existing ? 'update' : 'create',
      title: existing
        ? e.L('Cambiar límite de presupuesto', 'Change budget limit')
        : e.L('Crear límite de presupuesto', 'Create budget limit'),
      lines: [
        { label: e.L('Mes', 'Month'), value: monthLabel(a.month, e.lang) },
        { label: e.L('Categoría', 'Category'), value: cat.name },
        {
          label: e.L('Límite', 'Limit'),
          value: e.fmt(limit),
          from: existing ? e.fmt(existing.limit) : undefined,
        },
      ],
    },
    run: async (m) => {
      await setBudget(m, e.userId, {
        month: a.month,
        categoryId: cat._id,
        limit,
      })
      return {
        done: e.L(
          `Límite de «${cat.name}» en ${e.fmt(limit)}`,
          `“${cat.name}” limit set to ${e.fmt(limit)}`,
        ),
        link: budgetLink(a.month),
      }
    },
  }
}

async function planRemoveBudget(
  ctx: QueryCtx,
  e: Env,
  a: z.infer<(typeof ACTION_INPUTS)['removeBudget']>,
): Promise<Plan> {
  checkMonth(a.month)
  const cat = await pickCategory(ctx, e, a.category, 'expense')
  const existing = await budgetLine(ctx, e.userId, a.month, cat._id)
  if (!existing)
    fail(
      `«${cat.name}» no tiene límite en ${monthLabel(a.month, 'es')}.`,
      `“${cat.name}” has no limit in ${monthLabel(a.month, 'en')}.`,
    )
  return {
    preview: {
      tone: 'delete',
      title: e.L('Quitar límite de presupuesto', 'Remove budget limit'),
      lines: [
        { label: e.L('Mes', 'Month'), value: monthLabel(a.month, e.lang) },
        { label: e.L('Categoría', 'Category'), value: cat.name },
        {
          label: e.L('Límite actual', 'Current limit'),
          value: e.fmt(existing.limit),
        },
      ],
      warning: e.L(
        'Los movimientos no cambian; solo se quita el límite.',
        'Transactions don’t change; only the limit is removed.',
      ),
    },
    run: async (m) => {
      await removeBudget(m, e.userId, existing._id)
      return {
        done: e.L(
          `Límite de «${cat.name}» quitado`,
          `“${cat.name}” limit removed`,
        ),
        link: budgetLink(a.month),
      }
    },
  }
}

async function planCopyBudget(
  ctx: QueryCtx,
  e: Env,
  a: z.infer<(typeof ACTION_INPUTS)['copyBudget']>,
): Promise<Plan> {
  checkMonth(a.toMonth)
  const fromMonth = a.fromMonth ?? addMonths(a.toMonth, -1)
  checkMonth(fromMonth)
  if (fromMonth === a.toMonth)
    fail('Elige meses distintos.', 'Choose two different months.')
  const lines = (m: string) =>
    ctx.db
      .query('budgets')
      .withIndex('by_user_month_category', (q) =>
        q.eq('userId', e.userId).eq('month', m),
      )
      .collect()
  const source = await lines(fromMonth)
  if (source.length === 0)
    fail(
      `${monthLabel(fromMonth, 'es')} no tiene presupuesto.`,
      `${monthLabel(fromMonth, 'en')} has no budget.`,
    )
  const target = new Set((await lines(a.toMonth)).map((b) => b.categoryId))
  const clashes = source.filter((b) => target.has(b.categoryId)).length
  const overwrite = a.overwrite ?? false
  const out: Array<PreviewLine> = [
    {
      label: e.L('Copiar de', 'Copy from'),
      value: monthLabel(fromMonth, e.lang),
    },
    { label: e.L('A', 'To'), value: monthLabel(a.toMonth, e.lang) },
    {
      label: e.L('Límites a copiar', 'Limits to copy'),
      value: String(overwrite ? source.length : source.length - clashes),
    },
  ]
  if (clashes > 0)
    out.push({
      label: e.L(
        'Ya existentes en el mes destino',
        'Already in the target month',
      ),
      value: overwrite
        ? e.L(`${clashes} se reemplazan`, `${clashes} replaced`)
        : e.L(`${clashes} se mantienen`, `${clashes} kept`),
    })
  if (!overwrite && source.length === clashes)
    fail(
      'Todas esas categorías ya tienen límite en el mes destino.',
      'Every one of those categories already has a limit in the target month.',
    )
  return {
    preview: {
      tone: 'create',
      title: e.L('Copiar presupuesto', 'Copy budget'),
      lines: out,
    },
    run: async (m) => {
      const { copied } = await copyBudgetMonth(m, e.userId, {
        fromMonth,
        toMonth: a.toMonth,
        overwrite,
      })
      return {
        done: e.L(
          `${copied} límites copiados a ${monthLabel(a.toMonth, 'es')}`,
          `${copied} limits copied to ${monthLabel(a.toMonth, 'en')}`,
        ),
        link: budgetLink(a.toMonth),
      }
    },
  }
}

// ------------------------------------------------------------------ entry

async function planAction(
  ctx: QueryCtx,
  userId: Id<'users'>,
  action: ActionName,
  raw: unknown,
): Promise<Plan> {
  const parsed = ACTION_INPUTS[action].safeParse(raw)
  if (!parsed.success) {
    const detail = parsed.error.issues
      .map((i) => `${i.path.join('.') || 'input'}: ${i.message}`)
      .join('; ')
    fail(
      `Faltan datos o hay datos inválidos (${detail}).`,
      `Some details are missing or invalid (${detail}).`,
    )
  }
  const e = await envFor(ctx, userId)
  const a = parsed.data as never
  switch (action) {
    case 'createGoal':
      return planCreateGoal(ctx, e, a)
    case 'updateGoal':
      return planUpdateGoal(ctx, e, a)
    case 'reserveForGoal':
      return planMoveGoalMoney(ctx, e, a, 'reserve')
    case 'releaseFromGoal':
      return planMoveGoalMoney(ctx, e, a, 'release')
    case 'deleteGoal':
      return planDeleteGoal(ctx, e, a)
    case 'createTransaction':
      return planCreateTransaction(ctx, e, a)
    case 'updateTransaction':
      return planUpdateTransaction(ctx, e, a)
    case 'deleteTransaction':
      return planDeleteTransaction(ctx, e, a)
    case 'setBudget':
      return planSetBudget(ctx, e, a)
    case 'removeBudget':
      return planRemoveBudget(ctx, e, a)
    case 'copyBudget':
      return planCopyBudget(ctx, e, a)
  }
}

/**
 * What a proposed action would do, for the confirmation card. Read-only and
 * scoped to the signed-in user. Reactive: if balances change while the card
 * is open, the preview (and any error) updates.
 */
export const preview = query({
  args: { action: v.string(), input: v.any() },
  handler: async (
    ctx,
    { action, input },
  ): Promise<
    | { status: 'ok'; preview: ActionPreview }
    | { status: 'error'; error: Bilingual }
  > => {
    const user = await currentUser(ctx)
    if (!user)
      return {
        status: 'error',
        error: { es: 'No has iniciado sesión.', en: 'You’re not signed in.' },
      }
    if (!isAction(action))
      return {
        status: 'error',
        error: { es: 'Acción desconocida.', en: 'Unknown action.' },
      }
    try {
      const plan = await planAction(ctx, user._id, action, input)
      return { status: 'ok', preview: plan.preview }
    } catch (error) {
      if (error instanceof ConvexError)
        return { status: 'error', error: error.data as Bilingual }
      throw error
    }
  },
})

/**
 * Runs a confirmed action for the thread's owner. Called only by the
 * assistant's write tools, after the user approved the call. Re-plans from
 * current data (so checks like free cash use fresh numbers) and writes at
 * most once per tool call. A failed check throws, rolling back the whole
 * mutation.
 */
export const execute = internalMutation({
  args: {
    userId: v.id('users'),
    threadId: v.string(),
    toolCallId: v.string(),
    action: v.string(),
    input: v.any(),
  },
  handler: async (
    ctx,
    a,
  ): Promise<
    Outcome & { ok: true; repeated?: true; details?: Array<string> }
  > => {
    const prior = await ctx.db
      .query('aiActions')
      .withIndex('by_toolCall', (q) =>
        q.eq('threadId', a.threadId).eq('toolCallId', a.toolCallId),
      )
      .unique()
    if (prior)
      return { ok: true, done: prior.summary, link: prior.link, repeated: true }
    const thread = await ctx.db
      .query('chatThreads')
      .withIndex('by_threadId', (q) => q.eq('threadId', a.threadId))
      .unique()
    if (!thread || thread.userId !== a.userId)
      fail('Conversación no encontrada.', 'Conversation not found.')
    if (!isAction(a.action)) fail('Acción desconocida.', 'Unknown action.')
    const plan = await planAction(ctx, a.userId, a.action, a.input)
    const outcome = await plan.run(ctx)
    await ctx.db.insert('aiActions', {
      userId: a.userId,
      threadId: a.threadId,
      toolCallId: a.toolCallId,
      action: a.action,
      summary: outcome.done,
      link: outcome.link,
    })
    // The card's lines, so the reply can quote the exact formatted amounts.
    const details = plan.preview.lines.map((l) =>
      l.from !== undefined
        ? `${l.label}: ${l.from} → ${l.value}`
        : `${l.label}: ${l.value}`,
    )
    return { ok: true, ...outcome, details }
  },
})
