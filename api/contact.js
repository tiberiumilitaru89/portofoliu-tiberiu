// @ts-check
import { createHash, randomUUID } from 'node:crypto';
import { translations } from '../src/data/i18n.js';
import { ALL_SERVICES, CONTACT, PRODUCTION_HOSTS, SERVICE_FALLBACK, TURNSTILE_ACTION } from '../src/data/site-facts.js';

// Hybrid distributed + in-memory sliding window rate limiter for Serverless defense
const rateLimitMap = new Map();
const RATE_LIMIT_WINDOW_MS = 60 * 1000; // 1 minut
const RATE_LIMIT_WINDOW_SECONDS = 60;
const MAX_REQUESTS_PER_WINDOW = 5;
const MIN_HUMAN_INTERACTION_MS = 1200; // Prag minim de interacțiune umană anti-bot (1.2s)
const MAX_HUMAN_INTERACTION_MS = 24 * 60 * 60 * 1000; // Limită superioară realistă (24h)
const MAX_PAYLOAD_BYTES = 16384; // 16 KB Denial-of-Wallet guard

// Plafon global pe notificările către administrator (indiferent de IP/email/token): limitează costul și spam-ul
// chiar dacă un atacator rotește IP-uri, adrese de email și valori `_formDuration`/`_gotcha` controlate de client.
const ADMIN_NOTIFY_GLOBAL_WINDOW_SECONDS = 60 * 60;
const ADMIN_NOTIFY_GLOBAL_MAX_PER_HOUR = 30;

const TURNSTILE_VERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';
const TURNSTILE_VERIFY_TIMEOUT_MS = 3000;
// Bugetul total al serverului (Upstash 4×1,5 s + Turnstile 3 s + Resend 2×6 s ≈ 21 s) rămâne sub timeout-ul
// clientului (25 s, src/contact-client.js), ca browserul să nu renunțe cât timp mesajul încă poate pleca.
const RESEND_TIMEOUT_MS = 6000;
const TURNSTILE_MAX_TOKEN_LENGTH = 2048; // limita documentată de Cloudflare pentru tokenul Turnstile

const PROD_ALLOWED_ORIGINS = [
    'https://www.tiberiumilitaru.ro',
    'https://tiberiumilitaru.ro'
];

const DEV_ALLOWED_ORIGINS = [
    'http://localhost:5173',
    'http://localhost:3000',
    'http://127.0.0.1:5173'
];

const ALLOWED_FETCH_SITES = new Set(['same-origin', 'same-site']);

const ALLOWED_BODY_KEYS = new Set([
    'name',
    'email',
    '_replyto',
    'service',
    'type',
    'message',
    '_gotcha',
    '_formDuration',
    '_turnstile',
    'lang'
]);

const FORBIDDEN_PROTO_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

// Valorile acceptate vin din aceeași sursă ca <select id="projectType"> (src/data/site-facts.js); emailurile
// afișează eticheta tradusă, nu codul intern.
/** @type {Map<string, string>} */
const SERVICE_LABEL_KEYS = new Map(ALL_SERVICES.map((service) => [service.value, service.labelKey]));

/**
 * @param {string} value
 * @param {'ro' | 'en'} lang
 */
function serviceLabel(value, lang) {
    const key = SERVICE_LABEL_KEYS.get(value) ?? SERVICE_FALLBACK.labelKey;
    return String(translations[lang][key] ?? value);
}

const CORRELATION_ID_REGEX = /^[a-zA-Z0-9_-]{8,64}$/;
const EMAIL_REGEX = /^[a-zA-Z0-9](?:[a-zA-Z0-9._%+-]{0,62}[a-zA-Z0-9])?@[a-zA-Z0-9](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?)*\.[a-zA-Z]{2,}$/;

function getAllowedOrigins() {
    if (process.env.VERCEL_ENV === 'production') {
        return new Set(PROD_ALLOWED_ORIGINS);
    }
    return new Set([...PROD_ALLOWED_ORIGINS, ...DEV_ALLOWED_ORIGINS]);
}

export function __resetRateLimitMap() {
    rateLimitMap.clear();
}

function normalizeRateLimitIp(ip) {
    const trimmed = typeof ip === 'string' ? ip.trim() : '';
    return (!trimmed || trimmed.toLowerCase() === 'unknown') ? 'global_unknown_ip' : trimmed;
}

function cleanupRateLimits() {
    if (rateLimitMap.size > 500) {
        const now = Date.now();
        for (const [key, record] of rateLimitMap.entries()) {
            if (now - record.startTime > (record.windowMs || RATE_LIMIT_WINDOW_MS)) {
                rateLimitMap.delete(key);
            }
        }
    }
}

function isMemoryRateLimited(fullKey, windowMs = RATE_LIMIT_WINDOW_MS, maxRequests = MAX_REQUESTS_PER_WINDOW) {
    cleanupRateLimits();

    const now = Date.now();
    const record = rateLimitMap.get(fullKey);

    if (!record || now - record.startTime > windowMs) {
        rateLimitMap.set(fullKey, { count: 1, startTime: now, windowMs });
        return false;
    }

    if (record.count >= maxRequests) {
        return true;
    }

    record.count += 1;
    return false;
}

async function isBucketRateLimited(
    redisKey,
    fallbackKey,
    windowSeconds = RATE_LIMIT_WINDOW_SECONDS,
    maxRequests = MAX_REQUESTS_PER_WINDOW
) {
    const kvUrl = (process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL || '').trim();
    const kvToken = (process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN || '').trim();

    if (kvUrl && kvToken) {
        try {
            const res = await fetch(`${kvUrl.replace(/\/$/, '')}/pipeline`, {
                method: 'POST',
                signal: AbortSignal.timeout(1500),
                headers: {
                    'Authorization': `Bearer ${kvToken}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify([
                    ['INCR', redisKey],
                    ['EXPIRE', redisKey, windowSeconds, 'NX']
                ])
            });
            if (res.ok) {
                const data = await res.json();
                const currentCount = Array.isArray(data) && data[0] ? Number(data[0].result) : NaN;
                // Un răspuns 200 cu `{ error }` (sau fără `result`) dă NaN, iar `NaN > max` este false => cerere nelimitată.
                // Fail-closed către limiterul in-memory dacă numărătoarea nu este un număr finit.
                if (Number.isFinite(currentCount)) {
                    return currentCount > maxRequests;
                }
            }
        } catch (_) {
            // Fallback la in-memory store dacă store-ul distribuit nu răspunde în 1.5s
        }
    }

    return isMemoryRateLimited(fallbackKey, windowSeconds * 1000, maxRequests);
}

async function isRateLimited(ip) {
    // În store-ul distribuit ajunge doar o amprentă a IP-ului, nu adresa în clar (vezi textul de confidențialitate).
    const bucketKey = createHash('sha256').update(normalizeRateLimitIp(ip)).digest('hex').slice(0, 24);
    return isBucketRateLimited(`rl:contact:ip:${bucketKey}`, `ip:${bucketKey}`);
}

const GMAIL_DOMAINS = new Set(['gmail.com', 'googlemail.com']);

/**
 * Formă canonică a adresei de email folosită EXCLUSIV pentru chei de rate-limit (nu și pentru trimitere):
 * lowercase, fără sufix `+tag`, iar la gmail.com/googlemail.com fără puncte în partea locală.
 * Altfel `a@x.ro`, `a+1@x.ro`, `A@x.ro` (sau `a.b@gmail.com` / `ab@googlemail.com`) ocolesc limitele per adresă.
 * @param {string} email
 */
function canonicalizeEmail(email) {
    const lowered = String(email).trim().toLowerCase();
    const at = lowered.lastIndexOf('@');
    if (at < 1) return lowered;
    let local = lowered.slice(0, at);
    let domain = lowered.slice(at + 1);
    const plus = local.indexOf('+');
    if (plus > 0) local = local.slice(0, plus);
    if (GMAIL_DOMAINS.has(domain)) {
        local = local.replace(/\./g, '');
        domain = 'gmail.com';
    }
    return `${local}@${domain}`;
}

export function __canonicalizeEmail(email) {
    return canonicalizeEmail(email);
}

function hashEmailForRateLimit(email) {
    return createHash('sha256').update(canonicalizeEmail(email)).digest('hex').slice(0, 24);
}

async function isEmailRateLimited(normalizedEmail) {
    const emailHash = hashEmailForRateLimit(normalizedEmail);
    return isBucketRateLimited(`rl:contact:email:${emailHash}`, `email:${emailHash}`);
}

async function isAdminNotifyGloballyLimited() {
    return isBucketRateLimited(
        'rl:contact:admin-notify:global',
        'admin-notify:global',
        ADMIN_NOTIFY_GLOBAL_WINDOW_SECONDS,
        ADMIN_NOTIFY_GLOBAL_MAX_PER_HOUR
    );
}

// Elimină doar etichetele HTML complete (ex. <b>, </script>); un "<" izolat din text ("x < 5") rămâne intact.
// Ieșirea în email este oricum escapată cu escapeHtml().
const HTML_TAG_REGEX = /<\/?[a-zA-Z!][^<>]*>/g;

const AUTOREPLY_PER_RECIPIENT_WINDOW_SECONDS = 60 * 60; // un auto-răspuns pe oră pentru aceeași adresă
const AUTOREPLY_GLOBAL_WINDOW_SECONDS = 24 * 60 * 60;
const AUTOREPLY_GLOBAL_MAX_PER_DAY = 100;

/**
 * Auto-răspunsul pleacă la adresa introdusă de vizitator, deci formularul nu trebuie să poată fi folosit
 * ca releu de email către terți. Limităm per destinatar (1/oră) și global (100/zi); mesajul către
 * administrator nu este afectat.
 */
async function isAutoReplyLimited(normalizedEmail) {
    const emailHash = hashEmailForRateLimit(normalizedEmail);
    const perRecipient = await isBucketRateLimited(
        `rl:contact:autoreply:${emailHash}`,
        `autoreply:${emailHash}`,
        AUTOREPLY_PER_RECIPIENT_WINDOW_SECONDS,
        1
    );
    if (perRecipient) return true;
    return isBucketRateLimited(
        'rl:contact:autoreply:global',
        'autoreply:global',
        AUTOREPLY_GLOBAL_WINDOW_SECONDS,
        AUTOREPLY_GLOBAL_MAX_PER_DAY
    );
}

function sanitize(str) {
    if (typeof str !== 'string') return '';
    return str.replace(HTML_TAG_REGEX, '').replace(/[\r\n\0]+/g, ' ').trim();
}

// Mesajul păstrează rândurile noi (emailul administratorului îl afișează cu white-space: pre-wrap).
function sanitizeMessage(str) {
    if (typeof str !== 'string') return '';
    return str
        .replace(HTML_TAG_REGEX, '')
        .replace(/\0/g, '')
        .replace(/\r\n?/g, '\n')
        .replace(/\n{3,}/g, '\n\n')
        .trim();
}

function escapeHtml(str) {
    if (typeof str !== 'string') return '';
    return str
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function maskEmail(email) {
    if (typeof email !== 'string') return '***';
    const parts = email.split('@');
    if (parts.length !== 2) return '***';
    const [user, domain] = parts;
    if (!user) return `***@${domain}`;
    const maskedUser = user.length <= 2 ? `${user[0]}*` : `${user[0]}***${user.slice(-1)}`;
    return `${maskedUser}@${domain}`;
}

function maskIp(ip) {
    if (typeof ip !== 'string') return '***';
    const parts = ip.split('.');
    if (parts.length === 4) {
        return `${parts[0]}.${parts[1]}.***.***`;
    }
    return ip.slice(0, 7) + '***';
}

function logStructured(level, event, correlationId, details = {}) {
    const entry = {
        timestamp: new Date().toISOString(),
        correlation_id: correlationId,
        level,
        event,
        ...details
    };
    if (level === 'error') {
        console.error(JSON.stringify(entry));
    } else if (level === 'warn') {
        console.warn(JSON.stringify(entry));
    } else {
        console.info(JSON.stringify(entry));
    }
}

function buildAdminEmailHtml({ name, email, service, lang, message, dateFormatted, clientIp }) {
    return `<!DOCTYPE html>
<html lang="ro">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Mesaj Nou Portofoliu</title>
</head>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f1f5f9; padding: 24px 12px; margin: 0; color: #1e293b;">
  <div style="max-width: 600px; margin: 0 auto; background: #ffffff; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 6px rgba(0,0,0,0.05); border: 1px solid #e2e8f0;">
    <div style="background: #0f172a; padding: 20px 24px; border-bottom: 3px solid #06b6d4;">
      <div style="font-size: 11px; text-transform: uppercase; letter-spacing: 1.5px; font-weight: 700; color: #38bdf8;">
        Portofoliu Militaru Tiberiu Nicolae &bull; Alertă Mesaj Nou
      </div>
      <h1 style="margin: 8px 0 0 0; font-size: 19px; font-weight: 700; color: #ffffff;">
        Solicitare nouă: ${escapeHtml(service)}
      </h1>
    </div>
    <div style="padding: 24px;">
      <p style="color: #475569; font-size: 14px; margin-top: 0; margin-bottom: 20px; line-height: 1.5;">
        A fost recepționat un mesaj nou prin intermediul formularului de contact de pe site:
      </p>
      <table style="width: 100%; border-collapse: collapse; font-size: 13px; border: 1px solid #e2e8f0; border-radius: 8px; overflow: hidden;">
        <tr style="border-bottom: 1px solid #e2e8f0;">
          <td style="padding: 10px 14px; font-weight: 600; color: #0f172a; width: 32%; background: #f8fafc;">Expeditor:</td>
          <td style="padding: 10px 14px; color: #334155;">${escapeHtml(name)}</td>
        </tr>
        <tr style="border-bottom: 1px solid #e2e8f0;">
          <td style="padding: 10px 14px; font-weight: 600; color: #0f172a; background: #f8fafc;">Email:</td>
          <td style="padding: 10px 14px; color: #334155;">
            <a href="mailto:${escapeHtml(email)}" style="color: #0284c7; text-decoration: none; font-weight: 600;">${escapeHtml(email)}</a>
          </td>
        </tr>
        <tr style="border-bottom: 1px solid #e2e8f0;">
          <td style="padding: 10px 14px; font-weight: 600; color: #0f172a; background: #f8fafc;">Serviciu / Tip:</td>
          <td style="padding: 10px 14px; color: #334155;">
            <span style="display: inline-block; padding: 2px 8px; border-radius: 4px; background: #e0f2fe; color: #0369a1; font-weight: 600; font-size: 12px;">${escapeHtml(service)}</span>
          </td>
        </tr>
        <tr style="border-bottom: 1px solid #e2e8f0;">
          <td style="padding: 10px 14px; font-weight: 600; color: #0f172a; background: #f8fafc;">Limba paginii:</td>
          <td style="padding: 10px 14px; color: #334155;">${lang === 'en' ? 'engleză (/en)' : 'română (/)'}</td>
        </tr>
        <tr style="border-bottom: 1px solid #e2e8f0;">
          <td style="padding: 10px 14px; font-weight: 600; color: #0f172a; background: #f8fafc;">Data &amp; Ora:</td>
          <td style="padding: 10px 14px; color: #334155;">${escapeHtml(dateFormatted)} (București)</td>
        </tr>
        <tr style="border-bottom: 1px solid #e2e8f0;">
          <td style="padding: 10px 14px; font-weight: 600; color: #0f172a; background: #f8fafc;">IP Client:</td>
          <td style="padding: 10px 14px; color: #64748b; font-family: monospace; font-size: 12px;">${escapeHtml(clientIp)}</td>
        </tr>
        <tr>
          <td colspan="2" style="padding: 14px; background: #ffffff;">
            <div style="font-weight: 600; color: #0f172a; margin-bottom: 8px;">Conținut Mesaj:</div>
            <div style="background: #f8fafc; border-left: 3px solid #06b6d4; padding: 12px 14px; border-radius: 6px; font-size: 13px; line-height: 1.6; color: #1e293b; white-space: pre-wrap;">${escapeHtml(message)}</div>
          </td>
        </tr>
      </table>
      <div style="margin-top: 20px; padding: 14px; background: #ecfeff; border-radius: 8px; border-left: 4px solid #06b6d4;">
        <span style="font-size: 12px; color: #155e75; display: block; line-height: 1.5;">
          <strong>Răspuns Direct la 1 Click:</strong> Headerul <code>reply_to</code> este configurat direct pe adresa clientului (<code>${escapeHtml(email)}</code>). Când apeși „Răspunde / Reply” în Gmail pe telefon sau PC, mesajul tău va pleca direct către solicitant.
        </span>
      </div>
    </div>
    <div style="background: #f8fafc; padding: 14px 24px; text-align: center; border-top: 1px solid #e2e8f0; font-size: 11px; color: #94a3b8;">
      Platforma Portofoliu Militaru Tiberiu Nicolae &bull; <a href="https://www.tiberiumilitaru.ro" style="color: #0284c7; text-decoration: none;">www.tiberiumilitaru.ro</a>
    </div>
  </div>
</body>
</html>`;
}

// Textele confirmării automate, pe limba paginii de pe care s-a trimis formularul (câmpul `lang`).
const CLIENT_EMAIL_COPY = {
    ro: {
        subject: 'Confirmare primire mesaj — Militaru Tiberiu Nicolae',
        title: 'Confirmare primire mesaj',
        greeting: 'Salut!',
        thanks: 'Îți mulțumesc pentru mesaj. Solicitarea ta privind',
        received: 'a ajuns la mine.',
        reply: translations.ro.form_sub,
        serviceLabel: 'Serviciu solicitat:',
        dateLabel: 'Data înregistrării:',
        timezone: '(ora României)',
        statusLabel: 'Status:',
        status: 'Primit, în analiză',
        urgentTitle: 'Ai o urgență sau un termen strâns?',
        urgentText: 'Îmi poți scrie direct pe WhatsApp:',
        urgentButton: `Scrie-mi pe WhatsApp (${CONTACT.phoneDisplay})`,
        role: 'Dezvoltator full-stack și consultant IT',
        phoneLabel: 'Telefon',
        footer: 'Confirmare automată trimisă de www.tiberiumilitaru.ro · Ploiești, România'
    },
    en: {
        subject: 'We received your message — Militaru Tiberiu Nicolae',
        title: 'Message received',
        greeting: 'Hi!',
        thanks: 'Thank you for your message. Your request about',
        received: 'has reached me.',
        reply: translations.en.form_sub,
        serviceLabel: 'Requested service:',
        dateLabel: 'Received on:',
        timezone: '(Romania time)',
        statusLabel: 'Status:',
        status: 'Received, under review',
        urgentTitle: 'Urgent issue or a tight deadline?',
        urgentText: 'You can message me directly on WhatsApp:',
        urgentButton: `Message me on WhatsApp (${CONTACT.phoneDisplay})`,
        role: 'Full-stack developer and IT consultant',
        phoneLabel: 'Phone',
        footer: 'Automatic confirmation sent by www.tiberiumilitaru.ro · Ploiești, Romania'
    }
};

// Nu repetăm numele introdus de vizitator în auto-răspuns: ar permite inserarea de text arbitrar într-un email
// trimis de pe domeniul nostru către o terță persoană.
function buildClientEmailHtml({ service, dateFormatted, lang }) {
    const copy = CLIENT_EMAIL_COPY[lang === 'en' ? 'en' : 'ro'];
    const email = escapeHtml(CONTACT.email);
    return `<!DOCTYPE html>
<html lang="${lang === 'en' ? 'en' : 'ro'}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(copy.subject)}</title>
</head>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #070d19; padding: 24px 12px; margin: 0; color: #f1f5f9;">
  <div style="max-width: 600px; margin: 0 auto; background: #0f172a; border-radius: 12px; overflow: hidden; box-shadow: 0 10px 25px rgba(0,0,0,0.5); border: 1px solid #1e293b;">
    <div style="background: #0b1120; padding: 24px; border-bottom: 3px solid #06b6d4; text-align: center;">
      <div style="font-size: 11px; text-transform: uppercase; letter-spacing: 2px; font-weight: 700; color: #38bdf8;">
        Militaru Tiberiu Nicolae &bull; ${escapeHtml(copy.role)}
      </div>
      <h1 style="margin: 10px 0 0 0; font-size: 20px; font-weight: 700; color: #ffffff;">
        ${escapeHtml(copy.title)}
      </h1>
    </div>
    <div style="padding: 24px;">
      <p style="color: #cbd5e1; font-size: 15px; margin-top: 0; line-height: 1.6;">
        ${escapeHtml(copy.greeting)}
      </p>
      <p style="color: #94a3b8; font-size: 14px; line-height: 1.6;">
        ${escapeHtml(copy.thanks)} <strong style="color: #22d3ee;">${escapeHtml(service)}</strong> ${escapeHtml(copy.received)}
      </p>
      <p style="color: #94a3b8; font-size: 14px; line-height: 1.6;">
        ${escapeHtml(copy.reply)}
      </p>

      <div style="margin: 22px 0; padding: 14px 16px; background: #131d31; border: 1px solid #1e293b; border-radius: 8px;">
        <table style="width: 100%; border-collapse: collapse; font-size: 13px;">
          <tr>
            <td style="color: #64748b; padding: 4px 0; width: 40%;">${escapeHtml(copy.serviceLabel)}</td>
            <td style="color: #f1f5f9; font-weight: 600; padding: 4px 0;">${escapeHtml(service)}</td>
          </tr>
          <tr>
            <td style="color: #64748b; padding: 4px 0;">${escapeHtml(copy.dateLabel)}</td>
            <td style="color: #f1f5f9; padding: 4px 0;">${escapeHtml(dateFormatted)} ${escapeHtml(copy.timezone)}</td>
          </tr>
          <tr>
            <td style="color: #64748b; padding: 4px 0;">${escapeHtml(copy.statusLabel)}</td>
            <td style="color: #34d399; font-weight: 600; padding: 4px 0;">&bull; ${escapeHtml(copy.status)}</td>
          </tr>
        </table>
      </div>

      <div style="margin-top: 24px; padding: 18px; background: #082f49; border: 1px solid #0284c7; border-radius: 10px; text-align: center;">
        <div style="font-size: 13px; font-weight: 600; color: #7dd3fc; margin-bottom: 6px;">
          ${escapeHtml(copy.urgentTitle)}
        </div>
        <p style="font-size: 12px; color: #bae6fd; margin: 0 0 14px 0; line-height: 1.5;">
          ${escapeHtml(copy.urgentText)}
        </p>
        <a href="https://wa.me/${CONTACT.whatsappNumber}" target="_blank" rel="noopener noreferrer" style="display: inline-block; background: #06b6d4; color: #082f49; font-weight: 700; font-size: 13px; padding: 10px 20px; border-radius: 6px; text-decoration: none;">
          ${escapeHtml(copy.urgentButton)}
        </a>
      </div>

      <div style="margin-top: 24px; padding-top: 18px; border-top: 1px solid #1e293b; color: #94a3b8; font-size: 13px; line-height: 1.6;">
        <strong style="color: #f1f5f9;">Militaru Tiberiu Nicolae</strong><br />
        <span style="color: #64748b; font-size: 12px;">${escapeHtml(copy.role)}</span><br />
        <span style="color: #64748b; font-size: 12px;">Website: <a href="${CONTACT.siteUrl}" style="color: #38bdf8; text-decoration: none;">www.tiberiumilitaru.ro</a> &bull; Email: <a href="mailto:${email}" style="color: #38bdf8; text-decoration: none;">${email}</a> &bull; ${escapeHtml(copy.phoneLabel)}: ${escapeHtml(CONTACT.phoneDisplay)}</span>
      </div>
    </div>
    <div style="background: #090e1a; padding: 14px 24px; text-align: center; border-top: 1px solid #1e293b; font-size: 11px; color: #64748b;">
      ${escapeHtml(copy.footer)}
    </div>
  </div>
</body>
</html>`;
}

/**
 * Valoare sigură pentru loguri: valorile controlate de client nu se loghează nelimitat.
 * @param {unknown} value
 */
function safeLogValue(value) {
    if (typeof value === 'string') return value.length > 100 ? `${value.slice(0, 100)}…` : value;
    if (typeof value === 'number') return Number.isFinite(value) ? value : 'non-finite-number';
    return typeof value;
}

/**
 * Verifică tokenul Cloudflare Turnstile pe server. Fail-closed: orice eroare, timeout sau răspuns neașteptat = respins.
 * @param {string} secret
 * @param {string} token
 * @returns {Promise<'ok' | 'invalid' | 'unavailable'>}
 */
async function verifyTurnstileToken(secret, token) {
    try {
        const res = await fetch(TURNSTILE_VERIFY_URL, {
            method: 'POST',
            signal: AbortSignal.timeout(TURNSTILE_VERIFY_TIMEOUT_MS),
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ secret, response: token })
        });
        if (!res.ok) return 'unavailable';
        const data = await res.json();
        if (!data || data.success !== true) return 'invalid';
        // În producție tokenul trebuie emis pe domeniul site-ului și pentru formularul de contact; altfel un token
        // rezolvat pe alt site (cu aceeași cheie) sau pentru altă acțiune ar fi acceptat.
        if (process.env.VERCEL_ENV === 'production'
            && (!PRODUCTION_HOSTS.includes(String(data.hostname)) || data.action !== TURNSTILE_ACTION)) {
            return 'invalid';
        }
        return 'ok';
    } catch (_) {
        return 'unavailable';
    }
}

function sendProblem(res, status, title, detail, correlationId, invalidParams = []) {
    if (typeof res.setHeader === 'function') {
        res.setHeader('Content-Type', 'application/problem+json');
        res.setHeader('Cache-Control', 'no-store, max-age=0');
        res.setHeader('X-Correlation-ID', correlationId);
    }
    const payload = {
        type: `https://www.tiberiumilitaru.ro/problems/http-${status}`,
        title,
        status,
        detail,
        instance: '/api/contact',
        correlation_id: correlationId,
        error: detail
    };
    if (invalidParams.length > 0) {
        payload.invalid_params = invalidParams;
    }
    return res.status(status).json(payload);
}

/**
 * IP-ul clientului pentru rate-limit. Pe Vercel se folosește EXCLUSIV `x-vercel-forwarded-for` (setat/suprascris de edge);
 * `x-forwarded-for` și `x-real-ip` sunt controlabile de client și nu sunt de încredere acolo (fără ele => bucket partajat).
 * În afara Vercel (dev local/teste) rămâne lanțul de fallback.
 */
function resolveClientIp(req) {
    const vercelForwarded = req.headers?.['x-vercel-forwarded-for'];
    const fromVercel = typeof vercelForwarded === 'string' && vercelForwarded.trim()
        ? vercelForwarded.split(',')[0].trim()
        : '';
    if (process.env.VERCEL) {
        return fromVercel || 'unknown';
    }
    const forwarded = req.headers?.['x-forwarded-for'];
    const realIp = req.headers?.['x-real-ip'];
    return fromVercel
        || req.socket?.remoteAddress
        || (typeof forwarded === 'string' && forwarded.trim() ? forwarded.split(',')[0].trim() : '')
        || (typeof realIp === 'string' && realIp.trim() ? realIp.trim() : '')
        || 'unknown';
}

function validateContactStructure(rawBody) {
    if (rawBody === null || typeof rawBody !== 'object' || Array.isArray(rawBody)) {
        return { ok: false, status: 400, title: 'Validation Error', detail: 'Structura cererii trebuie să fie un obiect JSON valid.', invalidParams: [{ name: 'body', reason: 'Obiect JSON invalid.' }] };
    }
    const proto = Object.getPrototypeOf(rawBody);
    if (proto !== Object.prototype && proto !== null) {
        return { ok: false, status: 400, title: 'Validation Error', detail: 'Structură de obiect nepermisă.', invalidParams: [{ name: 'body', reason: 'Prototip neautorizat.' }] };
    }

    const keys = Object.getOwnPropertyNames(rawBody);
    for (const key of keys) {
        if (FORBIDDEN_PROTO_KEYS.has(key) || !ALLOWED_BODY_KEYS.has(key)) {
            return {
                ok: false,
                status: 400,
                title: 'Validation Error',
                detail: 'Cererea conține câmpuri neautorizate.',
                invalidParams: [{ name: key, reason: 'Câmp nepermis în payload.' }]
            };
        }
    }

    if (Buffer.byteLength(JSON.stringify(rawBody), 'utf8') > MAX_PAYLOAD_BYTES) {
        return { ok: false, status: 413, title: 'Payload Too Large', detail: 'Dimensiunea cererii depășește limita admisă.', invalidParams: [] };
    }

    return { ok: true, body: rawBody };
}

async function sendResendEmail({ apiKey, from, to, replyTo, subject, html }) {
    return fetch('https://api.resend.com/emails', {
        method: 'POST',
        signal: AbortSignal.timeout(RESEND_TIMEOUT_MS),
        headers: {
            'Authorization': `Bearer ${apiKey}`,
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({
            from,
            to,
            reply_to: replyTo,
            subject,
            html
        })
    });
}

export default async function handler(req, res) {
    const incomingCorrId = typeof req.headers?.['x-correlation-id'] === 'string'
        ? req.headers['x-correlation-id'].trim()
        : '';
    const correlationId = CORRELATION_ID_REGEX.test(incomingCorrId)
        ? incomingCorrId
        : `msg_${randomUUID().replace(/-/g, '').slice(0, 12)}`;

    if (typeof res.setHeader === 'function') {
        res.setHeader('Cache-Control', 'no-store, max-age=0');
        res.setHeader('X-Correlation-ID', correlationId);
    }

    // 1. CORS Origin, Sec-Fetch-Site & Preflight Validation
    const allowedOrigins = getAllowedOrigins();
    const origin = typeof req.headers?.['origin'] === 'string' ? req.headers['origin'].trim() : '';
    const secFetchSite = typeof req.headers?.['sec-fetch-site'] === 'string'
        ? req.headers['sec-fetch-site'].trim().toLowerCase()
        : '';

    if (origin && !allowedOrigins.has(origin)) {
        logStructured('warn', 'Forbidden origin blocked', correlationId, { origin: safeLogValue(origin) });
        return sendProblem(res, 403, 'Forbidden Origin', 'Originea cererii nu este autorizată.', correlationId);
    }
    if (secFetchSite && !ALLOWED_FETCH_SITES.has(secFetchSite)) {
        logStructured('warn', 'Forbidden cross-site fetch blocked', correlationId, { secFetchSite: safeLogValue(secFetchSite) });
        return sendProblem(res, 403, 'Forbidden Origin', 'Originea cererii nu este autorizată.', correlationId);
    }
    if (origin && allowedOrigins.has(origin) && typeof res.setHeader === 'function') {
        res.setHeader('Access-Control-Allow-Origin', origin);
        res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
        res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Accept, X-Correlation-ID');
        res.setHeader('Vary', 'Origin');
    }

    if (req.method === 'OPTIONS') {
        return res.status(204).end();
    }

    // 2. Doar cereri POST permise + Origin obligatoriu pe POST.
    // `Origin` este doar un control CORS/CSRF pentru browsere; clienții non-browser îl pot falsifica, deci NU este
    // măsură anti-abuz (aceea sunt Turnstile + rate-limit pe IP/email + plafonul global).
    if (req.method !== 'POST') {
        return sendProblem(res, 405, 'Method Not Allowed', 'Method Not Allowed', correlationId);
    }

    if (!origin || !allowedOrigins.has(origin)) {
        logStructured('warn', 'Missing or disallowed Origin on POST blocked', correlationId, { origin: origin ? safeLogValue(origin) : 'missing' });
        return sendProblem(res, 403, 'Forbidden Origin', 'Originea cererii nu este autorizată.', correlationId);
    }

    const contentType = typeof req.headers?.['content-type'] === 'string'
        ? req.headers['content-type'].trim().toLowerCase()
        : '';
    if ((process.env.VERCEL && !contentType.startsWith('application/json')) || (contentType && !contentType.startsWith('application/json'))) {
        return sendProblem(res, 415, 'Unsupported Media Type', 'Cererea trebuie transmisă în format application/json.', correlationId);
    }

    // 2.1 Sliding Window Rate Limiting per IP (Anti-flood / DoS defense)
    const clientIp = resolveClientIp(req);
    if (await isRateLimited(clientIp)) {
        logStructured('warn', 'Rate limit exceeded for IP', correlationId, { ip: maskIp(clientIp) });
        return sendProblem(res, 429, 'Too Many Requests', 'Prea multe cereri. Te rog să aștepți un minut înainte de a trimite din nou.', correlationId);
    }

    // 2.2 Denial-of-Wallet Payload Size Guard (max 16 KB pre-parse header + post-parse verify)
    // Un header invalid (non-numeric) este respins; pe Vercel, lipsa lui (ex. transfer chunked) la fel, ca limita de
    // 16 KB să nu poată fi ocolită până la verificarea de după parsare.
    const rawContentLength = req.headers?.['content-length'];
    if (rawContentLength === undefined || rawContentLength === '') {
        if (process.env.VERCEL) {
            return sendProblem(res, 411, 'Length Required', 'Cererea trebuie să conțină antetul Content-Length.', correlationId);
        }
    } else if (!/^\d{1,9}$/.test(String(rawContentLength).trim())) {
        return sendProblem(res, 400, 'Validation Error', 'Antet Content-Length invalid.', correlationId);
    }
    const contentLength = Number(rawContentLength || 0);
    if (contentLength > MAX_PAYLOAD_BYTES) {
        logStructured('warn', 'Payload size limit exceeded', correlationId, { ip: maskIp(clientIp), contentLength: safeLogValue(contentLength) });
        return sendProblem(res, 413, 'Payload Too Large', 'Dimensiunea cererii depășește limita admisă.', correlationId);
    }

    try {
        // 3. Validare strictă structură & anti-Prototype Pollution
        const structureCheck = validateContactStructure(req.body);
        if (!structureCheck.ok) {
            return sendProblem(
                res,
                structureCheck.status,
                structureCheck.title,
                structureCheck.detail,
                correlationId,
                structureCheck.invalidParams
            );
        }
        const { body } = structureCheck;

        // 4. Honeypot check (Capcană bot invizibilă pe server)
        if (body._gotcha !== undefined && typeof body._gotcha !== 'string') {
            return sendProblem(res, 400, 'Validation Error', 'Câmp invalid.', correlationId, [{ name: '_gotcha', reason: 'Tip invalid.' }]);
        }
        if (typeof body._gotcha === 'string' && body._gotcha.trim() !== '') {
            logStructured('warn', 'Bot trapped via honeypot field', correlationId, { ip: maskIp(clientIp) });
            return res.status(200).json({ success: true, message: 'Mesajul a fost recepționat.' });
        }

        // 4.1 Time-based bot defense (Submisiile fără durată, non-finite sau < 1.2s sunt neutralizate silențios)
        if (
            typeof body._formDuration !== 'number'
            || !Number.isFinite(body._formDuration)
            || body._formDuration < MIN_HUMAN_INTERACTION_MS
            || body._formDuration > MAX_HUMAN_INTERACTION_MS
        ) {
            logStructured('warn', 'Bot trapped via invalid or missing submission duration threshold', correlationId, {
                ip: maskIp(clientIp),
                durationMs: safeLogValue(body._formDuration)
            });
            return res.status(200).json({ success: true, message: 'Mesajul a fost recepționat.' });
        }

        // 4.2 Validare tipuri & sanitizare la graniță
        if (typeof body.name !== 'string') {
            return sendProblem(res, 400, 'Validation Error', 'Numele trebuie să conțină între 2 și 100 de caractere.', correlationId, [{ name: 'name', reason: 'Text invalid.' }]);
        }
        if (typeof body.email !== 'string') {
            return sendProblem(res, 400, 'Validation Error', 'Adresă de email invalidă.', correlationId, [{ name: 'email', reason: 'Text invalid.' }]);
        }
        if (typeof body.message !== 'string') {
            return sendProblem(res, 400, 'Validation Error', 'Mesajul trebuie să aibă între 10 și 5000 de caractere.', correlationId, [{ name: 'message', reason: 'Text invalid.' }]);
        }

        const sanitizedName = sanitize(body.name);
        const sanitizedEmail = sanitize(body.email);
        const rawServiceInput = body.service !== undefined ? body.service : (body.type !== undefined ? body.type : 'General');
        const rawService = typeof rawServiceInput === 'string' ? sanitize(rawServiceInput) : 'General';
        const sanitizedType = SERVICE_LABEL_KEYS.has(rawService) ? rawService : SERVICE_FALLBACK.value;
        const replyLang = body.lang === 'en' ? 'en' : 'ro';
        const sanitizedMessage = sanitizeMessage(body.message);

        if (!sanitizedName || sanitizedName.length < 2 || sanitizedName.length > 100) {
            return sendProblem(res, 400, 'Validation Error', 'Numele trebuie să conțină între 2 și 100 de caractere.', correlationId, [{ name: 'name', reason: 'Lungime între 2 și 100 de caractere.' }]);
        }

        if (!sanitizedEmail || !EMAIL_REGEX.test(sanitizedEmail) || sanitizedEmail.length > 120) {
            return sendProblem(res, 400, 'Validation Error', 'Adresă de email invalidă.', correlationId, [{ name: 'email', reason: 'Format email invalid.' }]);
        }

        if (!sanitizedMessage || sanitizedMessage.length < 10 || sanitizedMessage.length > 5000) {
            return sendProblem(res, 400, 'Validation Error', 'Mesajul trebuie să aibă între 10 și 5000 de caractere.', correlationId, [{ name: 'message', reason: 'Lungime între 10 și 5000 de caractere.' }]);
        }

        // 4.3 Configurare server (fail-closed înainte de orice consum de cotă sau apel extern)
        const rawKey = process.env.RESEND_API_KEY || process.env.RESENDAPIKEY || '';
        const apiKey = typeof rawKey === 'string' ? rawKey.trim() : '';
        const adminRecipient = (process.env.ADMIN_NOTIFICATION_EMAIL || '').trim();
        const turnstileSecret = (process.env.TURNSTILE_SECRET_KEY || '').trim();
        const fromEmail = process.env.NOTIFICATION_FROM_EMAIL || `Militaru Tiberiu Nicolae <${CONTACT.email}>`;

        if (!apiKey) {
            logStructured('error', 'Configuration error: RESEND_API_KEY is missing in environment variables', correlationId);
            return sendProblem(res, 500, 'Configuration Error', 'Eroare de configurare server. Te rog să mă contactezi direct pe WhatsApp sau email.', correlationId);
        }
        if (!adminRecipient || !EMAIL_REGEX.test(adminRecipient)) {
            logStructured('error', 'Configuration error: ADMIN_NOTIFICATION_EMAIL is missing or invalid', correlationId);
            return sendProblem(res, 500, 'Configuration Error', 'Eroare de configurare server. Te rog să mă contactezi direct pe WhatsApp sau email.', correlationId);
        }
        if (!turnstileSecret) {
            logStructured('error', 'Configuration error: TURNSTILE_SECRET_KEY is missing in environment variables', correlationId);
            return sendProblem(res, 500, 'Configuration Error', 'Eroare de configurare server. Te rog să mă contactezi direct pe WhatsApp sau email.', correlationId);
        }

        // 4.4 Verificare Cloudflare Turnstile (anti-bot real, server-side; `_formDuration`/`_gotcha` sunt doar euristici client)
        const turnstileToken = body._turnstile;
        if (typeof turnstileToken !== 'string' || !turnstileToken || turnstileToken.length > TURNSTILE_MAX_TOKEN_LENGTH) {
            logStructured('warn', 'Turnstile token missing or malformed', correlationId, { ip: maskIp(clientIp), tokenType: safeLogValue(turnstileToken) });
            return sendProblem(res, 400, 'Validation Error', 'Verificarea anti-bot lipsește sau a expirat. Te rog să reîncerci.', correlationId, [{ name: '_turnstile', reason: 'Token anti-bot lipsă sau invalid.' }]);
        }
        const turnstileResult = await verifyTurnstileToken(turnstileSecret, turnstileToken);
        if (turnstileResult === 'invalid') {
            logStructured('warn', 'Turnstile verification rejected', correlationId, { ip: maskIp(clientIp) });
            return sendProblem(res, 400, 'Validation Error', 'Verificarea anti-bot a eșuat. Te rog să reîncerci.', correlationId, [{ name: '_turnstile', reason: 'Token anti-bot lipsă sau invalid.' }]);
        }
        if (turnstileResult === 'unavailable') {
            logStructured('error', 'Turnstile verification unavailable (fail-closed)', correlationId);
            return sendProblem(res, 503, 'Service Unavailable', 'Verificarea anti-bot este temporar indisponibilă. Te rog să reîncerci sau să mă contactezi direct pe WhatsApp.', correlationId);
        }

        // 4.5 Rate limiting secundar per destinatar/email canonic (flood distribuit multi-IP, fără bypass prin alias)
        if (await isEmailRateLimited(sanitizedEmail)) {
            logStructured('warn', 'Rate limit exceeded for email', correlationId, { clientEmail: maskEmail(sanitizedEmail) });
            return sendProblem(res, 429, 'Too Many Requests', 'Prea multe cereri pentru această adresă. Te rog să aștepți un minut înainte de a trimite din nou.', correlationId);
        }

        // 4.6 Plafon global pe notificările către administrator, înainte de orice trimitere Resend
        if (await isAdminNotifyGloballyLimited()) {
            logStructured('warn', 'Global admin notification cap reached', correlationId, { ip: maskIp(clientIp) });
            return sendProblem(res, 429, 'Too Many Requests', 'Serviciul primește prea multe mesaje în acest moment. Te rog să încerci mai târziu sau să mă contactezi direct pe WhatsApp.', correlationId);
        }

        const dateFormatted = new Date().toLocaleString('ro-RO', { timeZone: 'Europe/Bucharest' });
        const maskedClientIp = maskIp(clientIp);

        // 6. Expediere Alerta Administrator (Critică)
        const adminServiceLabel = serviceLabel(sanitizedType, 'ro');
        const adminSubject = `[Militaru Tiberiu Nicolae] Mesaj nou de la ${sanitizedName} (${adminServiceLabel})`;
        const adminEmailHtml = buildAdminEmailHtml({
            name: sanitizedName,
            email: sanitizedEmail,
            service: adminServiceLabel,
            lang: replyLang,
            message: sanitizedMessage,
            dateFormatted,
            clientIp: maskedClientIp
        });

        const adminRes = await sendResendEmail({
            apiKey,
            from: fromEmail,
            to: [adminRecipient],
            replyTo: sanitizedEmail,
            subject: adminSubject,
            html: adminEmailHtml
        });

        if (!adminRes.ok) {
            logStructured('error', 'Resend API admin notification failed', correlationId, {
                status: adminRes.status
            });
            return sendProblem(res, 502, 'Bad Gateway', 'Eroare la transmiterea email-ului către serverul de mesagerie.', correlationId);
        }

        let adminData = null;
        try {
            adminData = await adminRes.json();
        } catch (_) {
            adminData = null;
        }

        logStructured('info', 'Admin notification delivered via Resend', correlationId, {
            resendId: adminData?.id,
            service: sanitizedType,
            clientEmail: maskEmail(sanitizedEmail)
        });

        // 7. Expediere Confirmare Automată Client (Dual-Dispatch Non-Blocant)
        try {
            if (await isAutoReplyLimited(sanitizedEmail)) {
                logStructured('warn', 'Client auto-responder skipped by rate limit', correlationId, {
                    clientEmail: maskEmail(sanitizedEmail)
                });
                return res.status(200).json({ success: true, message: 'Mesajul tău a fost transmis cu succes!' });
            }

            const clientCopy = CLIENT_EMAIL_COPY[replyLang];
            const clientSubject = clientCopy.subject;
            const clientEmailHtml = buildClientEmailHtml({
                service: serviceLabel(sanitizedType, replyLang),
                dateFormatted: new Date().toLocaleString(replyLang === 'en' ? 'en-GB' : 'ro-RO', { timeZone: 'Europe/Bucharest' }),
                lang: replyLang
            });

            const clientRes = await sendResendEmail({
                apiKey,
                from: fromEmail,
                to: [sanitizedEmail],
                replyTo: adminRecipient,
                subject: clientSubject,
                html: clientEmailHtml
            });

            if (!clientRes.ok) {
                logStructured('warn', 'Client auto-responder rejected by Resend', correlationId, {
                    status: clientRes.status
                });
            } else {
                logStructured('info', 'Client auto-responder sent successfully', correlationId, {
                    clientEmail: maskEmail(sanitizedEmail)
                });
            }
        } catch (autoReplyError) {
            // Nu blocăm răspunsul de succes către client dacă auto-responderul opțional eșuează sau dă timeout
            logStructured('warn', 'Client auto-responder failed or timed out', correlationId, {
                errorName: autoReplyError instanceof Error ? autoReplyError.name : 'AutoReplyError'
            });
        }

        // 8. Răspuns de succes confirmat către frontend
        return res.status(200).json({ success: true, message: 'Mesajul tău a fost transmis cu succes!' });

    } catch (error) {
        logStructured('error', 'Unexpected server error in contact handler', correlationId, {
            errorName: error instanceof Error ? error.name : 'UnknownError'
        });
        return sendProblem(res, 500, 'Internal Server Error', 'A apărut o eroare neașteptată la procesarea solicitării.', correlationId);
    }
}
