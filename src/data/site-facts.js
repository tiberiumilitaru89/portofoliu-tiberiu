// @ts-check
/**
 * Fapte unice ale site-ului (sursă unică), invariante la limbă: date de contact, opțiunile formularului,
 * fișierele CV și stack-ul declarat. Etichetele traduse stau în src/data/i18n.js (aici sunt doar cheile lor).
 *
 * Consumatori: api/contact.js (servicii acceptate + etichete în emailuri), build/json-ld.js, build/cv/*,
 * src/script.js (terminal), src/swarm/* (vizualizarea 3D) și testele de aliniere.
 */

export const CONTACT = Object.freeze({
  email: 'contact@tiberiumilitaru.ro',
  phoneDisplay: '+40 720 955 119',
  phoneTel: '+40720955119',
  whatsappNumber: '40720955119',
  linkedinUrl: 'https://www.linkedin.com/in/tiberiu-militaru-nicolae89',
  githubUrl: 'https://github.com/tiberiumilitaru89',
  siteUrl: 'https://www.tiberiumilitaru.ro'
});

/**
 * Opțiunile din <select id="projectType">: valoarea trimisă serverului → cheia etichetei din i18n.
 * Ordinea este cea din formular (verificat de test).
 */
export const SERVICE_OPTIONS = Object.freeze([
  Object.freeze({ value: 'mvp_saas_web', labelKey: 'opt_web' }),
  Object.freeze({ value: 'crm_automatizare', labelKey: 'opt_auto' }),
  Object.freeze({ value: 'baza_date_sql', labelKey: 'opt_db' }),
  Object.freeze({ value: 'it_consultanta', labelKey: 'opt_hw' }),
  Object.freeze({ value: 'ai_second_brain', labelKey: 'opt_ai' }),
  Object.freeze({ value: 'altele', labelKey: 'opt_other' })
]);

/** Surse acceptate de server în afara listei din formular: valoarea implicită și formularul din vizualizarea 3D. */
export const SERVICE_FALLBACK = Object.freeze({ value: 'General', labelKey: 'opt_general' });
export const SERVICE_SWARM = Object.freeze({ value: 'Mesaj din 3D Swarm Engine', labelKey: 'opt_swarm' });

/** Toate valorile acceptate de /api/contact, cu cheia etichetei. */
export const ALL_SERVICES = Object.freeze([...SERVICE_OPTIONS, SERVICE_FALLBACK, SERVICE_SWARM]);

/** Acțiunea Turnstile a formularului de contact: setată la randarea widgetului și verificată pe server. */
export const TURNSTILE_ACTION = 'contact';

/** Host-urile de producție pe care Turnstile poate emite tokenuri acceptate de server. */
export const PRODUCTION_HOSTS = Object.freeze(['www.tiberiumilitaru.ro', 'tiberiumilitaru.ro']);

/** Numele fișierelor CV din /public, pe limbă. */
export const CV_FILES = Object.freeze({ ro: 'CV-Militaru-Tiberiu.pdf', en: 'CV-Militaru-Tiberiu-EN.pdf' });

/**
 * Tehnologiile declarate în afara secțiunii Competențe (JSON-LD `knowsAbout`, comanda `skills` din terminale, CV).
 * Fiecare trebuie să existe în secțiunea Competențe din index.html (verificat de test).
 */
export const DECLARED_STACK = Object.freeze([
  'React.js', 'Next.js', 'Astro', 'TypeScript', 'Node.js', 'Supabase', 'PostgreSQL', 'MySQL',
  'MS SQL Server', 'C#/.NET', 'Azure', 'Power Platform', 'Google Workspace', 'Google Cloud', 'Firebase', 'Python'
]);

/** @typedef {string | { key: string }} PeriodSpec Literal invariant la limbă sau cheie din dicționar. */

/**
 * Parcursul profesional, în ordinea din fereastra Experiență și studii (index.html). Rolurile, perioadele traduse
 * și descrierile vin din i18n prin chei; numele firmelor și școlilor sunt literale verificate de test în index.html.
 * @type {ReadonlyArray<{ roleKey: string, company: string, shortCompany: string, period: PeriodSpec, dutyKeys: string[] }>}
 */
export const CAREER = Object.freeze([
  { roleKey: 'exp1_role', company: 'Corpul Experților Contabili și Contabililor Autorizați din România', shortCompany: 'Corpul Experților', period: { key: 'exp1_period' }, dutyKeys: ['exp1_d1', 'exp1_d2', 'exp1_d3'] },
  { roleKey: 'exp2_role', company: 'SC SIATI SRL', shortCompany: 'SC SIATI SRL', period: '2022 – 2025', dutyKeys: ['exp2_d1', 'exp2_d2', 'exp2_d3'] },
  { roleKey: 'exp3_role', company: 'Grup Feroviar Român (GFR)', shortCompany: 'GFR', period: '2020 – 2022', dutyKeys: ['exp3_d1', 'exp3_d2', 'exp3_d3'] }
]);

/** @type {ReadonlyArray<{ titleKey: string, school: string, period: PeriodSpec, descKey: string }>} */
export const EDUCATION = Object.freeze([
  { titleKey: 'edu1_title', school: 'Colegiul Tehnic „Elie Radu” Ploiești', period: { key: 'edu1_period' }, descKey: 'edu1_desc' },
  { titleKey: 'edu2_title', school: 'Universitatea Bioterra București', period: '2010 – 2016', descKey: 'edu2_desc' }
]);

/**
 * @param {'ro' | 'en'} lang
 * @returns {string} Calea publică a CV-ului pentru limba dată.
 */
export function cvPath(lang) {
  return `/${CV_FILES[lang === 'en' ? 'en' : 'ro']}`;
}
