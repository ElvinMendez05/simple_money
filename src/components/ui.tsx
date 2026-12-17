/**
 * Simple Money's UI primitives, built on Arc UI (src/components/arc, installed from
 * https://uiarc.dev with the shadcn CLI). Pages keep using these stable APIs;
 * the Arc components underneath supply behaviour, motion and styling, themed
 * to Simple Money's brand in src/styles/app.css.
 */
import clsx from 'clsx'
import { Children, forwardRef, isValidElement } from 'react'
import { ChevronDown, MoreHorizontal } from 'lucide-react'
import { Alert as ArcAlert } from '~/components/arc/alert/alert'
import { Badge as ArcBadge } from '~/components/arc/badge/badge'
import { Button as ArcButton } from '~/components/arc/button/button'
import { Checkbox as ArcCheckbox } from '~/components/arc/checkbox/checkbox'
import { ChipGroup } from '~/components/arc/chip-group/chip-group'
import { DatePicker } from '~/components/arc/date-picker/date-picker'
import {
  Dialog as ArcDialog,
  DialogContent,
} from '~/components/arc/dialog/dialog'
import { DropdownMenu } from '~/components/arc/dropdown-menu/dropdown-menu'
import { FormField } from '~/components/arc/form-field/form-field'
import { Progress as ArcProgress } from '~/components/arc/progress/progress'
import { SearchField } from '~/components/arc/search-field/search-field'
import SegmentedControl from '~/components/arc/segmented-control/segmented-control'
import { Switch as ArcSwitch } from '~/components/arc/switch/switch'
import inputStyles from '~/components/arc/input/input.module.css'
import { dateLocale, messages } from '~/components/messages'
import { useLanguage, useT } from '~/i18n'
import textareaStyles from '~/components/arc/textarea/textarea.module.css'
import type {
  CSSProperties,
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from 'react'
import type { ButtonProps as ArcButtonProps } from '~/components/arc/button/button'
import type { BadgeColor, BadgeTone } from '~/components/arc/badge/badge'
import type { DropdownItem } from '~/components/arc/dropdown-menu/dropdown-menu'
import type { AlertTone } from '~/components/arc/alert/alert'

export { Tooltip } from '~/components/arc/tooltip/tooltip'
export { Avatar } from '~/components/arc/avatar/avatar'
export { Stepper } from '~/components/arc/stepper/stepper'
export { Slider } from '~/components/arc/slider/slider'
export { Accordion } from '~/components/arc/accordion/accordion'
export { ConfirmMorph } from '~/components/arc/confirm-morph/confirm-morph'
export { RadioCards } from '~/components/arc/radio-cards/radio-cards'
export {
  Tabs as ArcTabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '~/components/arc/tabs/tabs'

export const cx = clsx

/* ---------------------------------------------------------------- button */

type ButtonProps = ArcButtonProps

/** Arc Button. Simple Money's default is the quiet secondary style. */
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  function ButtonImpl({ variant = 'secondary', ...rest }, ref) {
    return <ArcButton ref={ref} variant={variant} {...rest} />
  },
)

export function Spinner({ className }: { className?: string }) {
  const t = useT(messages).states
  return (
    <span
      role="status"
      aria-label={t.loadingShort}
      className={cx(
        'inline-block animate-spin rounded-full border-2 border-current border-r-transparent',
        className ?? 'size-5',
      )}
    />
  )
}

/* ------------------------------------------------------------------ card */

/** White panel: hairline border, generous radius, no shadow (the balance card is the only raised surface). */
export function Card({
  children,
  className,
  as: As = 'section',
  ...rest
}: {
  children: ReactNode
  className?: string
  as?: 'section' | 'div' | 'article'
} & Record<string, unknown>) {
  return (
    <As
      className={cx(
        'min-w-0 rounded-[var(--radius-panel)] border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6',
        className,
      )}
      {...rest}
    >
      {children}
    </As>
  )
}

export function CardHeader({
  title,
  subtitle,
  action,
  id,
}: {
  title: ReactNode
  subtitle?: ReactNode
  action?: ReactNode
  id?: string
}) {
  return (
    <div className="mb-4 flex items-start justify-between gap-3">
      <div className="min-w-0">
        <h2
          id={id}
          className="display text-[17px] font-semibold leading-snug text-ink"
        >
          {title}
        </h2>
        {subtitle ? (
          <p className="mt-0.5 text-[13px] text-muted">{subtitle}</p>
        ) : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  )
}

/* ---------------------------------------------------------------- fields */

/**
 * Arc FormField: label, hint and error wired to the control by id. A single
 * control element is wired automatically; composite children (an input plus a
 * button) are rendered as-is and keep their own ids.
 */
export function Field({
  label,
  hint,
  error,
  children,
  htmlFor,
}: {
  label: ReactNode
  hint?: ReactNode
  error?: string | null
  children: ReactNode
  htmlFor: string
}) {
  const single = Children.count(children) === 1 && isValidElement(children)
  return (
    <FormField
      label={label}
      hint={hint}
      error={error ?? undefined}
      id={htmlFor}
    >
      {single ? children : () => children}
    </FormField>
  )
}

/** Bare Arc text input (the label comes from Field). */
export const Input = forwardRef<
  HTMLInputElement,
  InputHTMLAttributes<HTMLInputElement>
>(function InputImpl({ className, ...rest }, ref) {
  return (
    <input ref={ref} className={cx(inputStyles.input, className)} {...rest} />
  )
})

/** Native select (best on phones) dressed as an Arc field, with Arc's chevron. */
export function Select({
  className,
  children,
  ...rest
}: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <span className="relative block min-w-0">
      <select
        className={cx(inputStyles.input, 'appearance-none pr-9', className)}
        {...rest}
      >
        {children}
      </select>
      <ChevronDown
        className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted"
        strokeWidth={1.75}
        aria-hidden
      />
    </span>
  )
}

export function Textarea({
  className,
  ...rest
}: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea className={cx(textareaStyles.textarea, className)} {...rest} />
  )
}

/** Arc Checkbox (Radix) with a native-like change handler. */
export function Checkbox({
  checked,
  onChange,
  label,
  id,
}: {
  checked: boolean
  onChange: (checked: boolean) => void
  label: string
  id?: string
}) {
  return (
    <ArcCheckbox
      id={id}
      label={label}
      checked={checked}
      onCheckedChange={(v) => onChange(v === true)}
    />
  )
}

/* ---------------------------------------------------------------- dialog */

/** Arc Dialog (Radix): focus trap, Esc and outside click close it. */
export function Dialog({
  open,
  onClose,
  title,
  description,
  children,
  wide,
}: {
  open: boolean
  onClose: () => void
  title: string
  description?: string
  children: ReactNode
  wide?: boolean
}) {
  return (
    <ArcDialog
      open={open}
      onOpenChange={(next) => (next ? undefined : onClose())}
    >
      <DialogContent
        title={title}
        description={description}
        className={
          wide
            ? 'w-[min(calc(100vw-1.5rem),42rem)]'
            : 'w-[min(calc(100vw-1.5rem),32rem)]'
        }
      >
        {children}
      </DialogContent>
    </ArcDialog>
  )
}

/* ----------------------------------------------------------------- badge */

const BADGE_TONES: Record<
  'neutral' | 'ok' | 'warn' | 'danger' | 'brand' | 'sample',
  { tone?: BadgeTone; color?: BadgeColor; outline?: boolean }
> = {
  neutral: { tone: 'neutral' },
  ok: { tone: 'success' },
  warn: { tone: 'warning' },
  danger: { tone: 'danger' },
  brand: { color: 'teal' },
  sample: { color: 'amber', outline: true },
}

export function Badge({
  tone = 'neutral',
  children,
  className,
}: {
  tone?: 'neutral' | 'ok' | 'warn' | 'danger' | 'brand' | 'sample'
  children: ReactNode
  className?: string
}) {
  return (
    <ArcBadge size="sm" pill {...BADGE_TONES[tone]} className={className}>
      {children}
    </ArcBadge>
  )
}

/* -------------------------------------------------------------- progress */

const PROGRESS_COLORS = {
  brand: 'var(--color-brand)',
  save: 'var(--color-sun)',
  ok: 'var(--color-ok)',
  warn: 'var(--color-sun)',
  danger: 'var(--color-danger)',
}

/** Arc Progress (spring-animated fill). `label` is for screen readers. */
export function Progress({
  value,
  tone = 'brand',
  label,
}: {
  value: number
  tone?: 'brand' | 'save' | 'ok' | 'warn' | 'danger'
  label: string
}) {
  return (
    <ArcProgress
      value={Math.max(0, Math.min(100, value))}
      aria-label={label}
      // The fill reads --accent; a finished bar keeps the tone instead of Arc's success green.
      style={
        {
          '--accent': PROGRESS_COLORS[tone],
          '--success': PROGRESS_COLORS[tone],
        } as CSSProperties
      }
    />
  )
}

/* ------------------------------------------------------------ page/tabs */

export function PageHeader({
  title,
  subtitle,
  action,
}: {
  title: string
  subtitle?: ReactNode
  action?: ReactNode
}) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-x-4 gap-y-3 sm:mb-8">
      <div className="min-w-0">
        <h1 className="display text-[28px] font-bold leading-tight text-ink sm:text-[32px]">
          {title}
        </h1>
        {subtitle ? (
          <p className="mt-2 max-w-[72ch] text-[14px] leading-relaxed text-muted">
            {subtitle}
          </p>
        ) : null}
      </div>
      {action ? (
        <div className="flex flex-wrap items-center gap-2">{action}</div>
      ) : null}
    </header>
  )
}

/** Arc SegmentedControl (sliding indicator, arrow-key navigation). */
export function Tabs<T extends string>({
  value,
  onChange,
  options,
  label,
}: {
  value: T
  onChange: (v: T) => void
  options: Array<{ value: T; label: string }>
  label: string
}) {
  return (
    <SegmentedControl
      label={label}
      value={value}
      onValueChange={(v) => onChange(v as T)}
      options={options}
    />
  )
}

/**
 * A titled group in the iOS-settings sense: the heading sits outside the panel
 * so content reads as a list, not as yet another card.
 */
export function Section({
  title,
  action,
  id,
  children,
  className,
}: {
  title: ReactNode
  action?: ReactNode
  id?: string
  children: ReactNode
  className?: string
}) {
  return (
    <section aria-labelledby={id} className={cx('min-w-0', className)}>
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 px-1">
        <h2 id={id} className="display text-[17px] font-semibold text-ink">
          {title}
        </h2>
        {action ? <div className="shrink-0 text-sm">{action}</div> : null}
      </div>
      {children}
    </section>
  )
}

/** Quiet text link used for section actions ("See all"). */
export const linkClass =
  'font-semibold text-brand hover:text-brand-strong hover:underline underline-offset-4'

/* ---------------------------------------------------------- arc adapters */

/** Arc Switch for settings that apply immediately. */
export function Toggle({
  checked,
  onChange,
  label,
  id,
  disabled,
}: {
  checked: boolean
  onChange: (checked: boolean) => void
  label: string
  id?: string
  disabled?: boolean
}) {
  return (
    <ArcSwitch
      id={id}
      label={label}
      checked={checked}
      disabled={disabled}
      onCheckedChange={onChange}
    />
  )
}

/** Arc Alert: a persistent message that explains what to do next. */
export function Notice({
  tone = 'info',
  title,
  children,
  className,
}: {
  tone?: 'info' | 'ok' | 'warn' | 'danger'
  title: string
  children?: ReactNode
  className?: string
}) {
  const map: Record<string, AlertTone> = {
    info: 'info',
    ok: 'success',
    warn: 'warning',
    danger: 'danger',
  }
  return (
    <ArcAlert tone={map[tone]} title={title} className={className}>
      {children}
    </ArcAlert>
  )
}

/** Arc DropdownMenu behind a "more" button, for row actions such as Editar / Eliminar. */
export function ActionMenu({
  label,
  items,
}: {
  label: string
  items: Array<DropdownItem>
}) {
  return (
    <DropdownMenu
      iconOnly
      label={label}
      items={items}
      icon={<MoreHorizontal className="size-[18px]" aria-hidden />}
    />
  )
}

/** Arc SearchField (clear button, Esc to clear). */
export function SearchBox({
  label,
  value,
  onChange,
  placeholder,
  className,
  hideLabel,
}: {
  label: string
  value: string
  onChange: (v: string) => void
  placeholder?: string
  className?: string
  /** Keep the label for screen readers only (the placeholder says the same). */
  hideLabel?: boolean
}) {
  const field = (
    <SearchField
      label={label}
      value={value}
      onValueChange={onChange}
      placeholder={placeholder}
      className={className}
    />
  )
  return hideLabel ? <div className="[&_label]:sr-only">{field}</div> : field
}

/** Arc ChipGroup in single-choice mode; clearing the chip returns `null`. */
export function FilterChips<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string
  options: Array<{ value: T; label: string }>
  value: T | null
  onChange: (v: T | null) => void
}) {
  return (
    <ChipGroup
      label={label}
      multiple={false}
      options={options}
      value={value ? [value] : []}
      onValueChange={(v) => onChange((v[0] as T | undefined) ?? null)}
    />
  )
}

function isoToDate(iso: string | undefined | null) {
  if (!iso) return undefined
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d)
}
function dateToIso(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/** Arc DatePicker with ISO `YYYY-MM-DD` strings in and out (the app's date format). */
export function DateField({
  label,
  value,
  onChange,
  description,
  min,
  max,
  placeholder,
  id,
}: {
  label: string
  value: string | null
  onChange: (iso: string | null) => void
  description?: string
  min?: string
  max?: string
  placeholder?: string
  id?: string
}) {
  const lang = useLanguage()
  return (
    <DatePicker
      id={id}
      label={label}
      value={isoToDate(value)}
      onChange={(d) => onChange(d ? dateToIso(d) : null)}
      description={description}
      minDate={isoToDate(min)}
      maxDate={isoToDate(max)}
      placeholder={placeholder}
      locale={dateLocale(lang)}
      showToday
    />
  )
}
