/** Browser tab titles. Route `head` functions read them when they run. */
import { defineMessages, tNow } from './messages'

const titles = defineMessages({
  es: {
    app: 'Simple Money · Finanzas personales',
    description:
      'Controla gastos, presupuesto, metas de ahorro e inversión con un asistente de IA.',
    dashboard: 'Inicio',
    transactions: 'Movimientos',
    budgets: 'Presupuestos',
    goals: 'Metas',
    investment: 'Inversión',
    notes: 'Notas',
    assistant: 'Asistente IA',
    settings: 'Ajustes',
    reference: 'Material de referencia',
    signIn: 'Entrar',
  },
  en: {
    app: 'Simple Money · Personal finance',
    description:
      'Track spending, budgets, savings goals and investing with an AI assistant.',
    dashboard: 'Home',
    transactions: 'Transactions',
    budgets: 'Budgets',
    goals: 'Goals',
    investment: 'Investing',
    notes: 'Notes',
    assistant: 'AI assistant',
    settings: 'Settings',
    reference: 'Reference material',
    signIn: 'Sign in',
  },
})

export type PageKey = Exclude<
  keyof (typeof titles)['es'],
  'app' | 'description'
>

/** `head` for a route: "Metas · Simple Money" / "Goals · Simple Money". */
export function pageHead(page: PageKey) {
  return () => ({ meta: [{ title: `${tNow(titles)[page]} · Simple Money` }] })
}

export function appTitle() {
  return tNow(titles).app
}

export function appDescription() {
  return tNow(titles).description
}
