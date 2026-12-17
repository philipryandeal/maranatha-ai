'use strict';
// Builds public/sitemap.xml from the HTML pages in public/.
// Run after scripts/build-tree.js: npm run build
const fs = require('node:fs');
const path = require('node:path');

const PUBLIC = path.join(__dirname, '..', 'public');
const ORIGIN = 'https://astrorootwork.com';

function walk(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else out.push(full);
  }
  return out;
}

const relOf = (file) => path.relative(PUBLIC, file).split(path.sep).join('/');

function urlFor(rel) {
  if (rel === 'index.html') return '/';
  if (rel.endsWith('/index.html')) return '/' + rel.slice(0, -'index.html'.length);
  return '/' + rel;
}

const top = ['index.html', 'observatory.html', 'apothecary.html', 'station.html', 'horizon.html', 'kin.html', 'world.html', 'tree/index.html'];
const rank = (rel) => {
  const i = top.indexOf(rel);
  return i === -1 ? top.length : i;
};

const pages = walk(PUBLIC)
  .map(relOf)
  .filter((rel) => rel.endsWith('.html') && rel !== '404.html')
  .sort((a, b) => rank(a) - rank(b) || a.localeCompare(b));

const lines = ['<?xml version="1.0" encoding="UTF-8"?>', '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'];
for (const rel of pages) lines.push(`  <url><loc>${ORIGIN}${urlFor(rel)}</loc></url>`);
lines.push('</urlset>', '');

fs.writeFileSync(path.join(PUBLIC, 'sitemap.xml'), lines.join('\n'));
console.log(`Sitemap built: ${pages.length} pages.`);
