// Unduh data mentah untuk uji mundur ke research/cache/ (tidak di-commit; bisa diulang kapan saja).
//   node tools/backtest/fetch.mjs            → harga mingguan semua pasangan USDT yang PERNAH ada di Binance, termasuk yang sudah dihapus
//   node tools/backtest/fetch.mjs --llama    → tambah riwayat fee, pendapatan, dan stablecoin dari DefiLlama
// Sumber harga: arsip publik Binance (data.binance.vision), dibaca lewat bucket S3-nya. Arsip ini menyimpan simbol yang
// sudah dihapus dari bursa; itu yang membuat uji mundur tidak hanya berisi koin yang selamat.
// Di belakang proxy: jalankan dengan NODE_USE_ENV_PROXY=1.
import { inflateRawSync } from 'node:zlib';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), CACHE = path.join(ROOT, 'research/cache');
const S3 = 'https://s3-ap-northeast-1.amazonaws.com/data.binance.vision', PRE = 'data/spot/monthly/klines/';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function get(url, as) {
    for (let i = 0; ; i++) {
        try { const r = await fetch(url); if (r.status === 404) return null; if (!r.ok) throw new Error('HTTP ' + r.status); return as === 'buf' ? Buffer.from(await r.arrayBuffer()) : as === 'json' ? await r.json() : await r.text(); }
        catch (e) { if (i >= 4) throw new Error(url + ': ' + e.message); await sleep(400 * 2 ** i); }
    }
}
async function pool(items, n, fn) { let i = 0; const out = new Array(items.length); await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) { const k = i++; out[k] = await fn(items[k], k); } })); return out; }
async function s3list(prefix, delimiter) {
    const prefixes = [], keys = [];
    for (let marker = ''; ;) {
        const xml = await get(S3 + '?prefix=' + encodeURIComponent(prefix) + (delimiter ? '&delimiter=%2F' : '') + (marker ? '&marker=' + encodeURIComponent(marker) : ''));
        for (const m of xml.matchAll(/<CommonPrefixes><Prefix>([^<]+)<\/Prefix>/g)) prefixes.push(m[1]);
        for (const m of xml.matchAll(/<Key>([^<]+)<\/Key>/g)) keys.push(m[1]);
        if (!/<IsTruncated>true/.test(xml)) break;
        const nm = xml.match(/<NextMarker>([^<]+)<\/NextMarker>/); marker = nm ? nm[1] : keys[keys.length - 1];
    }
    return { prefixes, keys };
}
// Berkas zip berisi satu CSV. Dibaca lewat direktori pusat supaya ukuran yang ditulis di belakang (data descriptor) tetap terbaca.
export function unzipOne(buf) {
    let e = buf.length - 22; while (e >= 0 && buf.readUInt32LE(e) !== 0x06054b50) e--;
    if (e < 0) throw new Error('bukan zip');
    const cd = buf.readUInt32LE(e + 16), method = buf.readUInt16LE(cd + 10), csize = buf.readUInt32LE(cd + 20), lho = buf.readUInt32LE(cd + 42);
    const start = lho + 30 + buf.readUInt16LE(lho + 26) + buf.readUInt16LE(lho + 28), raw = buf.subarray(start, start + csize);
    return (method === 0 ? raw : inflateRawSync(raw)).toString('utf8');
}
// Baris CSV Binance → [waktuBuka(ms), tertinggi, penutupan, volumeDalamUSDT]. Sejak 2025 arsip spot memakai mikrodetik.
export function parseCsv(txt) {
    const out = [];
    for (const ln of txt.split('\n')) { const c = ln.split(','); let t = +c[0]; if (!(t > 0) || c.length < 8) continue; if (t > 1e14) t = Math.round(t / 1000); const h = +c[2], cl = +c[4], q = +c[7]; if (h > 0 && cl > 0) out.push([t, h, cl, q >= 0 ? q : 0]); }
    return out;
}

async function prices() {
    await mkdir(path.join(CACHE, 'klines'), { recursive: true });
    const all = (await s3list(PRE, true)).prefixes.map((p) => p.slice(PRE.length, -1)), syms = all.filter((s) => /USDT$/.test(s));
    console.log('simbol di arsip:', all.length, '• pasangan USDT:', syms.length);
    let done = 0;
    await pool(syms, 6, async (sym) => {
        const file = path.join(CACHE, 'klines', sym + '.json');
        if (!existsSync(file)) {
            const keys = (await s3list(PRE + sym + '/1w/', false)).keys.filter((k) => /\.zip$/.test(k));
            const parts = await pool(keys, 8, async (k) => { const b = await get(S3 + '/' + k, 'buf'); return b ? parseCsv(unzipOne(b)) : []; });
            const seen = new Map(); parts.flat().forEach((r) => seen.set(r[0], r));
            await writeFile(file, JSON.stringify([...seen.values()].sort((a, b) => a[0] - b[0])));
        }
        if (++done % 50 === 0) console.log('  ' + done + ' / ' + syms.length);
    });
    const outAll = {}; for (const sym of syms) { const ks = JSON.parse(await readFile(path.join(CACHE, 'klines', sym + '.json'), 'utf8')); if (ks.length) outAll[sym] = ks; }
    await writeFile(path.join(CACHE, 'klines.json'), JSON.stringify(outAll));
    console.log('selesai: ' + Object.keys(outAll).length + ' simbol berisi data → research/cache/klines.json');
}

// DefiLlama: daftar protokol (untuk memetakan ke simbol token), lalu riwayat harian fee dan pendapatan tiap protokol, dan stablecoin per jaringan.
async function llama() {
    const L = 'https://api.llama.fi', dir = path.join(CACHE, 'llama'); await mkdir(path.join(dir, 'fees'), { recursive: true }); await mkdir(path.join(dir, 'stable'), { recursive: true });
    const save = async (f, v) => writeFile(path.join(dir, f), JSON.stringify(v));
    const protos = await get(L + '/protocols', 'json'); await save('protocols.json', protos.map((p) => ({ name: p.name, slug: p.slug, symbol: p.symbol, gecko_id: p.gecko_id, parent: p.parentProtocol || null, category: p.category, chain: p.chain })));
    const ch = await get(L + '/v2/chains', 'json'); await save('chains.json', ch.map((c) => ({ name: c.name, symbol: c.tokenSymbol, gecko_id: c.gecko_id })));       // nama rantai → kode koinnya
    const ov = await get(L + '/overview/fees?excludeTotalDataChart=true&excludeTotalDataChartBreakdown=true', 'json'); await save('fees-overview.json', ov.protocols.map((p) => ({ name: p.name, slug: p.slug, displayName: p.displayName, category: p.category, parent: p.parentProtocol || null, protocolType: p.protocolType, total1y: p.total1y, total30d: p.total30d, totalAllTime: p.totalAllTime })));
    const list = ov.protocols.filter((p) => p.slug && (p.totalAllTime || 0) > 1e6); console.log('protokol dengan fee > US$1 juta sepanjang masa:', list.length);
    let done = 0;
    await pool(list, 4, async (p) => {
        const file = path.join(dir, 'fees', p.slug + '.json');
        if (!existsSync(file)) {
            const one = async (type) => { try { const j = await get(L + '/summary/fees/' + encodeURIComponent(p.slug) + '?dataType=' + type, 'json'); return j && Array.isArray(j.totalDataChart) ? j.totalDataChart.map((r) => [r[0] * 1000, +r[1] || 0]) : null; } catch { return null; } };
            await writeFile(file, JSON.stringify({ fees: await one('dailyFees'), rev: await one('dailyRevenue') })); await sleep(150);
        }
        if (++done % 100 === 0) console.log('  ' + done + ' / ' + list.length);
    });
    const chains = await get('https://stablecoins.llama.fi/stablecoinchains', 'json'); await save('stablechains.json', chains.map((c) => ({ name: c.name, usd: c.totalCirculatingUSD && c.totalCirculatingUSD.peggedUSD })));
    await pool(chains.filter((c) => c.totalCirculatingUSD && c.totalCirculatingUSD.peggedUSD > 5e7), 3, async (c) => {
        const file = path.join(dir, 'stable', c.name.replace(/[^\w.-]+/g, '_') + '.json');
        if (existsSync(file)) return;
        try { const j = await get('https://stablecoins.llama.fi/stablecoincharts/' + encodeURIComponent(c.name), 'json'); await writeFile(file, JSON.stringify(j.map((r) => [+r.date * 1000, r.totalCirculatingUSD && r.totalCirculatingUSD.peggedUSD || 0]))); } catch (e) { console.log('  lewati stablecoin ' + c.name + ': ' + e.message); }
    });
    console.log('DefiLlama selesai → research/cache/llama/');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) { if (process.argv.includes('--llama')) await llama(); else await prices(); }
