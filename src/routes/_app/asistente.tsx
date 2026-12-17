import { createFileRoute } from '@tanstack/react-router'
import { pageHead } from '~/i18n'
import { AssistantPage } from '~/features/assistant/AssistantPage'

export const Route = createFileRoute('/_app/asistente')({
  head: pageHead('assistant'),
  validateSearch: (s: Record<string, unknown>): { hilo?: string } => ({
    hilo: typeof s.hilo === 'string' ? s.hilo : undefined,
  }),
  component: AssistantPage,
})
