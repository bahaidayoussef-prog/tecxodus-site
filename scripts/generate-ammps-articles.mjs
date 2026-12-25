// Generates the AMMPS / health-product import series (FR + AR) from editorial/ammps/{fr,ar}/*.txt
// Usage: node scripts/generate-ammps-articles.mjs [--check]
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, '$1')), '..');
const SRC = path.join(ROOT, 'editorial', 'ammps');
const BLOG = path.join(ROOT, 'blog');
const HOST = 'https://blog.tecxodus.com';
const DATE = '2026-11-29';
const HUB = 'importation-produits-sante-ammps';
const CHECK = process.argv.includes('--check');

const CLUSTERS = {
  bases: { fr: 'Comprendre l’AMMPS', ar: 'فهم الوكالة المغربية للأدوية' },
  cosmetiques: { fr: 'Importer des cosmétiques', ar: 'استيراد مستحضرات التجميل' },
  hygiene: { fr: 'Hygiène corporelle et catégories', ar: 'منتجات النظافة الجسدية وأصنافها' },
  dm: { fr: 'Dispositifs médicaux', ar: 'المستلزمات الطبية' },
  complements: { fr: 'Compléments alimentaires', ar: 'المكملات الغذائية' },
  medicaments: { fr: 'Médicaments', ar: 'الأدوية' },
  autres: { fr: 'Puériculture et cas particuliers', ar: 'مستلزمات الرضع وحالات خاصة' },
  logistique: { fr: 'Douane, stockage et logistique', ar: 'الجمارك والتخزين واللوجستيك' },
};

const SOURCES = {
  tarkhiss: { url: 'https://lematin.ma/nation/sante-les-demarches-denregistrement-des-produits-desormais-digitalisees/337604', fr: 'Le Matin, 31 mars 2026 — lancement de la plateforme TARKHISS par l’AMMPS', ar: 'جريدة لوماتان، 31 مارس 2026 — إطلاق منصة ترخيص من طرف الوكالة' },
  santeactu: { url: 'https://www.sante.gov.ma/Pages/actualites.aspx?idactu=751', fr: 'Ministère de la Santé — annonce de TARKHISS (cosmétiques et hygiène corporelle)', ar: 'وزارة الصحة — إعلان منصة ترخيص (مستحضرات التجميل والنظافة الجسدية)' },
  circcosm: { url: 'https://www.anrac.gov.ma/fr/wp-content/uploads/sites/2/2023/11/CIRCULAIRE-N%C2%B0771-du-25.10.2023-relative-aux-produits-cosmetiques-et-dhygiene-corporelle.pdf', fr: 'Circulaire du ministère de la Santé du 25 octobre 2023 relative à l’enregistrement des produits cosmétiques et d’hygiène corporelle (PDF)', ar: 'دورية وزارة الصحة بتاريخ 25 أكتوبر 2023 المتعلقة بتسجيل مستحضرات التجميل والنظافة الجسدية (PDF)' },
  douane: { url: 'https://www.douane.gov.ma/dms/loadDocument?documentId=93596&application=circulaire', fr: 'ADII — circulaire n° 6546/311 du 1er mars 2024 : documents des produits de santé acceptés au dédouanement (PDF)', ar: 'إدارة الجمارك — الدورية رقم 6546/311 بتاريخ 1 مارس 2024: وثائق المنتجات الصحية المقبولة عند الجمركة (PDF)' },
  loi8412: { url: 'https://www.sante.gov.ma/Reglementation/REGLEMENTATIONAPPLICABLEAUPRODUITSDESANTE/84-12.pdf', fr: 'Loi n° 84-12 relative aux dispositifs médicaux (BO n° 6188)', ar: 'القانون رقم 84.12 المتعلق بالمستلزمات الطبية (الجريدة الرسمية عدد 6188)' },
  dec214607: { url: 'https://www.sante.gov.ma/Reglementation/REGLEMENTATIONAPPLICABLEAUPRODUITSDESANTE/2-14-607.pdf', fr: 'Décret n° 2-14-607 du 18 septembre 2014 pris pour l’application de la loi 84-12', ar: 'المرسوم رقم 2.14.607 بتاريخ 18 شتنبر 2014 بتطبيق القانون 84.12' },
  arrete2854: { url: 'https://pharmacie.ma/uploads/pdfs/arrete-du-minstre-de-la-sante-2854-15.pdf', fr: 'Arrêté du ministre de la Santé n° 2854-15 (dossier d’enregistrement des dispositifs médicaux)', ar: 'قرار وزير الصحة رقم 2854.15 (ملف تسجيل المستلزمات الطبية)' },
  loi1704: { url: 'https://adala.justice.gov.ma/api/uploads/2024/03/27/code%20du%20medicament-1711530608794.pdf', fr: 'Loi n° 17-04 portant code du médicament et de la pharmacie (version consolidée, Adala)', ar: 'القانون رقم 17.04 بمثابة مدونة الأدوية والصيدلة (صيغة محينة، بوابة عدالة)' },
  loi1022: { url: 'https://adala.justice.gov.ma/api/uploads/2025/12/09/%D8%B8%D9%87%D9%8A%D8%B1%20%D8%B4%D8%B1%D9%8A%D9%81%20%D8%B1%D9%82%D9%85%201.23.54%20%D8%A8%D8%AA%D9%86%D9%81%D9%8A%D8%B0%20%D8%A7%D9%84%D9%82%D8%A7%D9%86%D9%88%D9%86%20%D8%B1%D9%82%D9%85%2010.22%20%D8%A7%D9%84%D9%85%D8%AA%D8%B9%D9%84%D9%82%20%D8%A8%D8%A7%D8%AD%D8%AF%D8%A7%D8%AB%20%D8%A7%D9%84%D9%88%D9%83%D8%A7%D9%84%D8%A9%20%D8%A7%D9%84%D9%85%D8%BA%D8%B1%D8%A8%D9%8A%D8%A9-1765277865982.pdf', fr: 'Dahir n° 1-23-54 du 12 juillet 2023 portant promulgation de la loi n° 10-22 créant l’AMMPS (Adala)', ar: 'الظهير الشريف رقم 1.23.54 بتاريخ 12 يوليوز 2023 بتنفيذ القانون رقم 10.22 المتعلق بإحداث الوكالة (بوابة عدالة)' },
  complements: { url: 'https://medias24.com/2026/04/15/enquete-complements-alimentaires-dans-les-coulisses-dun-marche-bien-insuffisamment-regule-1659623/', fr: 'Médias24, 15 avril 2026 — enquête sur le marché des compléments alimentaires', ar: 'ميديا 24، 15 أبريل 2026 — تحقيق حول سوق المكملات الغذائية' },
  complcirc: { url: 'https://aujourdhui.ma/?p=451112', fr: 'Aujourd’hui le Maroc — circulaire conjointe Santé/Agriculture sur les compléments alimentaires', ar: 'أوجوردوي لوماروك — الدورية المشتركة بين الصحة والفلاحة حول المكملات الغذائية' },
  reforme: { url: 'https://medias24.com/2026/06/02/medicaments-derriere-la-reforme-des-amm-la-bataille-des-delais-et-des-prix-1690231/', fr: 'Médias24, 2 juin 2026 — réforme des AMM et projet de loi 27.26', ar: 'ميديا 24، 2 يونيو 2026 — إصلاح أذونات الوضع في السوق ومشروع القانون 27.26' },
  onssa: { url: 'https://www.onssa.gov.ma/', fr: 'ONSSA — Office national de sécurité sanitaire des produits alimentaires', ar: 'المكتب الوطني للسلامة الصحية للمنتجات الغذائية' },
  anrac: { url: 'https://www.anrac.gov.ma/', fr: 'ANRAC — Agence nationale de réglementation des activités relatives au cannabis', ar: 'الوكالة الوطنية لتقنين الأنشطة المتعلقة بالقنب الهندي' },
  portail: { url: 'https://dmp.sante.gov.ma/', fr: 'Portail opérateur de l’AMMPS', ar: 'بوابة المتعاملين التابعة للوكالة' },
  ue1223: { url: 'https://eur-lex.europa.eu/legal-content/FR/TXT/?uri=CELEX:32009R1223', fr: 'Règlement (CE) n° 1223/2009 relatif aux produits cosmétiques (EUR-Lex)', ar: 'اللائحة الأوروبية رقم 1223/2009 المتعلقة بمستحضرات التجميل (EUR-Lex)' },
  portnet: { url: 'https://www.portnet.ma/', fr: 'PortNet — guichet unique national des procédures du commerce extérieur', ar: 'بورتنت — الشباك الوحيد الوطني لمساطر التجارة الخارجية' },
};

const T = {
  fr: {
    lang: 'fr', dir: 'ltr', locale: 'fr_MA', inLang: 'fr-MA', blog: 'Blog', home: 'Accueil', hubName: 'Importer des produits de santé au Maroc : le dossier AMMPS',
    tag: 'Réglementation AMMPS', faq: 'Questions fréquentes', sources: 'Sources officielles et références', related: 'À lire aussi', answer: 'Réponse courte',
    by: 'Par la rédaction Tecxodus · Publié le 29 novembre 2026 · Article d’information, vérifié sur les textes cités ci-dessous',
    warn: 'Les procédures de l’AMMPS évoluent, notamment avec le déploiement de TARKHISS. Cet article ne remplace ni la consultation des formulaires en vigueur ni l’avis de l’AMMPS ou d’un conseil réglementaire. Tecxodus est un prestataire logistique : le statut réglementaire du produit et de l’importateur relève du donneur d’ordre.',
    ctaT: 'Vous importez des cosmétiques ou des produits de santé ?', ctaP: 'Tecxodus réceptionne, stocke et prépare vos produits à Casablanca (Aïn Sebaâ) avec un suivi par lot dans le WMS. Envoyez la liste de vos références, vos volumes et vos contraintes de conservation.',
    ctaA: 'Voir l’offre d’entreposage à Casablanca ↗', wa: 'Échanger sur WhatsApp ↗', waText: 'Bonjour Tecxodus, j’importe des produits (cosmétiques / produits de santé) et je cherche une solution de stockage.',
    other: 'العربية', otherLabel: 'اقرأ المقال بالعربية', nav: ['Services', 'E-commerce', 'Entreposage', 'Blog', 'Demander un devis ↗'],
    hubLead: 'Cosmétiques, produits d’hygiène, dispositifs médicaux, compléments alimentaires et médicaments : 100 guides pour préparer vos démarches auprès de l’AMMPS, dédouaner et stocker vos produits au Maroc.',
    hubIntro: 'Chaque guide part des textes officiels (circulaire cosmétiques du 25 octobre 2023, loi 84-12, circulaire douanière 6546/311, plateforme TARKHISS) et se termine par les points à faire confirmer à l’AMMPS.',
    read: 'Lire', footer: 'Tecxodus · Casablanca, Aïn Sebaâ',
  },
  ar: {
    lang: 'ar', dir: 'rtl', locale: 'ar_MA', inLang: 'ar-MA', blog: 'المدونة', home: 'الرئيسية', hubName: 'استيراد المنتجات الصحية إلى المغرب: ملف الوكالة المغربية للأدوية والمنتجات الصحية',
    tag: 'تنظيم الوكالة المغربية للأدوية', faq: 'أسئلة شائعة', sources: 'المصادر الرسمية والمراجع', related: 'اقرأ أيضاً', answer: 'الجواب المختصر',
    by: 'بقلم فريق تحرير تيكسودوس · نُشر في 29 نونبر 2026 · مقال إخباري مُراجَع على النصوص المذكورة أسفله',
    warn: 'تتطور مساطر الوكالة المغربية للأدوية والمنتجات الصحية، خاصة مع تعميم منصة «ترخيص». لا يغني هذا المقال عن الاطلاع على النماذج المعمول بها ولا عن رأي الوكالة أو مستشار تنظيمي. تيكسودوس مزود خدمات لوجستية، والوضع التنظيمي للمنتج وللمستورد من مسؤولية صاحب البضاعة.',
    ctaT: 'هل تستورد مستحضرات تجميل أو منتجات صحية؟', ctaP: 'تستقبل تيكسودوس منتجاتك وتخزنها وتحضّر طلباتك في الدار البيضاء (عين السبع) مع تتبع كل حصة في نظام إدارة المستودع. أرسل لائحة منتجاتك وكمياتك وشروط حفظها.',
    ctaA: 'اكتشف خدمة التخزين في الدار البيضاء ↗', wa: 'تواصل عبر واتساب ↗', waText: 'مرحباً تيكسودوس، أستورد منتجات (مستحضرات تجميل / منتجات صحية) وأبحث عن حل للتخزين.',
    other: 'Français', otherLabel: 'Lire l’article en français', nav: ['الخدمات', 'التجارة الإلكترونية', 'التخزين', 'المدونة', 'اطلب عرض سعر ↗'],
    hubLead: 'مستحضرات التجميل ومنتجات النظافة والمستلزمات الطبية والمكملات الغذائية والأدوية: 100 دليل لتحضير ملفاتك لدى الوكالة المغربية للأدوية والمنتجات الصحية، وجمركة منتجاتك وتخزينها في المغرب.',
    hubIntro: 'ينطلق كل دليل من النصوص الرسمية (دورية مستحضرات التجميل بتاريخ 25 أكتوبر 2023، القانون 84.12، الدورية الجمركية 6546/311، منصة ترخيص) وينتهي بالنقاط التي يجب تأكيدها لدى الوكالة.',
    read: 'اقرأ', footer: 'تيكسودوس · الدار البيضاء، عين السبع',
  },
};

const privacy = (lang) => `<a href="https://www.tecxodus.com/politique-de-confidentialite/"${lang === 'fr' ? '' : ' lang="fr"'}>Politique de confidentialité</a>`;
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const url = (lang, slug) => `${HOST}/${lang === 'ar' ? 'ar/' : ''}${slug}/`;

function parseFile(file) {
  const raw = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
  const chunks = raw.split(/^@@ /m).slice(1);
  return chunks.map((chunk) => {
    const [headRaw, ...bodyParts] = chunk.split(/^---$/m);
    const lines = headRaw.split('\n');
    const a = { slug: lines[0].trim(), body: bodyParts.join('---').trim(), file };
    for (const l of lines.slice(1)) {
      const m = l.match(/^(\w+):\s?(.*)$/);
      if (m) a[m[1]] = m[2].trim();
    }
    return a;
  });
}

function inline(s, lang) {
  let out = esc(s);
  out = out.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
  out = out.replace(/\[([^\]]+)\]\(@([a-z0-9-]+)\)/g, (_, txt, slug) => `<a href="${url(lang, slug)}">${txt}</a>`);
  out = out.replace(/\[([^\]]+)\]\((https?:[^)]+)\)/g, (_, txt, u) => `<a href="${u}">${txt}</a>`);
  return out;
}

function renderBody(a, lang) {
  const lines = a.body.split('\n');
  const html = [];
  const faq = [];
  let list = null; // {type, items}
  let table = null;
  let answerBox = '';
  const flush = () => {
    if (list) { html.push(`<${list.type}${list.type === 'ol' ? ' class="steps"' : ''}>${list.items.map((i) => `<li>${i}</li>`).join('')}</${list.type}>`); list = null; }
    if (table) {
      const [head, ...rows] = table;
      html.push(`<div class="bench-wrap"><table class="bench"><thead><tr>${head.map((c) => `<th>${c}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`);
      table = null;
    }
  };
  let pendingQ = null;
  for (const rawLine of lines) {
    const l = rawLine.trim();
    if (!l) { flush(); continue; }
    if (l.startsWith('> ')) { flush(); answerBox = inline(l.slice(2), lang); continue; }
    if (l.startsWith('## ')) { flush(); html.push(`<h2>${inline(l.slice(3), lang)}</h2>`); continue; }
    if (l.startsWith('### ')) { flush(); html.push(`<h3>${inline(l.slice(4), lang)}</h3>`); continue; }
    if (l.startsWith('? ')) { flush(); pendingQ = l.slice(2); continue; }
    if (l.startsWith('= ') && pendingQ) { faq.push({ q: pendingQ, a: l.slice(2) }); pendingQ = null; continue; }
    if (/^- /.test(l)) { if (table) flush(); if (!list || list.type !== 'ul') { flush(); list = { type: 'ul', items: [] }; } list.items.push(inline(l.slice(2), lang)); continue; }
    if (/^\d+\. /.test(l)) { if (table) flush(); if (!list || list.type !== 'ol') { flush(); list = { type: 'ol', items: [] }; } list.items.push(inline(l.replace(/^\d+\. /, ''), lang)); continue; }
    if (l.startsWith('|')) { if (list) flush(); table = table || []; table.push(l.replace(/^\||\|$/g, '').split('|').map((c) => inline(c.trim(), lang))); continue; }
    flush();
    html.push(`<p>${inline(l, lang)}</p>`);
  }
  flush();
  if (pendingQ) throw new Error(`${a.slug} (${lang}): question without answer`);
  return { html: html.join('\n'), faq, answerBox };
}

let dupSeen = false;
const STYLE = fs.readFileSync(path.join(BLOG, 'prix-fulfillment-maroc-dh', 'index.html'), 'utf8').match(/<style>[\s\S]*?<\/style>/)[0]
  .replace(/\.kpis\{display:grid[\s\S]*?@media\(max-width:480px\)\{\.photos\{grid-template-columns:1fr\}\}/g, (m) => (dupSeen ? '' : ((dupSeen = true), m)))
  .replace('</style>', '.answer{font-size:18px}.warn{font-size:14px;background:#fff7e0;border:1px solid #f0dfa8;border-radius:12px;padding:14px 18px;margin:28px 0;color:#4d4120}.srcs li{margin-bottom:6px}.hubgrid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px 24px;padding:0;list-style:none}.hubgrid li{border-bottom:1px solid #e0e6df;padding:8px 0}[dir=rtl] .steps li{padding:10px 44px 10px 0}[dir=rtl] .steps li:before{left:auto;right:0}[dir=rtl] table.bench th,[dir=rtl] table.bench td{text-align:right}[dir=rtl] body,[dir=rtl] .article{font-family:Tahoma,"Noto Naskh Arabic",Arial,sans-serif}@media(max-width:700px){.hubgrid{grid-template-columns:1fr}}</style>');

const GTAG = `<link href="/favicon.svg" rel="icon" type="image/svg+xml"/>\n<script async src="https://www.googletagmanager.com/gtag/js?id=G-YE0XFCRWNY"></script><script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag('js',new Date());gtag('config','G-YE0XFCRWNY');</script>`;

function header(t) {
  const n = t.nav;
  return `<header class="wrap nav"><a class="brand" dir="ltr" href="https://www.tecxodus.com/">tec<span style="color:#6c8b38">x</span>odus.</a><nav class="navlinks"><a href="https://www.tecxodus.com/#services">${n[0]}</a><a href="https://www.tecxodus.com/logistique-ecommerce-maroc/">${n[1]}</a><a href="https://www.tecxodus.com/entreposage-casablanca/">${n[2]}</a><a href="${HOST}/">${n[3]}</a><a class="btn" href="https://www.tecxodus.com/#contact">${n[4]}</a></nav></header>`;
}

function headTags({ t, title, desc, canon, fr, ar, ogType }) {
  return `<meta charset="utf-8"/><meta content="width=device-width,initial-scale=1" name="viewport"/><title>${esc(title)}</title><meta content="${esc(desc)}" name="description"/><meta content="${ogType}" property="og:type"/><meta content="${t.locale}" property="og:locale"/><meta content="Tecxodus" property="og:site_name"/><meta content="${esc(title)}" property="og:title"/><meta content="${esc(desc)}" property="og:description"/><meta content="${canon}" property="og:url"/><meta content="https://www.tecxodus.com/images/tecxodus-social.jpg" property="og:image"/><meta content="summary_large_image" name="twitter:card"/><meta content="index,follow,max-snippet:-1,max-image-preview:large" name="robots"/><meta content="${DATE}" property="article:modified_time"/><link href="${canon}" rel="canonical"/><link href="${fr}" hreflang="fr" rel="alternate"/><link href="${ar}" hreflang="ar" rel="alternate"/><link href="${fr}" hreflang="x-default" rel="alternate"/>`;
}

function cta(t) {
  return `<section class="cta"><strong>${t.ctaT}</strong><p>${t.ctaP}</p><a href="https://www.tecxodus.com/entreposage-casablanca/">${t.ctaA}</a><br/><a href="https://wa.me/212663449200?text=${encodeURIComponent(t.waText)}" rel="noopener" target="_blank">${t.wa}</a></section>`;
}

function renderArticle(a, lang, all) {
  const t = T[lang];
  const canon = url(lang, a.slug);
  const fr = url('fr', a.slug); const ar = url('ar', a.slug);
  const { html, faq, answerBox } = renderBody(a, lang);
  const cl = CLUSTERS[a.c];
  if (!cl) throw new Error(`${a.slug}: unknown cluster ${a.c}`);
  const srcKeys = (a.src || '').split(',').map((s) => s.trim()).filter(Boolean);
  for (const k of srcKeys) if (!SOURCES[k]) throw new Error(`${a.slug}: unknown source ${k}`);
  // related: explicit r: first, then same-cluster neighbours
  const sameCl = all.filter((x) => x.c === a.c && x.slug !== a.slug);
  const idx = all.findIndex((x) => x.slug === a.slug);
  const explicit = (a.r || '').split(',').map((s) => s.trim()).filter(Boolean);
  const rel = [...explicit];
  const near = sameCl.sort((x, y) => Math.abs(all.indexOf(x) - idx) - Math.abs(all.indexOf(y) - idx));
  for (const x of near) { if (rel.length >= 4) break; if (!rel.includes(x.slug)) rel.push(x.slug); }
  const bySlug = Object.fromEntries(all.map((x) => [x.slug, x]));
  for (const s of rel) if (!bySlug[s]) throw new Error(`${a.slug}: related slug not found ${s}`);
  const relHtml = [`<li><a href="${url(lang, HUB)}">${esc(t.hubName)}</a></li>`, ...rel.map((s) => `<li><a href="${url(lang, s)}">${esc(bySlug[s].t)}</a></li>`)].join('');
  const graph = [
    { '@type': 'BlogPosting', '@id': `${canon}#article`, headline: a.t, description: a.d, inLanguage: t.inLang, datePublished: DATE, dateModified: DATE,
      author: { '@type': 'Organization', name: 'Tecxodus', url: 'https://www.tecxodus.com/' }, publisher: { '@type': 'Organization', name: 'Tecxodus', url: 'https://www.tecxodus.com/', logo: { '@type': 'ImageObject', url: 'https://www.tecxodus.com/favicon.svg' } },
      image: 'https://www.tecxodus.com/images/tecxodus-social.jpg', mainEntityOfPage: { '@type': 'WebPage', '@id': canon },
      isPartOf: { '@type': 'Blog', '@id': `${HOST}/#blog`, name: 'Blog Tecxodus', url: `${HOST}/` },
      about: (a.k || '').split(',').slice(0, 4).map((x) => ({ '@type': 'Thing', name: x.trim() })).filter((x) => x.name),
      citation: srcKeys.map((k) => SOURCES[k].url), keywords: a.k || '' },
    { '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: t.home, item: 'https://www.tecxodus.com/' },
      { '@type': 'ListItem', position: 2, name: t.blog, item: `${HOST}/` },
      { '@type': 'ListItem', position: 3, name: t.hubName, item: url(lang, HUB) },
      { '@type': 'ListItem', position: 4, name: a.t, item: canon } ] },
  ];
  if (faq.length) graph.push({ '@type': 'FAQPage', '@id': `${canon}#faq`, mainEntity: faq.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) });
  const faqHtml = faq.length ? `<h2>${t.faq}</h2>${faq.map((f) => `<h3>${inline(f.q, lang)}</h3><p>${inline(f.a, lang)}</p>`).join('')}` : '';
  const srcHtml = srcKeys.length ? `<h2>${t.sources}</h2><ul class="srcs">${srcKeys.map((k) => `<li><a href="${SOURCES[k].url}" rel="noopener">${esc(SOURCES[k][lang])}</a></li>`).join('')}</ul>` : '';
  const otherLang = lang === 'fr' ? 'ar' : 'fr';
  return `<!DOCTYPE html>
<html lang="${t.lang}" dir="${t.dir}"><head>${headTags({ t, title: a.s || a.t, desc: a.d, canon, fr, ar, ogType: 'article' })}${STYLE}<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@graph': graph })}</script>${GTAG}
</head><body>${header(t)}<main class="wrap"><article class="article"><div class="crumb"><a href="${HOST}/">${t.blog}</a> / <a href="${url(lang, HUB)}">${esc(t.tag)}</a> / ${esc(cl[lang])} · <a href="${url(otherLang, a.slug)}" hreflang="${otherLang}" lang="${otherLang}">${t.other}</a></div><div class="tag">${esc(cl[lang])}</div><h1>${esc(a.t)}</h1><p class="lead">${esc(a.d)}</p><div class="article-content"><p class="byline">${t.by}</p>${answerBox ? `<div class="answer"><strong>${t.answer}${lang === 'fr' ? ' :' : ':'}</strong> ${answerBox}</div>` : ''}
${html}
${faqHtml}
${srcHtml}
<p class="warn">${t.warn}</p></div><aside class="related"><h2>${t.related}</h2><ul>${relHtml}</ul></aside>${cta(t)}</article></main><footer class="footer"><div class="wrap">${t.footer} · <a href="https://www.tecxodus.com/#contact">contact</a> · ${privacy(t.lang)}</div></footer></body></html>
`;
}

function renderHub(lang, all) {
  const t = T[lang];
  const canon = url(lang, HUB);
  const groups = Object.keys(CLUSTERS).map((c) => {
    const items = all.filter((a) => a.c === c);
    if (!items.length) return '';
    return `<h2>${esc(CLUSTERS[c][lang])} (${items.length})</h2><ul class="hubgrid">${items.map((a) => `<li><a href="${url(lang, a.slug)}">${esc(a.t)}</a></li>`).join('')}</ul>`;
  }).join('\n');
  const graph = [
    { '@type': 'CollectionPage', '@id': `${canon}#page`, name: t.hubName, description: t.hubLead, inLanguage: t.inLang, dateModified: DATE, isPartOf: { '@type': 'Blog', '@id': `${HOST}/#blog` },
      mainEntity: { '@type': 'ItemList', numberOfItems: all.length, itemListElement: all.map((a, i) => ({ '@type': 'ListItem', position: i + 1, url: url(lang, a.slug), name: a.t })) } },
    { '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: t.home, item: 'https://www.tecxodus.com/' },
      { '@type': 'ListItem', position: 2, name: t.blog, item: `${HOST}/` },
      { '@type': 'ListItem', position: 3, name: t.hubName, item: canon } ] },
  ];
  const otherLang = lang === 'fr' ? 'ar' : 'fr';
  const extra = lang === 'fr' ? `<p>Voir aussi le guide existant : <a href="${HOST}/stockage-cosmetiques-maroc-autorisations/">Stockage de cosmétiques au Maroc : quelles démarches ?</a></p>` : `<p>اقرأ أيضاً: <a href="${HOST}/ar/stockage-cosmetiques-maroc-autorisations/">تخزين مستحضرات التجميل في المغرب: ما الإجراءات؟</a></p>`;
  return `<!DOCTYPE html>
<html lang="${t.lang}" dir="${t.dir}"><head>${headTags({ t, title: lang === 'fr' ? 'Importation produits de santé et cosmétiques au Maroc : guides AMMPS' : 'استيراد المنتجات الصحية ومستحضرات التجميل إلى المغرب: أدلة الوكالة', desc: t.hubLead.slice(0, 155), canon, fr: url('fr', HUB), ar: url('ar', HUB), ogType: 'website' })}${STYLE}<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@graph': graph })}</script>${GTAG}
</head><body>${header(t)}<main class="wrap"><article class="article"><div class="crumb"><a href="${HOST}/">${t.blog}</a> / ${esc(t.tag)} · <a href="${url(otherLang, HUB)}" hreflang="${otherLang}" lang="${otherLang}">${t.other}</a></div><div class="tag">${esc(t.tag)}</div><h1>${esc(t.hubName)}</h1><p class="lead">${esc(t.hubLead)}</p><div class="article-content"><p>${esc(t.hubIntro)}</p>${extra}
${groups}
<p class="warn">${t.warn}</p></div>${cta(t)}</article></main><footer class="footer"><div class="wrap">${t.footer} · ${privacy(t.lang)}</div></footer></body></html>
`;
}

function load(lang) {
  const dir = path.join(SRC, lang);
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter((f) => f.endsWith('.txt')).sort().flatMap((f) => parseFile(path.join(dir, f)));
}

const fr = load('fr');
const ar = load('ar');
const errors = [];
const seen = new Set();
for (const a of fr) {
  if (seen.has(a.slug)) errors.push(`duplicate slug ${a.slug}`);
  seen.add(a.slug);
  for (const k of ['t', 'd', 'c']) if (!a[k]) errors.push(`fr ${a.slug}: missing ${k}`);
  if ((a.s || a.t).length > 70) errors.push(`fr ${a.slug}: title too long (${(a.s || a.t).length})`);
  if (a.d && a.d.length > 165) errors.push(`fr ${a.slug}: description too long (${a.d.length})`);
}
const arBySlug = Object.fromEntries(ar.map((a) => [a.slug, a]));
for (const a of ar) { if (!seen.has(a.slug)) errors.push(`ar ${a.slug}: no FR counterpart`); a.c = a.c || fr.find((x) => x.slug === a.slug)?.c; a.k = a.k || fr.find((x) => x.slug === a.slug)?.k; a.src = a.src || fr.find((x) => x.slug === a.slug)?.src; a.r = a.r || fr.find((x) => x.slug === a.slug)?.r; }
const pairs = fr.filter((a) => arBySlug[a.slug]);
const frOnly = fr.filter((a) => !arBySlug[a.slug]).map((a) => a.slug);
if (frOnly.length) console.log(`FR without AR (not published yet): ${frOnly.length}`);
// collision with pre-existing articles not generated by this script
for (const a of fr) {
  const p = path.join(BLOG, a.slug, 'index.html');
  if (fs.existsSync(p) && !fs.readFileSync(p, 'utf8').includes(`${HOST}/${HUB}/`)) errors.push(`slug collides with existing article: ${a.slug}`);
}
if (errors.length) { console.error(errors.join('\n')); process.exit(1); }

{
  const known = new Set([HUB, ...fr.map((a) => a.slug)]);
  const missing = new Set();
  for (const a of [...fr, ...ar]) for (const m of a.body.matchAll(/\]\(@([a-z0-9-]+)\)/g)) if (!known.has(m[1]) && !fs.existsSync(path.join(BLOG, m[1]))) missing.add(`${m[1]} (in ${a.slug})`);
  if (missing.size) console.log(`inline links to not-yet-written slugs: ${missing.size}\n  ${[...missing].slice(0, 40).join('\n  ')}`);
}
const frPub = pairs; const arPub = pairs.map((a) => arBySlug[a.slug]);
let words = { fr: 0, ar: 0 };
if (!CHECK) {
  for (const [lang, list] of [['fr', frPub], ['ar', arPub]]) {
    for (const a of list) {
      const html = renderArticle(a, lang, list);
      words[lang] += a.body.split(/\s+/).length;
      const dir = path.join(BLOG, lang === 'ar' ? 'ar' : '', a.slug);
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(path.join(dir, 'index.html'), html);
    }
    const hubDir = path.join(BLOG, lang === 'ar' ? 'ar' : '', HUB);
    fs.mkdirSync(hubDir, { recursive: true });
    fs.writeFileSync(path.join(hubDir, 'index.html'), renderHub(lang, list));
  }

  // blog index: category, cards, nav button (idempotent via markers)
  const idxPath = path.join(BLOG, 'index.html');
  let idx = fs.readFileSync(idxPath, 'utf8');
  idx = idx.replace(/<!--ammps-start-->[\s\S]*?<!--ammps-end-->/g, '');
  if (!idx.includes('<option>Réglementation AMMPS</option>')) idx = idx.replace('<option>Contrats et prix 3PL</option>', '<option>Contrats et prix 3PL</option><option>Réglementation AMMPS</option>');
  const cards = frPub.map((a) => `<article class="card" data-category="Réglementation AMMPS" data-search="${esc((a.t + ' ' + (a.k || '') + ' ammps importation maroc').toLowerCase())}"><span class="tag">Réglementation AMMPS · ${esc(CLUSTERS[a.c].fr)}</span><h2><a href="${url('fr', a.slug)}">${esc(a.t)}</a></h2><p>${esc(a.d)}</p><p><a lang="ar" href="${url('ar', a.slug)}">اقرأ المقال بالعربية</a></p></article>`).join('');
  const hubCard = `<article class="card" data-category="Réglementation AMMPS" data-search="ammps dmp tarkhiss importation cosmétiques dispositifs médicaux compléments alimentaires médicaments maroc guide"><span class="tag">Réglementation AMMPS · Dossier</span><h2><a href="${url('fr', HUB)}">${esc(T.fr.hubName)}</a></h2><p>${esc(T.fr.hubLead)}</p><p><a lang="ar" href="${url('ar', HUB)}">اقرأ الملف بالعربية</a></p></article>`;
  idx = idx.replace('<section class="grid" id="articles">', `<section class="grid" id="articles"><!--ammps-start-->${hubCard}${cards}<!--ammps-end-->`);
  idx = idx.replace(/<!--ammps-nav-->[\s\S]*?<!--\/ammps-nav-->/, '');
  idx = idx.replace('<nav aria-label="Choisir un parcours par besoin" id="blog-par-besoin" style="display:flex;flex-wrap:wrap;gap:12px;margin:10px auto 28px;max-width:1120px">', `$&<!--ammps-nav--><a class="btn" href="${url('fr', HUB)}">Import et AMMPS</a><!--/ammps-nav-->`);
  const total = (idx.match(/<article class="card"/g) || []).length;
  idx = idx.replace(/<span aria-live="polite" id="count">\d+ articles<\/span>/, `<span aria-live="polite" id="count">${total} articles</span>`);
  fs.writeFileSync(idxPath, idx);

  // sitemap
  const smPath = path.join(BLOG, 'sitemap.xml');
  let sm = fs.readFileSync(smPath, 'utf8');
  const urls = [HUB, ...frPub.map((a) => a.slug)].flatMap((s) => [url('fr', s), url('ar', s)]);
  const add = urls.filter((u) => !sm.includes(`<loc>${u}</loc>`)).map((u) => `<url><loc>${u}</loc><lastmod>${DATE}</lastmod><changefreq>monthly</changefreq><priority>${u.includes(HUB) ? '0.8' : '0.6'}</priority></url>`).join('');
  sm = sm.replace('</urlset>', `${add}</urlset>`);
  fs.writeFileSync(smPath, sm);

  // llms.txt
  const llPath = path.join(ROOT, 'llms.txt');
  let ll = fs.readFileSync(llPath, 'utf8').replace(/\n<!-- ammps -->[\s\S]*?<!-- \/ammps -->\n/, '\n');
  const block = `\n<!-- ammps -->\n## Importation de produits de santé au Maroc (AMMPS) — 100 guides FR + 100 AR\n- Dossier : ${url('fr', HUB)} · ${url('ar', HUB)}\n${Object.keys(CLUSTERS).map((c) => { const it = frPub.filter((a) => a.c === c); return it.length ? `### ${CLUSTERS[c].fr}\n${it.map((a) => `- ${a.t} : ${url('fr', a.slug)}`).join('\n')}` : ''; }).filter(Boolean).join('\n')}\n<!-- /ammps -->\n`;
  ll = ll.trimEnd() + '\n' + block;
  fs.writeFileSync(llPath, ll);
}
console.log(`pairs published: ${pairs.length} · FR words ${words.fr} · AR words ${words.ar}${CHECK ? ' (check only)' : ''}`);
