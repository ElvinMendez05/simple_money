import { createFileRoute } from '@tanstack/react-router'
import { pageHead } from '~/i18n'
import { InvestmentPage } from '~/features/investment/InvestmentPage'

type Search = {
  capital?: number
  aporte?: number
  anos?: number
  rend?: number
  escenario?: string
}

function num(v: unknown): number | undefined {
  const n =
    typeof v === 'number'
      ? v
      : typeof v === 'string' && v.trim() !== ''
        ? Number(v)
        : NaN
  return Number.isFinite(n) ? n : undefined
}

export const Route = createFileRoute('/_app/inversion')({
  head: pageHead('investment'),
  validateSearch: (s: Record<string, unknown>): Search => ({
    capital: num(s.capital),
    aporte: num(s.aporte),
    anos: num(s.anos),
    rend: num(s.rend),
    escenario: typeof s.escenario === 'string' ? s.escenario : undefined,
  }),
  component: InvestmentPage,
})
