import { createFileRoute } from '@tanstack/react-router'
import { pageHead } from '~/i18n'
import { SignInPage } from '~/features/auth/SignInPage'

export const Route = createFileRoute('/entrar')({
  ssr: false,
  head: pageHead('signIn'),
  component: SignInPage,
})
