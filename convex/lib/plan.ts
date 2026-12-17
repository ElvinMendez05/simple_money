/**
 * Pure planning math shared by the dashboard, the investment page and the
 * assistant's tools. Inputs and outputs are integer minor units.
 */
import {  monthDiff, monthOf } from './dates'
import { bi } from './i18n'
import type {Frequency} from './dates';
import type { Bilingual } from './i18n'

export function monthlyEquivalent(amount: number, frequency: Frequency): number {
  if (frequency === 'weekly') return Math.round((amount * 52) / 12)
  if (frequency === 'yearly') return Math.round(amount / 12)
  return amount
}

export type GoalInput = {
  id: string
  name: string
  targetAmount: number
  reserved: number
  deadline?: string
  plannedMonthly?: number
  isEmergencyFund: boolean
}

export type GoalProgress = {
  id: string
  name: string
  isEmergencyFund: boolean
  targetAmount: number
  reserved: number
  remaining: number
  progressPct: number
  deadline: string | null
  monthsLeft: number | null
  /** Required monthly contribution to hit the deadline (or the planned one). */
  monthlyNeeded: number
  basis: 'deadline' | 'planned' | 'none' | 'complete' | 'overdue'
}

/**
 * Months available to contribute, counting the current month. A deadline in
 * the current month leaves 1 month; a past deadline leaves 0 (overdue).
 */
export function monthsUntil(currentMonth: string, deadline: string): number {
  return monthDiff(currentMonth, monthOf(deadline)) + 1
}

export function goalProgress(goal: GoalInput, today: string): GoalProgress {
  const remaining = Math.max(0, goal.targetAmount - goal.reserved)
  const progressPct =
    goal.targetAmount > 0 ? Math.min(100, (goal.reserved / goal.targetAmount) * 100) : 0
  const base = {
    id: goal.id,
    name: goal.name,
    isEmergencyFund: goal.isEmergencyFund,
    targetAmount: goal.targetAmount,
    reserved: goal.reserved,
    remaining,
    progressPct,
    deadline: goal.deadline ?? null,
  }
  if (remaining === 0) return { ...base, monthsLeft: null, monthlyNeeded: 0, basis: 'complete' }
  if (goal.deadline) {
    const monthsLeft = monthsUntil(monthOf(today), goal.deadline)
    if (monthsLeft <= 0 || goal.deadline < today) {
      return { ...base, monthsLeft: 0, monthlyNeeded: remaining, basis: 'overdue' }
    }
    return {
      ...base,
      monthsLeft,
      monthlyNeeded: Math.ceil(remaining / monthsLeft),
      basis: 'deadline',
    }
  }
  if (goal.plannedMonthly && goal.plannedMonthly > 0) {
    return {
      ...base,
      monthsLeft: Math.ceil(remaining / goal.plannedMonthly),
      monthlyNeeded: Math.min(goal.plannedMonthly, remaining),
      basis: 'planned',
    }
  }
  return { ...base, monthsLeft: null, monthlyNeeded: 0, basis: 'none' }
}

/** Whether reserved funds are on pace for a dated goal. */
export function goalOnTrack(goal: GoalInput, createdAt: string, today: string): boolean | null {
  if (!goal.deadline) return null
  if (goal.reserved >= goal.targetAmount) return true
  // Pace check: by the end of each full month since creation, a proportional
  // share of the target should be reserved. In the creation month nothing is
  // expected yet, so a brand-new goal is never "behind".
  const total = Math.max(1, monthsUntil(monthOf(createdAt), goal.deadline))
  const completedMonths = Math.min(total, Math.max(0, monthDiff(monthOf(createdAt), monthOf(today))))
  const expected = (goal.targetAmount * completedMonths) / total
  return goal.reserved >= expected * 0.9
}

/** Frequency words for plan notes. */
const FREQUENCY: Record<'es' | 'en', Record<Frequency, string>> = {
  es: { weekly: 'semanal', monthly: 'mensual', yearly: 'anual' },
  en: { weekly: 'weekly', monthly: 'monthly', yearly: 'yearly' },
}

export type RecurringInput = {
  id: string
  name: string
  type: 'income' | 'expense'
  amount: number
  frequency: Frequency
  categoryId?: string
  categoryName?: string
}

export type PlanInput = {
  today: string
  expectedIncomeOverride?: number
  recurring: Array<RecurringInput>
  /** `categoryName` is missing only if the category no longer exists. */
  budgets: Array<{ categoryId: string; categoryName?: string; limit: number }>
  goals: Array<GoalInput>
  freeCash: number
  adjustments?: { incomeDelta?: number; expenseDelta?: number; label?: string }
}

/**
 * A line of the monthly plan. `label` embeds user data (category, goal or
 * recurring names) as-is; only the generated wording is translated.
 */
export type PlanLine = {
  label: Bilingual
  amount: number
  note?: Bilingual
  countedIn?: 'budget' | 'recurring' | 'goal' | 'excluded'
}

export type PlanResult = {
  month: string
  freeCash: number
  income: { total: number; basis: 'override' | 'recurring' | 'missing'; lines: Array<PlanLine> }
  expenses: {
    total: number
    budgetTotal: number
    unbudgetedRecurring: number
    lines: Array<PlanLine>
    excludedAsDuplicate: Array<PlanLine>
  }
  savings: { total: number; emergencyFund: number; lines: Array<PlanLine> }
  adjustments: { incomeDelta: number; expenseDelta: number; label?: string }
  projectedSurplus: number
  shortfall: number
  suggestedMonthlyInvestment: number
  /** Shown to the user in their language. */
  assumptions: Array<Bilingual>
  /** Why the plan may be incomplete, shown to the user in their language. */
  missing: Array<Bilingual>
}

/**
 * Projected monthly surplus = expected income − planned expenses − remaining
 * savings contributions.
 *
 * Double counting rules:
 * - A recurring expense whose category has a budget this month is already
 *   inside that budget, so it is listed but not added again.
 * - The emergency fund is a savings goal; its contribution is counted once,
 *   inside the goal contributions, never as a separate expense.
 */
export function computePlan(input: PlanInput): PlanResult {
  const month = monthOf(input.today)
  const assumptions: Array<Bilingual> = []
  const missing: Array<Bilingual> = []

  // Income
  const incomeLines: Array<PlanLine> = input.recurring
    .filter((r) => r.type === 'income')
    .map((r) => ({
      label: bi(r.name, r.name),
      amount: monthlyEquivalent(r.amount, r.frequency),
      note:
        r.frequency !== 'monthly'
          ? bi(
              `equivalente mensual (${FREQUENCY.es[r.frequency]})`,
              `monthly equivalent (${FREQUENCY.en[r.frequency]})`,
            )
          : undefined,
      countedIn: 'recurring' as const,
    }))
  let incomeBasis: PlanResult['income']['basis'] = 'recurring'
  let incomeTotal = incomeLines.reduce((s, l) => s + l.amount, 0)
  if (input.expectedIncomeOverride !== undefined) {
    incomeBasis = 'override'
    incomeTotal = input.expectedIncomeOverride
    assumptions.push(
      bi(
        'Ingreso esperado tomado de tu configuración, no de ingresos recurrentes.',
        'Expected income comes from your settings, not from recurring income.',
      ),
    )
  } else if (incomeLines.length === 0) {
    incomeBasis = 'missing'
    missing.push(
      bi(
        'No hay ingreso esperado: agrega un ingreso recurrente o fija tu ingreso mensual en Ajustes.',
        'No expected income: add a recurring income or set your monthly income in Settings.',
      ),
    )
  }

  // Expenses
  const budgeted = new Set(input.budgets.map((b) => b.categoryId))
  const expenseLines: Array<PlanLine> = input.budgets.map((b) => ({
    label: bi(
      `Presupuesto: ${b.categoryName ?? 'Categoría'}`,
      `Budget: ${b.categoryName ?? 'Category'}`,
    ),
    amount: b.limit,
    countedIn: 'budget' as const,
  }))
  const excluded: Array<PlanLine> = []
  let unbudgetedRecurring = 0
  for (const r of input.recurring.filter((x) => x.type === 'expense')) {
    const amount = monthlyEquivalent(r.amount, r.frequency)
    if (r.categoryId && budgeted.has(r.categoryId)) {
      excluded.push({
        label: bi(r.name, r.name),
        amount,
        note: bi(
          `ya incluido en el presupuesto de ${r.categoryName ?? 'su categoría'}`,
          `already included in the ${r.categoryName ?? 'category'} budget`,
        ),
        countedIn: 'excluded',
      })
    } else {
      unbudgetedRecurring += amount
      expenseLines.push({
        label: bi(`Recurrente: ${r.name}`, `Recurring: ${r.name}`),
        amount,
        note: bi('sin presupuesto en su categoría', 'no budget for its category'),
        countedIn: 'recurring',
      })
    }
  }
  const budgetTotal = input.budgets.reduce((s, b) => s + b.limit, 0)
  if (input.budgets.length === 0) {
    missing.push(
      bi(
        'No hay presupuesto para este mes: los gastos planificados solo incluyen pagos recurrentes.',
        'No budget for this month: planned spending only includes recurring payments.',
      ),
    )
  }

  // Savings goals (emergency fund included exactly once)
  const today = input.today
  const savingsLines: Array<PlanLine> = []
  let emergencyFund = 0
  for (const g of input.goals) {
    const p = goalProgress(g, today)
    if (p.monthlyNeeded <= 0) continue
    savingsLines.push({
      label: g.isEmergencyFund
        ? bi(`Fondo de emergencia: ${g.name}`, `Emergency fund: ${g.name}`)
        : bi(`Meta: ${g.name}`, `Goal: ${g.name}`),
      amount: p.monthlyNeeded,
      note:
        p.basis === 'deadline'
          ? bi(
              `restante ÷ ${p.monthsLeft} mes(es) hasta ${g.deadline}`,
              `remaining ÷ ${p.monthsLeft} ${p.monthsLeft === 1 ? 'month' : 'months'} until ${g.deadline}`,
            )
          : p.basis === 'overdue'
            ? bi(
                'fecha límite vencida: se cuenta todo lo restante',
                'deadline passed: the full remaining amount is counted',
              )
            : bi('aporte mensual planificado', 'planned monthly contribution'),
      countedIn: 'goal',
    })
    if (g.isEmergencyFund) emergencyFund += p.monthlyNeeded
  }
  const savingsTotal = savingsLines.reduce((s, l) => s + l.amount, 0)

  const incomeDelta = input.adjustments?.incomeDelta ?? 0
  const expenseDelta = input.adjustments?.expenseDelta ?? 0
  const expensesTotal = budgetTotal + unbudgetedRecurring + expenseDelta
  const income = incomeTotal + incomeDelta
  const projectedSurplus = income - expensesTotal - savingsTotal

  assumptions.push(
    bi(
      'Los pagos recurrentes semanales o anuales se convierten a su equivalente mensual.',
      'Weekly or yearly recurring payments are converted to their monthly equivalent.',
    ),
    bi(
      'Los gastos planificados son tus límites de presupuesto del mes más los recurrentes sin presupuesto.',
      'Planned spending is this month’s budget limits plus recurring payments without a budget.',
    ),
    bi(
      'Los aportes a metas con fecha se reparten por igual entre los meses restantes, contando el mes actual.',
      'Contributions to goals with a deadline are spread evenly over the remaining months, including this one.',
    ),
    bi(
      'El dinero libre actual (saldo menos reservas) se muestra aparte y no se suma al excedente mensual.',
      'Current free cash (balance minus set-asides) is shown separately and isn’t added to the monthly surplus.',
    ),
  )
  if (incomeDelta || expenseDelta) {
    const label = input.adjustments?.label ? `: ${input.adjustments.label}` : ''
    assumptions.push(
      bi(
        `Escenario hipotético aplicado${label} (no cambia tus datos reales).`,
        `Hypothetical scenario applied${label} (your real data doesn’t change).`,
      ),
    )
  }

  return {
    month,
    freeCash: input.freeCash,
    income: { total: income, basis: incomeBasis, lines: incomeLines },
    expenses: {
      total: expensesTotal,
      budgetTotal,
      unbudgetedRecurring,
      lines: expenseLines,
      excludedAsDuplicate: excluded,
    },
    savings: { total: savingsTotal, emergencyFund, lines: savingsLines },
    adjustments: { incomeDelta, expenseDelta, label: input.adjustments?.label },
    projectedSurplus,
    shortfall: Math.max(0, -projectedSurplus),
    suggestedMonthlyInvestment: Math.max(0, projectedSurplus),
    assumptions,
    missing,
  }
}

export type ProjectionInput = {
  startingCapital: number
  monthlyContribution: number
  years: number
  annualReturnBps: number
}

export type ProjectionResult = {
  points: Array<{ year: number; contributed: number; value: number; growth: number }>
  totalContributed: number
  estimatedGrowth: number
  finalValue: number
  assumptions: Array<string>
}

/**
 * Future value with monthly compounding at (annual return / 12) and
 * contributions at the end of each month.
 */
export function projectInvestment(input: ProjectionInput): ProjectionResult {
  const years = Math.max(0, Math.min(60, Math.round(input.years)))
  const r = input.annualReturnBps / 10_000 / 12
  let value = input.startingCapital
  let contributed = input.startingCapital
  const points = [{ year: 0, contributed, value, growth: 0 }]
  for (let m = 1; m <= years * 12; m++) {
    value = value * (1 + r) + input.monthlyContribution
    contributed += input.monthlyContribution
    if (m % 12 === 0) {
      const v = Math.round(value)
      points.push({ year: m / 12, contributed, value: v, growth: v - contributed })
    }
  }
  const finalValue = Math.round(value)
  return {
    points,
    totalContributed: contributed,
    estimatedGrowth: finalValue - contributed,
    finalValue,
    assumptions: [
      `Rendimiento anual constante de ${(input.annualReturnBps / 100).toFixed(2)} %, capitalizado mensualmente.`,
      'Aportes iguales al final de cada mes, sin aumentos.',
      'No incluye impuestos, comisiones ni inflación.',
      'Es una simulación educativa, no una recomendación de inversión.',
    ],
  }
}

export type CategoryHistoryMonth = { expense: number; recurringExpense: number; count: number }

export type CategoryForecastInput = {
  /** Actual spending so far this month (minor units), confirmed recurring included. */
  spent: number
  /** Part of `spent` that came from confirmed recurring payments. */
  recurringSpent: number
  /** Recurring payments forecast for the rest of this month, not yet confirmed. */
  pendingRecurring: number
  elapsedDays: number
  daysInMonth: number
  /** Up to the last 3 months that had spending in this category. */
  history: Array<CategoryHistoryMonth>
}

export type CategoryForecast = {
  projected: number
  method: 'history-once-a-month' | 'history-pace' | 'current-pace' | 'too-early'
}

/**
 * Month-end forecast for one category.
 * - With history, categories paid about once a month (rent, utilities) are
 *   projected as max(spent so far, typical month); categories with frequent
 *   purchases add the typical daily amount for the remaining days.
 * - Without history, the current daily pace is used after the first week.
 * Confirmed and pending recurring payments are always added at face value.
 */
export function forecastCategory(input: CategoryForecastInput): CategoryForecast {
  const variable = Math.max(0, input.spent - input.recurringSpent)
  const remainingDays = Math.max(0, input.daysInMonth - input.elapsedDays)
  const fixed = input.recurringSpent + input.pendingRecurring
  const months = input.history.filter((h) => h.count > 0)
  if (months.length > 0) {
    const typical = months.reduce((s, h) => s + Math.max(0, h.expense - h.recurringExpense), 0) / months.length
    const avgCount = months.reduce((s, h) => s + h.count, 0) / months.length
    if (avgCount < 1.5) {
      return { projected: Math.round(fixed + Math.max(variable, typical)), method: 'history-once-a-month' }
    }
    return {
      projected: Math.round(fixed + variable + (typical / input.daysInMonth) * remainingDays),
      method: 'history-pace',
    }
  }
  if (input.elapsedDays < 7) return { projected: Math.round(fixed + variable), method: 'too-early' }
  return {
    projected: Math.round(fixed + (variable / input.elapsedDays) * input.daysInMonth),
    method: 'current-pace',
  }
}
