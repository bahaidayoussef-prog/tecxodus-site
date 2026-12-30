// Builds the service landing pages from editorial/services/pages.txt.
// Prices come from editorial/prix-3pl/tarifs.json. Run: node scripts/generate-service-pages.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const SITE = 'https://www.tecxodus.com';
const photo = (g) => (g.startsWith('illustration-') ? g : `tecxodus-${g}`);
const DATE = '2026-12-29', DATE_FR = '29 décembre 2026';
const at = (f) => path.join(ROOT, f);
const read = (f) => fs.readFileSync(at(f), 'utf8');
const T = JSON.parse(read('editorial/prix-3pl/tarifs.json'));
const www = new Set(JSON.parse(read('scripts/blog-www-slugs.json')));

const f = (n) => {
  const v = Math.round(n * 100) / 100;
  const [i, d] = (Number.isInteger(v) ? String(v) : v.toFixed(2)).split('.');
  return i.replace(/\B(?=(\d{3})+$)/g, '\u00a0') + (d ? `,${d}` : '');
};
const r = (n) => f(Math.round(n / 100) * 100);
const { S, L, V, H, C, SMIG, CH } = T;
const evaluate = (x) => {
  const v = new Function('S', 'L', 'V', 'H', 'C', 'SMIG', 'CH', 'f', 'r', `return ${x}`)(S, L, V, H, C, SMIG, CH, (n) => f(Math.round(n)), r);
  return typeof v === 'number' ? f(v) : v;
};
const fill = (s) => s.replace(/\{\{(.+?)\}\}/g, (_, x) => evaluate(x));
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const nb = (s) => s.replace(/ ([:;?!])/g, '\u00a0$1').replace(/(\d) (?=\d{3}(?!\d))/g, '$1\u00a0').replace(/(\d) (DH|%|m²|palettes)/g, '$1\u00a0$2');

const articleUrl = (slug) => {
  if (!fs.existsSync(at(`blog/${slug}/index.html`))) throw new Error(`unknown article ${slug}`);
  return www.has(slug) ? `${SITE}/blog/${slug}/` : `https://blog.tecxodus.com/${slug}/`;
};
const articleTitle = (slug) => read(`blog/${slug}/index.html`).match(/<h1[^>]*>([\s\S]*?)<\/h1>/)[1].replace(/<[^>]+>/g, '').trim();
const inline = (s) => nb(esc(s))
  .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
  .replace(/\[([^\]]+)\]\(([@/])([^)]*)\)/g, (_, t, k, x) => `<a href="${k === '@' ? articleUrl(x) : `/${x}`}">${t}</a>`);
const plain = (s) => nb(s.replace(/\*\*/g, '').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1'));

// Price survey: one CSV source feeds the page tables and the public download.
const CSV = read('editorial/services/barometre.csv').replace(/\r/g, '').trim().split('\n').map((l) => l.split(';'));
const SOURCES = { 'maroctl.com': 'https://maroctl.com/logistique/stocks-et-supply-chain/location-dentrepot-comment-choisir/', 'transmartic.com': 'https://www.transmartic.com/blog/rentabilite-pme-transport-10-camions-au-maroc-pl-type-chiffre-2026', 'freshtrack.ma': 'https://www.freshtrack.ma/en/blog/road-transport-morocco/', 'zirax.ma': 'https://www.zirax.ma/transport-et-livraison-palettes/', 'cathedis.ma': 'https://cathedis.ma/nos-tarifs/', 'forcelog.ma': 'https://forcelog.ma/tarifs-colis/' };
const sourceLinks = (s) => s.split(' et ').map((x) => (SOURCES[x] ? `<a href="${SOURCES[x]}" rel="noopener" target="_blank">${x}</a>` : x)).join(' et ');
const priceTable = (group) => `<div class="bench-wrap"><table class="bench"><thead><tr><th>Prestation</th><th>Unité</th><th>Prix</th><th>Nature</th><th>Source</th></tr></thead><tbody>\n${CSV.filter((r0) => r0[0] === group).map(([, p, u, a, b, n, s]) => `<tr><td>${nb(p)}</td><td>${u}</td><td>${f(+a)}${a === b ? '' : ` à ${f(+b)}`}\u00a0DH</td><td>${n}</td><td>${sourceLinks(s)}</td></tr>`).join('\n')}\n</tbody></table></div>`;

function body(src) {
  const lines = src.split('\n').map((l) => l.trim()).filter(Boolean);
  const out = [], faq = [];
  let lead = '';
  for (let i = 0; i < lines.length; i += 1) {
    const l = lines[i];
    const take = (re) => { const a = []; while (i < lines.length && re.test(lines[i])) a.push(lines[i++].replace(re, '')); i -= 1; return a; };
    if (l.startsWith('> ')) lead = l.slice(2);
    else if (l.startsWith('!table ')) out.push(priceTable(l.slice(7)));
    else if (l.startsWith('## ')) out.push(`<h2>${inline(l.slice(3))}</h2>`);
    else if (l.startsWith('|')) {
      const rows = take(/^\|/).map((x) => x.replace(/\|$/, '').split('|').map(inline));
      const row = (c, tag) => `<tr>${c.map((x) => `<${tag}>${x}</${tag}>`).join('')}</tr>`;
      out.push(`<div class="bench-wrap"><table class="bench"><thead>${row(rows[0], 'th')}</thead><tbody>\n${rows.slice(1).map((c) => row(c, 'td')).join('\n')}\n</tbody></table></div>`);
    } else if (l.startsWith('- ')) out.push(`<ul>${take(/^- /).map((x) => `<li>${inline(x)}</li>`).join('')}</ul>`);
    else if (/^\d+\. /.test(l)) out.push(`<ol class="steps">${take(/^\d+\. /).map((x) => `<li>${inline(x)}</li>`).join('')}</ol>`);
    else if (l.startsWith('? ')) faq.push([l.slice(2), lines[(i += 1)].replace(/^= /, '')]);
    else out.push(`<p>${inline(l)}</p>`);
  }
  return { lead, html: out.join('\n'), faq };
}

const template = read('logistique-ecommerce-maroc/index.html');
const style = template.match(/<style>[\s\S]*?<\/style>/)[0];
const footer = template.match(/<footer[\s\S]*?<\/footer>/)[0].replace(/\.\.\//g, '/');
const ga = template.match(/<script async src="https:\/\/www\.googletagmanager[\s\S]*?<\/script><script>[\s\S]*?<\/script>/)[0];
const RENT = `<p style="font-size:13px;color:#4c5d53">Sources, consultées le ${DATE_FR} : annonces de location publiées sur Avito pour Lahraouine, la route d’El Jadida, Casablanca et Tit Mellil ; <a href="https://maroctl.com/logistique/stocks-et-supply-chain/location-dentrepot-comment-choisir/" rel="noopener" target="_blank">maroctl.com</a> pour les loyers par classe et les charges. Les annonces peuvent changer ou disparaître.</p>`;

const pages = fill(read('editorial/services/pages.txt').replace(/\r/g, '')).split(/^@@ /m).slice(1).map((b) => {
  const [head, ...rest] = b.split(/^---$/m);
  const [slug, ...meta] = head.trim().split('\n');
  const m = Object.fromEntries(meta.map((x) => [x.slice(0, x.indexOf(':')), x.slice(x.indexOf(':') + 1).trim()]));
  const [date, dateFr] = (m.date ?? `${DATE}|${DATE_FR}`).split('|');
  return { slug: slug.trim(), ...m, date, dateFr, ...body(rest.join('---')) };
});

for (const p of pages) {
  if (p.d.length > 165) throw new Error(`${p.slug}: description ${p.d.length}`);
  const url = `${SITE}/${p.slug}/`;
  const imgs = p.img.split(','), alts = p.alt.split('|');
  const wa = `https://wa.me/212663449200?text=${encodeURIComponent(p.wa).replace(/'/g, '%27')}`;
  const dataset = p.data && { '@type': 'Dataset', '@id': `${url}#dataset`, name: p.name, description: p.d, url, inLanguage: 'fr-MA', datePublished: DATE, dateModified: DATE, temporalCoverage: '2026-12', spatialCoverage: { '@type': 'Country', name: 'Maroc' }, license: 'https://creativecommons.org/licenses/by/4.0/', isAccessibleForFree: true, creator: { '@type': 'Organization', '@id': `${SITE}/#business`, name: 'Tecxodus', url: `${SITE}/` }, variableMeasured: ['Prix minimum en DH', 'Prix maximum en DH'], distribution: { '@type': 'DataDownload', encodingFormat: 'text/csv', contentUrl: `${SITE}/data/prix-logistique-maroc.csv` } };
  const ld = { '@context': 'https://schema.org', '@graph': [
    dataset || { '@type': 'Service', '@id': `${url}#service`, name: p.name, serviceType: p.type, provider: { '@id': `${SITE}/#business` },
      areaServed: /maroc/.test(p.slug) ? { '@type': 'Country', name: 'Maroc' } : { '@type': 'City', name: 'Casablanca' },
      offers: (p.offers ?? '').split('||').map((o) => { const [name, price, unitText] = o.split('|'); return { '@type': 'Offer', name, priceCurrency: 'MAD', priceSpecification: { '@type': 'UnitPriceSpecification', price: price.replace(',', '.'), priceCurrency: 'MAD', valueAddedTaxIncluded: false, unitText } }; }) },
    { '@type': 'WebPage', '@id': `${url}#webpage`, url, name: p.s, description: p.d, inLanguage: 'fr-MA', datePublished: p.date, dateModified: p.date, author: { '@id': `${SITE}/#youssef-b` }, about: { '@id': `${url}#${p.data ? 'dataset' : 'service'}` }, breadcrumb: { '@id': `${url}#breadcrumb` }, primaryImageOfPage: `${SITE}/images/${photo(imgs[0])}.webp` },
    { '@type': 'Person', '@id': `${SITE}/#youssef-b`, name: 'Youssef B.', jobTitle: 'Fondateur', worksFor: { '@id': `${SITE}/#business` } },
    { '@type': 'FAQPage', '@id': `${url}#faq`, mainEntity: p.faq.map(([q, a]) => ({ '@type': 'Question', name: plain(q), acceptedAnswer: { '@type': 'Answer', text: plain(a) } })) },
    { '@type': 'BreadcrumbList', '@id': `${url}#breadcrumb`, itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Accueil', item: `${SITE}/` }, { '@type': 'ListItem', position: 2, name: p.name, item: url }] },
  ] };
  const others = pages.filter((x) => x !== p).map((x) => `<li><a href="/${x.slug}/">${esc(x.name)}</a></li>`).join('');
  const html = `<!DOCTYPE html>

<html lang="fr">
<head>
<meta charset="utf-8"/>
<meta content="width=device-width,initial-scale=1" name="viewport"/>
<title>${esc(p.s)}</title>
<meta content="${esc(p.d)}" name="description"/>
<meta content="index,follow,max-image-preview:large" name="robots"/>
<link href="${url}" rel="canonical"/>
<meta content="website" property="og:type"/>
<meta content="${esc(p.s)}" property="og:title"/>
<meta content="${esc(p.d)}" property="og:description"/>
<meta content="${url}" property="og:url"/>
<meta content="${SITE}/images/tecxodus-social.jpg" property="og:image"/>
<meta content="summary_large_image" name="twitter:card"/>
${style}
<link href="/responsive.css" rel="stylesheet"/>
<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>
<link href="/favicon.svg" rel="icon" type="image/svg+xml"/>
${ga}
</head>
<body>
<header class="wrap nav"><a class="brand" href="/">tec<span style="color:#6c8b38">x</span>odus.</a><nav class="navlinks"><a href="/entreposage-casablanca/">Entreposage</a><a href="/preparation-de-commandes-casablanca/">Préparation</a><a href="/transport-distribution-maroc/">Distribution</a><a href="/logistique-ecommerce-maroc/">E-commerce</a><a href="${SITE}/blog/">Blog</a><a class="btn" href="/#demande-rapide">Demander un devis ↗</a></nav></header>
<main class="wrap">
<div class="service-hero"><div class="tag">${esc(p.tag)}</div>
<h1>${inline(p.h1)}</h1>
<p>${inline(p.leadHero)}</p><div class="service-actions"><a class="btn" href="/#demande-rapide">Demander un devis ↗</a><a class="btn ghost" href="${wa}" rel="noopener" target="_blank">Échanger sur WhatsApp ↗</a></div></div>
<article class="article"><div class="crumb"><a href="/">Accueil</a> / ${esc(p.name)}</div>
<div class="article-content">
<p class="byline">Par Youssef B., fondateur de Tecxodus · Mis à jour le ${p.dateFr}</p>
<p class="answer"><strong>En bref :</strong> ${inline(p.lead)}</p>
<div class="kpis">${p.kpi.split('||').map((k) => { const [b, t] = k.split('|'); return `<div class="kpi"><b>${nb(esc(b))}</b><span>${esc(t)}</span></div>`; }).join('')}</div>
${p.html}
${p.src ? `${RENT}\n` : ''}<div class="photos">${imgs.map((g, i) => `<figure><img alt="${esc(alts[i])}" height="496" loading="lazy" sizes="(max-width: 480px) 88vw, 370px" src="/images/${photo(g)}.webp" srcset="/images/${photo(g)}-480.webp 480w, /images/${photo(g)}.webp 800w" width="800"/>${g.startsWith('illustration-') ? '<figcaption style="font-size:12px;color:#4c5d53">Photo d’illustration</figcaption>' : ''}</figure>`).join('')}</div>
<h2>Questions fréquentes</h2>
${p.faq.map(([q, a]) => `<h3>${inline(q)}</h3>\n<p>${inline(a)}</p>`).join('\n')}
</div>
<aside class="related"><h2>Guides pour aller plus loin</h2><ul>${p.rel.split(',').map((s) => `<li><a href="${articleUrl(s)}">${articleTitle(s)}</a></li>`).join('')}</ul></aside>
<aside class="related"><h2>Nos autres prestations</h2><ul><li><a href="/entreposage-casablanca/">Entreposage à Casablanca</a></li>${others}<li><a href="/logistique-ecommerce-maroc/">Logistique e-commerce au Maroc</a></li><li><a href="/logistique-plv-casablanca/">Logistique PLV à Casablanca</a></li></ul></aside>
<section class="cta"><strong>Parlons de votre besoin</strong><p>Envoyez vos produits, vos volumes et vos destinations : nous vérifions la faisabilité et revenons avec un devis.</p><a href="/#demande-rapide">Demander un devis ↗</a><br/><a href="${wa}" rel="noopener" target="_blank">Contacter Tecxodus sur WhatsApp ↗</a></section>
</article></main>
${footer}
</body>
</html>
`;
  fs.mkdirSync(at(p.slug), { recursive: true });
  fs.writeFileSync(at(`${p.slug}/index.html`), html);
}

fs.mkdirSync(at('data'), { recursive: true });
fs.writeFileSync(at('data/prix-logistique-maroc.csv'), `\ufeff${[[...CSV[0], 'date_releve'], ...CSV.slice(1).map((x) => [...x, DATE])].map((x) => x.join(';')).join('\n')}\n`);

// Sitemap entries (idempotent).
let map = read('sitemap-main.xml');
for (const p of pages) {
  const loc = `${SITE}/${p.slug}/`;
  if (!map.includes(`<loc>${loc}</loc>`)) map = map.replace('</urlset>', `<url><loc>${loc}</loc><lastmod>${p.date}</lastmod><changefreq>monthly</changefreq><priority>0.9</priority></url></urlset>`);
}
fs.writeFileSync(at('sitemap-main.xml'), map);
console.log(pages.map((p) => `${p.slug} title=${p.s.length} desc=${p.d.length} faq=${p.faq.length}`).join('\n'));

// One link from each closely related article to its service page (idempotent, rerun after the article generators).
const LINKS = {
  'acheteurs-logistique-maroc': ['Espace acheteurs : prix et modèle de consultation logistique', 'appel-offres-logistique-maroc rfi-rfq-rfp-consultation-logistique cahier-charges-entreposage-logistique contrat-entreposage-clauses-operationnelles'],
  'stockage-debord-casablanca': ['Stock de débord à Casablanca : prix et mise en place', 'offre-tecxodus-stock-debord stockage-saisonnier-pics-activite usine-stock-produits-finis-externaliser'],
  'copacking-fardelage-casablanca': ['Copacking et fardelage à Casablanca : services et prix', 'prix-copacking-maroc conditionnement-a-facon-logistique copacking-definition-entrepot offre-tecxodus-copacking-kit offre-tecxodus-fardelage-emballage valider-echantillon-pilote-copacking nomenclature-composants-kit-copacking reconcilier-composants-apres-copacking preparation-kit-coffret-entrepot coffrets-ramadan-2027-delai-budget reetiquetage-urgent-stock-importe prix-etiquetage-reetiquetage-maroc'],
  'inventaire-externalise-maroc': ['Inventaire externalisé au Maroc : prix et méthode', 'prix-inventaire-externalise-maroc inventaire-cloture-exercice-entrepot inventaire-tournant-comptage-abc ecart-inventaire-entrepot-enquete inventaire-stock-externalise inventaire-initial-externaliser-stock'],
  'preparation-de-commandes-casablanca': ['Préparation de commandes à Casablanca : services et prix', 'pick-and-pack-maroc-entrepot picking-entrepot-definition-processus picking-par-lot-ou-par-commande preparation-commandes-gms preparation-commandes-multi-references preparation-commande-article-unique preparation-commandes-fulfillment-difference kpi-preparation-commandes-entrepot sla-preparation-commandes reduire-erreurs-preparation delai-preparation-commande-facteurs prix-preparation-commandes-b2b-maroc offre-tecxodus-preparation-commandes-regles vagues-preparation-entrepot logistique-grossiste-entrepot-preparation'],
  'transport-distribution-maroc': ['Transport et distribution au Maroc depuis Casablanca', 'prix-transport-marchandises-maroc transport-casablanca-tanger-prix transport-casablanca-agadir-prix transport-casablanca-marrakech-palette-camion transport-casablanca-fes-meknes-tournee transport-casablanca-oujda-nador transport-laayoune-dakhla-casablanca affretement-camion-complet-maroc messagerie-groupage-lot-partiel-choisir groupage-palettes-maroc-reduire-prix quel-camion-combien-palettes metre-lineaire-plancher-calcul poids-volumetrique-colis-calcul retour-a-vide-prix-transport location-camion-chauffeur-ou-transporteur camion-hayon-quand-demander attente-dechargement-facturation livraison-rendez-vous-grande-distribution tarif-transport-contrat-annuel-ou-voyage appel-offres-transport-grille-comparaison comparer-offre-entreposage-transport devis-livraison-marchandises-informations livraison-marchandises-plusieurs-destinations organiser-livraisons-entrepot-casablanca prestataire-entreposage-transport entreposage-avec-livraison-casablanca offre-tecxodus-expedition-transport-etude offre-tecxodus-stock-b2b-distribution preparer-stock-enlevement-transporteur prix-gasoil-clause-transport-maroc societes-livraison-ecommerce-maroc suivi-stock-et-livraison-logistique'],
  'entrepot-a-louer-casablanca': ['Entrepôt à louer à Casablanca : loyers et solutions', 'entrepot-propre-ou-3pl-cout prix-stockage-palette-casablanca stock-debord-ponctuel-externaliser calcul-surface-entrepot-zones questions-visite-entrepot-logistique entrepot-plateforme-logistique-centre-distribution entreposage-courte-ou-longue-duree entreposage-particulier-casablanca prix-entreposage-casablanca-facteurs'],
  'externalisation-logistique-maroc': ['Externalisation logistique au Maroc : services et prix', 'logistique-3pl-maroc-definition tarifs-prestations-3pl-maroc-grille audit-flux-avant-externalisation-logistique matrice-responsabilites-client-3pl-entrepot demarrage-nouveau-prestataire-entrepot comparer-offres-prestataires-logistiques-perimetre externaliser-entreposage-pme externalisation-entrepot-grande-entreprise cout-stockage-externalise-logistique exemple-prix-complet-prestation-3pl offre-tecxodus-externalisation-partielle choisir-prestataire-entreposage-casablanca'],
};
let linked = 0;
for (const [service, [label, slugs]] of Object.entries(LINKS)) {
  for (const slug of slugs.split(' ')) {
    const file = `blog/${slug}/index.html`;
    const html = read(file).replace(/<p class="service-link"[^>]*>[\s\S]*?<\/p>\n?/g, '');
    const i = html.lastIndexOf('<section class="cta"');
    if (i < 0) throw new Error(`no CTA in ${file}`);
    const line = `<p class="service-link" style="margin-top:30px"><strong>Notre prestation :</strong> <a href="${SITE}/${service}/">${label}</a></p>\n`;
    fs.writeFileSync(at(file), html.slice(0, i) + line + html.slice(i));
    linked += 1;
  }
}
console.log(`${linked} articles linked`);
