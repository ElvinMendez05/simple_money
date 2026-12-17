import { defineMessages } from '~/i18n'

type GenerationError = 'timeout' | 'rateLimit' | 'notConfigured' | 'modelError'

export const messages = defineMessages({
  es: {
    examples: [
      '¿Cuánto gasté en supermercado el mes pasado comparado con el mes anterior?',
      '¿Qué presupuestos probablemente voy a exceder este mes?',
      '¿Cuánto debo apartar al mes para completar mi fondo de emergencia en diciembre?',
      'Si mi renta sube $150, ¿cuánto podría invertir al mes?',
      'Crea una meta de 50,000 para un viaje en junio',
      'Según mis notas de planificación, ¿voy bien con mis metas?',
      'Muéstrame las transacciones detrás de ese cálculo',
    ],
    models: {
      unknownProvider: 'Modelo',
      roles: {
        chat: 'Respuestas (predeterminado)',
        fallback: 'Respaldo si falla',
        title: 'Títulos de conversación',
        embedding: 'Búsqueda en notas',
      },
      efforts: { low: 'Bajo', medium: 'Medio', high: 'Alto' },
      pickerAria: (label: string, effort?: string) =>
        `Modelo: ${label}${effort ? `, razonamiento ${effort}` : ''}. Cambiar`,
      chooseModel: 'Elegir modelo',
      model: 'Modelo',
      isDefault: 'predeterminado',
      missingServerKey: 'Falta la clave en el servidor',
      reasoning: 'Razonamiento',
      auto: 'Auto',
      reasoningHint:
        'Más razonamiento: respuestas más cuidadosas, pero más lentas.',
      pickerFooter:
        'Si el modelo falla, responde el modelo de respaldo. Tu elección se recuerda en este dispositivo.',
      inUse: 'Modelos en uso',
      inUseSr: 'Modelos en uso: ',
      keyNotConfigured: 'Falta configurar una clave',
      missingKey: 'Falta clave',
      inUseFooter:
        'Se configuran en el servidor. Las claves nunca llegan al navegador.',
    },
    threads: {
      newConversation: 'Nueva conversación',
      empty: 'Tus conversaciones aparecerán aquí.',
      replying: 'Respondiendo…',
      failed: 'Con error, puedes reintentar',
      deleted: 'Conversación eliminada',
      deleteAria: (title: string) => `Eliminar conversación ${title}`,
    },
    newChat: {
      heading: 'Pregunta sobre tus finanzas',
      intro:
        'Consulta tus datos reales con las mismas fórmulas del inicio, te dice el periodo que usó y enlaza los movimientos. También puede crear metas, registrar movimientos o ajustar presupuestos, pero no guarda nada sin tu confirmación.',
    },
    conversation: {
      notFound: 'No encontramos esta conversación',
      notFoundHint: 'Puede que se haya eliminado o que no te pertenezca.',
      startNew: 'Empezar una conversación nueva',
      messagesAria: 'Mensajes',
      loadEarlier: 'Cargar mensajes anteriores',
      checking: 'Consultando tus datos…',
      stoppedEarly: 'La respuesta se detuvo antes de terminar.',
    },
    /** Must match `userFacingError` in convex/chat.ts word for word. */
    generationErrors: {
      timeout: 'El modelo tardó demasiado en responder. Puedes reintentar.',
      rateLimit:
        'El modelo está recibiendo demasiadas solicitudes. Intenta de nuevo en unos segundos.',
      notConfigured:
        'El servicio de IA no está configurado correctamente en el servidor.',
      modelError:
        'No se pudo generar la respuesta por un error del modelo. Puedes reintentar.',
    },
    message: {
      toolsAria: 'Datos consultados',
      toolFailed: ' (falló)',
      tools: {
        getDateContext: 'Fechas y periodo',
        getBalances: 'Saldos',
        listTransactions: 'Transacciones',
        getSpendingSummary: 'Gastos por categoría',
        compareSpending: 'Comparación de gastos',
        getBudgetStatus: 'Presupuestos',
        getGoalProgress: 'Metas',
        getInvestmentPlan: 'Plan de inversión',
        simulateInvestment: 'Simulación',
        getUpcomingRecurring: 'Pagos recurrentes',
        searchKnowledge: 'Notas y referencias',
        createGoal: 'Crear meta',
        updateGoal: 'Editar meta',
        reserveForGoal: 'Reservar para meta',
        releaseFromGoal: 'Liberar de meta',
        deleteGoal: 'Eliminar meta',
        createTransaction: 'Registrar movimiento',
        updateTransaction: 'Editar movimiento',
        deleteTransaction: 'Eliminar movimiento',
        setBudget: 'Límite de presupuesto',
        removeBudget: 'Quitar límite',
        copyBudget: 'Copiar presupuesto',
      },
      interrupted: 'Respuesta interrumpida: se detuvo o hubo un error.',
      answeredWith: 'Respondido con',
      fallbackNote:
        '. Respondió el modelo de respaldo porque el elegido falló.',
    },
    action: {
      regionAria: 'Cambio propuesto por el asistente',
      confirm: 'Confirmar',
      delete: 'Eliminar',
      cancel: 'Cancelar',
      hint: 'No se guarda nada hasta que confirmes.',
      checking: 'Revisando los datos…',
      cantApply: 'No se puede aplicar así',
      cantApplyHint: 'Dile al asistente qué corregir, o cancela.',
      stale: 'Propuesta sin confirmar. Ya no está activa.',
      saving: 'Guardando…',
      cancelled: 'Cancelado. No se cambió nada.',
      failed: 'No se pudo completar. No se cambió nada.',
      view: 'Ver',
      before: 'antes',
    },
    composer: {
      inputLabel: 'Escribe tu pregunta',
      placeholder: 'Pregunta sobre tus gastos, presupuestos, metas o inversión',
      stopAria: 'Detener respuesta',
      stop: 'Detener',
      send: 'Enviar',
      hint: 'Enter envía y Shift+Enter agrega una línea. Las cifras salen de tus datos; los pronósticos se marcan como tales.',
    },
    floating: {
      openAria: 'Abrir asistente IA',
      launcher: 'Asistente',
      title: 'Asistente IA',
      conversations: 'Conversaciones',
      newConversation: 'Nueva conversación',
      openFullPage: 'Abrir en página completa',
      closeAria: 'Cerrar asistente',
      safety: 'Solo cambia datos si confirmas',
      moveHint: 'Arrástralo para moverlo (o Alt + flechas)',
      dragPanel: 'Arrastra la barra superior para mover el panel',
    },
    page: {
      title: 'Asistente IA',
      subtitle:
        'Pregunta en tus palabras o pídele un cambio. Responde con tus datos reales y no guarda nada sin tu confirmación.',
      notes: 'Notas',
      conversations: 'Conversaciones',
      new: 'Nueva',
      chatAria: 'Chat',
    },
  },
  en: {
    examples: [
      'How much did I spend on groceries last month compared with the month before?',
      'Which budgets am I likely to go over this month?',
      'How much should I set aside each month to finish my emergency fund by December?',
      'If my rent goes up $150, how much could I invest each month?',
      'Create a 50,000 goal for a trip in June',
      'Based on my planning notes, am I on track with my goals?',
      'Show me the transactions behind that number',
    ],
    models: {
      unknownProvider: 'Model',
      roles: {
        chat: 'Answers (default)',
        fallback: 'Backup if it fails',
        title: 'Conversation titles',
        embedding: 'Note search',
      },
      efforts: { low: 'Low', medium: 'Medium', high: 'High' },
      pickerAria: (label: string, effort?: string) =>
        `Model: ${label}${effort ? `, reasoning ${effort}` : ''}. Change`,
      chooseModel: 'Choose model',
      model: 'Model',
      isDefault: 'default',
      missingServerKey: 'Key missing on the server',
      reasoning: 'Reasoning',
      auto: 'Auto',
      reasoningHint: 'More reasoning: more careful answers, but slower.',
      pickerFooter:
        'If the model fails, the backup model answers. Your choice is remembered on this device.',
      inUse: 'Models in use',
      inUseSr: 'Models in use: ',
      keyNotConfigured: 'A key isn’t set up',
      missingKey: 'Key missing',
      inUseFooter:
        'They’re set up on the server. Keys never reach the browser.',
    },
    threads: {
      newConversation: 'New conversation',
      empty: 'Your conversations will show up here.',
      replying: 'Replying…',
      failed: 'Failed, you can retry',
      deleted: 'Conversation deleted',
      deleteAria: (title: string) => `Delete conversation ${title}`,
    },
    newChat: {
      heading: 'Ask about your finances',
      intro:
        'It checks your real data with the same formulas as Home, tells you the period it used and links the transactions. It can also create goals, record transactions or adjust budgets, but it never saves anything without your confirmation.',
    },
    conversation: {
      notFound: 'We couldn’t find this conversation',
      notFoundHint: 'It may have been deleted, or it isn’t yours.',
      startNew: 'Start a new conversation',
      messagesAria: 'Messages',
      loadEarlier: 'Load earlier messages',
      checking: 'Checking your data…',
      stoppedEarly: 'The reply stopped before it finished.',
    },
    generationErrors: {
      timeout: 'The model took too long to reply. You can try again.',
      rateLimit:
        'The model is getting too many requests. Try again in a few seconds.',
      notConfigured: 'The AI service isn’t set up correctly on the server.',
      modelError:
        'The reply couldn’t be generated because of a model error. You can try again.',
    },
    message: {
      toolsAria: 'Data checked',
      toolFailed: ' (failed)',
      tools: {
        getDateContext: 'Dates and period',
        getBalances: 'Balances',
        listTransactions: 'Transactions',
        getSpendingSummary: 'Spending by category',
        compareSpending: 'Spending comparison',
        getBudgetStatus: 'Budgets',
        getGoalProgress: 'Goals',
        getInvestmentPlan: 'Investment plan',
        simulateInvestment: 'Simulation',
        getUpcomingRecurring: 'Recurring payments',
        searchKnowledge: 'Notes and references',
        createGoal: 'Create goal',
        updateGoal: 'Edit goal',
        reserveForGoal: 'Set aside for goal',
        releaseFromGoal: 'Release from goal',
        deleteGoal: 'Delete goal',
        createTransaction: 'Record transaction',
        updateTransaction: 'Edit transaction',
        deleteTransaction: 'Delete transaction',
        setBudget: 'Budget limit',
        removeBudget: 'Remove limit',
        copyBudget: 'Copy budget',
      },
      interrupted: 'Reply interrupted: it was stopped or something failed.',
      answeredWith: 'Answered with',
      fallbackNote:
        '. The backup model answered because the chosen one failed.',
    },
    action: {
      regionAria: 'Change proposed by the assistant',
      confirm: 'Confirm',
      delete: 'Delete',
      cancel: 'Cancel',
      hint: 'Nothing is saved until you confirm.',
      checking: 'Checking the details…',
      cantApply: 'This can’t be applied as is',
      cantApplyHint: 'Tell the assistant what to fix, or cancel.',
      stale: 'Unconfirmed proposal. It’s no longer active.',
      saving: 'Saving…',
      cancelled: 'Cancelled. Nothing was changed.',
      failed: 'Couldn’t complete it. Nothing was changed.',
      view: 'View',
      before: 'before',
    },
    composer: {
      inputLabel: 'Type your question',
      placeholder: 'Ask about your spending, budgets, goals or investing',
      stopAria: 'Stop reply',
      stop: 'Stop',
      send: 'Send',
      hint: 'Enter sends and Shift+Enter adds a line. Figures come from your data; forecasts are labeled as such.',
    },
    floating: {
      openAria: 'Open AI assistant',
      launcher: 'Assistant',
      title: 'AI assistant',
      conversations: 'Conversations',
      newConversation: 'New conversation',
      openFullPage: 'Open full page',
      closeAria: 'Close assistant',
      safety: 'Only changes data when you confirm',
      moveHint: 'Drag to move it (or Alt + arrow keys)',
      dragPanel: 'Drag the top bar to move the panel',
    },
    page: {
      title: 'AI assistant',
      subtitle:
        'Ask in your own words, or ask for a change. It answers with your real data and saves nothing without your confirmation.',
      notes: 'Notes',
      conversations: 'Conversations',
      new: 'New',
      chatAria: 'Chat',
    },
  },
})

type Messages = (typeof messages)['es']

/** Title the server stores for a thread before its first question (convex/chat.ts). */
const DEFAULT_THREAD_TITLE = messages.es.threads.newConversation

/** Shows the stored default title in the interface language; real titles are user data. */
export function threadTitle(title: string, t: Messages): string {
  return title === DEFAULT_THREAD_TITLE ? t.threads.newConversation : title
}

/** The server stores generation errors in Spanish; show the known ones in the interface language. */
export function generationError(error: string, t: Messages): string {
  const es = messages.es.generationErrors
  const key = (Object.keys(es) as Array<GenerationError>).find(
    (k) => es[k] === error,
  )
  return key ? t.generationErrors[key] : error
}
