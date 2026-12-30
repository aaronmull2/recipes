// Makes the finished site in dist/, ready for Cloudflare.  Run: npm run build
//
// SAFETY: without PUBLISH_RECIPES=yes it only makes a "coming soon" page. Set that in Cloudflare
// after Access (the login) is switched on, so the recipes are never public by accident.
const fs = require('fs');
const path = require('path');
const { makePages, ROOT, PHOTOS, PUBLIC } = require('../src/site.js');

const DIST = path.join(ROOT, 'dist');
const publish = process.env.PUBLISH_RECIPES === 'yes';
const pages = makePages(); // also checks every recipe, before the old dist is cleared

fs.rmSync(DIST, { recursive: true, force: true });
fs.mkdirSync(DIST);
// Ask search engines to stay away, and don't let other sites embed this one.
fs.writeFileSync(path.join(DIST, '_headers'), '/*\n  X-Robots-Tag: noindex, nofollow\n  X-Frame-Options: DENY\n  X-Content-Type-Options: nosniff\n');

if (publish) {
  fs.cpSync(PUBLIC, DIST, { recursive: true });
  fs.cpSync(PHOTOS, path.join(DIST, 'photos'), { recursive: true });
  fs.mkdirSync(path.join(DIST, 'recipes'));
  for (const name in pages) fs.writeFileSync(path.join(DIST, name), pages[name]);
  console.log(`Built ${Object.keys(pages).length} pages in dist`);
} else {
  fs.writeFileSync(path.join(DIST, 'index.html'), '<!DOCTYPE html>\n<html lang="en"><meta charset="utf-8"><title>Coming soon</title><p>Coming soon.</p></html>\n');
  console.log('Built the "coming soon" page only. Set PUBLISH_RECIPES=yes to build the recipes.');
}
