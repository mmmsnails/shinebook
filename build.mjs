// Builds the standalone edition into docs/, ready for any static host.
import { build } from 'esbuild';
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto';
const out = 'docs', nm = 'node_modules/';
fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out + '/vendor', { recursive: true });
const cp = (a, b) => fs.copyFileSync(a, path.join(out, b));
for (const f of ['app.js', 'app.css', 'catalog.js', 'logic.js', 'pdf.js', 'pdf.worker.js']) cp(f, f);
for (const f of ['connect.js', 'web.css', 'firebase-config.js', 'icon-180.png', 'icon-512.png']) cp('web/' + f, f);
cp(nm + 'jspdf/dist/jspdf.umd.min.js', 'vendor/jspdf.js'); cp(nm + 'exceljs/dist/exceljs.min.js', 'vendor/exceljs.js');
cp(nm + 'jsqr/dist/jsQR.js', 'vendor/jsqr.js'); cp(nm + 'qrcode-generator/qrcode.js', 'vendor/qrcode.js');
await build({ entryPoints: ['web/fb.entry.js'], bundle: true, minify: true, format: 'iife', globalName: 'FB', target: 'safari16', outfile: out + '/vendor/firebase.js', legalComments: 'linked' });
let h = fs.readFileSync('index.html', 'utf8');
h = h.replace('<link rel="stylesheet" href="app.css">', '<link rel="stylesheet" href="app.css">\n<link rel="stylesheet" href="web.css">\n<link rel="manifest" href="manifest.webmanifest">\n<link rel="apple-touch-icon" href="icon-180.png">\n<link rel="icon" href="icon-180.png">\n<meta name="theme-color" content="#1b3fd6">\n<meta name="referrer" content="no-referrer">')
  .replace(/<meta name="claude:search"[^>]*>\n/, '')
  .replace('<script src="app.js"></script>', ['firebase-config.js', 'vendor/firebase.js', 'vendor/qrcode.js', 'vendor/jsqr.js', 'connect.js', 'app.js'].map(f => `<script src="${f}"></script>`).join('\n'));
fs.writeFileSync(out + '/index.html', h); fs.writeFileSync(out + '/.nojekyll', '');
fs.writeFileSync(out + '/manifest.webmanifest', JSON.stringify({ name: 'Shinebook', short_name: 'Shinebook', start_url: './', scope: './', display: 'standalone', background_color: '#1b3fd6', theme_color: '#1b3fd6', icons: [{ src: 'icon-180.png', sizes: '180x180', type: 'image/png' }, { src: 'icon-512.png', sizes: '512x512', type: 'image/png' }] }));
const files = fs.readdirSync(out, { recursive: true }).filter(f => fs.statSync(path.join(out, f)).isFile() && !/nojekyll|LEGAL/.test(f)).sort();
const hash = crypto.createHash('sha256'); for (const f of files) hash.update(f).update(fs.readFileSync(path.join(out, f)));
fs.writeFileSync(out + '/sw.js', fs.readFileSync('web/sw.js', 'utf8').replace('__BUILD__', hash.digest('hex').slice(0, 12)).replace('__FILES__', JSON.stringify(['./', ...files.filter(f => f !== 'index.html')])));
console.log('built', files.length, 'files');
