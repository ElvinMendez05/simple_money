import {
  Link,
  Outlet,
  useNavigate,
  useRouterState,
} from '@tanstack/react-router'
import { useConvexAuth, useMutation, useQuery } from 'convex/react'
import { useClerk, useUser } from '@clerk/react'
import { useEffect, useState } from 'react'
import {
  ArrowLeftRight,
  Bot,
  Home,
  Languages,
  LineChart,
  LogOut,
  NotebookPen,
  PanelLeftClose,
  PanelLeftOpen,
  PiggyBank,
  Plus,
  Settings,
  Sparkles,
  Target,
} from 'lucide-react'
import { api } from '@convex/_generated/api'
import { AppProvider, useApp } from '~/lib/app'
import { ErrorState, Loading } from '~/components/states'
import { Logo } from '~/components/Logo'
import { Onboarding } from '~/features/onboarding/Onboarding'
import { TransactionDialog } from '~/features/transactions/TransactionForm'
import { FloatingChat } from '~/features/assistant/FloatingChat'
import { DropdownMenu } from '~/components/arc/dropdown-menu/dropdown-menu'
import { Avatar, cx } from '~/components/ui'
import {
  LanguageSwitch,
  common,
  useChangeLanguage,
  useLanguage,
  useLanguageSync,
  useT,
} from '~/i18n'
import { messages } from './messages'
import type { NavKey } from './messages'

/** Everyday money: what you have, what moved, what's allowed, what you're saving for. */
const NAV_MONEY: ReadonlyArray<{
  to: string
  key: NavKey
  icon: typeof Home
}> = [
  { to: '/', key: 'dashboard', icon: Home },
  { to: '/transacciones', key: 'transactions', icon: ArrowLeftRight },
  { to: '/presupuestos', key: 'budgets', icon: PiggyBank },
  { to: '/metas', key: 'goals', icon: Target },
]

/** Looking ahead. */
const NAV_PLAN: ReadonlyArray<{
  to: string
  key: NavKey
  icon: typeof Home
}> = [
  { to: '/inversion', key: 'investment', icon: LineChart },
  { to: '/notas', key: 'notes', icon: NotebookPen },
  { to: '/asistente', key: 'assistant', icon: Bot },
]

const COLLAPSED_KEY = 'sm.sidebarCollapsed'

/**
 * Desktop sidebar collapsed to an icon rail, remembered per browser.
 * The shell only mounts on the client (after auth), so reading storage in
 * the initializer can't cause a hydration mismatch. Ctrl/⌘+B toggles it.
 */
function useSidebarCollapsed() {
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return window.localStorage.getItem(COLLAPSED_KEY) === '1'
    } catch {
      return false
    }
  })
  useEffect(() => {
    try {
      window.localStorage.setItem(COLLAPSED_KEY, collapsed ? '1' : '0')
    } catch {
      // Storage unavailable (private mode); the choice just won't persist.
    }
  }, [collapsed])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== 'b' || !(e.metaKey || e.ctrlKey)) return
      if (e.altKey || e.shiftKey) return
      const el = e.target as HTMLElement | null
      if (el?.closest('input, textarea, select, [contenteditable="true"]'))
        return
      e.preventDefault()
      setCollapsed((v) => !v)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
  return [collapsed, setCollapsed] as const
}

/** Label shown beside an icon-only rail item on hover or keyboard focus. */
function RailTip({ show, children }: { show: boolean; children: string }) {
  if (!show) return null
  return (
    <span
      aria-hidden
      className="pointer-events-none absolute left-full top-1/2 z-50 ml-3 -translate-y-1/2 whitespace-nowrap rounded-lg bg-ink px-2.5 py-1.5 text-[13px] font-medium text-white opacity-0 shadow-lg transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100"
    >
      {children}
    </span>
  )
}

/**
 * After Clerk signs in, creates or refreshes the matching app user once.
 * Server functions resolve the user from the verified token, so nothing here
 * is trusted; this only makes sure the row exists before queries run.
 */
function useStoredUser() {
  const { isAuthenticated, isLoading } = useConvexAuth()
  const { user } = useUser()
  const store = useMutation(api.users.store)
  const [stored, setStored] = useState<string | null>(null)
  const [error, setError] = useState<unknown>(null)
  const clerkId = user?.id
  useEffect(() => {
    if (!isAuthenticated) return
    let cancelled = false
    setError(null)
    store({}).then(
      () => !cancelled && setStored(clerkId ?? 'yes'),
      (e: unknown) => !cancelled && setError(e),
    )
    return () => {
      cancelled = true
      setStored(null)
    }
  }, [isAuthenticated, store, clerkId])
  return {
    isLoading,
    isAuthenticated,
    ready: isAuthenticated && stored !== null,
    error,
  }
}

export function AppShell() {
  const { isAuthenticated, isLoading, ready, error } = useStoredUser()
  const navigate = useNavigate()
  useEffect(() => {
    if (!isLoading && !isAuthenticated) void navigate({ to: '/entrar' })
  }, [isLoading, isAuthenticated, navigate])
  const me = useQuery(api.profile.me, ready ? {} : 'skip')
  useLanguageSync(me?.profile?.language, !!me?.profile)
  const t = useT(messages)
  const c = useT(common)

  if (error) {
    return (
      <div className="mx-auto max-w-lg p-6">
        <ErrorState error={error} onRetry={() => window.location.reload()} />
      </div>
    )
  }
  if (isLoading || !ready || me === undefined) {
    return (
      <div className="min-h-dvh">
        <Loading label={t.preparing} />
      </div>
    )
  }
  if (me === null) return <Loading label={c.loading} />

  if (!me.profile || me.profile.onboardingStep !== 'done') {
    return <Onboarding profile={me.profile} username={me.username} />
  }

  return (
    <AppProvider profile={me.profile} today={me.today} username={me.username}>
      <Shell />
    </AppProvider>
  )
}

function Shell() {
  const { openTransaction, openChat, username } = useApp()
  const { signOut } = useClerk()
  const { user } = useUser()
  const navigate = useNavigate()
  const pathname = useRouterState({ select: (st) => st.location.pathname })
  const isActive = (to: string) =>
    to === '/' ? pathname === '/' : pathname.startsWith(to)
  const lang = useLanguage()
  const changeLanguage = useChangeLanguage()
  const t = useT(messages)
  const c = useT(common)
  const name = user?.fullName || username || t.yourAccount

  const [collapsed, setCollapsed] = useSidebarCollapsed()
  const toggleLabel = collapsed ? t.expandNav : t.collapseNav

  const navLink = (to: string, label: string, Icon: typeof Home) => (
    <Link
      key={to}
      to={to}
      aria-current={isActive(to) ? 'page' : undefined}
      className={cx(
        'group relative flex min-h-10 shrink-0 items-center rounded-xl py-2 text-[14px] font-medium transition-colors',
        collapsed ? 'justify-center px-0' : 'gap-3 px-3',
        isActive(to)
          ? 'bg-brand-soft text-brand-strong font-semibold'
          : 'text-ink-soft hover:bg-paper hover:text-ink',
      )}
    >
      <Icon
        className={cx(
          'size-[19px] shrink-0',
          isActive(to) ? 'text-brand' : 'text-muted group-hover:text-ink-soft',
        )}
        strokeWidth={2}
        aria-hidden
      />
      <span className={collapsed ? 'sr-only' : 'truncate'}>{label}</span>
      <RailTip show={collapsed}>{label}</RailTip>
    </Link>
  )

  return (
    <div
      className={cx(
        'min-h-dvh lg:grid lg:transition-[grid-template-columns] lg:duration-200 lg:ease-out motion-reduce:transition-none',
        collapsed
          ? 'lg:grid-cols-[76px_minmax(0,1fr)]'
          : 'lg:grid-cols-[248px_minmax(0,1fr)]',
      )}
    >
      <a
        href="#contenido"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-ink focus:px-3 focus:py-2 focus:text-white"
      >
        {t.skipToContent}
      </a>

      {/* Desktop sidebar: full labels, or a compact icon rail. */}
      <aside
        className={cx(
          'sticky top-0 z-30 hidden h-dvh min-h-0 flex-col border-r border-line bg-surface py-5 lg:flex',
          // The rail is short enough not to scroll; staying visible lets tooltips overflow it.
          collapsed
            ? 'items-center px-3'
            : 'scrollbar-none overflow-y-auto overflow-x-hidden px-4',
        )}
      >
        <div
          className={cx(
            'mb-5 flex shrink-0 items-center',
            collapsed ? 'flex-col gap-3' : 'min-w-0 justify-between gap-1 pl-1',
          )}
        >
          <Link
            to="/"
            className="min-w-0 [&_.display]:text-[17px]"
            aria-label={t.homeLink}
          >
            <Logo compact={collapsed} />
          </Link>
          <button
            type="button"
            onClick={() => setCollapsed((v) => !v)}
            aria-label={toggleLabel}
            aria-expanded={!collapsed}
            aria-keyshortcuts="Control+B Meta+B"
            className="group relative flex size-8 shrink-0 items-center justify-center rounded-lg text-muted transition-colors hover:bg-paper hover:text-ink"
          >
            {collapsed ? (
              <PanelLeftOpen className="size-[18px]" aria-hidden />
            ) : (
              <PanelLeftClose className="size-[18px]" aria-hidden />
            )}
            <RailTip show={collapsed}>{toggleLabel}</RailTip>
          </button>
        </div>
        <button
          type="button"
          onClick={() => openTransaction()}
          aria-label={collapsed ? t.newTransaction : undefined}
          className={cx(
            'group relative mb-5 flex shrink-0 items-center justify-center rounded-xl bg-forest font-semibold text-white transition-colors hover:bg-forest-2',
            collapsed ? 'size-11' : 'gap-2 px-4 py-2.5 text-[15px]',
          )}
        >
          <Plus className="size-[18px]" strokeWidth={2.25} aria-hidden />
          {collapsed ? null : t.newTransaction}
          <RailTip show={collapsed}>{t.newTransaction}</RailTip>
        </button>
        <nav
          aria-label={t.mainNav}
          className={cx('flex flex-col gap-4', collapsed && 'w-full')}
        >
          <div className="flex flex-col gap-1">
            {NAV_MONEY.map((n) => navLink(n.to, t.nav[n.key], n.icon))}
          </div>
          <div className="flex flex-col gap-1">
            {collapsed ? (
              <hr className="mx-2 mb-2 border-line" />
            ) : (
              <p className="px-3 pb-1 text-[13px] font-medium text-muted">
                {t.plan}
              </p>
            )}
            {NAV_PLAN.map((n) => navLink(n.to, t.nav[n.key], n.icon))}
          </div>
        </nav>
        <div className={cx('mt-auto pt-4', collapsed && 'w-full')}>
          <button
            type="button"
            onClick={() => openChat()}
            data-chat-launcher
            aria-haspopup="dialog"
            aria-label={collapsed ? t.assistantShort : undefined}
            className={cx(
              'group relative mb-3 flex min-h-10 w-full items-center rounded-xl border border-line bg-paper py-2 text-sm font-semibold text-ink transition-colors hover:bg-brand-soft',
              collapsed ? 'justify-center' : 'gap-3 px-3',
            )}
          >
            <Sparkles className="size-[18px] shrink-0 text-brand" aria-hidden />
            {collapsed ? null : t.assistantShort}
            <RailTip show={collapsed}>{t.assistantShort}</RailTip>
          </button>
          <div
            className={cx(
              'border-t border-line pt-3',
              collapsed && 'flex justify-center',
            )}
          >
            {collapsed ? (
              <button
                type="button"
                onClick={() => changeLanguage(lang === 'es' ? 'en' : 'es')}
                aria-label={lang === 'es' ? 'English' : 'Español'}
                className="group relative mb-3 flex size-10 items-center justify-center rounded-lg text-[12px] font-bold uppercase tracking-wide text-ink-soft ring-1 ring-line transition-colors hover:bg-paper hover:text-ink"
              >
                {lang}
                <RailTip show>{lang === 'es' ? 'English' : 'Español'}</RailTip>
              </button>
            ) : (
              <LanguageSwitch className="mb-3 self-start" />
            )}
          </div>
        </div>
        {collapsed ? (
          <div className="flex flex-col items-center gap-2 pt-1">
            <Link
              to="/ajustes"
              aria-label={`${name}, ${t.settings}`}
              className="group relative rounded-full"
            >
              <Avatar name={name} src={user?.imageUrl} size="md" />
              <RailTip show>{t.settings}</RailTip>
            </Link>
            <button
              type="button"
              onClick={() => void signOut()}
              className="group relative rounded-xl p-2 text-muted hover:bg-paper hover:text-ink"
              aria-label={t.signOut}
            >
              <LogOut className="size-[18px]" aria-hidden />
              <RailTip show>{t.signOut}</RailTip>
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-3 rounded-2xl px-1 py-1">
            <Avatar name={name} src={user?.imageUrl} size="md" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[14px] font-semibold text-ink">
                {name}
              </p>
              <Link
                to="/ajustes"
                className="text-[13px] text-muted hover:text-ink hover:underline"
              >
                {t.settings}
              </Link>
            </div>
            <button
              type="button"
              onClick={() => void signOut()}
              className="rounded-xl p-2 text-muted hover:bg-paper hover:text-ink"
              aria-label={t.signOut}
              title={t.signOut}
            >
              <LogOut className="size-[18px]" aria-hidden />
            </button>
          </div>
        )}
      </aside>

      {/* Mobile top bar */}
      <header className="sticky top-0 z-30 flex items-center justify-between bg-paper/90 px-4 pb-2 pt-[calc(0.75rem+env(safe-area-inset-top))] backdrop-blur-md lg:hidden">
        <Link to="/" aria-label={t.homeLink}>
          <Logo />
        </Link>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => openChat()}
            data-chat-launcher
            className="flex items-center gap-1.5 rounded-full bg-surface px-3 py-2 text-[13px] font-semibold text-ink ring-1 ring-line"
            aria-haspopup="dialog"
          >
            <Sparkles className="size-4 text-sun-ink" aria-hidden />{' '}
            {t.assistantShort}
          </button>
          <DropdownMenu
            iconOnly
            className="!p-0.5"
            label={c.moreOptions}
            icon={<Avatar name={name} src={user?.imageUrl} size="sm" />}
            items={[
              {
                label: t.nav.investment,
                icon: <LineChart className="size-4" />,
                onSelect: () => void navigate({ to: '/inversion' }),
              },
              {
                label: t.nav.notes,
                icon: <NotebookPen className="size-4" />,
                onSelect: () => void navigate({ to: '/notas' }),
              },
              {
                label: t.nav.assistant,
                icon: <Bot className="size-4" />,
                onSelect: () => void navigate({ to: '/asistente' }),
              },
              {
                label: lang === 'es' ? 'English' : 'Español',
                icon: <Languages className="size-4" />,
                onSelect: () => changeLanguage(lang === 'es' ? 'en' : 'es'),
                separatorBefore: true,
              },
              {
                label: t.settings,
                icon: <Settings className="size-4" />,
                onSelect: () => void navigate({ to: '/ajustes' }),
              },
              {
                label: t.signOut,
                icon: <LogOut className="size-4" />,
                onSelect: () => void signOut(),
                destructive: true,
              },
            ]}
          />
        </div>
      </header>

      <main
        id="contenido"
        className="mx-auto min-w-0 w-full max-w-[1360px] px-4 pb-32 pt-5 sm:px-6 lg:px-8 lg:pb-12 lg:pt-8 xl:px-10"
      >
        <Outlet />
      </main>

      {/* Mobile tab bar with the add button raised in the middle */}
      <nav
        aria-label={t.mainNav}
        className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden"
      >
        <div className="mx-auto grid max-w-md grid-cols-5 items-end">
          {NAV_MONEY.slice(0, 2).map((n) => (
            <TabLink
              key={n.to}
              to={n.to}
              label={t.nav[n.key]}
              Icon={n.icon}
              active={isActive(n.to)}
            />
          ))}
          <div className="flex justify-center">
            <button
              type="button"
              onClick={() => openTransaction()}
              className="-mt-6 mb-2 flex size-[58px] items-center justify-center rounded-full bg-forest text-white shadow-[0_8px_20px_-6px_rgb(6_61_46/0.55)] ring-4 ring-paper transition-transform active:scale-95"
              aria-label={t.newTransaction}
            >
              <Plus className="size-7" strokeWidth={2.25} />
            </button>
          </div>
          {NAV_MONEY.slice(2).map((n) => (
            <TabLink
              key={n.to}
              to={n.to}
              label={t.nav[n.key]}
              Icon={n.icon}
              active={isActive(n.to)}
            />
          ))}
        </div>
      </nav>

      <FloatingChat />
      <TransactionDialog />
    </div>
  )
}

function TabLink({
  to,
  label,
  Icon,
  active,
}: {
  to: string
  label: string
  Icon: typeof Home
  active: boolean
}) {
  return (
    <Link
      to={to}
      aria-current={active ? 'page' : undefined}
      className={cx(
        'flex flex-col items-center gap-1 px-1 pb-2.5 pt-2.5 text-[11px] font-medium leading-tight',
        active ? 'text-ink' : 'text-muted',
      )}
    >
      <span
        className={cx(
          'flex h-7 w-12 items-center justify-center rounded-full transition-colors',
          active && 'bg-brand-soft text-brand-strong',
        )}
      >
        <Icon
          className="size-[20px]"
          strokeWidth={active ? 2.25 : 2}
          aria-hidden
        />
      </span>
      <span className="max-w-full truncate">{label}</span>
    </Link>
  )
}
