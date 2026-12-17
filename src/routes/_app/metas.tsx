import { createFileRoute } from '@tanstack/react-router'
import { pageHead } from '~/i18n'
import { GoalsPage } from '~/features/goals/GoalsPage'

export const Route = createFileRoute('/_app/metas')({
  head: pageHead('goals'),
  validateSearch: (s: Record<string, unknown>): { meta?: string } => ({
    meta: typeof s.meta === 'string' ? s.meta : undefined,
  }),
  component: GoalsPage,
})
