import { createFileRoute } from '@tanstack/react-router'
import { pageHead } from '~/i18n'
import { SettingsPage } from '~/features/settings/SettingsPage'

export const Route = createFileRoute('/_app/ajustes')({
  head: pageHead('settings'),
  component: SettingsPage,
})
