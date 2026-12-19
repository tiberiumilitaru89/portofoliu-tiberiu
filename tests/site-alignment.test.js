// @ts-check
/**
 * Teste de aliniere „cap-coadă": aceleași fapte (servicii, stack, proiecte, CV, contact, confidențialitate) în pagină,
 * în /en, în vizualizarea 3D, în emailuri, în JSON-LD și în fișierele publice. Doar API-urile 3rd-party (Turnstile,
 * Resend, Upstash) sunt simulate, prin globalThis.fetch.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import contactHandler, { __resetRateLimitMap } from '../api/contact.js';
import { renderPage } from '../build/render-language.js';
import { buildJsonLd } from '../build/json-ld.js';
import { buildCvModel } from '../build/cv/cv-model.js';
import { renderCvHtml } from '../build/cv/cv-template.js';
import { buildCardModel } from '../build/card/card-model.js';
import { renderBackSvg, renderFrontSvg } from '../build/card/card-svg.js';
import { META, translations } from '../src/data/i18n.js';
import { PROJECTS } from '../src/data/projects.js';
import { ALL_SERVICES, CV_FILES, DECLARED_STACK, SERVICE_OPTIONS } from '../src/data/site-facts.js';
import { contactResultMessage, sendContact } from '../src/contact-client.js';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (/** @type {string} */ rel) => fs.readFileSync(path.join(ROOT_DIR, rel), 'utf8');
const stripTags = (/** @type {string} */ v) => v.replace(/<[^>]*>/g, '');

const TURNSTILE_OK = 'ts_valid_token';
process.env.ADMIN_NOTIFICATION_EMAIL = 'admin@exemplu.ro';
process.env.TURNSTILE_SECRET_KEY = 'ts_secret_test';
process.env.RESEND_API_KEY = 'stub-resend-key';
for (const key of ['UPSTASH_REDIS_REST_URL', 'UPSTASH_REDIS_REST_TOKEN', 'KV_REST_API_URL', 'KV_REST_API_TOKEN', 'VERCEL', 'VERCEL_ENV']) {
    delete process.env[key];
}

/**
 * Fetch simulat: Turnstile (cu hostname/acțiune configurabile), Upstash (opțional) și Resend.
 * @param {{ hostname?: string, action?: string, onUpstash?: (body: string) => Response }} [opts]
 */
function installFetch(opts = {}) {
    const original = globalThis.fetch;
    /** @type {Array<{ to: string[], subject: string, html: string }>} */
    const resend = [];
    globalThis.fetch = async (url, init) => {
        const u = String(url);
        if (u.startsWith('https://challenges.cloudflare.com/')) {
            const body = JSON.parse(String(init?.body ?? '{}'));
            const success = body.response === TURNSTILE_OK;
            return new Response(JSON.stringify(success
                ? { success, hostname: opts.hostname ?? 'www.tiberiumilitaru.ro', action: opts.action ?? 'contact' }
                : { success }), { status: 200 });
        }
        if (u.endsWith('/pipeline') && opts.onUpstash) return opts.onUpstash(String(init?.body ?? ''));
        const parsed = JSON.parse(String(init?.body ?? '{}'));
        resend.push({ to: parsed.to, subject: parsed.subject, html: parsed.html });
        return new Response(JSON.stringify({ id: 'email_test_id' }), { status: 200 });
    };
    return { resend, restore: () => { globalThis.fetch = original; } };
}

/**
 * @param {{ ip?: string, body?: Record<string, unknown>, headers?: Record<string, string | undefined> }} [o]
 */
async function post(o = {}) {
    const body = {
        name: 'Client Test', email: 'client@exemplu.ro', service: 'mvp_saas_web',
        message: 'Mesaj valid pentru testele de aliniere.', _formDuration: 2500, _gotcha: '', _turnstile: TURNSTILE_OK,
        ...(o.body ?? {})
    };
    /** @type {Record<string, string | undefined>} */
    const headers = {
        origin: 'https://www.tiberiumilitaru.ro',
        'content-type': 'application/json',
        'content-length': String(Buffer.byteLength(JSON.stringify(body), 'utf8')),
        'x-vercel-forwarded-for': o.ip ?? '203.0.113.9',
        ...(o.headers ?? {})
    };
    for (const [k, v] of Object.entries(headers)) if (v === undefined) delete headers[k];
    let statusCode = 200;
    /** @type {any} */
    let payload = null;
    const res = {
        setHeader() { return res; },
        status(/** @type {number} */ c) { statusCode = c; return res; },
        json(/** @type {any} */ p) { payload = p; return res; },
        end() { return res; }
    };
    await contactHandler({ method: 'POST', headers, body }, res);
    return { statusCode, body: payload };
}

test('A1. [ALIGN-SVC] Opțiunile din formular = SERVICE_OPTIONS (ordine, etichete); serverul acceptă exact ALL_SERVICES', async () => {
    const html = read('index.html');
    const select = html.match(/<select id="projectType"[\s\S]*?<\/select>/)?.[0] ?? '';
    const values = [...select.matchAll(/<option value="([^"]+)"/g)].map((m) => m[1]);
    assert.deepEqual(values, SERVICE_OPTIONS.map((s) => s.value), 'ordinea și valorile din <select>');
    for (const { labelKey } of ALL_SERVICES) {
        for (const lang of /** @type {const} */ (['ro', 'en'])) {
            assert.ok(translations[lang][labelKey], `eticheta ${labelKey} există în ${lang}`);
        }
    }
    __resetRateLimitMap();
    const { resend, restore } = installFetch();
    try {
        for (const [i, svc] of ALL_SERVICES.entries()) {
            const r = await post({ ip: `198.51.100.${10 + i}`, body: { email: `svc${i}@exemplu.ro`, service: svc.value } });
            assert.equal(r.statusCode, 200, svc.value);
        }
        const adminSubjects = resend.filter((c) => c.to.includes('admin@exemplu.ro')).map((c) => c.subject);
        ALL_SERVICES.forEach((svc, i) => {
            assert.ok(adminSubjects[i].includes(`(${translations.ro[svc.labelKey]})`), `subiect admin cu eticheta pentru ${svc.value}`);
        });
    } finally {
        restore();
    }
});

test('A2. [ALIGN-MAIL] Confirmarea către client e în engleză pentru /en, cu eticheta serviciului, nu codul', async () => {
    __resetRateLimitMap();
    const { resend, restore } = installFetch();
    try {
        assert.equal((await post({ ip: '198.51.100.40', body: { email: 'en@exemplu.ro', lang: 'en', service: 'ai_second_brain' } })).statusCode, 200);
        assert.equal((await post({ ip: '198.51.100.41', body: { email: 'ro@exemplu.ro', service: 'ai_second_brain' } })).statusCode, 200);
        const en = resend.find((c) => c.to.includes('en@exemplu.ro'));
        const ro = resend.find((c) => c.to.includes('ro@exemplu.ro'));
        assert.ok(en && ro);
        assert.match(en.subject, /We received your message/);
        assert.ok(en.html.includes('lang="en"') && en.html.includes('Full-stack developer and IT consultant'));
        assert.ok(en.html.includes(translations.en.opt_ai.replaceAll('&', '&amp;')), 'eticheta EN a serviciului');
        assert.ok(ro.html.includes('lang="ro"') && ro.html.includes('Dezvoltator full-stack și consultant IT'));
        for (const mail of [en, ro]) {
            assert.ok(!mail.html.includes('ai_second_brain'), 'codul intern nu apare în confirmare');
            assert.ok(!/Web Developer & IT Consultant/.test(mail.html), 'semnătura veche a dispărut');
        }
        const admin = resend.filter((c) => c.to.includes('admin@exemplu.ro'));
        assert.ok(admin[0].html.includes('engleză (/en)') && admin[1].html.includes('română (/)'), 'adminul vede limba paginii');
    } finally {
        restore();
    }
});

test('A3. [SEC-001] În producție, tokenul Turnstile emis pe alt domeniu sau pentru altă acțiune => 400, zero emailuri', async () => {
    process.env.VERCEL_ENV = 'production';
    try {
        for (const [i, claims] of [{ hostname: 'evil.example' }, { action: 'login' }].entries()) {
            __resetRateLimitMap();
            const { resend, restore } = installFetch(claims);
            try {
                const r = await post({ ip: `198.51.100.${50 + i}`, body: { email: `ts${i}@exemplu.ro` } });
                assert.equal(r.statusCode, 400, JSON.stringify(claims));
                assert.equal(resend.length, 0);
            } finally {
                restore();
            }
        }
        __resetRateLimitMap();
        const ok = installFetch();
        try {
            assert.equal((await post({ ip: '198.51.100.59', body: { email: 'ts-ok@exemplu.ro' } })).statusCode, 200);
        } finally {
            ok.restore();
        }
    } finally {
        delete process.env.VERCEL_ENV;
    }
    const turnstileSrc = read('src/turnstile.js');
    assert.ok(turnstileSrc.includes('action: TURNSTILE_ACTION'), 'widgetul trimite acțiunea verificată pe server');
});

test('A4. [SEC-005] Content-Length invalid => 400; lipsă pe Vercel => 411; nimic trimis', async () => {
    __resetRateLimitMap();
    const { resend, restore } = installFetch();
    try {
        for (const bad of ['abc', '-5', '12.5', '1e3']) {
            assert.equal((await post({ headers: { 'content-length': bad } })).statusCode, 400, bad);
        }
        process.env.VERCEL = '1';
        assert.equal((await post({ headers: { 'content-length': undefined } })).statusCode, 411);
        assert.equal(resend.length, 0);
    } finally {
        delete process.env.VERCEL;
        restore();
    }
});

test('A5. [PRIV-001] Store-ul distribuit primește doar amprente: nici IP-ul, nici emailul în clar', async () => {
    __resetRateLimitMap();
    process.env.UPSTASH_REDIS_REST_URL = 'https://upstash.test.invalid';
    process.env.UPSTASH_REDIS_REST_TOKEN = 'upstash_test_token';
    /** @type {string[]} */
    const bodies = [];
    const { restore } = installFetch({
        onUpstash: (body) => {
            bodies.push(body);
            return new Response(JSON.stringify([{ result: 1 }, { result: 1 }]), { status: 200 });
        }
    });
    try {
        assert.equal((await post({ ip: '198.51.100.77', body: { email: 'amprenta@exemplu.ro' } })).statusCode, 200);
        assert.ok(bodies.length >= 3, 'IP, email, global, auto-răspuns trec prin Upstash');
        for (const b of bodies) {
            assert.ok(!b.includes('198.51.100.77') && !b.includes('amprenta'), `fără date în clar: ${b}`);
        }
    } finally {
        restore();
        delete process.env.UPSTASH_REDIS_REST_URL;
        delete process.env.UPSTASH_REDIS_REST_TOKEN;
    }
});

test('A6. [CLIENT-001] Clientul comun mapează statusurile; doar eroarea de rețea e „network", timeout-ul nu', async () => {
    /** @param {Response | Error} outcome */
    const run = (outcome) => sendContact({}, {
        fetchImpl: async () => { if (outcome instanceof Error) throw outcome; return outcome; }
    });
    const problem = (/** @type {number} */ status, /** @type {any} */ body = {}) => new Response(JSON.stringify(body), { status });
    assert.deepEqual(await run(problem(200)), { status: 'sent' });
    assert.deepEqual(await run(problem(429)), { status: 'rate_limited' });
    assert.deepEqual(await run(problem(503)), { status: 'unavailable' });
    assert.deepEqual(await run(problem(500)), { status: 'server_error' });
    assert.deepEqual(await run(problem(400, { invalid_params: [{ name: 'email' }] })), { status: 'invalid', field: 'email' });
    assert.deepEqual(await run(Object.assign(new Error('t'), { name: 'TimeoutError' })), { status: 'timeout' });
    assert.deepEqual(await run(new TypeError('Failed to fetch')), { status: 'network' });

    assert.match(contactResultMessage({ status: 'timeout' }, 'ro'), /poate să fi plecat deja/);
    assert.match(contactResultMessage({ status: 'timeout' }, 'en'), /may already have been sent/);
    assert.equal(contactResultMessage({ status: 'invalid', field: 'email' }, 'en'), 'The email address does not look valid.');
    assert.equal(contactResultMessage({ status: 'invalid', field: '__proto__' }, 'ro'), contactResultMessage({ status: 'invalid', field: '' }, 'ro'));

    const swarm = read('src/swarm/SwarmEngine.js');
    assert.ok(swarm.includes("result.status === 'network'") && !swarm.includes('setTimeout(() => ctrl.abort(), 9000)'),
        '3D: mailto doar la eroare de rețea, fără abort la 9 s');
    assert.ok(read('src/script.js').includes('sendContact('), 'formularul din pagină folosește același client');
});

test('A7. [ALIGN-EN] /en nu păstrează texte românești în atribute/linkuri și trimite la CV-ul în engleză', () => {
    const en = renderPage(read('index.html'), 'en');
    for (const ro of ['"Trimite Email"', '"Profil LinkedIn"', '"Profil GitHub"', 'Cod QR', 'subject=Contact%20Portofoliu', 'Salut%20Tiberiu']) {
        assert.ok(!en.includes(ro), `/en nu conține ${ro}`);
    }
    // Orice subiect mailto/text WhatsApp din pagina RO are pereche EN (altfel /en ar trimite text românesc).
    const roHtml = read('index.html');
    for (const [, query] of roHtml.matchAll(/href="(?:mailto:[^"?]+|https:\/\/wa\.me\/\d+)\?([^"]+)"/g)) {
        assert.ok(!en.includes(query), `/en traduce „${query}"`);
    }
    assert.ok(en.includes(`href="/${CV_FILES.en}"`), 'linkul CV din /en duce la varianta EN');
    assert.ok(!en.includes(`href="/${CV_FILES.ro}"`));
    const ro = renderPage(read('index.html'), 'ro');
    assert.ok(ro.includes(`href="/${CV_FILES.ro}"`));
});

test('A8. [ALIGN-STACK] Stack-ul declarat apare în Competențe; PHP/Express nu mai apar nicăieri', () => {
    const html = read('index.html');
    const skills = html.slice(html.indexOf('id="skills"'), html.indexOf('id="experience"'));
    assert.ok(skills.length > 100, 'secțiunea Competențe găsită');
    for (const tech of DECLARED_STACK) {
        if (tech === 'Python') continue; // apare ca text tradus (sk_tag_python)
        assert.ok(skills.includes(tech), `${tech} apare în Competențe`);
    }
    const swarmSkills = read('src/swarm/site-clusters.js');
    for (const src of [html, swarmSkills, read('src/swarm/SwarmEngine.js')]) {
        assert.ok(!/>PHP<|'PHP'|Express\.js/.test(src), 'fără PHP/Express');
    }
    const knows = buildJsonLd('ro')['@graph'].find((n) => n['@type'] === 'Person').knowsAbout;
    for (const tech of DECLARED_STACK) assert.ok(knows.includes(tech));
});

test('A9. [ALIGN-3D] Terminalul și filtrele 3D vin din PROJECTS și dicționar, nu din liste scrise de mână', () => {
    const swarm = read('src/swarm/SwarmEngine.js');
    for (const stale of ['ALL (5)', 'SAAS / AI', 'Private NDA', 'open cvbuilder', "'/CV-Militaru-Tiberiu.pdf'", 'Launch 3D Neural']) {
        assert.ok(!swarm.includes(stale), `fără „${stale}"`);
    }
    assert.ok(swarm.includes('projectLines(lang)') && swarm.includes('stackLine()'));
    assert.ok(/replace\(\/\[\\t\\n\\r\]\/g, ''\)/.test(swarm), 'filtrul URL 3D elimină tab/CR/LF');
    assert.ok(/replace\(\/\[\\t\\n\\r\]\/g, ''\)/.test(read('src/script.js')), 'sanitizer-ul din pagină elimină tab/CR/LF');
    const categories = new Set(PROJECTS.map((p) => p.category));
    for (const cat of categories) assert.ok(translations.ro[`filter_${cat}`] && translations.en[`filter_${cat}`], `filtru pentru ${cat}`);
    assert.ok(PROJECTS.length <= 7, 'stilurile inelului 3D acoperă cel mult 7 proiecte');
});

test('A10. [ALIGN-META] Manifest, JSON-LD și textele de profil spun același lucru', () => {
    const manifest = JSON.parse(read('public/site.webmanifest'));
    assert.equal(manifest.name, META.ro.title);
    assert.equal(manifest.lang, 'ro');
    assert.ok(!/IT Consultant &/.test(manifest.description));
    for (const lang of /** @type {const} */ (['ro', 'en'])) {
        const service = buildJsonLd(lang)['@graph'].find((n) => n.hasOfferCatalog);
        const names = service.hasOfferCatalog.itemListElement.map((/** @type {any} */ o) => o.itemOffered.name);
        assert.deepEqual(names, [1, 2, 3, 4, 5].map((n) => stripTags(translations[lang][`s${n}_title`])));
        assert.ok(!/la cerere|on request/i.test(translations[lang].exp_summary_desc));
    }
});

test('A11. [PRIV-002] Textul de confidențialitate descrie exact ce se întâmplă', () => {
    for (const lang of /** @type {const} */ (['ro', 'en'])) {
        const text = [1, 2, 3].map((n) => translations[lang][`privacy_sec${n}_text`]).join(' ');
        for (const provider of ['Vercel', 'Turnstile', 'Resend', 'Upstash']) assert.ok(text.includes(provider), `${lang}: ${provider}`);
        assert.ok(!/limba selectat|selected language/i.test(text), 'limba nu se salvează local');
    }
    const script = read('src/script.js');
    const storageKeys = new Set([...script.matchAll(/localStorage\.setItem\(\s*([A-Z_a-z'"][^,]*),/g)].map((m) => m[1].trim()));
    assert.ok(storageKeys.size <= 1, `un singur lucru salvat local (tema): ${[...storageKeys].join(', ')}`);
});

test('A12. [CV-001] Ambele CV-uri PDF există, sunt valide, iar conținutul lor vine din sursele site-ului', () => {
    for (const file of Object.values(CV_FILES)) {
        const buf = fs.readFileSync(path.join(ROOT_DIR, 'public', file));
        assert.equal(buf.subarray(0, 5).toString('latin1'), '%PDF-', `${file} începe cu %PDF-`);
        assert.ok(buf.length > 20_000 && buf.length < 1_500_000, `${file} are o dimensiune rezonabilă (${buf.length} B)`);
    }
    for (const lang of /** @type {const} */ (['ro', 'en'])) {
        const model = buildCvModel(lang, new Date('2026-12-01'));
        const html = renderCvHtml(model);
        assert.equal(model.projects.length, PROJECTS.length, 'toate proiectele');
        assert.equal(model.services.length, 5);
        assert.ok(!/gmail\.com/i.test(html), 'fără adresa Gmail veche');
        assert.ok(html.includes(`mailto:${model.contact[0].text}`) && /@tiberiumilitaru\.ro$/.test(model.contact[0].text), 'emailul site-ului');
        assert.ok(!/PHP|Express|Three\.js|24\/7/.test(html), 'fără tehnologii/promisiuni care nu mai sunt pe site');
        assert.ok(html.includes(`lang="${lang}"`) && html.includes(stripTags(translations[lang].hero_title)));
        assert.ok(!/<script/i.test(html), 'CV-ul nu conține scripturi');
    }
    assert.ok(read('package.json').includes('"cv": "node build/cv/make-cv.mjs"'), 'generarea are script npm');
});

test('A13. [CARD-001] Cartea de vizită vine din aceleași surse: emailul site-ului, LinkedIn, rolul din dicționar', () => {
    const model = buildCardModel();
    assert.equal(model.role, translations.ro.hero_title);
    const back = renderBackSvg(model);
    const front = renderFrontSvg(model);
    for (const markup of [front, back]) {
        assert.ok(markup.startsWith('<svg') && markup.includes('viewBox="0 0 1051 697"'), 'SVG 1051 × 697 (89 × 59 mm la 300 DPI)');
        assert.ok(!/<script|gmail\.com|IT Consultant/i.test(markup), 'fără scripturi, fără Gmail și fără titlul vechi');
    }
    assert.ok(/@tiberiumilitaru\.ro</.test(back), 'emailul site-ului pe verso');
    assert.ok(back.includes('linkedin.com/in/'), 'LinkedIn pe verso');
    assert.ok(back.includes('viewBox="0 0 35 35"'), 'codul QR e inclus vectorial');
    assert.equal(model.qrTarget, 'https://www.tiberiumilitaru.ro');
    assert.ok(read('package.json').includes('"card": "node build/card/make-card.mjs"'), 'generarea are script npm');
});
