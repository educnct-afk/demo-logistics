// node build.js : bundles src/ into dist/index.html, one file that opens by double-click or from any web host, with no network requests.
const fs = require('fs'), f = n => __dirname + '/src/' + n, r = n => fs.readFileSync(f(n), 'utf8'), b64 = n => fs.readFileSync(f(n)).toString('base64');
const font = (n, range) => `@font-face{font-family:"Geist Variable";font-weight:100 900;font-display:swap;src:url(data:font/woff2;base64,${b64('vendor/' + n)}) format("woff2");unicode-range:${range}}`;
const fonts = font('geist-latin-ext-wght-normal.woff2', 'U+0100-02BA,U+20A0-20AB,U+20AD-20C0') + font('geist-latin-wght-normal.woff2', 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD');
const icon = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><rect width="24" height="24" rx="5" fill="#171717"/><path transform="translate(4.8 4.4) scale(.6)" d="M4 10a8 8 0 0 1 16 0v.5H4zM4 13h16v8H4z" fill="#f5b800"/></svg>';
fs.mkdirSync(__dirname + '/dist', { recursive: true });
fs.writeFileSync(__dirname + '/dist/index.html', `<!DOCTYPE html>
<html lang="en" data-theme="light"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Vertical logistics suite</title>
<meta name="description" content="A demo of one logistics suite: sales, dispatch, the driver app, finance and HR work on one shipment record.">
<link rel="icon" href="data:image/svg+xml,${encodeURIComponent(icon)}">
<script>try{document.documentElement.dataset.theme=localStorage.getItem('vertical-theme')||(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light')}catch(e){}</script>
<style>${fonts}${r('base.css')}${r('app.css').replace('url(signin.jpg)', `url(data:image/jpeg;base64,${b64('signin.jpg')})`)}</style></head><body><div id="app"></div><dialog id="modal" aria-labelledby="mt"></dialog><div id="toasts" class="dm-toasts" role="status"></div>
<script>${r('vendor/three.js')}</script><script>${r('engine.js')}</script><script>(() => {${['vendor/icons.js', 'lib.js', 'pages-ops.js', 'pages-hr.js', 'guide.js', 'auto.js', '3d/tools.js', '3d/film.js', '3d/truck.js', '3d/world.js', '3d/trip.js', 'homes.js', 'app.js'].map(r).join('\n')}})();</script></body></html>`);
