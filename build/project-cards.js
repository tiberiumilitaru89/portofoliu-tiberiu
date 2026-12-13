// @ts-check
/**
 * Generează cardurile de proiect din sursa unică (src/data/projects.js).
 * Rulează doar la build/dev (Node), nu în browser: pagina livrată conține HTML static în română, apoi
 * `scripts/render-language.js` îl traduce pentru /en din aceleași chei i18n (projN_*).
 */
import { PROJECTS } from '../src/data/projects.js';

/**
 * @param {string} value
 * @returns {string}
 */
export function escapeHtml(value) {
    return value
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

/**
 * @param {import('../src/data/projects.js').Project} project
 * @returns {string}
 */
function renderCard(project) {
    const copy = project.ro;
    const key = project.key;
    const tags = copy.tags
        .map((tag, index) => {
            const perf = index === 0 ? 'tech-tag tech-tag-perf' : 'tech-tag';
            return `                            <span class="${perf}" data-i18n="${key}_tag_${index}">${escapeHtml(tag)}</span>`;
        })
        .join('\n');

    const actions = [
        `                            <button class="btn btn-sm btn-outline-cyan btn-project-modal" data-target="${key}" aria-label="${escapeHtml(copy.detailsAria)}">\n                                <i class="fa-solid fa-circle-info"></i> <span data-i18n="btn_details">Detalii Proiect</span>\n                            </button>`
    ];
    if (project.links.live && !project.hideLiveButton) {
        actions.push(
            `                            <a href="${escapeHtml(project.links.live)}" target="_blank" rel="noopener noreferrer" class="btn btn-sm btn-outline-cyan" title="${escapeHtml(copy.liveTitle ?? 'Live Demo')}">\n                                <i class="fa-solid fa-arrow-up-right-from-square"></i> <span>Live Demo</span>\n                            </a>`
        );
    }
    if (project.links.github) {
        actions.push(
            `                            <a href="${escapeHtml(project.links.github)}" target="_blank" rel="noopener noreferrer" class="btn btn-sm btn-ghost" title="${escapeHtml(copy.githubTitle ?? 'GitHub')}">\n                                <i class="fa-brands fa-github"></i> <span>GitHub</span>\n                            </a>`
        );
    }
    if (project.links.private) {
        actions.push(
            `                            <span class="btn btn-sm btn-ghost btn-private-tag" title="${escapeHtml(copy.privateTitle ?? '')}">\n                                <i class="fa-solid fa-lock"></i> <span data-i18n="${key}_private">${escapeHtml(copy.privateLabel ?? 'Cod Privat')}</span>\n                            </span>`
        );
    }

    const previewBlock = project.previewImage
        ? `                        <button type="button" class="project-card-media project-card-media-btn btn-project-modal" data-target="${key}" aria-label="${escapeHtml(copy.detailsAria)}">
                            <img src="${escapeHtml(project.previewImage)}" alt="${escapeHtml(copy.title)}" width="640" height="360" loading="lazy" decoding="async" class="project-card-thumb">
                            ${project.links.live && !project.hideLiveButton ? '<span class="project-live-pill"><span class="live-dot" aria-hidden="true"></span>LIVE</span>' : ''}
                            <span class="project-media-hover-cta"><i class="fa-solid fa-eye" aria-hidden="true"></i> <span data-i18n="card_view_case">Vezi studiul de caz</span></span>
                        </button>\n`
        : '';

    return `                    <!-- ${key}: ${escapeHtml(copy.title)} -->
                    <div class="project-card" data-project="${key}" data-category="${project.category}" data-tilt>
${previewBlock}                        <div class="project-header">
                            <div class="project-icon-badge">
                                <i class="fa-solid ${project.icon}"></i>
                            </div>
                            <span class="project-category" data-i18n="${key}_tag">${escapeHtml(copy.tag)}</span>
                        </div>
                        <h3 class="project-title" data-i18n="${key}_title">${escapeHtml(copy.title)}</h3>
                        <p class="project-desc" data-i18n="${key}_summary">
                            ${escapeHtml(copy.summary)}
                        </p>
                        <div class="project-tech-tags">
${tags}
                        </div>
                        <div class="project-actions">
${actions.join('\n')}
                        </div>
                    </div>`;
}

/** @returns {string} Markup-ul tuturor cardurilor (în ordinea din projects.js). */
export function renderProjectCards() {
    return PROJECTS.map(renderCard).join('\n\n');
}

/** @returns {number} Numărul de proiecte (pentru contorul filtrului „Toate”). */
export function projectCount() {
    return PROJECTS.length;
}
