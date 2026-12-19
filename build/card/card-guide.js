// @ts-check
/**
 * Ghidul de tipar (A4) pentru cartea de vizită: previzualizare, specificații și textul de cerere de ofertă.
 * Fără prețuri sau tipografii recomandate (nu sunt verificate).
 */
import { CONTACT } from '../../src/data/site-facts.js';

/** @param {string} value */
const esc = (value) => value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const SPECS = [
  ['Format finit (tăiat)', '85 × 55 mm, față-verso color (4+4)'],
  ['Format brut (cu bleed)', '89 × 59 mm (2 mm pe fiecare latură); PNG 1051 × 697 px la 300 DPI'],
  ['Zona de siguranță', '77 × 47 mm: textul și codul QR sunt în interiorul ei'],
  ['Carton', 'Cretat mat 350 g/mp (minim) sau 400 g/mp'],
  ['Finisare', 'Plastifiere mată sau soft-touch pe ambele fețe (fundal închis: protejează marginile și amprentele)'],
  ['Opțional', 'Lac UV selectiv pe teseract și pe nume'],
  ['Fișiere', 'PDF vectorial 2 pagini (89 × 59 mm) + PNG 300 DPI față și verso']
];

const REQUEST = `Bună ziua,
Doresc o ofertă de preț și termen pentru 100 buc. (opțional 200 buc.) cărți de vizită:
- Format finit 85 × 55 mm, față-verso color
- Carton cretat mat 350 g sau 400 g
- Plastifiere soft-touch (sau mată) pe ambele fețe
- Fișiere gata de tipar: PDF 89 × 59 mm (bleed 2 mm inclus) și PNG 300 DPI
Mulțumesc!`;

/**
 * @param {{ name: string, role: string, front: string, back: string, date: string }} input
 * `front`/`back` sunt SVG-urile fețelor (generate local, de încredere).
 */
export function renderGuideHtml({ name, role, front, back, date }) {
  const rows = SPECS.map(([k, v]) => `<tr><th>${esc(k)}</th><td>${esc(v)}</td></tr>`).join('');
  return `<!DOCTYPE html>
<html lang="ro"><head><meta charset="utf-8"><title>Ghid tipar carte de vizită — ${esc(name)}</title>
<style>
  @page { size: A4; margin: 12mm 14mm; }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { font-family: 'Segoe UI', -apple-system, Roboto, Arial, sans-serif; color: #1e293b; font-size: 11pt; line-height: 1.4; }
  header { border-bottom: 2px solid #0284c7; padding-bottom: 6px; margin-bottom: 12px; display: flex; justify-content: space-between; align-items: flex-end; }
  h1 { font-size: 16pt; } .role { color: #0284c7; font-weight: 600; } .meta { font-size: 9pt; color: #64748b; text-align: right; }
  h2 { font-size: 11pt; text-transform: uppercase; border-left: 4px solid #0284c7; padding-left: 6px; margin: 14px 0 6px; }
  .preview { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
  .preview figure { border: 1px solid #cbd5e1; border-radius: 6px; padding: 6px; text-align: center; font-size: 9pt; color: #475569; }
  .preview svg { width: 100%; height: auto; display: block; border-radius: 3px; margin-bottom: 4px; }
  table { width: 100%; border-collapse: collapse; font-size: 10pt; }
  th, td { border: 1px solid #e2e8f0; padding: 4px 8px; text-align: left; vertical-align: top; }
  th { background: #f1f5f9; width: 28%; }
  pre { font-family: inherit; white-space: pre-wrap; background: #f0fdf4; border-left: 4px solid #16a34a; padding: 8px 10px; font-size: 10pt; }
  footer { margin-top: 14px; border-top: 1px solid #e2e8f0; padding-top: 6px; font-size: 9pt; color: #94a3b8; }
  * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
</style></head><body>
<header><div><h1>${esc(name)}</h1><div class="role">${esc(role)}</div></div>
<div class="meta">Ghid de tipar carte de vizită<br>${esc(date)}</div></header>
<h2>1. Machetă</h2>
<div class="preview"><figure>${front}<figcaption>Față</figcaption></figure><figure>${back}<figcaption>Verso (QR către site)</figcaption></figure></div>
<h2>2. Specificații pentru tipografie</h2>
<table>${rows}</table>
<h2>3. Text pentru cererea de ofertă</h2>
<pre>${esc(REQUEST)}</pre>
<footer>${esc(name)} · ${esc(CONTACT.phoneDisplay)} · ${esc(CONTACT.email)}</footer>
</body></html>`;
}
