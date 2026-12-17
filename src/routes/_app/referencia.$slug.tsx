import { createFileRoute } from '@tanstack/react-router'
import { pageHead } from '~/i18n'
import { ReferencePage } from '~/features/reference/ReferencePage'

export const Route = createFileRoute('/_app/referencia/$slug')({
  head: pageHead('reference'),
  component: ReferencePage,
})
