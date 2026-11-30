// @ts-check
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import { EN_OUTPUT_FILE, renderPage } from './build/render-language.js';

const ROOT_DIR = path.dirname(fileURLToPath(import.meta.url));

/**
 * Generează din index.html (sursă unică) pagina română și pagina engleză prerandată (/en):
 * cardurile de proiect, JSON-LD, hreflang, canonical și tot textul tradus sunt HTML real, nu JS după încărcare.
 * @returns {import('vite').Plugin}
 */
function portfolioHtml() {
    return {
        name: 'portfolio-html',
        transformIndexHtml: {
            order: 'pre',
            handler(html) {
                return renderPage(html, 'ro');
            }
        },
        // index.html final (cu resursele cu hash) există pe disc abia după scrierea bundle-ului.
        writeBundle(options) {
            const outDir = options.dir ?? path.join(ROOT_DIR, 'dist');
            const indexPath = path.join(outDir, 'index.html');
            if (!fs.existsSync(indexPath)) {
                throw new Error('dist/index.html lipsește: nu se poate genera versiunea engleză.');
            }
            const source = fs.readFileSync(indexPath, 'utf8');
            fs.writeFileSync(path.join(outDir, EN_OUTPUT_FILE), renderPage(source, 'en'), 'utf8');
        },
        configureServer(server) {
            server.middlewares.use(async (req, res, next) => {
                const pathname = (req.url ?? '').split('?')[0];
                if (pathname !== '/en' && pathname !== '/en/') {
                    next();
                    return;
                }
                try {
                    const raw = fs.readFileSync(path.join(ROOT_DIR, 'index.html'), 'utf8');
                    const transformed = await server.transformIndexHtml('/', raw);
                    res.setHeader('Content-Type', 'text/html; charset=utf-8');
                    res.end(renderPage(transformed, 'en'));
                } catch (error) {
                    next(error);
                }
            });
        },
        configurePreviewServer(server) {
            server.middlewares.use((req, _res, next) => {
                const pathname = (req.url ?? '').split('?')[0];
                if (pathname === '/en' || pathname === '/en/') req.url = `/${EN_OUTPUT_FILE}`;
                next();
            });
        }
    };
}

export default defineConfig({
    plugins: [portfolioHtml()]
});
