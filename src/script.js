// @ts-check
"use strict";
/**
 * script.js - Portofoliu & CV Militaru Tiberiu Nicolae
 * Arhitectură modulară, securizată, optimizată pentru performanță & Vercel
 */

import { buildAttributePairs, LANGUAGE_PATHS, META, normalizeLang, SITE_ORIGIN, translations } from './data/i18n.js';
import { PROJECTS } from './data/projects.js';
import { findProjectBySlug } from './data/projects.js';
import { mountTurnstile } from './turnstile.js';
import './gallery/ring-gallery.css';
import { initRingGallery } from './gallery/RingGallery.js';

document.addEventListener('DOMContentLoaded', () => {
    // Non-blocking stylesheet upgrade after initial render (Zero CSP inline handler)
    const upgradeNonCriticalStyles = () => {
        const gf = document.getElementById('gfonts-css');
        if (gf && gf.media !== 'all') gf.media = 'all';
        const fa = document.getElementById('fontawesome-css');
        if (fa && fa.media !== 'all') fa.media = 'all';
    };
    if (document.readyState === 'complete') {
        upgradeNonCriticalStyles();
    } else {
        window.addEventListener('load', upgradeNonCriticalStyles, { once: true });
    }

    // Idempotent initialization guard (prevents duplicate listeners on reload/hot-reload/test runners)
    if (typeof window !== 'undefined' && window.__portfolioInitialized) return;
    if (typeof window !== 'undefined') window.__portfolioInitialized = true;

    // Safe storage helper with in-memory fallback (prevents SecurityError on file:/// origin or private browsing)
    const memCache = {};
    const SafeStorage = {
        get(key, fallback = null) {
            try {
                if (typeof window !== 'undefined' && 'localStorage' in window && window.localStorage !== null) {
                    const val = window.localStorage.getItem(key);
                    return val !== null ? val : fallback;
                }
            } catch (_e) {
                // Storage blocked or opaque origin (file:///)
            }
            return key in memCache ? memCache[key] : fallback;
        },
        set(key, value) {
            try {
                if (typeof window !== 'undefined' && 'localStorage' in window && window.localStorage !== null) {
                    window.localStorage.setItem(key, value);
                    return;
                }
            } catch (_e) {
                // Storage blocked or opaque origin (file:///)
            }
            memCache[key] = String(value);
        }
    };

    // Zero-Trust DOM Sanitizer (Defense-in-depth against XSS, raw innerHTML and protocol hijacking via DOMParser)
    const safeSetHTML = (container, htmlString) => {
        if (!container) return;
        container.replaceChildren();
        if (typeof htmlString !== 'string' || !htmlString.includes('<')) {
            container.textContent = htmlString || '';
            return;
        }
        const parser = new DOMParser();
        const doc = parser.parseFromString(htmlString, 'text/html');
        const allowedTags = new Set(['STRONG', 'EM', 'SPAN', 'B', 'I', 'BR', 'A', 'P', 'DIV', 'CODE']);
        const allowedAttrs = new Set(['class', 'href', 'target', 'rel', 'title']);
        const safeUrlPattern = /^(?:(?:https?|mailto|tel):|\/(?!\/|\\)|#)/i;

        const sanitizeNode = (node) => {
            for (let i = node.children.length - 1; i >= 0; i--) {
                const child = node.children[i];
                if (!allowedTags.has(child.tagName)) {
                    child.remove();
                } else {
                    for (let j = child.attributes.length - 1; j >= 0; j--) {
                        const attr = child.attributes[j];
                        const attrName = attr.name.toLowerCase();
                        if (!allowedAttrs.has(attrName)) {
                            child.removeAttribute(attr.name);
                        } else if (attrName === 'href') {
                            const val = attr.value.trim();
                            if (!safeUrlPattern.test(val)) {
                                child.removeAttribute(attr.name);
                            }
                        }
                    }
                    // Enforce deterministic reverse tabnabbing protection (rel="noopener noreferrer") post-loop
                    if (child.tagName === 'A' && child.getAttribute('target')?.toLowerCase() === '_blank') {
                        child.setAttribute('rel', 'noopener noreferrer');
                    }
                    sanitizeNode(child);
                }
            }
        };
        sanitizeNode(doc.body);
        while (doc.body.firstChild) {
            container.appendChild(doc.body.firstChild);
        }
    };

    // Hoisted module declarations (eliminates Temporal Dead Zone cross-module dependencies)
    let I18nModule = null;
    let ThemeModule = null;
    let TypingModule = null;
    let ToastModule = null;
    let RingGalleryModule = null;
    let ProjectModalModule = null;

    // ==========================================================================
    // 1. DICTIONAR BILINGV (Internationalization - i18n)
    // ==========================================================================
    I18nModule = (() => {
        // Limba este dată de URL (/ = RO, /en = EN, prerandate la build), nu de localStorage.
        let currentLang = normalizeLang(document.documentElement.getAttribute('lang') || 'ro');

        const pathLanguage = () => (window.location.pathname.replace(/\/+$/, '') === LANGUAGE_PATHS.en ? 'en' : 'ro');

        // Atribute traduse (aria-label, title, alt, placeholder): perechi [RO, EN] din src/data/i18n.js + cardurile de proiect.
        const attributePairs = buildAttributePairs();
        const translateAttributes = (lang) => {
            const map = new Map(attributePairs.map(([ro, en]) => (lang === 'en' ? [ro, en] : [en, ro])));
            document.querySelectorAll('[aria-label], [title], [alt], [placeholder]').forEach((el) => {
                ['aria-label', 'title', 'alt', 'placeholder'].forEach((name) => {
                    const value = el.getAttribute(name);
                    const replacement = value === null ? undefined : map.get(value);
                    if (replacement !== undefined) el.setAttribute(name, replacement);
                });
            });
        };

        const setMetaContent = (selector, content) => {
            const el = document.querySelector(selector);
            if (el) el.setAttribute('content', content);
        };

        // Capul paginii urmează limba curentă (pentru partajări și crawlere care rulează JS); HTML-ul static e deja corect per URL.
        const syncHead = (lang) => {
            const meta = META[lang];
            const url = `${SITE_ORIGIN}${LANGUAGE_PATHS[lang]}`;
            document.title = meta.title;
            setMetaContent('meta[name="description"]', meta.description);
            setMetaContent('meta[property="og:title"]', meta.title);
            setMetaContent('meta[property="og:description"]', meta.shareDescription);
            setMetaContent('meta[property="og:locale"]', meta.locale);
            setMetaContent('meta[property="og:url"]', url);
            setMetaContent('meta[name="twitter:title"]', meta.title);
            setMetaContent('meta[name="twitter:description"]', meta.shareDescription);
            setMetaContent('meta[name="twitter:url"]', url);
            const canonical = document.querySelector('link[rel="canonical"]');
            if (canonical) canonical.setAttribute('href', url);
        };

        const applyLanguage = (lang) => {
            if (!Object.hasOwn(translations, lang)) return;
            currentLang = lang;
            document.documentElement.setAttribute('lang', lang);
            syncHead(lang);
            translateAttributes(lang);
            const senderNameEl = document.getElementById('senderName');
            if (senderNameEl) senderNameEl.setAttribute('placeholder', lang === 'ro' ? 'Ex: Alexandru Popescu' : 'e.g., Alex Morgan');
            const senderEmailEl = document.getElementById('senderEmail');
            if (senderEmailEl) senderEmailEl.setAttribute('placeholder', lang === 'ro' ? 'nume@exemplu.ro' : 'name@example.com');
            const senderMsgEl = document.getElementById('senderMessage');
            if (senderMsgEl) senderMsgEl.setAttribute('placeholder', lang === 'ro' ? 'Spune-mi câteva detalii despre ce dorești să realizezi...' : 'Share a few details about what you would like to build...');

            // Update all DOM elements with data-i18n attribute (Defensive DOM rendering)
            document.querySelectorAll('[data-i18n]').forEach(el => {
                const key = el.getAttribute('data-i18n');
                const translation = translations[lang] ? translations[lang][key] : null;
                if (translation !== undefined && translation !== null) {
                    safeSetHTML(el, translation);
                }
            });

            // Update Lang Toggle Text & Accessible Name
            const langIndicator = document.getElementById('langCurrentText');
            if (langIndicator) {
                langIndicator.textContent = lang.toUpperCase();
            }
            const toggleBtn = document.getElementById('langToggleBtn');
            if (toggleBtn) {
                toggleBtn.setAttribute('aria-label', `${lang.toUpperCase()} - ${lang === 'ro' ? 'Comută limba (Switch language)' : 'Switch language (Comută limba)'}`);
            }

            // Update Floating WhatsApp Link & Aria
            const floatingWhatsapp = document.getElementById('floatingWhatsappBtn');
            if (floatingWhatsapp) {
                const messageText = lang === 'ro'
                    ? "Salut Tiberiu, am vazut portofoliul tau si as dori sa discutam o colaborare pentru un proiect."
                    : "Hi Tiberiu, I saw your portfolio and would like to discuss a potential project collaboration.";
                floatingWhatsapp.href = `https://wa.me/40720955119?text=${encodeURIComponent(messageText)}`;
                floatingWhatsapp.setAttribute('aria-label', translations[lang].floating_whatsapp_aria || "WhatsApp");
            }

            // Trigger typing effect reload with new language (if module is ready)
            if (typeof TypingModule !== 'undefined' && TypingModule && typeof TypingModule.updateLanguage === 'function') {
                TypingModule.updateLanguage(lang);
            }
            if (RingGalleryModule && typeof RingGalleryModule.updateLanguage === 'function') {
                RingGalleryModule.updateLanguage(lang);
            }
        };

        const toggle = () => {
            const target = currentLang === 'ro' ? 'en' : 'ro';
            applyLanguage(target);
            try {
                window.history.pushState({ lang: target }, '', `${LANGUAGE_PATHS[target]}${window.location.hash}`);
            } catch (_err) {
                // pushState indisponibil (ex. file://): limba rămâne schimbată în pagină
            }
        };

        window.addEventListener('popstate', () => applyLanguage(pathLanguage()));

        // Attach event listener
        const toggleBtn = document.getElementById('langToggleBtn');
        if (toggleBtn) {
            toggleBtn.addEventListener('click', toggle);
        }

        // Initialize
        applyLanguage(currentLang);

        return {
            getCurrentLang: () => currentLang,
            getTranslation: (key) => translations[currentLang][key] || key,
            toggle
        };
    })();


    // ==========================================================================
    // 2. THEME CONTROLLER (Dark / Light Mode)
    // ==========================================================================
    ThemeModule = (() => {
        const toggleBtn = document.getElementById('themeToggleBtn');
        const themeIcon = document.getElementById('themeIcon');
        const html = document.documentElement;
        const body = document.body;

        // 1. Verificam localStorage. Daca nu exista, verificam preferinta sistemului de operare
        const systemPrefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
        const defaultTheme = systemPrefersDark ? 'dark' : 'light';
        let currentTheme = SafeStorage.get('tiberiu_portfolio_theme', defaultTheme);

        const setTheme = (theme, notify = false) => {
            currentTheme = theme;
            html.setAttribute('data-theme', theme);
            body.setAttribute('data-theme', theme);
            SafeStorage.set('tiberiu_portfolio_theme', theme);

            if (themeIcon) {
                // When dark, icon shows sun to invite clicking for light mode
                // When light, icon shows moon to invite clicking for dark mode
                themeIcon.className = theme === 'dark' ? 'fa-solid fa-sun' : 'fa-solid fa-moon';
            }

            if (toggleBtn) {
                const isDark = theme === 'dark';
                toggleBtn.setAttribute('aria-label', isDark ? 'Comută pe Modul Luminos' : 'Comută pe Modul Întunecat');
                toggleBtn.setAttribute('title', isDark ? 'Comută pe Modul Luminos (Light Mode)' : 'Comută pe Modul Întunecat (Dark Mode)');
            }

            // Dispatch event for Neural Canvas and any dynamic subscribers
            window.dispatchEvent(new CustomEvent('themeChanged', { detail: { theme } }));

            if (notify && typeof ToastModule !== 'undefined' && ToastModule && typeof ToastModule.show === 'function') {
                const lang = (typeof I18nModule !== 'undefined' && I18nModule) ? I18nModule.getCurrentLang() : 'ro';
                ToastModule.show(
                    theme === 'dark' 
                        ? (lang === 'ro' ? 'Mod Întunecat activat 🌙' : 'Dark Mode activated 🌙')
                        : (lang === 'ro' ? 'Mod Luminos activat ☀️' : 'Light Mode activated ☀️'),
                    'info',
                    2000
                );
            }
        };

        if (toggleBtn) {
            toggleBtn.addEventListener('click', (e) => {
                e.preventDefault();
                const nextTheme = currentTheme === 'dark' ? 'light' : 'dark';
                setTheme(nextTheme, true);

                toggleBtn.classList.add('theme-toggle--animating');
                setTimeout(() => { toggleBtn.classList.remove('theme-toggle--animating'); }, 160);
            });
        }

        // Apply initially without toast notification
        setTheme(currentTheme, false);

        return {
            getTheme: () => currentTheme,
            toggle: () => setTheme(currentTheme === 'dark' ? 'light' : 'dark', true)
        };
    })();


    // ==========================================================================
    // 3. TYPING EFFECT (Human-Centered & Multilingual)
    // ==========================================================================
    TypingModule = (() => {
        const target = document.getElementById('typingTarget');
        const phrases = {
            ro: [
                "Dezvoltare MVP & Platforme SaaS",
                "Aplicații CRM & Gestiune pe Măsură",
                "Arhitectură Baze de Date & Optimizare SQL",
                "Automatizări de Procese & Reducere Timpi",
                "Consultanță IT & Mentenanță Dedicată"
            ],
            en: [
                "MVP & Scalable SaaS Development",
                "Custom CRM & Operational Systems",
                "Database Architecture & SQL Tuning",
                "Process Automation & Workflow Efficiency",
                "Dedicated IT Consulting & Maintenance"
            ]
        };

        let currentLang = 'ro';
        let phraseIdx = 0;
        let charIdx = 0;
        let isDeleting = false;
        let typingTimeout = null;

        const type = () => {
            if (!target) return;
            const currentList = phrases[currentLang] || phrases.ro;
            const currentPhrase = currentList[phraseIdx];

            if (isDeleting) {
                target.textContent = currentPhrase.substring(0, charIdx - 1);
                charIdx--;
            } else {
                target.textContent = currentPhrase.substring(0, charIdx + 1);
                charIdx++;
            }

            let speed = isDeleting ? 45 : 90;

            if (!isDeleting && charIdx === currentPhrase.length) {
                speed = 2200; // Pause at full phrase
                isDeleting = true;
            } else if (isDeleting && charIdx === 0) {
                isDeleting = false;
                phraseIdx = (phraseIdx + 1) % currentList.length;
                speed = 450; // Pause before typing next
            }

            typingTimeout = setTimeout(type, speed);
        };

        const updateLanguage = (lang) => {
            currentLang = lang;
            clearTimeout(typingTimeout);
            phraseIdx = 0;
            charIdx = 0;
            isDeleting = false;
            type();
        };

        // Initialize typing on load with active language
        if (typeof I18nModule !== 'undefined' && I18nModule && typeof I18nModule.getCurrentLang === 'function') {
            currentLang = I18nModule.getCurrentLang();
        }
        type();

        return {
            updateLanguage
        };
    })();


    // ==========================================================================
    // 4. NEURAL NETWORK & SYNAPSE UNIVERSE (Adaptive Dark/Light & Mouse Hotspot)
    // ==========================================================================
    (() => {
        // isMobile este acum definit mai jos în interior pentru a fi dinamic, nu distrugem canvas-ul
        const container = document.getElementById('canvas-container');
        
        if (!container) return;

        const canvas = document.createElement('canvas');
        canvas.className = 'particle-canvas';
        container.replaceChildren(canvas);

        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        let width = 0, height = 0;
        let dpr = 1;
        let neurons = [];
        let impulses = [];
        let shockwaves = [];
        let animId = null;
        let isPaused = false;

        // Current theme state
        let currentTheme = document.documentElement.getAttribute('data-theme') || 'dark';

        // Mouse & hotspot tracking
        const mouse = {
            x: -1000,
            y: -1000,
            targetX: -1000,
            targetY: -1000,
            active: false,
            radius: 200,      // Hotspot influence radius
            auraRadius: 180   // Glowing aura radius
        };

        // Theme palette definitions
        const palettes = {
            dark: {
                nodes: ['#00f0ff', '#38bdf8', '#818cf8', '#a855f7'],
                coreNode: '#00f0ff',
                synapseRgb: '0, 240, 255',
                synapseAltRgb: '168, 85, 247',
                impulseColor: '#ffffff',
                impulseGlow: '#00f0ff',
                hotspotCore: '#00f0ff',
                hotspotAura: [
                    { stop: 0, color: 'rgba(0, 240, 255, 0.40)' },
                    { stop: 0.3, color: 'rgba(56, 189, 248, 0.22)' },
                    { stop: 0.6, color: 'rgba(168, 85, 247, 0.10)' },
                    { stop: 1, color: 'rgba(3, 7, 18, 0)' }
                ],
                shadowBlur: 14,
                lineBaseAlpha: 0.25,
                mouseLineAlpha: 0.65
            },
            light: {
                nodes: ['#0284c7', '#2563eb', '#4f46e5', '#7c3aed'],
                coreNode: '#0284c7',
                synapseRgb: '37, 99, 235',
                synapseAltRgb: '99, 102, 241',
                impulseColor: '#1e40af',
                impulseGlow: '#38bdf8',
                hotspotCore: '#0284c7',
                hotspotAura: [
                    { stop: 0, color: 'rgba(2, 132, 199, 0.35)' },
                    { stop: 0.3, color: 'rgba(37, 99, 235, 0.20)' },
                    { stop: 0.6, color: 'rgba(99, 102, 241, 0.08)' },
                    { stop: 1, color: 'rgba(248, 250, 252, 0)' }
                ],
                shadowBlur: 10,
                lineBaseAlpha: 0.32,
                mouseLineAlpha: 0.75
            }
        };

        // Window resize handler
        const resize = () => {
            dpr = Math.min(window.devicePixelRatio || 1, 2);
            width = window.innerWidth;
            height = window.innerHeight;

            canvas.width = Math.floor(width * dpr);
            canvas.height = Math.floor(height * dpr);
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

            isMobile = width < 768;
            initNeurons();
        };

        // Neuron class / generator
        let isMobile = window.innerWidth < 768; // Adaptive dynamic check

        const initNeurons = () => {
            neurons = [];
            impulses = [];
            shockwaves = [];

            // Adaptive node count (Eco Mode on Mobile)
            let count = Math.min(Math.floor((width * height) / 12500), 95);
            if (width < 768) {
                // Eco Mode: drastically reduce particle count
                count = Math.min(count, 18);
            }

            const palette = palettes[currentTheme] || palettes.dark;

            for (let i = 0; i < count; i++) {
                const colorIdx = Math.floor(Math.random() * palette.nodes.length);
                neurons.push({
                    x: Math.random() * width,
                    y: Math.random() * height,
                    vx: (Math.random() - 0.5) * 0.75,
                    vy: (Math.random() - 0.5) * 0.75,
                    radius: Math.random() * 2.2 + 1.8,
                    baseRadius: Math.random() * 2.2 + 1.8,
                    colorIdx: colorIdx,
                    pulseOffset: Math.random() * Math.PI * 2,
                    pulseSpeed: Math.random() * 0.03 + 0.015,
                    energy: 0,
                    connections: []
                });
            }
        };

        // Spawn a neural impulse (action potential) along a synapse
        const spawnImpulse = (fromNeuron, toNeuron) => {
            if (impulses.length > 25) return;
            impulses.push({
                from: fromNeuron,
                to: toNeuron,
                progress: 0,
                speed: Math.random() * 0.025 + 0.02
            });
        };

        // Mouse listeners (with passive flag)
        window.addEventListener('mousemove', (e) => {
            mouse.targetX = e.clientX;
            mouse.targetY = e.clientY;
            mouse.active = true;
        }, { passive: true });

        window.addEventListener('mouseleave', () => {
            mouse.active = false;
        }, { passive: true });

        window.addEventListener('touchmove', (e) => {
            if (e.touches && e.touches[0]) {
                mouse.targetX = e.touches[0].clientX;
                mouse.targetY = e.touches[0].clientY;
                mouse.active = true;
            }
        }, { passive: true });

        window.addEventListener('touchend', () => {
            mouse.active = false;
        }, { passive: true });

        // Click / Tap creates an expanding neural shockwave
        window.addEventListener('pointerdown', (e) => {
            if (e.target && e.target.closest && e.target.closest('button, a, input, textarea, select, .terminal-window')) return;
            shockwaves.push({
                x: e.clientX,
                y: e.clientY,
                radius: 0,
                maxRadius: Math.min(width, height) * 0.35,
                alpha: 1
            });
        });

        // Theme change detection
        window.addEventListener('themeChanged', (e) => {
            currentTheme = e.detail?.theme || 'dark';
        });

        const observer = new MutationObserver(() => {
            const theme = document.documentElement.getAttribute('data-theme') || 'dark';
            if (theme !== currentTheme) {
                currentTheme = theme;
            }
        });
        observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

        // Visibility pause (battery conservation)
        let swarmHoldsBackground = false;
        document.addEventListener('visibilitychange', () => {
            // Cât timp universul 3D este activ, fundalul rămâne oprit chiar dacă fila revine în prim-plan.
            isPaused = document.hidden || swarmHoldsBackground;
            if (!isPaused && !animId) render();
        });

        // Swarm Engine pause & resume listeners (prevents dual-canvas GPU thrashing)
        window.addEventListener('swarm:pause-bg', () => {
            swarmHoldsBackground = true;
            isPaused = true;
            if (animId) {
                cancelAnimationFrame(animId);
                animId = null;
            }
        });

        window.addEventListener('swarm:resume-bg', () => {
            swarmHoldsBackground = false;
            isPaused = document.hidden;
            if (!animId) render();
        });

        // Main Animation Loop
        let frameCount = 0;
        const maxSynapseDist = 135;
        const maxSynapseDistSq = maxSynapseDist * maxSynapseDist;

        const render = () => {
            if (isPaused) {
                animId = null;
                return;
            }
            const prefersReducedMotion = Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
            if (!prefersReducedMotion) {
                animId = requestAnimationFrame(render);
            } else {
                animId = null;
            }
            frameCount++;

            // Smooth mouse lerping
            if (mouse.active) {
                mouse.x += (mouse.targetX - mouse.x) * 0.16;
                mouse.y += (mouse.targetY - mouse.y) * 0.16;
            } else {
                mouse.x += (-1000 - mouse.x) * 0.1;
                mouse.y += (-1000 - mouse.y) * 0.1;
            }

            ctx.clearRect(0, 0, width, height);

            const palette = palettes[currentTheme] || palettes.dark;

            // 1. Draw Mouse Hotspot Aura if active (Disabled on mobile)
            if (!isMobile && mouse.active && mouse.x > 0 && mouse.y > 0) {
                const auraPulse = Math.sin(frameCount * 0.05) * 8;
                const auraRad = mouse.auraRadius + auraPulse;
                const gradient = ctx.createRadialGradient(mouse.x, mouse.y, 0, mouse.x, mouse.y, auraRad);
                palette.hotspotAura.forEach(step => {
                    gradient.addColorStop(step.stop, step.color);
                });

                ctx.save();
                ctx.beginPath();
                ctx.arc(mouse.x, mouse.y, auraRad, 0, Math.PI * 2);
                ctx.fillStyle = gradient;
                ctx.fill();

                // Inner core hotspot glow
                ctx.beginPath();
                ctx.arc(mouse.x, mouse.y, 4.5, 0, Math.PI * 2);
                ctx.fillStyle = palette.hotspotCore;
                ctx.shadowColor = palette.hotspotCore;
                ctx.shadowBlur = 18;
                ctx.fill();

                // Electric ring around hotspot
                ctx.beginPath();
                ctx.arc(mouse.x, mouse.y, 22 + Math.sin(frameCount * 0.08) * 4, 0, Math.PI * 2);
                ctx.strokeStyle = palette.hotspotCore;
                ctx.lineWidth = 1.2;
                ctx.globalAlpha = 0.5 + Math.sin(frameCount * 0.08) * 0.25;
                ctx.stroke();
                ctx.restore();
            }

            // 2. Draw & Expand Shockwaves
            for (let i = shockwaves.length - 1; i >= 0; i--) {
                const sw = shockwaves[i];
                sw.radius += 5.5;
                sw.alpha *= 0.94;

                ctx.save();
                ctx.beginPath();
                ctx.arc(sw.x, sw.y, sw.radius, 0, Math.PI * 2);
                ctx.strokeStyle = currentTheme === 'dark' ? 'rgba(0, 240, 255, ' + sw.alpha + ')' : 'rgba(37, 99, 235, ' + sw.alpha + ')';
                ctx.lineWidth = 2;
                ctx.shadowColor = palette.hotspotCore;
                ctx.shadowBlur = 12;
                ctx.stroke();
                ctx.restore();

                // Shockwave triggers nearby neurons
                neurons.forEach(n => {
                    const distToWave = Math.abs(Math.hypot(n.x - sw.x, n.y - sw.y) - sw.radius);
                    if (distToWave < 15) {
                        n.energy = 1.0;
                    }
                });

                if (sw.alpha < 0.02 || sw.radius > sw.maxRadius) {
                    shockwaves.splice(i, 1);
                }
            }

            // 3. Update & Draw Neurons and Synaptic Connections
            const count = neurons.length;

            // Reset connections list
            for (let i = 0; i < count; i++) {
                neurons[i].connections = [];
            }

            // Detect Synaptic Connections between Neurons
            for (let i = 0; i < count; i++) {
                const n1 = neurons[i];

                for (let j = i + 1; j < count; j++) {
                    const n2 = neurons[j];
                    const dx = n1.x - n2.x;
                    const dy = n1.y - n2.y;
                    const distSq = dx * dx + dy * dy;

                    // O(N^2) Optimization: early exit using squared distance without Math.hypot/sqrt
                    if (distSq < maxSynapseDistSq) {
                        const dist = Math.sqrt(distSq);
                        n1.connections.push(n2);
                        n2.connections.push(n1);

                        const proximityFactor = 1 - dist / maxSynapseDist;
                        let alpha = proximityFactor * palette.lineBaseAlpha;

                        // Boost connection brightness if neurons are energized
                        if (n1.energy > 0 || n2.energy > 0) {
                            alpha += Math.max(n1.energy, n2.energy) * 0.45;
                        }

                        // Boost if near mouse
                        if (mouse.active) {
                            const dMouse1Sq = (n1.x - mouse.x) ** 2 + (n1.y - mouse.y) ** 2;
                            const dMouse2Sq = (n2.x - mouse.x) ** 2 + (n2.y - mouse.y) ** 2;
                            const mouseRadiusSq = mouse.radius * mouse.radius;
                            if (dMouse1Sq < mouseRadiusSq || dMouse2Sq < mouseRadiusSq) {
                                alpha = Math.min(alpha + 0.35, 0.85);
                            }
                        }

                        ctx.beginPath();
                        ctx.moveTo(n1.x, n1.y);
                        ctx.lineTo(n2.x, n2.y);
                        ctx.strokeStyle = `rgba(${proximityFactor > 0.6 ? palette.synapseRgb : palette.synapseAltRgb}, ${alpha})`;
                        ctx.lineWidth = proximityFactor * 1.4 + 0.4;
                        ctx.stroke();

                        // Occasionally ignite an impulse along active connections
                        if (frameCount % 45 === 0 && Math.random() < 0.07) {
                            spawnImpulse(n1, n2);
                        }
                    }
                }

                // 4. Connect Neurons to Mouse Hotspot (Direct Synaptic Beams)
                if (mouse.active) {
                    const dxm = mouse.x - n1.x;
                    const dym = mouse.y - n1.y;
                    const distMouseSq = dxm * dxm + dym * dym;
                    const mouseRadiusSq = mouse.radius * mouse.radius;

                    if (distMouseSq < mouseRadiusSq) {
                        const distMouse = Math.sqrt(distMouseSq);
                        const mouseProximity = 1 - distMouse / mouse.radius;
                        const beamAlpha = mouseProximity * palette.mouseLineAlpha;

                        // Draw energetic synapse to mouse
                        ctx.beginPath();
                        ctx.moveTo(n1.x, n1.y);
                        ctx.lineTo(mouse.x, mouse.y);
                        ctx.strokeStyle = `rgba(${palette.synapseRgb}, ${beamAlpha})`;
                        ctx.lineWidth = mouseProximity * 2.2 + 0.6;
                        ctx.stroke();

                        // Gentle magnetic pull towards mouse
                        const pullFactor = mouseProximity * 0.022;
                        n1.x += dxm * pullFactor;
                        n1.y += dym * pullFactor;

                        // Spawn rapid synaptic sparks towards mouse
                        if (Math.random() < 0.04) {
                            spawnImpulse(n1, { x: mouse.x, y: mouse.y, isMouse: true });
                        }
                    }
                }
            }

            // 5. Update & Draw Impulses (Action Potentials / Electrical Sparks)
            for (let i = impulses.length - 1; i >= 0; i--) {
                const imp = impulses[i];
                imp.progress += imp.speed;

                const startX = imp.from.x;
                const startY = imp.from.y;
                const targetX = imp.to.x;
                const targetY = imp.to.y;

                const currX = startX + (targetX - startX) * imp.progress;
                const currY = startY + (targetY - startY) * imp.progress;

                ctx.save();
                ctx.beginPath();
                ctx.arc(currX, currY, 2.5, 0, Math.PI * 2);
                ctx.fillStyle = palette.impulseColor;
                ctx.shadowColor = palette.impulseGlow;
                ctx.shadowBlur = 10;
                ctx.fill();
                ctx.restore();

                if (imp.progress >= 1) {
                    if (imp.to && !imp.to.isMouse) {
                        imp.to.energy = 1.0;
                    }
                    impulses.splice(i, 1);
                }
            }

            // 6. Update & Draw Neurons
            for (let i = 0; i < count; i++) {
                const n = neurons[i];

                // Drift motion
                n.x += n.vx;
                n.y += n.vy;

                // Bounce off edges smoothly
                if (n.x < 0 || n.x > width) n.vx *= -1;
                if (n.y < 0 || n.y > height) n.vy *= -1;

                // Biological breathing oscillation
                const breathe = Math.sin(frameCount * n.pulseSpeed + n.pulseOffset) * 0.6;
                const currentRadius = n.baseRadius + breathe + (n.energy * 2.5);

                // Energy decay
                if (n.energy > 0) {
                    n.energy *= 0.92;
                    if (n.energy < 0.01) n.energy = 0;
                }

                const nodeColor = palette.nodes[n.colorIdx % palette.nodes.length];

                ctx.save();
                ctx.beginPath();
                ctx.arc(n.x, n.y, currentRadius, 0, Math.PI * 2);
                ctx.fillStyle = nodeColor;
                ctx.shadowColor = nodeColor;
                ctx.shadowBlur = palette.shadowBlur + (n.energy * 12);
                ctx.fill();

                // If highly energized, draw an expanding halo
                if (n.energy > 0.3) {
                    ctx.beginPath();
                    ctx.arc(n.x, n.y, currentRadius + n.energy * 6, 0, Math.PI * 2);
                    ctx.strokeStyle = nodeColor;
                    ctx.globalAlpha = n.energy * 0.7;
                    ctx.lineWidth = 1;
                    ctx.stroke();
                }
                ctx.restore();
            }
        };

        // Initialize canvas dimensions
        resize();

        // Defer RAF animation loop until page load (prevents main thread contention during initial paint)
        if (document.readyState === 'complete') {
            render();
        } else {
            window.addEventListener('load', () => {
                if (!animId && !isPaused) render();
            }, { once: true });
        }

        let resizeTimeout;
        window.addEventListener('resize', () => {
            clearTimeout(resizeTimeout);
            resizeTimeout = setTimeout(resize, 120);
        });

        // 3D Perspective Card Tilt (Strict CSP Zero-Inline-Style via data-tilt quadrants)
        const tiltCards = document.querySelectorAll('.service-card, .project-card, .profile-card, .skill-group-card');
        tiltCards.forEach(card => {
            card.addEventListener('mousemove', (e) => {
                const rect = card.getBoundingClientRect();
                const relX = (e.clientX - rect.left) / Math.max(1, rect.width);
                const relY = (e.clientY - rect.top) / Math.max(1, rect.height);
                const col = relX < 0.33 ? 'l' : (relX > 0.66 ? 'r' : 'c');
                const row = relY < 0.33 ? 't' : (relY > 0.66 ? 'b' : 'm');
                card.setAttribute('data-tilt', `${row}${col}`);
            });
            card.addEventListener('mouseleave', () => {
                card.removeAttribute('data-tilt');
            });
        });
    })();



    // ==========================================================================
    // 5. NAVIGATION, SCROLL PROGRESS & MOBILE DRAWER
    // ==========================================================================
    (() => {
        const scrollBar = document.getElementById('scrollProgress');
        const backToTopBtn = document.getElementById('backToTopBtn');
        const hamburgerBtn = document.getElementById('hamburgerBtn');
        const mobileDrawer = document.getElementById('mobileDrawer');
        const drawerCloseBtn = document.getElementById('drawerCloseBtn');
        const mobileLinks = document.querySelectorAll('.mobile-nav-link');
        const navLinks = document.querySelectorAll('.nav-link');
        const sections = document.querySelectorAll('section[id]');

        let ticking = false;

        window.addEventListener('scroll', () => {
            if (!ticking) {
                window.requestAnimationFrame(() => {
                    const scrollY = window.scrollY;
                    const docHeight = document.documentElement.scrollHeight - window.innerHeight;
                    
                    // Progress bar (Strict CSP Zero-Inline-Style via discrete data-scroll-step 0..20)
                    if (scrollBar && docHeight > 0) {
                        const step = Math.min(20, Math.max(0, Math.round((scrollY / docHeight) * 20)));
                        scrollBar.setAttribute('data-scroll-step', String(step));
                    }

                    // Back to top
                    if (backToTopBtn) {
                        backToTopBtn.classList.toggle('visible', scrollY > 500);
                    }

                    // Active menu highlighting
                    let currentId = '';
                    sections.forEach(sec => {
                        const top = sec.offsetTop - 140;
                        const height = sec.offsetHeight;
                        if (scrollY >= top && scrollY < top + height) {
                            currentId = sec.getAttribute('id');
                        }
                    });

                    navLinks.forEach(link => {
                        link.classList.toggle('active', link.getAttribute('href') === `#${currentId}`);
                    });

                    ticking = false;
                });
                ticking = true;
            }
        }, { passive: true });

        // Back to top click
        if (backToTopBtn) {
            backToTopBtn.addEventListener('click', () => {
                window.scrollTo({ top: 0, behavior: 'smooth' });
            });
        }

        // Mobile drawer toggle (Accessible WAI-ARIA & Focus Managed)
        const toggleDrawer = (open) => {
            const isActive = open !== undefined ? open : !mobileDrawer.classList.contains('active');
            hamburgerBtn.classList.toggle('active', isActive);
            mobileDrawer.classList.toggle('active', isActive);
            hamburgerBtn.setAttribute('aria-expanded', String(isActive));
            if (isActive) {
                mobileDrawer.removeAttribute('inert');
                mobileDrawer.setAttribute('aria-hidden', 'false');
                document.body.classList.add('modal-open');
                drawerCloseBtn?.focus();
            } else {
                mobileDrawer.setAttribute('inert', '');
                mobileDrawer.setAttribute('aria-hidden', 'true');
                document.body.classList.remove('modal-open');
                document.body.classList.remove('drawer-open');
                hamburgerBtn.focus();
            }
        };

        if (hamburgerBtn && mobileDrawer) {
            hamburgerBtn.addEventListener('click', () => toggleDrawer());
            if (drawerCloseBtn) {
                drawerCloseBtn.addEventListener('click', () => toggleDrawer(false));
            }
            mobileLinks.forEach(link => {
                link.addEventListener('click', () => toggleDrawer(false));
            });
            window.addEventListener('keydown', (e) => {
                if ((e.key === 'Escape' || e.key === 'Esc') && mobileDrawer.classList.contains('active')) {
                    toggleDrawer(false);
                }
            });
        }
    })();


    // ==========================================================================
    // 6. ANIMATED NUMERICAL COUNTERS
    // ==========================================================================
    (() => {
        const statsSection = document.querySelector('.about-stats-col');
        if (!statsSection) return;

        if (typeof window === 'undefined' || !('IntersectionObserver' in window)) {
            document.querySelectorAll('.stat-number').forEach(stat => {
                stat.textContent = stat.getAttribute('data-target') || '100';
            });
            return;
        }

        let hasRun = false;
        const observer = new IntersectionObserver((entries) => {
            if (entries[0].isIntersecting && !hasRun) {
                hasRun = true;
                document.querySelectorAll('.stat-number').forEach(stat => {
                    const target = parseInt(stat.getAttribute('data-target'), 10);
                    let current = 0;
                    stat.textContent = '0';
                    const increment = target <= 10 ? 1 : Math.ceil(target / 40);
                    const timer = setInterval(() => {
                        current += increment;
                        if (current >= target) {
                            stat.textContent = target;
                            clearInterval(timer);
                        } else {
                            stat.textContent = current;
                        }
                    }, 40);
                });
            }
        }, { threshold: 0.25 });

        observer.observe(statsSection);
    })();


    // ==========================================================================
    // 7. TERMINAL CLI & MATRIX RAIN EASTER EGG
    // ==========================================================================
    (() => {
        const input = document.getElementById('terminalInput');
        const output = document.getElementById('terminalOutput');
        const body = document.getElementById('terminalBody');
        const matrixCanvas = document.getElementById('matrixCanvas');
        const termMin = document.getElementById('termMin');
        const termMax = document.getElementById('termMax');
        const termClose = document.getElementById('termClose');

        const history = [];
        let historyIdx = -1;
        let isMatrixActive = false;
        let matrixAnimId = null;

        const commandsList = ['help', 'services', 'projects', 'skills', 'experience', 'contact', 'cv', 'matrix', 'theme', 'lang', 'clear', 'swarm', 'supernova'];

        const escapeHTML = (str) => String(str).replace(/[&<>"']/g, m => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#039;' })[m]);

        const printLine = (content, cssClass = 't-out') => {
            if (!output) return;
            const div = document.createElement('div');
            div.className = `t-line ${cssClass}`;
            safeSetHTML(div, content);
            output.appendChild(div);
            if (body) body.scrollTop = body.scrollHeight;
        };

        const printSafeCmd = (cmdText) => {
            if (!output) return;
            const div = document.createElement('div');
            div.className = 't-line t-cmd';
            div.textContent = `tiberiu@dev-os:~$ ${cmdText}`;
            output.appendChild(div);
            if (body) body.scrollTop = body.scrollHeight;
        };

        const printSafeError = (unrecognizedCmd) => {
            if (!output) return;
            const div = document.createElement('div');
            div.className = 't-line t-err';
            const prefix = document.createTextNode(`Command not recognized: "${unrecognizedCmd}". Type `);
            const helpSpan = document.createElement('span');
            helpSpan.className = 'highlight-cyan';
            helpSpan.textContent = "'help'";
            const suffix = document.createTextNode(' for a list of commands.');
            div.appendChild(prefix);
            div.appendChild(helpSpan);
            div.appendChild(suffix);
            output.appendChild(div);
            if (body) body.scrollTop = body.scrollHeight;
        };

        // Matrix Rain Implementation
        const toggleMatrix = () => {
            if (!matrixCanvas) return;
            isMatrixActive = !isMatrixActive;

            if (isMatrixActive) {
                matrixCanvas.classList.add('active');
                printLine('[EASTER EGG] Matrix digital rain activated! Type "matrix" again to disable.', 't-succ');
                startMatrix();
            } else {
                matrixCanvas.classList.remove('active');
                printLine('[EASTER EGG] Matrix deactivated.', 't-sys');
                stopMatrix();
            }
        };

        const startMatrix = () => {
            const ctx = matrixCanvas.getContext('2d');
            matrixCanvas.width = matrixCanvas.offsetWidth;
            matrixCanvas.height = matrixCanvas.offsetHeight;

            const chars = "0101010101010101TIBERIUMILITARUSQLREACTNODECPLUSPLUS";
            const fontSize = 13;
            const columns = Math.floor(matrixCanvas.width / fontSize);
            const drops = Array(columns).fill(1);

            const draw = () => {
                ctx.fillStyle = 'rgba(8, 13, 26, 0.08)';
                ctx.fillRect(0, 0, matrixCanvas.width, matrixCanvas.height);

                ctx.fillStyle = '#00f0ff';
                ctx.font = `${fontSize}px 'JetBrains Mono', monospace`;

                for (let i = 0; i < drops.length; i++) {
                    const text = chars.charAt(Math.floor(Math.random() * chars.length));
                    ctx.fillText(text, i * fontSize, drops[i] * fontSize);

                    if (drops[i] * fontSize > matrixCanvas.height && Math.random() > 0.975) {
                        drops[i] = 0;
                    }
                    drops[i]++;
                }

                const prefersReducedMotion = Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
                if (isMatrixActive && !prefersReducedMotion) {
                    matrixAnimId = requestAnimationFrame(draw);
                }
            };
            draw();
        };

        const stopMatrix = () => {
            if (matrixAnimId) cancelAnimationFrame(matrixAnimId);
            const ctx = matrixCanvas.getContext('2d');
            ctx.clearRect(0, 0, matrixCanvas.width, matrixCanvas.height);
        };

        const executeCommand = (cmdRaw) => {
            const cmd = cmdRaw.trim().toLowerCase();
            if (!cmd) return;

            printSafeCmd(cmdRaw);

            switch (cmd) {
                case 'help':
                    printLine('Available Commands:', 't-sys');
                    printLine('  <span class="highlight-cyan">services</span>   - Web, Automation, DB & Hardware services overview');
                    printLine('  <span class="highlight-cyan">projects</span>   - Real-world portfolio projects (ATS, E-Commerce, CRM)');
                    printLine('  <span class="highlight-cyan">skills</span>     - Frontend, Backend, Hardware & Tools stack');
                    printLine('  <span class="highlight-cyan">experience</span> - Professional timeline & career path');
                    printLine('  <span class="highlight-cyan">contact</span>    - Direct contact info (WhatsApp, Phone, Email)');
                    printLine('  <span class="highlight-cyan">cv</span>         - Trigger clean printable PDF CV');
                    printLine('  <span class="highlight-cyan">matrix</span>     - Toggle secret Matrix rain overlay');
                    printLine('  <span class="highlight-cyan">theme</span>      - Switch dark / light theme');
                    printLine('  <span class="highlight-cyan">lang</span>       - Toggle between RO and EN');
                    printLine('  <span class="highlight-cyan">swarm</span>      - Launch 3D Neural Swarm Singularity (GPU Heavy)');
                    printLine('  <span class="highlight-cyan">supernova</span>  - Detonate 3D Architecture directly');
                    printLine('  <span class="highlight-cyan">clear</span>      - Clear terminal window');
                    break;

                case 'services':
                    printLine('1. 🚀 MVP & Platforme SaaS: React, Node.js, Arhitecturi scalabile, REST APIs', 't-succ');
                    printLine('2. 🗄️ Baze de Date & Backend Sigur: PostgreSQL, MySQL, Optimizare SQL & Latență Minimă', 't-succ');
                    printLine('3. ⚡ Sisteme CRM & Automatizări: Aplicații dedicate, generare PDF, sincronizări date', 't-succ');
                    printLine('4. 🛠️ Consultanță IT & Mentenanță: Diagnoză tehnică, selecție stack, securitate & stabilitate 24/7', 't-succ');
                    break;

                case 'projects':
                    PROJECTS.forEach((project) => {
                        const copy = project[I18nModule.getCurrentLang()];
                        const note = project.links.private && copy.privateLabel ? ` [${copy.privateLabel}]` : '';
                        printLine(`• [${copy.title}]: ${copy.stack.join(', ')}${note}`, 't-out');
                    });
                    const projTarget = document.getElementById('projects');
                    if (typeof projTarget?.scrollIntoView === 'function') projTarget.scrollIntoView({ behavior: 'smooth' });
                    break;

                case 'skills':
                    printLine('Stack: JavaScript, TypeScript, React, Node.js, PostgreSQL, MySQL, C#, C++, Git', 't-succ');
                    const skillsTarget = document.getElementById('skills');
                    if (typeof skillsTarget?.scrollIntoView === 'function') skillsTarget.scrollIntoView({ behavior: 'smooth' });
                    break;

                case 'experience':
                    printLine('• Administrator Baze de Date (DBA) @ Corpul Experților (2026 - Prezent)', 't-out');
                    printLine('• Asistent Manager & Coordonator Digitalizare @ SC SIATI SRL (2022 - 2025)', 't-out');
                    printLine('• Tehnician IT (Suport Nivel 1 & 2) @ GFR (2020 - 2022)', 't-out');
                    printLine('• Studii Analist Programator @ Colegiul Tehnic Elie Radu (2025 - Prezent)', 't-out');
                    printLine('• Master & Licență în Management @ Universitatea Bioterra (2010 - 2016)', 't-out');
                    printLine('[ACTION] Se deschide fișa detaliată din dosarul tehnic (CV Modal)...', 't-succ');
                    if (typeof window.__openCvModal === 'function') {
                        window.__openCvModal();
                    }
                    break;

                case 'contact':
                    printLine('WhatsApp: (+40) 720 955 119 (wa.me/40720955119)', 't-succ');
                    printLine('Email: contact@tiberiumilitaru.ro', 't-succ');
                    printLine('LinkedIn: https://www.linkedin.com/in/tiberiu-militaru-nicolae89', 't-succ');
                    printLine('Location: Ploiesti, Prahova / Remote', 't-out');
                    break;

                case 'cv':
                    printLine('[ACTION] Se deschide dosarul tehnic & CV complet...', 't-succ');
                    if (typeof window.__openCvModal === 'function') {
                        window.__openCvModal();
                    }
                    printLine('[INFO] Pentru descărcare directă PDF, folosește butonul dedicat din fereastră sau linkul generat:', 't-out');
                    const dlLink = document.createElement('a');
                    dlLink.href = '/CV-Militaru-Tiberiu.pdf';
                    dlLink.download = 'Militaru-Tiberiu-CV.pdf';
                    dlLink.target = '_blank';
                    dlLink.rel = 'noopener noreferrer';
                    document.body.appendChild(dlLink);
                    dlLink.click();
                    dlLink.remove();
                    printLine('[OK] Descărcare inițiată pentru "Militaru-Tiberiu-CV.pdf".', 't-succ');
                    break;

                case 'matrix':
                    toggleMatrix();
                    break;

                case 'theme':
                    ThemeModule.toggle();
                    printLine(`Theme switched to: ${ThemeModule.getTheme()}`, 't-sys');
                    break;

                case 'lang':
                    I18nModule.toggle();
                    printLine(`Language switched to: ${I18nModule.getCurrentLang().toUpperCase()}`, 't-sys');
                    break;

                case 'swarm':
                case 'supernova':
                    if (typeof window.launchSwarmSingularity === 'function') {
                        printLine(window.launchSwarmSingularity(), 't-succ');
                    } else {
                        printLine('[SWARM_ENGINE] Initializing 3D Singularity...', 't-succ');
                    }
                    break;

                case 'clear':
                    if (output) output.replaceChildren();
                    break;

                default:
                    printSafeError(cmd);
                    break;
            }
        };

        if (input) {
            input.addEventListener('keydown', (e) => {
                if (e.key === 'Enter') {
                    const val = input.value;
                    if (val.trim()) {
                        history.push(val);
                        historyIdx = -1;
                        executeCommand(val);
                    }
                    input.value = '';
                } else if (e.key === 'ArrowUp') {
                    e.preventDefault();
                    if (history.length > 0) {
                        historyIdx = historyIdx === -1 ? history.length - 1 : Math.max(0, historyIdx - 1);
                        input.value = history[historyIdx];
                    }
                } else if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    if (historyIdx !== -1) {
                        historyIdx++;
                        if (historyIdx < history.length) {
                            input.value = history[historyIdx];
                        } else {
                            historyIdx = -1;
                            input.value = '';
                        }
                    }
                } else if (e.key === 'Tab') {
                    e.preventDefault();
                    const currentVal = input.value.trim().toLowerCase();
                    if (!currentVal) return;
                    const matches = commandsList.filter(c => c.startsWith(currentVal));
                    if (matches.length === 1) {
                        input.value = matches[0];
                    } else if (matches.length > 1) {
                        printLine(`tiberiu@dev-os:~$ ${escapeHTML(currentVal)}`, 't-cmd');
                        printLine(matches.join('    '), 't-sys');
                    }
                }
            });

            // Focus on input when clicking terminal viewport
            if (body) {
                body.addEventListener('click', (e) => {
                    if (e.target !== input) input.focus();
                });
            }
        }

        // Quick chip clicks
        document.querySelectorAll('.quick-chip').forEach(chip => {
            chip.addEventListener('click', () => {
                const cmd = chip.getAttribute('data-cmd');
                if (cmd) {
                    executeCommand(cmd);
                    if (input) input.focus();
                }
            });
        });

        const openTerminal = (smoothScroll = true) => {
            const termSection = document.getElementById('terminal');
            if (!termSection) return;

            termSection.classList.remove('hidden');
            if (smoothScroll) {
                termSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }
            setTimeout(() => {
                if (input) input.focus();
            }, 300);
        };

        const hideTerminal = () => {
            const termSection = document.getElementById('terminal');
            if (!termSection) return;
            termSection.classList.add('hidden');
            if (isMatrixActive) toggleMatrix();
        };

        const toggleTerminal = () => {
            const termSection = document.getElementById('terminal');
            if (!termSection) return;
            if (termSection.classList.contains('hidden') || getComputedStyle(termSection).display === 'none') {
                openTerminal(true);
                ToastModule?.show("Terminal CLI Activat", 'info');
            } else {
                hideTerminal();
            }
        };

        // Sincronizare automata cu toate linkurile catre #terminal (meniu desktop, drawer mobil)
        document.querySelectorAll('a[href="#terminal"]').forEach(link => {
            link.addEventListener('click', (e) => {
                e.preventDefault();
                openTerminal(true);
                if (history.pushState) {
                    history.pushState(null, '', '#terminal');
                }
            });
        });

        // Sincronizare cu butoanele dedicate din Hero sau din pagina
        document.querySelectorAll('#heroTerminalBtn, .terminal-trigger').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.preventDefault();
                openTerminal(true);
            });
        });

        // Topbar buttons
        termMin?.addEventListener('click', () => { if (output) output.replaceChildren(); });
        termMax?.addEventListener('click', () => ThemeModule.toggle());
        termClose?.addEventListener('click', () => {
            hideTerminal();
            ToastModule?.show("Terminal închis", 'info');
        });

        // Scurtatura de tastatura: Ctrl+K / Cmd+K
        document.addEventListener('keydown', (e) => {
            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
                e.preventDefault();
                toggleTerminal();
            }
        });

        // Deschidere automata daca utilizatorul acceseaza direct #terminal din URL
        if (window.location.hash === '#terminal') {
            openTerminal(false);
        }

        return {
            open: openTerminal,
            hide: hideTerminal,
            toggle: toggleTerminal
        };
    })();


    // ==========================================================================
    // 7.5. PROJECT FILTER MODULE (Varianta A)
    // ==========================================================================
    (() => {
        const filterBtns = document.querySelectorAll('.filter-btn');
        const projectCards = document.querySelectorAll('.project-card');
        if (!filterBtns.length || !projectCards.length) return null;

        const setFilter = (category) => {
            filterBtns.forEach(btn => {
                const isActive = btn.getAttribute('data-filter') === category;
                btn.classList.toggle('active', isActive);
                btn.setAttribute('aria-selected', isActive ? 'true' : 'false');
            });

            projectCards.forEach(card => {
                const cardCat = card.getAttribute('data-category');
                const shouldShow = category === 'all' || cardCat === category;

                if (shouldShow) {
                    card.classList.remove('is-hidden');
                    card.classList.remove('fade-in');
                    void card.offsetHeight; // trigger reflow for animation
                    card.classList.add('fade-in');
                } else {
                    card.classList.remove('fade-in');
                    card.classList.add('is-hidden');
                }
            });

            if (RingGalleryModule && typeof RingGalleryModule.setFilter === 'function') {
                RingGalleryModule.setFilter(category);
            }
        };

        filterBtns.forEach(btn => {
            btn.addEventListener('click', () => {
                const targetFilter = btn.getAttribute('data-filter');
                if (targetFilter) {
                    setFilter(targetFilter);
                }
            });
        });

        return {
            setFilter
        };
    })();


    // ==========================================================================
    // 8. PROJECT DETAILS MODAL
    // ==========================================================================
    ProjectModalModule = (() => {
        const modal = document.getElementById('projectModal');
        const modalTitle = document.getElementById('modalTitle');
        const modalBody = document.getElementById('modalBody');
        const copyLinkBtn = document.getElementById('modalCopyLinkBtn');
        const liveLink = /** @type {HTMLAnchorElement | null} */ (document.getElementById('modalLiveLink'));
        const githubLink = document.getElementById('modalGithubLink');
        const closeBtn = document.getElementById('modalCloseBtn');
        const dismissBtn = document.getElementById('modalDismissBtn');

        // Sursa unică: src/data/projects.js (aceeași pentru carduri, universul 3D și terminal).
        const projectData = Object.fromEntries(
            PROJECTS.map((project) => [
                project.key,
                {
                    slug: project.slug,
                    ro: {
                        title: project.ro.title,
                        desc: project.ro.desc,
                        architecture: project.ro.architecture,
                        results: project.ro.results,
                        stack: project.ro.stack,
                        liveTitle: project.ro.liveTitle
                    },
                    en: {
                        title: project.en.title,
                        desc: project.en.desc,
                        architecture: project.en.architecture,
                        results: project.en.results,
                        stack: project.en.stack,
                        liveTitle: project.en.liveTitle
                    },
                    previewImage: project.previewImage ?? null,
                    live: project.hideLiveButton ? null : project.links.live,
                    github: project.links.github
                }
            ])
        );

        const createProjectGroup = (iconClass, labelText, content, isEmerald = false) => {
            const group = document.createElement('div');
            group.className = 'project-modal-group';

            const h4 = document.createElement('h4');
            h4.className = isEmerald ? 'project-modal-heading results-heading' : 'project-modal-heading';
            const icon = document.createElement('i');
            icon.className = iconClass;
            h4.append(icon, document.createTextNode(' ' + labelText));
            group.appendChild(h4);

            if (Array.isArray(content)) {
                const ul = document.createElement('ul');
                ul.className = isEmerald ? 'project-modal-results project-modal-list' : 'project-modal-list';
                content.forEach(item => {
                    const li = document.createElement('li');
                    li.textContent = item;
                    ul.appendChild(li);
                });
                group.appendChild(ul);
            } else {
                const p = document.createElement('p');
                if (isEmerald) p.className = 'project-modal-results';
                p.textContent = content;
                group.appendChild(p);
            }

            return group;
        };

        let lastProjectTrigger = null;
        let currentModalSlug = null;

        const openModal = (id) => {
            const data = projectData[id];
            if (!data || !modal) return;
            lastProjectTrigger = document.activeElement;
            currentModalSlug = data.slug || id;

            const lang = I18nModule.getCurrentLang();
            const info = data[lang] || data.ro;

            if (modalTitle) modalTitle.textContent = info.title;
            if (modalBody) {
                const labelProblem = lang === 'en' ? 'Problem Solved:' : 'Problema Rezolvată:';
                const labelStack = lang === 'en' ? 'Tech Stack:' : 'Stack Tehnic:';
                const labelArch = lang === 'en' ? 'Architecture & Stack:' : 'Arhitectură & Implementare:';
                const labelResults = lang === 'en' ? 'Tangible Results:' : 'Rezultate Tangibile:';

                const sections = [];

                if (data.previewImage) {
                    const previewWrap = document.createElement('div');
                    previewWrap.className = 'project-modal-preview';

                    const chrome = document.createElement('div');
                    chrome.className = 'ring-chrome';
                    const dots = document.createElement('span');
                    dots.className = 'ring-chrome-dots';
                    for (let d = 0; d < 3; d += 1) {
                        const dot = document.createElement('i');
                        dot.className = 'ring-chrome-dot';
                        dot.setAttribute('aria-hidden', 'true');
                        dots.appendChild(dot);
                    }
                    const hostPill = document.createElement('span');
                    hostPill.className = 'ring-chrome-url';
                    try {
                        hostPill.textContent = data.live ? new URL(data.live).hostname.replace(/^www\./, '') : 'tiberiumilitaru.ro';
                    } catch (_err) {
                        hostPill.textContent = 'live.app';
                    }
                    chrome.append(dots, hostPill);

                    if (data.live) {
                        const liveBadge = document.createElement('span');
                        liveBadge.className = 'ring-live-pill';
                        const liveDot = document.createElement('span');
                        liveDot.className = 'live-dot';
                        liveDot.setAttribute('aria-hidden', 'true');
                        liveBadge.append(liveDot, document.createTextNode('LIVE'));
                        chrome.appendChild(liveBadge);
                    }

                    const img = document.createElement('img');
                    img.className = 'project-modal-preview-img';
                    img.src = data.previewImage;
                    img.alt = info.title;
                    img.width = 640;
                    img.height = 360;
                    img.decoding = 'async';
                    img.addEventListener('error', () => previewWrap.remove());

                    previewWrap.append(chrome, img);
                    sections.push(previewWrap);
                }

                sections.push(createProjectGroup('fa-solid fa-bullseye', labelProblem, info.desc));

                if (Array.isArray(info.stack) && info.stack.length) {
                    const stackGroup = document.createElement('div');
                    stackGroup.className = 'project-modal-group';
                    const h4 = document.createElement('h4');
                    h4.className = 'project-modal-heading';
                    const icon = document.createElement('i');
                    icon.className = 'fa-solid fa-layer-group';
                    h4.append(icon, document.createTextNode(' ' + labelStack));
                    const stackList = document.createElement('div');
                    stackList.className = 'project-modal-stack';
                    info.stack.forEach((tech) => {
                        const pill = document.createElement('span');
                        pill.className = 'project-modal-stack-pill';
                        pill.textContent = tech;
                        stackList.appendChild(pill);
                    });
                    stackGroup.append(h4, stackList);
                    sections.push(stackGroup);
                }

                sections.push(
                    createProjectGroup('fa-solid fa-code', labelArch, info.architecture),
                    createProjectGroup('fa-solid fa-chart-line', labelResults, info.results, true)
                );

                modalBody.replaceChildren(...sections);
            }

            if (liveLink) {
                if (data.live) {
                    liveLink.classList.remove('hidden');
                    liveLink.href = data.live;
                    liveLink.setAttribute('title', info.liveTitle || 'Live Demo');
                } else {
                    liveLink.classList.add('hidden');
                }
            }

            if (githubLink) {
                if (data.github) {
                    githubLink.classList.remove('hidden');
                    githubLink.href = data.github;
                } else {
                    githubLink.classList.add('hidden');
                }
            }

            modal.removeAttribute('inert');
            modal.classList.add('active');
            modal.setAttribute('aria-hidden', 'false');
            document.body.classList.add('modal-open');
            closeBtn?.focus();
        };

        const closeModal = () => {
            if (!modal) return;
            modal.setAttribute('inert', '');
            modal.classList.remove('active');
            modal.setAttribute('aria-hidden', 'true');
            if (!document.querySelector('.modal-overlay.active, .mobile-drawer.active')) {
                document.body.classList.remove('modal-open');
            }
            if (lastProjectTrigger && typeof lastProjectTrigger.focus === 'function') {
                lastProjectTrigger.focus();
                lastProjectTrigger = null;
            }
        };

        document.querySelectorAll('.btn-project-modal').forEach(btn => {
            btn.addEventListener('click', () => {
                const id = btn.getAttribute('data-target');
                if (id) openModal(id);
            });
        });

        closeBtn?.addEventListener('click', closeModal);
        dismissBtn?.addEventListener('click', closeModal);
        copyLinkBtn?.addEventListener('click', async () => {
            if (!currentModalSlug) return;
            const shareUrl = `${window.location.origin}${window.location.pathname}?proiect=${encodeURIComponent(currentModalSlug)}#projects`;
            const isRo = I18nModule.getCurrentLang() === 'ro';
            try {
                await navigator.clipboard.writeText(shareUrl);
                ToastModule?.show(isRo ? 'Linkul proiectului a fost copiat!' : 'Project link copied to clipboard!', 'success');
            } catch (_err) {
                ToastModule?.show(isRo ? 'Nu am putut copia automat linkul.' : 'Could not copy the link automatically.', 'error');
            }
        });
        modal?.addEventListener('click', (e) => {
            if (e.target === modal) closeModal();
        });
        const handleEscape = (e) => {
            if ((e.key === 'Escape' || e.key === 'Esc') && modal?.classList.contains('active')) {
                closeModal();
            }
        };
        window.addEventListener('keydown', handleEscape);

        return { openModal, closeModal };
    })();

    // ==========================================================================
    // 8.05. 3D RING GALLERY MODULE (CSS preserve-3d, SSOT projects.js)
    // ==========================================================================
    RingGalleryModule = initRingGallery({
        getLang: () => I18nModule.getCurrentLang(),
        onOpenProject: (projectKey) => {
            ProjectModalModule?.openModal(projectKey);
        }
    });

    // Deep-link direct per proiect (?proiect=<slug> sau ?project=<slug>)
    try {
        const params = new URLSearchParams(window.location.search);
        const requestedSlug = params.get('proiect') || params.get('project');
        const matchedProject = findProjectBySlug(requestedSlug);
        if (matchedProject) {
            const projectsSection = document.getElementById('projects');
            if (typeof projectsSection?.scrollIntoView === 'function') {
                projectsSection.scrollIntoView({ behavior: 'auto' });
            }
            RingGalleryModule?.focusProjectByKey(matchedProject.key);
            ProjectModalModule?.openModal(matchedProject.key);
        }
    } catch (_err) {
        // URLSearchParams fallback sigur
    }


    // ==========================================================================
    // 8.1. CV / CAREER TIMELINE MODAL (Accessible Dialog & Zero-Trust DOM)
    // ==========================================================================
    (() => {
        const modal = document.getElementById('cvModal');
        if (!modal) return;

        const closeBtn = document.getElementById('cvModalCloseBtn');
        const dismissBtn = document.getElementById('cvModalDismissBtn');
        let lastCvTrigger = null;

        const openCvModal = () => {
            lastCvTrigger = document.activeElement;
            modal.removeAttribute('inert');
            modal.classList.add('active');
            modal.setAttribute('aria-hidden', 'false');
            document.body.classList.add('modal-open');
            closeBtn?.focus();
        };

        const closeCvModal = () => {
            modal.setAttribute('inert', '');
            modal.classList.remove('active');
            modal.setAttribute('aria-hidden', 'true');
            if (!document.querySelector('.modal-overlay.active, .mobile-drawer.active')) {
                document.body.classList.remove('modal-open');
            }
            if (lastCvTrigger && typeof lastCvTrigger.focus === 'function') {
                lastCvTrigger.focus();
                lastCvTrigger = null;
            }
        };

        // Attach to all elements with data-cv-modal-open across the page
        document.querySelectorAll('[data-cv-modal-open]').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.preventDefault();
                // Close mobile drawer if open
                const drawer = document.getElementById('mobileDrawer');
                const hamburger = document.getElementById('hamburgerBtn');
                if (drawer && drawer.classList.contains('active')) {
                    drawer.classList.remove('active');
                    drawer.setAttribute('inert', '');
                    drawer.setAttribute('aria-hidden', 'true');
                    document.body.classList.remove('drawer-open');
                    document.body.classList.remove('modal-open');
                }
                if (hamburger && hamburger.classList.contains('active')) {
                    hamburger.classList.remove('active');
                    hamburger.setAttribute('aria-expanded', 'false');
                }
                openCvModal();
            });
        });

        closeBtn?.addEventListener('click', closeCvModal);
        dismissBtn?.addEventListener('click', closeCvModal);
        modal.addEventListener('click', (e) => {
            if (e.target === modal) closeCvModal();
        });

        const handleCvEscape = (e) => {
            if ((e.key === 'Escape' || e.key === 'Esc') && modal.classList.contains('active')) {
                closeCvModal();
            }
        };
        window.addEventListener('keydown', handleCvEscape);

        // Expose for external modules (e.g. SwarmEngine 3D canvas)
        if (typeof window !== 'undefined') {
            window.__openCvModal = openCvModal;
        }
    })();

    // ==========================================================================
    // 8.2. ACCESSIBLE PRIVACY POLICY MODAL CONTROLLER
    // ==========================================================================
    (() => {
        const modal = document.getElementById('privacyModal');
        if (!modal) return;

        const closeBtn = document.getElementById('privacyModalCloseBtn');
        const dismissBtn = document.getElementById('privacyModalDismissBtn');
        let lastPrivacyTrigger = null;

        const openPrivacyModal = () => {
            lastPrivacyTrigger = document.activeElement;
            modal.removeAttribute('inert');
            modal.classList.add('active');
            modal.setAttribute('aria-hidden', 'false');
            document.body.classList.add('modal-open');
            closeBtn?.focus();
        };

        const closePrivacyModal = () => {
            modal.setAttribute('inert', '');
            modal.classList.remove('active');
            modal.setAttribute('aria-hidden', 'true');
            if (!document.querySelector('.modal-overlay.active, .mobile-drawer.active')) {
                document.body.classList.remove('modal-open');
            }
            if (lastPrivacyTrigger && typeof lastPrivacyTrigger.focus === 'function') {
                lastPrivacyTrigger.focus();
                lastPrivacyTrigger = null;
            }
        };

        const triggerBtn = document.getElementById('privacyPolicyBtn');
        if (triggerBtn) {
            triggerBtn.addEventListener('click', (e) => {
                e.preventDefault();
                openPrivacyModal();
            });
        }

        document.querySelectorAll('[data-privacy-modal-open]').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.preventDefault();
                openPrivacyModal();
            });
        });

        closeBtn?.addEventListener('click', closePrivacyModal);
        dismissBtn?.addEventListener('click', closePrivacyModal);
        modal.addEventListener('click', (e) => {
            if (e.target === modal) closePrivacyModal();
        });

        const handlePrivacyEscape = (e) => {
            if ((e.key === 'Escape' || e.key === 'Esc') && modal.classList.contains('active')) {
                closePrivacyModal();
            }
        };
        window.addEventListener('keydown', handlePrivacyEscape);
    })();


    // ==========================================================================
    // 9. TOAST NOTIFICATIONS
    // ==========================================================================
    ToastModule = (() => {
        const container = document.getElementById('toastContainer');

        const show = (message, type = 'success', duration = 4500) => {
            if (!container) return;
            const toast = document.createElement('div');
            toast.className = `toast toast-${type}`;

            const iconClass = type === 'success' 
                ? 'fa-solid fa-circle-check' 
                : (type === 'info' ? 'fa-solid fa-circle-info' : 'fa-solid fa-circle-exclamation');
            
            const icon = document.createElement('i');
            icon.className = iconClass;
            const span = document.createElement('span');
            span.textContent = message;

            toast.appendChild(icon);
            toast.appendChild(document.createTextNode(' '));
            toast.appendChild(span);

            container.appendChild(toast);

            setTimeout(() => {
                toast.classList.add('toast--hide');
                setTimeout(() => toast.remove(), 300);
            }, duration);
        };

        return { show };
    })();


    // ==========================================================================
    // 10. SECURE CONTACT FORM (FSM State Machine, Honeypot, Validation & Delivery)
    // ==========================================================================
    (() => {
        const form = document.getElementById('contactForm');
        if (!form) return;

        let formInitTime = Date.now();

        // Turnstile: widgetul (și scriptul Cloudflare) se încarcă abia la prima interacțiune cu formularul.
        const turnstileSlot = document.getElementById('turnstileContainer');
        /** @type {ReturnType<typeof mountTurnstile> | null} */
        let turnstile = null;
        const ensureTurnstile = () => {
            if (!turnstile && turnstileSlot) {
                turnstile = mountTurnstile(turnstileSlot, { language: document.documentElement.lang || 'auto' });
            }
            return turnstile;
        };
        form.addEventListener('focusin', ensureTurnstile, { once: true });

        /**
         * Algebraic Finite State Machine (FSM) for Contact Form
         * States: 'idle' | 'submitting' | 'success' | 'error'
         */
        let formState = { status: 'idle', code: null };
        const transitionFormState = (nextState) => {
            formState = nextState;
            form.setAttribute('data-state', nextState.status);
        };
        transitionFormState({ status: 'idle', code: null });

        const nameInput = document.getElementById('senderName');
        const emailInput = document.getElementById('senderEmail');
        const messageInput = document.getElementById('senderMessage');
        const submitBtn = document.getElementById('submitContactBtn');

        const nameError = document.getElementById('nameError');
        const emailError = document.getElementById('emailError');
        const messageError = document.getElementById('messageError');

        const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;

        // Accesibilitate: erorile sunt anunțate de cititoarele de ecran și legate de câmpurile lor.
        [[nameInput, nameError], [emailInput, emailError], [messageInput, messageError]].forEach(([input, error]) => {
            if (!input || !error) return;
            error.setAttribute('role', 'alert');
            error.setAttribute('aria-live', 'polite');
            if (error.id) input.setAttribute('aria-describedby', error.id);
        });

        // Serverul ignoră tăcut cererile cu durată > 24 h; plafonăm la 23 h pentru o filă lăsată deschisă.
        const MAX_REPORTED_FORM_MS = 23 * 60 * 60 * 1000;

        const validate = () => {
            let isValid = true;
            const lang = I18nModule.getCurrentLang();

            // Name
            if (!nameInput.value.trim() || nameInput.value.trim().length < 2) {
                nameError.textContent = lang === 'ro' ? "Te rog să introduci numele complet." : "Please enter your name.";
                isValid = false;
            } else {
                nameError.textContent = "";
            }

            // Email
            if (!emailInput.value.trim() || !emailRegex.test(emailInput.value.trim())) {
                emailError.textContent = lang === 'ro' ? "Te rog să introduci o adresă de email validă." : "Please enter a valid email address.";
                isValid = false;
            } else {
                emailError.textContent = "";
            }

            // Message
            if (!messageInput.value.trim() || messageInput.value.trim().length < 10) {
                messageError.textContent = lang === 'ro' ? "Mesajul trebuie să aibă minim 10 caractere." : "Message must be at least 10 characters.";
                isValid = false;
            } else {
                messageError.textContent = "";
            }

            nameInput.setAttribute('aria-invalid', nameError.textContent ? 'true' : 'false');
            emailInput.setAttribute('aria-invalid', emailError.textContent ? 'true' : 'false');
            messageInput.setAttribute('aria-invalid', messageError.textContent ? 'true' : 'false');
            if (!isValid) {
                const firstInvalid = [nameInput, emailInput, messageInput].find((el) => el.getAttribute('aria-invalid') === 'true');
                if (firstInvalid) firstInvalid.focus();
            }

            return isValid;
        };

        form.addEventListener('submit', async (e) => {
            e.preventDefault();

            // FSM concurrency guard: prevent double submissions while in 'submitting' state
            if (formState.status === 'submitting') return;

            // Honeypot check for bots
            const honeypot = document.getElementById('_gotcha');
            if (honeypot && honeypot.value) {
                // Silently discard spam bots
                transitionFormState({ status: 'success', code: 'HONEYPOT_DISCARD' });
                ToastModule.show(I18nModule.getCurrentLang() === 'ro' ? "Mesaj transmis!" : "Message sent!", 'success');
                form.reset();
                formInitTime = Date.now();
                transitionFormState({ status: 'idle', code: null });
                return;
            }

            if (!validate()) {
                transitionFormState({ status: 'error', code: 'VALIDATION_FAILED' });
                return;
            }

            const turnstileToken = ensureTurnstile()?.getToken() ?? '';
            if (!turnstileToken) {
                transitionFormState({ status: 'error', code: 'TURNSTILE_PENDING' });
                ToastModule.show(
                    I18nModule.getCurrentLang() === 'ro'
                        ? "Verificarea anti-bot nu este încă finalizată. Așteaptă o secundă și apasă din nou Trimite."
                        : "The anti-bot check is not finished yet. Wait a second and press Send again.",
                    'warning',
                    5000
                );
                return;
            }

            transitionFormState({ status: 'submitting', code: null });
            const lang = I18nModule.getCurrentLang();
            const originalBtnContent = Array.from(submitBtn.childNodes).map(n => n.cloneNode(true));
            submitBtn.disabled = true;
            const spinner = document.createElement('i');
            spinner.className = 'fa-solid fa-spinner fa-spin';
            submitBtn.replaceChildren(spinner, document.createTextNode(lang === 'ro' ? ' Se trimite...' : ' Sending...'));

            const interactionDuration = Math.min(Date.now() - formInitTime, MAX_REPORTED_FORM_MS);

            const formData = {
                name: nameInput.value.trim(),
                email: emailInput.value.trim(),
                service: document.getElementById('projectType')?.value || 'General',
                message: messageInput.value.trim(),
                _formDuration: interactionDuration
            };

            try {
                /**
                 * Endpoint securizat prin Vercel Serverless Functions & Resend API
                 * (Dual-dispatch: alertă administrator + confirmare automată client)
                 */
                const response = await fetch('/api/contact', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'Accept': 'application/json'
                    },
                    body: JSON.stringify({ ...formData, _gotcha: honeypot ? honeypot.value : '', _turnstile: turnstileToken })
                });

                if (response.ok) {
                    transitionFormState({ status: 'success', code: 'DELIVERED' });
                    ToastModule.show(
                        lang === 'ro' 
                            ? "Mesajul tău a fost trimis cu succes! Te voi contacta în cel mai scurt timp." 
                            : "Your message was sent successfully! I will get back to you shortly.",
                        'success'
                    );
                    form.reset();
                    formInitTime = Date.now();
                } else {
                    let errPayload = null;
                    try {
                        errPayload = await response.json();
                    } catch (_err) {
                        errPayload = null;
                    }

                    transitionFormState({ status: 'error', code: `HTTP_${response.status}` });

                    if (response.status === 429) {
                        ToastModule.show(
                            lang === 'ro'
                                ? "Ai depășit limita temporară de mesaje. Te rog să aștepți un minut sau să mă contactezi direct pe WhatsApp la (+40) 720 955 119."
                                : "Rate limit exceeded. Please wait a minute or contact me directly via WhatsApp at (+40) 720 955 119.",
                            'warning',
                            7000
                        );
                    } else if (response.status === 400) {
                        const errorMsg = errPayload?.error || (lang === 'ro' ? "Te rog să verifici corectitudinea câmpurilor completate." : "Please check your form inputs.");
                        ToastModule.show(errorMsg, 'error', 6000);
                    } else {
                        ToastModule.show(
                            lang === 'ro'
                                ? "Serviciul de email a întâmpinat o eroare temporară. Mesajul a rămas salvat în formular — mă poți contacta direct pe WhatsApp la (+40) 720 955 119!"
                                : "The email service experienced a temporary error. Your message is preserved in the form — contact me on WhatsApp at (+40) 720 955 119!",
                            'error',
                            8000
                        );
                    }
                    // Notă: NU apelăm form.reset() pentru ca vizitatorul să nu piardă textul tastat!
                }
            } catch (_error) {
                transitionFormState({ status: 'error', code: 'NETWORK_FAILURE' });
                // Dacă rețeaua e offline sau blocată de extensii, textul rămâne intact în formular
                ToastModule.show(
                    lang === 'ro'
                        ? "Eroare de conexiune la rețea. Mesajul tău a rămas salvat în formular — mă poți contacta direct pe WhatsApp la (+40) 720 955 119 sau prin email!"
                        : "Network connection error. Your message is preserved in the form — please contact me on WhatsApp at (+40) 720 955 119 or via email!",
                    'error',
                    8000
                );
            } finally {
                // Tokenul Turnstile este de unică folosință: se reia verificarea după fiecare încercare.
                turnstile?.reset();
                submitBtn.disabled = false;
                submitBtn.replaceChildren(...originalBtnContent);
            }
        });
    })();


    // ==========================================================================
    // 11. PRINT / DOWNLOAD CV CONTROLLER
    // ==========================================================================
    (() => {
        const triggers = document.querySelectorAll('.print-cv-trigger, #quickCvBtn');
        triggers.forEach(trigger => {
            trigger.addEventListener('click', () => {
                const lang = I18nModule.getCurrentLang();
                ToastModule.show(
                    lang === 'ro' 
                        ? 'Descărcarea CV-ului (PDF) a început!' 
                        : 'CV (PDF) download initiated!',
                    'success',
                    3500
                );
            });
        });
    })();

    // ==========================================================================
    // 12. SWARM 3D NEURAL ENGINE LAZY INITIALIZATION (FSM)
    // ==========================================================================
    let swarmEngineInstance = null;
    const swarmLoaderFSM = { status: 'idle', pendingOpen: false, promise: null };

    const loadSwarmEngine = (autoOpenWarning = false) => {
        if (autoOpenWarning) {
            swarmLoaderFSM.pendingOpen = true;
        }
        if (swarmLoaderFSM.status === 'ready' && swarmEngineInstance) {
            if (swarmLoaderFSM.pendingOpen && typeof swarmEngineInstance.openBatteryWarning === 'function') {
                swarmLoaderFSM.pendingOpen = false;
                swarmEngineInstance.openBatteryWarning();
            }
            return Promise.resolve(swarmEngineInstance);
        }
        if (swarmLoaderFSM.status === 'loading' && swarmLoaderFSM.promise) {
            return swarmLoaderFSM.promise;
        }
        swarmLoaderFSM.status = 'loading';

        swarmLoaderFSM.promise = import('./swarm/SwarmEngine.js')
            .then(({ TiberiuSwarmEngine }) => {
                swarmEngineInstance = new TiberiuSwarmEngine();
                swarmEngineInstance.init();
                swarmLoaderFSM.status = 'ready';
                if (swarmLoaderFSM.pendingOpen && typeof swarmEngineInstance.openBatteryWarning === 'function') {
                    swarmLoaderFSM.pendingOpen = false;
                    swarmEngineInstance.openBatteryWarning();
                }
                return swarmEngineInstance;
            })
            .catch(err => {
                console.error('Failed to load SwarmEngine:', err);
                swarmLoaderFSM.status = 'error';
                swarmLoaderFSM.pendingOpen = false;
                swarmLoaderFSM.promise = null;
                return null;
            });

        return swarmLoaderFSM.promise;
    };

    const atomicBtn = document.getElementById('swarmAtomicBtn');
    if (atomicBtn) {
        atomicBtn.addEventListener('pointerenter', () => loadSwarmEngine(false), { once: true, passive: true });
        atomicBtn.addEventListener('focus', () => loadSwarmEngine(false), { once: true, passive: true });
        atomicBtn.addEventListener('touchstart', () => loadSwarmEngine(false), { once: true, passive: true });
        atomicBtn.addEventListener('click', () => loadSwarmEngine(true));
    }

    window.launchSwarmSingularity = () => {
        loadSwarmEngine(true);
        return '[SWARM_ENGINE] Initializing 3D Deep-Space Singularity... Check viewport.';
    };

});
