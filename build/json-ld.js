// @ts-check
/**
 * Date structurate (schema.org) pe limbă. Pagina RO (/) și pagina EN (/en) primesc același graf, tradus.
 * Fără Product/aggregateRating (nu există evaluări verificabile).
 */
import { LANGUAGE_PATHS, SITE_ORIGIN } from '../src/data/i18n.js';

const COPY = {
    ro: {
        siteName: 'Militaru Tiberiu Nicolae | IT Consultant',
        jobTitle: 'IT Consultant & Full-Stack Solutions',
        personDescription: 'IT Consultant specializat în dezvoltare MVP & platforme SaaS, sisteme CRM personalizate, arhitecturi baze de date SQL și automatizări de procese.',
        serviceName: 'Militaru Tiberiu Nicolae - IT Consultant & Soluții Software',
        catalogName: 'Pachete Servicii IT & Dezvoltare Software',
        country: 'România',
        knowsAbout: [
            'Dezvoltare MVP & SaaS', 'Sisteme CRM Personalizate', 'Arhitectură Baze de Date SQL', 'Optimizare Interogări SQL',
            'Automatizări de Procese', 'Consultanță IT & Mentenanță', 'React.js', 'Next.js', 'TypeScript', 'Node.js', 'PostgreSQL',
            'MySQL', 'MS SQL', 'Supabase', 'Securitate Zero-Trust & Autentificare HMAC', 'Conformitate Fiscală ANAF & Platforme Civice'
        ],
        offers: [
            ['Dezvoltare MVP & Platforme SaaS', 'Dezvoltare completă de la idee la produs funcțional (React.js, Node.js), arhitecturi scalabile și aplicații web performante.'],
            ['Sisteme CRM & Automatizări de Procese', 'Aplicații pe măsură pentru gestiunea comenzilor, sincronizare de date și automatizare fluxuri de lucru.'],
            ['Arhitectură Baze de Date & Optimizare SQL', 'Proiectare scheme relaționale (PostgreSQL, MySQL, MS SQL), optimizare interogări lente și API-uri REST securizate.'],
            ['Consultanță IT, Diagnoză & Mentenanță', 'Consultanță hardware/software, securitate, asistență în achiziții tehnologice și suport operațional dedicat.'],
            ['Platforme Web Civice, Audit Tehnic & Securitate Zero-Trust', 'Dezvoltare platforme digitale Full-Stack (Next.js & Supabase) cu audit securizat, autentificare HMAC-SHA256, conformitate fiscală ANAF și fluxuri comunitare.']
        ]
    },
    en: {
        siteName: 'Militaru Tiberiu Nicolae | IT Consultant',
        jobTitle: 'IT Consultant & Full-Stack Solutions',
        personDescription: 'IT consultant specialised in MVP and SaaS development, custom CRM systems, SQL database architecture and process automation.',
        serviceName: 'Militaru Tiberiu Nicolae - IT Consultant & Software Solutions',
        catalogName: 'IT & Software Development Service Packages',
        country: 'Romania',
        knowsAbout: [
            'MVP & SaaS development', 'Custom CRM systems', 'SQL database architecture', 'SQL query optimisation',
            'Process automation', 'IT consulting & maintenance', 'React.js', 'Next.js', 'TypeScript', 'Node.js', 'PostgreSQL',
            'MySQL', 'MS SQL', 'Supabase', 'Zero-Trust security & HMAC authentication', 'Fiscal compliance (ANAF) & civic platforms'
        ],
        offers: [
            ['MVP & SaaS Platform Development', 'End-to-end development from idea to working product (React.js, Node.js), scalable architectures and high-performance web applications.'],
            ['CRM Systems & Process Automation', 'Tailor-made applications for order management, data synchronisation and workflow automation.'],
            ['Database Architecture & SQL Optimisation', 'Relational schema design (PostgreSQL, MySQL, MS SQL), slow query optimisation and secure REST APIs.'],
            ['IT Consulting, Diagnostics & Maintenance', 'Hardware and software consulting, security, technology purchasing advice and dedicated operational support.'],
            ['Civic Web Platforms, Technical Audit & Zero-Trust Security', 'Full-Stack digital platforms (Next.js & Supabase) with secure audit, HMAC-SHA256 authentication, ANAF fiscal compliance and community workflows.']
        ]
    }
};

const PERSON_ID = `${SITE_ORIGIN}/#person`;

/**
 * @param {'ro' | 'en'} lang
 * @returns {object}
 */
export function buildJsonLd(lang) {
    const copy = COPY[lang];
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
                email: 'contact@tiberiumilitaru.ro',
                telephone: '+40720955119',
                description: copy.personDescription,
                url: SITE_ORIGIN,
                image: `${SITE_ORIGIN}/profile.webp`,
                address,
                sameAs: ['https://www.linkedin.com/in/tiberiu-militaru-nicolae89', 'https://github.com/tiberiumilitaru89'],
                knowsAbout: copy.knowsAbout
            },
            {
                '@type': 'ProfessionalService',
                '@id': `${SITE_ORIGIN}/#service`,
                name: copy.serviceName,
                url: SITE_ORIGIN,
                email: 'contact@tiberiumilitaru.ro',
                logo: `${SITE_ORIGIN}/favicon.svg`,
                image: `${SITE_ORIGIN}/profile.webp`,
                telephone: '+40720955119',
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
                    itemListElement: copy.offers.map(([name, description]) => ({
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
