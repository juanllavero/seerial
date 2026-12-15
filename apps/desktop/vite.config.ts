import { createReadStream, readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';
import tauriConfig from './src-tauri/tauri.conf.json';

const host = process.env.TAURI_DEV_HOST;

/**
 * Serves the dictionary of kuromoji (what turns kanji into romaji) at /dict/ and copies it to the
 * build, without having it in the repository.
 */
function kuromojiDictionary(): Plugin {
  const fromApp = createRequire(import.meta.url);
  // kuromoji is a dependency of the analyzer, not of the app
  const fromAnalyzer = createRequire(fromApp.resolve('kuroshiro-analyzer-kuromoji/package.json'));
  const dictionaryDir = path.join(
    path.dirname(fromAnalyzer.resolve('kuromoji/package.json')),
    'dict',
  );

  return {
    name: 'kuromoji-dictionary',
    configureServer(server) {
      server.middlewares.use('/dict', (request, response, next) => {
        const name = path.basename((request.url ?? '').split('?')[0]);
        if (!name.endsWith('.dat.gz')) return next();
        // Raw bytes: kuromoji inflates them itself, so they must not be marked as compressed
        response.setHeader('Content-Type', 'application/octet-stream');
        createReadStream(path.join(dictionaryDir, name)).pipe(response);
      });
    },
    generateBundle() {
      for (const name of readdirSync(dictionaryDir).filter((file) => file.endsWith('.dat.gz'))) {
        this.emitFile({
          type: 'asset',
          fileName: `dict/${name}`,
          source: readFileSync(path.join(dictionaryDir, name)),
        });
      }
    },
  };
}

// https://vitejs.dev/config/
export default defineConfig(async () => ({
  base: './',
  define: {
    // The release workflow writes the version of each build into tauri.conf.json
    __APP_VERSION__: JSON.stringify(tauriConfig.version),
  },
  plugins: [react(), tailwindcss(), kuromojiDictionary()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
      // kuromoji, which reads the dictionary of romaji, was made for node
      path: path.resolve(__dirname, './src/shared/utils/path-shim.ts'),
      'zlibjs/bin/gunzip.min.js': path.resolve(__dirname, './src/shared/utils/gunzip-shim.ts'),
    },
  },

  // Vite options tailored for Tauri development and only applied in `tauri dev` or `tauri build`
  //
  // 1. prevent vite from obscuring rust errors
  clearScreen: false,
  // 2. tauri expects a fixed port, fail if that port is not available
  server: {
    port: 1420,
    strictPort: true,
    host: host || false,
    hmr: host
      ? {
          protocol: 'ws',
          host,
          port: 1421,
        }
      : undefined,
    watch: {
      // 3. tell vite to ignore watching `src-tauri`
      ignored: ['**/src-tauri/**'],
    },
  },
}));
