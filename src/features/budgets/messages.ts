import { defineMessages } from '~/i18n'

export const messages = defineMessages({
  es: {
    page: {
      title: 'Presupuestos',
      subtitle:
        'Un límite por categoría. Se actualiza al instante con cada gasto que registras.',
      copied: (month: string) => `Presupuesto copiado desde ${month}`,
      copyFrom: 'Copiar de',
      month: 'Mes',
      prevMonth: 'Mes anterior',
      nextMonth: 'Mes siguiente',
      backToCurrent: 'Volver al mes actual',
      overTitle: (n: number) =>
        n === 1
          ? 'Una categoría superó su límite'
          : `${n} categorías superaron su límite`,
      overBody:
        'Revisa esos gastos o sube el límite si el presupuesto se quedó corto.',
      likelyOverTitle: (n: number) =>
        n === 1
          ? 'Una categoría podría excederse este mes'
          : `${n} categorías podrían excederse este mes`,
      likelyOverBody:
        'Es un pronóstico con tu ritmo de gasto y tus pagos recurrentes pendientes.',
      byCategory: 'Por categoría',
      emptyTitle: (month: string) => `Sin presupuesto para ${month}`,
      emptyBody: 'Agrega un límite abajo o copia el del mes anterior.',
      unbudgetedBefore: 'Gastaste',
      unbudgetedAfter: 'en categorías sin presupuesto.',
      seeExpenses: 'Ver gastos',
    },
    summary: {
      unbudgeted: 'Sin presupuesto',
      monthTotal: 'Total del mes',
      budgeted: 'Presupuestado',
      spent: 'Gastado',
      over: 'Te pasaste',
      left: 'Te queda',
      spentOf: (month: string) => `Gastado de ${month}`,
      whereItWent: 'En qué se fue',
      whereItWentHint: 'Gastos del mes por categoría',
      noExpenses: 'Aún no hay gastos este mes.',
      donutLabel: (month: string) => `Gastos de ${month} por categoría`,
      forecast: (projected: string) =>
        `A este ritmo cerrarás el mes en ${projected}`,
      forecastOver: (overBy: string) => `, ${overBy} por encima del total.`,
    },
    row: {
      likelyOver: (amount: string) => `Podría cerrar el mes en ${amount}`,
      forecast: (amount: string) => `Pronóstico a fin de mes: ${amount}`,
      limitOf: (amount: string) => `Límite de ${amount}`,
      options: (name: string) => `Opciones de ${name}`,
      seeExpenses: 'Ver gastos',
      editLimit: 'Editar límite',
      remove: 'Quitar presupuesto',
      removed: 'Presupuesto quitado',
      updated: 'Límite actualizado',
      newLimitFor: (name: string) => `Nuevo límite para ${name}`,
    },
    add: {
      title: 'Agregar un límite',
      limitRequired: 'Ingresa un límite mayor que cero.',
      added: 'Límite agregado',
      category: 'Categoría',
      monthlyLimit: 'Límite mensual',
    },
  },
  en: {
    page: {
      title: 'Budgets',
      subtitle:
        'One limit per category. Updates instantly with every expense you log.',
      copied: (month: string) => `Budget copied from ${month}`,
      copyFrom: 'Copy from',
      month: 'Month',
      prevMonth: 'Previous month',
      nextMonth: 'Next month',
      backToCurrent: 'Back to this month',
      overTitle: (n: number) =>
        n === 1
          ? 'One category went over its limit'
          : `${n} categories went over their limit`,
      overBody:
        'Review those expenses, or raise the limit if the budget fell short.',
      likelyOverTitle: (n: number) =>
        n === 1
          ? 'One category may go over this month'
          : `${n} categories may go over this month`,
      likelyOverBody:
        'This forecast uses your spending pace and your upcoming recurring payments.',
      byCategory: 'By category',
      emptyTitle: (month: string) => `No budget for ${month}`,
      emptyBody: 'Add a limit below, or copy last month’s.',
      unbudgetedBefore: 'You spent',
      unbudgetedAfter: 'in categories without a budget.',
      seeExpenses: 'See expenses',
    },
    summary: {
      unbudgeted: 'No budget',
      monthTotal: 'Month total',
      budgeted: 'Budgeted',
      spent: 'Spent',
      over: 'Over by',
      left: 'Left',
      spentOf: (month: string) => `Spent in ${month}`,
      whereItWent: 'Where it went',
      whereItWentHint: 'This month’s expenses by category',
      noExpenses: 'No expenses this month yet.',
      donutLabel: (month: string) => `${month} expenses by category`,
      forecast: (projected: string) =>
        `At this pace you’ll end the month at ${projected}`,
      forecastOver: (overBy: string) => `, ${overBy} over the total.`,
    },
    row: {
      likelyOver: (amount: string) => `Could end the month at ${amount}`,
      forecast: (amount: string) => `Month-end forecast: ${amount}`,
      limitOf: (amount: string) => `Limit of ${amount}`,
      options: (name: string) => `${name} options`,
      seeExpenses: 'See expenses',
      editLimit: 'Edit limit',
      remove: 'Remove budget',
      removed: 'Budget removed',
      updated: 'Limit updated',
      newLimitFor: (name: string) => `New limit for ${name}`,
    },
    add: {
      title: 'Add a limit',
      limitRequired: 'Enter a limit greater than zero.',
      added: 'Limit added',
      category: 'Category',
      monthlyLimit: 'Monthly limit',
    },
  },
})
