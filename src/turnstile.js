// @ts-check
// Cloudflare Turnstile (anti-bot verificat pe server în /api/contact). Cheia de site este publică prin variabila Vite
// VITE_TURNSTILE_SITE_KEY; cheia secretă (TURNSTILE_SECRET_KEY) există doar în mediul serverului.

import { TURNSTILE_ACTION } from './data/site-facts.js';

const TURNSTILE_SCRIPT_SRC = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
const SITE_KEY = String(import.meta.env?.VITE_TURNSTILE_SITE_KEY ?? '').trim();

/** @type {Promise<any> | null} */
let scriptPromise = null;

export function isTurnstileConfigured() {
    return SITE_KEY.length > 0;
}

/** Încarcă api.js o singură dată, la cerere (nu afectează încărcarea inițială a paginii). */
function loadTurnstileScript() {
    if (scriptPromise) return scriptPromise;
    scriptPromise = new Promise((resolve, reject) => {
        const existing = /** @type {any} */ (window).turnstile;
        if (existing) {
            resolve(existing);
            return;
        }
        const script = document.createElement('script');
        script.src = TURNSTILE_SCRIPT_SRC;
        script.async = true;
        script.defer = true;
        script.onload = () => resolve(/** @type {any} */ (window).turnstile);
        script.onerror = () => {
            scriptPromise = null;
            reject(new Error('TURNSTILE_SCRIPT_LOAD_FAILED'));
        };
        document.head.appendChild(script);
    });
    return scriptPromise;
}

/**
 * Montează widgetul în `container`. Tokenul este de unică folosință: apelează `reset()` după fiecare trimitere.
 * @param {HTMLElement} container
 * @param {{ language?: string }} [options]
 */
export function mountTurnstile(container, options = {}) {
    let token = '';
    /** @type {string | null} */
    let widgetId = null;
    let removed = false;

    if (isTurnstileConfigured()) {
        loadTurnstileScript()
            .then((turnstile) => {
                if (removed || !turnstile) return;
                widgetId = turnstile.render(container, {
                    sitekey: SITE_KEY,
                    // Serverul acceptă în producție doar tokenuri emise pentru această acțiune (api/contact.js).
                    action: TURNSTILE_ACTION,
                    theme: 'auto',
                    language: options.language || 'auto',
                    callback: (/** @type {string} */ value) => { token = value; },
                    'expired-callback': () => { token = ''; },
                    'error-callback': () => { token = ''; }
                });
            })
            .catch(() => { token = ''; });
    }

    return {
        /** Tokenul curent sau șir gol dacă verificarea nu e încheiată. */
        getToken: () => token,
        reset() {
            token = '';
            const turnstile = /** @type {any} */ (window).turnstile;
            if (turnstile && widgetId !== null) turnstile.reset(widgetId);
        },
        remove() {
            removed = true;
            token = '';
            const turnstile = /** @type {any} */ (window).turnstile;
            if (turnstile && widgetId !== null) turnstile.remove(widgetId);
            widgetId = null;
        }
    };
}
