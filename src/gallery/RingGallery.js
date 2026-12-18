// @ts-check
/**
 * RingGallery 3D — Galerie circulară interactivă CSS preserve-3d (Zero Three.js, Strict CSP).
 * Respectă: zero mutații HTML brute, zero stiluri inline din JS (animații via WAAPI + data-* + CSS).
 * Sursă unică de date: src/data/projects.js.
 */
import { PROJECTS } from '../data/projects.js';
import { initRingMascot } from './RingMascot.js';

const UI_COPY = {
    ro: {
        cameraTop: 'Vedere de sus',
        cameraPanorama: 'Panoramă 3D',
        cameraTopTitle: 'Comută la vederea orbitală de sus',
        cameraPanoramaTitle: 'Comută la vederea panoramică 3D',
        prevAria: 'Proiectul anterior în inelul 3D',
        nextAria: 'Proiectul următor în inelul 3D',
        detailsBtn: 'Detalii Proiect',
        liveBtn: 'Live Demo',
        privateLabel: 'Cod Privat',
        dragHint: 'Trage stânga/dreapta sau folosește săgețile',
        singleHint: 'Apasă pe card pentru studiul de caz complet',
        stageAria: 'Galerie circulară 3D cu proiectele portofoliului',
        dotPrefix: 'Selectează proiectul'
    },
    en: {
        cameraTop: 'Top View',
        cameraPanorama: '3D Panorama',
        cameraTopTitle: 'Switch to orbital top view',
        cameraPanoramaTitle: 'Switch to 3D panorama view',
        prevAria: 'Previous project in 3D ring',
        nextAria: 'Next project in 3D ring',
        detailsBtn: 'Project Details',
        liveBtn: 'Live Demo',
        privateLabel: 'Private Code',
        dragHint: 'Drag left/right or use arrow keys',
        singleHint: 'Click the card for the full case study',
        stageAria: 'Interactive 3D circular portfolio gallery',
        dotPrefix: 'Select project'
    }
};

/**
 * Extrage un nume scurt de domeniu din URL-ul live pentru bara browserului din mockup.
 * @param {string | null} url
 * @returns {string}
 */
function extractDisplayHost(url) {
    if (!url) return 'local.app';
    try {
        return new URL(url).hostname.replace(/^www\./, '');
    } catch (_err) {
        return 'live.app';
    }
}

/**
 * Calculează diferența unghiulară cea mai scurtă (în pași) între două indexuri pe cerc.
 * @param {number} from
 * @param {number} to
 * @param {number} total
 * @returns {number}
 */
export function shortestRingStepDelta(from, to, total) {
    if (total <= 1) return 0;
    let diff = ((to - from) % total + total) % total;
    if (diff > total / 2) diff -= total;
    return diff;
}

/**
 * Verifică dacă browserul preferă mișcare redusă.
 * @returns {boolean}
 */
function prefersReducedMotion() {
    return typeof window !== 'undefined' &&
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Inițializează modulul RingGallery în secțiunea `#projects`.
 * @param {{
 *   getLang: () => 'ro' | 'en',
 *   onOpenProject: (projectKey: string) => void
 * }} options
 */
export function initRingGallery({ getLang, onOpenProject }) {
    const section = document.getElementById('projects');
    const wrap = document.getElementById('ringGalleryWrap');
    const stage = document.getElementById('ringGalleryStage');
    const carousel = document.getElementById('ringGalleryCarousel');
    const mascotMount = document.getElementById('ringMascotMount');
    const dotsContainer = document.getElementById('ringGalleryDots');
    const cardsGrid = section?.querySelector('.projects-grid');

    const viewRingBtn = document.getElementById('projectsViewRingBtn');
    const viewCardsBtn = document.getElementById('projectsViewCardsBtn');
    const cameraTopBtn = document.getElementById('ringCameraTopBtn');
    const cameraPanoramaBtn = document.getElementById('ringCameraPanoramaBtn');
    const prevBtn = document.getElementById('ringPrevBtn');
    const nextBtn = document.getElementById('ringNextBtn');
    const activeTitleEl = document.getElementById('ringActiveTitle');
    const activeTagEl = document.getElementById('ringActiveTag');
    const activeCounterEl = document.getElementById('ringActiveCounter');
    const activeDetailsBtn = document.getElementById('ringActiveDetailsBtn');
    const activeLiveLink = /** @type {HTMLAnchorElement | null} */ (document.getElementById('ringActiveLiveLink'));
    const dragHintEl = document.getElementById('ringDragHint');

    if (!section || !wrap || !stage || !carousel || !cardsGrid) return null;

    /** @type {ReturnType<typeof initRingMascot> | null} */
    let mascot = null;
    let ringInitialized = false;

    let currentLang = getLang();
    let currentFilter = 'all';
    let filteredProjects = [...PROJECTS];
    let activeIndex = 0;
    let currentAngleDeg = 0;
    /** @type {'ring' | 'cards'} */
    let currentView = prefersReducedMotion() ? 'cards' : 'ring';
    /** @type {'top' | 'panorama'} */
    let currentCamera = 'top';
    /** @type {Animation | null} */
    let activeAnim = null;

    let isHoveringStage = false;
    let isFocusWithinStage = false;
    let isDragging = false;
    let suppressClickUntil = 0;

    /** @returns {'ro' | 'en'} */
    const safeLang = () => (currentLang === 'en' ? 'en' : 'ro');

    const syncCameraUi = () => {
        stage.setAttribute('data-camera', currentCamera);
        const copy = UI_COPY[safeLang()];
        const isTop = currentCamera === 'top';
        if (cameraTopBtn) {
            cameraTopBtn.classList.toggle('active', isTop);
            cameraTopBtn.setAttribute('aria-pressed', isTop ? 'true' : 'false');
            cameraTopBtn.setAttribute('title', copy.cameraTopTitle);
            const label = cameraTopBtn.querySelector('span');
            if (label) label.textContent = copy.cameraTop;
        }
        if (cameraPanoramaBtn) {
            cameraPanoramaBtn.classList.toggle('active', !isTop);
            cameraPanoramaBtn.setAttribute('aria-pressed', !isTop ? 'true' : 'false');
            cameraPanoramaBtn.setAttribute('title', copy.cameraPanoramaTitle);
            const label = cameraPanoramaBtn.querySelector('span');
            if (label) label.textContent = copy.cameraPanorama;
        }
        updateAutoOrbitState();
    };

    const syncViewUi = () => {
        const isRing = currentView === 'ring';
        if (isRing) ensureRingInitialized();
        wrap.classList.toggle('is-view-hidden', !isRing);
        cardsGrid.classList.toggle('is-view-hidden', isRing);

        if (viewRingBtn) {
            viewRingBtn.classList.toggle('active', isRing);
            viewRingBtn.setAttribute('aria-pressed', isRing ? 'true' : 'false');
        }
        if (viewCardsBtn) {
            viewCardsBtn.classList.toggle('active', !isRing);
            viewCardsBtn.setAttribute('aria-pressed', !isRing ? 'true' : 'false');
        }
        updateAutoOrbitState();
    };

    /**
     * Aplică rotația pe `.ring-gallery-carousel` folosind WAAPI (fără stiluri inline, strict CSP).
     * @param {number} fromDeg
     * @param {number} toDeg
     * @param {boolean} instant
     */
    const applyCarouselRotation = (fromDeg, toDeg, instant = false) => {
        carousel.setAttribute('data-ring-active', String(activeIndex));
        if (typeof carousel.animate !== 'function') return;

        if (activeAnim) {
            try {
                activeAnim.cancel();
            } catch (_err) {
                // ignore
            }
        }

        const duration = (instant || prefersReducedMotion()) ? 0 : 1050;
        activeAnim = carousel.animate(
            [
                { transform: `rotateY(${fromDeg}deg)` },
                { transform: `rotateY(${toDeg}deg)` }
            ],
            {
                duration,
                easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
                fill: 'forwards'
            }
        );
    };

    const syncActiveCardHud = () => {
        const total = filteredProjects.length;
        const project = filteredProjects[activeIndex];
        const lang = safeLang();
        const ui = UI_COPY[lang];

        if (!project) return;
        const copy = project[lang] || project.ro;

        if (activeTagEl) activeTagEl.textContent = copy.tag;
        if (activeTitleEl) activeTitleEl.textContent = copy.title;
        if (activeCounterEl) activeCounterEl.textContent = `${activeIndex + 1} / ${total}`;
        if (dragHintEl) dragHintEl.textContent = total <= 1 ? ui.singleHint : ui.dragHint;

        if (activeDetailsBtn) {
            activeDetailsBtn.setAttribute('data-target', project.key);
            activeDetailsBtn.setAttribute('aria-label', copy.detailsAria);
            const labelSpan = activeDetailsBtn.querySelector('span');
            if (labelSpan) labelSpan.textContent = ui.detailsBtn;
        }

        if (activeLiveLink) {
            if (project.links.live && !project.hideLiveButton) {
                activeLiveLink.classList.remove('is-view-hidden');
                activeLiveLink.href = project.links.live;
                activeLiveLink.setAttribute('title', copy.liveTitle || ui.liveBtn);
            } else {
                activeLiveLink.classList.add('is-view-hidden');
            }
        }

        const cards = carousel.querySelectorAll('.ring-card');
        cards.forEach((card, idx) => {
            const isActive = idx === activeIndex;
            card.classList.toggle('is-active', isActive);
            card.setAttribute('aria-current', isActive ? 'true' : 'false');
        });

        const spokes = carousel.querySelectorAll('.ring-spoke');
        spokes.forEach((spoke, idx) => {
            spoke.classList.toggle('is-active', idx === activeIndex);
        });

        if (dotsContainer) {
            dotsContainer.querySelectorAll('.ring-dot').forEach((dot, idx) => {
                const isActive = idx === activeIndex;
                dot.classList.toggle('active', isActive);
                dot.setAttribute('aria-selected', isActive ? 'true' : 'false');
            });
        }

        const navDisabled = total <= 1;
        if (prevBtn) prevBtn.toggleAttribute('disabled', navDisabled);
        if (nextBtn) nextBtn.toggleAttribute('disabled', navDisabled);
    };

    /**
     * Sincronizează indexul activ cel mai apropiat pentru un unghi continuu dat.
     * @param {number} angleDeg
     */
    const nearestIndexForAngle = (angleDeg) => {
        const total = filteredProjects.length;
        if (total <= 1) return 0;
        const stepDeg = 360 / total;
        const rawStep = Math.round(-angleDeg / stepDeg);
        return ((rawStep % total) + total) % total;
    };

    /**
     * Construiește mockup-ul vizual local + suport opțional imagine WebP (hibrid).
     * @param {import('../data/projects.js').Project} project
     * @param {'ro' | 'en'} lang
     * @returns {HTMLElement}
     */
    const createPreviewElement = (project, lang) => {
        const copy = project[lang] || project.ro;
        const preview = document.createElement('div');
        preview.className = 'ring-card-preview';
        preview.setAttribute('data-category', project.category);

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
        hostPill.textContent = extractDisplayHost(project.links.live);
        chrome.append(dots, hostPill);

        if (project.links.live && !project.hideLiveButton) {
            const livePill = document.createElement('span');
            livePill.className = 'ring-live-pill';
            const liveDot = document.createElement('span');
            liveDot.className = 'live-dot';
            liveDot.setAttribute('aria-hidden', 'true');
            livePill.append(liveDot, document.createTextNode('LIVE'));
            chrome.appendChild(livePill);
        }

        const mockup = document.createElement('div');
        mockup.className = 'ring-mockup-canvas';

        const gridOverlay = document.createElement('div');
        gridOverlay.className = 'ring-mockup-grid';
        gridOverlay.setAttribute('aria-hidden', 'true');

        const emblem = document.createElement('div');
        emblem.className = 'ring-mockup-emblem';
        const icon = document.createElement('i');
        icon.className = `fa-solid ${project.icon}`;
        icon.setAttribute('aria-hidden', 'true');
        emblem.appendChild(icon);

        const badge = document.createElement('span');
        badge.className = 'ring-mockup-badge';
        badge.textContent = copy.badge;

        const wireLines = document.createElement('div');
        wireLines.className = 'ring-mockup-bars';
        wireLines.setAttribute('aria-hidden', 'true');
        for (let b = 0; b < 3; b += 1) {
            const bar = document.createElement('span');
            bar.className = `ring-mockup-bar ring-mockup-bar-${b + 1}`;
            wireLines.appendChild(bar);
        }

        mockup.append(gridOverlay, emblem, badge, wireLines);
        preview.append(chrome, mockup);

        const previewSrc = /** @type {{ previewImage?: string }} */ (project).previewImage;
        if (typeof previewSrc === 'string' && previewSrc.startsWith('/')) {
            const img = document.createElement('img');
            img.className = 'ring-card-img';
            img.src = previewSrc;
            // Variante 320w/480w generate din același WebP (proj*-320.webp); cardul afișat are 244-304px, deci 640w e necesar doar pe ecrane dense.
            if (/^\/projects\/[\w-]+\.webp$/.test(previewSrc)) {
                const base = previewSrc.replace(/\.webp$/, '');
                img.srcset = `${base}-320.webp 320w, ${base}-480.webp 480w, ${previewSrc} 640w`;
                img.sizes = '(max-width: 639px) 244px, (max-width: 1024px) 266px, 304px';
            }
            img.alt = copy.title;
            img.width = 640;
            img.height = 360;
            img.loading = 'lazy';
            img.decoding = 'async';
            img.draggable = false;
            img.addEventListener('error', () => {
                preview.classList.add('has-fallback');
                img.remove();
            });
            preview.appendChild(img);
        } else {
            preview.classList.add('has-fallback');
        }

        return preview;
    };

    const renderCards = () => {
        const lang = safeLang();
        const ui = UI_COPY[lang];
        const total = filteredProjects.length;

        carousel.setAttribute('data-ring-count', String(total));
        stage.setAttribute('data-ring-count', String(total));
        stage.setAttribute('aria-label', ui.stageAria);

        const fragment = document.createDocumentFragment();

        // Fire radiale de date (ancorate în același container 3D ca cardurile -> se rotesc 1:1 cu site-urile, inclusiv la 1 proiect)
        filteredProjects.forEach((project, idx) => {
            const spoke = document.createElement('div');
            spoke.className = 'ring-spoke';
            spoke.setAttribute('data-ring-slot', String(idx));
            spoke.setAttribute('data-project', project.key);
            spoke.setAttribute('aria-hidden', 'true');

            const ribbon = document.createElement('span');
            ribbon.className = 'ring-spoke-ribbon';
            const nodeAnchor = document.createElement('span');
            nodeAnchor.className = 'ring-spoke-node';
            const packet1 = document.createElement('span');
            packet1.className = 'ring-spoke-packet ring-spoke-packet-1';
            const packet2 = document.createElement('span');
            packet2.className = 'ring-spoke-packet ring-spoke-packet-2';

            spoke.append(ribbon, nodeAnchor, packet1, packet2);
            fragment.appendChild(spoke);
        });

        filteredProjects.forEach((project, idx) => {
            const copy = project[lang] || project.ro;
            const card = document.createElement('article');
            card.className = 'ring-card';
            card.setAttribute('data-ring-slot', String(idx));
            card.setAttribute('data-project', project.key);
            card.setAttribute('data-category', project.category);
            card.setAttribute('tabindex', '0');
            card.setAttribute('role', 'button');

            const preview = createPreviewElement(project, lang);

            const body = document.createElement('div');
            body.className = 'ring-card-body';

            const cat = document.createElement('span');
            cat.className = 'ring-card-cat';
            cat.textContent = copy.tag;

            const title = document.createElement('h3');
            title.className = 'ring-card-title';
            title.textContent = copy.title;

            const chips = document.createElement('div');
            chips.className = 'ring-card-chips';
            copy.tags.slice(0, 2).forEach((tagText) => {
                const chip = document.createElement('span');
                chip.className = 'ring-card-chip';
                chip.textContent = tagText;
                chips.appendChild(chip);
            });

            body.append(cat, title, chips);
            card.append(preview, body);
            // WCAG 2.5.3: numele accesibil conține textul vizibil al cardului (host, badge, titlu, etichete), urmat de acțiune.
            // Spații între frații flex (nu se randează): textul vizibil are cuvinte separate și pentru cititoare de ecran și pentru axe.
            [card, ...card.querySelectorAll('.ring-card-preview, .ring-chrome, .ring-mockup-canvas, .ring-card-body, .ring-card-chips')].forEach((box) => {
                Array.from(box.children).forEach((child) => child.after(document.createTextNode(' ')));
            });
            const visibleText = (card.textContent || '').replace(/\s+/g, ' ').trim();
            card.setAttribute('aria-label', `${visibleText} — ${ui.detailsBtn}`);

            const activateCard = () => {
                if (Date.now() < suppressClickUntil) return;
                if (filteredProjects.length <= 1) {
                    onOpenProject(project.key);
                    return;
                }
                if (currentCamera === 'top') {
                    currentCamera = 'panorama';
                    syncCameraUi();
                    goToIndex(idx, true);
                    return;
                }
                if (idx === activeIndex) {
                    onOpenProject(project.key);
                } else {
                    goToIndex(idx);
                }
            };

            card.addEventListener('click', activateCard);
            card.addEventListener('keydown', (e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    activateCard();
                }
            });

            fragment.appendChild(card);
        });

        carousel.replaceChildren(fragment);

        if (dotsContainer) {
            const dotsFrag = document.createDocumentFragment();
            filteredProjects.forEach((project, idx) => {
                const copy = project[lang] || project.ro;
                const dot = document.createElement('button');
                dot.type = 'button';
                dot.className = 'ring-dot';
                dot.setAttribute('role', 'tab');
                dot.setAttribute('aria-label', `${ui.dotPrefix}: ${copy.title}`);
                dot.addEventListener('click', () => goToIndex(idx));
                dotsFrag.appendChild(dot);
            });
            dotsContainer.replaceChildren(dotsFrag);
        }

        if (prevBtn) prevBtn.setAttribute('aria-label', ui.prevAria);
        if (nextBtn) nextBtn.setAttribute('aria-label', ui.nextAria);

        currentAngleDeg = -(activeIndex * (360 / Math.max(total, 1)));
        pendulumPhase = 0;
        applyCarouselRotation(currentAngleDeg, currentAngleDeg, true);
        syncActiveCardHud();
        syncCameraUi();
    };

    /**
     * Rotește inelul pe calea cea mai scurtă către indexul țintă (aliniat exact la slot).
     * @param {number} targetIndex
     * @param {boolean} [forceSnap]
     */
    const goToIndex = (targetIndex, forceSnap = false) => {
        const total = filteredProjects.length;
        if (total <= 1) return;
        const normalized = ((targetIndex % total) + total) % total;
        const stepDeg = 360 / total;
        const currentNearest = nearestIndexForAngle(currentAngleDeg);
        const deltaSteps = shortestRingStepDelta(currentNearest, normalized, total);
        const snappedBase = Math.round(currentAngleDeg / stepDeg) * stepDeg;
        const toDeg = snappedBase - deltaSteps * stepDeg;

        if (!forceSnap && normalized === activeIndex && Math.abs(toDeg - currentAngleDeg) < 0.05) return;

        const fromDeg = currentAngleDeg;
        activeIndex = normalized;
        currentAngleDeg = toDeg;
        applyCarouselRotation(fromDeg, toDeg, false);
        syncActiveCardHud();
        mascot?.pulseReaction();
    };

    const stepBy = (delta) => {
        const total = filteredProjects.length;
        if (total <= 1) return;
        const stepDeg = 360 / total;
        const snappedBase = Math.round(currentAngleDeg / stepDeg) * stepDeg;
        const fromDeg = currentAngleDeg;
        const toDeg = snappedBase - delta * stepDeg;
        activeIndex = ((nearestIndexForAngle(snappedBase) + delta) % total + total) % total;
        currentAngleDeg = toDeg;
        applyCarouselRotation(fromDeg, toDeg, false);
        syncActiveCardHud();
        mascot?.pulseReaction();
    };

    // Auto-orbit lent (sau pendulare ușoară ±15° la 1 proiect) în Vedere de sus (oprit la hover/focus/drag/reduced-motion/hidden)
    let autoOrbitRaf = 0;
    let lastOrbitTime = 0;
    let pendulumPhase = 0;

    const shouldAutoOrbit = () => (
        ringInitialized &&
        currentView === 'ring' &&
        currentCamera === 'top' &&
        filteredProjects.length >= 1 &&
        !isHoveringStage &&
        !isFocusWithinStage &&
        !isDragging &&
        !document.hidden &&
        !prefersReducedMotion()
    );

    const orbitTick = (ts) => {
        autoOrbitRaf = 0;
        if (!shouldAutoOrbit()) {
            lastOrbitTime = 0;
            return;
        }
        if (lastOrbitTime > 0) {
            const dtSec = Math.min((ts - lastOrbitTime) / 1000, 0.08);
            if (filteredProjects.length === 1) {
                pendulumPhase += dtSec * 0.9;
                currentAngleDeg = Math.sin(pendulumPhase) * 15;
                applyCarouselRotation(currentAngleDeg, currentAngleDeg, true);
            } else {
                currentAngleDeg -= dtSec * 6.0;
                applyCarouselRotation(currentAngleDeg, currentAngleDeg, true);
                const nextIdx = nearestIndexForAngle(currentAngleDeg);
                if (nextIdx !== activeIndex) {
                    activeIndex = nextIdx;
                    syncActiveCardHud();
                }
            }
        }
        lastOrbitTime = ts;
        autoOrbitRaf = window.requestAnimationFrame(orbitTick);
    };

    function updateAutoOrbitState() {
        if (shouldAutoOrbit()) {
            if (!autoOrbitRaf) {
                lastOrbitTime = 0;
                autoOrbitRaf = window.requestAnimationFrame(orbitTick);
            }
        } else if (autoOrbitRaf) {
            window.cancelAnimationFrame(autoOrbitRaf);
            autoOrbitRaf = 0;
            lastOrbitTime = 0;
        }
    }

    // Controale View Switcher
    viewRingBtn?.addEventListener('click', () => {
        currentView = 'ring';
        syncViewUi();
    });
    viewCardsBtn?.addEventListener('click', () => {
        currentView = 'cards';
        syncViewUi();
    });

    // Camera Switcher (Vedere de sus <-> Panoramă 3D)
    cameraTopBtn?.addEventListener('click', () => {
        if (currentCamera === 'top') return;
        currentCamera = 'top';
        syncCameraUi();
    });
    cameraPanoramaBtn?.addEventListener('click', () => {
        if (currentCamera === 'panorama') return;
        currentCamera = 'panorama';
        syncCameraUi();
        if (filteredProjects.length === 1) {
            const fromDeg = currentAngleDeg;
            currentAngleDeg = 0;
            pendulumPhase = 0;
            applyCarouselRotation(fromDeg, 0, false);
        } else {
            goToIndex(nearestIndexForAngle(currentAngleDeg), true);
        }
    });

    // Prev / Next
    prevBtn?.addEventListener('click', () => stepBy(-1));
    nextBtn?.addEventListener('click', () => stepBy(1));

    // Active HUD Details button
    activeDetailsBtn?.addEventListener('click', () => {
        const project = filteredProjects[activeIndex];
        if (project) onOpenProject(project.key);
    });

    // Keyboard navigation on stage
    stage.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowLeft') {
            e.preventDefault();
            stepBy(-1);
        } else if (e.key === 'ArrowRight') {
            e.preventDefault();
            stepBy(1);
        } else if (e.key === 'Home') {
            e.preventDefault();
            goToIndex(0);
        } else if (e.key === 'End') {
            e.preventDefault();
            goToIndex(filteredProjects.length - 1);
        }
    });

    // Hover & focus guards pentru auto-orbit
    stage.addEventListener('mouseenter', () => {
        isHoveringStage = true;
        updateAutoOrbitState();
    });
    stage.addEventListener('mouseleave', () => {
        isHoveringStage = false;
        updateAutoOrbitState();
    });
    stage.addEventListener('focusin', () => {
        isFocusWithinStage = true;
        updateAutoOrbitState();
    });
    stage.addEventListener('focusout', () => {
        isFocusWithinStage = false;
        updateAutoOrbitState();
    });
    // Când cursorul iese complet din caseta galeriei (#ringGalleryWrap), revine în Vedere de sus (exceptând când modalul e deschis)
    wrap.addEventListener('mouseleave', () => {
        if (!ringInitialized || currentView !== 'ring' || isDragging) return;
        if (document.body.classList.contains('modal-open')) return;
        if (currentCamera !== 'top') {
            currentCamera = 'top';
            syncCameraUi();
        }
    });
    document.addEventListener('visibilitychange', updateAutoOrbitState);

    // Drag continuu 1:1 + calcul de viteză & snap elastic la eliberare
    let pointerId = null;
    let pointerStartX = 0;
    let pointerStartY = 0;
    let dragStartAngle = 0;
    let lastPointerX = 0;
    let lastPointerTime = 0;
    let velocityDegPerMs = 0;

    stage.addEventListener('pointerdown', (e) => {
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        if (filteredProjects.length <= 1) return;
        pointerId = e.pointerId;
        pointerStartX = e.clientX;
        pointerStartY = e.clientY;
        dragStartAngle = currentAngleDeg;
        lastPointerX = e.clientX;
        lastPointerTime = performance.now();
        velocityDegPerMs = 0;
        isDragging = false;
    });

    stage.addEventListener('pointermove', (e) => {
        if (pointerId === null || e.pointerId !== pointerId) return;
        const dx = e.clientX - pointerStartX;
        const dy = e.clientY - pointerStartY;

        if (!isDragging) {
            if (Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy) * 1.15) {
                isDragging = true;
                stage.classList.add('is-dragging');
                updateAutoOrbitState();
                try { stage.setPointerCapture(e.pointerId); } catch (_err) { /* ignore */ }
            } else {
                return;
            }
        }

        const now = performance.now();
        const dt = Math.max(now - lastPointerTime, 1);
        const deltaX = e.clientX - lastPointerX;
        const sensitivity = 0.18;
        velocityDegPerMs = (deltaX * sensitivity) / dt;
        lastPointerX = e.clientX;
        lastPointerTime = now;

        currentAngleDeg = dragStartAngle + dx * sensitivity;
        applyCarouselRotation(currentAngleDeg, currentAngleDeg, true);

        const nextIdx = nearestIndexForAngle(currentAngleDeg);
        if (nextIdx !== activeIndex) {
            activeIndex = nextIdx;
            syncActiveCardHud();
        }
    });

    const finishDrag = (e) => {
        if (pointerId === null || (e && e.pointerId !== pointerId)) return;
        const wasDragging = isDragging;
        pointerId = null;
        isDragging = false;
        stage.classList.remove('is-dragging');

        if (wasDragging) {
            suppressClickUntil = Date.now() + 260;
            const total = filteredProjects.length;
            const stepDeg = 360 / Math.max(total, 1);
            // Proiectăm inerția din viteza flick-ului (max ±1.2 carduri, decelerare fluidă stil Apple)
            const inertiaDeg = Math.max(-stepDeg * 1.2, Math.min(stepDeg * 1.2, velocityDegPerMs * 130));
            const projectedAngle = currentAngleDeg + inertiaDeg;
            const targetSlot = Math.round(projectedAngle / stepDeg);
            const targetAngle = targetSlot * stepDeg;
            const targetIdx = (((-targetSlot) % total) + total) % total;

            const fromDeg = currentAngleDeg;
            activeIndex = targetIdx;
            currentAngleDeg = targetAngle;
            applyCarouselRotation(fromDeg, targetAngle, false);
            syncActiveCardHud();
            mascot?.pulseReaction();
        }
        updateAutoOrbitState();
    };

    stage.addEventListener('pointerup', finishDrag);
    stage.addEventListener('pointercancel', finishDrag);

    // Horizontal trackpad wheel swipe (nu blochează scroll-ul vertical al paginii)
    let lastWheelStepAt = 0;
    stage.addEventListener('wheel', (e) => {
        if (Math.abs(e.deltaX) > Math.abs(e.deltaY) * 1.3 && Math.abs(e.deltaX) >= 18) {
            e.preventDefault();
            const now = Date.now();
            if (now - lastWheelStepAt < 480) return;
            lastWheelStepAt = now;
            stepBy(e.deltaX > 0 ? 1 : -1);
        }
    }, { passive: false });

    // Lazy-init pe mobil (<640px) și reduced-motion: zero noduri DOM / timere până la activarea Inelului 3D
    function ensureRingInitialized() {
        if (ringInitialized) return;
        ringInitialized = true;

        if (mascotMount && !mascot) {
            mascot = initRingMascot({
                mount: mascotMount,
                trackArea: wrap,
                reducedMotion: prefersReducedMotion
            });
        }

        renderCards();
    }

    // API public pentru filtrare, i18n și deep-link
    const setFilter = (category) => {
        currentFilter = category || 'all';
        filteredProjects = currentFilter === 'all'
            ? [...PROJECTS]
            : PROJECTS.filter((p) => p.category === currentFilter);
        if (filteredProjects.length === 0) filteredProjects = [...PROJECTS];
        activeIndex = 0;
        if (ringInitialized) {
            renderCards();
            mascot?.pulseReaction();
        }
    };

    const updateLanguage = (lang) => {
        currentLang = lang === 'en' ? 'en' : 'ro';
        if (ringInitialized) renderCards();
    };

    /**
     * Rotește inelul pe proiectul cerut (ex. din ?proiect=<slug>).
     * @param {string} projectKey
     */
    const focusProjectByKey = (projectKey) => {
        if (!ringInitialized) return;
        let idx = filteredProjects.findIndex((p) => p.key === projectKey);
        if (idx < 0 && currentFilter !== 'all') {
            setFilter('all');
            idx = filteredProjects.findIndex((p) => p.key === projectKey);
        }
        if (idx >= 0) {
            currentCamera = 'panorama';
            syncCameraUi();
            goToIndex(idx, true);
        }
    };

    // Inițializare (pe mobil <640px sau reduced-motion, inelul rămâne lazy până la click pe „Inel 3D”)
    syncViewUi();

    return {
        setFilter,
        updateLanguage,
        goToIndex,
        focusProjectByKey,
        setView: (/** @type {'ring' | 'cards'} */ view) => {
            currentView = view === 'cards' ? 'cards' : 'ring';
            syncViewUi();
        }
    };
}
