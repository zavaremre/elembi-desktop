import { resolve } from 'node:path'
import { defineConfig } from 'vitest/config'

/* The renderer's aliases, so its hooks can be tested; a renderer test opts into jsdom with a file comment. */
export default defineConfig({
  resolve: {
    alias: {
      '@': resolve('src/renderer/src'),
      '@shared': resolve('src/shared')
    }
  }
})
