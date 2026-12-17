/**
 * Finance-specific building blocks shared by every page: signed amounts,
 * category icons, the money field and the spending / budget visuals. They sit
 * on Arc components (MoneyInput, DonutChart, UsageMeter, Sparkline) so motion
 * and accessibility come from Arc and the look from Simple Money's tokens.
 */
import {
  ArrowDownLeft,
  ArrowLeftRight,
  Briefcase,
  Car,
  Coins,
  CreditCard,
  Gift,
  GraduationCap,
  HeartPulse,
  Home,
  Laptop,
  PawPrint,
  PiggyBank,
  Plane,
  Popcorn,
  Receipt,
  Repeat,
  ShieldCheck,
  Shirt,
  ShoppingCart,
  Smartphone,
  Target,
  UtensilsCrossed,
  Zap,
} from 'lucide-react'
import { currencyDigits } from '@convex/lib/money'
import { useOptionalApp } from '~/lib/app'
import { DonutChart } from '~/components/arc/donut-chart/donut-chart'
import { MoneyInput } from '~/components/arc/money-input/money-input'
import { UsageMeter } from '~/components/arc/usage-meter/usage-meter'
import { cx } from '~/components/ui'
import { messages } from '~/components/messages'
import { useT } from '~/i18n'
import type { LucideIcon } from 'lucide-react'

/* ------------------------------------------------------------- amounts */

type Flow = 'income' | 'expense' | 'transfer' | 'neutral'

/**
 * A money figure. Income is emerald with "+", expenses stay ink with "−"
 * (spending is normal, not an error); coral is reserved for overspending,
 * which callers ask for with `tone="danger"`.
 */
export function Amount({
  value,
  flow = 'neutral',
  tone,
  className,
  size = 'md',
}: {
  /** Minor units, always positive for income/expense flows. */
  value: number
  flow?: Flow
  tone?: 'danger' | 'muted'
  className?: string
  size?: 'sm' | 'md' | 'ml' | 'lg' | 'xl' | 'hero'
}) {
  const app = useOptionalApp()
  const text = app ? app.money(Math.abs(value)) : String(value)
  const sign =
    flow === 'income' ? '+' : flow === 'expense' ? '−' : value < 0 ? '−' : ''
  const sizes = {
    sm: 'text-[14px]',
    md: 'text-[15px]',
    ml: 'text-[19px]',
    lg: 'text-[22px]',
    xl: 'text-[30px] sm:text-[34px]',
    // Sized by the nearest @container so long balances always fit their card.
    hero: 'block leading-tight',
  }
  return (
    <span
      className={cx(
        'money max-w-full [overflow-wrap:anywhere]',
        size === 'hero' && '[container-type:inline-size]',
        sizes[size],
        tone === 'danger'
          ? 'text-danger'
          : tone === 'muted'
            ? 'text-muted'
            : flow === 'income'
              ? 'text-income'
              : '',
        className,
      )}
    >
      {size === 'hero' ? (
        <span
          className="block"
          style={{
            fontSize: `clamp(1rem, ${100 / ((text.length + sign.length) * 0.68)}cqi, 3rem)`,
          }}
        >
          {sign}
          {text}
        </span>
      ) : (
        <>
          {sign}
          {text}
        </>
      )}
    </span>
  )
}

/* ------------------------------------------------------ category icons */

/**
 * Category names are user data in either language (new English users get
 * English defaults), so each icon matches Spanish and English keywords.
 */
const ICONS: Array<[RegExp, LucideIcon]> = [
  [
    /vivienda|alquiler|renta|casa|hipoteca|housing|\brent\b|mortgage|\bhome\b/,
    Home,
  ],
  [
    /super|mercado|colmado|comida|despensa|grocer|market|\bfood\b/,
    ShoppingCart,
  ],
  [/restaurant|delivery|cafe|bar|dining|takeout|coffee/, UtensilsCrossed],
  [
    /transport|gasolina|combustible|uber|carro|auto|taxi|metro|\bgas\b|gasoline|fuel|parking|\bcars?\b/,
    Car,
  ],
  [
    /servicio|luz|agua|internet|telefono|electric|cable|utilit|water|phone|power/,
    Zap,
  ],
  [
    /salud|medic|farmacia|seguro medico|doctor|health|pharmac|dental/,
    HeartPulse,
  ],
  [/ocio|entreten|cine|diversion|streaming|entertain|movie|leisure/, Popcorn],
  [
    /educacion|colegio|universi|curso|libro|education|school|college|course|tuition|book/,
    GraduationCap,
  ],
  [
    /salario|sueldo|nomina|pago quincenal|salary|wage|paycheck|payroll/,
    Briefcase,
  ],
  [/ahorro|meta|fondo|saving|goal|\bfunds?\b/, PiggyBank],
  [/ropa|vestimenta|zapato|cloth|apparel|shoe/, Shirt],
  [/viaje|vacacion|hotel|vuelo|travel|vacation|\btrip|flight/, Plane],
  [
    /mascota|perro|gato|veterinari|\bpets?\b|\bdogs?\b|\bcats?\b|\bvet\b/,
    PawPrint,
  ],
  [/regalo|donacion|gift|donation|charity/, Gift],
  [/deuda|prestamo|tarjeta|credito|debt|loan|credit|card/, CreditCard],
  [/seguro|insurance/, ShieldCheck],
  [/suscripc|membres|subscri|membership/, Repeat],
  [
    /ingreso|freelance|venta|bono|interes|income|\bsales?\b|bonus|interest/,
    Coins,
  ],
]

function normalize(s: string) {
  return s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
}

export function categoryIcon(
  name: string | null | undefined,
  flow: Flow = 'expense',
): LucideIcon {
  if (flow === 'transfer') return ArrowLeftRight
  const n = normalize(name ?? '')
  for (const [re, Icon] of ICONS) if (re.test(n)) return Icon
  return flow === 'income' ? ArrowDownLeft : Receipt
}

/**
 * Categories created before the redesign carry bright UI-kit colours. Map them
 * to Simple Money's muted, forest-friendly set so icons and charts agree with the
 * brand; any colour the person picked themselves passes through untouched.
 */
const LEGACY_TINTS: Record<string, string> = {
  '#6366f1': '#2f6690', // Vivienda: deep blue
  '#10b981': '#0a7a5a', // Supermercado: brand green
  '#f59e0b': '#e0a030', // Restaurantes: mango
  '#0ea5e9': '#5a9fc0', // Transporte: sky
  '#8b5cf6': '#7c6aa8', // Servicios: muted violet
  '#ef4444': '#c0605a', // Salud: clay red
  '#ec4899': '#b86a92', // Ocio: dusty rose
  '#14b8a6': '#5a9e8c', // Educación: sage teal
  '#64748b': '#7a8a84', // Otros gastos: stone
  '#16a34a': '#0a7a5a', // Salario
  '#65a30d': '#6f9a3c', // Otros ingresos: olive
}

export function categoryTint(
  color: string | null | undefined,
): string | undefined {
  if (!color) return undefined
  return LEGACY_TINTS[color.toLowerCase()] ?? color
}

/** Round chip with the category's icon on a tint of its colour. */
export function CategoryIcon({
  name,
  color,
  flow = 'expense',
  size = 'md',
}: {
  name: string | null | undefined
  color?: string | null
  flow?: Flow
  size?: 'sm' | 'md' | 'lg'
}) {
  const Icon = categoryIcon(name, flow)
  const base =
    flow === 'transfer'
      ? '#5b6e67'
      : (categoryTint(color) ?? (flow === 'income' ? '#0a7a5a' : '#5b6e67'))
  const dims = {
    sm: 'size-8 [&>svg]:size-4',
    md: 'size-10 [&>svg]:size-[18px]',
    lg: 'size-12 [&>svg]:size-5',
  }
  return (
    <span
      aria-hidden
      className={cx(
        'inline-flex shrink-0 items-center justify-center rounded-full',
        dims[size],
      )}
      style={{
        background: `color-mix(in oklab, ${base} 14%, white)`,
        color: `color-mix(in oklab, ${base} 82%, black)`,
      }}
    >
      <Icon strokeWidth={2} />
    </span>
  )
}

/** Icon for a savings goal, guessed from its name; the emergency fund is always a shield. */
export function goalIcon(name: string, isEmergencyFund: boolean): LucideIcon {
  if (isEmergencyFund) return ShieldCheck
  const n = normalize(name)
  if (/laptop|computador|portatil|pc\b|macbook|computer|notebook/.test(n))
    return Laptop
  if (/celular|telefono|iphone|movil|phone|cell/.test(n)) return Smartphone
  const Icon = categoryIcon(name)
  return Icon === Receipt ? Target : Icon
}

/** Rounds a minor-unit amount up to a whole major unit (DOP 9,297.30 → 9,298.00). */
export function ceilMajor(minor: number, currency: string) {
  const f = 10 ** currencyDigits(currency)
  return Math.ceil(minor / f) * f
}

/* --------------------------------------------------------- money field */

/**
 * Arc MoneyInput: live grouping, rolling digits and minor-unit output, fixed to
 * the profile currency. `value` / `onChange` use minor units (or null when empty).
 */
export function MoneyField({
  label,
  value,
  onChange,
  currency: currencyProp,
  locale: localeProp,
  hint,
  error,
  quickAdd,
  id,
  hideLabel,
  size = 'md',
}: {
  label: string
  value: number | null
  onChange: (minor: number | null) => void
  currency?: string
  locale?: string
  hint?: string
  error?: string | null
  /** Quick-add chips in major units; defaults to none. */
  quickAdd?: Array<number>
  id?: string
  hideLabel?: boolean
  /** "md" (default) matches other inputs; "lg" is the tall hero entry for a form's main amount. */
  size?: 'md' | 'lg'
}) {
  const app = useOptionalApp()
  const currency = currencyProp ?? app?.profile.currency ?? 'USD'
  const locale = localeProp ?? app?.profile.locale ?? 'es-DO'
  return (
    <MoneyInput
      id={id}
      label={label}
      hideLabel={hideLabel}
      value={value}
      onValueChange={(v) => onChange(v)}
      currency={currency}
      currencies={[currency]}
      locale={locale}
      quickAdd={quickAdd ?? []}
      description={hint}
      error={error ?? undefined}
      size={size}
    />
  )
}

/** Converts minor units to the major-unit number Arc charts expect. */
export function toMajorUnits(minor: number, currency: string) {
  return minor / 10 ** currencyDigits(currency)
}

/* --------------------------------------------------- spending visuals */

/** Arc DonutChart of spending by category (values in minor units). */
export function SpendingDonut({
  items,
  label,
  totalLabel,
  size = 200,
}: {
  items: Array<{
    key: string
    label: string
    value: number
    color?: string | null
  }>
  label: string
  totalLabel?: string
  size?: number
}) {
  const app = useOptionalApp()
  const t = useT(messages).finance
  return (
    <DonutChart
      label={label}
      totalLabel={totalLabel ?? t.spent}
      size={size}
      thickness={22}
      data={[...items]
        .sort((a, b) => b.value - a.value)
        .map((i) => ({
          key: i.key,
          label: i.label,
          value: i.value,
          color: categoryTint(i.color),
        }))}
      formatValue={(v) =>
        app ? app.money(v, { compact: v >= 100_000 }) : String(v)
      }
      legendAction="select"
      emptyLabel={t.noSpending}
      otherLabel={t.otherCategories}
    />
  )
}

/**
 * Arc UsageMeter for one budget: spent against the limit, warning near the
 * edge and switching to "over" past it. Values in minor units.
 */
export function BudgetMeter({
  label,
  spent,
  limit,
  forecast,
}: {
  label: string
  spent: number
  limit: number
  /** Optional projected spend for the rest of the month (minor units, on top of `spent`). */
  forecast?: number
}) {
  const app = useOptionalApp()
  const t = useT(messages).finance
  const currency = app?.profile.currency ?? 'USD'
  const digits = currencyDigits(currency)
  const segs = [
    { id: 'spent', label: t.spent, value: toMajorUnits(spent, currency) },
  ]
  if (forecast && forecast > 0)
    segs.push({
      id: 'forecast',
      label: t.forecast,
      value: toMajorUnits(forecast, currency),
    })
  return (
    <UsageMeter
      label={label}
      segments={segs}
      limit={toMajorUnits(limit, currency)}
      unit=""
      decimals={0}
      warnAt={0.85}
      formatValue={(v) =>
        app ? app.money(Math.round(v * 10 ** digits)) : String(v)
      }
    />
  )
}
