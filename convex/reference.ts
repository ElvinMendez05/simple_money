/**
 * Shared budgeting reference material. It contains no personal data and is
 * indexed in the shared "reference" RAG namespace. Seed or refresh it with
 * `npx convex run reference:seed`.
 */
import { v } from 'convex/values'
import { internalMutation, query } from './_generated/server'
import { internal } from './_generated/api'
import { requireUserId } from './lib/auth'

const DOCS: Array<{ slug: string; title: string; body: string }> = [
  {
    slug: 'regla-50-30-20',
    title: 'Regla 50/30/20',
    body: `La regla 50/30/20 es una guía general para repartir el ingreso neto mensual:
- 50 % para necesidades: vivienda, supermercado, servicios, transporte, salud y pagos mínimos de deudas.
- 30 % para deseos: restaurantes, ocio, viajes, suscripciones no esenciales.
- 20 % para ahorro y deudas: fondo de emergencia, metas de ahorro, pagos extra a deudas e inversión.
Es un punto de partida, no una regla fija. Si la vivienda supera el 50 % por sí sola, conviene reducir la parte de deseos antes que la de ahorro.`,
  },
  {
    slug: 'fondo-de-emergencia',
    title: 'Fondo de emergencia',
    body: `Un fondo de emergencia cubre gastos esenciales ante imprevistos (pérdida de empleo, salud, reparaciones).
Referencia común: entre 3 y 6 meses de gastos esenciales; 6 meses o más si el ingreso es variable o hay una sola fuente de ingresos.
Se recomienda tenerlo en una cuenta separada, líquida y de bajo riesgo, y completarlo antes de invertir a largo plazo.
Aporte mensual necesario = (meta − ahorrado) ÷ meses restantes hasta la fecha objetivo.`,
  },
  {
    slug: 'presupuesto-base-cero',
    title: 'Presupuesto base cero',
    body: `En un presupuesto base cero cada unidad del ingreso esperado se asigna a una categoría de gasto, ahorro o deuda hasta que ingreso − asignaciones = 0.
Pasos: 1) estima el ingreso del mes; 2) asigna primero gastos fijos y recurrentes; 3) asigna metas de ahorro; 4) reparte el resto en gastos variables; 5) revisa cada semana y reasigna si una categoría se excede.
Copiar el presupuesto del mes anterior y ajustarlo ahorra tiempo.`,
  },
  {
    slug: 'interes-compuesto',
    title: 'Interés compuesto y horizonte de inversión',
    body: `El interés compuesto hace que los rendimientos generen nuevos rendimientos. Con aportes mensuales constantes, el valor futuro depende del capital inicial, el aporte, el rendimiento anual supuesto y el número de años.
Horizontes largos suavizan la volatilidad, pero los rendimientos no están garantizados y pueden ser negativos.
Antes de invertir: tener un fondo de emergencia, pagar deudas de interés alto y definir el horizonte.
Las simulaciones son estimaciones educativas: no incluyen impuestos, comisiones ni inflación, y no son recomendaciones de productos.`,
  },
  {
    slug: 'gastos-hormiga',
    title: 'Gastos hormiga',
    body: `Los gastos hormiga son compras pequeñas y frecuentes (café, delivery, apps, comisiones) que sumadas pesan en el presupuesto.
Para detectarlos: revisa las transacciones del mes por categoría, busca montos pequeños repetidos y compara con el mes anterior.
Una estrategia es fijar un límite mensual a la categoría de Restaurantes u Ocio y revisarlo a mitad de mes.`,
  },
]

export const seed = internalMutation({
  args: {},
  handler: async (ctx) => {
    for (const doc of DOCS) {
      const existing = await ctx.db
        .query('referenceDocs')
        .withIndex('by_slug', (q) => q.eq('slug', doc.slug))
        .unique()
      if (existing) await ctx.db.patch('referenceDocs', existing._id, doc)
      else await ctx.db.insert('referenceDocs', doc)
      await ctx.scheduler.runAfter(0, internal.knowledge.indexSource, { type: 'reference', id: doc.slug })
    }
    return DOCS.length
  },
})

export const list = query({
  args: {},
  handler: async (ctx) => {
    await requireUserId(ctx)
    return (await ctx.db.query('referenceDocs').take(100)).map(({ slug, title }) => ({ slug, title }))
  },
})

export const get = query({
  args: { slug: v.string() },
  handler: async (ctx, { slug }) => {
    await requireUserId(ctx)
    return await ctx.db
      .query('referenceDocs')
      .withIndex('by_slug', (q) => q.eq('slug', slug))
      .unique()
  },
})
