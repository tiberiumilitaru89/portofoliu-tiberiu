// @ts-check
/**
 * Textele cărții de vizită (85 × 55 mm), derivate din sursele site-ului: contact din `site-facts.js`, rolul din
 * dicționar. Doar ce e specific cărții (banda de sus, pilonii, etichetele scurte) stă aici.
 */
import { translations } from '../../src/data/i18n.js';
import { CONTACT, PRODUCTION_HOSTS } from '../../src/data/site-facts.js';

/** @param {string} url */
const displayUrl = (url) => url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');

/**
 * @typedef {{ icon: 'phone'|'mail'|'web'|'linkedin', label: string, value: string }} CardContact
 * @typedef {{
 *   name: string, role: string, pill: string, pillars: string[], tag: string,
 *   contacts: CardContact[], qrCaption: string, qrTarget: string
 * }} CardModel
 */

/** @returns {CardModel} */
export function buildCardModel() {
  const site = PRODUCTION_HOSTS[0];
  return {
    name: 'Militaru Tiberiu Nicolae',
    role: translations.ro.hero_title,
    pill: 'Aplicații web • SaaS • CRM • AI',
    pillars: ['Aplicații web', 'Baze de date SQL', 'Automatizări', 'Sisteme AI'],
    tag: '<FULL_STACK_DEV/>',
    contacts: [
      { icon: 'phone', label: 'Telefon / WhatsApp', value: CONTACT.phoneDisplay },
      { icon: 'mail', label: 'Email', value: CONTACT.email },
      { icon: 'web', label: 'Portofoliu și proiecte', value: site },
      { icon: 'linkedin', label: 'LinkedIn', value: displayUrl(CONTACT.linkedinUrl) }
    ],
    qrCaption: 'Scanează pentru portofoliu și CV',
    qrTarget: `https://${site}`
  };
}
