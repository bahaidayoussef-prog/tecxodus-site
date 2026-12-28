// Serves the articles listed in blog-www-slugs.json (and the blog index) from
// https://www.tecxodus.com/blog/ instead of https://blog.tecxodus.com/, and sets
// the near-duplicate "office by profession" pages to noindex.
// Idempotent: run it again after a merge or after any other generator.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const BLOG = path.join(ROOT, 'blog');
const SUB = 'https://blog.tecxodus.com/';
const WWW = 'https://www.tecxodus.com/blog/';
const MOVE_DATE = '2026-12-28';
const slugs = JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts', 'blog-www-slugs.json'), 'utf8'));
const moved = new Set(slugs);

const OFFICE = /^(?:ar\/)?(?:bureau-sidi-maarouf-[a-z0-9-]+|sidi-maarouf-[a-z0-9-]+-(?:budget|checklist|location))$/;

const read = (p) => fs.readFileSync(p, 'utf8');
const write = (p, before, after) => {
  if (before === after) return 0;
  fs.writeFileSync(p, after);
  return 1;
};

// Absolute blog URLs of moved articles and of the blog index.
const mapAbsolute = (text) => text
  .replace(/https:\/\/blog\.tecxodus\.com\/([a-z0-9-]+)(?:\/index\.html|\/)?(?![\w./-])/g,
    (all, slug) => (moved.has(slug) ? `${WWW}${slug}/` : all))
  .replace(/https:\/\/blog\.tecxodus\.com(?:\/index\.html|\/)?(?![\w./-])/g, WWW);

// Relative links are resolved against the page's subdomain address, then mapped.
const mapLinks = (html, key, isMoved) => {
  const base = key ? `${SUB}${key}/` : SUB;
  return html.replace(/(<a\b[^>]*?\shref=)(["'])([^"']*)\2/g, (all, head, q, href) => {
    if (!href || /^(?:[a-z]+:|#|\/\/)/i.test(href)) return all;
    const url = new URL(href, base).href;
    const target = mapAbsolute(url);
    return isMoved || target !== url ? `${head}${q}${target}${q}` : all;
  });
};

const setNoindex = (html) => {
  const tag = '<meta name="robots" content="noindex,follow">';
  const existing = /<meta\b(?=[^>]*\bname="robots")[^>]*>/;
  return existing.test(html) ? html.replace(existing, tag) : html.replace(/<\/title>/, `</title>${tag}`);
};

function* htmlFiles(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) yield* htmlFiles(p);
    else if (e.name.endsWith('.html')) yield p;
  }
}

const count = { pages: 0, noindex: 0, other: 0 };

for (const file of htmlFiles(BLOG)) {
  const key = path.relative(BLOG, path.dirname(file)).split(path.sep).join('/');
  const before = read(file);
  let html = mapAbsolute(mapLinks(before, key, key === '' || moved.has(key)));
  if (OFFICE.test(key)) {
    html = setNoindex(html);
    count.noindex += 1;
  }
  count.pages += write(file, before, html);
}

for (const dir of ['bureau-a-louer-sidi-maarouf', 'en', 'entreposage-casablanca', 'logistique-ecommerce-maroc',
  'logistique-plv-casablanca', 'organisation', 'politique-de-confidentialite']) {
  for (const file of htmlFiles(path.join(ROOT, dir))) {
    const before = read(file);
    count.other += write(file, before, mapAbsolute(before));
  }
}
for (const name of ['index.html', '404.html', 'llms.txt', 'llms-full.txt']) {
  const file = path.join(ROOT, name);
  const before = read(file);
  count.other += write(file, before, mapAbsolute(before));
}

// Sitemaps: moved URLs go to sitemap-blog.xml, noindex pages leave the blog sitemap.
const blogMap = path.join(BLOG, 'sitemap.xml');
const mapBefore = read(blogMap);
const mapAfter = mapBefore.replace(/\s*<url>[\s\S]*?<\/url>/g, (entry) => {
  const loc = entry.match(/<loc>([^<]*)<\/loc>/)[1];
  const key = loc.replace(SUB, '').replace(/\/$/, '');
  return loc.startsWith(WWW) || key === '' || moved.has(key) || OFFICE.test(key) ? '' : entry;
});
write(blogMap, mapBefore, mapAfter);

const entries = ['', ...slugs.map((s) => `${s}/`)]
  .map((p) => `<url><loc>${WWW}${p}</loc><lastmod>${MOVE_DATE}</lastmod></url>`).join('\n');
fs.writeFileSync(path.join(ROOT, 'sitemap-blog.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries}\n</urlset>\n`);
const rootMap = path.join(ROOT, 'sitemap.xml');
const rootBefore = read(rootMap);
if (!rootBefore.includes('sitemap-blog.xml')) {
  fs.writeFileSync(rootMap, rootBefore.replace('</sitemap>',
    '</sitemap><sitemap><loc>https://www.tecxodus.com/sitemap-blog.xml</loc></sitemap>'));
}

// Vercel routes. Slugs are split into groups: a route "src" is limited to 4096 characters.
const groups = [];
for (let i = 0; i < slugs.length; i += 35) groups.push(slugs.slice(i, i + 35).join('|'));
const host = (value) => [{ type: 'host', value }];
const APEX = host('^tecxodus\\.com$');
const SITE = host('^www\\.tecxodus\\.com$');
const BOTH = host('^(www\\.tecxodus\\.com|tecxodus\\.com)$');
const BLOGHOST = host('^blog\\.tecxodus\\.com$');
const to = (src, location, has) => ({ src, status: 308, headers: { Location: location }, has });
const serve = (src, dest, has) => ({ src, dest, has });
const routes = [
  to('^/blog/robots\\.txt$', `${SUB}robots.txt`, BOTH),
  to('^/blog/sitemap\\.xml$', `${SUB}sitemap.xml`, BOTH),
  to('^/blog(?:/index\\.html|/)?$', WWW, APEX),
  to('^/blog(?:/index\\.html)?$', WWW, SITE),
  serve('^/blog/$', '/blog/', SITE),
  ...groups.flatMap((g) => [
    to(`^/blog/(${g})(?:/index\\.html|/)?$`, `${WWW}$1/`, APEX),
    to(`^/blog/(${g})(?:/index\\.html)?$`, `${WWW}$1/`, SITE),
    serve(`^/blog/(${g})/$`, '/blog/$1/', SITE),
    to(`^/(?:blog/)?(${g})(?:/index\\.html|/)?$`, `${WWW}$1/`, BLOGHOST),
  ]),
  to('^/(?:index\\.html|blog(?:/index\\.html|/)?)?$', WWW, BLOGHOST),
  to('^/blog/(.+?)(?:/index\\.html|/)?$', `${SUB}$1/`, BOTH),
  serve('^/(?!blog(?:/|$))(?<path>.*)$', '/blog/$path', BLOGHOST),
];
const tooLong = routes.find((r) => r.src.length > 4096);
if (tooLong) throw new Error('Route src longer than 4096 characters');
fs.writeFileSync(path.join(ROOT, 'vercel.json'),
  `${JSON.stringify({ $schema: 'https://openapi.vercel.sh/vercel.json', routes }, null, 2)}\n`);

console.log({ moved: slugs.length, noindex: count.noindex, blogPagesChanged: count.pages, otherFilesChanged: count.other, routes: routes.length });
