// Build: src/ → dist/index.html (satu berkas mandiri: CSS, JS, dan huruf ditanam; CSP memakai sidik jari skrip).
import { build, transform } from 'esbuild';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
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

export async function buildHtml({ minify = true } = {}) {
    const js = await build({
        entryPoints: [src('js', 'main.js')], bundle: true, format: 'iife', target: 'es2022', write: false,
        minify, legalComments: 'none', charset: 'utf8', logLevel: 'warning',
    });
    // "</script" di dalam teks skrip akan menutup tag lebih awal.
    const code = js.outputFiles[0].text.trim().replace(/<\/script/gi, '<\\/script');
    const fonts = (await Promise.all(FONTS.map(async (f) => {
        const b64 = (await readFile(src('fonts', f.file))).toString('base64');
        return `@font-face{font-family:'${f.family}';font-style:normal;font-weight:${f.weight};font-display:swap;src:url(data:font/woff2;base64,${b64}) format('woff2')}`;
    }))).join('\n');
    const rawCss = (await Promise.all(STYLES.map((f) => readFile(src('styles', f), 'utf8')))).join('\n');
    const css = fonts + '\n' + (await transform(rawCss, { loader: 'css', minify })).code.trim();
    const hash = createHash('sha256').update(code, 'utf8').digest('base64');
    const csp = [
        "default-src 'none'", `script-src 'sha256-${hash}'`, "style-src 'unsafe-inline'", 'font-src data:', 'img-src data:',
        'connect-src ' + CONNECT.join(' '), "base-uri 'none'", "form-action 'none'", "object-src 'none'",
    ].join('; ');
    const tpl = await readFile(src('index.html'), 'utf8');
    // Fungsi sebagai pengganti: supaya "$&" atau "$1" di dalam kode tidak ditafsirkan oleh replace().
    const html = tpl.replace('{{CSP}}', () => csp).replace('{{CSS}}', () => css).replace('{{JS}}', () => code);
    if (/\{\{(CSP|CSS|JS)\}\}/.test(html.slice(0, 2000))) throw new Error('Templat belum terisi penuh');
    return { html, bytes: { js: code.length, css: css.length, html: html.length } };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
    const { html, bytes } = await buildHtml({ minify: !process.argv.includes('--dev') });
    await mkdir(path.join(ROOT, 'dist'), { recursive: true });
    await writeFile(path.join(ROOT, 'dist', 'index.html'), html);
    const kb = (n) => (n / 1024).toFixed(0) + ' KB';
    console.log(`dist/index.html  ${kb(bytes.html)}  (js ${kb(bytes.js)}, css+huruf ${kb(bytes.css)})`);
}
