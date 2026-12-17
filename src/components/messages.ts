/**
 * Text for the shared components (states, charts, finance visuals, UI
 * primitives) and the vendored Arc components in `src/components/arc`.
 */
import { defineMessages } from '~/i18n'
import type { Language } from '~/i18n'

/** Locale for Arc's date pickers and calendars: month and weekday names follow the interface language. */
export function dateLocale(lang: Language): string {
  return lang === 'en' ? 'en-US' : 'es-DO'
}

export const messages = defineMessages({
  es: {
    states: {
      loadingShort: 'Cargando',
      errorTitle: 'No pudimos cargar esta sección',
      notFoundTitle: 'Página no encontrada',
      notFoundBody: 'El enlace no existe o ya no está disponible.',
      backHome: 'Volver al resumen',
    },
    finance: {
      spent: 'Gastado',
      forecast: 'Pronóstico',
      noSpending: 'Sin gastos todavía',
      otherCategories: 'Otras',
    },
    charts: {
      incomeAndExpenses: (n: number) =>
        `Ingresos y gastos de los últimos ${n} meses`,
      month: 'Mes',
      year: 'Año',
      monthBar: (month: string, income: string, expense: string) =>
        `${month}: ingresos ${income}, gastos ${expense}`,
      projectedValue: 'Valor proyectado',
      contributed: 'Aportado',
      projectionLabel: 'Proyección del valor de la inversión por año',
      yearN: (year: number) => `Año ${year}`,
      yearAxis: (year: number) => `${year}a`,
    },
  },
  en: {
    states: {
      loadingShort: 'Loading',
      errorTitle: "We couldn't load this section",
      notFoundTitle: 'Page not found',
      notFoundBody: "This link doesn't exist or is no longer available.",
      backHome: 'Back to overview',
    },
    finance: {
      spent: 'Spent',
      forecast: 'Forecast',
      noSpending: 'No spending yet',
      otherCategories: 'Other',
    },
    charts: {
      incomeAndExpenses: (n: number) =>
        `Income and expenses over the last ${n} months`,
      month: 'Month',
      year: 'Year',
      monthBar: (month: string, income: string, expense: string) =>
        `${month}: income ${income}, expenses ${expense}`,
      projectedValue: 'Projected value',
      contributed: 'Contributed',
      projectionLabel: 'Projected investment value by year',
      yearN: (year: number) => `Year ${year}`,
      yearAxis: (year: number) => `${year}y`,
    },
  },
})

/** Text inside the vendored Arc components (`src/components/arc`). */
export const arcMessages = defineMessages({
  es: {
    alert: { dismiss: (title: string) => `Descartar: ${title}` },
    avatar: { online: 'en línea', offline: 'desconectado' },
    barChart: {
      average: 'Promedio diario',
      value: 'Total',
      category: 'Día',
      avg: (value: string) => `Prom. ${value}`,
      noData: 'Sin datos',
      highest: (label: string, value: string) => ` Máximo: ${label}, ${value}.`,
      lowest: (label: string, value: string) => ` Mínimo: ${label}, ${value}.`,
    },
    calendar: {
      today: 'Hoy',
      todayFull: (date: string) => `Hoy, ${date}`,
      previousMonth: 'Mes anterior',
      nextMonth: 'Mes siguiente',
    },
    card: { closeQuickLook: 'Cerrar vista rápida' },
    checkbox: { fallback: 'Casilla' },
    chipGroup: {
      showLess: 'Ver menos',
      more: (n: number) => `+${n} más`,
    },
    chart: {
      explore: (label: string, category: string) =>
        `${label}, explorar por ${category.toLowerCase()}`,
    },
    confirmMorph: {
      confirm: 'Eliminar',
      pending: 'Eliminando',
      done: 'Eliminado',
      error: 'No se pudo completar',
      undo: 'Deshacer',
      undoing: 'Restaurando',
      undone: 'Deshecho',
      cancelled: 'Cancelado',
      undoAvailable: (done: string, undo: string) =>
        `${done}. Puedes ${undo.toLowerCase()}.`,
      keepHolding: (confirm: string) =>
        `Mantén presionado para ${confirm.toLowerCase()}`,
      pendingIn: (pending: string) => `${pending} en`,
      seconds: (prefix: string, n: number) => `${prefix} ${n} segundos`,
      pressAndHold: 'Mantén presionado',
    },
    datePicker: {
      placeholder: 'Elige una fecha',
      calendar: (label: string) => `${label}: calendario`,
      clear: 'Borrar',
      selected: (date: string) => `Seleccionado: ${date}`,
      chooseDay: 'Elige un día',
    },
    donut: {
      total: 'Total',
      other: 'Otros',
      empty: 'Sin datos todavía',
      ofTotal: (totalLabel: string) => `del ${totalLabel.toLowerCase()}`,
      includes: (list: string) => `. Incluye ${list}`,
      andMore: (list: string, n: number) => `${list} y ${n} más`,
      and: ' y ',
      ring: (label: string) =>
        `${label}. Usa las flechas para leer cada segmento.`,
      segments: (label: string, toggle: boolean) =>
        `${label}, segmentos${toggle ? '. Pulsa un segmento para mostrarlo u ocultarlo' : ''}`,
      hidden: (label: string) => `${label}, oculto`,
      segment: 'Segmento',
      value: 'Valor',
      share: 'Porcentaje',
    },
    formField: {
      over: (n: number) => `${n} caracteres de más`,
      left: (n: number) => `Quedan ${n} caracteres`,
      count: (length: number, max: number) => `${length} de ${max} caracteres`,
    },
    gauge: {
      valueOf: (value: number, max: number) => `${value} de ${max}`,
    },
    lineChart: {
      empty: 'Sin datos para este periodo',
      category: 'Fecha',
      seriesShown: (shown: number, total: number) =>
        `${shown} de ${total} series visibles`,
      range: (label: string, from: string, to: string) =>
        `${label}, de ${from} a ${to}.`,
      latest: (line: string, value: string) => `${line}, último ${value}`,
      series: (label: string) => `Series de ${label}`,
      chooseSeries: 'Elige una serie para mostrar',
      loading: 'Cargando',
    },
    moneyInput: {
      maximum: 'Máximo',
      minimum: 'Mínimo',
      range: (min: string, max: string) => `De ${min} a ${max}`,
      upTo: (max: string) => `Hasta ${max}`,
      from: (min: string) => `Desde ${min}`,
      minIs: (min: string) => `El mínimo es ${min}`,
      maxIs: (max: string) => `El máximo es ${max}`,
      empty: 'Vacío',
      currencyButton: (name: string) => `Moneda, ${name}`,
      currency: 'Moneda',
      quickAdd: 'Sumar rápido',
      add: (amount: string) => `Sumar ${amount}`,
    },
    progress: { label: 'Progreso' },
    searchField: { clear: 'Borrar búsqueda' },
    select: { placeholder: 'Elige una opción' },
    skeleton: { label: 'Cargando contenido' },
    slider: {
      minimum: (label: string) => `${label}, mínimo`,
      maximum: (label: string) => `${label}, máximo`,
    },
    sparkline: {
      explore: (label: string) => `${label}, explorar valores`,
      latest: 'Último',
      point: (n: number, total: number) => `Punto ${n} de ${total}`,
      position: (n: number, total: number) => `${n} de ${total}`,
    },
    stepper: {
      label: 'Progreso',
      complete: 'Todos los pasos completados',
      statusComplete: 'Completado',
      statusUpcoming: 'Pendiente',
      statusError: 'Error',
      step: (n: number, total: number, label: string) =>
        `Paso ${n} de ${total}: ${label}`,
    },
    tabs: {
      scrollLeft: 'Desplazar pestañas a la izquierda',
      scrollRight: 'Desplazar pestañas a la derecha',
    },
    toast: {
      close: 'Cerrar aviso',
      success: 'Listo',
      info: 'Aviso',
      warning: 'Atención',
      error: 'Error',
      loading: 'En curso',
    },
    usageMeter: {
      free: 'Disponible',
      over: 'Excedido',
      used: (amount: string, limit: string) => `${amount} de ${limit} usado`,
      overLimit: 'sobre el límite',
      available: 'disponible',
      share: (unit: string, label: string, share: number) =>
        `${unit} en ${label}: ${share} % del límite`,
      overBy: (amount: string) => `${amount} de más`,
      near: 'Casi al límite',
      freeAmount: (amount: string) => `${amount} disponible`,
      overSentence: (amount: string) => `Excedido por ${amount}.`,
      freeSentence: (amount: string, near: boolean) =>
        `${amount} disponible${near ? ', casi al límite' : ''}.`,
      nearAnnounce: (amount: string) => `Casi al límite. ${amount} disponible.`,
      okAnnounce: (amount: string) =>
        `Dentro del límite. ${amount} disponible.`,
      byCategory: (label: string) => `${label} por categoría`,
    },
  },
  en: {
    alert: { dismiss: (title: string) => `Dismiss: ${title}` },
    avatar: { online: 'online', offline: 'offline' },
    barChart: {
      average: 'Daily average',
      value: 'Total',
      category: 'Day',
      avg: (value: string) => `Avg ${value}`,
      noData: 'No data',
      highest: (label: string, value: string) =>
        ` Highest: ${label}, ${value}.`,
      lowest: (label: string, value: string) => ` Lowest: ${label}, ${value}.`,
    },
    calendar: {
      today: 'Today',
      todayFull: (date: string) => `Today, ${date}`,
      previousMonth: 'Previous month',
      nextMonth: 'Next month',
    },
    card: { closeQuickLook: 'Close quick look' },
    checkbox: { fallback: 'Checkbox' },
    chipGroup: {
      showLess: 'Show less',
      more: (n: number) => `+${n} more`,
    },
    chart: {
      explore: (label: string, category: string) =>
        `${label}, explore by ${category.toLowerCase()}`,
    },
    confirmMorph: {
      confirm: 'Delete',
      pending: 'Deleting',
      done: 'Deleted',
      error: "Couldn't finish",
      undo: 'Undo',
      undoing: 'Restoring',
      undone: 'Undone',
      cancelled: 'Canceled',
      undoAvailable: (done: string, undo: string) =>
        `${done}. ${undo} is available.`,
      keepHolding: (confirm: string) =>
        `Keep holding to ${confirm.toLowerCase()}`,
      pendingIn: (pending: string) => `${pending} in`,
      seconds: (prefix: string, n: number) => `${prefix} ${n} seconds`,
      pressAndHold: 'Press and hold',
    },
    datePicker: {
      placeholder: 'Pick a date',
      calendar: (label: string) => `${label} calendar`,
      clear: 'Clear',
      selected: (date: string) => `Selected ${date}`,
      chooseDay: 'Choose a day',
    },
    donut: {
      total: 'Total',
      other: 'Other',
      empty: 'No data yet',
      ofTotal: () => 'of total',
      includes: (list: string) => `. Includes ${list}`,
      andMore: (list: string, n: number) => `${list} and ${n} more`,
      and: ' and ',
      ring: (label: string) =>
        `${label}. Use the arrow keys to read each segment.`,
      segments: (label: string, toggle: boolean) =>
        `${label}, segments${toggle ? '. Press a segment to show or hide it' : ''}`,
      hidden: (label: string) => `${label}, hidden`,
      segment: 'Segment',
      value: 'Value',
      share: 'Share',
    },
    formField: {
      over: (n: number) => `${n} characters over the limit`,
      left: (n: number) => `${n} characters left`,
      count: (length: number, max: number) => `${length} of ${max} characters`,
    },
    gauge: {
      valueOf: (value: number, max: number) => `${value} of ${max}`,
    },
    lineChart: {
      empty: 'No data for this period',
      category: 'Date',
      seriesShown: (shown: number, total: number) =>
        `${shown} of ${total} series shown`,
      range: (label: string, from: string, to: string) =>
        `${label}, ${from} to ${to}.`,
      latest: (line: string, value: string) => `${line}, latest ${value}`,
      series: (label: string) => `${label} series`,
      chooseSeries: 'Choose a series to show',
      loading: 'Loading',
    },
    moneyInput: {
      maximum: 'Maximum',
      minimum: 'Minimum',
      range: (min: string, max: string) => `${min} to ${max}`,
      upTo: (max: string) => `Up to ${max}`,
      from: (min: string) => `From ${min}`,
      minIs: (min: string) => `The minimum is ${min}`,
      maxIs: (max: string) => `The maximum is ${max}`,
      empty: 'Empty',
      currencyButton: (name: string) => `Currency, ${name}`,
      currency: 'Currency',
      quickAdd: 'Quick add',
      add: (amount: string) => `Add ${amount}`,
    },
    progress: { label: 'Progress' },
    searchField: { clear: 'Clear search' },
    select: { placeholder: 'Select an option' },
    skeleton: { label: 'Loading content' },
    slider: {
      minimum: (label: string) => `${label}, minimum`,
      maximum: (label: string) => `${label}, maximum`,
    },
    sparkline: {
      explore: (label: string) => `${label}, explore values`,
      latest: 'Latest',
      point: (n: number, total: number) => `Point ${n} of ${total}`,
      position: (n: number, total: number) => `${n} of ${total}`,
    },
    stepper: {
      label: 'Progress',
      complete: 'All steps complete',
      statusComplete: 'Complete',
      statusUpcoming: 'Upcoming',
      statusError: 'Error',
      step: (n: number, total: number, label: string) =>
        `Step ${n} of ${total}: ${label}`,
    },
    tabs: {
      scrollLeft: 'Scroll tabs left',
      scrollRight: 'Scroll tabs right',
    },
    toast: {
      close: 'Dismiss notification',
      success: 'Done',
      info: 'Notice',
      warning: 'Warning',
      error: 'Error',
      loading: 'In progress',
    },
    usageMeter: {
      free: 'Available',
      over: 'Over',
      used: (amount: string, limit: string) => `${amount} of ${limit} used`,
      overLimit: 'over the limit',
      available: 'available',
      share: (unit: string, label: string, share: number) =>
        `${unit} on ${label}: ${share}% of the limit`,
      overBy: (amount: string) => `${amount} over`,
      near: 'Almost at the limit',
      freeAmount: (amount: string) => `${amount} available`,
      overSentence: (amount: string) => `Over by ${amount}.`,
      freeSentence: (amount: string, near: boolean) =>
        `${amount} available${near ? ', almost at the limit' : ''}.`,
      nearAnnounce: (amount: string) =>
        `Almost at the limit. ${amount} available.`,
      okAnnounce: (amount: string) => `Within the limit. ${amount} available.`,
      byCategory: (label: string) => `${label} by category`,
    },
  },
})
