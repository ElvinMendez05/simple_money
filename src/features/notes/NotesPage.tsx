import { Link, getRouteApi } from '@tanstack/react-router'
import { useAction as useConvexAction, useQuery } from 'convex/react'
import { useEffect, useId, useRef, useState } from 'react'
import { BookOpen, NotebookPen, Plus } from 'lucide-react'
import { api } from '@convex/_generated/api'
import { useAction, useApp } from '~/lib/app'
import { SkeletonRows, errorMessage } from '~/components/states'
import {
  ActionMenu,
  Badge,
  Button,
  Card,
  ConfirmMorph,
  Dialog,
  Field,
  Input,
  PageHeader,
  SearchBox,
  Section,
  Textarea,
  cx,
  linkClass,
} from '~/components/ui'
import { common, useFormat, useT } from '~/i18n'
import { messages } from './messages'
import type { KnowledgeHit } from '@convex/knowledge'
import type { Doc, Id } from '@convex/_generated/dataModel'

const route = getRouteApi('/_app/notas')

type Note = Doc<'planningNotes'>

/** The note's creation day as a YYYY-MM-DD string in local time. */
function isoDay(ms: number) {
  const d = new Date(ms)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export function NotesPage() {
  const notes = useQuery(api.notes.list, {})
  const refs = useQuery(api.reference.list, {})
  const { nota } = route.useSearch()
  const navigate = route.useNavigate()
  const [editing, setEditing] = useState<Note | 'new' | null>(null)
  const [deleting, setDeleting] = useState<Note | null>(null)
  const reindex = useAction(api.notes.reindex)
  const t = useT(messages)

  return (
    <>
      <PageHeader
        title={t.page.title}
        subtitle={t.page.subtitle}
        action={
          <Button variant="primary" onClick={() => setEditing('new')}>
            <Plus className="size-4" aria-hidden /> {t.page.newNote}
          </Button>
        }
      />
      <div className="grid gap-x-5 gap-y-10 lg:grid-cols-[1.55fr_1fr]">
        <Section id="notes-h" title={t.page.yourNotes}>
          {notes === undefined ? (
            <Card>
              <SkeletonRows rows={3} />
            </Card>
          ) : notes.length === 0 ? (
            <Card className="flex flex-col items-center gap-3 px-6 py-12 text-center">
              <span
                className="flex size-12 items-center justify-center rounded-full bg-brand-soft text-brand-strong"
                aria-hidden
              >
                <NotebookPen className="size-5" />
              </span>
              <p className="text-[15px] font-semibold text-ink">
                {t.page.emptyTitle}
              </p>
              <p className="max-w-sm text-sm text-muted">
                {t.page.emptyExample}
              </p>
              <Button variant="primary" onClick={() => setEditing('new')}>
                {t.page.emptyAction}
              </Button>
            </Card>
          ) : (
            <Card className="!p-2 sm:!p-2">
              <ul>
                {notes.map((n) => (
                  <NoteRow
                    key={n._id}
                    note={n}
                    selected={nota === n._id}
                    onEdit={() => setEditing(n)}
                    onDelete={() => setDeleting(n)}
                    onReindex={() =>
                      void reindex.attempt({ id: n._id }, t.page.reindexing)
                    }
                    onClear={() => void navigate({ search: {} })}
                  />
                ))}
              </ul>
            </Card>
          )}
        </Section>

        <div className="flex flex-col gap-10">
          <RetrievalTest />
          <Section id="refs-h" title={t.page.refsTitle}>
            <Card className="!p-2 sm:!p-2">
              <p className="px-4 pb-1 pt-3 text-[13px] text-muted">
                {t.page.refsHint}
              </p>
              {refs === undefined ? (
                <div className="p-4">
                  <SkeletonRows rows={3} />
                </div>
              ) : (
                <ul>
                  {refs.map((r) => (
                    <li key={r.slug}>
                      <Link
                        to="/referencia/$slug"
                        params={{ slug: r.slug }}
                        className="flex items-center gap-3 rounded-2xl px-4 py-3 text-[15px] font-medium text-ink transition-colors hover:bg-paper"
                      >
                        <span
                          className="flex size-9 shrink-0 items-center justify-center rounded-full bg-sun-soft text-sun-ink"
                          aria-hidden
                        >
                          <BookOpen className="size-4" />
                        </span>
                        <span className="min-w-0 truncate">{r.title}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </Section>
        </div>
      </div>
      <NoteDialog
        value={editing}
        onClose={() => setEditing(null)}
        onSaved={(id) => void navigate({ search: { nota: id } })}
      />
      <DeleteNoteDialog note={deleting} onClose={() => setDeleting(null)} />
    </>
  )
}

function RagStatus({ status }: { status: Note['ragStatus'] }) {
  const t = useT(messages)
  if (status === 'ready')
    return <span className="text-muted">{t.rag.ready}</span>
  if (status === 'error')
    return <span className="font-semibold text-danger">{t.rag.error}</span>
  return <span className="text-muted">{t.rag.pending}</span>
}

function NoteRow({
  note,
  selected,
  onEdit,
  onDelete,
  onReindex,
  onClear,
}: {
  note: Note
  selected: boolean
  onEdit: () => void
  onDelete: () => void
  onReindex: () => void
  onClear: () => void
}) {
  const { today } = useApp()
  const t = useT(messages)
  const c = useT(common)
  const { relativeDay } = useFormat()
  const ref = useRef<HTMLLIElement>(null)
  useEffect(() => {
    if (selected)
      ref.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }, [selected])
  return (
    <li ref={ref}>
      <article
        className={cx(
          'flex items-start gap-3 rounded-2xl px-3 py-3.5 transition-colors sm:px-4',
          selected ? 'bg-brand-soft/60 ring-1 ring-brand/30' : 'hover:bg-paper',
        )}
      >
        <span
          className="mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand-strong"
          aria-hidden
        >
          <NotebookPen className="size-[18px]" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="min-w-0 text-[15px] font-semibold text-ink">
              <button
                type="button"
                onClick={onEdit}
                className="text-left hover:underline underline-offset-4"
              >
                {note.title}
              </button>
            </h3>
            {selected ? <Badge tone="brand">{t.row.cited}</Badge> : null}
          </div>
          <p
            className={cx(
              'mt-1 whitespace-pre-wrap text-[14px] leading-relaxed text-ink-soft',
              !selected && 'line-clamp-2',
            )}
          >
            {note.body}
          </p>
          <p className="mt-1.5 text-[13px]">
            <span className="text-muted">
              {relativeDay(isoDay(note._creationTime), today)},{' '}
            </span>
            <RagStatus status={note.ragStatus} />
          </p>
          {note.ragStatus === 'error' ? (
            <button
              type="button"
              onClick={onReindex}
              className={cx(linkClass, 'mt-1 text-[13px]')}
            >
              {t.row.retry}
            </button>
          ) : null}
        </div>
        <ActionMenu
          label={t.row.options(note.title)}
          items={[
            { label: c.edit, onSelect: onEdit },
            ...(note.ragStatus === 'error'
              ? [{ label: t.row.retry, onSelect: onReindex }]
              : []),
            ...(selected
              ? [{ label: t.row.clearHighlight, onSelect: onClear }]
              : []),
            {
              label: c.delete,
              onSelect: onDelete,
              destructive: true,
              separatorBefore: true,
            },
          ]}
        />
      </article>
    </li>
  )
}

function NoteDialog({
  value,
  onClose,
  onSaved,
}: {
  value: Note | 'new' | null
  onClose: () => void
  onSaved: (id: Id<'planningNotes'>) => void
}) {
  const create = useAction(api.notes.create)
  const update = useAction(api.notes.update)
  const remove = useAction(api.notes.remove)
  const existing = value && value !== 'new' ? value : null
  const t = useT(messages)
  const c = useT(common)
  const uid = useId()
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  useEffect(() => {
    setTitle(existing?.title ?? '')
    setBody(existing?.body ?? '')
  }, [value])
  return (
    <Dialog
      open={value !== null}
      onClose={onClose}
      title={existing ? t.dialog.edit : t.dialog.create}
      wide
    >
      <form
        className="flex flex-col gap-4"
        onSubmit={async (e) => {
          e.preventDefault()
          if (existing) {
            if (
              await update.attempt(
                { id: existing._id, title, body },
                t.dialog.saved,
              )
            )
              onClose()
          } else {
            const id = await create.run({ title, body }, t.dialog.created)
            if (id) {
              onSaved(id)
              onClose()
            }
          }
        }}
      >
        <Field label={t.dialog.title} htmlFor={`${uid}-t`}>
          <Input
            id={`${uid}-t`}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
            maxLength={120}
          />
        </Field>
        <Field
          label={t.dialog.body}
          htmlFor={`${uid}-b`}
          hint={t.dialog.bodyHint}
        >
          <Textarea
            id={`${uid}-b`}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            required
            maxLength={20000}
            className="min-h-48"
          />
        </Field>
        <div className="flex flex-wrap items-center justify-between gap-2">
          {existing ? (
            <ConfirmMorph
              label={t.dialog.deleteNote}
              prompt={t.dialog.deletePrompt}
              onConfirm={async () => {
                if (
                  !(await remove.attempt(
                    { id: existing._id },
                    t.dialog.deleted,
                  ))
                )
                  throw new Error(t.dialog.deleteFailed)
                onClose()
              }}
            />
          ) : (
            <span />
          )}
          <div className="flex gap-2">
            <Button type="button" variant="ghost" onClick={onClose}>
              {c.cancel}
            </Button>
            <Button
              type="submit"
              variant="primary"
              loading={create.pending || update.pending}
            >
              {c.save}
            </Button>
          </div>
        </div>
      </form>
    </Dialog>
  )
}

function DeleteNoteDialog({
  note,
  onClose,
}: {
  note: Note | null
  onClose: () => void
}) {
  const remove = useAction(api.notes.remove)
  const t = useT(messages)
  const c = useT(common)
  return (
    <Dialog
      open={note !== null}
      onClose={onClose}
      title={t.remove.title}
      description={note ? t.remove.description(note.title) : undefined}
    >
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onClose}>
          {c.cancel}
        </Button>
        <Button
          type="button"
          variant="danger"
          loading={remove.pending}
          onClick={async () => {
            if (
              note &&
              (await remove.attempt({ id: note._id }, t.dialog.deleted))
            )
              onClose()
          }}
        >
          {t.remove.confirm}
        </Button>
      </div>
    </Dialog>
  )
}

function RetrievalTest() {
  const search = useConvexAction(api.notes.search)
  const [q, setQ] = useState('')
  const [hits, setHits] = useState<Array<KnowledgeHit> | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  const t = useT(messages)
  return (
    <Section id="rag-h" title={t.search.title}>
      <Card>
        <p className="mb-3 text-[13px] text-muted">{t.search.hint}</p>
        <form
          className="flex items-end gap-2"
          onSubmit={async (e) => {
            e.preventDefault()
            if (!q.trim()) return
            setPending(true)
            setError(null)
            try {
              setHits(await search({ query: q }))
            } catch (err) {
              setError(errorMessage(err))
            } finally {
              setPending(false)
            }
          }}
        >
          <SearchBox
            label={t.search.label}
            value={q}
            onChange={setQ}
            placeholder={t.search.placeholder}
            className="min-w-0 flex-1"
          />
          <Button type="submit" loading={pending}>
            {t.search.submit}
          </Button>
        </form>
        {error ? (
          <p className="mt-2 text-sm text-danger" role="alert">
            {error}
          </p>
        ) : null}
        {hits ? (
          hits.length === 0 ? (
            <p className="mt-4 text-sm text-muted">{t.search.empty}</p>
          ) : (
            <ul className="mt-4 divide-y divide-line">
              {hits.map((h, i) => (
                <li key={i} className="py-3 first:pt-0 last:pb-0">
                  <a href={h.href} className={cx(linkClass, 'text-[15px]')}>
                    {h.title}
                  </a>
                  <p className="text-[13px] text-muted">
                    {t.search.relevance(
                      t.search.source[h.sourceType],
                      h.score.toFixed(2),
                    )}
                  </p>
                  <p className="mt-1 line-clamp-3 text-sm text-ink-soft">
                    {h.text}
                  </p>
                </li>
              ))}
            </ul>
          )
        ) : null}
      </Card>
    </Section>
  )
}
