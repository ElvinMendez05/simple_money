/**
 * Confirmation card for a change the assistant proposed (a write tool call
 * waiting for approval), and its outcome once decided.
 *
 * What the card shows comes from `aiActions.preview`, computed on the server
 * from the user's own records, never from the model's text. Confirm/Cancel
 * go to `chat.respondToApproval`; the change itself runs on the server.
 */
import { useRouter } from '@tanstack/react-router'
import { useMutation, useQuery } from 'convex/react'
import { useId, useState } from 'react'
import {
  ArrowLeftRight,
  Ban,
  CircleAlert,
  CircleCheck,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react'
import { api } from '@convex/_generated/api'
import { useApp } from '~/lib/app'
import { errorMessage } from '~/components/states'
import { Button, Spinner, cx } from '~/components/ui'
import { useLanguage, useT } from '~/i18n'
import { messages as catalog } from './messages'
import type { ActionPreview } from '@convex/aiActions'
import type { UIMessage } from '@convex-dev/agent/react'
import type { ReactNode } from 'react'

/** Tools that change data; each one waits for the user's confirmation. */
export const WRITE_TOOLS = new Set([
  'createGoal',
  'updateGoal',
  'reserveForGoal',
  'releaseFromGoal',
  'deleteGoal',
  'createTransaction',
  'updateTransaction',
  'deleteTransaction',
  'setBudget',
  'removeBudget',
  'copyBudget',
])

type ToolPart = {
  type: string
  state?: string
  input?: unknown
  output?: unknown
  approval?: { id: string; approved?: boolean }
}

export function isWritePart(p: UIMessage['parts'][number]) {
  return p.type.startsWith('tool-') && WRITE_TOOLS.has(p.type.slice(5))
}

type Outcome = {
  ok?: boolean
  done?: string
  link?: string
  error?: string | { es: string; en: string }
}

const TONE = {
  create: { icon: Plus, chip: 'bg-brand-soft text-brand-strong' },
  update: { icon: Pencil, chip: 'bg-sun-soft text-sun-ink' },
  move: { icon: ArrowLeftRight, chip: 'bg-brand-soft text-brand-strong' },
  delete: { icon: Trash2, chip: 'bg-danger-soft text-danger' },
} as const

export function ActionCard({
  part: raw,
  threadId,
  actionable,
}: {
  part: UIMessage['parts'][number]
  threadId: string
  /** The proposal belongs to the latest turn and no reply is streaming. */
  actionable: boolean
}) {
  const part = raw as ToolPart
  const tool = part.type.slice(5)
  const t = useT(catalog)
  const a = t.action
  const toolLabel =
    tool in t.message.tools
      ? t.message.tools[tool as keyof typeof t.message.tools]
      : tool

  if (part.state === 'approval-requested') {
    if (!actionable)
      return (
        <Status tone="muted" icon={Ban} text={`${toolLabel}: ${a.stale}`} />
      )
    return (
      <PendingCard
        tool={tool}
        input={part.input}
        approvalId={part.approval?.id ?? ''}
        threadId={threadId}
      />
    )
  }
  if (part.state === 'approval-responded') {
    return part.approval?.approved === false ? (
      <Status tone="muted" icon={Ban} text={`${toolLabel}: ${a.cancelled}`} />
    ) : (
      <Status tone="muted" spinner text={`${toolLabel}: ${a.saving}`} />
    )
  }
  if (part.state === 'output-denied')
    return (
      <Status tone="muted" icon={Ban} text={`${toolLabel}: ${a.cancelled}`} />
    )
  if (part.state === 'output-error')
    return (
      <Status
        tone="danger"
        icon={CircleAlert}
        text={`${toolLabel}: ${a.failed}`}
      />
    )
  if (part.state === 'output-available') {
    const out = (part.output ?? {}) as Outcome
    if (out.ok && out.done)
      return (
        <Status
          tone="success"
          icon={CircleCheck}
          text={out.done}
          link={out.link}
        />
      )
    return (
      <Status
        tone="danger"
        icon={CircleAlert}
        text={`${toolLabel}: ${a.failed}`}
        detail={<OutcomeError error={out.error} />}
      />
    )
  }
  // Still being written by the model.
  return <Status tone="muted" spinner text={`${toolLabel}…`} />
}

function OutcomeError({ error }: { error: Outcome['error'] }) {
  const lang = useLanguage()
  if (!error) return null
  return <>{typeof error === 'string' ? error : error[lang]}</>
}

function PendingCard({
  tool,
  input,
  approvalId,
  threadId,
}: {
  tool: string
  input: unknown
  approvalId: string
  threadId: string
}) {
  const result = useQuery(api.aiActions.preview, { action: tool, input })
  const respond = useMutation(api.chat.respondToApproval)
  const [busy, setBusy] = useState<'confirm' | 'cancel' | null>(null)
  const { toast } = useApp()
  const lang = useLanguage()
  const a = useT(catalog).action
  const titleId = useId()

  const decide = async (approved: boolean) => {
    setBusy(approved ? 'confirm' : 'cancel')
    try {
      await respond({ threadId, approvalId, approved })
    } catch (e) {
      toast(errorMessage(e), 'error')
      setBusy(null)
    }
  }

  if (result === undefined) {
    return (
      <div className="mt-3 flex items-center gap-2 rounded-2xl border border-line bg-paper px-4 py-3 text-[14px] text-muted">
        <Spinner className="size-4" /> {a.checking}
      </div>
    )
  }

  const preview: ActionPreview | null =
    result.status === 'ok' ? result.preview : null
  const tone = TONE[preview?.tone ?? 'update']
  const Icon = tone.icon

  return (
    <section
      aria-labelledby={titleId}
      className={cx(
        'rise mt-3 overflow-hidden rounded-2xl border bg-paper',
        preview?.tone === 'delete' ? 'border-danger/40' : 'border-line',
      )}
    >
      <header className="flex items-center gap-2.5 border-b border-line px-4 py-3">
        <span
          className={cx(
            'flex size-8 shrink-0 items-center justify-center rounded-full',
            preview ? tone.chip : 'bg-danger-soft text-danger',
          )}
          aria-hidden
        >
          {preview ? (
            <Icon className="size-4" />
          ) : (
            <CircleAlert className="size-4" />
          )}
        </span>
        <h3 id={titleId} className="min-w-0 text-[15px] font-semibold text-ink">
          <span className="sr-only">{a.regionAria}: </span>
          {preview ? preview.title : a.cantApply}
        </h3>
      </header>

      <div className="px-4 py-3">
        {preview ? (
          <dl className="grid grid-cols-[minmax(0,auto)_minmax(0,1fr)] gap-x-4 gap-y-2 text-[14px]">
            {preview.lines.map((l, i) => (
              <div key={i} className="contents">
                <dt className="text-muted">{l.label}</dt>
                <dd className="num min-w-0 break-words text-right font-medium text-ink">
                  {l.from !== undefined ? (
                    <>
                      <span className="sr-only">{a.before}: </span>
                      <s className="font-normal text-muted">{l.from}</s>
                      <span aria-hidden> → </span>
                    </>
                  ) : null}
                  {l.value}
                </dd>
              </div>
            ))}
          </dl>
        ) : (
          <p className="text-[14px] text-ink">
            {result.status === 'error' ? result.error[lang] : null}{' '}
            <span className="text-muted">{a.cantApplyHint}</span>
          </p>
        )}
        {preview?.warning ? (
          <p
            className={cx(
              'mt-3 flex gap-2 rounded-xl px-3 py-2 text-[13px]',
              preview.tone === 'delete'
                ? 'bg-danger-soft text-ink'
                : 'bg-sun-soft text-ink',
            )}
          >
            <CircleAlert
              className={cx(
                'mt-px size-4 shrink-0',
                preview.tone === 'delete' ? 'text-danger' : 'text-sun-ink',
              )}
              aria-hidden
            />
            {preview.warning}
          </p>
        ) : null}
      </div>

      <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-line bg-surface px-4 py-3">
        <p className="text-[12px] text-muted">{a.hint}</p>
        <div className="ml-auto flex gap-2">
          <Button
            size="sm"
            variant="ghost"
            onClick={() => void decide(false)}
            disabled={busy !== null}
            loading={busy === 'cancel'}
          >
            {a.cancel}
          </Button>
          {preview ? (
            <Button
              size="sm"
              variant={preview.tone === 'delete' ? 'danger' : 'primary'}
              onClick={() => void decide(true)}
              disabled={busy !== null}
              loading={busy === 'confirm'}
            >
              {preview.tone === 'delete' ? a.delete : a.confirm}
            </Button>
          ) : null}
        </div>
      </footer>
    </section>
  )
}

function Status({
  tone,
  text,
  icon: Icon,
  spinner,
  link,
  detail,
}: {
  tone: 'muted' | 'success' | 'danger'
  text: string
  icon?: typeof Ban
  spinner?: boolean
  link?: string
  detail?: ReactNode
}) {
  const a = useT(catalog).action
  const router = useRouter()
  return (
    <div
      className={cx(
        'mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 rounded-2xl px-3.5 py-2.5 text-[14px]',
        tone === 'success' && 'bg-brand-soft text-brand-strong',
        tone === 'danger' && 'bg-danger-soft text-ink',
        tone === 'muted' && 'bg-paper text-muted',
      )}
    >
      {spinner ? (
        <Spinner className="size-4" />
      ) : Icon ? (
        <Icon
          className={cx('size-4 shrink-0', tone === 'danger' && 'text-danger')}
          aria-hidden
        />
      ) : null}
      <span className="min-w-0 flex-1 font-medium">{text}</span>
      {link ? (
        <a
          href={link}
          onClick={(e) => {
            if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return
            e.preventDefault()
            void router.navigate({ href: link })
          }}
          className="text-[13px] font-semibold underline underline-offset-4 hover:no-underline"
        >
          {a.view}
        </a>
      ) : null}
      {detail ? <span className="w-full text-[13px]">{detail}</span> : null}
    </div>
  )
}
