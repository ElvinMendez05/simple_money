import { defineMessages } from '~/i18n'

export const messages = defineMessages({
  es: {
    page: {
      title: 'Inversión',
      subtitle:
        'Cuánto te sobra cada mes para invertir y cómo podría crecer. Es una guía educativa: no compra ni recomienda productos.',
    },
    units: {
      years: (n: number) => `${n} ${n === 1 ? 'año' : 'años'}`,
      pct: (v: string) => `${v} %`,
    },
    plan: {
      heading: (month: string) => `Tu plan de ${month}`,
      shortEachMonth: 'Te falta cada mes',
      canInvestEachMonth: 'Podrías invertir cada mes',
      whatIfBadge: 'Con tus cambios hipotéticos',
      negativeHint:
        'Tus gastos planificados y los aportes a tus metas superan tu ingreso esperado. Hasta cubrirlos, lo recomendable es no invertir.',
      positiveHint: (month: string) =>
        `Es lo que te sobra en ${month} después de tus gastos planificados y de apartar para tus metas.`,
      freeCash: 'Dinero libre hoy',
      freeCashHint: 'Lo que ya tienes. No se suma a lo que te sobra cada mes.',
      missingTitle: 'Faltan datos para un cálculo completo',
      setIncome: 'Fijar ingreso en Ajustes',
      addRecurring: 'Agregar pagos recurrentes',
      createBudget: 'Crear presupuesto',
      calcTitle: 'Cómo llegamos a esta cifra',
      income: 'Ingreso esperado',
      incomeOverride: 'Lo fijaste en Ajustes.',
      incomeEmpty: 'No tienes ingresos recurrentes registrados.',
      expenses: 'Gastos planificados',
      expensesEmpty: 'Sin presupuestos ni pagos recurrentes.',
      seeBudgets: 'Ver presupuestos',
      savings: 'Aportes a tus metas',
      savingsEmpty: 'No tienes aportes pendientes.',
      seeGoals: 'Ver metas',
      yourChanges: 'Tus cambios hipotéticos',
      incomeDelta: 'Ingreso',
      expenseDelta: 'Gastos',
      short: 'Te falta',
      surplus: 'Te sobra',
      formulaTitle: 'La fórmula',
      formula:
        'Ingreso esperado menos gastos planificados menos aportes pendientes a tus metas. El fondo de emergencia se cuenta una sola vez. Si el resultado es negativo, el aporte sugerido a inversión es cero.',
      duplicates: (n: number) => `Pagos que no contamos dos veces (${n})`,
      assumptions: 'Supuestos del plan',
    },
    whatIf: {
      title: '¿Y si cambia algo?',
      hint: 'Mueve los controles para ver el efecto en lo que te sobra. Tus datos no cambian.',
      income: 'Cambio en tu ingreso mensual',
      expenses: 'Cambio en tus gastos mensuales',
      reset: 'Volver a mis datos',
    },
    sim: {
      title: 'Simula cómo crecería',
      hint: 'Estimación con un rendimiento constante. Los resultados reales pueden ser distintos.',
      capital: 'Empiezas con',
      contribution: 'Aportas cada mes',
      years: 'Durante',
      rate: 'Rendimiento anual supuesto',
      useSurplus: (amount: string) => `Aportar lo que te sobra (${amount})`,
      useFreeCash: (amount: string) =>
        `Empezar con tu dinero libre (${amount})`,
      contributed: 'Habrás aportado',
      growth: 'Crecimiento estimado',
      finalIn: (years: string) => `Tendrías en ${years}`,
      assumptionsTitle: 'Supuestos de la simulación',
      assumptions: (rate: string) => [
        `Rendimiento anual constante de ${rate} %, capitalizado mensualmente.`,
        'Aportes iguales al final de cada mes, sin aumentos.',
        'No incluye impuestos, comisiones ni inflación.',
        'Es una simulación educativa, no una recomendación de inversión.',
      ],
      save: 'Guardar escenario',
    },
    saved: {
      title: 'Escenarios guardados',
      emptyTitle: 'Aún no guardas escenarios',
      emptyHint:
        'Guarda una simulación con una nota de por qué te interesa. El asistente podrá usarla para responderte.',
      comparing: 'Comparando',
      ragError: 'El asistente no pudo leerlo',
      ragPending: 'Preparando para el asistente',
      summary: (capital: string, monthly: string) =>
        `Empiezas con ${capital} y aportas ${monthly} al mes`,
      outcome: (years: string, rate: string, final: string) =>
        `${years} al ${rate}, tendrías ${final}`,
      options: (name: string) => `Opciones del escenario ${name}`,
      load: 'Cargar en el simulador',
      compare: 'Comparar en el gráfico',
      stopCompare: 'Dejar de comparar',
      delete: 'Eliminar',
      deleted: 'Escenario eliminado',
    },
    dialog: {
      title: 'Guardar escenario',
      description:
        'Cuenta por qué te interesa. El asistente podrá usar esta explicación al responderte.',
      defaultName: (monthly: string, years: string) =>
        `${monthly} al mes, ${years}`,
      defaultExplanation: (v: {
        monthly: string
        years: string
        capital: string
        rate: string
        final: string
      }) =>
        `Invertir ${v.monthly} al mes durante ${v.years}, empezando con ${v.capital}, ` +
        `con un rendimiento anual supuesto de ${v.rate}. Valor final estimado: ${v.final}. ` +
        'Motivo: ',
      name: 'Nombre',
      why: 'Por qué te interesa',
      saved: 'Escenario guardado',
    },
  },
  en: {
    page: {
      title: 'Investing',
      subtitle:
        'How much you have left each month to invest, and how it could grow. This is an educational guide: it doesn’t buy or recommend products.',
    },
    units: {
      years: (n: number) => `${n} ${n === 1 ? 'year' : 'years'}`,
      pct: (v: string) => `${v}%`,
    },
    plan: {
      heading: (month: string) => `Your plan for ${month}`,
      shortEachMonth: 'You’re short each month',
      canInvestEachMonth: 'You could invest each month',
      whatIfBadge: 'With your what-if changes',
      negativeHint:
        'Your planned spending and goal contributions are more than your expected income. Until that’s covered, it’s best not to invest.',
      positiveHint: (month: string) =>
        `What you have left in ${month} after planned spending and setting money aside for your goals.`,
      freeCash: 'Free cash today',
      freeCashHint:
        'What you already have. It isn’t added to what’s left each month.',
      missingTitle: 'Some data is missing for a full calculation',
      setIncome: 'Set income in Settings',
      addRecurring: 'Add recurring payments',
      createBudget: 'Create a budget',
      calcTitle: 'How we got this number',
      income: 'Expected income',
      incomeOverride: 'You set it in Settings.',
      incomeEmpty: 'You have no recurring income set up.',
      expenses: 'Planned spending',
      expensesEmpty: 'No budgets or recurring payments.',
      seeBudgets: 'See budgets',
      savings: 'Goal contributions',
      savingsEmpty: 'You have no pending contributions.',
      seeGoals: 'See goals',
      yourChanges: 'Your what-if changes',
      incomeDelta: 'Income',
      expenseDelta: 'Spending',
      short: 'You’re short',
      surplus: 'Left over',
      formulaTitle: 'The formula',
      formula:
        'Expected income minus planned spending minus pending goal contributions. Your emergency fund is counted only once. If the result is negative, the suggested investment is zero.',
      duplicates: (n: number) => `Payments we don’t count twice (${n})`,
      assumptions: 'Plan assumptions',
    },
    whatIf: {
      title: 'What if something changes?',
      hint: 'Move the sliders to see the effect on what you have left. Your data doesn’t change.',
      income: 'Change in your monthly income',
      expenses: 'Change in your monthly spending',
      reset: 'Back to my data',
    },
    sim: {
      title: 'See how it could grow',
      hint: 'Estimate based on a constant return. Actual results may differ.',
      capital: 'Starting amount',
      contribution: 'Monthly contribution',
      years: 'For',
      rate: 'Assumed annual return',
      useSurplus: (amount: string) => `Invest what’s left over (${amount})`,
      useFreeCash: (amount: string) => `Start with your free cash (${amount})`,
      contributed: 'You’ll have put in',
      growth: 'Estimated growth',
      finalIn: (years: string) => `You’d have in ${years}`,
      assumptionsTitle: 'Simulation assumptions',
      assumptions: (rate: string) => [
        `Constant annual return of ${rate}%, compounded monthly.`,
        'Equal contributions at the end of each month, with no increases.',
        'Doesn’t include taxes, fees or inflation.',
        'This is an educational simulation, not investment advice.',
      ],
      save: 'Save scenario',
    },
    saved: {
      title: 'Saved scenarios',
      emptyTitle: 'No saved scenarios yet',
      emptyHint:
        'Save a simulation with a note on why it interests you. The assistant can use it to answer you.',
      comparing: 'Comparing',
      ragError: 'The assistant couldn’t read it',
      ragPending: 'Getting it ready for the assistant',
      summary: (capital: string, monthly: string) =>
        `Start with ${capital} and add ${monthly} a month`,
      outcome: (years: string, rate: string, final: string) =>
        `${years} at ${rate}, you’d have ${final}`,
      options: (name: string) => `Options for scenario ${name}`,
      load: 'Load in the simulator',
      compare: 'Compare on the chart',
      stopCompare: 'Stop comparing',
      delete: 'Delete',
      deleted: 'Scenario deleted',
    },
    dialog: {
      title: 'Save scenario',
      description:
        'Say why it interests you. The assistant can use this explanation when it answers you.',
      defaultName: (monthly: string, years: string) =>
        `${monthly} a month, ${years}`,
      defaultExplanation: (v: {
        monthly: string
        years: string
        capital: string
        rate: string
        final: string
      }) =>
        `Invest ${v.monthly} a month for ${v.years}, starting with ${v.capital}, ` +
        `at an assumed annual return of ${v.rate}. Estimated final value: ${v.final}. ` +
        'Reason: ',
      name: 'Name',
      why: 'Why it interests you',
      saved: 'Scenario saved',
    },
  },
})
