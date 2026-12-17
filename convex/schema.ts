import { defineSchema, defineTable } from 'convex/server'
import { v } from 'convex/values'
import { vLanguage } from './lib/i18n'

/**
 * Money is always stored as integer minor units (e.g. cents) in the user's
 * single currency. Calendar dates are stored as local `YYYY-MM-DD` strings in
 * the user's time zone, and months as `YYYY-MM`.
 */

export const vAccountType = v.union(
  v.literal('checking'),
  v.literal('savings'),
  v.literal('cash'),
  v.literal('credit'),
  v.literal('other'),
)

export const vTxType = v.union(
  v.literal('income'),
  v.literal('expense'),
  v.literal('transfer'),
)

export const vCategoryKind = v.union(v.literal('income'), v.literal('expense'))

export const vFrequency = v.union(
  v.literal('weekly'),
  v.literal('monthly'),
  v.literal('yearly'),
)

export default defineSchema({
  // Convex Auth keeps credentials in its components; this row is our user id.
  /**
   * App users, linked to Clerk by the token identifier ("issuer|subject").
   * Fields are optional only so rows from the earlier username/password
   * accounts still validate; every Clerk-created row has tokenIdentifier.
   */
  users: defineTable({
    tokenIdentifier: v.optional(v.string()),
    name: v.optional(v.string()),
    email: v.optional(v.string()),
  }).index('by_token', ['tokenIdentifier']),

  profiles: defineTable({
    userId: v.id('users'),
    displayName: v.optional(v.string()),
    currency: v.string(), // ISO 4217, e.g. "USD"
    timeZone: v.string(), // IANA, e.g. "America/Santo_Domingo"
    locale: v.string(), // e.g. "es-DO"; formats numbers and money
    // Interface language. Absent means Spanish.
    language: v.optional(vLanguage),
    // Optional override for the planner. When absent, recurring income is used.
    expectedMonthlyIncome: v.optional(v.number()),
    onboardingStep: v.union(
      v.literal('currency'),
      v.literal('account'),
      v.literal('transaction'),
      v.literal('done'),
    ),
  }).index('by_user', ['userId']),

  accounts: defineTable({
    userId: v.id('users'),
    name: v.string(),
    type: vAccountType,
    openingBalance: v.number(),
    // Maintained: openingBalance + all transaction effects.
    balance: v.number(),
    // Maintained: sum of goal reservations held in this account.
    reserved: v.number(),
    archived: v.boolean(),
  }).index('by_user', ['userId']),

  categories: defineTable({
    userId: v.id('users'),
    name: v.string(),
    kind: vCategoryKind,
    color: v.string(),
    archived: v.boolean(),
  }).index('by_user', ['userId']),

  transactions: defineTable({
    userId: v.id('users'),
    type: vTxType,
    // Always positive. Direction comes from `type` (and `transferSide`).
    amount: v.number(),
    date: v.string(), // YYYY-MM-DD (user's local date)
    month: v.string(), // YYYY-MM
    accountId: v.id('accounts'),
    categoryId: v.optional(v.id('categories')),
    note: v.optional(v.string()),
    // Transfers are stored as two legs written in the same mutation.
    transferGroup: v.optional(v.string()),
    transferSide: v.optional(v.union(v.literal('out'), v.literal('in'))),
    recurringId: v.optional(v.id('recurring')),
    searchText: v.string(),
  })
    .index('by_user_date', ['userId', 'date'])
    .index('by_user_month', ['userId', 'month'])
    .index('by_user_account_date', ['userId', 'accountId', 'date'])
    .index('by_user_category_date', ['userId', 'categoryId', 'date'])
    .index('by_transferGroup', ['transferGroup'])
    .searchIndex('search_text', {
      searchField: 'searchText',
      filterFields: ['userId', 'type'],
    }),

  // Per-user, per-month, per-category income/expense totals. Maintained in the
  // same mutation as every transaction write (transfers never touch it).
  monthlyStats: defineTable({
    userId: v.id('users'),
    month: v.string(),
    categoryKey: v.string(), // category id or "none"
    income: v.number(),
    expense: v.number(),
    // Portion of `expense` that came from confirmed recurring payments.
    recurringExpense: v.number(),
    count: v.number(),
  }).index('by_user_month_category', ['userId', 'month', 'categoryKey']),

  recurring: defineTable({
    userId: v.id('users'),
    name: v.string(),
    type: v.union(v.literal('income'), v.literal('expense')),
    amount: v.number(),
    accountId: v.id('accounts'),
    categoryId: v.optional(v.id('categories')),
    frequency: vFrequency,
    nextDate: v.string(), // next unconfirmed occurrence
    active: v.boolean(),
  }).index('by_user', ['userId']),

  budgets: defineTable({
    userId: v.id('users'),
    month: v.string(),
    categoryId: v.id('categories'),
    limit: v.number(),
  }).index('by_user_month_category', ['userId', 'month', 'categoryId']),

  goals: defineTable({
    userId: v.id('users'),
    name: v.string(),
    targetAmount: v.number(),
    deadline: v.optional(v.string()), // YYYY-MM-DD
    isEmergencyFund: v.boolean(),
    // Used only for goals without a deadline.
    plannedMonthly: v.optional(v.number()),
    // Maintained: sum of allocations.
    reserved: v.number(),
    archived: v.boolean(),
  }).index('by_user', ['userId']),

  goalAllocations: defineTable({
    userId: v.id('users'),
    goalId: v.id('goals'),
    accountId: v.id('accounts'),
    // Positive = reserve, negative = release.
    amount: v.number(),
    date: v.string(),
    note: v.optional(v.string()),
  })
    // Kept alongside by_goal_account: history is listed newest-first by creation time.
    // eslint-disable-next-line @convex-dev/no-duplicate-indexes
    .index('by_goal', ['goalId'])
    .index('by_goal_account', ['goalId', 'accountId'])
    .index('by_user_account', ['userId', 'accountId']),

  scenarios: defineTable({
    userId: v.id('users'),
    name: v.string(),
    startingCapital: v.number(),
    monthlyContribution: v.number(),
    years: v.number(),
    annualReturnBps: v.number(), // 700 = 7.00 %
    explanation: v.string(),
    ragStatus: v.union(
      v.literal('pending'),
      v.literal('ready'),
      v.literal('error'),
    ),
  }).index('by_user', ['userId']),

  planningNotes: defineTable({
    userId: v.id('users'),
    title: v.string(),
    body: v.string(),
    ragStatus: v.union(
      v.literal('pending'),
      v.literal('ready'),
      v.literal('error'),
    ),
  }).index('by_user', ['userId']),

  // Shared, non-personal budgeting reference material (indexed in the
  // "reference" RAG namespace). Never contains user data.
  referenceDocs: defineTable({
    slug: v.string(),
    title: v.string(),
    body: v.string(),
  }).index('by_slug', ['slug']),

  chatThreads: defineTable({
    userId: v.id('users'),
    threadId: v.string(),
    title: v.string(),
    lastActivityAt: v.number(),
    status: v.union(
      v.literal('idle'),
      v.literal('generating'),
      v.literal('error'),
    ),
    lastPromptMessageId: v.optional(v.string()),
    lastError: v.optional(v.string()),
    /** The user's model pick for this conversation (validated allowlist spec). */
    modelSpec: v.optional(v.string()),
    effort: v.optional(
      v.union(v.literal('low'), v.literal('medium'), v.literal('high')),
    ),
    /** Prompts answered by the fallback model, and which model that was. */
    fallbackReplies: v.optional(
      v.array(v.object({ promptMessageId: v.string(), model: v.string() })),
    ),
  })
    .index('by_threadId', ['threadId'])
    .index('by_user_activity', ['userId', 'lastActivityAt']),

  /**
   * Changes the assistant made after the user confirmed them. One row per
   * approved tool call: a repeat of the same call returns the stored result
   * instead of writing twice. Also an audit trail of AI-made changes.
   */
  aiActions: defineTable({
    userId: v.id('users'),
    threadId: v.string(),
    toolCallId: v.string(),
    action: v.string(),
    /** What the user saw on the confirmation card. */
    summary: v.string(),
    link: v.optional(v.string()),
  })
    .index('by_toolCall', ['threadId', 'toolCallId'])
    .index('by_user', ['userId']),
})
