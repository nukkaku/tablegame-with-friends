import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {fileURLToPath} from 'url';
import type { Plugin } from 'vite';
import {defineConfig} from 'vite';

const BASE_PATH = '/tablegame-with-friends/';

function blackjackPublicHtmlPlugin(rootDir: string, basePath: string): Plugin {
  const publicHtmlPath = path.resolve(rootDir, 'public/blackjack.html');
  let entryJsFile = '';
  const importedCssFiles = new Set<string>();
  const importedPreloadChunks = new Set<string>();
  const normalizedBase = basePath.endsWith('/') ? basePath : `${basePath}/`;

  return {
    name: 'blackjack-public-html',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const reqPath = (req.url || '').split('?')[0];
        if (reqPath !== '/blackjack.html') {
          next();
          return;
        }
        try {
          const rawHtml = fs.readFileSync(publicHtmlPath, 'utf8');
          const transformed = await server.transformIndexHtml(req.url || '/blackjack.html', rawHtml);
          res.statusCode = 200;
          res.setHeader('Content-Type', 'text/html; charset=utf-8');
          res.end(transformed);
        } catch (err) {
          next(err as Error);
        }
      });
    },
    writeBundle(_options, bundle) {
      entryJsFile = '';
      importedCssFiles.clear();
      importedPreloadChunks.clear();

      const collectChunkAssets = (fileName: string, visited = new Set<string>()) => {
        if (visited.has(fileName)) return;
        visited.add(fileName);
        const item = bundle[fileName];
        if (!item || item.type !== 'chunk') return;
        const cssSet = (item as { viteMetadata?: { importedCss?: Set<string> } }).viteMetadata?.importedCss;
        if (cssSet) {
          for (const cssFile of cssSet) importedCssFiles.add(cssFile);
        }
        for (const dep of item.imports) {
          importedPreloadChunks.add(dep);
          collectChunkAssets(dep, visited);
        }
      };

      for (const item of Object.values(bundle)) {
        if (item.type === 'chunk' && item.isEntry && item.name === 'blackjack') {
          entryJsFile = item.fileName;
          collectChunkAssets(item.fileName);
          break;
        }
      }
    },
    closeBundle(error?: Error) {
      if (error || !entryJsFile) return;
      const distBlackjackPath = path.resolve(rootDir, 'dist/blackjack.html');
      if (!fs.existsSync(distBlackjackPath)) return;
      const html = fs.readFileSync(distBlackjackPath, 'utf8');
      const tags = [
        ...Array.from(importedCssFiles).map(
          (href) => `<link rel="stylesheet" crossorigin href="${normalizedBase}${href}">`
        ),
        ...Array.from(importedPreloadChunks).map(
          (href) => `<link rel="modulepreload" crossorigin href="${normalizedBase}${href}">`
        ),
        `<script type="module" crossorigin src="${normalizedBase}${entryJsFile}"></script>`,
      ].join('\n    ');
      const updated = html.replace(/<script\s+type="module"\s+src="\/src\/main\.tsx"><\/script>/i, tags);
      fs.writeFileSync(distBlackjackPath, updated, 'utf8');
    },
  };
}

export default defineConfig(() => {
  const rootDir = import.meta.dirname ?? path.dirname(fileURLToPath(import.meta.url));
  const previewPort = Number(process.env.PORT) || 8080;

  return {
    base: BASE_PATH,
    plugins: [
      react(),
      tailwindcss(),
      blackjackPublicHtmlPlugin(rootDir, BASE_PATH),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(rootDir, 'dist');
          const srcAssets = path.resolve(rootDir, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(rootDir, '.'),
      },
    },
    build: {
      rollupOptions: {
        input: {
          main: path.resolve(rootDir, 'index.html'),
          blackjack: path.resolve(rootDir, 'src/main.tsx'),
        },
      },
    },
    server: {
      host: '0.0.0.0',
      port: 3000,
      allowedHosts: true as const,
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
    preview: {
      host: '0.0.0.0',
      port: previewPort,
      allowedHosts: true as const,
    },
  };
});