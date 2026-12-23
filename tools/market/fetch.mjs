// Pengambil data harga saham satu pasar → data/<pasar>.json. Dijalankan GitHub Actions dua kali sehari (lihat .github/workflows/market-data.yml).
//  Sumber: titik "chart" Yahoo Finance. Ini BUKAN API resmi: bisa berubah atau menolak kapan saja, dan datanya untuk pemakaian pribadi.
//  Bila pembanding gagal atau terlalu banyak saham gagal, berkas lama TIDAK ditimpa: halaman tetap memakai data terakhir yang baik.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { DAY, JUMP, dailyStats, dailyTail, despike, despikeWeekly, flagsOf, flow, keepNewer, parseChart, sig, technical, toWeekly } from './lib.mjs';

const ROOT = path.dirname(path.dirname(path.dirname(fileURLToPath(import.meta.url))));
const YEARS = 20, PAUSE = 400, TRIES = 3, MIN_OK = 0.6;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const note = (kind, title, msg) => console.log(`::${kind} title=${title}::${String(msg).replace(/\r?\n/g, ' ')}`);

async function chart(symbol, p1, p2) {
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?period1=${p1}&period2=${p2}&interval=1d&events=div%2Csplits`;
    let err;
    for (let k = 0; k < TRIES; k++) {
        if (k) await sleep(2000 * 2 ** k);
        try {
            const res = await fetch(url, { headers: { 'User-Agent': 'i2-market-fetch/1.0', Accept: 'application/json' }, signal: AbortSignal.timeout(30000) });
            if (res.status === 404) throw Object.assign(new Error('HTTP 404 (simbol tidak dikenal)'), { final: true });
            if (!res.ok) throw new Error('HTTP ' + res.status);
            return parseChart(await res.json(), Math.floor(Date.now() / 1000));
        } catch (e) { err = e; if (e.final) break; }
    }
    throw err;
}

const id = process.argv[2];
if (!id) { console.error('Pakai: node tools/market/fetch.mjs <pasar>'); process.exit(2); }
const profile = JSON.parse(await readFile(path.join(ROOT, 'markets', id + '.json'), 'utf8'));
const now = Math.floor(Date.now() / 1000), p1 = now - Math.round(YEARS * 365.25 * DAY);

// Pembanding boleh punya cadangan (benchmark.fallback) bila simbol utamanya tidak ada di sumber. Catatan (note) ikut ke halaman.
let bench, B = profile.benchmark;
try { bench = await chart(B.symbol, p1, now); }
catch (e) {
    if (!B.fallback) { note('error', 'Pembanding gagal', `${B.symbol}: ${e.message}. Berkas data lama tidak diubah.`); process.exit(1); }
    note('warning', 'Pembanding utama gagal', `${B.symbol}: ${e.message}. Memakai cadangan ${B.fallback.symbol}.`);
    B = B.fallback;
    try { bench = await chart(B.symbol, p1, now); }
    catch (e2) { note('error', 'Pembanding gagal', `${B.symbol}: ${e2.message}. Berkas data lama tidak diubah.`); process.exit(1); }
}
const JMP = Array.isArray(profile.jump) && profile.jump.length === 2 && profile.jump[0] > 1 && profile.jump[1] > 0 && profile.jump[1] < 1 ? profile.jump : JUMP;
const QV = !!profile.volumeInQuote, extras = (rows) => { const tk = technical(rows), fl = flow(rows), d = dailyTail(rows); return { ...(tk ? { tk } : {}), ...(fl ? { fl } : {}), ...(d ? { d } : {}) }; };
const tailTxt = (d) => d.tail.slice(-5).map(([day, why]) => new Date(day * DAY * 1000).toISOString().slice(0, 10) + ' ' + why).join('; ');
const bRows = despike(bench.rows).rows, bStats = dailyStats(bRows, QV), bW = toWeekly(bRows);

// Saham yang diperdagangkan dalam mata uang lain (misalnya saham berdolar AS di bursa Singapura atau London) tidak diikutkan:
//  harganya tidak bisa ditulis atau dibandingkan dengan indeks pasar itu tanpa kurs.
const wantCur = profile.sourceCurrency || profile.currency;
const file = path.join(ROOT, 'data', id + '.json');
let old = null; try { old = JSON.parse(await readFile(file, 'utf8')); } catch { /* belum ada */ }
// Data tidak boleh mundur: bila sumber kali ini kehilangan hari yang sudah pernah terbaca, berkas lama lebih baik daripada yang baru.
if (old && old.lastDay > bStats.lastDay) { note('warning', 'Sumber mundur', `${profile.short}: sumber hanya sampai ${new Date(bStats.lastDay * DAY * 1000).toISOString().slice(0, 10)}${bench.tail.length ? ` (${tailTxt(bench)})` : ''}, data yang ada lebih baru. Berkas data lama tidak diubah.`); process.exit(0); }
const oldBy = new Map(((old && old.stocks) || []).map((x) => [x.code, x])), stocks = [], failed = [], kept = [];
for (const t of profile.tickers) {
    await sleep(PAUSE);
    try {
        const d = await chart(t.symbol || t.code + profile.suffix, p1, now), clean = despike(d.rows), w = despikeWeekly(toWeekly(clean.rows), JMP), s = dailyStats(clean.rows, QV);
        if (w.c.length < 8) throw new Error('riwayat terlalu pendek');
        if (d.currency && d.currency !== wantCur) throw new Error(`harganya dalam ${d.currency}, bukan ${wantCur}`);
        const fresh = { code: t.code, name: t.name, sector: t.sector, w0: w.w0, c: w.c, last: s.last, lastDay: s.lastDay, hi52: s.hi52, lo52: s.lo52, mdv: s.mdv, div: d.div, split: d.split, flags: flagsOf(w, s, bStats.lastDay, clean.fixed + w.fixed, JMP), ...(t.self ? { self: true } : {}), ...extras(clean.rows) }, row = keepNewer(fresh, oldBy.get(t.code), bStats.lastDay);
        if (row !== fresh) kept.push(t.code);
        stocks.push(row);
    } catch (e) { failed.push({ code: t.code, error: e.message }); }
}

const okShare = stocks.length / profile.tickers.length;
if (okShare < MIN_OK) { note('error', 'Terlalu banyak saham gagal', `${failed.length} dari ${profile.tickers.length} gagal (${failed.slice(0, 5).map((f) => f.code + ': ' + f.error).join('; ')}). Berkas data lama tidak diubah.`); process.exit(1); }

// Kurs ke rupiah, hanya untuk TAMPILAN (tombol IDR): 1 satuan mata uang harga = berapa rupiah. Pence (GBX) = seperseratus pound.
//  Gagal mengambil kurs tidak menggagalkan data harga: kurs terakhir yang baik dipakai lagi, dan halaman menulis tanggalnya.
let idr = null;
if (profile.currency !== 'IDR') {
    const from = profile.currency === 'GBX' ? 'GBP' : profile.currency, k = profile.currency === 'GBX' ? 0.01 : 1;
    try {
        const d = await chart(from + 'IDR=X', now - 14 * DAY, now), last = d.rows[d.rows.length - 1];
        if (!last || !(last.c > 0) || (d.currency && d.currency !== 'IDR')) throw new Error('kurs tidak terbaca' + (d.tail.length ? ` (${tailTxt(d)})` : ''));
        idr = { rate: sig(last.c * k), day: last.day };
    } catch (e) { idr = (old && old.idr) || null; note('warning', 'Kurs rupiah gagal diambil', `${profile.short}: ${e.message}. ${idr ? 'Memakai kurs terakhir.' : 'Tombol IDR tidak akan aktif.'}`); }
}

const body = {
    v: 1, market: profile.id, short: profile.short, name: profile.name, ...(profile.kind ? { kind: profile.kind } : {}), currency: profile.currency, ...(idr ? { idr } : {}), universe: profile.universe,
    source: 'Yahoo Finance (titik data tidak resmi)', lastDay: bStats.lastDay,
    bench: { symbol: B.symbol, name: B.name, ...(B.note ? { note: B.note } : {}), w0: bW.w0, c: bW.c, last: bStats.last, ...extras(bRows) },
    stocks, failed,
};
const same = old && JSON.stringify({ ...old, fetchedAt: 0 }) === JSON.stringify({ ...body, fetchedAt: 0 });
if (!same) { await mkdir(path.dirname(file), { recursive: true }); await writeFile(file, JSON.stringify({ ...body, fetchedAt: new Date().toISOString() }) + '\n'); }

const flagged = stocks.filter((s) => s.flags.length).map((s) => s.code + ' (' + s.flags.join(', ') + ')');
const lastDate = new Date(bStats.lastDay * DAY * 1000).toISOString().slice(0, 10);
note('notice', 'Data ' + profile.short, `${stocks.length} dari ${profile.tickers.length} saham terambil; ${B.name} (${B.symbol}) ${bW.c.length} minggu sampai ${lastDate}; ${same ? 'tidak ada perubahan' : 'berkas diperbarui'}.`);
if (bench.tail.length) note('notice', 'Hari yang belum dipakai', `${profile.short}: ${tailTxt(bench)}.`);
if (kept.length) note('notice', 'Penutupan lama dipertahankan', `${kept.join(', ')}: sumber kali ini kehilangan hari yang sudah pernah terbaca.`);
if (failed.length) note('warning', 'Saham gagal diambil', failed.map((f) => f.code + ': ' + f.error).join('; '));
if (flagged.length) note('warning', 'Tanda mutu data', flagged.join('; '));
