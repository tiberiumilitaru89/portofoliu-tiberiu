// @ts-check
/**
 * Generează CV-urile PDF (public/CV-Militaru-Tiberiu.pdf și varianta EN) din sursele site-ului, cu Chrome/Edge
 * headless instalat local (fără dependențe npm). Rulare: `npm run cv`. Calea browserului se poate da prin CHROME_PATH.
 *
 * HTML-ul intermediar se scrie într-un director temporar propriu și se șterge la final; browserul rulează cu un
 * profil temporar, fără extensii și fără acces la rețea pentru pagină (CV-ul nu are resurse externe).
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { CV_FILES } from '../../src/data/site-facts.js';
import { buildCvModel } from './cv-model.js';
import { renderCvHtml } from './cv-template.js';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

const BROWSER_CANDIDATES = [
  process.env.CHROME_PATH,
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium'
].filter(Boolean);

function findBrowser() {
  const found = BROWSER_CANDIDATES.find((candidate) => candidate && fs.existsSync(candidate));
  if (!found) throw new Error('Nu am găsit Chrome/Edge. Setează CHROME_PATH către executabil.');
  return /** @type {string} */ (found);
}

/**
 * @param {string} browser
 * @param {string} htmlPath
 * @param {string} pdfPath
 * @param {string} profileDir
 */
function printPdf(browser, htmlPath, pdfPath, profileDir) {
  execFileSync(browser, [
    '--headless=new',
    '--disable-gpu',
    '--disable-extensions',
    '--no-first-run',
    '--no-default-browser-check',
    `--user-data-dir=${profileDir}`,
    '--no-pdf-header-footer',
    '--generate-pdf-document-outline',
    `--print-to-pdf=${pdfPath}`,
    pathToFileURL(htmlPath).href
  ], { stdio: 'pipe', timeout: 60_000 });
}

const workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cv-build-'));
try {
  const browser = findBrowser();
  for (const lang of /** @type {const} */ (['ro', 'en'])) {
    const htmlPath = path.join(workDir, `cv-${lang}.html`);
    const pdfPath = path.join(ROOT_DIR, 'public', CV_FILES[lang]);
    fs.writeFileSync(htmlPath, renderCvHtml(buildCvModel(lang)), 'utf8');
    printPdf(browser, htmlPath, pdfPath, path.join(workDir, `profile-${lang}`));
    const size = fs.statSync(pdfPath).size;
    process.stdout.write(`${CV_FILES[lang]}: ${size} B\n`);
  }
} finally {
  fs.rmSync(workDir, { recursive: true, force: true });
}
