import { createFileRoute } from '@tanstack/react-router'
import { pageHead } from '~/i18n'
import { TransactionsPage } from '~/features/transactions/TransactionsPage'

type Search = {
  desde?: string
  hasta?: string
  tipo?: 'income' | 'expense' | 'transfer'
  categoria?: string
  cuenta?: string
  q?: string
  id?: string
  vista?: 'movimientos' | 'recurrentes'
}

const str = (v: unknown) => (typeof v === 'string' && v ? v : undefined)

export const Route = createFileRoute('/_app/transacciones')({
  head: pageHead('transactions'),
  validateSearch: (s: Record<string, unknown>): Search => ({
    desde: str(s.desde),
    hasta: str(s.hasta),
    tipo: ['income', 'expense', 'transfer'].includes(String(s.tipo))
      ? (s.tipo as Search['tipo'])
      : undefined,
    categoria: str(s.categoria),
    cuenta: str(s.cuenta),
    q: str(s.q),
    id: str(s.id),
    vista: s.vista === 'recurrentes' ? 'recurrentes' : undefined,
  }),
  component: TransactionsPage,
})
