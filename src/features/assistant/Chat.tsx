/**
 * Assistant chat building blocks, shared by the full /asistente page and the
 * floating panel available on every page.
 */
import { useRouter } from '@tanstack/react-router'
import { useMutation, useQuery } from 'convex/react'
import {
  optimisticallySendMessage,
  useSmoothText,
  useUIMessages,
} from '@convex-dev/agent/react'
import { memo, useEffect, useId, useRef, useState } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import {
  AlertTriangle,
  ArrowUp,
  Check,
  ChevronDown,
  Cpu,
  MessageSquarePlus,
  RotateCcw,
  Sparkles,
  Square,
  Trash2,
  Wrench,
} from 'lucide-react'
import { api } from '@convex/_generated/api'
import { useApp } from '~/lib/app'
import { SkeletonRows, errorMessage } from '~/components/states'
import { Button, Card, cx } from '~/components/ui'
import { common, useFormat, useT } from '~/i18n'
import { messages as catalog, generationError, threadTitle } from './messages'
import { ActionCard, isWritePart } from './ActionCard'
import type { ReactNode, RefObject } from 'react'
import type { UIMessage } from '@convex-dev/agent/react'

/* --------------------------------------------------------------- models */

const PROVIDERS: Record<string, { label: string; color: string }> = {
  groq: { label: 'Groq', color: '#F55036' },
  google: { label: 'Gemini', color: '#4285F4' },
  openai: { label: 'OpenAI', color: '#10A37F' },
  anthropic: { label: 'Anthropic', color: '#D97757' },
  gateway: { label: 'Convex AI Gateway', color: '#8D2676' },
}

/** "groq.chat" / "google.generative-ai" / "openai.responses" → provider key. */
function providerKey(provider: string | undefined) {
  return (provider ?? '').split('.')[0]
}

/** `unknownLabel` names a reply whose provider is missing (e.g. "Modelo"). */
export function providerMeta(provider: string | undefined, unknownLabel = '') {
  const key = providerKey(provider)
  return PROVIDERS[key] ?? { label: key || unknownLabel, color: '#8A8F98' }
}

function Dot({ color }: { color: string }) {
  return (
    <span
      className="inline-block size-2 shrink-0 rounded-full"
      style={{ backgroundColor: color }}
      aria-hidden
    />
  )
}

/** Closes a popover on outside pointer-down or Escape (without closing the panel behind it). */
function useDismiss(
  open: boolean,
  close: () => void,
  box: RefObject<HTMLElement | null>,
) {
  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) close()
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        close()
      }
    }
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey, true)
    return () => {
      document.removeEventListener('pointerdown', onDown)
      document.removeEventListener('keydown', onKey, true)
    }
  }, [open, close, box])
}

/* ---------------------------------------------------------- model choice */

export type Effort = 'low' | 'medium' | 'high'
export type ModelChoice = { spec?: string; effort?: Effort }
type ChatModelOption = {
  spec: string
  provider: string
  model: string
  label: string
  efforts: boolean
  ready: boolean
  isDefault: boolean
}

const CHOICE_KEY = 'horizon.chatModel'

/** The user's last pick, remembered on this device. */
export function readSavedChoice(): ModelChoice {
  try {
    const raw = JSON.parse(localStorage.getItem(CHOICE_KEY) ?? '{}') as Record<
      string,
      unknown
    >
    return {
      spec: typeof raw.spec === 'string' ? raw.spec : undefined,
      effort:
        raw.effort === 'low' || raw.effort === 'medium' || raw.effort === 'high'
          ? raw.effort
          : undefined,
    }
  } catch {
    return {}
  }
}

function selectedOption(
  choice: ModelChoice,
  options: Array<ChatModelOption> | undefined,
) {
  if (!options) return undefined
  return (
    options.find((o) => o.spec === choice.spec && o.ready) ??
    options.find((o) => o.isDefault)
  )
}

/** Mutation args for a pick; drops stale or unavailable picks so the server default applies. */
export function choiceArgs(
  choice: ModelChoice,
  options: Array<ChatModelOption> | undefined,
) {
  const opt = options?.find((o) => o.spec === choice.spec && o.ready)
  if (!opt) return {}
  return {
    model: opt.spec,
    ...(opt.efforts && choice.effort ? { effort: choice.effort } : {}),
  }
}

function useModelChoice(): [
  ModelChoice,
  (c: ModelChoice, remember?: boolean) => void,
] {
  const [choice, setChoice] = useState<ModelChoice>(() =>
    typeof window === 'undefined' ? {} : readSavedChoice(),
  )
  const update = (c: ModelChoice, remember = true) => {
    setChoice(c)
    if (remember) localStorage.setItem(CHOICE_KEY, JSON.stringify(c))
  }
  return [choice, update]
}

/** "GPT-OSS 120B · Alto" button that opens the model + reasoning menu (like a model switcher). */
export function ModelPicker({
  choice,
  onChange,
  options,
  disabled,
}: {
  choice: ModelChoice
  onChange: (c: ModelChoice) => void
  options: Array<ChatModelOption> | undefined
  disabled?: boolean
}) {
  const t = useT(catalog).models
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const menuId = useId()
  const close = useRef(() => setOpen(false)).current
  useDismiss(open, close, box)

  const current = selectedOption(choice, options)
  if (!options || !current) return null
  const effort = current.efforts ? choice.effort : undefined
  const providers = [...new Set(options.map((o) => o.provider))]

  return (
    <div ref={box} className="relative min-w-0">
      <button
        type="button"
        disabled={disabled}
        aria-expanded={open}
        aria-controls={menuId}
        aria-label={t.pickerAria(
          current.label,
          effort ? t.efforts[effort] : undefined,
        )}
        onClick={() => setOpen((o) => !o)}
        className="inline-flex max-w-full items-center gap-1.5 rounded-full bg-paper px-3 py-1.5 text-[13px] font-medium text-ink-soft ring-1 ring-line hover:bg-mist hover:text-ink disabled:opacity-50"
      >
        <Dot color={providerMeta(current.provider).color} />
        <span className="truncate">{current.label}</span>
        {effort ? (
          <span className="shrink-0 font-medium text-muted">
            {t.efforts[effort]}
          </span>
        ) : null}
        <ChevronDown
          className={cx(
            'size-3.5 shrink-0 transition-transform',
            open && 'rotate-180',
          )}
          aria-hidden
        />
      </button>
      {open ? (
        <div
          id={menuId}
          role="dialog"
          aria-label={t.chooseModel}
          className="absolute bottom-full left-0 z-[60] mb-2 max-h-[min(460px,70dvh)] w-[min(18rem,calc(100vw-2.5rem))] overflow-y-auto rounded-[var(--radius-panel)] border border-line bg-surface p-2 text-ink shadow-[0_18px_40px_-16px_rgb(15_42_36/0.35)]"
        >
          <fieldset>
            <legend className="px-2 pb-1 pt-1 text-[13px] font-semibold text-ink">
              {t.model}
            </legend>
            {providers.map((p) => (
              <div key={p} className="mt-1">
                <p className="flex items-center gap-1.5 px-2 py-1 text-[12px] font-medium text-muted">
                  <Dot color={providerMeta(p).color} /> {providerMeta(p).label}
                </p>
                {options
                  .filter((o) => o.provider === p)
                  .map((o) => {
                    const checked = o.spec === current.spec
                    return (
                      <label
                        key={o.spec}
                        className={cx(
                          'flex cursor-pointer items-center gap-2 rounded-xl px-2.5 py-2 text-sm has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand/40',
                          checked ? 'bg-brand-soft' : 'hover:bg-paper',
                          !o.ready && 'cursor-not-allowed opacity-50',
                        )}
                      >
                        <input
                          type="radio"
                          name={`${menuId}-model`}
                          className="sr-only"
                          checked={checked}
                          disabled={!o.ready}
                          onChange={() =>
                            onChange({ spec: o.spec, effort: choice.effort })
                          }
                        />
                        <span className="min-w-0 flex-1">
                          <span className="block font-medium">
                            {o.label}
                            {o.isDefault ? (
                              <span className="ml-1.5 text-[12px] font-normal text-muted">
                                {t.isDefault}
                              </span>
                            ) : null}
                          </span>
                          <span className="block truncate text-[12px] text-muted">
                            {o.ready ? o.model : t.missingServerKey}
                          </span>
                        </span>
                        {checked ? (
                          <Check
                            className="size-4 shrink-0 text-brand"
                            aria-hidden
                          />
                        ) : null}
                      </label>
                    )
                  })}
              </div>
            ))}
          </fieldset>
          {current.efforts ? (
            <fieldset className="mt-2 border-t border-line px-2 pt-2">
              <legend className="sr-only">{t.reasoning}</legend>
              <p className="text-[13px] font-semibold text-ink" aria-hidden>
                {t.reasoning}
              </p>
              <div className="mt-1.5 grid grid-cols-4 gap-1 rounded-xl bg-mist p-1">
                {([undefined, 'low', 'medium', 'high'] as const).map((e) => {
                  const checked = choice.effort === e
                  return (
                    <label
                      key={e ?? 'auto'}
                      className={cx(
                        'cursor-pointer rounded-lg px-1 py-1.5 text-center text-[13px] font-medium has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand/40',
                        checked
                          ? 'bg-surface text-ink shadow-[0_1px_2px_rgb(15_42_36/0.08)]'
                          : 'text-muted hover:text-ink',
                      )}
                    >
                      <input
                        type="radio"
                        name={`${menuId}-effort`}
                        className="sr-only"
                        checked={checked}
                        onChange={() =>
                          onChange({ spec: current.spec, effort: e })
                        }
                      />
                      {e ? t.efforts[e] : t.auto}
                    </label>
                  )
                })}
              </div>
              <p className="mt-1.5 text-[12px] text-muted">{t.reasoningHint}</p>
            </fieldset>
          ) : null}
          <p className="mt-2 border-t border-line px-2 pt-2 text-[12px] text-muted">
            {t.pickerFooter}
          </p>
        </div>
      ) : null}
    </div>
  )
}

/* --------------------------------------------------------- models in use */

/** Provider chips plus a disclosure listing what each configured model is used for. */
export function ModelsInUse({
  align = 'right',
  tone = 'light',
}: {
  align?: 'left' | 'right'
  tone?: 'light' | 'dark'
}) {
  const t = useT(catalog).models
  const data = useQuery(api.chat.models, {})
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const panelId = useId()
  const close = useRef(() => setOpen(false)).current
  useDismiss(open, close, box)

  if (!data) return null
  const models = data.roles
  const providers = [...new Set(models.map((m) => m.provider))]
  const missing = models.some((m) => !m.ready)

  return (
    <div ref={box} className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((o) => !o)}
        className={cx(
          'inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[12px] font-medium',
          tone === 'dark'
            ? 'text-white/90 ring-1 ring-white/25 hover:bg-white/10'
            : 'bg-surface text-ink-soft ring-1 ring-line hover:bg-paper hover:text-ink',
        )}
      >
        <span className="sr-only">{t.inUseSr}</span>
        {providers.map((p) => (
          <span key={p} className="inline-flex items-center gap-1">
            <Dot color={providerMeta(p).color} />
            {providerMeta(p).label}
          </span>
        ))}
        {missing ? (
          <AlertTriangle
            className="size-3.5 text-warn"
            aria-label={t.keyNotConfigured}
          />
        ) : null}
        <ChevronDown
          className={cx('size-3.5 transition-transform', open && 'rotate-180')}
          aria-hidden
        />
      </button>
      {open ? (
        <div
          id={panelId}
          role="region"
          aria-label={t.inUse}
          className={cx(
            'absolute top-full z-[60] mt-2 w-[min(18rem,calc(100vw-2.5rem))] rounded-[var(--radius-panel)] border border-line bg-surface p-4 text-ink shadow-[0_18px_40px_-16px_rgb(15_42_36/0.35)]',
            align === 'right' ? 'right-0' : 'left-0',
          )}
        >
          <p className="flex items-center gap-1.5 text-[14px] font-semibold text-ink">
            <Cpu className="size-4 text-muted" aria-hidden /> {t.inUse}
          </p>
          <dl className="mt-3 space-y-2.5">
            {models.map((m) => (
              <div key={m.role}>
                <dt className="text-[12px] text-muted">{t.roles[m.role]}</dt>
                <dd className="flex items-center gap-1.5 text-sm">
                  <Dot color={providerMeta(m.provider).color} />
                  <span className="font-medium">
                    {providerMeta(m.provider).label}
                  </span>
                  <span
                    className="min-w-0 truncate text-ink-soft"
                    title={m.model}
                  >
                    {m.model}
                  </span>
                  {m.ready ? null : (
                    <span className="ml-auto shrink-0 text-[12px] font-semibold text-danger">
                      {t.missingKey}
                    </span>
                  )}
                </dd>
              </div>
            ))}
          </dl>
          <p className="mt-3 border-t border-line pt-2.5 text-[12px] text-muted">
            {t.inUseFooter}
          </p>
        </div>
      ) : null}
    </div>
  )
}

/* -------------------------------------------------------------- threads */

/** Local YYYY-MM-DD for a timestamp, to compare with the profile's `today`. */
function isoDay(ms: number) {
  const d = new Date(ms)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export function ThreadList({
  current,
  onOpen,
}: {
  current?: string
  onOpen: (id?: string) => void
}) {
  const threads = useQuery(api.chat.listThreads, {})
  const remove = useMutation(api.chat.removeThread)
  const { toast, today } = useApp()
  const tr = useT(catalog)
  const t = tr.threads
  const c = useT(common)
  const { relativeDay } = useFormat()
  const [confirm, setConfirm] = useState<string | null>(null)
  return (
    <div className="flex h-full flex-col gap-3">
      <Button variant="primary" onClick={() => onOpen(undefined)}>
        <MessageSquarePlus className="size-4" aria-hidden /> {t.newConversation}
      </Button>
      <div className="min-h-0 flex-1 overflow-y-auto">
        {threads === undefined ? (
          <SkeletonRows rows={4} />
        ) : threads.length === 0 ? (
          <p className="px-2 py-3 text-sm text-muted">{t.empty}</p>
        ) : (
          <ul className="space-y-0.5">
            {threads.map((th) => {
              const active = current === th.threadId
              const title = threadTitle(th.title, tr)
              return (
                <li key={th._id} className="group flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => onOpen(th.threadId)}
                    aria-current={active ? 'page' : undefined}
                    className={cx(
                      'min-w-0 flex-1 rounded-2xl px-3 py-2.5 text-left transition-colors',
                      active
                        ? 'bg-surface ring-1 ring-line'
                        : 'hover:bg-surface/70',
                    )}
                  >
                    <span
                      className={cx(
                        'block truncate text-[14px] font-medium',
                        active ? 'text-ink' : 'text-ink-soft',
                      )}
                    >
                      {title}
                    </span>
                    <span
                      className={cx(
                        'block text-[12px]',
                        th.status === 'error'
                          ? 'text-danger'
                          : th.status === 'generating'
                            ? 'text-brand'
                            : 'text-muted',
                      )}
                    >
                      {th.status === 'generating'
                        ? t.replying
                        : th.status === 'error'
                          ? t.failed
                          : relativeDay(isoDay(th.lastActivityAt), today)}
                    </span>
                  </button>
                  {confirm === th.threadId ? (
                    <span className="flex shrink-0 items-center gap-1">
                      <Button
                        size="sm"
                        variant="danger"
                        onClick={async () => {
                          try {
                            await remove({ threadId: th.threadId })
                            toast(t.deleted)
                            if (current === th.threadId) onOpen(undefined)
                          } catch (e) {
                            toast(errorMessage(e), 'error')
                          }
                          setConfirm(null)
                        }}
                      >
                        {c.delete}
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => setConfirm(null)}
                      >
                        {c.cancel}
                      </Button>
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirm(th.threadId)}
                      className="rounded-xl p-2 text-muted opacity-60 hover:bg-danger-soft hover:text-danger group-hover:opacity-100 focus-visible:opacity-100"
                      aria-label={t.deleteAria(title)}
                    >
                      <Trash2 className="size-4" aria-hidden />
                    </button>
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </div>
  )
}

/* --------------------------------------------------------- new thread */

export function NewConversation({
  onCreated,
  compact,
}: {
  onCreated: (threadId: string) => void
  compact?: boolean
}) {
  const create = useMutation(api.chat.createNewThread)
  const send = useMutation(api.chat.send)
  const models = useQuery(api.chat.models, {})
  const [choice, setChoice] = useModelChoice()
  const { toast } = useApp()
  const t = useT(catalog)
  const [pending, setPending] = useState(false)
  const start = async (prompt: string) => {
    if (pending) return
    setPending(true)
    try {
      const threadId = await create({})
      await send({ threadId, prompt, ...choiceArgs(choice, models?.options) })
      onCreated(threadId)
    } catch (e) {
      toast(errorMessage(e), 'error')
      setPending(false)
    }
  }
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex-1 overflow-y-auto">
        <div
          className={cx(
            'mx-auto max-w-2xl',
            compact ? 'px-1 pt-2' : 'pt-2 sm:pt-6',
          )}
        >
          <span
            className="flex size-12 items-center justify-center rounded-full bg-sun-soft text-sun-ink"
            aria-hidden
          >
            <Sparkles className="size-[22px]" />
          </span>
          <h2
            className={cx(
              'display mt-4 font-semibold text-ink',
              compact ? 'text-[20px]' : 'text-[24px]',
            )}
          >
            {t.newChat.heading}
          </h2>
          <p className="mt-1.5 max-w-prose text-[14px] leading-relaxed text-muted">
            {t.newChat.intro}
          </p>
          <ul className={cx('mt-5 grid gap-2', !compact && 'sm:grid-cols-2')}>
            {t.examples.slice(0, compact ? 4 : 7).map((q) => (
              <li key={q}>
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => void start(q)}
                  className="h-full w-full rounded-2xl bg-surface px-4 py-3 text-left text-[14px] text-ink-soft ring-1 ring-line transition-colors hover:text-ink hover:ring-line-strong disabled:opacity-50"
                >
                  {q}
                </button>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <Composer
        disabled={pending}
        busy={pending}
        onSend={start}
        compact={compact}
        picker={
          <ModelPicker
            choice={choice}
            onChange={setChoice}
            options={models?.options}
            disabled={pending}
          />
        }
      />
    </div>
  )
}

/* ------------------------------------------------------- conversation */

export function Conversation({
  threadId,
  compact,
  onReset,
}: {
  threadId: string
  compact?: boolean
  onReset: () => void
}) {
  const thread = useQuery(api.chat.getThread, { threadId })
  const models = useQuery(api.chat.models, {})
  const [choice, setChoice] = useModelChoice()
  // A conversation reopens with the model it last used (without changing the device default).
  const adopted = useRef(false)
  useEffect(() => {
    if (adopted.current || !thread) return
    adopted.current = true
    if (thread.modelSpec)
      setChoice({ spec: thread.modelSpec, effort: thread.effort }, false)
  }, [thread, setChoice])
  const { results, status, loadMore } = useUIMessages(
    api.chat.listMessages,
    thread ? { threadId } : 'skip',
    {
      initialNumItems: 30,
      stream: true,
    },
  )
  const send = useMutation(api.chat.send).withOptimisticUpdate(
    optimisticallySendMessage(api.chat.listMessages),
  )
  const retry = useMutation(api.chat.retry)
  const stop = useMutation(api.chat.stop)
  const { toast } = useApp()
  const t = useT(catalog)
  const c = useT(common)
  const scroller = useRef<HTMLDivElement>(null)
  const stickToBottom = useRef(true)

  const messages = results
  const lastText = messages.at(-1)?.text ?? ''
  useEffect(() => {
    const el = scroller.current
    if (el && stickToBottom.current) el.scrollTop = el.scrollHeight
  }, [messages.length, lastText])

  if (thread === undefined) return <SkeletonRows rows={4} />
  if (thread === null) {
    return (
      <Card>
        <p className="text-[15px] font-semibold text-ink">
          {t.conversation.notFound}
        </p>
        <p className="mt-1 text-sm text-muted">{t.conversation.notFoundHint}</p>
        <button
          type="button"
          onClick={onReset}
          className="mt-3 inline-block text-sm font-semibold text-brand underline-offset-4 hover:text-brand-strong hover:underline"
        >
          {t.conversation.startNew}
        </button>
      </Card>
    )
  }

  const generating =
    thread.status === 'generating' ||
    messages.some((m) => m.status === 'streaming')
  const visible = messages.filter(isVisible)
  const last = visible.at(-1)
  const showRetry =
    thread.status === 'error' ||
    (!generating && last?.role === 'user' && status !== 'LoadingFirstPage')

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div
        ref={scroller}
        onScroll={(e) => {
          const el = e.currentTarget
          stickToBottom.current =
            el.scrollHeight - el.scrollTop - el.clientHeight < 80
        }}
        className={cx(
          'min-h-0 flex-1 overflow-y-auto',
          compact
            ? 'px-1 py-3'
            : 'rounded-[var(--radius-panel)] bg-mist/60 p-3 sm:p-5',
        )}
        role="log"
        aria-live="polite"
        aria-busy={generating}
        aria-label={t.conversation.messagesAria}
      >
        {status === 'CanLoadMore' ? (
          <div className="mb-3 text-center">
            <Button size="sm" variant="ghost" onClick={() => loadMore(20)}>
              {t.conversation.loadEarlier}
            </Button>
          </div>
        ) : null}
        {status === 'LoadingFirstPage' ? <SkeletonRows rows={3} /> : null}
        <ol className="flex flex-col gap-4">
          {visible.map((m) => (
            <li key={m.key}>
              <Message
                message={m}
                threadId={threadId}
                actionable={m === last && !generating}
              />
            </li>
          ))}
          {generating && last?.role === 'user' ? (
            <li>
              <span className="inline-flex items-center gap-2.5 rounded-[20px] rounded-bl-md border border-line bg-surface px-4 py-3 text-[14px] text-muted">
                <span className="inline-flex gap-1" aria-hidden>
                  <span className="size-1.5 animate-bounce rounded-full bg-brand [animation-delay:-0.2s] motion-reduce:animate-none" />
                  <span className="size-1.5 animate-bounce rounded-full bg-brand [animation-delay:-0.1s] motion-reduce:animate-none" />
                  <span className="size-1.5 animate-bounce rounded-full bg-brand motion-reduce:animate-none" />
                </span>
                {t.conversation.checking}
              </span>
            </li>
          ) : null}
        </ol>
        {showRetry ? (
          <div
            className="mt-4 flex flex-wrap items-center gap-3 rounded-2xl bg-danger-soft px-4 py-3 text-sm text-ink"
            role="alert"
          >
            <AlertTriangle
              className="size-4 shrink-0 text-danger"
              aria-hidden
            />
            <span className="min-w-0 flex-1">
              {thread.lastError
                ? generationError(thread.lastError, t)
                : t.conversation.stoppedEarly}
            </span>
            <Button
              size="sm"
              onClick={async () => {
                try {
                  await retry({
                    threadId,
                    ...choiceArgs(choice, models?.options),
                  })
                } catch (e) {
                  toast(errorMessage(e), 'error')
                }
              }}
            >
              <RotateCcw className="size-4" aria-hidden /> {c.retry}
            </Button>
          </div>
        ) : null}
      </div>
      <Composer
        compact={compact}
        disabled={generating}
        busy={generating}
        onStop={async () => {
          try {
            await stop({ threadId })
          } catch (e) {
            toast(errorMessage(e), 'error')
          }
        }}
        onSend={async (prompt) => {
          stickToBottom.current = true
          try {
            await send({
              threadId,
              prompt,
              ...choiceArgs(choice, models?.options),
            })
          } catch (e) {
            toast(errorMessage(e), 'error')
            throw e
          }
        }}
        suggestions={
          messages.length > 0 && !generating ? [t.examples[6]] : undefined
        }
        picker={
          <ModelPicker
            choice={choice}
            onChange={setChoice}
            options={models?.options}
            disabled={generating}
          />
        }
      />
    </div>
  )
}

/* ------------------------------------------------------------ message */

/** A failed attempt with no text is covered by the retry banner; don't show an empty bubble. */
function isVisible(m: UIMessage) {
  return !(m.role === 'assistant' && m.status === 'failed' && !m.text.trim())
}

type ModelTag = { model?: string; provider?: string; fallback?: boolean }

/** Reads the {model, provider} tag that chat.listMessages attaches to replies. */
function modelTag(metadata: unknown): ModelTag | undefined {
  if (!metadata || typeof metadata !== 'object') return undefined
  const { model, provider, fallback } = metadata as Record<string, unknown>
  return typeof model === 'string'
    ? {
        model,
        provider: typeof provider === 'string' ? provider : undefined,
        fallback: fallback === true,
      }
    : undefined
}

const Message = memo(function MessageView({
  message,
  threadId,
  actionable,
}: {
  message: UIMessage
  threadId: string
  /** Proposed changes in this message can still be confirmed. */
  actionable: boolean
}) {
  const t = useT(catalog).message
  if (message.role === 'user') {
    return (
      <div className="flex justify-end">
        <div className="max-w-[85%] whitespace-pre-wrap break-words rounded-[20px] rounded-br-md bg-forest px-4 py-2.5 text-[15px] leading-relaxed text-white">
          {message.text}
        </div>
      </div>
    )
  }
  if (message.role !== 'assistant') return null
  const tools = message.parts.filter(
    (p) => p.type.startsWith('tool-') && !isWritePart(p),
  )
  const actions = message.parts.filter(isWritePart)
  const tag = modelTag(message.metadata)
  return (
    <div className="max-w-[min(100%,44rem)]">
      <div className="rounded-[20px] rounded-bl-md border border-line bg-surface px-4 py-3 text-[15px] text-ink">
        {tools.length > 0 ? (
          <div
            className="mb-2.5 flex flex-wrap gap-1.5"
            aria-label={t.toolsAria}
          >
            {tools.map((p, i) => {
              const name = p.type.slice(5)
              const state = 'state' in p ? String(p.state) : ''
              return (
                <span
                  key={i}
                  className={cx(
                    'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[12px]',
                    state === 'output-error'
                      ? 'bg-danger-soft text-danger'
                      : 'bg-paper text-muted',
                  )}
                >
                  <Wrench className="size-3" aria-hidden />
                  {name in t.tools
                    ? t.tools[name as keyof typeof t.tools]
                    : name}
                  {state === 'input-streaming' || state === 'input-available'
                    ? '…'
                    : state === 'output-error'
                      ? t.toolFailed
                      : ''}
                </span>
              )
            })}
          </div>
        ) : null}
        <AssistantText
          text={message.text}
          streaming={message.status === 'streaming'}
        />
        {actions.map((p, i) => (
          <ActionCard
            key={i}
            part={p}
            threadId={threadId}
            actionable={actionable}
          />
        ))}
        {message.status === 'failed' ? (
          <p className="mt-1 text-[13px] font-medium text-muted">
            {t.interrupted}
          </p>
        ) : null}
      </div>
      {tag?.model ? <ModelLine tag={tag} /> : null}
    </div>
  )
})

function ModelLine({ tag }: { tag: ModelTag }) {
  const tr = useT(catalog)
  const t = tr.message
  const meta = providerMeta(tag.provider, tr.models.unknownProvider)
  return (
    <p className="mt-1.5 flex items-center gap-1.5 px-1 text-[12px] text-muted">
      <Dot color={meta.color} />
      <span className="min-w-0">
        {t.answeredWith}{' '}
        <span className="font-medium text-ink-soft">{meta.label}</span> (
        {tag.model}){tag.fallback ? t.fallbackNote : ''}
      </span>
    </p>
  )
}

function AssistantText({
  text,
  streaming,
}: {
  text: string
  streaming: boolean
}) {
  const [visible] = useSmoothText(text, { startStreaming: streaming })
  const shown = streaming ? visible : text
  if (!shown) return null
  return (
    <div className="prose-chat">
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={{ a: MdLink }}>
        {shown}
      </ReactMarkdown>
    </div>
  )
}

function MdLink({ href, children }: { href?: string; children?: ReactNode }) {
  const router = useRouter()
  if (href && href.startsWith('/') && !href.startsWith('//')) {
    return (
      <a
        href={href}
        onClick={(e) => {
          if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return
          e.preventDefault()
          void router.navigate({ href })
        }}
      >
        {children}
      </a>
    )
  }
  return (
    <a href={href} target="_blank" rel="noopener noreferrer nofollow">
      {children}
    </a>
  )
}

/* ------------------------------------------------------------ composer */

function Composer({
  onSend,
  onStop,
  disabled,
  busy,
  suggestions,
  compact,
  picker,
}: {
  picker?: ReactNode
  onSend: (prompt: string) => Promise<void>
  onStop?: () => void
  disabled?: boolean
  busy?: boolean
  suggestions?: Array<string>
  compact?: boolean
}) {
  const t = useT(catalog).composer
  const [value, setValue] = useState('')
  const ref = useRef<HTMLTextAreaElement>(null)
  const inputId = useId()
  const submit = async (text: string) => {
    const prompt = text.trim()
    if (!prompt || disabled) return
    setValue('')
    try {
      await onSend(prompt)
    } catch {
      setValue(prompt)
    }
    ref.current?.focus()
  }
  return (
    <div className={compact ? 'mt-2' : 'mt-3'}>
      {suggestions?.length ? (
        <div className="mb-2 flex flex-wrap gap-2">
          {suggestions.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => void submit(s)}
              className="rounded-full bg-paper px-3 py-1.5 text-[13px] font-medium text-ink-soft ring-1 ring-line hover:bg-mist hover:text-ink"
            >
              {s}
            </button>
          ))}
        </div>
      ) : null}
      <form
        className="rounded-[var(--radius-panel)] border border-line-strong bg-surface p-2 shadow-[0_1px_2px_rgb(15_42_36/0.05)] transition-colors focus-within:border-brand"
        onSubmit={(e) => {
          e.preventDefault()
          void submit(value)
        }}
      >
        <label htmlFor={inputId} className="sr-only">
          {t.inputLabel}
        </label>
        <textarea
          id={inputId}
          data-chat-input
          ref={ref}
          rows={1}
          value={value}
          maxLength={4000}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => {
            if (
              e.key === 'Enter' &&
              !e.shiftKey &&
              !e.nativeEvent.isComposing
            ) {
              e.preventDefault()
              void submit(value)
            }
          }}
          placeholder={t.placeholder}
          className="block max-h-40 min-h-11 w-full resize-none bg-transparent px-2.5 py-2 text-[15px] text-ink outline-none placeholder:text-muted"
        />
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">{picker}</div>
          {busy && onStop ? (
            <Button
              type="button"
              variant="secondary"
              onClick={onStop}
              aria-label={t.stopAria}
            >
              <Square className="size-4 fill-current" aria-hidden />{' '}
              {compact ? null : t.stop}
            </Button>
          ) : (
            <Button
              type="submit"
              variant="primary"
              disabled={disabled || !value.trim()}
              loading={busy && !onStop}
              aria-label={t.send}
              className="!size-10 shrink-0 !rounded-full !p-0"
            >
              <ArrowUp className="size-[18px]" aria-hidden />
            </Button>
          )}
        </div>
      </form>
      {compact ? null : (
        <p className="mt-1.5 px-1 text-[12px] text-muted">{t.hint}</p>
      )}
    </div>
  )
}
