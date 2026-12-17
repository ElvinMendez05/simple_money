import { defineMessages } from '~/i18n'

export const messages = defineMessages({
  es: {
    hello: (name: string | null) => (name ? `Hola, ${name}` : 'Hola'),
    balance: {
      title: 'Dinero libre',
      tooltip:
        'Tu saldo total menos lo que reservaste para metas. Es lo que puedes gastar sin tocar tus ahorros.',
      whatIs: 'Qué es el dinero libre',
      total: 'Saldo total',
      reserved: 'Reservado en metas',
      expense: 'Gasto',
      income: 'Ingreso',
      transfer: 'Transferir',
      save: 'Ahorrar',
      yourAccounts: 'Tus cuentas',
      accounts: 'Cuentas',
    },
    month: {
      byCategory: 'Gastos por categoría',
      spent: 'Gastaste',
      received: 'Recibiste',
      empty: 'Tus gastos del mes aparecerán aquí por categoría.',
      donutLabel: (month: string) => `Gastos de ${month} por categoría`,
    },
    goals: {
      title: 'Tus metas de ahorro',
      seeGoals: 'Ver metas',
      emptyTitle: 'Empieza con un fondo de emergencia',
      createGoal: 'Crear una meta',
      emptyBody: 'Guardar de 3 a 6 meses de gastos te protege de imprevistos.',
      listLabel: 'Metas de ahorro',
      of: (amount: string) => `de ${amount}`,
      progress: (name: string) => `Progreso de ${name}`,
      setAside: (amount: string) => `Aparta ${amount} al mes`,
      saved: (pct: number) => `${pct} % ahorrado`,
      status: {
        complete: 'Completada',
        overdue: 'Vencida',
        onTrack: 'En camino',
        behind: 'Atrasada',
        noDate: 'Sin fecha',
      },
    },
    recent: {
      title: 'Movimientos recientes',
      seeAll: 'Ver todos',
      emptyTitle: 'Aún no hay movimientos',
      emptyBody:
        'Registra un gasto o un ingreso y verás aquí a dónde va tu dinero.',
      addExpense: 'Registrar un gasto',
      transfer: (to: string | null) =>
        to ? `Transferencia a ${to}` : 'Transferencia',
    },
    budget: {
      title: 'Presupuesto del mes',
      emptyTitle: 'Pon un límite a lo que más gastas',
      emptyBody:
        'Con un presupuesto por categoría verás a tiempo si un gasto se te va de las manos.',
      create: 'Crear presupuesto',
      total: 'Total del mes',
      over: (n: number) =>
        `${n} ${n === 1 ? 'categoría excedida' : 'categorías excedidas'}. `,
      likelyOver: (n: number) =>
        `${n} ${n === 1 ? 'podría excederse' : 'podrían excederse'} a este ritmo.`,
    },
    invest: {
      title: 'Podrías invertir',
      simulate: 'Simular',
      nothing: 'Por ahora, nada',
      shortfallBefore: 'Tus presupuestos y aportes a metas suman',
      shortfallAfter:
        'más que tu ingreso esperado cada mes. Baja un presupuesto o alarga el plazo de una meta para liberar dinero.',
      leftover:
        'Lo que te sobra después de tus gastos planificados y de apartar para tus metas.',
    },
    trend: {
      title: 'Ingresos y gastos',
      note: 'Últimos 6 meses. Las transferencias entre tus cuentas no cuentan.',
      sampleNote:
        'Datos de ejemplo. Tu gráfico aparecerá cuando registres movimientos.',
    },
    upcoming: {
      title: 'Próximos pagos',
      empty: 'Nada programado para los próximos 14 días.',
      overdue: (when: string) => `Vencido, ${when}`,
      paid: 'Pago registrado',
      recordPayment: 'Registrar pago',
    },
    ask: {
      title: 'Pregúntale a tu asistente',
      realData: 'Responde con tus datos reales.',
      inputLabel: 'Pregunta sobre tus finanzas',
      placeholder: '¿Cuánto gasté en supermercado el mes pasado?',
      submit: 'Preguntar',
      suggestions: [
        '¿Qué presupuestos podrían excederse este mes?',
        '¿Cuánto podría invertir al mes?',
        '¿En qué gasto más?',
      ],
    },
  },
  en: {
    hello: (name: string | null) => (name ? `Hi, ${name}` : 'Hi'),
    balance: {
      title: 'Free money',
      tooltip:
        'Your total balance minus what you set aside for goals. It’s what you can spend without touching your savings.',
      whatIs: 'What is free money',
      total: 'Total balance',
      reserved: 'Set aside for goals',
      expense: 'Expense',
      income: 'Income',
      transfer: 'Transfer',
      save: 'Save',
      yourAccounts: 'Your accounts',
      accounts: 'Accounts',
    },
    month: {
      byCategory: 'Spending by category',
      spent: 'You spent',
      received: 'You received',
      empty: 'Your spending this month will show up here by category.',
      donutLabel: (month: string) => `${month} spending by category`,
    },
    goals: {
      title: 'Your savings goals',
      seeGoals: 'See goals',
      emptyTitle: 'Start with an emergency fund',
      createGoal: 'Create a goal',
      emptyBody:
        'Saving 3 to 6 months of expenses protects you from surprises.',
      listLabel: 'Savings goals',
      of: (amount: string) => `of ${amount}`,
      progress: (name: string) => `${name} progress`,
      setAside: (amount: string) => `Set aside ${amount} a month`,
      saved: (pct: number) => `${pct}% saved`,
      status: {
        complete: 'Completed',
        overdue: 'Overdue',
        onTrack: 'On track',
        behind: 'Behind',
        noDate: 'No date',
      },
    },
    recent: {
      title: 'Recent activity',
      seeAll: 'See all',
      emptyTitle: 'No activity yet',
      emptyBody:
        'Add an expense or income and you’ll see where your money goes.',
      addExpense: 'Add an expense',
      transfer: (to: string | null) => (to ? `Transfer to ${to}` : 'Transfer'),
    },
    budget: {
      title: 'This month’s budget',
      emptyTitle: 'Set a limit on what you spend most',
      emptyBody:
        'With a budget per category, you’ll know in time if spending gets out of hand.',
      create: 'Create budget',
      total: 'Month total',
      over: (n: number) =>
        `${n} ${n === 1 ? 'category over budget' : 'categories over budget'}. `,
      likelyOver: (n: number) => `${n} could go over at this pace.`,
    },
    invest: {
      title: 'You could invest',
      simulate: 'Simulate',
      nothing: 'Nothing for now',
      shortfallBefore: 'Your budgets and goal contributions add up to',
      shortfallAfter:
        'more than your expected monthly income. Lower a budget or extend a goal’s deadline to free up money.',
      leftover:
        'What’s left after your planned spending and setting money aside for your goals.',
    },
    trend: {
      title: 'Income and expenses',
      note: 'Last 6 months. Transfers between your accounts don’t count.',
      sampleNote: 'Sample data. Your chart will appear once you add activity.',
    },
    upcoming: {
      title: 'Upcoming payments',
      empty: 'Nothing scheduled for the next 14 days.',
      overdue: (when: string) => `Overdue, ${when}`,
      paid: 'Payment recorded',
      recordPayment: 'Record payment',
    },
    ask: {
      title: 'Ask your assistant',
      realData: 'Answers with your real data.',
      inputLabel: 'Ask about your finances',
      placeholder: 'How much did I spend on groceries last month?',
      submit: 'Ask',
      suggestions: [
        'Which budgets could go over this month?',
        'How much could I invest each month?',
        'What do I spend the most on?',
      ],
    },
  },
})
