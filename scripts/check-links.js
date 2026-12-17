'use strict';
// A dependency-free check of every internal link, stylesheet, image, and
// sitemap address in public/. External links are not fetched.
const fs = require('node:fs');
const path = require('node:path');

const PUBLIC = path.join(__dirname, '..', 'public');
const ORIGIN = 'https://astrorootwork.com';

function walk(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else if (entry.name.endsWith('.html')) out.push(full);
  }
  return out;
}

const decode = (s) => {
  try { return decodeURIComponent(s); } catch { return s; }
};

function targetExists(urlPath, fromRel) {
  const pageUrl = ORIGIN + '/' + fromRel.split(path.sep).join('/');
  let pathname;
  try { pathname = new URL(urlPath, pageUrl).pathname; } catch { return false; }
  if (pathname === '/' ) pathname = '/index.html';
  pathname = decode(pathname);
  const rel = pathname.replace(/^\/+/, '');
  const candidates = [rel];
  if (pathname.endsWith('/')) candidates.push(rel + 'index.html');
  else if (!path.extname(rel)) { candidates.push(rel + '.html', rel + '/index.html'); }
  return candidates.some((cand) => {
    const file = path.resolve(PUBLIC, cand);
    if (!file.startsWith(PUBLIC + path.sep)) return false;
    try { return fs.statSync(file).isFile(); } catch { return false; }
  });
}

const pages = walk(PUBLIC).sort();
const errors = [];
let checked = 0;

for (const file of pages) {
  const html = fs.readFileSync(file, 'utf8');
  const fromRel = path.relative(PUBLIC, file);
  const attrs = [];
  const patterns = [
    /<a\b[^>]*\bhref\s*=\s*"([^"]*)"/gi,
    /<link\b[^>]*\bhref\s*=\s*"([^"]*)"/gi,
    /<(?:img|script)\b[^>]*\bsrc\s*=\s*"([^"]*)"/gi
  ];
  for (const re of patterns) { let m; while ((m = re.exec(html))) attrs.push(m[1]); }
  for (const raw of attrs) {
    const href = raw.trim();
    if (!href || href.startsWith('#') || href.startsWith('//')) continue;
    if (/^[a-z][a-z0-9+.-]*:/i.test(href)) continue; // http:, https:, mailto:, data:
    checked += 1;
    if (!targetExists(href, fromRel)) errors.push(`${path.relative(PUBLIC, file)} -> ${raw}`);
  }
}

const sitemap = fs.readFileSync(path.join(PUBLIC, 'sitemap.xml'), 'utf8');
const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
for (const loc of locs) {
  if (!loc.startsWith(ORIGIN + '/')) { errors.push(`sitemap: unexpected origin: ${loc}`); continue; }
  checked += 1;
  if (!targetExists(loc.slice(ORIGIN.length), 'index.html')) errors.push(`sitemap -> ${loc}`);
}

if (errors.length) {
  console.error(`Link check failed: ${errors.length} broken of ${checked} checked.`);
  for (const e of errors) console.error('  ' + e);
  process.exitCode = 1;
} else {
  console.log(`Link check passed: ${pages.length} pages, ${checked} internal references, ${locs.length} sitemap entries.`);
}
