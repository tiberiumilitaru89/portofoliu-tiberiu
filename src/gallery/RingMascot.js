// @ts-check
/**
 * RingMascot — Ansamblul central 3D al inelului de proiecte:
 *   - Jos (pe planul firelor radiale): Atomul central (Orbital Core cu inele giroscopice)
 *   - Mijloc: Fascicul vertical de date (impulsuri luminoase din Atom spre roboțel)
 *   - Sus: Cyber-Bot minimalist (vizor lucios + ochi LED cyan care urmăresc cursorul la 60fps)
 * Strict CSP: zero HTML brut, zero atribute sau mutații inline de stil.
 */

const SVG_NS = 'http://www.w3.org/2000/svg';

/**
 * Creează un element SVG cu atribute date.
 * @param {string} tag
 * @param {Record<string, string | number>} [attrs]
 * @returns {SVGElement}
 */
function svgEl(tag, attrs = {}) {
    const el = document.createElementNS(SVG_NS, tag);
    for (const [key, val] of Object.entries(attrs)) {
        el.setAttribute(key, String(val));
    }
    return el;
}

/**
 * Limitează o valoare în intervalul [min, max].
 * @param {number} value
 * @param {number} min
 * @param {number} max
 * @returns {number}
 */
export function clampAxis(value, min, max) {
    return Math.max(min, Math.min(max, value));
}

/**
 * Construiește SVG-ul Atomului central (baza în care converg firele radiale de la site-uri).
 */
function buildAtomBaseSvg() {
    const svg = svgEl('svg', {
        viewBox: '0 0 160 160',
        class: 'ring-atom-svg',
        'aria-hidden': 'true',
        focusable: 'false'
    });

    const defs = svgEl('defs');

    const atomAura = svgEl('radialGradient', { id: 'raAura', cx: '50%', cy: '50%', r: '50%' });
    atomAura.append(
        svgEl('stop', { offset: '0%', 'stop-color': '#00f0ff', 'stop-opacity': '0.45' }),
        svgEl('stop', { offset: '55%', 'stop-color': '#8b5cf6', 'stop-opacity': '0.18' }),
        svgEl('stop', { offset: '100%', 'stop-color': '#030712', 'stop-opacity': '0' })
    );

    const coreGrad = svgEl('radialGradient', { id: 'raCore', cx: '38%', cy: '32%', r: '65%' });
    coreGrad.append(
        svgEl('stop', { offset: '0%', 'stop-color': '#e0faff' }),
        svgEl('stop', { offset: '38%', 'stop-color': '#00f0ff' }),
        svgEl('stop', { offset: '78%', 'stop-color': '#0284c7' }),
        svgEl('stop', { offset: '100%', 'stop-color': '#6d28d9' })
    );

    defs.append(atomAura, coreGrad);
    svg.appendChild(defs);

    svg.appendChild(svgEl('circle', { cx: 80, cy: 80, r: 74, fill: 'url(#raAura)', class: 'rm-aura' }));

    // 3 orbite atomice giroscopice
    const orb1 = svgEl('ellipse', { cx: 80, cy: 80, rx: 64, ry: 22, fill: 'none', stroke: '#00f0ff', 'stroke-opacity': '0.72', 'stroke-width': '1.8', class: 'ra-orbit ra-orbit-1' });
    const orb2 = svgEl('ellipse', { cx: 80, cy: 80, rx: 64, ry: 22, fill: 'none', stroke: '#8b5cf6', 'stroke-opacity': '0.68', 'stroke-width': '1.6', 'stroke-dasharray': '9 6', class: 'ra-orbit ra-orbit-2' });
    const orb3 = svgEl('ellipse', { cx: 80, cy: 80, rx: 52, ry: 18, fill: 'none', stroke: '#38bdf8', 'stroke-opacity': '0.55', 'stroke-width': '1.3', class: 'ra-orbit ra-orbit-3' });

    // Inel hub exterior (punct de joncțiune pentru fire)
    const hubRing = svgEl('circle', { cx: 80, cy: 80, r: 28, fill: '#050b18', stroke: '#00f0ff', 'stroke-opacity': '0.65', 'stroke-width': '1.6' });
    const hubDash = svgEl('circle', { cx: 80, cy: 80, r: 22, fill: 'none', stroke: '#8b5cf6', 'stroke-opacity': '0.55', 'stroke-width': '1.2', 'stroke-dasharray': '4 4', class: 'ra-reticle' });

    // Nucleu energetic central
    const nucleus = svgEl('circle', { cx: 80, cy: 80, r: 14, fill: 'url(#raCore)', class: 'ra-nucleus' });
    const glint = svgEl('circle', { cx: 76, cy: 75, r: 3.5, fill: '#ffffff', opacity: '0.88' });

    svg.append(orb1, orb2, orb3, hubRing, hubDash, nucleus, glint);
    return svg;
}

/**
 * Construiește SVG-ul Cyber-Bot-ului (Varianta A) conectat deasupra Atomului.
 */
function buildCyberBotSvg() {
    const svg = svgEl('svg', {
        viewBox: '0 0 180 192',
        class: 'ring-mascot-svg',
        'aria-hidden': 'true',
        focusable: 'false'
    });

    const defs = svgEl('defs');

    const auraGrad = svgEl('radialGradient', { id: 'cbAura', cx: '50%', cy: '46%', r: '50%' });
    auraGrad.append(
        svgEl('stop', { offset: '0%', 'stop-color': '#00f0ff', 'stop-opacity': '0.28' }),
        svgEl('stop', { offset: '55%', 'stop-color': '#8b5cf6', 'stop-opacity': '0.12' }),
        svgEl('stop', { offset: '100%', 'stop-color': '#030712', 'stop-opacity': '0' })
    );

    const shellGrad = svgEl('linearGradient', { id: 'cbShell', x1: '18%', y1: '6%', x2: '84%', y2: '94%' });
    shellGrad.append(
        svgEl('stop', { offset: '0%', 'stop-color': '#e2e8f0' }),
        svgEl('stop', { offset: '38%', 'stop-color': '#94a3b8' }),
        svgEl('stop', { offset: '78%', 'stop-color': '#334155' }),
        svgEl('stop', { offset: '100%', 'stop-color': '#0f172a' })
    );

    const visorGrad = svgEl('linearGradient', { id: 'cbVisor', x1: '0%', y1: '0%', x2: '100%', y2: '100%' });
    visorGrad.append(
        svgEl('stop', { offset: '0%', 'stop-color': '#020617' }),
        svgEl('stop', { offset: '60%', 'stop-color': '#0b1224' }),
        svgEl('stop', { offset: '100%', 'stop-color': '#172554' })
    );

    const rimGrad = svgEl('linearGradient', { id: 'cbRim', x1: '0%', y1: '0%', x2: '100%', y2: '100%' });
    rimGrad.append(
        svgEl('stop', { offset: '0%', 'stop-color': '#00f0ff' }),
        svgEl('stop', { offset: '100%', 'stop-color': '#8b5cf6' })
    );

    const eyeGlow = svgEl('radialGradient', { id: 'cbEyeGlow', cx: '50%', cy: '50%', r: '50%' });
    eyeGlow.append(
        svgEl('stop', { offset: '0%', 'stop-color': '#e0faff' }),
        svgEl('stop', { offset: '55%', 'stop-color': '#00f0ff' }),
        svgEl('stop', { offset: '100%', 'stop-color': '#0284c7' })
    );

    const bodyGrad = svgEl('linearGradient', { id: 'cbBody', x1: '20%', y1: '0%', x2: '80%', y2: '100%' });
    bodyGrad.append(
        svgEl('stop', { offset: '0%', 'stop-color': '#cbd5e1' }),
        svgEl('stop', { offset: '55%', 'stop-color': '#475569' }),
        svgEl('stop', { offset: '100%', 'stop-color': '#0f172a' })
    );

    defs.append(auraGrad, shellGrad, visorGrad, rimGrad, eyeGlow, bodyGrad);
    svg.appendChild(defs);

    svg.appendChild(svgEl('circle', { cx: 90, cy: 88, r: 74, fill: 'url(#cbAura)', class: 'rm-aura' }));

    // Mini corp flotant cu port de conectare la fasciculul Atomului
    const bodyGroup = svgEl('g', { class: 'cb-body' });
    const torso = svgEl('path', {
        d: 'M62 132 C64 122, 116 122, 118 132 C122 152, 108 172, 90 174 C72 172, 58 152, 62 132 Z',
        fill: 'url(#cbBody)',
        stroke: 'url(#cbRim)',
        'stroke-opacity': '0.6',
        'stroke-width': '1.5'
    });
    const chestRing = svgEl('ellipse', {
        cx: 90,
        cy: 146,
        rx: 13,
        ry: 5.5,
        fill: '#020617',
        stroke: '#00f0ff',
        'stroke-width': '1.3'
    });
    const chestCore = svgEl('circle', { cx: 90, cy: 146, r: 3, fill: '#00f0ff', class: 'cb-chest-core' });
    // Conector inferior spre fasciculul de date al Atomului
    const dockPort = svgEl('rect', { x: 83, y: 171, width: 14, height: 6, rx: 3, fill: '#00f0ff', opacity: '0.85' });
    bodyGroup.append(torso, chestRing, chestCore, dockPort);
    svg.appendChild(bodyGroup);

    // Cap flotant neted
    const headGroup = svgEl('g', { class: 'cb-head', transform: 'translate(0, 0)' });

    const podL = svgEl('rect', { x: 26, y: 60, width: 12, height: 30, rx: 6, fill: '#334155', stroke: '#00f0ff', 'stroke-opacity': '0.55', 'stroke-width': '1.2' });
    const podR = svgEl('rect', { x: 142, y: 60, width: 12, height: 30, rx: 6, fill: '#334155', stroke: '#8b5cf6', 'stroke-opacity': '0.55', 'stroke-width': '1.2' });

    const helmet = svgEl('rect', {
        x: 34,
        y: 28,
        width: 112,
        height: 88,
        rx: 42,
        fill: 'url(#cbShell)',
        stroke: 'url(#cbRim)',
        'stroke-width': '1.8'
    });

    const topHighlight = svgEl('ellipse', { cx: 82, cy: 39, rx: 30, ry: 6.5, fill: '#ffffff', opacity: '0.45' });

    const visor = svgEl('rect', {
        x: 45,
        y: 46,
        width: 90,
        height: 54,
        rx: 25,
        fill: 'url(#cbVisor)',
        stroke: '#38bdf8',
        'stroke-opacity': '0.45',
        'stroke-width': '1.3'
    });

    const visorGlare = svgEl('path', { d: 'M58 50 L78 50 L62 94 L52 88 Z', fill: '#ffffff', opacity: '0.07' });

    // Ochi LED cyan mobili
    const eyesTrack = svgEl('g', { class: 'cb-eyes-track', transform: 'translate(0, 0)' });

    const normalEyes = svgEl('g', { class: 'cb-eyes-normal' });
    const eyeL = svgEl('rect', { x: 64, y: 63, width: 17, height: 22, rx: 8.5, fill: 'url(#cbEyeGlow)', class: 'cb-eye-led' });
    const eyeR = svgEl('rect', { x: 99, y: 63, width: 17, height: 22, rx: 8.5, fill: 'url(#cbEyeGlow)', class: 'cb-eye-led' });
    const sparkL = svgEl('circle', { cx: 70, cy: 69, r: 2.3, fill: '#ffffff', opacity: '0.9' });
    const sparkR = svgEl('circle', { cx: 105, cy: 69, r: 2.3, fill: '#ffffff', opacity: '0.9' });
    normalEyes.append(eyeL, eyeR, sparkL, sparkR);

    const happyEyes = svgEl('g', { class: 'cb-eyes-happy' });
    const arcL = svgEl('path', { d: 'M64 77 Q72.5 64 81 77', fill: 'none', stroke: '#00f0ff', 'stroke-width': '4.2', 'stroke-linecap': 'round' });
    const arcR = svgEl('path', { d: 'M99 77 Q107.5 64 116 77', fill: 'none', stroke: '#00f0ff', 'stroke-width': '4.2', 'stroke-linecap': 'round' });
    happyEyes.append(arcL, arcR);

    eyesTrack.append(normalEyes, happyEyes);
    headGroup.append(podL, podR, helmet, topHighlight, visor, visorGlare, eyesTrack);
    svg.appendChild(headGroup);

    return {
        svg,
        applyGaze: (nx, ny) => {
            const ex = +(nx * 7.5).toFixed(2);
            const ey = +(ny * 5.2).toFixed(2);
            eyesTrack.setAttribute('transform', `translate(${ex}, ${ey})`);
            const hx = +(nx * 3.2).toFixed(2);
            const hy = +(ny * 2.4).toFixed(2);
            const rot = +(nx * 4.0).toFixed(2);
            headGroup.setAttribute('transform', `translate(${hx}, ${hy}) rotate(${rot} 90 74)`);
        }
    };
}

/**
 * Montează ansamblul Atom + Fascicul de date + Cyber-Bot în centrul inelului 3D.
 * @param {{
 *   mount: HTMLElement,
 *   trackArea: HTMLElement,
 *   reducedMotion: () => boolean
 * }} options
 */
export function initRingMascot({ mount, trackArea, reducedMotion }) {
    // 1. Baza Atomului (aliniată pe planul firelor radiale)
    const atomBase = document.createElement('div');
    atomBase.className = 'ring-atom-base';
    atomBase.appendChild(buildAtomBaseSvg());

    // 2. Fascicul vertical de date (Atom -> Roboțel)
    const conduit = document.createElement('div');
    conduit.className = 'ring-atom-conduit';
    for (let i = 1; i <= 3; i += 1) {
        const pulse = document.createElement('span');
        pulse.className = `ring-conduit-packet ring-conduit-packet-${i}`;
        conduit.appendChild(pulse);
    }

    // 3. Cyber-Bot flotant deasupra Atomului (wrapper interior pentru float 100% GPU compositor)
    const figure = document.createElement('div');
    figure.className = 'ring-mascot-figure';
    const bobWrap = document.createElement('div');
    bobWrap.className = 'ring-mascot-bob';
    const botRig = buildCyberBotSvg();
    bobWrap.appendChild(botRig.svg);
    figure.appendChild(bobWrap);

    mount.replaceChildren(atomBase, conduit, figure);

    // Tracking lin 60fps
    let targetX = 0;
    let targetY = 0;
    let curX = 0;
    let curY = 0;
    let rafId = 0;
    /** @type {Animation | null} */
    let tiltAnim = null;

    const applyGaze = (nx, ny) => {
        botRig.applyGaze(nx, ny);
        if (typeof figure.animate === 'function' && !reducedMotion()) {
            const ry = +(nx * 20).toFixed(2);
            const rx = +(-ny * 12).toFixed(2);
            if (tiltAnim) {
                try { tiltAnim.cancel(); } catch (_err) { /* ignore */ }
            }
            tiltAnim = figure.animate(
                [{ transform: `rotateY(${ry}deg) rotateX(${rx}deg)` }],
                { duration: 0, fill: 'forwards' }
            );
        }
    };

    const tick = () => {
        rafId = 0;
        if (document.hidden || reducedMotion()) return;

        curX += (targetX - curX) * 0.14;
        curY += (targetY - curY) * 0.14;
        applyGaze(curX, curY);

        if (Math.abs(targetX - curX) > 0.005 || Math.abs(targetY - curY) > 0.005) {
            rafId = window.requestAnimationFrame(tick);
        }
    };

    const scheduleTick = () => {
        if (!rafId && !reducedMotion() && !document.hidden) {
            rafId = window.requestAnimationFrame(tick);
        }
    };

    const handlePointerMove = (e) => {
        if (reducedMotion()) return;
        const rect = figure.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        const areaRect = trackArea.getBoundingClientRect();
        const halfW = Math.max(areaRect.width / 2, 200);
        const halfH = Math.max(areaRect.height / 2, 180);

        targetX = clampAxis((e.clientX - cx) / halfW, -1, 1);
        targetY = clampAxis((e.clientY - cy) / halfH, -1, 1);
        scheduleTick();
    };

    const handlePointerLeave = () => {
        targetX = 0;
        targetY = 0;
        scheduleTick();
    };

    trackArea.addEventListener('pointermove', handlePointerMove, { passive: true });
    trackArea.addEventListener('pointerleave', handlePointerLeave, { passive: true });

    // Clipire naturală periodică
    let blinkTimer = 0;
    const scheduleBlink = () => {
        if (reducedMotion()) return;
        const delay = 3600 + (Date.now() % 1800);
        blinkTimer = window.setTimeout(() => {
            if (!document.hidden && !reducedMotion()) {
                mount.classList.add('is-blinking');
                window.setTimeout(() => mount.classList.remove('is-blinking'), 150);
            }
            scheduleBlink();
        }, delay);
    };
    scheduleBlink();

    let happyTimer = 0;
    const pulseReaction = () => {
        if (reducedMotion()) return;
        mount.classList.remove('is-pulsing');
        void mount.offsetWidth;
        mount.classList.add('is-pulsing');
        mount.classList.add('is-happy');
        if (happyTimer) window.clearTimeout(happyTimer);
        happyTimer = window.setTimeout(() => mount.classList.remove('is-happy'), 680);
    };

    return {
        pulseReaction,
        destroy: () => {
            if (rafId) window.cancelAnimationFrame(rafId);
            if (blinkTimer) window.clearTimeout(blinkTimer);
            if (happyTimer) window.clearTimeout(happyTimer);
            trackArea.removeEventListener('pointermove', handlePointerMove);
            trackArea.removeEventListener('pointerleave', handlePointerLeave);
        }
    };
}
