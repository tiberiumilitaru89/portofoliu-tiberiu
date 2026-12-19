// @ts-check
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import contactHandler, { __canonicalizeEmail, __resetRateLimitMap } from '../api/contact.js';
import healthzHandler from '../api/healthz.js';
import { renderPage } from '../build/render-language.js';
import { buildJsonLd } from '../build/json-ld.js';
import { META, translations } from '../src/data/i18n.js';
import { findProjectBySlug, PROJECTS } from '../src/data/projects.js';
import { shortestRingStepDelta } from '../src/gallery/RingGallery.js';
import { clampAxis } from '../src/gallery/RingMascot.js';
import { SITE_CLUSTER_SPECS, buildSiteCluster, countItems, dictText, literalsOf } from '../src/swarm/site-clusters.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

// Mediu de test izolat: fără Upstash real, fără egress; Resend/Turnstile/Upstash sunt simulate prin globalThis.fetch.
const TURNSTILE_OK = 'ts_valid_token';
const TURNSTILE_SECRET = 'ts_secret_test';
process.env.ADMIN_NOTIFICATION_EMAIL = 'admin@exemplu.ro';
process.env.TURNSTILE_SECRET_KEY = TURNSTILE_SECRET;
for (const key of ['UPSTASH_REDIS_REST_URL', 'UPSTASH_REDIS_REST_TOKEN', 'KV_REST_API_URL', 'KV_REST_API_TOKEN', 'VERCEL']) {
    delete process.env[key];
}

/**
 * Simulează doar API-ul 3rd-party Cloudflare Turnstile (siteverify); restul cererilor merg către `next`.
 * @param {(url: any, init?: any) => Promise<Response>} next
 * @param {{ onTurnstile?: (body: any) => void, hostname?: string, action?: string }} [hooks]
 */
function turnstileAware(next, hooks = {}) {
    return async (url, init) => {
        if (String(url).startsWith('https://challenges.cloudflare.com/turnstile/v0/siteverify')) {
            const body = JSON.parse(String(init?.body ?? '{}'));
            hooks.onTurnstile?.(body);
            // Ca siteverify real: tokenul valid poartă domeniul și acțiunea pentru care a fost emis.
            const success = body.response === TURNSTILE_OK && body.secret === TURNSTILE_SECRET;
            return new Response(
                JSON.stringify(success ? { success, hostname: hooks.hostname ?? 'www.tiberiumilitaru.ro', action: hooks.action ?? 'contact' } : { success }),
                { status: 200 }
            );
        }
        return next(url, init);
    };
}

function createMockRes() {
    const headers = new Map();
    let statusCode = 200;
    let jsonPayload = null;
    let ended = false;

    const res = {
        setHeader(key, value) {
            headers.set(String(key).toLowerCase(), String(value));
            return res;
        },
        getHeader(key) {
            return headers.get(String(key).toLowerCase());
        },
        status(code) {
            statusCode = code;
            return res;
        },
        json(payload) {
            jsonPayload = payload;
            ended = true;
            return res;
        },
        end() {
            ended = true;
            return res;
        },
        get statusCode() {
            return statusCode;
        },
        get body() {
            return jsonPayload;
        },
        get ended() {
            return ended;
        }
    };
    return res;
}

test('1. [SEC-002] Rate limit pe X-Real-IP: unknown blocheaza a 6-a cerere cu 429 si application/problem+json', async () => {
    __resetRateLimitMap();
    process.env.RESEND_API_KEY = 'stub-resend-key';

    const originalFetch = globalThis.fetch;
    globalThis.fetch = turnstileAware(async () => new Response(JSON.stringify({ id: 'email_test_id' }), { status: 200 }));

    try {
        for (let i = 1; i <= 5; i++) {
            const req = {
                method: 'POST',
                headers: {
                    'x-real-ip': 'unknown',
                    'origin': 'https://www.tiberiumilitaru.ro'
                },
                body: {
                    name: 'Test Utilizator',
                    email: 'client@exemplu.ro',
                    service: 'mvp_saas_web',
                    message: 'Acesta este un mesaj valid pentru testarea rate-limiterului.',
                    _formDuration: 2500,
                    _gotcha: '', _turnstile: TURNSTILE_OK
                }
            };
            const res = createMockRes();
            await contactHandler(req, res);
            assert.equal(res.statusCode, 200, `Cererea #${i} trebuia sa treaca cu 200 OK`);
        }

        // A 6-a cerere cu X-Real-IP: unknown trebuie blocata
        const sixthReq = {
            method: 'POST',
            headers: {
                'x-real-ip': 'unknown',
                'origin': 'https://www.tiberiumilitaru.ro'
            },
            body: {
                name: 'Test Utilizator',
                email: 'client@exemplu.ro',
                service: 'mvp_saas_web',
                message: 'Aceasta a 6-a cerere trebuie blocata de rate limiter.',
                _formDuration: 2500,
                _gotcha: '', _turnstile: TURNSTILE_OK
            }
        };
        const sixthRes = createMockRes();
        await contactHandler(sixthReq, sixthRes);

        assert.equal(sixthRes.statusCode, 429);
        assert.match(String(sixthRes.getHeader('content-type')), /application\/problem\+json/);
        assert.equal(sixthRes.body.status, 429);
        assert.equal(sixthRes.body.instance, '/api/contact');
        assert.ok(sixthRes.body.correlation_id);
    } finally {
        globalThis.fetch = originalFetch;
    }
});

test('2. [SEC-003] Origin neautorizat (https://evil.example.com) este respins cu 403 si format RFC 7807', async () => {
    __resetRateLimitMap();
    const req = {
        method: 'POST',
        headers: {
            'origin': 'https://evil.example.com',
            'x-vercel-forwarded-for': '198.51.100.25',
            'x-correlation-id': 'corr_test_origin_403'
        },
        body: {
            name: 'Atacator CSRF',
            email: 'victim@exemplu.ro',
            message: 'Incercare cross-origin neautorizata.',
            _formDuration: 3000
        }
    };
    const res = createMockRes();
    await contactHandler(req, res);

    assert.equal(res.statusCode, 403);
    assert.match(String(res.getHeader('content-type')), /application\/problem\+json/);
    assert.equal(res.getHeader('x-correlation-id'), 'corr_test_origin_403');
    assert.equal(res.body.status, 403);
    assert.equal(res.body.title, 'Forbidden Origin');
    assert.equal(res.body.correlation_id, 'corr_test_origin_403');
});

test('3. [SEC-001 & SEC-004] Sanitizarea CRLF in name si fortarea service necunoscut la General', async () => {
    __resetRateLimitMap();
    process.env.RESEND_API_KEY = 'stub-resend-key';

    const dispatchedPayloads = [];
    const originalFetch = globalThis.fetch;
    globalThis.fetch = turnstileAware(async (_url, options) => {
        dispatchedPayloads.push(JSON.parse(String(options?.body || '{}')));
        return new Response(JSON.stringify({ id: 'email_sanitized_id' }), { status: 200 });
    });

    try {
        const req = {
            method: 'POST',
            headers: {
                'origin': 'https://www.tiberiumilitaru.ro',
                'x-vercel-forwarded-for': '203.0.113.42'
            },
            body: {
                name: 'Alexandru\r\nBcc: phish@evil.com',
                email: 'alex@exemplu.ro',
                service: 'URGENT CLICK https://phishing.evil.example/claim',
                message: 'Mesaj legitim dar cu incercare de injectie in subiect si serviciu.',
                _formDuration: 2800,
                _gotcha: '', _turnstile: TURNSTILE_OK
            }
        };
        const res = createMockRes();
        await contactHandler(req, res);

        assert.equal(res.statusCode, 200);
        assert.equal(dispatchedPayloads.length, 2);

        const adminMail = dispatchedPayloads[0];
        assert.ok(!adminMail.subject.includes('\r') && !adminMail.subject.includes('\n'), 'Subiectul nu trebuie sa contina CRLF');
        assert.ok(adminMail.subject.includes(`(${translations.ro.opt_general})`), 'Serviciul neautorizat trebuie fortat la General');
        assert.ok(!adminMail.html.includes('https://phishing.evil.example'), 'Serviciul injectat nu trebuie sa apara in HTML');
        assert.ok(adminMail.html.includes('203.0.***.***'), 'IP-ul clientului trebuie mascat conform GDPR in emailul admin');
    } finally {
        globalThis.fetch = originalFetch;
    }
});

test('4. [LOGIC-001] Payload-ul din 3D Swarm Engine (cu _formDuration >= 1200) trimite efectiv emailul catre Resend API', async () => {
    __resetRateLimitMap();
    process.env.RESEND_API_KEY = 'stub-resend-key';

    const dispatchedPayloads = [];
    const originalFetch = globalThis.fetch;
    globalThis.fetch = turnstileAware(async (_url, options) => {
        dispatchedPayloads.push(JSON.parse(String(options?.body || '{}')));
        return new Response(JSON.stringify({ id: 'email_swarm_3d_id' }), { status: 200 });
    });

    try {
        const req = {
            method: 'POST',
            headers: {
                'origin': 'https://www.tiberiumilitaru.ro',
                'x-vercel-forwarded-for': '203.0.113.77'
            },
            body: {
                name: 'Vizitator 3D Swarm',
                email: 'swarm@exemplu.ro',
                service: 'Mesaj din 3D Swarm Engine',
                message: '[Subiect: Proiect SaaS]\n\nSalut Tiberiu, trimit acest mesaj din interfata 3D.',
                _formDuration: 1500,
                _gotcha: '', _turnstile: TURNSTILE_OK
            }
        };
        const res = createMockRes();
        await contactHandler(req, res);

        assert.equal(res.statusCode, 200);
        assert.equal(
            dispatchedPayloads.length,
            2,
            'Trebuie sa expedieze efectiv cele 2 emailuri (admin + client) catre Resend, nu sa le inghita silentios!'
        );
        assert.ok(dispatchedPayloads[0].subject.includes(`(${translations.ro.opt_swarm})`), 'subiectul admin arată eticheta, nu codul');
    } finally {
        globalThis.fetch = originalFetch;
    }
});

test('4b. [CONTACT-AI-001] Opțiunea "Sisteme AI personalizate" din formular (ai_second_brain) este acceptată, nu se degradează la General', async () => {
    __resetRateLimitMap();
    process.env.RESEND_API_KEY = 'stub-resend-key';

    const dispatchedPayloads = [];
    const originalFetch = globalThis.fetch;
    globalThis.fetch = turnstileAware(async (_url, options) => {
        dispatchedPayloads.push(JSON.parse(String(options?.body || '{}')));
        return new Response(JSON.stringify({ id: 'email_ai_id' }), { status: 200 });
    });

    try {
        const req = {
            method: 'POST',
            headers: { origin: 'https://www.tiberiumilitaru.ro', 'x-vercel-forwarded-for': '203.0.113.91' },
            body: {
                name: 'Client AI',
                email: 'client.ai@exemplu.ro',
                service: 'ai_second_brain',
                message: 'Vreau o structură P.A.R.A. pentru notițele echipei mele.',
                _formDuration: 2500,
                _gotcha: '', _turnstile: TURNSTILE_OK
            }
        };
        const res = createMockRes();
        await contactHandler(req, res);

        assert.equal(res.statusCode, 200);
        assert.equal(dispatchedPayloads.length, 2);
        assert.ok(dispatchedPayloads[0].subject.includes(`(${translations.ro.opt_ai})`), 'Serviciul AI trebuie păstrat în subiectul emailului admin');
        assert.ok(!dispatchedPayloads[0].subject.includes(`(${translations.ro.opt_general})`));
        assert.ok(!dispatchedPayloads[0].subject.includes('ai_second_brain'), 'codul intern nu apare în email');
    } finally {
        globalThis.fetch = originalFetch;
    }
});

test('5. [MODULUL 7.4] /api/healthz raspunde cu 200 OK, status: ok si Cache-Control: no-store', () => {
    const req = {
        method: 'GET',
        headers: { 'x-correlation-id': 'health_check_12345' }
    };
    const res = createMockRes();
    healthzHandler(req, res);

    assert.equal(res.statusCode, 200);
    assert.equal(res.getHeader('cache-control'), 'no-store');
    assert.equal(res.getHeader('x-correlation-id'), 'health_check_12345');
    assert.equal(res.body.status, 'ok');
    assert.equal(res.body.service, 'portofoliu-tiberiu');
});

test('6. [SEC-006 & SEC-007] Verificare statica index.html si vercel.json (zero onerror=, CSP strict)', () => {
    const indexHtml = fs.readFileSync(path.join(ROOT_DIR, 'index.html'), 'utf8');
    assert.ok(!/\bonerror\s*=/i.test(indexHtml), 'index.html nu trebuie sa contina atribute inline onerror=');
    assert.ok(!/ui-avatars\.com/i.test(indexHtml), 'index.html nu trebuie sa depinda de CDN extern ui-avatars.com');

    const vercelConfig = JSON.parse(fs.readFileSync(path.join(ROOT_DIR, 'vercel.json'), 'utf8'));
    const globalHeadersObj = vercelConfig.headers.find((h) => h.source === '/(.*)');
    assert.ok(globalHeadersObj, 'Trebuie sa existe configuratia de headere pentru /(.*)');

    const cspHeader = globalHeadersObj.headers.find((h) => h.key === 'Content-Security-Policy');
    assert.ok(cspHeader, 'Content-Security-Policy trebuie sa fie definit');
    assert.ok(
        cspHeader.value.includes("img-src 'self' data:;"),
        "img-src trebuie sa fie restrictionat la 'self' data: fara wildcard https:"
    );
    assert.ok(cspHeader.value.includes("object-src 'none';"), "CSP trebuie sa includa object-src 'none'");

    const xssHeader = globalHeadersObj.headers.find((h) => h.key === 'X-XSS-Protection');
    assert.equal(xssHeader?.value, '0', 'X-XSS-Protection trebuie setat la 0');

    const mirrorRedirect = vercelConfig.redirects.find((r) => r.source.includes('?!api'));
    assert.ok(mirrorRedirect, 'Redirectul de pe vercel.app trebuie sa excluda rutele /api/*');

    const apiHeadersObj = vercelConfig.headers.find((h) => h.source === '/api/(.*)');
    assert.ok(apiHeadersObj, 'Trebuie sa existe headere dedicate pentru /api/(.*)');
    assert.equal(
        apiHeadersObj.headers.find((h) => h.key === 'X-Robots-Tag')?.value,
        'noindex, nofollow',
        'Rutele /api/* trebuie sa primeasca X-Robots-Tag: noindex, nofollow'
    );
    assert.equal(
        apiHeadersObj.headers.find((h) => h.key === 'Cache-Control')?.value,
        'no-store, max-age=0',
        'Rutele /api/* trebuie sa primeasca Cache-Control: no-store, max-age=0'
    );
});

test('7. [SEC-008] POST fara Origin sau cu Sec-Fetch-Site: cross-site este respins cu 403 RFC 7807', async () => {
    __resetRateLimitMap();
    const missingOriginReq = {
        method: 'POST',
        headers: { 'x-vercel-forwarded-for': '203.0.113.88' },
        body: {
            name: 'Bot Fara Origin',
            email: 'bot@exemplu.ro',
            message: 'Incercare directa din script fara header Origin.',
            _formDuration: 3000
        }
    };
    const missingOriginRes = createMockRes();
    await contactHandler(missingOriginReq, missingOriginRes);
    assert.equal(missingOriginRes.statusCode, 403);
    assert.match(String(missingOriginRes.getHeader('content-type')), /application\/problem\+json/);

    const crossSiteReq = {
        method: 'POST',
        headers: {
            'origin': 'https://www.tiberiumilitaru.ro',
            'sec-fetch-site': 'cross-site',
            'x-vercel-forwarded-for': '203.0.113.89'
        },
        body: {
            name: 'Atac Cross Site',
            email: 'csrf@exemplu.ro',
            message: 'Cerere marcata cross-site de browser.',
            _formDuration: 3000
        }
    };
    const crossSiteRes = createMockRes();
    await contactHandler(crossSiteReq, crossSiteRes);
    assert.equal(crossSiteRes.statusCode, 403);
});

test('8. [SEC-009] Content-Type non-JSON (CSRF form-urlencoded) este respins cu 415 RFC 7807', async () => {
    __resetRateLimitMap();
    const req = {
        method: 'POST',
        headers: {
            'origin': 'https://www.tiberiumilitaru.ro',
            'content-type': 'application/x-www-form-urlencoded',
            'x-vercel-forwarded-for': '203.0.113.90'
        },
        body: {
            name: 'CSRF Form',
            email: 'form@exemplu.ro',
            message: 'Tentativa de trimitere form clasic.',
            _formDuration: 3000
        }
    };
    const res = createMockRes();
    await contactHandler(req, res);
    assert.equal(res.statusCode, 415);
    assert.equal(res.body.status, 415);
});

test('9. [SEC-010] Schema stricta respinge campuri extra si chei Prototype Pollution (__proto__) cu 400 + invalid_params', async () => {
    __resetRateLimitMap();
    const extraReq = {
        method: 'POST',
        headers: {
            'origin': 'https://www.tiberiumilitaru.ro',
            'x-vercel-forwarded-for': '203.0.113.91'
        },
        body: {
            name: 'Test Strict',
            email: 'strict@exemplu.ro',
            message: 'Payload cu camp neautorizat pentru mass assignment.',
            _formDuration: 2500,
            role: 'admin'
        }
    };
    const extraRes = createMockRes();
    await contactHandler(extraReq, extraRes);
    assert.equal(extraRes.statusCode, 400);
    assert.equal(extraRes.body.invalid_params?.[0]?.name, 'role');

    const protoBody = JSON.parse(
        '{"__proto__":{"isAdmin":true},"name":"Test Proto","email":"proto@exemplu.ro","message":"Payload cu __proto__ injectat in JSON.","_formDuration":2500}'
    );
    const protoReq = {
        method: 'POST',
        headers: {
            'origin': 'https://www.tiberiumilitaru.ro',
            'x-vercel-forwarded-for': '203.0.113.92'
        },
        body: protoBody
    };
    const protoRes = createMockRes();
    await contactHandler(protoReq, protoRes);
    assert.equal(protoRes.statusCode, 400);
    assert.equal(protoRes.body.invalid_params?.[0]?.name, '__proto__');
});

test('10. [SEC-011] Flood distribuit din IP-uri diferite pe acelasi email este blocat cu 429', async () => {
    __resetRateLimitMap();
    process.env.RESEND_API_KEY = 'stub-resend-key';

    const originalFetch = globalThis.fetch;
    globalThis.fetch = turnstileAware(async () => new Response(JSON.stringify({ id: 'email_dist_test' }), { status: 200 }));

    try {
        for (let i = 1; i <= 5; i++) {
            const req = {
                method: 'POST',
                headers: {
                    'origin': 'https://www.tiberiumilitaru.ro',
                    'x-vercel-forwarded-for': `198.51.100.${100 + i}`
                },
                body: {
                    name: 'Client Repetat',
                    email: 'Victima@Exemplu.RO',
                    service: 'mvp_saas_web',
                    message: 'Cerere valida pentru testarea rate limit-ului per email.',
                    _formDuration: 2500,
                    _gotcha: '', _turnstile: TURNSTILE_OK
                }
            };
            const res = createMockRes();
            await contactHandler(req, res);
            assert.equal(res.statusCode, 200);
        }

        const sixthDistributedReq = {
            method: 'POST',
            headers: {
                'origin': 'https://www.tiberiumilitaru.ro',
                'x-vercel-forwarded-for': '198.51.100.250'
            },
            body: {
                name: 'Client Repetat',
                email: 'victima@exemplu.ro',
                service: 'mvp_saas_web',
                message: 'A 6-a cerere de pe alt IP trebuie oprita pe bucket-ul de email.',
                _formDuration: 2500,
                _gotcha: '', _turnstile: TURNSTILE_OK
            }
        };
        const sixthRes = createMockRes();
        await contactHandler(sixthDistributedReq, sixthRes);
        assert.equal(sixthRes.statusCode, 429);
    } finally {
        globalThis.fetch = originalFetch;
    }
});

test('11. [SEC-012] Serverul api/*.js nu foloseste Math.random() iar filtrele URL resping //evil.com', () => {
    const contactSrc = fs.readFileSync(path.join(ROOT_DIR, 'api/contact.js'), 'utf8');
    const healthzSrc = fs.readFileSync(path.join(ROOT_DIR, 'api/healthz.js'), 'utf8');
    assert.ok(!/Math\.random\s*\(/.test(contactSrc), 'api/contact.js nu trebuie sa foloseasca Math.random()');
    assert.ok(!/Math\.random\s*\(/.test(healthzSrc), 'api/healthz.js nu trebuie sa foloseasca Math.random()');

    const safeRelativePattern = /^(?:(?:https?|mailto|tel):|\/(?!\/|\\)|#)/i;
    assert.ok(safeRelativePattern.test('/CV-Militaru-Tiberiu.pdf'));
    assert.ok(safeRelativePattern.test('https://instalbloc.ro'));
    assert.ok(!safeRelativePattern.test('//evil.example.com'));
    assert.ok(!safeRelativePattern.test('/\\evil.example.com'));
    assert.ok(!safeRelativePattern.test('javascript:alert(1)'));
});

/**
 * Trimite o cerere validă către handler cu fetch-ul Resend simulat și întoarce corpurile trimise către Resend.
 * @param {{ ip: string, email: string, name: string, message: string }} input
 * @returns {Promise<{ status: number, sent: Array<{ to: string[], html: string }> }>}
 */
async function submitContact({ ip, email, name, message }) {
    const originalFetch = globalThis.fetch;
    /** @type {Array<{ to: string[], html: string }>} */
    const sent = [];
    globalThis.fetch = turnstileAware(async (_url, init) => {
        const parsed = JSON.parse(String(init?.body ?? '{}'));
        sent.push({ to: parsed.to, html: parsed.html });
        return new Response(JSON.stringify({ id: 'email_test_id' }), { status: 200 });
    });
    try {
        const res = createMockRes();
        await contactHandler(
            {
                method: 'POST',
                headers: { 'x-vercel-forwarded-for': ip, origin: 'https://www.tiberiumilitaru.ro' },
                body: { name, email, service: 'mvp_saas_web', message, _formDuration: 2500, _gotcha: '', _turnstile: TURNSTILE_OK }
            },
            res
        );
        return { status: res.statusCode, sent };
    } finally {
        globalThis.fetch = originalFetch;
    }
}

test('12. [SEC-013] Auto-raspunsul ajunge o singura data pe ora la aceeasi adresa si nu repeta numele introdus', async () => {
    __resetRateLimitMap();
    process.env.RESEND_API_KEY = 'stub-resend-key';
    process.env.ADMIN_NOTIFICATION_EMAIL = 'admin@exemplu.ro';

    const first = await submitContact({
        ip: '198.51.100.10',
        email: 'tinta@exemplu.ro',
        name: 'Oferta Speciala Click Aici',
        message: 'Primul mesaj valid pentru testarea auto-raspunsului.'
    });
    assert.equal(first.status, 200);
    const firstReplies = first.sent.filter((mail) => mail.to.includes('tinta@exemplu.ro'));
    assert.equal(firstReplies.length, 1, 'primul mesaj primeste auto-raspuns');
    assert.ok(!firstReplies[0]?.html.includes('Oferta Speciala'), 'auto-raspunsul nu repeta numele introdus de vizitator');

    const second = await submitContact({
        ip: '198.51.100.11',
        email: 'tinta@exemplu.ro',
        name: 'Alt Nume Valid',
        message: 'Al doilea mesaj valid pentru aceeasi adresa, de pe alt IP.'
    });
    assert.equal(second.status, 200, 'mesajul catre administrator este acceptat');
    assert.ok(second.sent.some((mail) => mail.to.includes('admin@exemplu.ro')), 'administratorul primeste mesajul');
    assert.equal(
        second.sent.filter((mail) => mail.to.includes('tinta@exemplu.ro')).length,
        0,
        'al doilea auto-raspuns pentru aceeasi adresa este omis'
    );
});

test('13. [LOGIC-002] Un "<" izolat nu trunchiaza mesajul, etichetele HTML sunt eliminate, iar randurile noi se pastreaza', async () => {
    __resetRateLimitMap();
    process.env.RESEND_API_KEY = 'stub-resend-key';
    process.env.ADMIN_NOTIFICATION_EMAIL = 'admin@exemplu.ro';

    const result = await submitContact({
        ip: '198.51.100.20',
        email: 'client2@exemplu.ro',
        name: 'Client Test',
        message: 'Bugetul este x < 5000 lei si y > 2 luni.\nRand doi cu <b>text</b> si <script>alert(1)</script> la final.'
    });
    assert.equal(result.status, 200);
    const adminMail = result.sent.find((mail) => mail.to.includes('admin@exemplu.ro'));
    assert.ok(adminMail, 'emailul administratorului a fost trimis');
    assert.ok(adminMail.html.includes('x &lt; 5000 lei si y &gt; 2 luni.'), 'textul de dupa "<" este pastrat si escapat');
    assert.ok(adminMail.html.includes('Rand doi cu text si alert(1) la final.'), 'etichetele HTML sunt eliminate');
    assert.ok(/luni\.\nRand doi/.test(adminMail.html), 'randul nou este pastrat');
    assert.ok(!adminMail.html.includes('<script>'), 'nu ramane nicio eticheta script');
});

test('14. [CONTENT-001] Proiectele au o singură sursă: cardurile, modalul, terminalul și universul 3D o folosesc', () => {
    const indexHtml = fs.readFileSync(path.join(ROOT_DIR, 'index.html'), 'utf8');
    const script = fs.readFileSync(path.join(ROOT_DIR, 'src/script.js'), 'utf8');
    const swarm = fs.readFileSync(path.join(ROOT_DIR, 'src/swarm/SwarmEngine.js'), 'utf8');

    // index.html nu mai conține carduri scrise de mână, doar marcajele de build.
    assert.ok(indexHtml.includes('<!-- @@PROJECT_CARDS@@ -->'));
    assert.ok(!/class="project-card"/.test(indexHtml), 'cardurile se generează din src/data/projects.js');
    assert.ok(indexHtml.includes('(@@PROJECT_COUNT@@)'));

    // Consumatorii importă sursa unică și nu mai au date proprii.
    assert.match(script, /import \{ PROJECTS \} from '\.\/data\/projects\.js'/);
    assert.match(swarm, /import \{ PROJECTS \} from '\.\.\/data\/projects\.js'/);
    assert.ok(!/\n    proj\d: \{\n      title:/.test(swarm), 'SwarmEngine.js nu conține studii de caz proprii');
    assert.ok(!/projectData = \{\s*proj/.test(script), 'script.js nu conține date proprii de proiect');

    // Cardurile randate corespund 1-la-1 cu sursa, în ordinea ei.
    const rendered = renderPage(indexHtml, 'ro');
    const cardKeys = [...rendered.matchAll(/class="project-card" data-project="(proj\d)"/g)].map((m) => m[1]);
    assert.deepEqual(cardKeys, PROJECTS.map((project) => project.key));
    assert.ok(rendered.includes(`<span class="filter-count">(${PROJECTS.length})</span>`), 'contorul filtrului urmează numărul de proiecte');

    // Date complete în ambele limbi, fără afirmații invalidate la audit.
    for (const project of PROJECTS) {
        for (const lang of /** @type {const} */ (['ro', 'en'])) {
            const copy = project[lang];
            for (const field of ['tag', 'title', 'summary', 'nodeDesc', 'desc', 'badge', 'challenge', 'architecture', 'detailsAria']) {
                assert.ok(typeof copy[field] === 'string' && copy[field].length > 5, `${project.key}.${lang}.${field} lipsește`);
            }
            assert.equal(copy.tags.length, 4, `${project.key}.${lang} are 4 etichete`);
            assert.ok(copy.results.length >= 3 && copy.stack.length >= 3, `${project.key}.${lang} are rezultate și stack`);
            const all = JSON.stringify(copy);
            assert.ok(!/Chat Live|Live Chat|live chat|decoupled MVC|React storefront|WebSockets/.test(all), `${project.key}.${lang}: fără chat live la florărie`);
            assert.ok(!/Next\.js 15/.test(all), `${project.key}.${lang}: Viziune Urbană rulează pe Next.js 16`);
        }
        assert.ok(project.links.private || project.links.live || project.links.github, `${project.key} are cel puțin un link sau este privat`);
    }
    assert.ok(!JSON.stringify(PROJECTS).includes('github.com/tiberiumilitaru89/instalbloc'), 'repo-ul instalbloc este privat (404 pentru public)');

    // Cheile proiectelor ajung în dicționar pentru ambele limbi.
    for (const project of PROJECTS) {
        for (const lang of /** @type {const} */ (['ro', 'en'])) {
            assert.equal(translations[lang][`${project.key}_title`], project[lang].title);
            assert.equal(translations[lang][`${project.key}_tag_0`], project[lang].tags[0]);
        }
    }
});

test('14b. [SWARM-001] Rubricile 3D iau textele din i18n.js: chei existente RO/EN, literale prezente pe site, structură identică', () => {
    const indexHtml = fs.readFileSync(path.join(ROOT_DIR, 'index.html'), 'utf8');
    const swarm = fs.readFileSync(path.join(ROOT_DIR, 'src/swarm/SwarmEngine.js'), 'utf8');
    const contact = { phone: 'TEL_TEST', email: 'EMAIL_TEST' };
    const expectedIds = ['home', 'services', 'about', 'skills', 'experience', 'contact'];

    // Fiecare rubrică (în afară de portofoliu) e construită din specificație, nu scrisă de mână.
    assert.deepEqual(SITE_CLUSTER_SPECS.map((spec) => spec.id), expectedIds);
    for (const id of expectedIds) assert.ok(swarm.includes(`...siteCluster('${id}')`), `SwarmEngine.js folosește siteCluster('${id}')`);
    assert.ok(!/\n    wordCount: \d+,/.test(swarm), 'contoarele rubricilor nu mai sunt numere fixe');
    assert.ok(!/\b181\b/.test(swarm), 'totalul din HUD se calculează din rubrici');
    assert.ok(!/99\.9|\bSLA\b|Zero Data Loss/.test(swarm), 'fără afirmații scoase de pe site');
    // Placeholder-ele formularului nu se mai suprascriu în script.js: vin din perechile i18n (și în /en prerandat).
    const script = fs.readFileSync(path.join(ROOT_DIR, 'src/script.js'), 'utf8');
    assert.ok(!/setAttribute\('placeholder'/.test(script), 'script.js nu suprascrie placeholder-ele aprobate');
    const enPage = renderPage(indexHtml, 'en');
    for (const placeholder of ['e.g. Alex Morgan', 'name@example.com', 'What do you need to solve? A few lines are enough.']) {
        assert.ok(enPage.includes(`placeholder="${placeholder}"`), `/en are placeholder-ul „${placeholder}”`);
    }

    // Câmpurile marcate cu ' · ' sau ': ' se compun; bucățile cu litere trebuie să existe pe site.
    const plain = indexHtml.replace(/&amp;/g, '&');
    for (const spec of SITE_CLUSTER_SPECS) {
        const literals = [spec.subtitle, ...spec.nodes.flatMap((node) => [node.label, node.desc, ...node.tags])].flatMap(literalsOf);
        for (const literal of literals) {
            for (const piece of literal.split(/ · |: /)) {
                const clean = piece.replace(/^[\s·:+\-–0-9%]+|[\s·:]+$/g, '');
                if (!/\p{L}/u.test(clean)) continue;
                assert.ok(plain.includes(clean), `${spec.id}: „${clean}” nu apare în index.html`);
            }
        }

        const ro = buildSiteCluster(spec, 'ro', contact);
        const en = buildSiteCluster(spec, 'en', contact);
        assert.equal(ro.nodes.length, en.nodes.length, `${spec.id}: același număr de noduri`);
        assert.equal(countItems(ro), countItems(en), `${spec.id}: același număr de elemente`);
        ro.nodes.forEach((node, index) => {
            const other = en.nodes[index];
            assert.deepEqual([node.kind, node.dx, node.dy, node.dz, node.matchKey, node.tags.length], [other.kind, other.dx, other.dy, other.dz, other.matchKey, other.tags.length]);
            for (const text of [node.label, node.desc, ...node.tags, other.label, other.desc, ...other.tags]) {
                assert.ok(text.trim().length > 0, `${spec.id}: text gol`);
                assert.ok(!/<[^>]+>/.test(text), `${spec.id}: fără HTML în nodurile 3D`);
            }
        });
        // Engleza nu păstrează texte românești din dicționar (în afara numelor proprii).
        assert.ok(!/\b(și|pentru|Experiență|Servicii|Competențe)\b/u.test(JSON.stringify(en).replace(/Corpul Experților|Grup Feroviar Român|Colegiul Tehnic „Elie Radu” Ploiești|Universitatea Bioterra București|Ploiești/g, '')), `${spec.id}: EN fără text românesc`);
    }

    // Cheile lipsă opresc construcția (fără text inventat), iar contactul vine de la apelant.
    assert.throws(() => dictText('ro', 'cheie_inexistenta'), /Cheie i18n lipsă/);
    const contactNodes = buildSiteCluster(SITE_CLUSTER_SPECS[5], 'ro', contact).nodes;
    assert.ok(contactNodes.some((node) => node.label.includes('TEL_TEST')) && contactNodes.some((node) => node.label.includes('EMAIL_TEST')));
    assert.equal(buildSiteCluster(SITE_CLUSTER_SPECS[1], 'ro', contact).nodes[4].label, translations.ro.s5_title);
});

test('15. [CONTENT-002] Faptele-cheie ale fiecărui proiect există în sursa unică, în ambele limbi', () => {
    const mustShare = {
        proj1: ['Puppeteer', 'Stripe', 'Firestore', 'Node.js 22'],
        proj2: ['Astro 7', 'Supabase', 'EuPlătesc', 'AES-256-GCM'],
        proj3: ['Next.js 16', 'Cloudflare', 'Turso', 'NETOPIA'],
        proj4: ['Next.js 16', 'Supabase', 'HMAC-SHA256', 'Formular 230'],
        proj6: ['Astro 7', 'Supabase', 'AES-256-GCM', 'WebP'],
        proj7: ['Next.js 16', 'Supabase', 'Sharp', 'Zod']
    };
    for (const [key, facts] of Object.entries(mustShare)) {
        const project = PROJECTS.find((entry) => entry.key === key);
        assert.ok(project, `${key} lipsește`);
        for (const fact of facts) {
            const text = (copy) => `${copy.architecture} ${copy.stack.join(' ')}`;
            assert.ok(text(project.ro).includes(fact), `${key}: "${fact}" lipsește din RO`);
            // Formular 230 este denumirea românească a formularului fiscal; în EN apare ca „Form 230”.
            const enFact = fact === 'Formular 230' ? 'Form 230' : fact;
            assert.ok(text(project.en).includes(enFact), `${key}: "${enFact}" lipsește din EN`);
        }
    }
});

/**
 * Citește dimensiunile unui JPEG din marcajul SOF.
 * @param {Buffer} bytes
 * @returns {{ width: number, height: number }}
 */
function jpegSize(bytes) {
    assert.equal(bytes[0], 0xff);
    assert.equal(bytes[1], 0xd8);
    let offset = 2;
    while (offset < bytes.length) {
        assert.equal(bytes[offset], 0xff, 'marcaj JPEG valid');
        const marker = bytes[offset + 1];
        const length = bytes.readUInt16BE(offset + 2);
        if (marker !== undefined && marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
            return { height: bytes.readUInt16BE(offset + 5), width: bytes.readUInt16BE(offset + 7) };
        }
        offset += 2 + length;
    }
    throw new Error('SOF lipsa');
}

test('16. [SEO-001] Imaginea de share este un JPEG 1200x630, iconitele PWA sunt PNG, iar JSON-LD e prezent în ambele limbi', () => {
    const indexHtml = fs.readFileSync(path.join(ROOT_DIR, 'index.html'), 'utf8');
    const publicDir = path.join(ROOT_DIR, 'public');

    const og = fs.readFileSync(path.join(publicDir, 'og-tiberiu-militaru.jpg'));
    assert.deepEqual(jpegSize(og), { width: 1200, height: 630 });
    assert.ok(og.length < 300_000, 'imaginea de share are sub 300 KB');
    for (const lang of /** @type {const} */ (['ro', 'en'])) {
        const html = renderPage(indexHtml, lang);
        assert.ok(html.includes('og:image" content="https://www.tiberiumilitaru.ro/og-tiberiu-militaru.jpg"'));
        assert.ok(html.includes('twitter:image" content="https://www.tiberiumilitaru.ro/og-tiberiu-militaru.jpg"'));
        for (const needle of ['og:image:width" content="1200"', 'og:image:height" content="630"', 'og:image:alt"']) {
            assert.ok(html.includes(needle), `lipseste ${needle}`);
        }
        const ld = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(html)?.[1];
        assert.ok(ld, `JSON-LD lipsește (${lang})`);
        const graph = JSON.parse(ld)['@graph'];
        const types = graph.map((node) => node['@type']);
        for (const type of ['WebSite', 'WebPage', 'Person', 'ProfessionalService']) assert.ok(types.includes(type), `${type} lipsește (${lang})`);
        const person = graph.find((node) => node['@type'] === 'Person');
        assert.equal(person.description, buildJsonLd(lang)['@graph'].find((node) => node['@type'] === 'Person').description);
    }
    const enPerson = buildJsonLd('en')['@graph'].find((node) => node['@type'] === 'Person');
    assert.match(enPerson.description, /Full-stack developer and IT consultant/, 'JSON-LD EN este în engleză');

    const pngSignature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const manifest = JSON.parse(fs.readFileSync(path.join(publicDir, 'site.webmanifest'), 'utf8'));
    const pngIcons = manifest.icons.filter((icon) => icon.type === 'image/png');
    assert.ok(pngIcons.some((icon) => icon.sizes === '192x192'));
    assert.ok(pngIcons.some((icon) => icon.sizes === '512x512' && icon.purpose === 'any'));
    assert.ok(pngIcons.some((icon) => icon.purpose === 'maskable'));
    for (const icon of pngIcons) {
        const bytes = fs.readFileSync(path.join(publicDir, icon.src));
        assert.ok(bytes.subarray(0, 8).equals(pngSignature), `${icon.src} este PNG`);
        assert.equal(bytes.readUInt32BE(16), Number(icon.sizes.split('x')[0]), `${icon.src} are dimensiunea declarata`);
    }
    assert.match(indexHtml, /rel="apple-touch-icon" href="\/apple-touch-icon\.png"/);
    const apple = fs.readFileSync(path.join(publicDir, 'apple-touch-icon.png'));
    assert.ok(apple.subarray(0, 8).equals(pngSignature));
    assert.equal(apple.readUInt32BE(16), 180);
});

/**
 * Nodurile de text vizibile ale unei pagini HTML.
 * @param {string} html
 * @returns {string[]}
 */
function visibleText(html) {
    return html
        .replace(/<script[\s\S]*?<\/script>/g, '')
        .replace(/<style[\s\S]*?<\/style>/g, '')
        .replace(/<!--[\s\S]*?-->/g, '')
        .replace(/<[^>]+>/g, '\n')
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean);
}

test('17. [I18N-001] Pagina /en este HTML real în engleză, cu canonical, hreflang și fără text românesc rămas', () => {
    const indexHtml = fs.readFileSync(path.join(ROOT_DIR, 'index.html'), 'utf8');
    const ro = renderPage(indexHtml, 'ro');
    const en = renderPage(ro, 'en'); // exact ca în build: pagina EN pornește de la HTML-ul deja randat în RO

    assert.match(ro, /<html lang="ro"/);
    assert.match(en, /<html lang="en"/);
    assert.ok(ro.includes('<link rel="canonical" href="https://www.tiberiumilitaru.ro/">'));
    assert.ok(en.includes('<link rel="canonical" href="https://www.tiberiumilitaru.ro/en">'));
    for (const html of [ro, en]) {
        assert.ok(html.includes('<link rel="alternate" hreflang="ro" href="https://www.tiberiumilitaru.ro/">'));
        assert.ok(html.includes('<link rel="alternate" hreflang="en" href="https://www.tiberiumilitaru.ro/en">'));
        assert.ok(html.includes('<link rel="alternate" hreflang="x-default" href="https://www.tiberiumilitaru.ro/">'));
    }
    assert.ok(en.includes('property="og:locale" content="en_US"'));
    assert.ok(en.includes('property="og:url" content="https://www.tiberiumilitaru.ro/en"'));
    assert.ok(ro.includes('property="og:locale" content="ro_RO"'));

    for (const lang of /** @type {const} */ (['ro', 'en'])) {
        assert.ok(META[lang].title.length <= 66, `titlu ${lang} prea lung`);
        assert.ok(META[lang].description.length <= 160, `descriere ${lang} prea lungă`);
    }
    assert.match(en, /<meta name="description" content="Full-stack developer and IT consultant in Ploiești, working remotely/);

    // Fiecare cheie data-i18n din pagină există în ambele dicționare.
    const keys = new Set([...indexHtml.matchAll(/data-i18n="([^"]+)"/g)].map((m) => m[1]));
    for (const project of PROJECTS) {
        for (const match of renderPage(indexHtml, 'ro').matchAll(new RegExp(`data-i18n="(${project.key}_[^"]+)"`, 'g'))) keys.add(match[1]);
    }
    for (const key of keys) {
        assert.ok(Object.hasOwn(translations.ro, key), `cheia ${key} lipsește din RO`);
        assert.ok(Object.hasOwn(translations.en, key), `cheia ${key} lipsește din EN`);
        assert.notEqual(translations.en[key], '', `cheia ${key} e goală în EN`);
    }

    // Nu rămâne text românesc (cu diacritice) în afara numelor proprii.
    const properNames = ['Ploiești', 'București', 'Viziune Urbană', 'Școala de Flori', 'Elie Radu', 'Feroviar', 'Experților', 'Bioterra', 'Comută limba'];
    const leftovers = visibleText(en).filter((line) => /[ăâîșțĂÂÎȘȚ]/.test(line) && !properNames.some((name) => line.includes(name)));
    assert.deepEqual(leftovers, [], 'text românesc rămas pe pagina engleză');
    const attributeLeftovers = [...en.matchAll(/\b(aria-label|title|alt|placeholder)="([^"]*[ăâîșțĂÂÎȘȚ][^"]*)"/g)]
        .map((m) => m[2])
        .filter((value) => !properNames.some((name) => value.includes(name)));
    assert.deepEqual(attributeLeftovers, [], 'atribute românești rămase pe pagina engleză');

    // Cardurile sunt traduse, iar paginile sunt diferite.
    for (const project of PROJECTS) assert.ok(en.includes(project.en.title.replace(/&/g, '&amp;')) || en.includes(project.en.title), `titlul EN al ${project.key} lipsește`);
    assert.ok(!en.includes('Detalii Proiect'), 'butoanele cardurilor sunt în engleză');
    assert.match(en, /<span id="langCurrentText">EN<\/span>/);
});

test('18. [I18N-002] sitemap-ul listează ambele limbi cu alternate reciproce, la adrese canonice fără slash final', () => {
    const sitemap = fs.readFileSync(path.join(ROOT_DIR, 'public/sitemap.xml'), 'utf8');
    assert.ok(sitemap.includes('xmlns:xhtml="http://www.w3.org/1999/xhtml"'));
    const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
    assert.deepEqual(locs, ['https://www.tiberiumilitaru.ro/', 'https://www.tiberiumilitaru.ro/en']);
    assert.equal([...sitemap.matchAll(/hreflang="en" href="https:\/\/www\.tiberiumilitaru\.ro\/en"/g)].length, 2);
    assert.equal([...sitemap.matchAll(/hreflang="ro" href="https:\/\/www\.tiberiumilitaru\.ro\/"/g)].length, 2);
    assert.ok(!/#/.test(sitemap.replace(/<!--[\s\S]*?-->/g, '')), 'sitemap fără #hash');
    const lastmods = [...sitemap.matchAll(/<lastmod>(\d{4}-\d{2}-\d{2})<\/lastmod>/g)].map((m) => m[1]);
    assert.equal(lastmods.length, 2);
    for (const date of lastmods) assert.ok(!Number.isNaN(Date.parse(date)));

    const vercel = JSON.parse(fs.readFileSync(path.join(ROOT_DIR, 'vercel.json'), 'utf8'));
    assert.equal(vercel.cleanUrls, true, 'cleanUrls servește en.html la /en');
    assert.equal(vercel.trailingSlash, false, 'canonical /en fără slash final');
});

/**
 * Trimite o cerere de contact validă (override-uri per test) și întoarce răspunsul handlerului.
 * @param {{ ip?: string, email?: string, headers?: Record<string, string>, body?: Record<string, unknown> }} [overrides]
 */
async function postContact(overrides = {}) {
    const res = createMockRes();
    const body = {
        name: 'Client Test',
        email: overrides.email ?? 'client@exemplu.ro',
        service: 'mvp_saas_web',
        message: 'Mesaj valid pentru testele de regresie ale formularului.',
        _formDuration: 2500,
        _gotcha: '',
        _turnstile: TURNSTILE_OK,
        ...(overrides.body ?? {})
    };
    await contactHandler(
        {
            method: 'POST',
            headers: {
                origin: 'https://www.tiberiumilitaru.ro',
                'content-type': 'application/json',
                // Ca în browser: Content-Length reală (pe Vercel lipsa ei este respinsă cu 411).
                'content-length': String(Buffer.byteLength(JSON.stringify(body), 'utf8')),
                'x-vercel-forwarded-for': overrides.ip ?? '203.0.113.9',
                ...(overrides.headers ?? {})
            },
            body
        },
        res
    );
    return res;
}

/**
 * Instalează un fetch simulat (Resend + Turnstile) și întoarce lista apelurilor Resend.
 * @param {{ onOther?: (url: string, init: any) => Promise<Response> | Response | undefined, turnstile?: (body: any) => void, turnstileHostname?: string, turnstileAction?: string }} [opts]
 */
function installMockFetch(opts = {}) {
    const originalFetch = globalThis.fetch;
    /** @type {Array<{ to: string[], subject: string, html: string }>} */
    const resendCalls = [];
    globalThis.fetch = turnstileAware(
        async (url, init) => {
            const custom = await opts.onOther?.(String(url), init);
            if (custom) return custom;
            const parsed = JSON.parse(String(init?.body ?? '{}'));
            resendCalls.push({ to: parsed.to, subject: parsed.subject, html: parsed.html });
            return new Response(JSON.stringify({ id: 'email_test_id' }), { status: 200 });
        },
        { onTurnstile: opts.turnstile, hostname: opts.turnstileHostname, action: opts.turnstileAction }
    );
    return { resendCalls, restore: () => { globalThis.fetch = originalFetch; } };
}

test('19. [SEC-001] Canonicalizare email: alias-urile (+tag, puncte gmail, majuscule) nu ocolesc limitele per adresa', async () => {
    assert.equal(__canonicalizeEmail('A.B+promo@Gmail.com'), 'ab@gmail.com');
    assert.equal(__canonicalizeEmail('a.b@googlemail.com'), 'ab@gmail.com');
    assert.equal(__canonicalizeEmail('Nume+tag@Exemplu.RO'), 'nume@exemplu.ro');
    assert.equal(__canonicalizeEmail('a.b@exemplu.ro'), 'a.b@exemplu.ro', 'punctele se pastreaza in afara gmail');

    __resetRateLimitMap();
    process.env.RESEND_API_KEY = 'stub-resend-key';
    const { restore } = installMockFetch();
    try {
        const aliases = ['v.ictima@gmail.com', 'victima+1@gmail.com', 'V.Ictima+2@googlemail.com', 'victima@gmail.com', 'vic.tima+x@gmail.com'];
        for (const [i, alias] of aliases.entries()) {
            const res = await postContact({ ip: `198.51.100.${40 + i}`, email: alias });
            assert.equal(res.statusCode, 200, `alias #${i + 1} trebuia acceptat`);
        }
        const sixth = await postContact({ ip: '198.51.100.99', email: 'v.i.c.t.i.m.a+6@gmail.com' });
        assert.equal(sixth.statusCode, 429, 'al 6-lea alias al aceleiasi adrese trebuie oprit');
    } finally {
        restore();
    }
});

test('20. [SEC-001] Auto-raspunsul nu poate fi declansat a doua oara prin alias catre aceeasi casuta', async () => {
    __resetRateLimitMap();
    process.env.RESEND_API_KEY = 'stub-resend-key';
    const { resendCalls, restore } = installMockFetch();
    try {
        assert.equal((await postContact({ ip: '198.51.100.50', email: 'tinta.reala@gmail.com' })).statusCode, 200);
        assert.equal((await postContact({ ip: '198.51.100.51', email: 'tintareala+spam@gmail.com' })).statusCode, 200);
        const toVictim = resendCalls.filter((c) => c.to.some((addr) => addr.includes('tinta')));
        assert.equal(toVictim.length, 1, 'doar primul mesaj primeste auto-raspuns, aliasul este omis');
    } finally {
        restore();
    }
});

test('21. [SEC-003] Upstash 200 cu {error} nu produce NaN: se foloseste limiterul in-memory (6-a cerere => 429)', async () => {
    __resetRateLimitMap();
    process.env.RESEND_API_KEY = 'stub-resend-key';
    process.env.UPSTASH_REDIS_REST_URL = 'https://upstash.test.invalid';
    process.env.UPSTASH_REDIS_REST_TOKEN = 'upstash_test_token';
    let upstashCalls = 0;
    const { restore } = installMockFetch({
        onOther: (url) => {
            if (url.startsWith('https://upstash.test.invalid')) {
                upstashCalls += 1;
                return new Response(JSON.stringify([{ error: 'ERR max requests limit exceeded' }, { result: 0 }]), { status: 200 });
            }
            return undefined;
        }
    });
    try {
        for (let i = 1; i <= 5; i++) {
            const res = await postContact({ ip: '198.51.100.60', email: `nan${i}@exemplu.ro` });
            assert.equal(res.statusCode, 200, `cererea #${i}`);
        }
        const sixth = await postContact({ ip: '198.51.100.60', email: 'nan6@exemplu.ro' });
        assert.equal(sixth.statusCode, 429, 'NaN nu trebuie sa lase cererile nelimitate');
        assert.ok(upstashCalls > 0, 'Upstash simulat a fost interogat');
    } finally {
        restore();
        delete process.env.UPSTASH_REDIS_REST_URL;
        delete process.env.UPSTASH_REDIS_REST_TOKEN;
    }
});

test('22. [SEC-006] Fara ADMIN_NOTIFICATION_EMAIL raspunsul este 500 controlat si nu se trimite nimic catre Resend', async () => {
    __resetRateLimitMap();
    process.env.RESEND_API_KEY = 'stub-resend-key';
    const saved = process.env.ADMIN_NOTIFICATION_EMAIL;
    delete process.env.ADMIN_NOTIFICATION_EMAIL;
    const { resendCalls, restore } = installMockFetch();
    try {
        const res = await postContact({ ip: '198.51.100.70' });
        assert.equal(res.statusCode, 500);
        assert.equal(res.body.title, 'Configuration Error');
        assert.match(String(res.getHeader('content-type')), /application\/problem\+json/);
        assert.equal(resendCalls.length, 0);
        const src = fs.readFileSync(path.join(ROOT_DIR, 'api/contact.js'), 'utf8');
        assert.ok(!/tiberiumilitaru89/.test(src), 'fara adrese personale hardcodate in api/contact.js');
    } finally {
        restore();
        process.env.ADMIN_NOTIFICATION_EMAIL = saved;
    }
});

test('23. [SEC-002] Turnstile: token lipsa/invalid => 400, verificare indisponibila => 503 (fail-closed), secret lipsa => 500; niciun email trimis', async () => {
    __resetRateLimitMap();
    process.env.RESEND_API_KEY = 'stub-resend-key';
    const { resendCalls, restore } = installMockFetch();
    try {
        const missing = await postContact({ ip: '198.51.100.80', email: 'ts1@exemplu.ro', body: { _turnstile: undefined } });
        assert.equal(missing.statusCode, 400);
        assert.equal(missing.body.invalid_params?.[0]?.name, '_turnstile');

        const invalid = await postContact({ ip: '198.51.100.81', email: 'ts2@exemplu.ro', body: { _turnstile: 'token_fals' } });
        assert.equal(invalid.statusCode, 400);

        const tooLong = await postContact({ ip: '198.51.100.82', email: 'ts3@exemplu.ro', body: { _turnstile: 'x'.repeat(3000) } });
        assert.equal(tooLong.statusCode, 400);

        const nonString = await postContact({ ip: '198.51.100.83', email: 'ts4@exemplu.ro', body: { _turnstile: { $ne: 1 } } });
        assert.equal(nonString.statusCode, 400);

        assert.equal(resendCalls.length, 0, 'fara token valid nu se trimite nimic');
    } finally {
        restore();
    }

    // Siteverify indisponibil (eroare de retea) => fail-closed
    const down = installMockFetch({
        onOther: () => undefined
    });
    const wrapped = globalThis.fetch;
    globalThis.fetch = async (url, init) => {
        if (String(url).startsWith('https://challenges.cloudflare.com')) throw new Error('network down');
        return wrapped(url, init);
    };
    try {
        const res = await postContact({ ip: '198.51.100.84', email: 'ts5@exemplu.ro' });
        assert.equal(res.statusCode, 503);
        assert.equal(down.resendCalls.length, 0);
    } finally {
        down.restore();
    }

    // Siteverify cu raspuns HTTP 500 => fail-closed
    const http500 = installMockFetch();
    const wrapped500 = globalThis.fetch;
    globalThis.fetch = async (url, init) => {
        if (String(url).startsWith('https://challenges.cloudflare.com')) return new Response('oops', { status: 500 });
        return wrapped500(url, init);
    };
    try {
        const res = await postContact({ ip: '198.51.100.85', email: 'ts6@exemplu.ro' });
        assert.equal(res.statusCode, 503);
        assert.equal(http500.resendCalls.length, 0);
    } finally {
        http500.restore();
    }

    // Secret lipsa => configuratie gresita, nu se ocoleste verificarea
    const savedSecret = process.env.TURNSTILE_SECRET_KEY;
    delete process.env.TURNSTILE_SECRET_KEY;
    const noSecret = installMockFetch();
    try {
        const res = await postContact({ ip: '198.51.100.86', email: 'ts7@exemplu.ro' });
        assert.equal(res.statusCode, 500);
        assert.equal(noSecret.resendCalls.length, 0);
    } finally {
        noSecret.restore();
        process.env.TURNSTILE_SECRET_KEY = savedSecret;
    }
});

test('24. [SEC-002] Turnstile valid: serverul trimite secretul si tokenul catre siteverify si accepta cererea', async () => {
    __resetRateLimitMap();
    process.env.RESEND_API_KEY = 'stub-resend-key';
    /** @type {any[]} */
    const verifyBodies = [];
    const { resendCalls, restore } = installMockFetch({ turnstile: (b) => verifyBodies.push(b) });
    try {
        const res = await postContact({ ip: '198.51.100.87', email: 'ts-ok@exemplu.ro' });
        assert.equal(res.statusCode, 200);
        assert.equal(verifyBodies.length, 1);
        assert.deepEqual(verifyBodies[0], { secret: TURNSTILE_SECRET, response: TURNSTILE_OK });
        assert.ok(resendCalls.some((c) => c.to.includes('admin@exemplu.ro')));
    } finally {
        restore();
    }
});

test('25. [SEC-002] Plafonul global (30/ora) opreste notificarile catre admin indiferent de IP/email: a 31-a => 429', async () => {
    __resetRateLimitMap();
    process.env.RESEND_API_KEY = 'stub-resend-key';
    const { resendCalls, restore } = installMockFetch();
    try {
        for (let i = 1; i <= 30; i++) {
            const res = await postContact({ ip: `192.0.2.${i}`, email: `global${i}@exemplu.ro` });
            assert.equal(res.statusCode, 200, `cererea globala #${i}`);
        }
        const adminMailsBefore = resendCalls.filter((c) => c.to.includes('admin@exemplu.ro')).length;
        assert.equal(adminMailsBefore, 30);

        const over = await postContact({ ip: '192.0.2.200', email: 'global31@exemplu.ro' });
        assert.equal(over.statusCode, 429);
        assert.match(String(over.getHeader('content-type')), /application\/problem\+json/);
        assert.equal(
            resendCalls.filter((c) => c.to.includes('admin@exemplu.ro')).length,
            30,
            'peste plafon nu se mai trimite nicio notificare'
        );
    } finally {
        restore();
    }
});

test('26. [SEC-005] Pe Vercel IP-ul vine doar din x-vercel-forwarded-for; x-forwarded-for/x-real-ip rotite nu ocolesc limita', async () => {
    __resetRateLimitMap();
    process.env.RESEND_API_KEY = 'stub-resend-key';
    process.env.VERCEL = '1';
    const { restore } = installMockFetch();
    try {
        for (let i = 1; i <= 5; i++) {
            const res = await postContact({
                ip: '198.51.100.110',
                email: `spoof${i}@exemplu.ro`,
                headers: { 'x-forwarded-for': `10.0.0.${i}`, 'x-real-ip': `10.1.0.${i}` }
            });
            assert.equal(res.statusCode, 200);
        }
        const sixth = await postContact({
            ip: '198.51.100.110',
            email: 'spoof6@exemplu.ro',
            headers: { 'x-forwarded-for': '10.0.0.250', 'x-real-ip': '10.1.0.250' }
        });
        assert.equal(sixth.statusCode, 429, 'headerele spoofabile nu schimba bucket-ul IP');

        // Fara x-vercel-forwarded-for, headerele spoofabile sunt ignorate => toate cad in bucket-ul partajat
        __resetRateLimitMap();
        for (let i = 1; i <= 5; i++) {
            const res = await postContact({
                email: `noxvff${i}@exemplu.ro`,
                headers: { 'x-vercel-forwarded-for': '', 'x-forwarded-for': `10.2.0.${i}` }
            });
            assert.equal(res.statusCode, 200);
        }
        const sixthShared = await postContact({
            email: 'noxvff6@exemplu.ro',
            headers: { 'x-vercel-forwarded-for': '', 'x-forwarded-for': '10.2.0.250' }
        });
        assert.equal(sixthShared.statusCode, 429);
    } finally {
        restore();
        delete process.env.VERCEL;
    }
});

test('27. [SEC-007] Valorile controlate de client (Origin, _formDuration) sunt trunchiate in loguri', async () => {
    __resetRateLimitMap();
    const logged = [];
    const originalWarn = console.warn;
    console.warn = (line) => { logged.push(String(line)); };
    try {
        const hugeOrigin = `https://${'a'.repeat(5000)}.example.com`;
        const badOrigin = await postContact({ ip: '198.51.100.120', headers: { origin: hugeOrigin } });
        assert.equal(badOrigin.statusCode, 403);

        const hugeDuration = 'z'.repeat(5000);
        const trapped = await postContact({ ip: '198.51.100.121', body: { _formDuration: hugeDuration } });
        assert.equal(trapped.statusCode, 200);

        assert.ok(logged.length >= 2, 'ambele evenimente au fost logate');
        for (const line of logged) {
            assert.ok(line.length < 600, `linia de log trebuie sa fie scurta (are ${line.length})`);
            assert.ok(!line.includes('a'.repeat(200)) && !line.includes('z'.repeat(200)), 'valoarea bruta nu apare in log');
        }
    } finally {
        console.warn = originalWarn;
    }
});

test('28. [SEC-002] CSP permite Cloudflare Turnstile doar pentru script-src si frame-src (fara wildcard, fara unsafe-inline)', () => {
    const vercelConfig = JSON.parse(fs.readFileSync(path.join(ROOT_DIR, 'vercel.json'), 'utf8'));
    const globalHeaders = vercelConfig.headers.find((h) => h.source === '/(.*)');
    const csp = String(globalHeaders.headers.find((h) => h.key === 'Content-Security-Policy').value);
    const directives = Object.fromEntries(
        csp.split(';').map((d) => d.trim()).filter(Boolean).map((d) => {
            const [name, ...values] = d.split(/\s+/);
            return [name, values];
        })
    );
    assert.deepEqual(directives['script-src'], ["'self'", 'https://challenges.cloudflare.com']);
    assert.deepEqual(directives['frame-src'], ['https://challenges.cloudflare.com']);
    assert.deepEqual(directives['connect-src'], ["'self'"]);
    assert.ok(!csp.includes("'unsafe-inline'") && !csp.includes("'unsafe-eval'"));
    assert.ok(!/\*/.test(csp), 'fara wildcard in CSP');
});

test('29. [RING-001] RingGallery 3D respecta SSOT, Strict CSP (zero innerHTML/style) si geometria pasului minim', () => {
    assert.equal(shortestRingStepDelta(0, 1, 7), 1);
    assert.equal(shortestRingStepDelta(6, 0, 7), 1, 'wrap-around inainte 6 -> 0');
    assert.equal(shortestRingStepDelta(0, 6, 7), -1, 'wrap-around inapoi 0 -> 6');
    assert.equal(shortestRingStepDelta(2, 5, 7), 3);
    assert.equal(shortestRingStepDelta(0, 0, 1), 0);

    const ringSrc = fs.readFileSync(path.join(ROOT_DIR, 'src/gallery/RingGallery.js'), 'utf8');
    assert.match(ringSrc, /import \{ PROJECTS \} from '\.\.\/data\/projects\.js'/);
    assert.ok(!/\.innerHTML\b|\.outerHTML\b|\.style\./.test(ringSrc), 'RingGallery fara innerHTML/outerHTML/element.style');

    const indexHtml = fs.readFileSync(path.join(ROOT_DIR, 'index.html'), 'utf8');
    for (const lang of /** @type {const} */ (['ro', 'en'])) {
        const html = renderPage(indexHtml, lang);
        assert.ok(html.includes('id="ringGalleryWrap"'), `ringGalleryWrap prezent in ${lang}`);
        assert.ok(html.includes('id="projectsViewRingBtn"'), `projectsViewRingBtn prezent in ${lang}`);
        assert.ok(html.includes('id="projectsViewCardsBtn"'), `projectsViewCardsBtn prezent in ${lang}`);
        assert.ok(html.includes('id="modalLiveLink"'), `modalLiveLink prezent in ${lang}`);
        assert.ok(!html.includes('@@PROJECT_COUNT@@'), `fara placeholder @@PROJECT_COUNT@@ ramas in ${lang}`);
    }
});

test('30. [RING-002] Fiecare proiect are captura reala WebP valida (<80KB) folosita in Inel, Carduri si Modal', () => {
    const indexHtml = fs.readFileSync(path.join(ROOT_DIR, 'index.html'), 'utf8');
    const renderedRo = renderPage(indexHtml, 'ro');
    const publicDir = path.join(ROOT_DIR, 'public');

    for (const project of PROJECTS) {
        assert.ok(typeof project.previewImage === 'string' && project.previewImage.startsWith('/projects/'), `${project.key} are previewImage`);
        const diskPath = path.join(publicDir, project.previewImage);
        assert.ok(fs.existsSync(diskPath), `${project.previewImage} exista pe disc`);
        const bytes = fs.readFileSync(diskPath);
        assert.equal(bytes.subarray(0, 4).toString('ascii'), 'RIFF', `${project.previewImage} RIFF header`);
        assert.equal(bytes.subarray(8, 12).toString('ascii'), 'WEBP', `${project.previewImage} WEBP header`);
        assert.ok(bytes.length < 80_000, `${project.previewImage} sub 80 KB (${bytes.length} B)`);
        assert.ok(renderedRo.includes(`src="${project.previewImage}"`), `${project.previewImage} randat in cardurile statice`);
    }
});

test('31. [RING-003] Deep-link slugs, RingMascot Strict CSP si carduri clicabile respecta toate invariantele', () => {
    const slugs = PROJECTS.map((p) => p.slug);
    assert.equal(new Set(slugs).size, PROJECTS.length, 'fiecare proiect are slug unic');
    for (const slug of slugs) {
        assert.match(slug, /^[a-z0-9-]+$/, `slug URL-safe: ${slug}`);
    }
    assert.equal(findProjectBySlug('instalbloc')?.key, 'proj3');
    assert.equal(findProjectBySlug('  FLORARIA-SIATI ')?.key, 'proj2');
    assert.equal(findProjectBySlug('proj7')?.slug, 'atelier-arta');
    assert.equal(findProjectBySlug('inexistent'), undefined);
    assert.equal(findProjectBySlug(''), undefined);

    assert.equal(clampAxis(2.5, -1, 1), 1);
    assert.equal(clampAxis(-3, -1, 1), -1);
    assert.equal(clampAxis(0.4, -1, 1), 0.4);

    const mascotSrc = fs.readFileSync(path.join(ROOT_DIR, 'src/gallery/RingMascot.js'), 'utf8');
    const ringSrc = fs.readFileSync(path.join(ROOT_DIR, 'src/gallery/RingGallery.js'), 'utf8');
    const ringCss = fs.readFileSync(path.join(ROOT_DIR, 'src/gallery/ring-gallery.css'), 'utf8');
    assert.ok(!/\.innerHTML\b|\.outerHTML\b|\.style\.|Math\.random\s*\(/.test(mascotSrc), 'RingMascot fara innerHTML/style/Math.random');
    assert.ok(mascotSrc.includes('ring-atom-base') && mascotSrc.includes('ring-atom-conduit') && mascotSrc.includes('ring-mascot-bob'), 'Atom + fascicul date + GPU bob wrapper prezente in RingMascot');
    assert.ok(ringSrc.includes('ring-spoke') && ringSrc.includes('ensureRingInitialized'), 'Fire radiale si lazy-init mobil prezente in RingGallery');
    assert.ok(ringSrc.includes("wrap.addEventListener('mouseleave'"), 'Iesirea mouse-ului din caseta revine in Vedere de sus');
    const scriptSrc = fs.readFileSync(path.join(ROOT_DIR, 'src/script.js'), 'utf8');
    assert.match(scriptSrc, /const defaultTheme = 'dark';/, 'Tema implicita este Dark Mode');
    assert.ok(!/@keyframes botFloat[\s\S]*?margin-bottom/.test(ringCss), 'botFloat anima doar transform (GPU compositor, zero reflow)');

    const indexHtml = fs.readFileSync(path.join(ROOT_DIR, 'index.html'), 'utf8');
    assert.ok(!indexHtml.includes('ringMascotPreviewBar'), 'Bannerul temporar de preview a fost curatat');
    for (const lang of /** @type {const} */ (['ro', 'en'])) {
        const html = renderPage(indexHtml, lang);
        assert.ok(html.includes('id="ringMascotMount"'), `ringMascotMount prezent in ${lang}`);
        assert.ok(html.includes('id="modalCopyLinkBtn"'), `modalCopyLinkBtn prezent in ${lang}`);
        assert.ok(html.includes('project-card-media-btn'), `project-card-media-btn prezent in ${lang}`);
    }
});

test('32. [RING-004] Default Inel 3D pe mobil, comutator camera explicit, tema completa Atom+Robotel+Fir la 1 proiect si spatiere carduri', () => {
    const ringSrc = fs.readFileSync(path.join(ROOT_DIR, 'src/gallery/RingGallery.js'), 'utf8');
    const ringCss = fs.readFileSync(path.join(ROOT_DIR, 'src/gallery/ring-gallery.css'), 'utf8');
    const mainCss = fs.readFileSync(path.join(ROOT_DIR, 'src/styles.css'), 'utf8');
    const indexHtml = fs.readFileSync(path.join(ROOT_DIR, 'index.html'), 'utf8');

    assert.ok(!ringSrc.includes('isNarrowViewport'), 'Inel 3D este implicit si pe mobil (fallback doar pe prefers-reduced-motion)');
    assert.ok(ringSrc.includes("let currentView = prefersReducedMotion() ? 'cards' : 'ring';"), 'currentView porneste implicit pe ring');
    assert.ok(indexHtml.includes('id="ringCameraTopBtn"') && indexHtml.includes('id="ringCameraPanoramaBtn"'), 'Comutator segmentat Vedere de sus / Panorama 3D');
    assert.ok(indexHtml.includes('id="ringGalleryStage" data-camera="top" data-ring-count="7"'), 'stage are atribut initial data-ring-count');
    assert.ok(ringSrc.includes("stage.setAttribute('data-ring-count'"), 'RingGallery sincronizeaza data-ring-count pe stage');
    assert.ok(ringSrc.includes('singleHint') && ringSrc.includes('total <= 1 ? ui.singleHint : ui.dragHint'), 'Hint dedicat pentru filtrul cu 1 proiect');
    assert.ok(ringSrc.includes('pendulumPhase') && ringSrc.includes('Math.sin(pendulumPhase) * 15'), 'Pendulare usoara +/-15deg in Vedere de sus pentru filtrul cu 1 proiect');
    assert.ok(ringCss.includes('.ring-gallery-carousel[data-ring-count="1"] .ring-spoke[data-ring-slot="0"]'), 'Fir radial activ conectat la Atom si pentru 1 proiect');
    assert.ok(ringCss.includes('.ring-gallery-carousel[data-ring-count="1"] .ring-card[data-ring-slot="0"] { transform: rotateY(0deg) translateZ(calc(var(--ring-radius) * 0.62)); }'), 'Cardul unic sta pe orbita, nu in Z=0 peste Atom');
    assert.ok(!ringCss.includes('.ring-gallery-stage[data-ring-count="1"][data-camera] .ring-mascot-pedestal'), 'Mascota centrala (Atom + Robotel) ramane vizibila pe orice filtru');
    assert.ok(!/@media \(max-width: 768px\)[\s\S]*?\.project-card-media/.test(ringCss), 'project-card-media nu schimba marginile la 768px inainte de padding-ul cardului (480px)');
    assert.ok(/@media \(max-width: 480px\)[\s\S]*?\.project-card-media/.test(ringCss), 'project-card-media se aliniaza cu padding-ul cardului la 480px');
    assert.ok(/\.ring-card-chip\s*\{[\s\S]*?text-overflow:\s*ellipsis/.test(ringCss), 'Chip-urile din cardul 3D nu sunt taiate brusc fara ellipsis');
    assert.ok(/\.project-header\s*\{[\s\S]*?gap:\s*12px/.test(mainCss), 'Header-ul cardului clasic are gap explicit intre iconita si categorie');
    assert.ok(/\.project-icon-badge\s*\{[\s\S]*?flex-shrink:\s*0/.test(mainCss), 'Iconita cardului clasic nu se comprima pe mobil');
});
