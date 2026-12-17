import { env } from './_generated/server'
import type { AuthConfig } from 'convex/server'

/** Clerk issues the tokens; Convex verifies them against this issuer. */
export default {
  providers: [
    {
      // Clerk Frontend API URL, e.g. https://verb-noun-00.clerk.accounts.dev
      domain: env.CLERK_JWT_ISSUER_DOMAIN,
      applicationID: 'convex',
    },
  ],
} satisfies AuthConfig
