import { Link, getRouteApi } from '@tanstack/react-router'
import { useState } from 'react'
import { MessageSquarePlus, MessagesSquare, NotebookPen } from 'lucide-react'
import {
  Conversation,
  ModelsInUse,
  NewConversation,
  ThreadList,
} from '~/features/assistant/Chat'
import { Button, Dialog, PageHeader, linkClass } from '~/components/ui'
import { useT } from '~/i18n'
import { messages } from './messages'

const route = getRouteApi('/_app/asistente')

export function AssistantPage() {
  const { hilo } = route.useSearch()
  const navigate = route.useNavigate()
  const [showThreads, setShowThreads] = useState(false)
  const t = useT(messages).page
  const open = (threadId?: string) => {
    setShowThreads(false)
    void navigate({ search: { hilo: threadId } })
  }

  return (
    // Fills the viewport under the page header: phones leave room for the top and tab bars.
    <div className="flex h-[calc(100dvh-13rem)] min-h-[540px] flex-col lg:h-[calc(100dvh-6rem)]">
      <PageHeader
        title={t.title}
        subtitle={t.subtitle}
        action={
          <>
            <ModelsInUse />
            <Link
              to="/notas"
              className={`${linkClass} hidden items-center gap-1.5 text-sm sm:inline-flex`}
            >
              <NotebookPen className="size-4" aria-hidden /> {t.notes}
            </Link>
            <Button
              size="sm"
              className="lg:hidden"
              onClick={() => setShowThreads(true)}
            >
              <MessagesSquare className="size-4" aria-hidden />{' '}
              {t.conversations}
            </Button>
            {hilo ? (
              <Button size="sm" onClick={() => open(undefined)}>
                <MessageSquarePlus className="size-4" aria-hidden /> {t.new}
              </Button>
            ) : null}
          </>
        }
      />
      <Dialog
        open={showThreads}
        onClose={() => setShowThreads(false)}
        title={t.conversations}
      >
        <div className="max-h-[60dvh]">
          <ThreadList current={hilo} onOpen={open} />
        </div>
      </Dialog>
      <div className="flex min-h-0 flex-1 gap-5">
        <aside
          className="hidden w-72 shrink-0 lg:flex lg:flex-col"
          aria-label={t.conversations}
        >
          <ThreadList current={hilo} onOpen={open} />
        </aside>
        <section
          className="flex min-w-0 flex-1 flex-col"
          aria-label={t.chatAria}
        >
          {hilo ? (
            <Conversation
              key={hilo}
              threadId={hilo}
              onReset={() => open(undefined)}
            />
          ) : (
            <NewConversation onCreated={(id) => open(id)} />
          )}
        </section>
      </div>
    </div>
  )
}
