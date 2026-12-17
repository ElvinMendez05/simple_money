import { defineMessages } from '~/i18n'

export const messages = defineMessages({
  es: {
    page: {
      title: 'Notas',
      subtitle:
        'Escribe tus planes y prioridades. El asistente las lee para responderte con tu contexto. Solo tú puedes verlas.',
      newNote: 'Nueva nota',
      yourNotes: 'Tus notas',
      emptyTitle: 'Escribe tu primera nota',
      emptyExample:
        'Por ejemplo: “Quiero completar el fondo de emergencia antes de invertir. En marzo pago el seguro del carro.”',
      emptyAction: 'Escribir una nota',
      reindexing: 'Volviendo a preparar la nota',
      refsTitle: 'Guías de referencia',
      refsHint: 'Material general que el asistente también puede citar.',
    },
    rag: {
      ready: 'El asistente ya la puede leer',
      error: 'El asistente no pudo leerla',
      pending: 'Preparando para el asistente…',
    },
    row: {
      cited: 'Citada por el asistente',
      retry: 'Intentar de nuevo',
      options: (title: string) => `Opciones de la nota ${title}`,
      clearHighlight: 'Quitar resaltado',
    },
    dialog: {
      edit: 'Editar nota',
      create: 'Nueva nota',
      saved: 'Nota guardada',
      created: 'Nota creada',
      title: 'Título',
      body: 'Nota',
      bodyHint: 'No incluyas contraseñas ni números de cuenta.',
      deleteNote: 'Eliminar nota',
      deletePrompt: '¿Eliminar esta nota?',
      deleted: 'Nota eliminada',
      deleteFailed: 'No se pudo eliminar',
    },
    remove: {
      title: '¿Eliminar esta nota?',
      description: (title: string) =>
        `“${title}” se borrará y el asistente dejará de usarla. No se puede deshacer.`,
      confirm: 'Eliminar nota',
    },
    search: {
      title: '¿Qué encontraría el asistente?',
      hint: 'Escribe un tema y mira qué partes de tus notas y guías usaría para responderte.',
      label: 'Tema a buscar',
      placeholder: 'fondo de emergencia',
      submit: 'Buscar',
      empty: 'No hay fragmentos relevantes para ese tema.',
      source: { note: 'Nota', scenario: 'Escenario', reference: 'Guía' },
      relevance: (source: string, score: string) =>
        `${source}, relevancia ${score}`,
    },
  },
  en: {
    page: {
      title: 'Notes',
      subtitle:
        'Write down your plans and priorities. The assistant reads them to answer with your context. Only you can see them.',
      newNote: 'New note',
      yourNotes: 'Your notes',
      emptyTitle: 'Write your first note',
      emptyExample:
        'For example: “I want to finish my emergency fund before investing. My car insurance is due in March.”',
      emptyAction: 'Write a note',
      reindexing: 'Getting the note ready again',
      refsTitle: 'Reference guides',
      refsHint: 'General material the assistant can also cite.',
    },
    rag: {
      ready: 'The assistant can read it',
      error: 'The assistant couldn’t read it',
      pending: 'Getting it ready for the assistant…',
    },
    row: {
      cited: 'Cited by the assistant',
      retry: 'Try again',
      options: (title: string) => `Options for note ${title}`,
      clearHighlight: 'Remove highlight',
    },
    dialog: {
      edit: 'Edit note',
      create: 'New note',
      saved: 'Note saved',
      created: 'Note created',
      title: 'Title',
      body: 'Note',
      bodyHint: 'Don’t include passwords or account numbers.',
      deleteNote: 'Delete note',
      deletePrompt: 'Delete this note?',
      deleted: 'Note deleted',
      deleteFailed: 'Couldn’t delete it',
    },
    remove: {
      title: 'Delete this note?',
      description: (title: string) =>
        `“${title}” will be deleted and the assistant will stop using it. This can’t be undone.`,
      confirm: 'Delete note',
    },
    search: {
      title: 'What would the assistant find?',
      hint: 'Type a topic to see which parts of your notes and guides it would use to answer you.',
      label: 'Topic to search',
      placeholder: 'emergency fund',
      submit: 'Search',
      empty: 'No relevant passages for that topic.',
      source: { note: 'Note', scenario: 'Scenario', reference: 'Guide' },
      relevance: (source: string, score: string) =>
        `${source}, relevance ${score}`,
    },
  },
})
