// @ts-check
/**
 * Șablonul HTML al CV-ului (A4, gata de tipărit în PDF). Primește modelul din cv-model.js; tot textul este escapat.
 * Fără resurse externe (fonturi de sistem), ca generarea să nu depindă de rețea.
 */

/** @param {string} value */
const esc = (value) => String(value)
  .replaceAll('&', '&amp;')
  .replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;')
  .replaceAll('"', '&quot;');

const CSS = `
@page { size: A4; margin: 14mm 14mm 16mm; }
* { box-sizing: border-box; }
body { margin: 0; font-family: "Segoe UI", Arial, sans-serif; font-size: 9.6pt; line-height: 1.42; color: #1f2937; }
a { color: #0e7490; text-decoration: none; }
header { display: grid; grid-template-columns: 1fr auto; gap: 6mm; padding-bottom: 4mm; border-bottom: 2.2pt solid #0e7490; }
h1 { margin: 0; font-size: 21pt; letter-spacing: -0.2pt; color: #0f172a; }
.role { margin: 1mm 0 0; font-size: 11.5pt; font-weight: 600; color: #0e7490; }
.loc { margin: 1mm 0 0; color: #475569; }
.contact { list-style: none; margin: 0; padding: 0; text-align: right; font-size: 8.8pt; }
.contact b { color: #475569; font-weight: 600; }
h2 { margin: 5.5mm 0 2mm; font-size: 10.5pt; text-transform: uppercase; letter-spacing: 0.8pt; color: #0f172a; border-bottom: 0.6pt solid #cbd5e1; padding-bottom: 0.8mm; break-after: avoid; }
p { margin: 0 0 1.6mm; }
.grid2 { display: grid; grid-template-columns: 1fr 1fr; gap: 2mm 6mm; }
.item { break-inside: avoid; margin-bottom: 2.6mm; }
.item h3 { margin: 0; font-size: 10pt; color: #0f172a; }
.meta { display: flex; justify-content: space-between; gap: 4mm; color: #475569; font-size: 8.8pt; }
.meta .when { white-space: nowrap; font-weight: 600; color: #0e7490; }
ul.points { margin: 1mm 0 0; padding-left: 4.2mm; }
ul.points li { margin-bottom: 0.6mm; }
.tags { margin: 0.8mm 0 0; color: #334155; font-size: 8.8pt; }
.tags b { color: #0f172a; }
.project { break-inside: avoid-page; margin-bottom: 3mm; padding: 2.2mm 3mm; border: 0.6pt solid #e2e8f0; border-left: 2pt solid #0e7490; border-radius: 1.4mm; }
.project .head { display: flex; justify-content: space-between; gap: 4mm; align-items: baseline; }
.project h3 { margin: 0; font-size: 10pt; color: #0f172a; }
.project .tag { color: #64748b; font-size: 8.4pt; text-transform: uppercase; letter-spacing: 0.4pt; }
.project .link { font-size: 8.6pt; white-space: nowrap; }
.project .note { color: #64748b; font-size: 8.4pt; }
footer { margin-top: 5mm; color: #94a3b8; font-size: 8pt; text-align: right; }
`;

/** @param {{ role: string, org: string, period: string, points: string[] }} entry */
function timelineItem(entry) {
  return `<div class="item"><h3>${esc(entry.role)}</h3>
<div class="meta"><span>${esc(entry.org)}</span><span class="when">${esc(entry.period)}</span></div>
<ul class="points">${entry.points.map((p) => `<li>${esc(p)}</li>`).join('')}</ul></div>`;
}

/** @param {ReturnType<typeof import('./cv-model.js').buildCvModel>['projects'][number]} project */
function projectItem(project) {
  const link = project.link
    ? `<a class="link" href="${esc(project.link.href)}">${esc(project.link.text)}</a>`
    : '';
  const note = project.note ? ` <span class="note">· ${esc(project.note)}</span>` : '';
  return `<div class="project"><div class="head"><h3>${esc(project.title)}</h3>${link}</div>
<div class="tag">${esc(project.tag)}${note}</div>
<p>${esc(project.summary)}</p>
<ul class="points">${project.results.map((r) => `<li>${esc(r)}</li>`).join('')}</ul>
<div class="tags"><b>Stack:</b> ${esc(project.stack.join(', '))}</div></div>`;
}

/**
 * @param {ReturnType<typeof import('./cv-model.js').buildCvModel>} m
 * @returns {string} Documentul HTML complet.
 */
export function renderCvHtml(m) {
  const h = m.headings;
  return `<!DOCTYPE html>
<html lang="${m.lang}">
<head>
<meta charset="utf-8">
<title>${esc(`${m.name} — CV`)}</title>
<meta name="author" content="${esc(m.name)}">
<style>${CSS}</style>
</head>
<body>
<header>
  <div><h1>${esc(m.name)}</h1><p class="role">${esc(m.title)}</p><p class="loc">${esc(m.location)}</p></div>
  <ul class="contact">${m.contact.map((c) => `<li><b>${esc(c.label)}:</b> <a href="${esc(c.href)}">${esc(c.text)}</a></li>`).join('')}</ul>
</header>

<h2>${esc(h.profile)}</h2>
${m.profile.map((p) => `<p>${esc(p)}</p>`).join('\n')}

<h2>${esc(h.services)}</h2>
<div class="grid2">${m.services.map((s) => `<div class="item"><h3>${esc(s.title)}</h3><p>${esc(s.desc)}</p></div>`).join('')}</div>

<h2>${esc(h.experience)}</h2>
${m.experience.map(timelineItem).join('\n')}

<h2>${esc(h.education)}</h2>
${m.education.map(timelineItem).join('\n')}

<h2>${esc(h.skills)}</h2>
<div class="grid2">${m.skills.map((s) => `<div class="item tags"><b>${esc(s.title)}:</b> ${esc(s.tags.join(', '))}</div>`).join('')}</div>
<p class="tags"><b>${esc(h.languages)}:</b> ${esc(m.languages.join(' · '))}</p>

<h2>${esc(h.projects)}</h2>
${m.projects.map(projectItem).join('\n')}

<footer>${esc(m.updated)} · ${esc(m.contact[2].text)}</footer>
</body>
</html>`;
}
