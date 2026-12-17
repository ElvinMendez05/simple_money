import { tanstackStart } from '@tanstack/react-start/plugin/vite'
import { defineConfig } from 'vite'
import tsConfigPaths from 'vite-tsconfig-paths'
import tailwindcss from '@tailwindcss/vite'
import viteReact from '@vitejs/plugin-react'
import type { Plugin as PostcssPlugin } from 'postcss'

/**
 * Arc UI components ship unlayered CSS modules. Wrapping them in the `arc`
 * cascade layer (ordered in src/styles/app.css between Tailwind's base and
 * utilities) lets Tailwind utilities such as `hidden` or `w-full` still win,
 * while Tailwind's preflight can't undo Arc's component styles.
 */
// Keep in sync with the @layer statement at the top of src/styles/app.css.
const LAYER_ORDER = 'properties, arc-tokens, theme, base, arc, components, utilities'

const arcLayer: PostcssPlugin = {
  postcssPlugin: 'arc-layer',
  Once(root, { AtRule }) {
    const file = root.source?.input.file ?? ''
    if (!/[\\/]components[\\/]arc[\\/].+\.module\.css$/.test(file)) return
    // Declare the full order first so it holds no matter which stylesheet loads first.
    const order = new AtRule({ name: 'layer', params: LAYER_ORDER })
    const layer = new AtRule({ name: 'layer', params: 'arc' })
    layer.append(root.nodes)
    root.append(order, layer)
  },
}

export default defineConfig({
  server: {
    port: 3000,
  },
  css: {
    postcss: { plugins: [arcLayer] },
  },
  plugins: [
    tailwindcss(),
    tsConfigPaths({
      projects: ['./tsconfig.json'],
    }),
    tanstackStart(),
    viteReact(),
  ],
})
