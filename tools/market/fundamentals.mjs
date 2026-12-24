// Pengambil laporan keuangan satu pasar → data/fund/<pasar>.json. Dijalankan GitHub Actions sesudah pengambil harga.
//  Sumber: titik "fundamentals-timeseries" Yahoo Finance: sama tidak resminya dengan titik harga, dan hanya memuat beberapa tahun terakhir.
//  Laporan keuangan berubah tiap kuartal, bukan tiap hari: berkas yang umurnya belum MAX_AGE hari dilewati (paksa dengan FUND_FORCE=1).
//  Skrip ini tidak pernah menggagalkan alur: bila sumber menolak, berkas lama dibiarkan dan halaman tetap menulis tanggal laporannya.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { DAY, fundTypes, parseChart, parseTimeseries } from './lib.mjs';
import { pickRate } from './repair.mjs';

const ROOT = path.dirname(path.dirname(path.dirname(fileURLToPath(import.meta.url))));
const V = 3, YEARS = 6, PAUSE = process.env.MARKET_PAUSE ? +process.env.MARKET_PAUSE : 400, TRIES = 2, MAX_AGE = 6, MIN_OK = 0.5, PROBE = 5;
const UA = { 'User-Agent': 'i2-market-fetch/1.0', Accept: 'application/json' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const note = (kind, title, msg) => console.log(`::${kind} title=${title}::${String(msg).replace(/\r?\n/g, ' ')}`);

async function get(url) {
    let err;
    for (let k = 0; k < TRIES; k++) {
        if (k) await sleep(3000 * k);
        try {
            const res = await fetch(url, { headers: UA, signal: AbortSignal.timeout(30000) });
            if (!res.ok) {
                const body = (await res.text().catch(() => '')).replace(/\s+/g, ' ').slice(0, 160);
                throw Object.assign(new Error(`HTTP ${res.status}${body ? ' (' + body + ')' : ''}`), { final: res.status === 404 || res.status === 401 || res.status === 403 });
            }
            return await res.json();
        } catch (e) { err = e; if (e.final) break; }
    }
    throw err;
}
const statements = async (symbol, p1, p2) => parseTimeseries(await get(`https://query1.finance.yahoo.com/ws/fundamentals-timeseries/v1/finance/timeseries/${encodeURIComponent(symbol)}?symbol=${encodeURIComponent(symbol)}&type=${fundTypes().join('%2C')}&period1=${p1}&period2=${p2}`));
// Kurs penutupan terakhir: 1 satuan `from` = berapa `to`, diuji silang lewat dolar (repair.mjs: pickRate). Dipakai hanya untuk PER dan PBV emiten yang
//  melapor dalam mata uang lain.
async function fxRate(from, to, now) {
    const leg = async (a, b) => { if (a === b) return []; await sleep(PAUSE); const d = parseChart(await get(`https://query1.finance.yahoo.com/v8/finance/chart/${a}${b}%3DX?period1=${now - 12 * DAY}&period2=${now}&interval=1d`)); return d.currency && d.currency !== b ? [] : d.rows; };
    const soft = (p) => p.catch(() => []), direct = await soft(leg(from, to)), usd = [from, to].includes('USD'), q = pickRate(direct, usd ? [] : await soft(leg('USD', to)), usd ? [] : await soft(leg('USD', from)));
    if (!q) throw new Error('kurs tidak terbaca');
    if (q.via === 'silang') note('warning', 'Kurs dihitung lewat dolar', `${from} ke ${to}: ${q.gap == null ? 'kurs langsung tidak terbaca' : `kurs langsung berselisih ${(q.gap * 100).toFixed(1)}%`}; dipakai ${q.rate}.`);
    return { rate: q.rate, day: q.day };
}

// Yang sudah diketahui tentang satu emiten, dari profil pasarnya (markets/<pasar>.json); semuanya opsional:
//  unitsPerShare = berapa unit yang diperdagangkan setara satu saham di laporan (CDI, kelas saham pecahan)
//  shOk          = jumlah sahamnya memang pernah melompat tanpa stock split (restrukturisasi), jadi penjaga jumlah saham tidak menolaknya
//  eqWhy         = ekuitas di sumber diketahui salah, beserta alasannya: ekuitasnya dikosongkan, dan halaman menulis alasan itu
const known = (f, t) => ({
    ...f, ...(t.eqWhy ? { fy: f.fy.map((y) => ({ ...y, eq: null })), bs: f.bs && { ...f.bs, eq: null }, eqWhy: t.eqWhy } : {}),
    ...(t.unitsPerShare > 0 ? { units: t.unitsPerShare } : {}), ...(t.shOk ? { shOk: true } : {}),
});

const id = process.argv[2];
if (!id) { console.error('Pakai: node tools/market/fundamentals.mjs <pasar>'); process.exit(2); }
const profile = JSON.parse(await readFile(path.join(ROOT, 'markets', id + '.json'), 'utf8'));
if (profile.kind === 'kripto') { console.log(`Laporan keuangan ${profile.short}: aset kripto tidak punya laporan keuangan, dilewati.`); process.exit(0); }
const file = path.join(ROOT, 'data', 'fund', id + '.json'), codes = profile.tickers.map((t) => t.code);
let old = null; try { old = JSON.parse(await readFile(file, 'utf8')); } catch { /* belum ada */ }
const ageDays = old && old.fetchedAt ? (Date.now() - new Date(old.fetchedAt).getTime()) / 864e5 : Infinity;
const covers = old && old.v === V && codes.every((c) => (old.stocks && old.stocks[c]) || (old.failed || []).some((f) => f.code === c));
if (covers && ageDays < MAX_AGE && !process.env.FUND_FORCE) {
    // Keterangan dari profil pasar (shOk, eqWhy, unitsPerShare) tidak perlu menunggu laporannya diambil ulang. fetchedAt tidak berubah.
    const next = { ...old, stocks: Object.fromEntries(Object.entries(old.stocks).map(([c, f]) => { const t = profile.tickers.find((x) => x.code === c); return [c, t ? known(f, t) : f]; })) };
    if (JSON.stringify(next) !== JSON.stringify(old)) { await writeFile(file, JSON.stringify(next) + '\n'); console.log(`Laporan keuangan ${profile.short}: keterangan dari profil pasar diperbarui.`); }
    console.log(`Laporan keuangan ${profile.short}: berkas berumur ${ageDays.toFixed(1)} hari, dilewati.`); process.exit(0);
}

const now = Math.floor(Date.now() / 1000), p1 = now - Math.round(YEARS * 365.25 * DAY);
const stocks = {}, failed = [];
for (const [i, t] of profile.tickers.entries()) {
    await sleep(PAUSE);
    try { stocks[t.code] = known(await statements(t.symbol || t.code + profile.suffix, p1, now), t); }
    catch (e) { failed.push({ code: t.code, error: e.message }); }
    // Bila beberapa permintaan pertama semuanya ditolak, sumbernya sedang menolak: berhenti, jangan mengetuk ratusan kali.
    if (i + 1 === PROBE && failed.length === PROBE) { note('warning', 'Laporan keuangan ' + profile.short + ' tidak terambil', `${PROBE} permintaan pertama gagal (${failed[0].code}: ${failed[0].error}). Berkas lama tidak diubah.`); process.exit(0); }
}
const got = Object.keys(stocks).length;
if (got / codes.length < MIN_OK) { note('warning', 'Laporan keuangan ' + profile.short + ' terlalu sedikit', `${got} dari ${codes.length} terambil (${failed.slice(0, 4).map((f) => f.code + ': ' + f.error).join('; ')}). Berkas lama tidak diubah.`); process.exit(0); }
// Yang gagal kali ini memakai laporan dari pengambilan sebelumnya, bila ada.
for (const f of failed) if (old && old.stocks && old.stocks[f.code]) stocks[f.code] = known(old.stocks[f.code], profile.tickers.find((t) => t.code === f.code));

// Mata uang harga: GBX (pence) dihitung lewat pound. Kurs diambil untuk tiap mata uang laporan yang berbeda dari mata uang harga.
const base = profile.currency === 'GBX' ? 'GBP' : profile.currency, fx = {}, fxFailed = [];
for (const cur of [...new Set(Object.values(stocks).map((s) => s.cur))].filter((c) => /^[A-Z]{3}$/.test(c) && c !== base).sort()) {
    await sleep(PAUSE);
    try { fx[cur] = await fxRate(cur, base, now); } catch (e) { fxFailed.push(cur + ': ' + e.message); }
}

const body = { v: V, market: profile.id, base, source: 'Yahoo Finance (titik data tidak resmi)', fx, stocks, failed };
await mkdir(path.dirname(file), { recursive: true });
await writeFile(file, JSON.stringify({ ...body, fetchedAt: new Date().toISOString() }) + '\n');

const list = Object.values(stocks), withTtm = list.filter((s) => s.ttm).length, withBs = list.filter((s) => s.bs).length, years = list.map((s) => s.fy.length).sort((a, b) => a - b)[list.length >> 1];
const foreign = Object.entries(stocks).filter(([, s]) => s.cur !== base).length;
note('notice', 'Laporan keuangan ' + profile.short, `${got} dari ${codes.length} emiten; nilai tengah ${years} tahun buku; ${withTtm} punya angka 12 bulan terakhir; ${withBs} punya neraca kuartalan; ${foreign} melapor dalam mata uang selain ${base}${Object.keys(fx).length ? ' (kurs: ' + Object.entries(fx).map(([c, x]) => c + ' ' + x.rate).join(', ') + ')' : ''}; ${list.filter((s) => s.fy[s.fy.length - 1].eps != null).length} punya laba per saham.`);
if (failed.length) note('warning', 'Laporan keuangan gagal diambil', profile.short + ': ' + failed.map((f) => f.code + ': ' + f.error).join('; ').slice(0, 900));
if (fxFailed.length) note('warning', 'Kurs gagal diambil', profile.short + ': ' + fxFailed.join('; '));
