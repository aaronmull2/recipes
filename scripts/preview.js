// Shows the site on this computer only, with no login.  Run: npm start   Stop: Ctrl+C
// Pages are remade on every visit, so save a file and refresh to see the change.
const http = require('http');
const fs = require('fs');
const path = require('path');
const { makePages, PHOTOS, PUBLIC } = require('../src/site.js');

const PORT = process.env.PORT || 3000;
const TYPES = { '.css': 'text/css', '.js': 'text/javascript', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp' };

http.createServer((req, res) => {
  const send = (status, type, body) => res.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'no-store' }).end(body);
  try {
    const url = decodeURIComponent(req.url.split('?')[0]);
    const [folder, name] = url.startsWith('/photos/') ? [PHOTOS, url.slice('/photos'.length)] : [PUBLIC, url];
    const file = path.resolve(folder, '.' + path.sep + name);
    const type = TYPES[path.extname(file).toLowerCase()];
    if (type && file.startsWith(folder + path.sep) && fs.existsSync(file)) return send(200, type, fs.readFileSync(file));

    const pages = makePages();
    const page = pages[url === '/' ? 'index.html' : url.slice(1) + '.html'];
    send(page ? 200 : 404, 'text/html; charset=utf-8', page || pages['404.html']);
  } catch (error) {
    console.error(error.message);
    send(500, 'text/plain; charset=utf-8', error.message);
  }
}).listen(PORT, '127.0.0.1', () => console.log(`Preview at http://localhost:${PORT}  (Ctrl+C to stop)`));
