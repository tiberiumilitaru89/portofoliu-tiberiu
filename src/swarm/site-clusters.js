// @ts-check
/**
 * Textele clusterelor 3D (rubricile 01–03 și 05–07) construite din aceeași sursă ca site-ul: src/data/i18n.js.
 * Clusterul „portofoliu" (04) vine din src/data/projects.js (vezi projectNodes în SwarmEngine.js).
 *
 * Fiecare nod are un aspect fix (kind, dx/dy/dz, matchKey) și texte date prin chei de dicționar (`k('cheie')`)
 * sau prin literale invariante la limbă (nume de tehnologii, firme, fișiere), verificate de test că apar în index.html.
 * Datele de contact (telefon, email) nu stau aici: le primește `buildSiteCluster` de la apelant.
 */
import { translations } from '../data/i18n.js';
import { CAREER, EDUCATION } from '../data/site-facts.js';

// Parcursul (firme, școli, perioade) din aceeași sursă ca terminalul și CV-ul PDF.
const [EXP1, EXP2, EXP3] = CAREER;
const [EDU1, EDU2] = EDUCATION;

/** @typedef {'ro' | 'en'} Lang */
/** @typedef {{ key: string }} KeyRef */
/** @typedef {{ contact: 'phone' | 'email' }} ContactRef */
/** @typedef {string | KeyRef | ContactRef | Array<string | KeyRef | ContactRef>} TextSpec */
/**
 * @typedef {object} NodeSpec
 * @property {TextSpec} label
 * @property {string} kind
 * @property {number} dx
 * @property {number} dy
 * @property {number} dz
 * @property {string} [matchKey]
 * @property {TextSpec} desc
 * @property {TextSpec[]} tags
 */
/**
 * @typedef {object} ClusterSpec
 * @property {string} id
 * @property {string} number
 * @property {string} navKey
 * @property {TextSpec} subtitle
 * @property {NodeSpec[]} nodes
 */
/** @typedef {{ phone: string, email: string }} ContactInfo */

/** @param {string} key @returns {KeyRef} */
const k = (key) => ({ key });
const PHONE = /** @type {ContactRef} */ ({ contact: 'phone' });
const EMAIL = /** @type {ContactRef} */ ({ contact: 'email' });

/** @type {ClusterSpec[]} */
export const SITE_CLUSTER_SPECS = [
  {
    id: 'home',
    number: '01',
    navKey: 'nav_home',
    subtitle: ['Militaru Tiberiu Nicolae · ', k('hero_title')],
    nodes: [
      { label: 'Militaru Tiberiu Nicolae', kind: 'owner', dx: -5.2, dy: 3.6, dz: 2.0, matchKey: 'github', desc: k('hero_bio'), tags: [k('hero_status'), k('contact_loc_val')] },
      { label: k('pill_mvp'), kind: 'role', dx: 5.6, dy: 2.8, dz: -2.0, desc: k('s1_desc'), tags: [k('pill_crm'), k('pill_db'), k('pill_consulting')] },
      { label: k('pill_ms_google'), kind: 'spec', dx: -6.2, dy: -3.2, dz: 3.5, desc: k('cat_msg_sub'), tags: ['C#/.NET', 'MS SQL Server', 'Azure', 'Power Platform', 'Google Workspace', 'Firebase'] },
      { label: k('pill_ai'), kind: 'approval', dx: 6.2, dy: -3.8, dz: 1.2, desc: k('s5_desc'), tags: ['P.A.R.A.', 'SecondBrain', k('sk_tag_agents')] },
      { label: ['5+ ', k('stat_exp_short'), ' · 100% ', k('stat_delivery_short')], kind: 'claim', dx: 0.8, dy: -6.2, dz: -2.8, desc: k('exp_summary_desc'), tags: [[k('stat_custom_val'), ': ', k('stat_custom_short')]] },
      { label: k('btn_download_cv'), kind: 'release', dx: -0.6, dy: 6.2, dz: -2.2, matchKey: 'cv_pdf', desc: k('proj_cta_text'), tags: [k('nav_btn_cv'), 'WhatsApp'] }
    ]
  },
  {
    id: 'services',
    number: '02',
    navKey: 'nav_services',
    subtitle: k('serv_subtitle'),
    nodes: [
      { label: k('s1_title'), kind: 'release', dx: -5.8, dy: 4.1, dz: 2.2, desc: k('s1_desc'), tags: [k('s1_pt1'), k('s1_pt2'), k('s1_pt3')] },
      { label: k('s2_title'), kind: 'spec', dx: 5.8, dy: 3.4, dz: -2.0, desc: k('s2_desc'), tags: [k('s2_pt1'), k('s2_pt2'), k('s2_pt3')] },
      { label: k('s3_title'), kind: 'claim', dx: -5.4, dy: -4.4, dz: 3.0, desc: k('s3_desc'), tags: [k('s3_pt1'), k('s3_pt2'), k('s3_pt3')] },
      { label: k('s4_title'), kind: 'approval', dx: 5.9, dy: -3.8, dz: 1.4, desc: k('s4_desc'), tags: [k('s4_pt1'), k('s4_pt2'), k('s4_pt3')] },
      { label: k('s5_title'), kind: 'owner', dx: 0.2, dy: 6.0, dz: -2.6, desc: k('s5_desc'), tags: ['P.A.R.A.', 'SecondBrain', k('sk_tag_agents')] }
    ]
  },
  {
    id: 'about',
    number: '03',
    navKey: 'nav_about',
    subtitle: k('stats_quote'),
    nodes: [
      { label: k('h1_title'), kind: 'rule', dx: -5.4, dy: 4.2, dz: 2.5, desc: [k('about_p1'), ' ', k('h1_desc')], tags: ['Serverless'] },
      { label: k('h2_title'), kind: 'approval', dx: 5.8, dy: 3.4, dz: -1.8, desc: [k('about_p2'), ' ', k('h2_desc')], tags: [] },
      { label: ['5+ ', k('stat_exp_lbl')], kind: 'claim', dx: -6.2, dy: -3.8, dz: 2.2, desc: k('exp_summary_desc'), tags: [k('exp_summary_title')] },
      { label: ['200+ ', k('stat_users_lbl')], kind: 'spec', dx: 5.5, dy: -4.6, dz: -2.4, desc: k('exp1_d1'), tags: ['PostgreSQL', 'MySQL'] },
      { label: ['40% ', k('stat_perf_lbl')], kind: 'claim', dx: 0.2, dy: 6.2, dz: 3.4, desc: k('exp1_d2'), tags: [k('chip_sqlopt')] },
      { label: ['15+ ', k('stat_tech_lbl')], kind: 'file', dx: -0.4, dy: -6.2, dz: -3.2, desc: k('skills_subtitle'), tags: [k('cat_front_title'), k('cat_back_title'), k('cat_msg_title')] }
    ]
  },
  {
    id: 'skills',
    number: '05',
    navKey: 'nav_skills',
    subtitle: k('skills_subtitle'),
    nodes: [
      { label: k('cat_front_title'), kind: 'file', dx: -5.6, dy: 4.1, dz: 2.5, desc: k('cat_front_sub'), tags: ['React.js', 'JavaScript (ES6+)', 'TypeScript', 'Next.js', 'Astro', 'HTML5, CSS3', k('sk_tag_responsive')] },
      { label: k('cat_back_title'), kind: 'spec', dx: 5.8, dy: 3.4, dz: -2.0, desc: k('cat_back_sub'), tags: ['Node.js', 'PostgreSQL', 'MySQL', 'Supabase', 'REST API', 'WebSockets', k('sk_tag_sqlopt')] },
      { label: k('cat_hw_title'), kind: 'approval', dx: -5.8, dy: -4.2, dz: 2.8, desc: k('cat_hw_sub'), tags: [k('hw_tag_1'), k('hw_tag_2'), k('hw_tag_3'), k('hw_tag_4'), k('sk_tag_backup'), k('sk_tag_rca'), k('hw_tag_5')] },
      { label: k('cat_devops_title'), kind: 'rule', dx: 5.8, dy: -4.0, dz: -1.8, desc: k('cat_devops_sub'), tags: ['Git, GitHub', 'CI/CD', k('sk_tag_cpp'), k('sk_tag_python'), 'Cloud hosting'] },
      { label: k('cat_msg_title'), kind: 'spec', dx: -6.4, dy: 0.2, dz: -3.0, desc: k('cat_msg_sub'), tags: ['C#/.NET', 'MS SQL Server', 'Azure', 'Power Platform', 'Office', 'Google Workspace', 'Apps Script', 'Google Cloud', 'Firebase'] },
      { label: k('cat_ai_title'), kind: 'owner', dx: 6.4, dy: 0.2, dz: 3.0, desc: 'P.A.R.A. + SecondBrain', tags: ['P.A.R.A.', 'SecondBrain', k('sk_tag_agents')] },
      {
        label: k('lang_box_title'),
        kind: 'claim',
        dx: 0.0,
        dy: 6.1,
        dz: -3.2,
        desc: [k('lang_ro_name'), ' - ', k('lang_ro_lvl'), ' · ', k('lang_en_name'), ' - ', k('lang_en_lvl'), ' · ', k('lang_de_name'), ' - ', k('lang_de_lvl')],
        tags: [[k('lang_ro_name'), ' - ', k('lang_ro_lvl')], [k('lang_en_name'), ' - ', k('lang_en_lvl')], [k('lang_de_name'), ' - ', k('lang_de_lvl')]]
      }
    ]
  },
  {
    id: 'experience',
    number: '06',
    navKey: 'nav_experience',
    subtitle: k('exp_subtitle'),
    nodes: [
      { label: [k(EXP1.roleKey), ` · ${EXP1.shortCompany}`], kind: 'owner', dx: -5.6, dy: 3.6, dz: 2.2, matchKey: 'cv_modal', desc: k(EXP1.dutyKeys[0]), tags: [EXP1.period, 'PostgreSQL', 'MySQL'] },
      { label: [k(EXP2.roleKey), ` · ${EXP2.shortCompany}`], kind: 'claim', dx: 5.8, dy: 2.6, dz: -2.0, matchKey: 'cv_modal', desc: k(EXP2.dutyKeys[0]), tags: [EXP2.period, 'Process Automation', 'Workflow Optimization'] },
      { label: [k(EXP3.roleKey), ` · ${EXP3.company}`], kind: 'spec', dx: -4.8, dy: -4.8, dz: 3.0, matchKey: 'cv_modal', desc: k(EXP3.dutyKeys[0]), tags: [EXP3.period, 'Hardware Diagnostics', 'RCA Analysis'] },
      { label: [k(EDU1.titleKey), ` · ${EDU1.school}`], kind: 'approval', dx: 5.4, dy: -4.2, dz: 1.2, matchKey: 'cv_modal', desc: k(EDU1.descKey), tags: [EDU1.period, 'C# / C++', 'Full-Stack Web'] },
      { label: [k(EDU2.titleKey), ` · ${EDU2.school}`], kind: 'approval', dx: 0.0, dy: 5.8, dz: -3.0, matchKey: 'cv_modal', desc: k(EDU2.descKey), tags: [k('edu2_tag_1'), k('edu2_tag_2'), k('edu2_tag_3')] }
    ]
  },
  {
    id: 'contact',
    number: '07',
    navKey: 'nav_contact',
    subtitle: k('contact_subtitle'),
    nodes: [
      { label: [k('contact_whatsapp_label'), ': ', PHONE], kind: 'release', dx: -5.4, dy: 3.4, dz: 2.2, matchKey: 'whatsapp', desc: k('contact_direct_desc'), tags: ['WhatsApp', PHONE] },
      { label: [k('contact_phone_label'), ': ', PHONE], kind: 'owner', dx: 5.6, dy: 3.2, dz: -1.4, matchKey: 'phone', desc: k('contact_loc_val'), tags: [PHONE] },
      { label: [k('form_email_label'), ': ', EMAIL], kind: 'spec', dx: -5.2, dy: -4.2, dz: 2.8, matchKey: 'email', desc: k('form_sub'), tags: [EMAIL] },
      { label: k('btn_download_cv_modal'), kind: 'file', dx: 5.4, dy: -4.0, dz: -2.0, matchKey: 'cv_pdf', desc: k('cv_modal_subtitle'), tags: ['CV-Militaru-Tiberiu.pdf'] },
      { label: 'LinkedIn · GitHub', kind: 'approval', dx: 0.0, dy: 5.6, dz: -2.8, matchKey: 'linkedin', desc: k('btn_view_repo'), tags: ['LinkedIn', 'GitHub'] },
      { label: k('form_title'), kind: 'claim', dx: 0.2, dy: -5.8, dz: 1.8, matchKey: 'contact_form', desc: k('form_security_notice'), tags: [k('form_sub')] }
    ]
  }
];

/**
 * Textul unei chei din dicționar, fără etichete HTML. Aruncă dacă cheia lipsește (fail-closed: fără text inventat).
 * @param {Lang} lang
 * @param {string} key
 */
export function dictText(lang, key) {
  const value = translations[lang][key];
  if (typeof value !== 'string') throw new Error(`Cheie i18n lipsă pentru Swarm: ${lang}.${key}`);
  return value.replace(/<[^>]*>/g, '');
}

/**
 * @param {TextSpec} spec
 * @param {Lang} lang
 * @param {ContactInfo} contact
 * @returns {string}
 */
export function resolveText(spec, lang, contact) {
  if (Array.isArray(spec)) return spec.map((part) => resolveText(part, lang, contact)).join('');
  if (typeof spec === 'string') return spec;
  if ('key' in spec) return dictText(lang, spec.key);
  return contact[spec.contact];
}

/**
 * Literalele invariante la limbă dintr-o specificație (pentru testul de prezență în index.html).
 * @param {TextSpec} spec
 * @returns {string[]}
 */
export function literalsOf(spec) {
  if (Array.isArray(spec)) return spec.flatMap(literalsOf);
  if (typeof spec === 'string') return [spec];
  return [];
}

/**
 * Numărul de elemente citibile ale unui cluster (noduri + etichete): același în RO și EN.
 * @param {{ nodes: Array<{ tags?: unknown[] }> }} content
 */
export function countItems(content) {
  return content.nodes.reduce((sum, node) => sum + 1 + (node.tags ? node.tags.length : 0), 0);
}

/**
 * Construiește conținutul unui cluster (tab, titlu, subtitlu, noduri) pentru o limbă.
 * @param {ClusterSpec} spec
 * @param {Lang} lang
 * @param {ContactInfo} contact
 */
export function buildSiteCluster(spec, lang, contact) {
  const nav = dictText(lang, spec.navKey);
  return {
    tab: nav.toLocaleLowerCase(lang),
    title: `${spec.number} ${nav.toLocaleUpperCase(lang)}`,
    subtitle: resolveText(spec.subtitle, lang, contact),
    nodes: spec.nodes.map((node) => ({
      label: resolveText(node.label, lang, contact),
      kind: node.kind,
      dx: node.dx,
      dy: node.dy,
      dz: node.dz,
      ...(node.matchKey ? { matchKey: node.matchKey } : {}),
      desc: resolveText(node.desc, lang, contact),
      tags: node.tags.map((tag) => resolveText(tag, lang, contact))
    }))
  };
}
