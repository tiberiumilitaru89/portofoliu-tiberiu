// @ts-check
/**
 * Textele comenzilor din terminale (CLI-ul din pagină și cel din vizualizarea 3D), construite din aceeași sursă
 * ca site-ul: dicționarul i18n, src/data/site-facts.js și src/data/projects.js. Nicio listă nu se scrie aici de mână.
 */
import { translations } from './i18n.js';
import { PROJECTS } from './projects.js';
import { CAREER, CONTACT, DECLARED_STACK, EDUCATION } from './site-facts.js';

/** @typedef {'ro' | 'en'} Lang */

/** @param {string} value */
export const stripTags = (value) => value.replace(/<[^>]*>/g, '');

/**
 * Text din dicționar, fără marcaj. Aruncă dacă cheia lipsește (fail-closed: fără text inventat).
 * @param {Lang} lang
 * @param {string} key
 */
export function t(lang, key) {
  const value = translations[lang][key];
  if (typeof value !== 'string') throw new Error(`Cheie i18n lipsă: ${lang}.${key}`);
  return stripTags(value);
}

/**
 * @param {import('./site-facts.js').PeriodSpec} period
 * @param {Lang} lang
 */
export const periodText = (period, lang) => (typeof period === 'string' ? period : t(lang, period.key));

/** @param {Lang} lang @returns {string[]} Cele 5 servicii, cu titlurile din secțiunea Servicii. */
export function serviceLines(lang) {
  return [1, 2, 3, 4, 5].map((n) => `${n}. ${t(lang, `s${n}_title`)}`);
}

/** @returns {string} Stack-ul declarat (aceeași listă ca JSON-LD și CV-ul). */
export function stackLine() {
  return `Stack: ${DECLARED_STACK.join(', ')}`;
}

/** @param {Lang} lang @returns {string[]} */
export function experienceLines(lang) {
  return [
    ...CAREER.map((job) => `• ${t(lang, job.roleKey)} @ ${job.shortCompany} (${periodText(job.period, lang)})`),
    ...EDUCATION.map((edu) => `• ${t(lang, edu.titleKey)} @ ${edu.school} (${periodText(edu.period, lang)})`)
  ];
}

/** @param {Lang} lang @returns {string[]} */
export function contactLines(lang) {
  return [
    `WhatsApp: ${CONTACT.phoneDisplay} (wa.me/${CONTACT.whatsappNumber})`,
    `${t(lang, 'form_email_label')}: ${CONTACT.email}`,
    `LinkedIn: ${CONTACT.linkedinUrl}`,
    `${t(lang, 'contact_loc_label')}: ${t(lang, 'contact_loc_val')}`
  ];
}

/**
 * Proiectele, în ordinea din portofoliu, cu linkul public (sau eticheta de proiect privat).
 * @param {Lang} lang
 * @returns {string[]}
 */
export function projectLines(lang) {
  return PROJECTS.map((project, index) => {
    const copy = project[lang];
    const link = project.links.live || project.links.github;
    const suffix = link ? ` → ${link}` : project.links.private && copy.privateLabel ? ` [${copy.privateLabel}]` : '';
    return `${index + 1}. ${copy.title}${suffix}`;
  });
}
