// @ts-check
/**
 * Generează CV-urile PDF (public/CV-Militaru-Tiberiu.pdf și varianta EN) din sursele site-ului, cu Chrome/Edge
 * headless instalat local (fără dependențe npm). Rulare: `npm run cv`. Calea browserului se poate da prin CHROME_PATH.
 *
 * HTML-ul intermediar se scrie într-un director temporar propriu și se șterge la final; browserul rulează cu un
 * profil temporar, fără extensii și fără acces la rețea pentru pagină (CV-ul nu are resurse externe).
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { CV_FILES } from '../../src/data/site-facts.js';
import { findBrowser, printPdf } from '../headless-browser.js';
import { buildCvModel } from './cv-model.js';
import { renderCvHtml } from './cv-template.js';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

const workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cv-build-'));
try {
  const browser = findBrowser();
  for (const lang of /** @type {const} */ (['ro', 'en'])) {
    const htmlPath = path.join(workDir, `cv-${lang}.html`);
    const pdfPath = path.join(ROOT_DIR, 'public', CV_FILES[lang]);
    fs.writeFileSync(htmlPath, renderCvHtml(buildCvModel(lang)), 'utf8');
    printPdf(browser, htmlPath, pdfPath, path.join(workDir, `profile-${lang}`), { outline: true });
    const size = fs.statSync(pdfPath).size;
    process.stdout.write(`${CV_FILES[lang]}: ${size} B\n`);
  }
} finally {
  fs.rmSync(workDir, { recursive: true, force: true });
}
