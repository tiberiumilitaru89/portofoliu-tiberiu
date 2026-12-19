// @ts-check
/**
 * Conținutul CV-ului PDF (RO / EN) construit EXCLUSIV din sursele site-ului: dicționarul (src/data/i18n.js),
 * proiectele (src/data/projects.js), faptele de contact și parcursul (src/data/site-facts.js) și secțiunea Competențe
 * (aceeași specificație ca vizualizarea 3D, src/swarm/site-clusters.js). Un text schimbat pe site intră în CV la
 * următoarea generare (`npm run cv`), fără copii paralele.
 */
import { PROJECTS } from '../../src/data/projects.js';
import { CAREER, CONTACT, EDUCATION } from '../../src/data/site-facts.js';
import { periodText, stripTags, t } from '../../src/data/terminal-text.js';
import { SITE_CLUSTER_SPECS, buildSiteCluster } from '../../src/swarm/site-clusters.js';

/** @typedef {'ro' | 'en'} Lang */

/** Titlurile secțiunilor din CV (singurele texte proprii CV-ului). */
const HEADINGS = {
  ro: { profile: 'Profil', services: 'Servicii', experience: 'Experiență profesională', education: 'Educație', skills: 'Competențe', languages: 'Limbi străine', projects: 'Proiecte', private: 'proiect privat', site: 'Site', updated: 'Actualizat' },
  en: { profile: 'Profile', services: 'Services', experience: 'Work experience', education: 'Education', skills: 'Skills', languages: 'Languages', projects: 'Projects', private: 'private project', site: 'Website', updated: 'Updated' }
};

/** Câte rezultate (din `results`, în ordinea de pe site) intră în CV pentru fiecare proiect. */
const CV_RESULTS_PER_PROJECT = 4;

/** Elimină protocolul și slash-ul final dintr-un URL afișat. */
const displayUrl = (/** @type {string} */ url) => url.replace(/^https?:\/\//, '').replace(/\/$/, '');

/**
 * @param {Lang} lang
 * @param {Date} [date] Data afișată în subsol (implicit azi).
 */
export function buildCvModel(lang, date = new Date()) {
  const skillsSpec = SITE_CLUSTER_SPECS.find((spec) => spec.id === 'skills');
  if (!skillsSpec) throw new Error('Specificația Competențe lipsește');
  const skills = buildSiteCluster(skillsSpec, lang, { phone: CONTACT.phoneDisplay, email: CONTACT.email }).nodes;
  const languagesNode = skills[skills.length - 1];

  return {
    lang,
    headings: HEADINGS[lang],
    name: 'Militaru Tiberiu Nicolae',
    title: t(lang, 'hero_title'),
    location: t(lang, 'contact_loc_val'),
    contact: [
      { label: 'Email', text: CONTACT.email, href: `mailto:${CONTACT.email}` },
      { label: 'WhatsApp', text: CONTACT.phoneDisplay, href: `https://wa.me/${CONTACT.whatsappNumber}` },
      { label: HEADINGS[lang].site, text: displayUrl(CONTACT.siteUrl), href: lang === 'en' ? `${CONTACT.siteUrl}/en` : CONTACT.siteUrl },
      { label: 'LinkedIn', text: displayUrl(CONTACT.linkedinUrl), href: CONTACT.linkedinUrl },
      { label: 'GitHub', text: displayUrl(CONTACT.githubUrl), href: CONTACT.githubUrl }
    ],
    profile: [t(lang, 'hero_bio'), t(lang, 'exp_summary_desc')],
    services: [1, 2, 3, 4, 5].map((n) => ({ title: t(lang, `s${n}_title`), desc: t(lang, `s${n}_desc`) })),
    experience: CAREER.map((job) => ({
      role: t(lang, job.roleKey),
      org: job.company,
      period: periodText(job.period, lang),
      points: job.dutyKeys.map((key) => t(lang, key))
    })),
    education: EDUCATION.map((edu) => ({
      role: t(lang, edu.titleKey),
      org: edu.school,
      period: periodText(edu.period, lang),
      points: [t(lang, edu.descKey)]
    })),
    skills: skills.slice(0, -1).map((node) => ({ title: node.label, tags: node.tags })),
    languages: languagesNode.tags,
    projects: PROJECTS.map((project) => {
      const copy = project[lang];
      const url = project.links.live || project.links.github;
      return {
        title: stripTags(copy.title),
        tag: stripTags(copy.tag),
        // Descrierea tehnică scurtă (`desc`, ca în modalul proiectului) și primele rezultate: un CV rămâne lizibil,
        // lista completă stă pe site.
        summary: stripTags(copy.desc),
        results: copy.results.slice(0, CV_RESULTS_PER_PROJECT).map(stripTags),
        stack: copy.stack.map(stripTags),
        link: url ? { text: displayUrl(url), href: url } : null,
        note: project.links.private ? copy.privateLabel || HEADINGS[lang].private : ''
      };
    }),
    updated: `${HEADINGS[lang].updated}: ${date.toLocaleDateString(lang === 'en' ? 'en-GB' : 'ro-RO', { year: 'numeric', month: 'long' })}`
  };
}
