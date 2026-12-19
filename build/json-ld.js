// @ts-check
/**
 * Date structurate (schema.org) pe limbă. Pagina RO (/) și pagina EN (/en) primesc același graf, tradus.
 * Fără Product/aggregateRating (nu există evaluări verificabile).
 */
import { LANGUAGE_PATHS, SITE_ORIGIN, translations } from '../src/data/i18n.js';
import { CONTACT, DECLARED_STACK } from '../src/data/site-facts.js';

/** @param {string} value */
const stripTags = (value) => value.replace(/<[^>]*>/g, '');

/**
 * Serviciile oferite = secțiunea Servicii (s1..s5): aceleași titluri și descrieri ca pe pagină.
 * @param {'ro' | 'en'} lang
 * @returns {Array<[string, string]>}
 */
function serviceOffers(lang) {
    return [1, 2, 3, 4, 5].map((n) => [stripTags(translations[lang][`s${n}_title`]), stripTags(translations[lang][`s${n}_desc`])]);
}

const COPY = {
    ro: {
        siteName: 'Militaru Tiberiu Nicolae | Dezvoltator full-stack și consultant IT',
        jobTitle: 'Dezvoltator full-stack și consultant IT',
        personDescription: 'Dezvoltator full-stack și consultant IT: aplicații web, MVP-uri și platforme SaaS, CRM-uri, baze de date SQL, automatizări și sisteme AI personalizate.',
        serviceName: 'Militaru Tiberiu Nicolae - dezvoltator full-stack și consultant IT',
        catalogName: 'Servicii IT și dezvoltare software',
        country: 'România'
    },
    en: {
        siteName: 'Militaru Tiberiu Nicolae | Full-stack developer and IT consultant',
        jobTitle: 'Full-stack developer and IT consultant',
        personDescription: 'Full-stack developer and IT consultant: web applications, MVPs and SaaS platforms, CRMs, SQL databases, automation and custom AI systems.',
        serviceName: 'Militaru Tiberiu Nicolae - full-stack developer and IT consultant',
        catalogName: 'IT and software development services',
        country: 'Romania'
    }
};

const PERSON_ID = `${SITE_ORIGIN}/#person`;

/**
 * @param {'ro' | 'en'} lang
 * @returns {object}
 */
export function buildJsonLd(lang) {
    const copy = COPY[lang];
    const offers = serviceOffers(lang);
    const pageUrl = `${SITE_ORIGIN}${LANGUAGE_PATHS[lang]}`;
    const address = { '@type': 'PostalAddress', addressLocality: 'Ploiești', addressRegion: 'Prahova', addressCountry: 'RO' };
    return {
        '@context': 'https://schema.org',
        '@graph': [
            {
                '@type': 'WebSite',
                '@id': `${SITE_ORIGIN}/#website`,
                url: `${SITE_ORIGIN}/`,
                name: copy.siteName,
                inLanguage: ['ro-RO', 'en'],
                publisher: { '@id': PERSON_ID }
            },
            {
                '@type': 'WebPage',
                '@id': `${pageUrl}#webpage`,
                url: pageUrl,
                name: copy.siteName,
                inLanguage: lang === 'ro' ? 'ro-RO' : 'en',
                isPartOf: { '@id': `${SITE_ORIGIN}/#website` },
                about: { '@id': PERSON_ID }
            },
            {
                '@type': 'Person',
                '@id': PERSON_ID,
                name: 'Militaru Tiberiu Nicolae',
                alternateName: ['Tiberiu Militaru', 'Militaru Tiberiu'],
                jobTitle: copy.jobTitle,
                email: CONTACT.email,
                telephone: CONTACT.phoneTel,
                description: copy.personDescription,
                url: SITE_ORIGIN,
                image: `${SITE_ORIGIN}/profile.webp`,
                address,
                sameAs: [CONTACT.linkedinUrl, CONTACT.githubUrl],
                // Serviciile (titlurile din secțiunea Servicii) + stack-ul declarat (prezent în secțiunea Competențe).
                knowsAbout: [...offers.map(([name]) => name), ...DECLARED_STACK]
            },
            {
                '@type': 'ProfessionalService',
                '@id': `${SITE_ORIGIN}/#service`,
                name: copy.serviceName,
                url: SITE_ORIGIN,
                email: CONTACT.email,
                logo: `${SITE_ORIGIN}/favicon.svg`,
                image: `${SITE_ORIGIN}/profile.webp`,
                telephone: CONTACT.phoneTel,
                priceRange: '$$',
                address,
                areaServed: [
                    { '@type': 'City', name: 'Ploiești' },
                    { '@type': 'AdministrativeArea', name: 'Prahova' },
                    { '@type': 'Country', name: copy.country }
                ],
                hasOfferCatalog: {
                    '@type': 'OfferCatalog',
                    name: copy.catalogName,
                    itemListElement: offers.map(([name, description]) => ({
                        '@type': 'Offer',
                        itemOffered: { '@type': 'Service', name, description }
                    }))
                }
            }
        ]
    };
}

/**
 * @param {'ro' | 'en'} lang
 * @returns {string} Blocul <script type="application/ld+json"> (`<` escapat ca să nu poată închide eticheta).
 */
export function renderJsonLdScript(lang) {
    const json = JSON.stringify(buildJsonLd(lang), null, 2).replace(/</g, '\\u003c');
    return `<script type="application/ld+json">\n${json}\n    </script>`;
}
