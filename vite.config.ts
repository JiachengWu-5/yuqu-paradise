import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fieldNotes, noteStore } from './src/games/birds/fieldNotes';

const opening = JSON.stringify({ key: noteStore, notes: fieldNotes.map((note) => note[2]) });

export default defineConfig({
  base: './',
  plugins: [
    react(),
    {
      name: 'bird-loading-notes',
      // Android paints during WebView warmup. Both startup surfaces and
      // the offline handbook share the same numbered, reviewed notes.
      generateBundle() {
        this.emitFile({ type: 'asset', fileName: 'opening.json', source: opening });
      },
      transformIndexHtml: {
        order: 'pre',
        handler(html) {
          return html.replace('/* bird-loading-notes */ null', () =>
            opening.replaceAll('<', '\\u003c'),
          );
        },
      },
    },
  ],
  build: {
    outDir: 'dist',
    // The offline packer copies only assets belonging to active games.
    copyPublicDir: false,
    target: 'es2022',
    sourcemap: false,
  },
  server: {
    host: true,
    port: 5173,
  },
});
