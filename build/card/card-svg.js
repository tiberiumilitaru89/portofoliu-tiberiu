// @ts-check
/**
 * Fețele cărții de vizită ca SVG vectorial 1051 × 697 (= 89 × 59 mm la 300 DPI, cu 2 mm bleed pe fiecare latură).
 * Zona de siguranță (77 × 47 mm) începe la ~71 px de margine; tot textul stă în ea. Textul rămâne vectorial în PDF.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const WIDTH = 1051;
export const HEIGHT = 697;

const ASSETS = path.join(path.dirname(fileURLToPath(import.meta.url)), 'assets');
const FONT = "'Segoe UI', -apple-system, BlinkMacSystemFont, Roboto, Arial, sans-serif";

/** @param {string} value */
const esc = (value) => value
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/**
 * Inserează un SVG local (asset de încredere din repo) ca `<svg>` imbricat, ca să rămână vectorial la tipar.
 * @param {string} file @param {number} x @param {number} y @param {number} size
 */
function inlineAsset(file, x, y, size) {
  const source = fs.readFileSync(path.join(ASSETS, file), 'utf8');
  const viewBox = /viewBox="([^"]+)"/.exec(source)?.[1];
  const inner = source.slice(source.indexOf('>', source.indexOf('<svg')) + 1, source.lastIndexOf('</svg>'));
  if (!viewBox || !inner) throw new Error(`Asset SVG invalid: ${file}`);
  // `fill="none"` ca la rădăcina originală a teseractului (altfel poligoanele se umplu cu negru); QR-ul are fill explicit.
  return `<svg x="${x}" y="${y}" width="${size}" height="${size}" viewBox="${viewBox}" fill="none">${inner}</svg>`;
}

/** Rețeaua de noduri din fundal: PRNG determinist (doar decor, nu securitate), aceeași compoziție la fiecare rulare. */
function neuralBackground(seedValue, count) {
  let seed = seedValue;
  const random = () => { const x = Math.sin(seed++) * 10000; return x - Math.floor(x); };
  const colors = ['#00f0ff', '#38bdf8', '#818cf8', '#a855f7'];
  const nodes = Array.from({ length: count }, () => ({
    x: Math.floor(random() * WIDTH),
    y: Math.floor(random() * HEIGHT),
    r: 2 + random() * 3,
    color: colors[Math.floor(random() * colors.length)]
  }));
  const maxDist = 175;
  let lines = '';
  for (let i = 0; i < nodes.length; i++) {
    for (let j = i + 1; j < nodes.length; j++) {
      const dist = Math.hypot(nodes[i].x - nodes[j].x, nodes[i].y - nodes[j].y);
      if (dist < maxDist) {
        const opacity = ((1 - dist / maxDist) * 0.42).toFixed(2);
        lines += `<line x1="${nodes[i].x}" y1="${nodes[i].y}" x2="${nodes[j].x}" y2="${nodes[j].y}" stroke="${nodes[i].color}" stroke-width="1.2" opacity="${opacity}"/>`;
      }
    }
  }
  const dots = nodes.map((n) => `<circle cx="${n.x}" cy="${n.y}" r="${(n.r * 4).toFixed(1)}" fill="${n.color}" opacity="0.25"/>`
    + `<circle cx="${n.x}" cy="${n.y}" r="${n.r.toFixed(1)}" fill="#ffffff"/>`
    + `<circle cx="${n.x}" cy="${n.y}" r="${(n.r * 1.5).toFixed(1)}" fill="none" stroke="${n.color}" stroke-width="1.2" opacity="0.8"/>`).join('');
  return `<defs>
    <radialGradient id="space" cx="50%" cy="50%" r="75%"><stop offset="0%" stop-color="#081026"/><stop offset="50%" stop-color="#040816"/><stop offset="100%" stop-color="#02040a"/></radialGradient>
    <radialGradient id="vignette" cx="50%" cy="50%" r="65%"><stop offset="0%" stop-color="#030712" stop-opacity="0"/><stop offset="100%" stop-color="#030712" stop-opacity="0.85"/></radialGradient>
  </defs>
  <rect width="${WIDTH}" height="${HEIGHT}" fill="url(#space)"/>${lines}${dots}<rect width="${WIDTH}" height="${HEIGHT}" fill="url(#vignette)"/>`;
}

/** @param {string} body */
const svg = (body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${WIDTH} ${HEIGHT}" width="${WIDTH}" height="${HEIGHT}" font-family="${esc(FONT)}">${body}</svg>`;

/** @param {import('./card-model.js').CardModel} model */
export function renderFrontSvg(model) {
  const pillars = model.pillars.map((p) => esc(p.toUpperCase())).join('<tspan fill="#a855f7">   •   </tspan>');
  return svg(`${neuralBackground(107, 44)}
  <g transform="translate(${WIDTH / 2}, 95)">
    <rect x="-235" y="-22" width="470" height="44" rx="22" fill="#00f0ff" fill-opacity="0.08" stroke="#00f0ff" stroke-width="1.8"/>
    <circle cx="-205" cy="0" r="5" fill="#00f0ff"/>
    <text x="12" y="6" text-anchor="middle" font-size="17" font-weight="700" fill="#00f0ff" letter-spacing="2.2">${esc(model.pill.toUpperCase())}</text>
  </g>
  ${inlineAsset('tesseract.svg', (WIDTH - 190) / 2, 165, 190)}
  <text x="${WIDTH / 2}" y="475" text-anchor="middle" font-size="46" font-weight="800" fill="#ffffff" letter-spacing="5">${esc(model.name.toUpperCase())}</text>
  <text x="${WIDTH / 2}" y="527" text-anchor="middle" font-size="25" font-weight="700" fill="#38bdf8" letter-spacing="2.6">${esc(model.role.toUpperCase())}</text>
  <text x="${WIDTH / 2}" y="577" text-anchor="middle" font-size="19" font-weight="600" fill="#94a3b8" letter-spacing="1.6" xml:space="preserve">${pillars}</text>`);
}

/** Pictogramele contactelor, desenate în pătratul de 46 × 46 px. */
const ICONS = {
  phone: '<path d="M15 15a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V29a2 2 0 01-2 2h-1C19.716 31 15 26.284 15 20.5V15z" stroke="#00f0ff" stroke-width="2" fill="none"/>',
  mail: '<path d="M15 17l8 5.5 8-5.5M16 30h14a2 2 0 002-2V18a2 2 0 00-2-2H16a2 2 0 00-2 2v10a2 2 0 002 2z" stroke="#00f0ff" stroke-width="2" fill="none"/>',
  web: '<circle cx="23" cy="23" r="8" stroke="#00f0ff" stroke-width="2" fill="none"/><path d="M15 23h16M23 15c2.5 3 2.5 13 0 16M23 15c-2.5 3-2.5 13 0 16" stroke="#00f0ff" stroke-width="1.5" fill="none"/>',
  linkedin: '<text x="23" y="30" text-anchor="middle" font-size="19" font-weight="800" fill="#00f0ff">in</text>'
};

/** @param {import('./card-model.js').CardModel} model */
export function renderBackSvg(model) {
  const contacts = model.contacts.map((c, i) => {
    const valueSize = c.value.length > 30 ? 21 : 24;
    return `<g transform="translate(75, ${200 + i * 90})">
      <rect width="46" height="46" rx="10" fill="#ffffff" fill-opacity="0.06" stroke="#00f0ff" stroke-opacity="0.4" stroke-width="1.2"/>${ICONS[c.icon]}
      <text x="65" y="18" font-size="15" font-weight="600" fill="#64748b" letter-spacing="1.2">${esc(c.label.toUpperCase())}</text>
      <text x="65" y="44" font-size="${valueSize}" font-weight="700" fill="#f8fafc" letter-spacing="0.6">${esc(c.value)}</text>
    </g>`;
  }).join('');
  return svg(`${neuralBackground(233, 36)}
  <text x="75" y="82" font-size="34" font-weight="800" fill="#ffffff" letter-spacing="2.5">${esc(model.name.toUpperCase())}</text>
  <text x="75" y="116" font-size="20" font-weight="600" fill="#00f0ff" letter-spacing="1.2">${esc(model.role)}</text>
  <g transform="translate(815, 60)">
    <rect width="170" height="34" rx="6" fill="#a855f7" fill-opacity="0.12" stroke="#a855f7" stroke-width="1.5"/>
    <text x="85" y="23" text-anchor="middle" font-family="Consolas, 'Courier New', monospace" font-size="14.5" font-weight="700" fill="#a855f7">${esc(model.tag)}</text>
  </g>
  <line x1="75" y1="140" x2="985" y2="140" stroke="#ffffff" stroke-opacity="0.15" stroke-width="1.5"/>
  ${contacts}
  ${inlineAsset('tesseract.svg', 600, 250, 110)}
  <rect x="730" y="200" width="220" height="220" rx="16" fill="#ffffff" stroke="#00f0ff" stroke-width="3"/>
  ${inlineAsset('qr-code.svg', 740, 210, 200)}
  <text x="840" y="455" text-anchor="middle" font-size="15" font-weight="700" fill="#38bdf8" letter-spacing="1.2">${esc(model.qrCaption.toUpperCase())}</text>`);
}
