import { createFileRoute } from '@tanstack/react-router'
import { isMonth } from '@convex/lib/dates'
import { pageHead } from '~/i18n'
import { BudgetsPage } from '~/features/budgets/BudgetsPage'

export const Route = createFileRoute('/_app/presupuestos')({
  head: pageHead('budgets'),
  validateSearch: (s: Record<string, unknown>): { mes?: string } => ({
    mes: typeof s.mes === 'string' && isMonth(s.mes) ? s.mes : undefined,
  }),
  component: BudgetsPage,
})
