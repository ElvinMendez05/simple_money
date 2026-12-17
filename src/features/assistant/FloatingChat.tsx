/**
 * Floating assistant: a launcher button on every app page that opens the chat
 * in a panel (desktop) or a full-screen sheet (mobile) without leaving the page.
 * The open thread survives navigation because the panel lives in the layout.
 * Both the launcher and the desktop panel can be dragged anywhere; their spots
 * are remembered per browser.
 */
import { useNavigate, useRouterState } from '@tanstack/react-router'
import { useEffect, useRef, useState } from 'react'
import {
  Maximize2,
  MessageSquarePlus,
  MessagesSquare,
  Sparkles,
  X,
} from 'lucide-react'
import { useApp } from '~/lib/app'
import { cx } from '~/components/ui'
import {
  Conversation,
  ModelsInUse,
  NewConversation,
  ThreadList,
} from '~/features/assistant/Chat'
import { useT } from '~/i18n'
import { messages } from './messages'
import { useDraggable } from './useDraggable'

const MOBILE = '(max-width: 1023px)'
/** Keeps the launcher above the mobile tab bar. */
const TAB_BAR_CLEARANCE = 92
const NUDGE = 24

function useIsDesktop() {
  const [desktop, setDesktop] = useState(
    () => !window.matchMedia(MOBILE).matches,
  )
  useEffect(() => {
    const mq = window.matchMedia(MOBILE)
    const on = () => setDesktop(!mq.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])
  return desktop
}

export function FloatingChat() {
  const { chat, openChat, setChatThread, closeChat } = useApp()
  const t = useT(messages).floating
  const pathname = useRouterState({ select: (s) => s.location.pathname })
  const navigate = useNavigate()
  const [view, setView] = useState<'chat' | 'threads'>('chat')
  const panel = useRef<HTMLDivElement>(null)
  const onAssistantPage = pathname.startsWith('/asistente')
  const desktop = useIsDesktop()
  const launcher = useDraggable<HTMLButtonElement>(
    'sm.chatLauncherPos',
    { right: 24, bottom: desktop ? 24 : TAB_BAR_CLEARANCE + 8 },
    { minBottom: desktop ? 8 : TAB_BAR_CLEARANCE },
  )
  const dragPanel = useDraggable<HTMLDivElement>(
    'sm.chatPanelPos',
    { right: 24, bottom: 24 },
    { enabled: desktop && chat.open },
  )

  // On phones the panel covers the page, so following a link closes it.
  const lastPath = useRef(pathname)
  useEffect(() => {
    if (lastPath.current === pathname) return
    lastPath.current = pathname
    if (chat.open && window.matchMedia(MOBILE).matches) closeChat()
  }, [pathname, chat.open, closeChat])

  // Move focus into the composer when the panel opens.
  useEffect(() => {
    if (!chat.open || view !== 'chat') return
    const timer = setTimeout(
      () =>
        panel.current
          ?.querySelector<HTMLTextAreaElement>('[data-chat-input]')
          ?.focus(),
      50,
    )
    return () => clearTimeout(timer)
  }, [chat.open, chat.threadId, view])

  if (onAssistantPage) return null

  const close = () => {
    closeChat()
    setTimeout(
      () =>
        Array.from(
          document.querySelectorAll<HTMLButtonElement>(
            'button[data-chat-launcher]',
          ),
        )
          .find((button) => button.getClientRects().length > 0)
          ?.focus(),
      0,
    )
  }
  const show = (threadId?: string) => {
    setView('chat')
    setChatThread(threadId)
  }

  if (!chat.open) {
    return (
      <button
        ref={launcher.ref}
        type="button"
        data-chat-launcher
        aria-haspopup="dialog"
        aria-label={t.openAria}
        aria-keyshortcuts="Alt+ArrowUp Alt+ArrowDown Alt+ArrowLeft Alt+ArrowRight"
        title={`${t.launcher} · ${t.moveHint}`}
        style={launcher.style}
        {...launcher.handleProps}
        onClick={() => {
          if (launcher.wasDragged()) return
          openChat()
        }}
        onKeyDown={(e) => {
          if (!e.altKey) return
          const step: Record<string, [number, number]> = {
            ArrowUp: [0, -NUDGE],
            ArrowDown: [0, NUDGE],
            ArrowLeft: [-NUDGE, 0],
            ArrowRight: [NUDGE, 0],
          }
          const d = step[e.key] as [number, number] | undefined
          if (!d) return
          e.preventDefault()
          launcher.nudge(d[0], d[1])
        }}
        className={cx(
          'fixed z-40 flex size-14 touch-none select-none items-center justify-center rounded-full bg-forest text-white ring-4 ring-paper/80',
          'shadow-[0_12px_28px_-8px_rgb(6_61_46/0.55)] transition-[transform,box-shadow] duration-150',
          'hover:bg-forest-2 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand',
          launcher.dragging
            ? 'scale-110 cursor-grabbing shadow-[0_18px_36px_-10px_rgb(6_61_46/0.6)]'
            : 'cursor-grab active:scale-95',
        )}
      >
        <Sparkles className="size-6" aria-hidden />
      </button>
    )
  }

  return (
    <div
      ref={(el) => {
        panel.current = el
        dragPanel.ref.current = el
      }}
      style={dragPanel.style}
      role="dialog"
      aria-modal="false"
      aria-labelledby="floating-chat-title"
      onKeyDown={(e) => {
        if (e.key === 'Escape' && !e.defaultPrevented) {
          e.stopPropagation()
          close()
        }
      }}
      className={cx(
        'rise fixed z-50 flex flex-col bg-paper',
        'inset-0 pb-[env(safe-area-inset-bottom)]',
        'lg:inset-auto lg:bottom-6 lg:right-6 lg:h-[min(720px,calc(100dvh-3rem))] lg:w-[440px] lg:overflow-hidden lg:rounded-[1.5rem] lg:border lg:border-line lg:pb-0 lg:shadow-[0_24px_60px_-20px_rgb(6_61_46/0.45)]',
        dragPanel.dragging && 'select-none',
      )}
    >
      <header
        {...dragPanel.handleProps}
        title={desktop ? t.dragPanel : undefined}
        className={cx(
          'flex flex-col gap-2.5 border-b border-line bg-surface px-4 pb-3 pt-[calc(0.75rem+env(safe-area-inset-top))] lg:pt-3',
          desktop &&
            (dragPanel.dragging
              ? 'cursor-grabbing touch-none'
              : 'cursor-grab touch-none'),
        )}
      >
        <div className="flex items-center gap-1">
          <span
            className="flex size-9 shrink-0 items-center justify-center rounded-full bg-sun-soft text-sun-ink"
            aria-hidden
          >
            <Sparkles className="size-[18px]" />
          </span>
          <h2
            id="floating-chat-title"
            className="display ml-2 mr-auto truncate text-[18px] font-semibold text-ink"
          >
            {t.title}
          </h2>
          <HeaderButton
            label={t.conversations}
            pressed={view === 'threads'}
            onClick={() =>
              setView((v) => (v === 'threads' ? 'chat' : 'threads'))
            }
          >
            <MessagesSquare className="size-[18px]" aria-hidden />
          </HeaderButton>
          <HeaderButton
            label={t.newConversation}
            onClick={() => show(undefined)}
          >
            <MessageSquarePlus className="size-[18px]" aria-hidden />
          </HeaderButton>
          <HeaderButton
            label={t.openFullPage}
            onClick={() => {
              closeChat()
              void navigate({
                to: '/asistente',
                search: { hilo: chat.threadId },
              })
            }}
          >
            <Maximize2 className="size-[18px]" aria-hidden />
          </HeaderButton>
          <HeaderButton label={t.closeAria} onClick={close}>
            <X className="size-[18px]" aria-hidden />
          </HeaderButton>
        </div>
        <div className="flex items-center gap-2 text-[12px] text-muted">
          <ModelsInUse align="left" />
          <span>{t.safety}</span>
        </div>
      </header>
      <div className="flex min-h-0 flex-1 flex-col px-3 pb-3 pt-1 sm:px-4">
        {view === 'threads' ? (
          <div className="flex min-h-0 flex-1 flex-col pt-2">
            <ThreadList current={chat.threadId} onOpen={show} />
          </div>
        ) : chat.threadId ? (
          <Conversation
            key={chat.threadId}
            threadId={chat.threadId}
            compact
            onReset={() => show(undefined)}
          />
        ) : (
          <NewConversation compact onCreated={(id) => show(id)} />
        )}
      </div>
    </div>
  )
}

function HeaderButton({
  label,
  onClick,
  pressed,
  children,
}: {
  label: string
  onClick: () => void
  pressed?: boolean
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      aria-pressed={pressed}
      className={cx(
        'rounded-xl p-2 text-ink-soft transition-colors hover:bg-mist hover:text-ink',
        pressed && 'bg-brand-soft text-brand-strong hover:bg-brand-soft',
      )}
    >
      {children}
    </button>
  )
}
