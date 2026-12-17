import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
} from 'react'
import { useMutation, useQuery } from 'convex/react'
import { formatMoney } from '@convex/lib/money'
import { errorMessage } from '~/components/states'
import { common, useT } from '~/i18n'
import {
  ToastStack,
  ToastStackProvider,
  useToastStack,
} from '~/components/arc/toast-stack/toast-stack'
import type { ReactNode } from 'react'
import type { FunctionReference } from 'convex/server'
import type { Doc, Id } from '@convex/_generated/dataModel'

export type Profile = Doc<'profiles'>

type AppCtx = {
  profile: Profile
  today: string
  username: string | null
  money: (
    minor: number,
    opts?: {
      signDisplay?: 'auto' | 'always' | 'exceptZero'
      compact?: boolean
      whole?: boolean
    },
  ) => string
  openTransaction: (opts?: {
    id?: Id<'transactions'>
    type?: 'income' | 'expense' | 'transfer'
  }) => void
  txDialog: {
    open: boolean
    id?: Id<'transactions'>
    type?: 'income' | 'expense' | 'transfer'
  }
  closeTransaction: () => void
  toast: (message: string, tone?: 'ok' | 'error') => void
  /** Floating assistant panel. `threadId` undefined = new conversation. */
  chat: { open: boolean; threadId?: string }
  openChat: (threadId?: string) => void
  setChatThread: (threadId?: string) => void
  closeChat: () => void
}

const Ctx = createContext<AppCtx | null>(null)

export function AppProvider(props: {
  profile: Profile
  today: string
  username: string | null
  children: ReactNode
}) {
  const c = useT(common)
  return (
    <ToastStackProvider duration={4200} limit={6}>
      <AppState {...props} />
      {/* Sits above the mobile tab bar; bottom-right on desktop. */}
      <ToastStack
        label={c.notifications}
        position="bottom-center"
        className="max-lg:!bottom-[calc(84px+env(safe-area-inset-bottom))] lg:!left-auto lg:!right-6 lg:!translate-x-0"
      />
    </ToastStackProvider>
  )
}

function AppState({
  profile,
  today,
  username,
  children,
}: {
  profile: Profile
  today: string
  username: string | null
  children: ReactNode
}) {
  const [txDialog, setTxDialog] = useState<AppCtx['txDialog']>({ open: false })
  const [chat, setChat] = useState<AppCtx['chat']>({ open: false })
  const openChat = useCallback(
    (threadId?: string) =>
      setChat((c) => ({ open: true, threadId: threadId ?? c.threadId })),
    [],
  )
  const setChatThread = useCallback(
    (threadId?: string) => setChat({ open: true, threadId }),
    [],
  )
  const closeChat = useCallback(
    () => setChat((c) => ({ ...c, open: false })),
    [],
  )
  // The store's toast function is stable, so depending on it keeps the context value steady.
  const { toast: pushToast } = useToastStack()
  const toast = useCallback(
    (message: string, tone: 'ok' | 'error' = 'ok') => {
      pushToast({
        type: tone === 'error' ? 'error' : 'success',
        title: message,
      })
    },
    [pushToast],
  )
  const value = useMemo<AppCtx>(
    () => ({
      profile,
      today,
      username,
      money: (minor, opts) =>
        formatMoney(minor, profile.currency, {
          locale: profile.locale,
          ...opts,
        }),
      openTransaction: (opts) => setTxDialog({ open: true, ...opts }),
      closeTransaction: () => setTxDialog({ open: false }),
      txDialog,
      toast,
      chat,
      openChat,
      setChatThread,
      closeChat,
    }),
    [
      profile,
      today,
      username,
      txDialog,
      toast,
      chat,
      openChat,
      setChatThread,
      closeChat,
    ],
  )
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

/** Like useApp, but returns null outside the signed-in shell (e.g. onboarding). */
export function useOptionalApp() {
  return useContext(Ctx)
}

export function useApp() {
  const v = useContext(Ctx)
  if (!v) throw new Error('useApp outside AppProvider')
  return v
}

/** Runs a mutation, surfacing server validation errors as toasts. */
export function useAction<TArgs extends Record<string, unknown>, TResult>(
  fn: FunctionReference<'mutation', 'public', TArgs, TResult>,
) {
  const mutate = useMutation(fn)
  const { toast } = useApp()
  const [pending, setPending] = useState(false)
  const run = useCallback(
    async (args: TArgs, success?: string): Promise<TResult | undefined> => {
      setPending(true)
      try {
        const r = await (mutate as unknown as (a: TArgs) => Promise<TResult>)(
          args,
        )
        if (success) toast(success)
        return r
      } catch (e) {
        toast(errorMessage(e), 'error')
        return undefined
      } finally {
        setPending(false)
      }
    },
    [mutate, toast],
  )
  /** Like run, but resolves to true on success and false on failure (for void mutations). */
  const attempt = useCallback(
    async (args: TArgs, success?: string): Promise<boolean> => {
      setPending(true)
      try {
        await (mutate as unknown as (a: TArgs) => Promise<TResult>)(args)
        if (success) toast(success)
        return true
      } catch (e) {
        toast(errorMessage(e), 'error')
        return false
      } finally {
        setPending(false)
      }
    },
    [mutate, toast],
  )
  return { run, attempt, pending }
}

export { useQuery }
