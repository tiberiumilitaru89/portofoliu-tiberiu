// @ts-check
/**
 * Generează cartea de vizită din sursele site-ului: PDF vectorial print-ready (2 pagini, 89 × 59 mm cu bleed),
 * PNG 300 DPI față/verso și ghidul de tipar A4. Rulare: `npm run card -- <director-ieșire>`
 * (implicit `build/card/out/`, ignorat de git). Folosește Chrome/Edge headless local, fără dependențe npm.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { findBrowser, printPdf, screenshotPng } from '../headless-browser.js';
import { renderGuideHtml } from './card-guide.js';
import { buildCardModel } from './card-model.js';
import { HEIGHT, WIDTH, renderBackSvg, renderFrontSvg } from './card-svg.js';

const CARD_DIR = path.dirname(fileURLToPath(import.meta.url));

export const CARD_FILES = Object.freeze({
  pdf: 'Carte_Vizita_Militaru_Tiberiu_PRINT_READY.pdf',
  front: 'carte-vizita-militaru-tiberiu-FATA-300DPI.png',
  back: 'carte-vizita-militaru-tiberiu-VERSO-300DPI.png',
  guide: 'Ghid_Imprimare_Carti_Vizita_Tiberiu_Militaru.pdf'
});

/** @param {string} body @param {string} css */
const page = (body, css) => `<!DOCTYPE html><html lang="ro"><head><meta charset="utf-8"><title>Carte de vizită</title>
<style>*{margin:0;padding:0}html,body{background:#02040a;-webkit-print-color-adjust:exact;print-color-adjust:exact}${css}</style>
</head><body>${body}</body></html>`;

const outDir = path.resolve(process.argv[2] ?? path.join(CARD_DIR, 'out'));
fs.mkdirSync(outDir, { recursive: true });

const model = buildCardModel();
const front = renderFrontSvg(model);
const back = renderBackSvg(model);
const workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'card-build-'));
try {
  const browser = findBrowser();
  /** @param {string} name @param {string} html */
  const writeHtml = (name, html) => { const p = path.join(workDir, name); fs.writeFileSync(p, html, 'utf8'); return p; };

  for (const [side, svgMarkup] of /** @type {const} */ ([['front', front], ['back', back]])) {
    const html = writeHtml(`${side}.html`, page(svgMarkup, `svg{display:block;width:${WIDTH}px;height:${HEIGHT}px}`));
    screenshotPng(browser, html, path.join(outDir, CARD_FILES[side]), path.join(workDir, `p-${side}`), WIDTH, HEIGHT);
  }

  const printCss = '@page{size:89mm 59mm;margin:0}.sheet{width:89mm;height:59mm;overflow:hidden;break-after:page}'
    + '.sheet:last-child{break-after:auto}.sheet svg{display:block;width:89mm;height:59mm}';
  const cardHtml = writeHtml('card.html', page(`<div class="sheet">${front}</div><div class="sheet">${back}</div>`, printCss));
  printPdf(browser, cardHtml, path.join(outDir, CARD_FILES.pdf), path.join(workDir, 'p-pdf'));

  const date = new Intl.DateTimeFormat('ro-RO', { day: '2-digit', month: 'long', year: 'numeric' }).format(new Date());
  const guideHtml = writeHtml('guide.html', renderGuideHtml({ name: model.name, role: model.role, front, back, date }));
  printPdf(browser, guideHtml, path.join(outDir, CARD_FILES.guide), path.join(workDir, 'p-guide'));

  for (const file of Object.values(CARD_FILES)) {
    process.stdout.write(`${file}: ${fs.statSync(path.join(outDir, file)).size} B\n`);
  }
} finally {
  fs.rmSync(workDir, { recursive: true, force: true });
}
