import { createFileRoute } from '@tanstack/react-router'
import { pageHead } from '~/i18n'
import { DashboardPage } from '~/features/dashboard/DashboardPage'

export const Route = createFileRoute('/_app/')({
  head: pageHead('dashboard'),
  component: DashboardPage,
})
