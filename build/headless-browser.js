// @ts-check
/**
 * Chrome/Edge headless instalat local, pentru PDF-uri și capturi din HTML generat local (fără dependențe npm).
 * Calea browserului se poate da prin CHROME_PATH. Fiecare apel primește un profil temporar propriu.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';

const BROWSER_CANDIDATES = [
  process.env.CHROME_PATH,
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium'
].filter(Boolean);

/** @returns {string} */
export function findBrowser() {
  const found = BROWSER_CANDIDATES.find((candidate) => candidate && fs.existsSync(candidate));
  if (!found) throw new Error('Nu am găsit Chrome/Edge. Setează CHROME_PATH către executabil.');
  return /** @type {string} */ (found);
}

/** @param {string} profileDir */
const baseArgs = (profileDir) => [
  '--headless=new',
  '--disable-gpu',
  '--disable-extensions',
  '--no-first-run',
  '--no-default-browser-check',
  `--user-data-dir=${profileDir}`
];

/**
 * @param {string} browser @param {string} htmlPath @param {string} pdfPath @param {string} profileDir
 * @param {{ outline?: boolean }} [options]
 */
export function printPdf(browser, htmlPath, pdfPath, profileDir, { outline = false } = {}) {
  execFileSync(browser, [
    ...baseArgs(profileDir),
    '--no-pdf-header-footer',
    ...(outline ? ['--generate-pdf-document-outline'] : []),
    `--print-to-pdf=${pdfPath}`,
    pathToFileURL(htmlPath).href
  ], { stdio: 'pipe', timeout: 60_000 });
}

/**
 * Captură PNG la dimensiunea exactă a ferestrei (scară 1:1).
 * @param {string} browser @param {string} htmlPath @param {string} pngPath @param {string} profileDir
 * @param {number} width @param {number} height
 */
export function screenshotPng(browser, htmlPath, pngPath, profileDir, width, height) {
  execFileSync(browser, [
    ...baseArgs(profileDir),
    '--hide-scrollbars',
    '--force-device-scale-factor=1',
    `--window-size=${width},${height}`,
    `--screenshot=${pngPath}`,
    pathToFileURL(htmlPath).href
  ], { stdio: 'pipe', timeout: 60_000 });
}
