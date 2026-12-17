import { Link } from '@tanstack/react-router'
import { AlertTriangle, Compass } from 'lucide-react'
import { Skeleton } from '~/components/arc/skeleton/skeleton'
import { EmptyState as ArcEmptyState } from '~/components/arc/empty-state/empty-state'
import { Button, Spinner } from '~/components/ui'
import { common, getLanguage, pick, useT } from '~/i18n'
import { messages } from '~/components/messages'
import type { ReactNode } from 'react'
import type { Bilingual } from '~/i18n'

export function Loading({ label }: { label?: string }) {
  const c = useT(common)
  return (
    <div
      className="flex min-h-40 items-center justify-center gap-3 text-muted"
      aria-live="polite"
    >
      <Spinner />
      <span className="text-sm">{label ?? c.loading}</span>
    </div>
  )
}

/** Arc Skeleton: shimmer lines while a list loads. */
export function SkeletonRows({ rows = 4 }: { rows?: number }) {
  const t = useT(messages).states
  return <Skeleton lines={rows} label={t.loadingShort} />
}

/** Arc EmptyState, with Simple Money's dashed panel. */
export function EmptyState({
  icon,
  title,
  children,
  action,
}: {
  icon?: ReactNode
  title: string
  children?: ReactNode
  action?: ReactNode
}) {
  return (
    <ArcEmptyState
      className="rounded-[var(--radius-panel)] border border-line bg-surface"
      icon={icon}
      title={title}
      description={children ?? ''}
      action={action}
    />
  )
}

/** A readable message for any thrown error, in the interface language. */
export function errorMessage(error: unknown): string {
  const lang = getLanguage()
  if (error && typeof error === 'object' && 'data' in error) {
    const data = error.data
    if (typeof data === 'string') return data
    if (data && typeof data === 'object' && 'es' in data && 'en' in data) {
      return pick(data as Bilingual, lang)
    }
  }
  if (error instanceof Error) {
    const m = error.message.match(/Uncaught ConvexError: (.*?)(\n|$)/)
    if (m) {
      // Bilingual errors arrive as JSON in the message when `data` was lost.
      try {
        const parsed: unknown = JSON.parse(m[1])
        if (
          parsed &&
          typeof parsed === 'object' &&
          'es' in parsed &&
          'en' in parsed
        )
          return pick(parsed as Bilingual, lang)
      } catch {
        // Plain text message.
      }
      return m[1]
    }
    if (error.message.includes('Server Error')) return common[lang].serverError
    return error.message
  }
  return common[lang].unexpectedError
}

export function ErrorState({
  error,
  onRetry,
}: {
  error: unknown
  onRetry?: () => void
}) {
  const t = useT(messages).states
  const c = useT(common)
  return (
    <div
      role="alert"
      className="mx-auto my-10 max-w-lg rounded-2xl border border-danger/30 bg-danger-soft p-6 text-center"
    >
      <AlertTriangle className="mx-auto mb-2 size-7 text-danger" aria-hidden />
      <h2 className="font-bold text-danger">{t.errorTitle}</h2>
      <p className="mt-1 text-sm text-ink-soft">{errorMessage(error)}</p>
      {onRetry ? (
        <Button className="mt-4" onClick={onRetry}>
          {c.retry}
        </Button>
      ) : null}
    </div>
  )
}

export function NotFound() {
  const t = useT(messages).states
  return (
    <div className="mx-auto my-16 max-w-md text-center">
      <Compass className="mx-auto mb-3 size-8 text-brand" aria-hidden />
      <h1 className="display text-2xl font-semibold">{t.notFoundTitle}</h1>
      <p className="mt-1 text-sm text-muted">{t.notFoundBody}</p>
      <Link
        to="/"
        className="mt-4 inline-block font-semibold text-brand underline"
      >
        {t.backHome}
      </Link>
    </div>
  )
}
