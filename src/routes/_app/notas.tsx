import { createFileRoute } from '@tanstack/react-router'
import { pageHead } from '~/i18n'
import { NotesPage } from '~/features/notes/NotesPage'

export const Route = createFileRoute('/_app/notas')({
  head: pageHead('notes'),
  validateSearch: (s: Record<string, unknown>): { nota?: string } => ({
    nota: typeof s.nota === 'string' ? s.nota : undefined,
  }),
  component: NotesPage,
})
