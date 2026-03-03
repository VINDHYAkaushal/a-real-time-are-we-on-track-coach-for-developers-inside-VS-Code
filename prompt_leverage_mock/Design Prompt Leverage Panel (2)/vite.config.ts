import { defineConfig } from 'vite'
import path from 'path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  // Webviews need relative asset paths.
  base: './',
  plugins: [
    // The React and Tailwind plugins are both required for Make, even if
    // Tailwind is not being actively used – do not remove them
    react(),
    tailwindcss(),
  ],
  resolve: {
    alias: {
      // Alias @ to the src directory
      '@': path.resolve(__dirname, './src'),
    },
  },

  // File types to support raw imports. Never add .css, .tsx, or .ts files to this.
  assetsInclude: ['**/*.svg', '**/*.csv'],

  build: {
    // Keep output deterministic so the VS Code extension can reference it.
    // (Chunk names may still vary, but the entry + css are stable.)
    rollupOptions: {
      output: {
        entryFileNames: 'assets/panel.js',
        chunkFileNames: 'assets/chunk-[name]-[hash].js',
        assetFileNames: (assetInfo) => {
          const name = String(assetInfo.name ?? '');
          if (name.endsWith('.css')) return 'assets/panel.css';
          return 'assets/[name]-[hash][extname]';
        },
      },
    },
  },
})
