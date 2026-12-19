// @ts-check
/**
 * Randare statică pe limbă a paginii index.html (rulează la build/dev, în Node, fără dependențe externe).
 *
 * - `renderPage(html, 'ro')`: înlocuiește marcajele (@@PROJECT_CARDS@@, @@JSON_LD@@, @@HREFLANG@@, @@PROJECT_COUNT@@)
 *   și rescrie capul paginii (title, description, canonical, Open Graph, Twitter) din META.
 * - `renderPage(html, 'en')`: în plus traduce tot conținutul marcat cu `data-i18n` și atributele cunoscute
 *   (aria-label, title, alt, placeholder) din aceleași dicționare ca runtime-ul (src/data/i18n.js), pentru ca
 *   versiunea engleză (/en) să fie HTML real, indexabil, nu text schimbat după încărcarea JS.
 */
import { buildAttributePairs, LANGUAGE_PATHS, LINK_TEXT_PAIRS, META, SITE_ORIGIN, STATIC_TEXT_PAIRS, translations } from '../src/data/i18n.js';
import { buildJsonLd, renderJsonLdScript } from './json-ld.js';
import { projectCount, renderProjectCards } from './project-cards.js';

export { buildJsonLd };

/** @param {string} value */
const escapeText = (value) => value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
/** @param {string} value */
const escapeAttribute = (value) => value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

/**
 * @param {string} html
 * @param {string} tag
 * @param {number} from Poziția imediat după '>' al etichetei de deschidere.
 * @returns {number} Poziția etichetei de închidere potrivite sau -1.
 */
function findElementEnd(html, tag, from) {
    const open = new RegExp(`<${tag}\\b`, 'gi');
    const close = new RegExp(`</${tag}\\s*>`, 'gi');
    let depth = 1;
    let position = from;
    while (depth > 0) {
        open.lastIndex = position;
        close.lastIndex = position;
        const nextOpen = open.exec(html);
        const nextClose = close.exec(html);
        if (!nextClose) return -1;
        if (nextOpen && nextOpen.index < nextClose.index) {
            depth += 1;
            position = nextOpen.index + nextOpen[0].length;
        } else {
            depth -= 1;
            if (depth === 0) return nextClose.index;
            position = nextClose.index + nextClose[0].length;
        }
    }
    return -1;
}

/**
 * Același comportament ca `safeSetHTML` din runtime: valorile fără '<' sunt text, cele cu marcaj sunt HTML din dicționarul propriu.
 * @param {string} value
 */
const renderValue = (value) => (value.includes('<') ? value : escapeText(value));

/**
 * @param {string} html
 * @param {Record<string, string>} dictionary
 * @returns {string}
 */
export function translateDataI18n(html, dictionary) {
    const openTag = /<([a-zA-Z][a-zA-Z0-9]*)\b[^>]*?\sdata-i18n="([^"]+)"[^>]*>/g;
    let output = '';
    let cursor = 0;
    let match;
    while ((match = openTag.exec(html)) !== null) {
        const [fullTag, tag, key] = match;
        if (!Object.hasOwn(dictionary, key)) continue;
        const innerStart = match.index + fullTag.length;
        const innerEnd = findElementEnd(html, tag, innerStart);
        if (innerEnd < 0) continue;
        output += html.slice(cursor, innerStart) + renderValue(dictionary[key] ?? '');
        cursor = innerEnd;
        openTag.lastIndex = innerEnd;
    }
    return output + html.slice(cursor);
}

/**
 * @param {string} html
 * @param {'ro' | 'en'} lang
 * @returns {string}
 */
export function translateAttributes(html, lang) {
    const pairs = buildAttributePairs();
    /** @type {Map<string, string>} */
    const map = new Map(pairs.map(([ro, en]) => (lang === 'en' ? [ro, en] : [en, ro])));
    return html.replace(/\b(aria-label|title|alt|placeholder)="([^"]*)"/g, (whole, name, value) => {
        const unescaped = value.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&lt;/g, '<');
        const replacement = map.get(value) ?? map.get(unescaped);
        return replacement === undefined ? whole : `${name}="${escapeAttribute(replacement)}"`;
    });
}

/**
 * Traduce fragmentele din `href`/`download` (WhatsApp, mailto, CV) doar în interiorul acestor atribute.
 * @param {string} html
 * @param {'ro' | 'en'} lang
 * @returns {string}
 */
export function translateLinks(html, lang) {
    return html.replace(/\b(href|download)="([^"]*)"/g, (_whole, name, value) => {
        let next = value;
        for (const [ro, en] of LINK_TEXT_PAIRS) next = lang === 'en' ? next.split(ro).join(en) : next.split(en).join(ro);
        return `${name}="${next}"`;
    });
}

/**
 * @param {string} html
 * @param {'name' | 'property'} attribute
 * @param {string} key
 * @param {string} content
 */
function setMeta(html, attribute, key, content) {
    const pattern = new RegExp(`(<meta\\s+${attribute}="${key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"\\s+content=")[^"]*(")`);
    if (!pattern.test(html)) throw new Error(`Eticheta meta ${key} lipsește din index.html`);
    return html.replace(pattern, (_whole, start, end) => `${start}${escapeAttribute(content)}${end}`);
}

/**
 * @param {string} html
 * @param {'ro' | 'en'} lang
 */
function applyHead(html, lang) {
    const meta = META[lang];
    const url = `${SITE_ORIGIN}${LANGUAGE_PATHS[lang]}`;
    let out = html.replace(/<html lang="[a-z]{2}"/, `<html lang="${lang}"`);
    out = out.replace(/<title>[^<]*<\/title>/, `<title>${escapeText(meta.title)}</title>`);
    out = setMeta(out, 'name', 'description', meta.description);
    out = out.replace(/(<link rel="canonical" href=")[^"]*(")/, `$1${url}$2`);
    out = setMeta(out, 'property', 'og:url', url);
    out = setMeta(out, 'property', 'og:title', meta.title);
    out = setMeta(out, 'property', 'og:description', meta.shareDescription);
    out = setMeta(out, 'property', 'og:locale', meta.locale);
    out = setMeta(out, 'property', 'og:locale:alternate', meta.alternateLocale);
    out = setMeta(out, 'name', 'twitter:url', url);
    out = setMeta(out, 'name', 'twitter:title', meta.title);
    out = setMeta(out, 'name', 'twitter:description', meta.shareDescription);
    out = setMeta(out, 'property', 'og:image:alt', meta.imageAlt);
    out = setMeta(out, 'name', 'twitter:image:alt', meta.imageAlt);
    return out;
}

/** @returns {string} */
function renderHreflang() {
    return [
        `<link rel="alternate" hreflang="ro" href="${SITE_ORIGIN}${LANGUAGE_PATHS.ro}">`,
        `<link rel="alternate" hreflang="en" href="${SITE_ORIGIN}${LANGUAGE_PATHS.en}">`,
        `<link rel="alternate" hreflang="x-default" href="${SITE_ORIGIN}${LANGUAGE_PATHS.ro}">`
    ].join('\n    ');
}

/**
 * @param {string} html index.html sursă (cu marcajele @@...@@) sau varianta procesată de Vite.
 * @param {'ro' | 'en'} lang
 * @returns {string}
 */
export function renderPage(html, lang) {
    let out = html
        .replace('<!-- @@PROJECT_CARDS@@ -->', () => renderProjectCards())
        .replace('<!-- @@JSON_LD@@ -->', () => renderJsonLdScript(lang))
        .replace('<!-- @@HREFLANG@@ -->', () => renderHreflang())
        .replaceAll('@@PROJECT_COUNT@@', String(projectCount()));
    out = applyHead(out, lang);

    if (lang === 'en') {
        // Dacă html-ul a trecut deja prin varianta RO (build Vite), înlocuim graful JSON-LD cu cel englezesc.
        out = out.replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/, () => renderJsonLdScript('en'));
        out = translateDataI18n(out, translations.en);
        out = translateAttributes(out, 'en');
        out = out.replace(/(<span id="langCurrentText">)RO(<\/span>)/, '$1EN$2');
        out = translateLinks(out, 'en');
        for (const [ro, en] of STATIC_TEXT_PAIRS) out = out.split(`>${ro}<`).join(`>${en}<`);
    }
    return out;
}

/**
 * Pagina engleză este emisă ca `en.html`: cu `cleanUrls: true` Vercel o servește la `/en` (fără slash final).
 */
export const EN_OUTPUT_FILE = 'en.html';
