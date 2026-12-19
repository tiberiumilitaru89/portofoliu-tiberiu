// @ts-check
/**
 * Clientul comun pentru /api/contact, folosit de formularul din pagină și de cel din vizualizarea 3D, ca ambele
 * să trateze la fel răspunsurile serverului și să afișeze aceleași mesaje.
 *
 * Timeout-ul clientului (25 s) este mai mare decât suma timeout-urilor de pe server (Upstash 4×1,5 s + Turnstile 3 s
 * + Resend 2×6 s ≈ 21 s): browserul nu renunță cât timp serverul încă poate trimite mesajul. Dacă totuși expiră,
 * mesajul poate să fi plecat, deci NU se deschide un canal alternativ automat (ar dubla solicitarea).
 */
import { translations } from './data/i18n.js';
import { CONTACT } from './data/site-facts.js';

export const CONTACT_CLIENT_TIMEOUT_MS = 25000;

/**
 * @typedef {{ status: 'sent' } | { status: 'invalid', field: string } | { status: 'rate_limited' }
 *   | { status: 'unavailable' } | { status: 'server_error' } | { status: 'timeout' } | { status: 'network' }} ContactResult
 */

/**
 * Trimite mesajul și întoarce un rezultat explicit (fără excepții către UI).
 * @param {Record<string, unknown>} payload
 * @param {{ fetchImpl?: typeof fetch, timeoutMs?: number }} [options]
 * @returns {Promise<ContactResult>}
 */
export async function sendContact(payload, options = {}) {
  const fetchImpl = options.fetchImpl ?? fetch;
  try {
    const response = await fetchImpl('/api/contact', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(options.timeoutMs ?? CONTACT_CLIENT_TIMEOUT_MS)
    });
    if (response.ok) return { status: 'sent' };
    if (response.status === 429) return { status: 'rate_limited' };
    if (response.status === 503) return { status: 'unavailable' };
    if (response.status === 400) {
      let field = '';
      try {
        const problem = await response.json();
        field = typeof problem?.invalid_params?.[0]?.name === 'string' ? problem.invalid_params[0].name : '';
      } catch (_err) {
        field = '';
      }
      return { status: 'invalid', field };
    }
    return { status: 'server_error' };
  } catch (error) {
    const name = error instanceof Error ? error.name : '';
    return name === 'TimeoutError' || name === 'AbortError' ? { status: 'timeout' } : { status: 'network' };
  }
}

const WHATSAPP = CONTACT.phoneDisplay;

/** Mesajele afișate vizitatorului, pe limbă. */
const MESSAGES = {
  ro: {
    sent: `Mesajul a fost trimis. ${translations.ro.form_sub}`,
    name: 'Numele trebuie să aibă între 2 și 100 de caractere.',
    email: 'Adresa de email nu pare validă.',
    message: 'Mesajul trebuie să aibă între 10 și 5000 de caractere.',
    _turnstile: 'Verificarea anti-bot a expirat. Așteaptă o secundă și trimite din nou.',
    invalid: 'Datele nu au fost acceptate. Verifică numele, emailul și mesajul.',
    rate_limited: `Prea multe mesaje într-un timp scurt. Încearcă peste un minut sau scrie-mi pe WhatsApp la ${WHATSAPP}.`,
    unavailable: `Verificarea anti-bot e momentan indisponibilă. Încearcă din nou sau scrie-mi pe WhatsApp la ${WHATSAPP}.`,
    server_error: `Serverul de email a dat o eroare. Textul a rămas în formular; poți încerca din nou sau să-mi scrii pe WhatsApp la ${WHATSAPP}.`,
    timeout: 'Serverul a răspuns prea greu. Mesajul poate să fi plecat deja: verifică-ți emailul (primești o confirmare automată) înainte să-l retrimiți.',
    network: `Nu am putut contacta serverul (conexiune sau extensie de browser). Textul a rămas în formular; îmi poți scrie și pe WhatsApp la ${WHATSAPP} sau la ${CONTACT.email}.`
  },
  en: {
    sent: `Message sent. ${translations.en.form_sub}`,
    name: 'The name must be between 2 and 100 characters.',
    email: 'The email address does not look valid.',
    message: 'The message must be between 10 and 5000 characters.',
    _turnstile: 'The anti-bot check expired. Wait a second and send again.',
    invalid: 'The details were not accepted. Please check your name, email and message.',
    rate_limited: `Too many messages in a short time. Try again in a minute or message me on WhatsApp at ${WHATSAPP}.`,
    unavailable: `The anti-bot check is unavailable right now. Try again or message me on WhatsApp at ${WHATSAPP}.`,
    server_error: `The email server returned an error. Your text is still in the form; try again or message me on WhatsApp at ${WHATSAPP}.`,
    timeout: 'The server took too long to answer. Your message may already have been sent: check your inbox (you get an automatic confirmation) before sending it again.',
    network: `I could not reach the server (connection or a browser extension). Your text is still in the form; you can also message me on WhatsApp at ${WHATSAPP} or at ${CONTACT.email}.`
  }
};

/**
 * @param {ContactResult} result
 * @param {'ro' | 'en'} lang
 * @returns {string}
 */
export function contactResultMessage(result, lang) {
  const copy = MESSAGES[lang === 'en' ? 'en' : 'ro'];
  if (result.status === 'invalid') {
    return Object.hasOwn(copy, result.field) ? copy[/** @type {keyof typeof copy} */ (result.field)] : copy.invalid;
  }
  return copy[result.status];
}
