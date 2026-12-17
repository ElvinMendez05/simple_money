import { defineMessages } from '~/i18n'

export const messages = defineMessages({
  es: {
    nav: {
      dashboard: 'Inicio',
      transactions: 'Movimientos',
      budgets: 'Presupuestos',
      goals: 'Metas',
      investment: 'Inversión',
      notes: 'Notas',
      assistant: 'Asistente IA',
    },
    preparing: 'Preparando tu espacio…',
    skipToContent: 'Saltar al contenido',
    homeLink: 'Simple Money, ir al inicio',
    newTransaction: 'Nuevo movimiento',
    mainNav: 'Principal',
    plan: 'Planificar',
    settings: 'Ajustes',
    signOut: 'Cerrar sesión',
    yourAccount: 'Tu cuenta',
    assistantShort: 'Asistente',
    collapseNav: 'Contraer menú',
    expandNav: 'Expandir menú',
  },
  en: {
    nav: {
      dashboard: 'Home',
      transactions: 'Transactions',
      budgets: 'Budgets',
      goals: 'Goals',
      investment: 'Investing',
      notes: 'Notes',
      assistant: 'AI assistant',
    },
    preparing: 'Setting up your space…',
    skipToContent: 'Skip to content',
    homeLink: 'Simple Money, go to home',
    newTransaction: 'New transaction',
    mainNav: 'Main',
    plan: 'Plan',
    settings: 'Settings',
    signOut: 'Sign out',
    yourAccount: 'Your account',
    assistantShort: 'Assistant',
    collapseNav: 'Collapse sidebar',
    expandNav: 'Expand sidebar',
  },
})

export type NavKey = keyof (typeof messages)['es']['nav']
