// Build: src/ → dist/index.html (meja kripto langsung), dist/saham.html (SEMUA pasar saham dalam satu berkas) dan dist/kripto.html (riset kripto).
// Tiap berkas mandiri: CSS, JS, dan huruf ditanam; CSP memakai sidik jari skrip.
import { build, transform } from 'esbuild';
import { createHash } from 'node:crypto';
import { mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const src = (...p) => path.join(ROOT, 'src', ...p);

// Urutan berkas gaya = urutan kaskade.
export const STYLES = ['tokens.css', 'base.css', 'layout.css', 'components.css', 'charts.css', 'sections.css', 'desk.css'];
export const FONTS = [
    { family: 'Plus Jakarta Sans', weight: '200 800', file: 'PlusJakartaSans.woff2' },
    { family: 'Fredoka', weight: '300 700', file: 'Fredoka.woff2' },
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

// AI klik (src/js/ai/klik.js): dihubungi hanya sesudah pembuka halaman memasang kuncinya sendiri dan menekan tombol. Satu-satunya alamat halaman saham.
export const KLIK = ['https://api.anthropic.com'];
// Halaman riset kripto: sumber harga langsungnya (src/js/data/quotes.js), ditambah AI klik.
export const LIVE = ['wss://data-stream.binance.vision', 'wss://stream.binance.com:9443', 'https://api.coingecko.com', ...KLIK];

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
// Deret tombol antarhalaman. Ada tiga halaman: meja kripto langsung (index.html), semua pasar saham dalam satu berkas (saham.html),
//  dan riset kripto (kripto.html). Tombol hanya dibuat untuk halaman yang memang dibangun; tombol bekerja bila berkasnya sefolder.
const PAGES = [['index', 'index.html', 'Kripto langsung'], ['saham', 'saham.html', 'Saham dunia'], ['kripto', 'kripto.html', 'Riset kripto']];
function pageNav(have, self) {
    const list = PAGES.filter(([id]) => id === 'index' || have.includes(id));
    if (list.length < 2) return '';
    return '        <nav id="hal" class="hal" aria-label="Halaman lain">' + list.map(([id, href, label]) => `<a href="${href}"${id === self ? ' class="on" aria-current="page"' : ''}>${escHtml(label)}</a>`).join('') + '</nav>';
}

const aiset = () => readFile(src('partials', 'aiset.html'), 'utf8').then((t) => t.trimEnd());        // laci kunci AI klik, sama di ketiga halaman

export async function buildHtml({ minify = true, pages = [], kurs = '' } = {}) {
    const code = await bundle(src('js', 'main.js'), minify), css = await styles(minify);
    const html = fill(await readFile(src('index.html'), 'utf8'), { CSP: cspOf(code, CONNECT.join(' ')), KURS: escHtml(kurs), NAV: pageNav(pages, 'index'), AISET: await aiset(), CSS: css, JS: code });
    return { html, bytes: { js: code.length, css: css.length, html: html.length } };
}

// Laporan keuangan (data/fund/<pasar>.json, lihat tools/market/fundamentals.mjs) ditempelkan ke data harga pasar yang sama sebagai `fund`.
//  Hanya emiten yang harganya ada yang ikut; tanpa berkas laporan, halaman tetap jadi dan menulis bahwa laporannya tidak ada.
export function withFund(data, fund) {
    if (!fund || ![1, 2, 3].includes(fund.v) || fund.market !== data.market || !fund.stocks) return data;
    const stocks = Object.fromEntries(data.stocks.filter((s) => fund.stocks[s.code]).map((s) => [s.code, fund.stocks[s.code]]));
    return { ...data, fund: { fetchedAt: fund.fetchedAt, base: fund.base, fx: fund.fx || {}, source: fund.source, stocks } };
}

// Riset agen (data/agent/<pasar>.json dan data/agent/log.json, lihat tools/agent/) ditempelkan sebagai `agent`. Hanya kode yang harganya ada.
export function withAgent(data, agent, log) {
    const ok = agent && agent.v === 1 && agent.market === data.market && agent.stocks, mine = (Array.isArray(log) ? log : []).filter((e) => e && e.market === data.market);
    if (!ok && !mine.length) return data;
    const codes = new Set([...data.stocks.map((s) => s.code)]);
    const stocks = ok ? Object.fromEntries(Object.entries(agent.stocks).filter(([c]) => codes.has(c))) : {};
    return { ...data, agent: { updatedAt: ok ? agent.updatedAt : null, model: ok ? agent.model : null, stocks, log: mine.map((e) => { const q = { ...e }; delete q.market; return q; }) } };
}

// Yang hanya dipakai pengambil data tidak ikut ditanam: `r` = ingatan beberapa hari terakhir untuk menambal hari yang kosong di sumber.
const bare = (s) => { const q = { ...s }; delete q.r; return q; };
export const forPage = (d) => ({ ...d, bench: bare(d.bench), stocks: d.stocks.map(bare) });

// Halaman saham (semua pasar dalam SATU berkas) atau halaman riset kripto. `list` = isi data/<pasar>.json tiap pasar yang ikut.
//  Tiap pasar ditanam sebagai blok data tersendiri dan baru diurai saat pasarnya dipilih.
export async function buildEquityHtml(list, { minify = true, pages = [], page = 'saham' } = {}) {
    const kripto = page === 'kripto', code = await bundle(src('js', kripto ? 'kripto.js' : 'saham.js'), minify), css = await styles(minify), attr = (s) => escHtml(String(s == null ? '' : s));
    // JSON ditanam sebagai blok data (bukan skrip): "<" ditulis \u003c supaya isi data tidak bisa menutup tag atau membuka tag baru.
    const blocks = list.map((d) => `    <script type="application/json" data-market="${attr(d.market)}" data-short="${attr(d.short)}" data-name="${attr(d.name)}" data-fetched="${attr(d.fetchedAt)}" data-last="${attr(d.lastDay)}">${JSON.stringify(forPage(d)).replace(/</g, '\\u003c')}</script>`).join('\n');
    const title = escHtml(kripto ? 'i2 Kripto • riset: harga langsung, harga terhadap sejarahnya, teknikal, jejak arus, dan catatan agen' : `i2 Saham • ${list.length === 1 ? list[0].short : list.length + ' pasar dalam satu berkas'}: harga, laporan keuangan, teknikal, jejak arus, dan catatan agen`);
    const html = fill(await readFile(src('saham.html'), 'utf8'), { TITLE: title, CSP: cspOf(code, (kripto ? LIVE : KLIK).join(' ')), NET: kripto ? 'Data harian sudah tertanam dan diperbarui lewat build berikutnya. Yang diminta dari luar saat dibuka hanya harga langsung (Binance, CoinGecko); api.anthropic.com hanya dihubungi sesudah tombol AI klik ditekan.' : 'Saat dibuka halaman ini tidak menghubungi siapa pun: data tiap pasar sudah tertanam di dalam berkas dan diperbarui lewat build berikutnya. Satu-satunya alamat yang diizinkan, api.anthropic.com, hanya dihubungi sesudah tombol AI klik ditekan.', NAV: pageNav(pages, page), AISET: await aiset(), CSS: css, JS: code, DATA: blocks });
    return { html, bytes: { js: code.length, css: css.length, html: html.length, data: blocks.length } };
}
// Satu pasar saja (dipakai uji asap).
export const buildMarketHtml = (data, opts = {}) => buildEquityHtml([data], opts);

if (process.argv[1] === fileURLToPath(import.meta.url)) {
    const minify = !process.argv.includes('--dev'), kb = (n) => (n / 1024).toFixed(0) + ' KB', dist = (f) => path.join(ROOT, 'dist', f);
    const json = (...p) => readFile(path.join(ROOT, 'data', ...p), 'utf8').then(JSON.parse, () => null);
    await mkdir(path.join(ROOT, 'dist'), { recursive: true });
    const files = (await readdir(path.join(ROOT, 'data')).catch(() => [])).filter((f) => /^[a-z0-9-]+\.json$/.test(f)).sort(), log = await json('agent', 'log.json');
    const all = []; for (const f of files) all.push(withAgent(withFund(await json(f), await json('fund', f)), await json('agent', f), log));
    // Urutan pasar: IDX dulu (pasar asal pemakainya), lalu menurut abjad nama.
    all.sort((x, y) => (y.market === 'idx') - (x.market === 'idx') || String(x.short).localeCompare(String(y.short), 'id'));
    const stocks = all.filter((d) => d.kind !== 'kripto'), coins = all.filter((d) => d.kind === 'kripto');
    // Kurs cadangan untuk meja kripto langsung: kurs dolar ke rupiah harian dari data pasar kripto (lihat tools/market/fetch.mjs).
    const fx = (coins[0] || all.find((d) => d.currency === 'USD') || {}).idr, kurs = fx && fx.rate > 0 ? fx.rate + '|' + new Date(fx.day * 864e5).toISOString().slice(0, 10) : '';
    const pages = [...(stocks.length ? ['saham'] : []), ...(coins.length ? ['kripto'] : [])];
    const { html, bytes } = await buildHtml({ minify, pages, kurs });
    await writeFile(dist('index.html'), html);
    console.log(`dist/index.html  ${kb(bytes.html)}  (js ${kb(bytes.js)}, css+huruf ${kb(bytes.css)})`);
    for (const [page, list] of [['saham', stocks], ['kripto', coins]]) {
        if (!list.length) { await rm(dist(page + '.html'), { force: true }); continue; }
        const m = await buildEquityHtml(list, { minify, pages, page });
        await writeFile(dist(page + '.html'), m.html);
        console.log(`dist/${page}.html  ${kb(m.bytes.html)}  (${list.length} pasar: ${list.map((d) => d.short).join(', ')}; js ${kb(m.bytes.js)}, data ${kb(m.bytes.data)}, css+huruf ${kb(m.bytes.css)})`);
    }
    // Berkas per pasar dari versi lama (saham-<pasar>.html) tidak dibangun lagi: dibuang supaya tidak tertinggal basi.
    for (const f of await readdir(path.join(ROOT, 'dist'))) if (/^saham-[a-z0-9-]+\.html$/.test(f)) await rm(dist(f));
}
