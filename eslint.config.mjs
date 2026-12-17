import { defineConfig, globalIgnores } from 'eslint/config'
import { tanstackConfig } from '@tanstack/eslint-config'
import convexPlugin from '@convex-dev/eslint-plugin'

export default defineConfig([
  ...tanstackConfig,
  ...convexPlugin.configs.recommended,
  // Arc UI components are vendored from uiarc.dev (shadcn registry) and keep upstream style.
  globalIgnores(['convex/_generated', 'src/components/arc']),
])
