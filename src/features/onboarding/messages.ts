import { defineMessages } from '~/i18n'

export const messages = defineMessages({
  es: {
    signOut: 'Salir',
    hello: (name: string | undefined) => (name ? `Hola, ${name}.` : 'Hola.'),
    headline: 'Preparemos tu espacio.',
    intro:
      'Tres pasos cortos y verás cuánto dinero tienes libre, a dónde se va y cuánto puedes ahorrar.',
    progress: 'Progreso de configuración',
    steps: {
      currency: { label: 'Moneda', description: 'La de todas tus cuentas' },
      account: { label: 'Primera cuenta', description: 'Dónde está tu dinero' },
      transaction: {
        label: 'Primer movimiento',
        description: 'Un gasto o un ingreso',
      },
    },
    currency: {
      title: '¿En qué moneda manejas tu dinero?',
      body: 'Todas tus cuentas usarán esta moneda. No se puede cambiar después.',
      label: 'Moneda',
      hint: (tz: string) =>
        `Tu zona horaria es ${tz}. La usamos para saber qué es “este mes”.`,
      submit: 'Continuar',
    },
    account: {
      title: 'Crea tu primera cuenta',
      body: 'Una cuenta de banco, de ahorro o tu efectivo. Podrás agregar más después.',
      typeLabel: 'Tipo de cuenta',
      types: {
        checking: {
          label: 'Cuenta corriente',
          description: 'Donde recibes tu sueldo',
        },
        savings: {
          label: 'Cuenta de ahorro',
          description: 'Dinero que no tocas a diario',
        },
        cash: { label: 'Efectivo', description: 'Lo que llevas en la cartera' },
        credit: {
          label: 'Tarjeta de crédito',
          description: 'Se registra como deuda',
        },
        other: { label: 'Otra', description: 'Cualquier otro lugar' },
      },
      defaultName: 'Cuenta principal',
      name: 'Nombre',
      nameRequired: 'Ponle un nombre a la cuenta.',
      debt: 'Deuda actual',
      balance: 'Saldo de hoy',
      debtHint: 'Lo que debes hoy en la tarjeta. Puede ser 0.',
      balanceHint: 'El dinero que tiene hoy esta cuenta. Puede ser 0.',
      submit: 'Crear cuenta',
    },
    transaction: {
      title: 'Registra tu primer movimiento',
      body: 'Por ejemplo, tu última compra en el supermercado o tu salario.',
      submit: 'Guardar y ver mi resumen',
      later: 'Lo haré después',
    },
  },
  en: {
    signOut: 'Sign out',
    hello: (name: string | undefined) => (name ? `Hi, ${name}.` : 'Hi.'),
    headline: "Let's set up your space.",
    intro:
      "Three quick steps and you'll see how much money you have free, where it goes, and how much you can save.",
    progress: 'Setup progress',
    steps: {
      currency: { label: 'Currency', description: 'Used by all your accounts' },
      account: { label: 'First account', description: 'Where your money is' },
      transaction: {
        label: 'First transaction',
        description: 'An expense or income',
      },
    },
    currency: {
      title: 'What currency do you use?',
      body: "All your accounts will use this currency. You can't change it later.",
      label: 'Currency',
      hint: (tz: string) =>
        `Your time zone is ${tz}. We use it to know what “this month” is.`,
      submit: 'Continue',
    },
    account: {
      title: 'Create your first account',
      body: 'A bank account, savings, or your cash. You can add more later.',
      typeLabel: 'Account type',
      types: {
        checking: {
          label: 'Checking account',
          description: 'Where you get paid',
        },
        savings: {
          label: 'Savings account',
          description: "Money you don't touch daily",
        },
        cash: { label: 'Cash', description: 'What you carry in your wallet' },
        credit: {
          label: 'Credit card',
          description: 'Tracked as debt',
        },
        other: { label: 'Other', description: 'Anywhere else' },
      },
      defaultName: 'Main account',
      name: 'Name',
      nameRequired: 'Give the account a name.',
      debt: 'Current debt',
      balance: "Today's balance",
      debtHint: 'What you owe on the card today. Can be 0.',
      balanceHint: 'The money in this account today. Can be 0.',
      submit: 'Create account',
    },
    transaction: {
      title: 'Add your first transaction',
      body: 'For example, your last grocery run or your paycheck.',
      submit: 'Save and see my summary',
      later: "I'll do it later",
    },
  },
})
