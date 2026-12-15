// @ts-check
/**
 * SURSĂ UNICĂ pentru proiectele din portofoliu (SSOT).
 * Consumatori: cardurile din index.html (generate la build), modalul din src/script.js, dicționarul i18n (src/data/i18n.js)
 * și universul 3D (src/swarm/SwarmEngine.js: noduri, studii de caz, linkuri).
 * Un proiect nou se adaugă DOAR aici (RO + EN); tests/portfolio-security-and-logic.test.js verifică completitudinea.
 *
 * @typedef {{ tag: string, title: string, summary: string, tags: string[], nodeDesc: string, desc: string, badge: string,
 *   challenge: string, architecture: string, results: string[], stack: string[], detailsAria: string,
 *   liveTitle?: string, githubTitle?: string, privateLabel?: string, privateTitle?: string }} ProjectCopy
 * @typedef {{ key: string, slug: string, category: 'saas' | 'ecommerce' | 'crm' | 'civic', icon: string, previewImage?: string,
 *   links: { live: string | null, github: string | null, private: boolean }, hideLiveButton?: boolean,
 *   node: { kind: string, dx: number, dy: number, dz: number }, ro: ProjectCopy, en: ProjectCopy }} Project
 */

/** @type {Project[]} */
export const PROJECTS = [
  {
    "key": "proj3",
    "slug": "instalbloc",
    "category": "crm",
    "icon": "fa-toolbox",
    "previewImage": "/projects/proj3.webp",
    "links": {
      "live": "https://www.instalbloc.ro",
      "github": null,
      "private": false
    },
    "node": {
      "kind": "release",
      "dx": -6.8,
      "dy": 4.5,
      "dz": 2.4
    },
    "ro": {
      "tag": "Platformă pentru Asociații & Meșteri",
      "title": "Aplicație CRM & Gestiune Servicii (Instalbloc)",
      "summary": "Platformă online care conectează locatarii și asociațiile de proprietari cu instalatori și electricieni autorizați. Locatarii pot sesiza rapid o avarie chiar de la avizierul blocului (prin cod QR), primesc oferte transparente de la meșteri verificați și beneficiază de garanție pentru fiecare lucrare finalizată.",
      "tags": [
        "Sesizări Rapide prin QR",
        "Meșteri Autorizați",
        "Garanție 12 Luni",
        "Plată Online Sigură"
      ],
      "nodeDesc": "Platformă online care conectează locatarii și asociațiile de proprietari cu instalatori și electricieni autorizați: sesizări rapide prin cod QR de la avizier, oferte transparente și garanție 12 luni.",
      "desc": "Platformă enterprise Full-Stack dedicată asociațiilor de proprietari, locatarilor și prestatorilor tehnici autorizați, eliminând timpii morți la intervenții, oferind dispecerat centralizat și gestiune automată a abonamentelor și plăților.",
      "badge": "SaaS / PropTech & Marketplace (2026)",
      "challenge": "Asociațiile de proprietari și clienții independenți se confruntau cu timpi mari de răspuns la avarii tehnice, lipsă de meșteri autorizați pe județe/domenii și absența unui sistem centralizat de evidență financiară, abonamente și raportare executivă.",
      "architecture": "Arhitectură Cloud Zero-Defect pe Next.js 16 Edge SSR rulat pe Cloudflare Workers prin OpenNext (cu @libsql/isomorphic-ws și @aws-sdk izolate extern), suport PWA nativ pentru operare mobilă și offline (sw.js, manifest.json, prompt instalare), persistență distribuită pe Turso Cloud (LibSQL) cu Drizzle ORM, validare Zod și tabelă dedicată audit_logs. Stocare foto în Cloudflare R2 (zero cost egress) cu compresie automată WebP pe client (Canvas API, <200KB). Telemetrie dublă Google Analytics 4 (G-NVLRZGRMGP) & Microsoft Clarity (z6ajzshxok) cu politică CSP strictă bazată pe Nonce criptografic per-request și mascare automată PII în formulare conform GDPR. Digest executiv săptămânal automatizat pe e-mail cu integrare directă Google Analytics Data API prin schimb de token JWT nativ în Edge fără SDK-uri grele. Plăți cu cardul prin NETOPIA Payments API v2 (REST) cu IPN semnat JWT RS512 verificat în node:crypto și confirmare server-to-server /operation/status, abonamente lunare fără debitare recurentă (reminder de reînnoire pe email) și facturi emise exclusiv la confirmarea plății. Protecție anti-bot Cloudflare Turnstile pe raportare QR, înregistrare și autentificare, monitorizare erori cu Sentry. Arhitectură dual-role cu izolare strictă a Dispeceratului General Super-Admin, telemetrie financiară în timp real, monitorizare deficite prestatori per județ/domeniu (< 3 prestatori), regulă anti-abuz de plafonare la maximum 3 modificări de ofertă cu protecție anti-spoofing pe sesiune, exporturi CSV conforme RFC-4180 cu UTF-8 BOM pentru compatibilitate nativă Excel, profil utilizator cu gestiune abonament și ștergere cont conform GDPR, centru de rapoarte modulare pe email (Resend API), autentificare prin sesiuni HMAC-SHA256 (timingSafeEqual) și coduri OTP CSPRNG, FSM determinist cu tranziții atomice (pe avariile QR din spațiul comun decide exclusiv administratorul asociației, pe cele din apartament locatarul prin link personal), garanție legală 12 luni cu PV de recepție, dispecerat cron Cloudflare Workers cu 2 declanșatoare native (0 * * * * orar pentru SLA 96h și 0 7 * * 1 lunea la 07:00 UTC pentru digestul săptămânal), digest executiv automatizat cu atașamente duale securizate (export CSV RFC-4180 cu protecție activă anti-injectare CWE-1236 și dashboard HTML interactiv standalone offline cu căutare instantă în client), șablon de email compact <10KB cu fluid tables mobile-first pentru eliminarea completă a trunchierii Gmail (zero clipping) și conformitate WCAG 2.2 AA pe dispozitive mobile.",
      "results": [
        "Scor Google PageSpeed 98-100 (Desktop 99/100, Mobile 98/100) cu optimizare Core Web Vitals (LCP redus la 1.1s, CLS 0, Edge SSR pe Cloudflare Workers cu OpenNext).",
        "Status: Live / Operațional în producție pe Cloudflare Workers & Cloudflare R2 (https://www.instalbloc.ro).",
        "Digest executiv automatizat pe Edge Cron (0 7 * * 1) cu atașamente duale securizate: CSV RFC-4180 (apărare CWE-1236) și dashboard HTML interactiv standalone offline.",
        "Șablon email compact (<10KB) cu fluid tables mobile-first: elimină 100% trunchierea Gmail ([Message clipped]) și asigură touch targets conforme WCAG 2.2 AA (min 44px).",
        "Telemetrie dublă GA4 & Microsoft Clarity cu CSP Nonce per-request și protecție GDPR (anonimizare IP & mascare automată PII).",
        "Digest executiv săptămânal automatizat cu extragere date audiență direct din Google Analytics Data API prin Service Account JWT nativ pe Edge.",
        "Trasabilitate și conformitate: tabelă dedicată audit_logs în Turso DB pentru jurnalizarea atomară a tuturor evenimentelor critice.",
        "Daemon orar autonom pe Cloudflare Edge (0 * * * *) pentru recepție tacită automată la 72h și monitorizare SLA critic la 96h.",
        "Garanție de conformitate legală pe 12 luni și Proces-Verbal de Recepție generabil digital pentru fiecare lucrare finalizată.",
        "Roluri separate: locatar QR fără cont (gratuit, plătește asociația), cont personal, prestator și Super-Admin; pe avariile din spațiul comun decide exclusiv administratorul asociației.",
        "Conformitate GDPR: pagină dedicată, export al datelor personale, ștergere cont și retenție limitată la 12 luni pentru datele locatarilor QR după închidere.",
        "Suport PWA nativ complet: offline caching, service worker dedicat, iconițe maskable și flux rapid de instalare pe ecranul principal.",
        "Dispecerat General Super-Admin: telemetrie financiară (3 lei/ap.), hartă deficite prestatori pe 41 de județe și rapoarte email modulare.",
        "Tarife transparente: 3 lei/apartament (minim 30 lei/asociație), 15 lei/lună prestator, 10 lei/lună client independent; plăți NETOPIA v2 și facturare la confirmarea plății.",
        "Regulă anti-abuz și anti-spoofing: plafonare strictă la maximum 3 modificări de ofertă per solicitare și verificare fermă de sesiune.",
        "Exporturi CSV RFC-4180 cu UTF-8 BOM: deschidere directă în Microsoft Excel cu diacritice românești 100% conservate.",
        "Pipeline multimedia eficient: compresie WebP nativă pe client (Canvas) și stocare securizată în Cloudflare R2 cu 0 taxe egress și ștergere automată a fișierelor orfane.",
        "Barieră mecanică Gatekeeper (ESLint zero warnings, compilare TypeScript strictă) și guvernanță Open Knowledge Format (OKF)."
      ],
      "stack": [
        "Next.js 16 (Edge SSR)",
        "PWA Nativ",
        "Cloudflare Workers & R2",
        "Turso Cloud (LibSQL)",
        "GA4 & Clarity",
        "GA4 Data API",
        "Audit Logs",
        "Drizzle ORM",
        "TypeScript (Zero-Any)",
        "NETOPIA API v2 (IPN JWT)",
        "Cloudflare Turnstile",
        "Sentry",
        "HMAC-SHA256 Auth",
        "RFC-4180 CSV BOM",
        "Resend Email"
      ],
      "detailsAria": "Detalii proiect despre Aplicație CRM",
      "liveTitle": "Vezi Live Demo (Instalbloc)"
    },
    "en": {
      "tag": "Platform for Homeowners & Contractors",
      "title": "Service Management & CRM Tool (Instalbloc)",
      "summary": "An online platform connecting residents and homeowner associations with certified plumbers and electricians. Residents can report an issue right from the building noticeboard (via QR code), receive transparent quotes from verified professionals, and get a warranty for every completed repair.",
      "tags": [
        "Quick QR Reporting",
        "Verified Contractors",
        "12-Month Warranty",
        "Secure Online Payment"
      ],
      "nodeDesc": "Online platform connecting residents and homeowner associations with certified plumbers and electricians: quick QR issue reporting, transparent quotes, and a 12-month warranty.",
      "desc": "Enterprise Full-Stack field service platform engineered for property associations, residents, and verified service contractors, eliminating dispatch delays with a unified command center, automated subscriptions, and payment processing.",
      "badge": "SaaS / PropTech & Marketplace (2026)",
      "challenge": "Homeowners associations and independent clients suffered from delayed responses to technical emergencies, lack of verified contractors by county and trade domain, and absence of a unified executive dashboard with financial telemetry, subscriptions, and automated reporting.",
      "architecture": "Cloud Zero-Defect Architecture on Next.js 16 Edge SSR hosted on Cloudflare Workers via OpenNext (with @libsql/isomorphic-ws and @aws-sdk bundled as externals), native PWA support for offline and mobile operation (sw.js, manifest.json, install prompt), distributed persistence on Turso Cloud (LibSQL) with Drizzle ORM, Zod runtime validation, and dedicated audit_logs table. Object media storage on Cloudflare R2 (zero egress fees) with client-side Canvas WebP compression (<200KB). Dual telemetry via Google Analytics 4 (G-NVLRZGRMGP) & Microsoft Clarity (z6ajzshxok) governed by a strict Content Security Policy with per-request cryptographic Nonce and automated GDPR PII masking. Automated weekly executive digest with audience metrics queried directly from the Google Analytics Data API via native Edge JWT exchange without heavy SDK bloat. Card payments via NETOPIA Payments API v2 (REST) with RS512 JWT-signed IPN verified in node:crypto and server-to-server /operation/status confirmation, monthly subscriptions without recurring charges (email renewal reminder), and invoices issued only on confirmed payment. Cloudflare Turnstile anti-bot protection on QR reporting, registration and login, plus Sentry error monitoring. Dual-role architecture with strict Super-Admin command center isolation, real-time revenue telemetry, county/trade contractor deficit monitoring (< 3 contractors), anti-spoofing session verification with max-3 offer revisions cap, RFC-4180 CSV exports with UTF-8 BOM, user profile section with subscription management and GDPR deletion, modular email reporting digests via Resend API, cryptographic HMAC-SHA256 sessions with CSPRNG OTP generation, deterministic FSM with atomic transitions (common-area QR incidents decided exclusively by the association admin, in-apartment incidents by the resident via a personal link), 12-month legal guarantee certificate with formal handover report, and Cloudflare Workers scheduled edge cron with dual active triggers (0 * * * * hourly for 96h SLA and 0 7 * * 1 Mondays at 07:00 UTC for executive digest), weekly digest with dual secure attachments (RFC-4180 CSV export with active CWE-1236 injection defense and standalone interactive offline HTML dashboard with instant client-side search), compact mobile-first fluid table email layout (<10KB) completely preventing Gmail clipping, and WCAG 2.2 AA mobile touch target compliance.",
      "results": [
        "Google PageSpeed 98-100 score (Desktop 99/100, Mobile 98/100) with Core Web Vitals optimization (LCP reduced to 1.1s, CLS 0, Edge SSR on Cloudflare Workers via OpenNext).",
        "Status: Live & Operational in production on Cloudflare Workers & Cloudflare R2 (https://www.instalbloc.ro).",
        "Automated executive digest on Edge Cron (0 7 * * 1) with dual secure attachments: RFC-4180 CSV (CWE-1236 defense) and standalone interactive offline HTML dashboard.",
        "Compact email template (<10KB) with mobile-first fluid tables: 100% immune to Gmail clipping ([Message clipped]) and fully WCAG 2.2 AA compliant (min 44px touch targets).",
        "Dual GA4 & Microsoft Clarity telemetry with per-request CSP Nonce and strict GDPR compliance (IP anonymization & automated PII form masking).",
        "Automated weekly executive digest with audience analytics pulled directly from Google Analytics Data API via native Edge JWT Service Account exchange.",
        "Traceability & compliance: dedicated audit_logs ledger table in Turso DB recording all critical system transitions.",
        "Autonomous hourly Cloudflare Edge cron daemon (0 * * * *) enforcing 72h tacit completion and 96h SLA escalation alerts.",
        "12-month legal warranty certificate and digital formal handover report generated for each completed job.",
        "Separate roles: account-free QR resident (free, paid by the association), personal account, contractor and Super-Admin; common-area incidents are decided exclusively by the association admin.",
        "GDPR compliance: dedicated page, personal data export, account deletion and 12-month retention cap for QR resident data after closure.",
        "Native PWA implementation: offline caching, dedicated service worker, maskable icons, and mobile home screen installation.",
        "Unified Super-Admin Command Center: revenue telemetry (3 RON/unit), 41-county contractor deficit monitoring, and modular email digests.",
        "Transparent pricing: 3 RON/apartment (30 RON/association minimum), 15 RON/month contractor, 10 RON/month independent client; NETOPIA v2 checkout and invoicing on confirmed payment.",
        "Anti-Abuse & Anti-Spoofing: strict ceiling of max 3 offer revisions per request and robust cryptographic session authorization.",
        "RFC-4180 CSV Exports with UTF-8 BOM: seamless native Excel opening preserving Romanian diacritics without character corruption.",
        "Optimized Media Pipeline: client-side WebP compression and secure Cloudflare R2 storage with zero egress fees and automated orphan cleanup.",
        "Mechanical Gatekeeper barrier (zero ESLint warnings, strict TypeScript build) and Open Knowledge Format (OKF) governance."
      ],
      "stack": [
        "Next.js 16 (Edge SSR)",
        "Native PWA",
        "Cloudflare Workers & R2",
        "Turso Cloud (LibSQL)",
        "GA4 & Clarity",
        "GA4 Data API",
        "Audit Logs",
        "Drizzle ORM",
        "TypeScript (Zero-Any)",
        "NETOPIA API v2 (IPN JWT)",
        "Cloudflare Turnstile",
        "Sentry",
        "HMAC-SHA256 Auth",
        "RFC-4180 CSV BOM",
        "Resend Email"
      ],
      "detailsAria": "Project details: CRM application",
      "liveTitle": "View live demo (Instalbloc)"
    }
  },
  {
    "key": "proj4",
    "slug": "viziune-urbana",
    "category": "civic",
    "icon": "fa-city",
    "previewImage": "/projects/proj4.webp",
    "links": {
      "live": "https://viziuneurbanaploiesti.ro",
      "github": "https://github.com/tiberiumilitaru89/viziune-urbana-ploiesti",
      "private": false
    },
    "node": {
      "kind": "file",
      "dx": 6.8,
      "dy": 4.1,
      "dz": -2
    },
    "ro": {
      "tag": "Platformă Civică & Implicare Comunitară",
      "title": "Platformă Civică & Audit Urban (Viziune Urbană Ploiești)",
      "summary": "Platformă civică dedicată locuitorilor din Ploiești pentru raportarea problemelor din cartiere și a stării blocurilor. Cetățenii pot trimite sesizări însoțite de fotografii în câteva secunde și pot urmări online, pas cu pas, stadiul fiecărui dosar până la rezolvare, alături de opțiunea de susținere a proiectelor comunitare.",
      "tags": [
        "Urmărire Dosar Online",
        "Sesizări cu Fotografii",
        "Afișe pentru Avizier",
        "Formular 230 Online"
      ],
      "nodeDesc": "Platformă civică pentru raportarea problemelor din cartiere și a stării blocurilor din Ploiești, cu trimitere rapidă de fotografii și urmărirea online a fiecărui dosar.",
      "desc": "Platformă civică de anvergură pentru municipiul Ploiești, dedicată transparentizării auditurilor tehnice la asociațiile de proprietari, modernizării termoficării și digitalizării fluxurilor comunitare.",
      "badge": "CivicTech / Smart City (2026)",
      "challenge": "Cetățenii nu aveau un canal vizual și centralizat prin care să urmărească proiectele de infrastructură ale orașului sau să raporteze punctual problemele din cartiere.",
      "architecture": "Full-Stack pe Next.js 16 cu React 19 și TypeScript strict Zero-Any, conectat la Supabase (PostgreSQL & Storage). Include: strat de autentificare server-side pe bază de HMAC-SHA256 cu timingSafeEqual și cookie-uri HttpOnly; validare Fail-Fast a variabilelor de mediu în src/env.ts (Zod) cu eliminarea oricărui fallback nesigur în producție; separare absolută CSS/JS (Zero inline styles) prin clase utilitare Tailwind și fișiere CSS dedicate; Portal Public de Urmărire (/status) cu căutare după număr dosar unic (DOSAR-PH-XXX) și Stepper FSM în 5 pași determiniști; Panou Administrativ complet (/admin) cu 6 module (Asociații, Parteneri Oficiali, Galerie Lucrări, Metrici Globale, Formulare 230, Donații); pipeline securizat de upload imagini în Supabase Storage (validare MIME strictă, 5MB); generator oficial de Fișe de Avizier (A4 Print/PDF cu QR Code); export borderou centralizator ANAF Formular 230 în CSV cu UTF-8 BOM; sliding-window rate limiting pe IP; validare algoritmică a CNP-urilor; capcane invizibile Honeypot; pipeline de email tranzacțional prin Resend API cu DKIM & SPF verificate; barieră mecanică Gatekeeper și documentare OKF.",
      "results": [
        "Scor Google PageSpeed 98-100 (Desktop 99/100, Mobile 98/100) cu optimizare Core Web Vitals (LCP redus la 1.2s, CLS 0, A11y 100/100).",
        "Portal public transparent (/status) cu stepper FSM determinist în 5 pași și căutare instantă fără scurgeri PII.",
        "Separare absolută CSS/JS (Zero inline styling) garantând conformitatea deplină cu Content Security Policy strictă.",
        "Validare Fail-Fast a configurației de mediu (src/env.ts) împiedicând pornirea aplicației cu secrete implicite.",
        "Panou de control centralizat cu 6 secțiuni administrative, upload Supabase Storage și generator fișe avizier A4.",
        "Securitate de nivel enterprise: sesiuni server HMAC-SHA256 cu timingSafeEqual, protecție împotriva atacurilor side-channel și rate limiting pe IP.",
        "Pipeline de email Resend cu livrabilitate maximă garantată prin chei criptografice DKIM & SPF pe domeniu autorizat.",
        "Conformitate fiscală ANAF: export nativ de borderou Formular 230 în format CSV cu UTF-8 BOM pentru Excel.",
        "Barieră mecanică Gatekeeper (tsc && eslint && next build) cu 0 erori și 0 avertismente."
      ],
      "stack": [
        "Next.js 16",
        "React 19",
        "TypeScript (Zero-Any)",
        "Supabase (PostgreSQL & Storage)",
        "HMAC-SHA256 Auth",
        "Resend Email",
        "Tailwind CSS"
      ],
      "detailsAria": "Detalii proiect despre Viziune Urbană Ploiești",
      "liveTitle": "Vezi Platforma Online",
      "githubTitle": "Vezi depozitul pe GitHub"
    },
    "en": {
      "tag": "Civic Platform & Community Action",
      "title": "Civic Platform & Urban Audit (Viziune Urbană Ploiești)",
      "summary": "A civic platform built for Ploiești residents to report neighborhood issues and building conditions. Citizens can submit photo reports in seconds and track the progress of each case online step by step until resolved, alongside options to support local community initiatives.",
      "tags": [
        "Online Case Tracking",
        "Photo Reports",
        "Noticeboard Sheets",
        "Online Form 230"
      ],
      "nodeDesc": "Civic platform for Ploiești residents to report neighborhood and building issues with photos and track the progress of each case online step by step.",
      "desc": "Large-scale civic platform engineered for the municipality of Ploiești to modernize technical audits for homeowners associations, drive district heating upgrades, and digitize community governance.",
      "badge": "CivicTech / Smart City (2026)",
      "challenge": "Citizens lacked a centralized visual hub to track municipal infrastructure projects or submit geo-targeted neighborhood issue reports.",
      "architecture": "Full-Stack on Next.js 16 with React 19 and strict Zero-Any TypeScript, backed by Supabase (PostgreSQL & Storage). Features: server-side HMAC-SHA256 sessions with timingSafeEqual and HttpOnly cookies; Fail-Fast runtime validation of environment variables in src/env.ts (Zod) with zero insecure production fallbacks; absolute CSS/JS decoupling (zero inline styles) via semantic Tailwind utilities and dedicated stylesheets; Public Case Tracking Portal (/status) with unique case search (DOSAR-PH-XXX) and a 5-step deterministic FSM stepper; 6-module Admin Dashboard (/admin); secure direct image upload to Supabase Storage (strict MIME filtering, 5MB ceiling); official A4 noticeboard sheet generator with QR code; collective ANAF Form 230 borderou export in CSV with UTF-8 BOM; IP sliding-window rate limiting; algorithmic CNP verification; Honeypot anti-bot traps; transactional email through Resend API with verified DKIM/SPF keys; mechanical Gatekeeper build barrier, and OKF SSOT governance.",
      "results": [
        "Google PageSpeed 98-100 score (Desktop 99/100, Mobile 98/100) with full Core Web Vitals optimization (LCP reduced to 1.2s, CLS 0, A11y 100/100).",
        "Public dossier tracking portal (/status) with a 5-step deterministic FSM stepper and zero PII exposure.",
        "Absolute CSS/JS separation (zero inline styling) ensuring complete compliance with strict Content Security Policy.",
        "Fail-Fast environment validation (src/env.ts) prohibiting startup with default or unverified credentials.",
        "Comprehensive admin suite with 6 operational modules, direct Supabase Storage uploads, and printable A4 noticeboard sheets.",
        "Enterprise Zero-Trust security: timing-safe HMAC-SHA256 server sessions, side-channel attack mitigation, and IP rate limiting.",
        "Transactional Resend email infrastructure with verified DKIM and SPF records for optimal inbox delivery.",
        "Fiscal compliance with official ANAF Form 230 collective borderou generation in native Excel CSV format (UTF-8 BOM).",
        "Mechanical Gatekeeper barrier enforcing clean static compilation, linting, and build integrity at all times."
      ],
      "stack": [
        "Next.js 16",
        "React 19",
        "TypeScript (Zero-Any)",
        "Supabase (PostgreSQL & Storage)",
        "HMAC-SHA256 Auth",
        "Resend Email",
        "Tailwind CSS"
      ],
      "detailsAria": "Project details: Viziune Urbană Ploiești",
      "liveTitle": "View the online platform",
      "githubTitle": "View the repository on GitHub"
    }
  },
  {
    "key": "proj1",
    "slug": "cv-builder",
    "category": "saas",
    "icon": "fa-file-pdf",
    "previewImage": "/projects/proj1.webp",
    "links": {
      "live": "https://cvsmartats.web.app/",
      "github": "https://github.com/tiberiumilitaru89/cv-builder-ats",
      "private": false
    },
    "node": {
      "kind": "spec",
      "dx": -6.4,
      "dy": -4.8,
      "dz": 3.6
    },
    "ro": {
      "tag": "Carieră & Redactare CV Online",
      "title": "CV Builder Pro & ATS Analyzer (SaaS)",
      "summary": "Aplicație online care te ajută să îți construiești rapid un CV clar, modern și ușor de citit de angajatori. Primești recomandări pe loc pentru a-ți pune în valoare experiența, îți poți personaliza aspectul vizual și descarci CV-ul gata de trimis în format PDF, direct de pe telefon sau calculator.",
      "tags": [
        "Analiză CV în Timp Real",
        "Șabloane Moderne",
        "Descărcare Instantă PDF",
        "Ușor de Folosit pe Mobil"
      ],
      "nodeDesc": "Aplicație online care te ajută să îți construiești rapid un CV clar și modern, cu recomandări pe loc și descărcare instantă în format PDF.",
      "desc": "Platformă SaaS de redactare CV și analiză ATS în timp real, cu monetizare integrată, randare vectorială PDF pe microservicii serverless și flux complet automatizat.",
      "badge": "HR Tech / Web App (2026)",
      "challenge": "CV-urile cu formatare complexă sunt adesea interpretate greșit sau respinse de sistemele ATS (Applicant Tracking Systems) folosite de angajatori.",
      "architecture": "Frontend Vanilla JS ES6+ decuplat, fără dependențe grele. Arhitectură Cloud Serverless pe Firebase (Hosting, Firestore Live, Firebase Auth) și microservicii Cloud Functions (Node.js 22) cu Puppeteer ranforsat anti-SSRF/XSS. Ranforsat pe standarde Zero-Defect: tranzacții atomice Firestore pe scăderea creditelor pentru eliminarea race condition-urilor de debitare concurentă, barieră de idempotență deterministă Stripe prin registrul dedicat processed_stripe_events, CORS restrâns strict pe origini autorizate, Content Security Policy fără 'unsafe-inline', mutație Zero-Trust DOM via DOMPurify cu RETURN_DOM_FRAGMENT (zero innerHTML), eliminarea completă a stilurilor inline dinamice prin clase BEM, logging structurat JSON cu ID-uri de corelare și barieră mecanică Gatekeeper.",
      "results": [
        "Scor Google PageSpeed 99-100 (Desktop 100/100, Mobile 99/100, CLS 0.005, Accesibilitate WCAG AA 100/100).",
        "Arhitectură Serverless auto-scalabilă cu costuri minime de rulare pasivă și cold-start optimizat.",
        "Tranzacții atomice Firestore pe balanța de credite, garantând protecție matematică împotriva double-spend-ului și a accesului concurent.",
        "Registru tranzacțional de idempotență pentru webhook-urile Stripe (processed_stripe_events) cu protecție împotriva livrărilor repetate.",
        "Politici CSP de nivel bancar (zero 'unsafe-inline' în script-src) și mutații DOM sanitizate la nivel de nod prin DOMPurify DocumentFragment.",
        "Restricționare strictă a originilor CORS în Cloud Functions (anti-Cross-Origin abuse).",
        "Protecție Red-Team Puppeteer anti-SSRF cu blocare acces la metadata cloud (169.254.169.254) și izolare rețea.",
        "Sistem de logging forensic JSON (functions.logger) cu correlation ID unificat pentru auditabilitate completă.",
        "Barieră mecanică deterministă Gatekeeper și documentație arhitecturală sincronizată în Open Knowledge Format (OKF)."
      ],
      "stack": [
        "Vanilla JS ES6+",
        "Firebase (Hosting, Firestore, Auth)",
        "Cloud Functions (Node.js 22)",
        "Puppeteer",
        "Stripe",
        "DOMPurify"
      ],
      "detailsAria": "Detalii proiect despre Generator PDF",
      "liveTitle": "Vezi Live (CV Builder)",
      "githubTitle": "Vezi pe GitHub"
    },
    "en": {
      "tag": "Career & Online Resume Builder",
      "title": "CV Builder Pro & ATS Analyzer (SaaS)",
      "summary": "An easy-to-use online app that helps you quickly build a clean, modern resume that employers and recruitment systems can read effortlessly. Get instant tips to highlight your experience, customize the layout, and download a ready-to-send PDF from your phone or computer.",
      "tags": [
        "Live Resume Feedback",
        "Modern Templates",
        "Instant PDF Download",
        "Mobile Friendly"
      ],
      "nodeDesc": "Easy-to-use online app for building a clean, modern resume with instant improvement tips and one-click PDF download on phone or desktop.",
      "desc": "Production SaaS CV builder and real-time ATS scoring platform featuring serverless vector PDF rendering, integrated subscriptions, and automated workflows.",
      "badge": "HR Tech / Web App (2026)",
      "challenge": "Resumes with complex layouts are often misread or rejected by the ATS (Applicant Tracking Systems) that employers use.",
      "architecture": "Decoupled Vanilla JS ES6+ frontend with zero heavy runtime dependencies. Serverless cloud backend on Firebase (Hosting, Firestore Real-time, Firebase Auth) and Node.js 22 Cloud Functions running Puppeteer hardened against SSRF/XSS. Hardened to Zero-Defect standards: atomic Firestore transactions for credit deduction preventing concurrent debit race conditions, deterministic Stripe idempotency ledger with a dedicated processed_stripe_events collection, strict CORS origin gating, strict Content Security Policy without 'unsafe-inline', Zero-Trust DOM mutations via DOMPurify with RETURN_DOM_FRAGMENT (zero innerHTML), complete removal of dynamic inline styling via BEM classes, structured forensic JSON logging with correlation IDs, and mechanical Gatekeeper build barrier.",
      "results": [
        "Google PageSpeed 99-100 score (Desktop 100/100, Mobile 99/100, CLS 0.005, WCAG AA Accessibility 100/100).",
        "Self-scaling serverless architecture with near-zero idle maintenance costs and optimized warm starts.",
        "Atomic Firestore transactions on user credit balance guaranteeing mathematical protection against double-spending and race conditions.",
        "Idempotency ledger for Stripe webhooks (processed_stripe_events) mitigating duplicate event delivery risks.",
        "Strict Content Security Policy (no 'unsafe-inline') and DOM mutations sanitized at node level using DOMPurify DocumentFragment.",
        "Strict CORS origin allowlisting across all serverless Cloud Function entrypoints.",
        "Red-Team Puppeteer hardening with blocked cloud metadata access (169.254.169.254) and network isolation.",
        "Structured JSON logging pipeline (functions.logger) with unified correlation IDs for auditability.",
        "Deterministic Gatekeeper mechanical build barrier and SSOT architectural governance via Open Knowledge Format (OKF)."
      ],
      "stack": [
        "Vanilla JS ES6+",
        "Firebase (Hosting, Firestore, Auth)",
        "Cloud Functions (Node.js 22)",
        "Puppeteer",
        "Stripe",
        "DOMPurify"
      ],
      "detailsAria": "Project details: PDF resume generator",
      "liveTitle": "View live (CV Builder)",
      "githubTitle": "View on GitHub"
    }
  },
  {
    "key": "proj2",
    "slug": "floraria-siati",
    "category": "ecommerce",
    "icon": "fa-store",
    "previewImage": "/projects/proj2.webp",
    "links": {
      "live": "https://floraria-siati.ro",
      "github": null,
      "private": true
    },
    "node": {
      "kind": "claim",
      "dx": 6.4,
      "dy": -4.6,
      "dz": 1.5
    },
    "ro": {
      "tag": "Magazin Online & Comenzi Florale",
      "title": "Magazin Online cu Plată Securizată (Florăria Siati)",
      "summary": "Magazin online pentru o florărie locală din Ploiești, gândit să transforme vizitatorii în clienți: catalog vizual, comandă cu livrare programată sau ridicare din magazin, plată online sigură și cereri personalizate prin concierge. Include teme vizuale sezoniere și un panou intern pentru gestionarea comenzilor.",
      "tags": [
        "Plată Online Securizată",
        "Catalog de Produse",
        "Livrare sau Ridicare",
        "Panou de Comenzi"
      ],
      "nodeDesc": "Magazin online pentru o florărie locală, cu catalog vizual, livrare programată sau ridicare, plată online sigură și panou intern pentru comenzi.",
      "desc": "Platformă de comerț electronic pentru o florărie locală din Ploiești: comandă rapidă de pe mobil, plată online securizată, livrare programată sau ridicare din magazin și cereri personalizate prin concierge.",
      "badge": "E-Commerce / Retail (Live 2026)",
      "challenge": "Comenzile telefonice din perioadele de vârf (1–8 Martie, Valentine’s Day) duceau la blocaje operaționale, iar clienții nu aveau un flux clar pentru livrare programată, ridicare și cereri personalizate.",
      "architecture": "Astro 7 cu randare pe server pe Cloudflare Workers și Supabase (PostgreSQL) cu Row Level Security activat și forțat pe toate tabelele; accesul la date trece prin funcții RPC SECURITY DEFINER cu search_path fixat, iar cheia service_role rămâne exclusiv pe server. Plăți online prin EuPlătesc, cu confirmare server-la-server verificată criptografic și pagină dedicată /comanda/confirmare protejată cu token HMAC-SHA256; prețurile, cupoanele și totalurile se calculează numai pe server. Date personale criptate AES-256-GCM, facturare draft editabilă (/admin/draft-factura) cu validare localitate/județ pentru e-Factura PJ, sesiune de administrare semnată HMAC cu cotă de încercări în baza de date, Content Security Policy, HSTS și antete de securitate, date structurate JSON-LD pentru SEO, teme vizuale sezoniere și o bară dinamică pentru campanii comunitare.",
      "results": [
        "Flux complet de comandă: coș, livrare programată sau ridicare cu cod personal, plată online, pagină de confirmare în timp real și email tranzacțional.",
        "Prețuri, cupoane și totaluri calculate exclusiv pe server; clientul nu poate modifica suma de plată.",
        "Facturare draft editabilă cu reguli canonice de județ/sector pentru e-Factura și integrare pregătită SmartBill SPV.",
        "Audit intern de securitate și logică fără probleme critice; remedierile au fost aplicate prin migrări SQL versionate (0001–0030).",
        "Teste automate (823/823) pentru logica de comandă, facturare, securitatea API-urilor și SEO.",
        "Status: Live în producție (https://floraria-siati.ro); codul sursă este privat (proiect comercial de client)."
      ],
      "stack": [
        "Astro 7 (SSR)",
        "Cloudflare Workers",
        "Supabase (PostgreSQL + RLS)",
        "EuPlătesc",
        "AES-256-GCM",
        "HMAC Admin Session",
        "CSP & HSTS",
        "JSON-LD SEO"
      ],
      "detailsAria": "Detalii proiect despre Magazin Florărie",
      "liveTitle": "Vezi Magazinul Online (Florăria Siati)",
      "privateLabel": "Cod Privat (Client)",
      "privateTitle": "Proiect comercial cu cod proprietar protejat prin acord NDA"
    },
    "en": {
      "tag": "Online Store & Floral Orders",
      "title": "Online Store with Secure Payment (Floraria Siati)",
      "summary": "Online shop for a local florist in Ploiești, built to turn visitors into customers: visual catalog, ordering with scheduled delivery or in-store pickup, secure online payment and custom requests through a concierge form. Includes seasonal visual themes and an internal dashboard for managing orders.",
      "tags": [
        "Secure Online Payment",
        "Product Catalog",
        "Delivery or Pickup",
        "Order Dashboard"
      ],
      "nodeDesc": "Online shop for a local florist with a visual catalog, scheduled delivery or pickup, secure online payment and an internal order dashboard.",
      "desc": "E-commerce platform for a local florist in Ploiești: fast mobile ordering, secure online payment, scheduled delivery or in-store pickup, and custom requests through a concierge form.",
      "badge": "E-Commerce / Retail (Live 2026)",
      "challenge": "Phone orders during peak seasons (Valentine’s Day, March 1–8) caused operational bottlenecks, and customers had no clear flow for scheduled delivery, pickup and custom requests.",
      "architecture": "Astro 7 with server-side rendering on Cloudflare Workers and Supabase (PostgreSQL) with Row Level Security enabled and forced on every table; data access goes through SECURITY DEFINER RPC functions with a fixed search_path, and the service_role key stays server-side only. Online payments through EuPlătesc with cryptographically verified server-to-server confirmation and a dedicated /comanda/confirmare page protected by an HMAC-SHA256 token; prices, coupons and totals are computed on the server only. Personal data encrypted with AES-256-GCM, editable draft invoicing (/admin/draft-factura) with canonical city/county validation for e-Factura B2B, an HMAC-signed admin session with a database-backed login attempt quota, Content Security Policy, HSTS and security headers, JSON-LD structured data for SEO, seasonal visual themes and a dynamic community-campaign bar.",
      "results": [
        "Complete order flow: cart, scheduled delivery or pickup with a personal code, online payment, live confirmation status page and email confirmation.",
        "Prices, coupons and totals are computed on the server only; the customer cannot alter the amount to pay.",
        "Editable draft invoicing with canonical county/sector validation for e-Factura and SmartBill SPV readiness.",
        "Internal security and logic audit with no critical findings; fixes were applied through versioned SQL migrations (0001–0030).",
        "Automated tests (823/823) cover order logic, invoicing, API security and SEO.",
        "Status: Live in production (https://floraria-siati.ro); source code is private (commercial client project)."
      ],
      "stack": [
        "Astro 7 (SSR)",
        "Cloudflare Workers",
        "Supabase (PostgreSQL + RLS)",
        "EuPlătesc",
        "AES-256-GCM",
        "HMAC Admin Session",
        "CSP & HSTS",
        "JSON-LD SEO"
      ],
      "detailsAria": "Project details: florist online store",
      "liveTitle": "View Online Store (Floraria Siati)",
      "privateLabel": "Private Code (Client)",
      "privateTitle": "Commercial project with proprietary code protected by an NDA"
    }
  },
  {
    "key": "proj5",
    "slug": "portofoliu-3d",
    "category": "saas",
    "icon": "fa-shield-halved",
    "previewImage": "/projects/proj5.webp",
    "links": {
      "live": "https://www.tiberiumilitaru.ro",
      "github": "https://github.com/tiberiumilitaru89/portofoliu-tiberiu",
      "private": false
    },
    "hideLiveButton": true,
    "node": {
      "kind": "owner",
      "dx": 0,
      "dy": 6.6,
      "dz": -3
    },
    "ro": {
      "tag": "Site de Prezentare & Explorare 3D",
      "title": "Portofoliu Tiberiu & Universal 3D Engine",
      "summary": "Site-ul pe care te afli acum — gândit să se încarce instantaneu pe orice telefon sau laptop și să ofere o experiență plăcută, clară și accesibilă. Pe lângă prezentarea clasică a proiectelor și a serviciilor, include și un mod vizual 3D interactiv în care poți explora portofoliul într-un mod inedit.",
      "tags": [
        "Încărcare Instantanee",
        "Explorare 3D Interactivă",
        "Optimizat pentru Mobil",
        "Bilingv (RO / EN)"
      ],
      "nodeDesc": "Site-ul pe care te afli acum: încărcare instantanee pe orice dispozitiv, navigare clară și accesibilă, plus un mod vizual 3D interactiv pentru explorarea proiectelor.",
      "desc": "Platformă web ultra-performantă de prezentare profesională și demonstrare de capabilități tehnice, construită de la zero pe principii de arhitectură Zero-Defect.",
      "badge": "Zero-Trust Web & WebGL (2026)",
      "challenge": "Construirea unei platforme personale care să demonstreze simultan rigoare inginerească de nivel enterprise (Zero-Trust DOM, Strict CSP) și capabilități grafice avansate (WebGL 3D) fără librării grele.",
      "architecture": "Build toolchain Vite cu Vanilla ES6+ și WebGL 1.0 & GLSL Shaders pentru redarea pe GPU a unui univers interactiv de particule reactive cu modul eco adaptiv pe mobil (<18 noduri la redimensionare/rotire). Structurat pe standarde Zero-Defect și WCAG 2.2 AA: scor Google PageSpeed 98-100 și Lighthouse 100/100; ținte tactile calibrate la minim 44x44px pentru toate butoanele, drawer-ul mobil și modalele; atribut HTML inert pe meniul mobil; unități dinamice de viewport (dvh) și safe-area insets (iOS/Android) pentru prevenirea oricărui layout shift (CLS 0); Content Security Policy strictă fără 'unsafe-inline' în script-src; parsare sigură a template-urilor prin DOMParser eliminând orice folosire de innerHTML nesanitizat; mutații DOM Zero-Trust prin API-uri native (replaceChildren, createTextNode); separare completă CSS/JS fără atribute de stil inline dinamice; terminal CLI interactiv integrat cu sandboxare de comenzi; sistem bilingv complet (RO/EN) prin I18nModule; barieră mecanică Gatekeeper (ESLint zero warnings + Vite build) și guvernanță Open Knowledge Format (OKF).",
      "results": [
        "Scor Google PageSpeed 98-100 (Desktop 99/100, Mobile 98/100) cu optimizare totală Core Web Vitals (LCP 1.1s, CLS 0, INP < 50ms).",
        "Scor Google Lighthouse 100/100 pe Accesibilitate, Best Practices și SEO (TBT 0ms, FCP sub 1.2s).",
        "Conformitate deplină WCAG 2.2 AA: ținte tactile calibrate la minimum 44x44px pe butoane, modale și drawer mobil.",
        "Stare inert: meniul mobil este complet izolat de arborele de accesibilitate când este închis.",
        "Stabilitate vizuală prin unități dinamice dvh și safe-area-insets: zero jitter la expandarea barei de adrese din Safari/Chrome.",
        "Parsare DOM securizată via DOMParser fără innerHTML vulnerabil în întreaga logică de randare dinamică.",
        "Zero stiluri dinamice inline și separare completă conformă cu cele mai rigide standarde CSP.",
        "Motor 3D accelerat pe GPU cu WebGL 1.0 & GLSL Shaders, cu mod eco adaptiv pe dispozitive mobile.",
        "Terminal CLI funcțional direct în browser pentru inspecția stack-ului și navigare prin comenzi.",
        "Sincronizare bilingvă instantanee (RO/EN) fără refacerea arborelui DOM sau pâlpâire vizuală.",
        "Verificare mecanică deterministă la build prin scriptul Gatekeeper (ESLint + Vite) și trasabilitate OKF în .knowledge/."
      ],
      "stack": [
        "Vanilla Vite",
        "Custom WebGL / GLSL",
        "WebAudio Synth",
        "Strict CSP",
        "Vercel Functions"
      ],
      "detailsAria": "Detalii proiect despre Portofoliu Tiberiu",
      "githubTitle": "Vezi depozitul pe GitHub"
    },
    "en": {
      "tag": "Personal Website & 3D Exploration",
      "title": "Tiberiu Portfolio & Universal 3D Engine",
      "summary": "The website you are browsing right now — built to load instantly on any phone or laptop and provide a clear, accessible experience. Alongside the classic presentation of projects and services, it features an interactive 3D visual mode where you can explore the portfolio in a unique way.",
      "tags": [
        "Instant Loading",
        "Interactive 3D Mode",
        "Mobile Optimized",
        "Bilingual (RO / EN)"
      ],
      "nodeDesc": "The website you are browsing right now: instant loading on any device, clean accessible navigation, and an interactive 3D visual mode.",
      "desc": "Ultra-fast professional engineering portfolio and technical demonstration platform, engineered from scratch adhering to Zero-Defect principles.",
      "badge": "Zero-Trust Web & WebGL (2026)",
      "challenge": "Building a personal engineering platform that simultaneously demonstrates enterprise Zero-Trust security (Strict CSP, zero innerHTML) and custom 3D WebGL graphics without heavy frameworks.",
      "architecture": "Vite build toolchain with Vanilla ES6+ and WebGL 1.0 & GLSL Shaders rendering an interactive GPU-accelerated particle universe featuring orientation-adaptive mobile eco-mode (<18 nodes on resize/orientation change). Hardened to Zero-Defect and WCAG 2.2 AA standards: Google PageSpeed 98-100 and Lighthouse 100/100 scores; minimum 44x44px touch targets across all buttons, mobile drawer, and modals; inert HTML attribute on the mobile navigation drawer; dynamic viewport units (dvh) and safe-area insets (iOS/Android) completely preventing mobile layout shifts (CLS 0); strict Content Security Policy without 'unsafe-inline' in script-src; secure DOMParser template parsing eliminating unsanitized innerHTML; Zero-Trust DOM mutations through native APIs (replaceChildren, createTextNode); complete CSS/JS decoupling with zero dynamic inline styles; interactive client-side CLI terminal; full bilingual support (RO/EN) via I18nModule; mechanical Gatekeeper barrier (ESLint zero warnings + Vite build); and Open Knowledge Format (OKF) governance.",
      "results": [
        "Google PageSpeed 98-100 score (Desktop 99/100, Mobile 98/100) with complete Core Web Vitals optimization (LCP 1.1s, CLS 0, INP < 50ms).",
        "Google Lighthouse 100/100 score across Accessibility, Best Practices, and SEO (0ms TBT, sub-1.2s FCP).",
        "Full WCAG 2.2 AA compliance: all interactive touch targets calibrated to a minimum of 44x44px across buttons, modals, and mobile drawer.",
        "Inert state: the mobile drawer is completely isolated from the accessibility tree when inactive.",
        "Mobile layout stability via dynamic dvh units and safe-area insets: zero jitter when mobile browser address bars toggle.",
        "Hardened DOM parsing via DOMParser with zero vulnerable innerHTML throughout all dynamic UI modules.",
        "Zero dynamic inline styling and absolute decoupling adhering to strict CSP standards.",
        "GPU-accelerated WebGL 1.0 & GLSL Shaders particle engine with an adaptive eco mode on mobile devices.",
        "Interactive browser CLI terminal providing immediate stack inspection and keyboard-driven navigation.",
        "Seamless bilingual state switching (RO/EN) without DOM re-instantiation or visual layout shift.",
        "Deterministic Gatekeeper verification at build time (ESLint + Vite) and complete architectural traceability via OKF."
      ],
      "stack": [
        "Vanilla Vite",
        "Custom WebGL / GLSL",
        "WebAudio Synth",
        "Strict CSP",
        "Vercel Functions"
      ],
      "detailsAria": "Project details: Tiberiu portfolio",
      "githubTitle": "View the repository on GitHub"
    }
  },
  {
    "key": "proj6",
    "slug": "scoala-de-flori",
    "category": "civic",
    "icon": "fa-seedling",
    "previewImage": "/projects/proj6.webp",
    "links": {
      "live": "https://scoaladeflori.ro",
      "github": null,
      "private": true
    },
    "node": {
      "kind": "release",
      "dx": 0,
      "dy": -6.6,
      "dz": 2.6
    },
    "ro": {
      "tag": "Campanie Comunitară & Cursuri",
      "title": "Școala de Flori & Campania «Inima Comunității Prahovene»",
      "summary": "Site pentru o școală de design floral din Ploiești și pentru o campanie comunitară în Prahova. Vizitatorii se înscriu cu o fotografie și un scurt chestionar, organizatorii moderează participările dintr-un panou protejat, iar codul de reducere pleacă prin email după aprobare. Include regulamentul campaniei și cererile pentru cursuri.",
      "tags": [
        "Înscriere cu Fotografie",
        "Cod prin Email",
        "Panou de Moderare",
        "Cursuri & Evenimente"
      ],
      "nodeDesc": "Site pentru o școală de design floral și o campanie comunitară: înscriere cu fotografie și chestionar, cod prin email și panou de moderare.",
      "desc": "Site pentru o școală de design floral și o campanie comunitară: înscriere cu fotografie și chestionar, cod prin email, panou de moderare și cereri pentru cursuri.",
      "badge": "Web App / Campanie Comunitară (2026)",
      "challenge": "Organizatorii aveau nevoie să strângă participări din comunitate (fotografie și răspunsuri la chestionar) într-un mod sigur și conform GDPR, fără conturi pentru participanți, și să le modereze înainte de orice utilizare.",
      "architecture": "Astro 7 cu randare pe server pe Cloudflare Workers, în același proiect Supabase ca magazinul, cu Row Level Security forțat pe tabelele proprii. Fotografiile se validează, se re-codifică în WebP și se stochează într-un bucket privat; datele personale sunt criptate AES-256-GCM, iar codul de participare se trimite numai prin email dintr-o coadă dedicată, după aprobarea fotografiei de către moderator. Panou de moderare cu sesiune HMAC și cotă de login în baza de date. Content Security Policy strictă (script-src și style-src doar 'self'), COOP/CORP, HSTS; date structurate JSON-LD (Organization, WebSite, Event, Course, Breadcrumb); titluri și descrieri verificate automat pe toate cele 9 pagini publice.",
      "results": [
        "Audit intern de securitate și logică: fără probleme critice sau majore.",
        "Politică CSP strictă, fără scripturi sau stiluri inline.",
        "Fotografii re-codificate în WebP și păstrate într-un bucket privat, cu moderare înainte de publicare.",
        "SEO tehnic verificat de teste automate: canonical, sitemap, date structurate Event și Course, titluri și descrieri în limitele Google.",
        "Status: Live în producție (https://scoaladeflori.ro); codul sursă este privat."
      ],
      "stack": [
        "Astro 7 (SSR)",
        "Cloudflare Workers",
        "Supabase (PostgreSQL + RLS)",
        "AES-256-GCM",
        "Strict CSP",
        "Imagini WebP",
        "JSON-LD (Event, Course)",
        "Coadă email"
      ],
      "detailsAria": "Detalii proiect despre Școala de Flori",
      "liveTitle": "Vezi Site-ul Online (Școala de Flori)",
      "privateLabel": "Cod Privat",
      "privateTitle": "Proiect cu cod sursă privat"
    },
    "en": {
      "tag": "Community Campaign & Courses",
      "title": "Flower School & the «Heart of the Prahova Community» Campaign",
      "summary": "Website for a floral design school in Ploiești and for a community campaign in Prahova. Visitors join with a photo and a short survey, organizers moderate entries from a protected dashboard, and the discount code is emailed after photo approval. Includes the campaign rules and course enquiry forms.",
      "tags": [
        "Photo Entry",
        "Code by Email",
        "Moderation Dashboard",
        "Courses & Events"
      ],
      "nodeDesc": "Website for a floral design school and a community campaign: photo and survey entry, code by email and a moderation dashboard.",
      "desc": "Website for a floral design school and a community campaign: photo and survey entry, code by email, a moderation dashboard and course enquiries.",
      "badge": "Web App / Community Campaign (2026)",
      "challenge": "Organizers needed to collect community entries (a photo and survey answers) safely and in line with GDPR, without participant accounts, and to moderate them before any use.",
      "architecture": "Astro 7 with server-side rendering on Cloudflare Workers, in the same Supabase project as the shop, with Row Level Security forced on its own tables. Photos are validated, re-encoded to WebP and stored in a private bucket; personal data is encrypted with AES-256-GCM, and the participation code is delivered by email only, from a dedicated queue, after moderator photo approval. Moderation dashboard with an HMAC session and a database-backed login quota. Strict Content Security Policy (script-src and style-src limited to 'self'), COOP/CORP, HSTS; JSON-LD structured data (Organization, WebSite, Event, Course, Breadcrumb); titles and descriptions checked automatically on all 9 public pages.",
      "results": [
        "Internal security and logic audit: no critical or high-severity findings.",
        "Strict CSP with no inline scripts or styles.",
        "Photos re-encoded to WebP and kept in a private bucket, with moderation before publication.",
        "Technical SEO verified by automated tests: canonical, sitemap, Event and Course structured data, titles and descriptions within Google limits.",
        "Status: Live in production (https://scoaladeflori.ro); source code is private."
      ],
      "stack": [
        "Astro 7 (SSR)",
        "Cloudflare Workers",
        "Supabase (PostgreSQL + RLS)",
        "AES-256-GCM",
        "Strict CSP",
        "WebP images",
        "JSON-LD (Event, Course)",
        "Email queue"
      ],
      "detailsAria": "Project details: Școala de Flori",
      "liveTitle": "View Website (Școala de Flori)",
      "privateLabel": "Private Code",
      "privateTitle": "Project with private source code"
    }
  },
  {
    "key": "proj7",
    "slug": "atelier-arta",
    "category": "ecommerce",
    "icon": "fa-palette",
    "previewImage": "/projects/proj7.webp",
    "links": {
      "live": "https://bogdan-costin-georgescu-fundal.vercel.app",
      "github": null,
      "private": true
    },
    "node": {
      "kind": "approval",
      "dx": -3.8,
      "dy": 0.2,
      "dz": -5.8
    },
    "ro": {
      "tag": "Galerie de Artă & Atelier",
      "title": "Atelier & Galerie de Artă (Pictor Contemporan)",
      "summary": "Portofoliu curatorial și galerie online pentru un pictor contemporan: catalog de lucrări filtrabil pe categorii, lupă de inspecție și simulare a tabloului pe perete cu rame și lumină ajustabilă, rezervări directe 48h, oferte de preț și estimator pentru comenzi personalizate.",
      "tags": [
        "Simulare pe Perete",
        "Rezervare Directă 48h",
        "Comenzi Personalizate",
        "Panou Administrare"
      ],
      "nodeDesc": "Galerie online și atelier de pictură: catalog filtrabil, simulare a tablourilor pe perete, rezervări 48h, oferte de preț și estimator de comenzi personalizate.",
      "desc": "Platformă web completă pentru un atelier de pictură contemporană: prezentare curatorială White Cube, inspecție detaliată a lucrărilor, achiziție directă prin rezervare atomică 48h sau ofertă de preț, plus estimator interactiv pentru comenzi personalizate cu încărcare de fotografie de referință.",
      "badge": "Web App / Artă & E-Commerce (2026)",
      "challenge": "Prezentarea fidelă a lucrărilor originale în ulei pe pânză și gestionarea sigură a rezervărilor, ofertelor de preț, codurilor promoționale și comenzilor personalizate fără procesator de carduri integrat.",
      "architecture": "Next.js 16 (App Router, Turbopack) cu React 19, TypeScript strict și Tailwind CSS 4, conectat la Supabase (PostgreSQL cu ENABLE și FORCE ROW LEVEL SECURITY pe toate tabelele publice și funcții RPC SECURITY DEFINER cu search_path gol). Pipeline de imagini cu Sharp (validare Magic Bytes, limitInputPixels, conversie WebP, ștergere EXIF) și livrare media prin Cloudflare R2 cu variante imutabile thumb/full (semnare SigV4 nativă, fără SDK). Panou de administrare (/admin) protejat cu cookie __Host-atelier-auth, CSP cu nonce per-request (src/proxy.ts), loguri append-only (audit_logs), protecție anti-SSRF IPv4/IPv6 pe 128 de biți pentru notificări webhook, validare Zod și notificări pe email via Nodemailer.",
      "results": [
        "Catalog interactiv cu filtrare după categorie/disponibilitate, lupă de inspecție și simulator pe perete (culori de perete, iluminare caldă și stiluri de ramă).",
        "Rezervări atomice pe 48 de ore și oferte de preț prin RPC-uri securizate în PostgreSQL, cu blocarea cumulării reducerilor pe Tabloul Lunii.",
        "Estimator de comenzi personalizate cu upload securizat (max 5 MB, re-codificare WebP prin Sharp) și contract printabil conform Legii 8/1996 (datele CI/CNP rămân strict în browser).",
        "Panou administrativ izolat cu CSP strict pe bază de nonce, audit_logs append-only, protecție anti-SSRF și teste automate Vitest.",
        "Status: Preview live pe Vercel (https://bogdan-costin-georgescu-fundal.vercel.app), în pregătire pentru lansarea pe domeniul propriu; codul sursă este privat."
      ],
      "stack": [
        "Next.js 16",
        "React 19",
        "TypeScript",
        "Tailwind CSS 4",
        "Supabase (PostgreSQL + RLS)",
        "Cloudflare R2",
        "Sharp (WebP)",
        "Zod",
        "Nodemailer"
      ],
      "detailsAria": "Detalii proiect despre Atelier și Galerie de Artă",
      "liveTitle": "Vezi Galerie Online (Vercel)",
      "privateLabel": "Cod Privat (Client)",
      "privateTitle": "Cod privat; aplicație găzduită pe Vercel fără domeniu propriu"
    },
    "en": {
      "tag": "Art Gallery & Studio",
      "title": "Fine Art Studio & Gallery (Contemporary Painter)",
      "summary": "Curatorial portfolio and online gallery for a contemporary painter: filterable artwork catalog, inspection loupe and interactive wall preview with adjustable frames and lighting, 48-hour direct reservations, price offers and a custom commission estimator.",
      "tags": [
        "Wall Room Preview",
        "48h Direct Reservation",
        "Custom Commissions",
        "Admin Dashboard"
      ],
      "nodeDesc": "Online gallery and painting studio: filterable catalog, wall preview simulator, 48h reservations, price offers and custom commission estimator.",
      "desc": "Full-stack web platform for a contemporary painting studio: White Cube curatorial presentation, detailed artwork inspection, direct acquisition via 48-hour atomic reservation or price offer, plus an interactive commission estimator with reference photo upload.",
      "badge": "Web App / Art & E-Commerce (2026)",
      "challenge": "Presenting original oil-on-canvas artworks faithfully while safely handling reservations, price offers, promo codes and custom commissions without an on-site card processor.",
      "architecture": "Next.js 16 (App Router, Turbopack) with React 19, strict TypeScript and Tailwind CSS 4, backed by Supabase (PostgreSQL with ENABLE and FORCE ROW LEVEL SECURITY across all public tables and SECURITY DEFINER RPC functions with empty search_path). Image pipeline powered by Sharp (Magic Bytes checks, limitInputPixels, WebP conversion, EXIF stripping) with media delivery via Cloudflare R2 and immutable thumb/full variants (native SigV4 signing, no SDK). Admin console (/admin) protected with __Host-atelier-auth cookie, per-request CSP nonce (src/proxy.ts), append-only audit_logs, 128-bit IPv4/IPv6 anti-SSRF protection for webhook alerts, Zod validation and email notifications via Nodemailer.",
      "results": [
        "Interactive catalog with category/availability filters, inspection loupe and wall room simulator (wall colors, warm lighting and frame styles).",
        "48-hour atomic reservations and price offers enforced by PostgreSQL RPCs, preventing promo code stacking on Artwork of the Month.",
        "Custom commission estimator with secure photo upload (5 MB max, Sharp WebP re-encoding) and printable contract under Law 8/1996 (optional ID data stays browser-only).",
        "Hardened admin console with per-request nonce CSP, append-only audit_logs, anti-SSRF webhook guard and automated Vitest coverage.",
        "Status: Live preview on Vercel (https://bogdan-costin-georgescu-fundal.vercel.app), being prepared for launch on its own domain; source code is private."
      ],
      "stack": [
        "Next.js 16",
        "React 19",
        "TypeScript",
        "Tailwind CSS 4",
        "Supabase (PostgreSQL + RLS)",
        "Cloudflare R2",
        "Sharp (WebP)",
        "Zod",
        "Nodemailer"
      ],
      "detailsAria": "Project details: Fine Art Studio and Gallery",
      "liveTitle": "View Online Gallery (Vercel)",
      "privateLabel": "Private Code (Client)",
      "privateTitle": "Private code; hosted on Vercel without a custom domain yet"
    }
  }
];

/**
 * Găsește un proiect după slug sau key (pentru deep-link ?proiect=...).
 * @param {string | null | undefined} value
 * @returns {Project | undefined}
 */
export function findProjectBySlug(value) {
  if (!value) return undefined;
  const normalized = String(value).trim().toLowerCase();
  return PROJECTS.find((project) => project.slug === normalized || project.key === normalized);
}
