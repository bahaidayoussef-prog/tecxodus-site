// Checks the blog move offline: replays vercel.json routes on the local files.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const { routes } = JSON.parse(fs.readFileSync(path.join(ROOT, 'vercel.json'), 'utf8'));
const compiled = routes.map((r) => ({ ...r, re: new RegExp(r.src), host: new RegExp(r.has[0].value) }));
const slugs = JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts', 'blog-www-slugs.json'), 'utf8'));
const cache = new Map();
const errors = [];
const fail = (m) => errors.push(m);

const fill = (tpl, m) => tpl.replace(/\$(\d|path)/g, (_, k) => (k === 'path' ? m.groups.path : m[k]) ?? '');
function resolve(p) {
  for (const f of [p, path.posix.join(p, 'index.html')]) {
    const full = path.join(ROOT, decodeURIComponent(f));
    if (fs.existsSync(full) && fs.statSync(full).isFile()) return full;
  }
  return null;
}
function get(url, hops = 0) {
  if (hops === 0 && cache.has(url)) return cache.get(url);
  const u = new URL(url);
  let out;
  if (hops > 5) out = { status: 'loop', hops, url };
  let p = u.pathname;
  if (!out) {
    const r = compiled.find((x) => x.host.test(u.hostname) && x.re.test(p));
    const m = r && p.match(r.re);
    if (r?.status) out = get(fill(r.headers.Location, m), hops + 1);
    else if (r) p = fill(r.dest, m);
    // Vercel domain setting: the apex host redirects to www.
    else if (u.hostname === 'tecxodus.com') out = get(`https://www.tecxodus.com${p}`, hops + 1);
  }
  if (!out) { const file = resolve(p); out = { status: file ? 200 : 404, hops, url: u.origin + u.pathname, file }; }
  if (hops === 0) cache.set(url, out);
  return out;
}
const expect = (from, to, maxHops) => {
  const r = get(from);
  if (r.status !== 200 || r.url !== to || r.hops > maxHops) fail(`${from} -> ${r.status} ${r.url} (${r.hops} hops), expected ${to}`);
};

const W = 'https://www.tecxodus.com/blog/', B = 'https://blog.tecxodus.com/', A = 'https://tecxodus.com/blog/';
for (const s of ['', ...slugs]) {
  const t = s ? `${s}/` : '';
  expect(W + t, W + t, 0);
  for (const o of [A + t, B + t, `${A}${t}index.html`, `${B}${t}index.html`, `${W}${t}index.html`]) expect(o, W + t, 1);
  if (s) for (const o of [W + s, B + s]) expect(o, W + t, 1);
}

const text = (f) => fs.readFileSync(f, 'utf8');
const locs = (f) => [...text(path.join(ROOT, f)).matchAll(/<loc>([^<]*)/g)].map((m) => m[1]);
const listed = [...locs('sitemap-main.xml'), ...locs('sitemap-blog.xml'), ...locs('blog/sitemap.xml')];
if (new Set(listed).size !== listed.length) fail('duplicate sitemap URL');
const listedSet = new Set(listed);

const files = fs.globSync('**/index.html', { cwd: ROOT, exclude: (f) => String(f).startsWith('node_modules') });
let links = 0, noindex = 0, pages = 0;
for (const f of files) {
  const html = text(path.join(ROOT, f));
  const canonical = (html.match(/<link\b(?=[^>]*rel="canonical")[^>]*href="([^"]*)"/) || [])[1];
  if (!canonical) { fail(`no canonical: ${f}`); continue; }
  pages += 1;
  const self = get(canonical);
  if (self.status !== 200 || self.hops || path.relative(ROOT, self.file) !== path.normalize(f)) fail(`canonical ${f} -> ${canonical} ${self.status} ${self.hops}`);
  const robots = [...html.matchAll(/<meta\b(?=[^>]*name="robots")[^>]*>/g)].map((m) => m[0]);
  if (robots.length > 1) fail(`several robots tags: ${f}`);
  const no = /noindex/.test(robots[0] || '');
  if (no) noindex += 1;
  if (no === listedSet.has(canonical)) fail(`sitemap/robots mismatch: ${canonical}`);
  if (!no) {
    const og = (html.match(/property="og:url" content="([^"]*)"|content="([^"]*)" property="og:url"/) || []).slice(1).find(Boolean);
    if (og && og !== canonical) fail(`og:url ${f} ${og}`);
  }
  for (const m of html.matchAll(/<script\b[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/g)) {
    try { JSON.parse(m[1]); } catch { fail(`JSON-LD ${f}`); }
  }
  const base = (html.match(/<base href="([^"]*)"/) || [])[1] || canonical;
  for (const m of html.matchAll(/<(?:a|link|img|source|video|script)\b[^>]*?\s(?:href|src|poster)=["']([^"']+)["']/g)) {
    if (/^(?:mailto|tel|data|javascript|#)/.test(m[1])) continue;
    let u; try { u = new URL(m[1].replaceAll('&amp;', '&'), base); } catch { continue; }
    if (!/(^|\.)tecxodus\.com$/.test(u.hostname)) continue;
    links += 1;
    const r = get(u.origin + u.pathname);
    if (r.status !== 200 || r.hops) fail(`link in ${f}: ${m[1]} -> ${r.status} ${r.hops} hops`);
  }
}
for (const u of listed) { const r = get(u); if (r.status !== 200 || r.hops) fail(`sitemap ${u}: ${r.status} ${r.hops}`); }
console.log({ pages, noindex, sitemapUrls: listed.length, linksChecked: links, errors: errors.length });
errors.slice(0, 40).forEach((e) => console.log(' -', e));
process.exit(errors.length ? 1 : 0);
