// Build: src/ → dist/index.html (kripto) dan dist/saham-<pasar>.html (satu berkas per pasar yang punya data/<pasar>.json).
// Tiap berkas mandiri: CSS, JS, dan huruf ditanam; CSP memakai sidik jari skrip.
import { build, transform } from 'esbuild';
import { createHash } from 'node:crypto';
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const src = (...p) => path.join(ROOT, 'src', ...p);

// Urutan berkas gaya = urutan kaskade.
export const STYLES = ['tokens.css', 'base.css', 'layout.css', 'components.css', 'charts.css', 'sections.css'];
export const FONTS = [
    { family: 'Plus Jakarta Sans', weight: '200 800', file: 'PlusJakartaSans.woff2' },
    { family: 'DM Mono', weight: '400', file: 'DMMono-400.woff2' },
    { family: 'DM Mono', weight: '500', file: 'DMMono-500.woff2' },
];
// Satu-satunya alamat yang boleh dihubungi halaman. Menambah sumber data = menambah baris di sini.
export const CONNECT = [
    'https://api.coingecko.com', 'https://api.coinpaprika.com',
    'https://data-api.binance.vision', 'https://api.binance.com',
    'wss://data-stream.binance.vision', 'wss://stream.binance.com:9443',
    'https://api.llama.fi', 'https://stablecoins.llama.fi', 'https://open.er-api.com', 'https://api.github.com',
    'https://markets.newyorkfed.org', 'https://api.gold-api.com', 'https://api.anthropic.com',
];

async function bundle(entry, minify) {
    const js = await build({ entryPoints: [entry], bundle: true, format: 'iife', target: 'es2022', write: false, minify, legalComments: 'none', charset: 'utf8', logLevel: 'warning' });
    // "</script" di dalam teks skrip akan menutup tag lebih awal.
    return js.outputFiles[0].text.trim().replace(/<\/script/gi, '<\\/script');
}
async function styles(minify) {
    const fonts = (await Promise.all(FONTS.map(async (f) => {
        const b64 = (await readFile(src('fonts', f.file))).toString('base64');
        return `@font-face{font-family:'${f.family}';font-style:normal;font-weight:${f.weight};font-display:swap;src:url(data:font/woff2;base64,${b64}) format('woff2')}`;
    }))).join('\n');
    const rawCss = (await Promise.all(STYLES.map((f) => readFile(src('styles', f), 'utf8')))).join('\n');
    return fonts + '\n' + (await transform(rawCss, { loader: 'css', minify })).code.trim();
}
const cspOf = (code, connect) => [
    "default-src 'none'", `script-src 'sha256-${createHash('sha256').update(code, 'utf8').digest('base64')}'`, "style-src 'unsafe-inline'", 'font-src data:', 'img-src data:',
    'connect-src ' + connect, "base-uri 'none'", "form-action 'none'", "object-src 'none'",
].join('; ');
// Fungsi sebagai pengganti: supaya "$&" atau "$1" di dalam kode tidak ditafsirkan oleh replace().
function fill(tpl, parts) {
    const html = Object.entries(parts).reduce((h, [k, v]) => h.replace('{{' + k + '}}', () => v), tpl);
    if (/\{\{[A-Z]+\}\}/.test(html.replace(/<script[\s\S]*?<\/script>/g, ''))) throw new Error('Templat belum terisi penuh');
    return html;
}

const escHtml = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
// Deret tombol antarhalaman (kripto + tiap pasar saham); halaman yang sedang dibuka ditandai. Tiap halaman berdiri sendiri:
//  tombol ini hanya bekerja bila berkas-berkasnya berada di folder yang sama. Tanpa pasar lain, deret tidak ditampilkan.
function marketNav(markets, self = null) {
    const list = markets.filter((m) => /^[a-z0-9-]+$/.test(m.market));
    if (!list.some((m) => m.market !== self)) return self ? '    <nav id="pasar" class="wrap pasar" aria-label="Halaman lain"><a href="index.html">Kripto</a></nav>' : '';
    const a = (href, label, on) => `<a href="${href}"${on ? ' class="on" aria-current="page"' : ''}>${escHtml(label)}</a>`;
    return '    <nav id="pasar" class="wrap pasar" aria-label="Halaman lain"><span>Halaman</span>' + a('index.html', 'Kripto', !self) + list.map((m) => a(`saham-${m.market}.html`, m.short, m.market === self)).join('') + '</nav>';
}

export async function buildHtml({ minify = true, markets = [] } = {}) {
    const code = await bundle(src('js', 'main.js'), minify), css = await styles(minify);
    const html = fill(await readFile(src('index.html'), 'utf8'), { CSP: cspOf(code, CONNECT.join(' ')), NAV: marketNav(markets), CSS: css, JS: code });
    return { html, bytes: { js: code.length, css: css.length, html: html.length } };
}

// Laporan keuangan (data/fund/<pasar>.json, lihat tools/market/fundamentals.mjs) ditempelkan ke data harga pasar yang sama sebagai `fund`.
//  Hanya emiten yang harganya ada yang ikut; tanpa berkas laporan, halaman tetap jadi dan menulis bahwa laporannya tidak ada.
export function withFund(data, fund) {
    if (!fund || (fund.v !== 1 && fund.v !== 2) || fund.market !== data.market || !fund.stocks) return data;
    const stocks = Object.fromEntries(data.stocks.filter((s) => fund.stocks[s.code]).map((s) => [s.code, fund.stocks[s.code]]));
    return { ...data, fund: { fetchedAt: fund.fetchedAt, base: fund.base, fx: fund.fx || {}, source: fund.source, stocks } };
}

// Halaman saham satu pasar. `data` = isi data/<pasar>.json (lihat tools/market/fetch.mjs). Tidak ada alamat yang boleh dihubungi.
export async function buildMarketHtml(data, { minify = true, markets = [] } = {}) {
    const code = await bundle(src('js', 'saham.js'), minify), css = await styles(minify);
    // JSON ditanam sebagai blok data (bukan skrip): "<" ditulis \u003c supaya isi data tidak bisa menutup tag atau membuka tag baru.
    const json = JSON.stringify(data).replace(/</g, '\\u003c');
    const title = escHtml(`i2 Saham • ${data.short}: harga terhadap sejarahnya sendiri, diukur terhadap ${data.bench.name}`);
    const html = fill(await readFile(src('saham.html'), 'utf8'), { TITLE: title, CSP: cspOf(code, "'none'"), NAV: marketNav(markets, data.market), CSS: css, DATA: json, JS: code });
    return { html, bytes: { js: code.length, css: css.length, html: html.length, data: json.length } };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
    const minify = !process.argv.includes('--dev'), kb = (n) => (n / 1024).toFixed(0) + ' KB';
    await mkdir(path.join(ROOT, 'dist'), { recursive: true });
    const files = (await readdir(path.join(ROOT, 'data')).catch(() => [])).filter((f) => /^[a-z0-9-]+\.json$/.test(f)).sort();
    const all = []; for (const f of files) all.push(withFund(JSON.parse(await readFile(path.join(ROOT, 'data', f), 'utf8')), await readFile(path.join(ROOT, 'data', 'fund', f), 'utf8').then(JSON.parse, () => null)));
    // Urutan tombol antarhalaman: IDX dulu (pasar asal pemakainya), lalu menurut abjad nama.
    all.sort((x, y) => (y.market === 'idx') - (x.market === 'idx') || String(x.short).localeCompare(String(y.short), 'id'));
    const markets = all.map((d) => ({ market: d.market, short: d.short }));
    const { html, bytes } = await buildHtml({ minify, markets });
    await writeFile(path.join(ROOT, 'dist', 'index.html'), html);
    console.log(`dist/index.html  ${kb(bytes.html)}  (js ${kb(bytes.js)}, css+huruf ${kb(bytes.css)})`);
    for (const data of all) {
        const out = `saham-${data.market}.html`, m = await buildMarketHtml(data, { minify, markets });
        await writeFile(path.join(ROOT, 'dist', out), m.html);
        console.log(`dist/${out}  ${kb(m.bytes.html)}  (js ${kb(m.bytes.js)}, data ${kb(m.bytes.data)}, css+huruf ${kb(m.bytes.css)})`);
    }
}
