// Pengambil data harga saham satu pasar → data/<pasar>.json. Dijalankan GitHub Actions dua kali sehari (lihat .github/workflows/market-data.yml).
//  Sumber: titik "chart" Yahoo Finance. Ini BUKAN API resmi: bisa berubah atau menolak kapan saja, dan datanya untuk pemakaian pribadi.
//  Bila pembanding gagal atau terlalu banyak saham gagal, berkas lama TIDAK ditimpa: halaman tetap memakai data terakhir yang baik.
import { appendFileSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { DAY, JUMP, dailyStats, dailyTail, despike, despikeWeekly, flagsOf, flow, parseChart, sig, technical, toWeekly } from './lib.mjs';
import { RP, addDividends, askable, calendarOf, daysTxt, holesOf, keepNewer, patchHoles, peakOf, pickRate, previousClose, remember, rememberDays, reuse, specials, trimFlat, yearEnds } from './repair.mjs';

const ROOT = path.dirname(path.dirname(path.dirname(fileURLToPath(import.meta.url))));
const YEARS = 20, PAUSE = process.env.MARKET_PAUSE ? +process.env.MARKET_PAUSE : 400, TRIES = 3, MIN_OK = 0.6;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// GitHub hanya menampilkan beberapa anotasi per langkah, dan satu pengambilan penuh menghasilkan puluhan: yang perlu dibaca ikut ditulis ke ringkasan jalan.
const note = (kind, title, msg, ringkas = kind !== 'notice') => {
    const t = String(msg).replace(/\r?\n/g, ' '); console.log(`::${kind} title=${title}::${t}`);
    if (ringkas && process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `- **${title}** ${t}\n`);
};

async function ask(symbol, p1, p2) {
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?period1=${p1}&period2=${p2}&interval=1d&events=div%2Csplits`;
    let err;
    for (let k = 0; k < TRIES; k++) {
        if (k) await sleep(2000 * 2 ** k);
        try {
            const res = await fetch(url, { headers: { 'User-Agent': 'i2-market-fetch/1.0', Accept: 'application/json' }, signal: AbortSignal.timeout(30000) });
            if (res.status === 404) throw Object.assign(new Error('HTTP 404 (simbol tidak dikenal)'), { final: true });
            if (!res.ok) throw new Error('HTTP ' + res.status);
            return await res.json();
        } catch (e) { err = e; if (e.final) break; }
    }
    throw err;
}
const chart = async (symbol, p1, p2) => parseChart(await ask(symbol, p1, p2), Math.floor(Date.now() / 1000));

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
const QV = !!profile.volumeInQuote, FLOOR = profile.floor > 0 ? profile.floor : 0;
const tailTxt = (d) => d.tail.slice(-5).map(([day, why]) => daysTxt([day]) + ' ' + why).join('; '), benchDay = bench.rows.length ? bench.rows[bench.rows.length - 1].day : 0;

// Saham yang diperdagangkan dalam mata uang lain (misalnya saham berdolar AS di bursa Singapura atau London) tidak diikutkan:
//  harganya tidak bisa ditulis atau dibandingkan dengan indeks pasar itu tanpa kurs.
const wantCur = profile.sourceCurrency || profile.currency;
const file = path.join(ROOT, 'data', id + '.json');
let old = null; try { old = JSON.parse(await readFile(file, 'utf8')); } catch { /* belum ada */ }
// Data tidak boleh mundur: bila sumber kali ini kehilangan hari yang sudah pernah terbaca, berkas lama lebih baik daripada yang baru.
if (old && old.lastDay > benchDay) { note('warning', 'Sumber mundur', `${profile.short}: sumber hanya sampai ${daysTxt([benchDay])}${bench.tail.length ? ` (${tailTxt(bench)})` : ''}, data yang ada lebih baru. Berkas data lama tidak diubah.`); process.exit(0); }

// Putaran pertama: ambil semua dulu. Hari yang kosong di satu seri baru bisa dikenali sesudah seri lain di pasar yang sama terbaca.
const oldBy = new Map(((old && old.stocks) || []).map((x) => [x.code, x])), raw = new Map(), failed = [], stale = [], kept = [];
for (const t of profile.tickers) {
    await sleep(PAUSE);
    try {
        const d = await chart(t.symbol || t.code + profile.suffix, p1, now);
        if (d.currency && d.currency !== wantCur) throw Object.assign(new Error(`harganya dalam ${d.currency}, bukan ${wantCur}`), { final: true });
        if (d.rows.length < 40) throw Object.assign(new Error('riwayat terlalu pendek'), { final: true });
        raw.set(t.code, d);
    } catch (e) { const back = reuse(oldBy.get(t.code), e, benchDay); failed.push({ code: t.code, error: e.message, ...(back ? { lama: back.lastDay } : {}) }); if (back) stale.push(t.code); }
}
if (raw.size / profile.tickers.length < MIN_OK) { note('error', 'Terlalu banyak saham gagal', `${failed.length} dari ${profile.tickers.length} gagal (${failed.slice(0, 5).map((f) => f.code + ': ' + f.error).join('; ')}). Berkas data lama tidak diubah.`); process.exit(1); }

// Putaran kedua: tambal hari kosong dari berkas lama; yang tersisa ditanyakan sekali lagi ke ringkasan sumber. Indeks dicoba dulu: bila untuk indeks
//  pun sumbernya melompati hari itu, sahamnya tidak ditanyakan (tidak mengetuk ratusan kali untuk jawaban yang sama).
const cal = rememberDays(calendarOf([bench, ...raw.values()].map((d) => d.rows)), old ? [old.bench, ...old.stocks] : []), asked = new Map(), mended = new Map(), lost = new Map(), count = (m, days) => days.forEach((d) => m.set(d, (m.get(d) || 0) + 1));
async function whole(symbol, d, before, isBench = false) {
    const p = patchHoles(d.rows, holesOf(d.rows, d.empty, cal), before), extra = [];
    for (const day of askable(p.rows, p.left).filter((x) => x > benchDay - RP.KEEP)) {
        if (!isBench && asked.get(day) === false) continue;
        await sleep(PAUSE);
        try {
            // Rentang dimulai pada hari bursa pertama sesudah lubang; penutupan sebelum rentang itu ada di ringkasan jawabannya.
            const next = p.rows.find((r) => r.day > day), j = await ask(symbol, next.day * DAY - d.off, now), m = j && j.chart && j.chart.result && j.chart.result[0] && j.chart.result[0].meta;
            const row = previousClose(p.rows, day, m && m.chartPreviousClose); if (isBench) asked.set(day, !!row); if (row) extra.push(row);
        } catch { if (isBench) asked.set(day, false); }
    }
    const got = extra.map((r) => r.day), left = p.left.filter((x) => !got.includes(x)), rows = got.length ? p.rows.concat(extra).sort((a, b) => a.day - b.day) : p.rows;
    count(mended, [...p.filled, ...got]); count(lost, left);
    return { rows, patched: [...p.filled, ...got], left };
}
// extras: ringkasan harian satu seri. g = hari bursa yang penutupannya tidak ada di sumber, r = baris lengkap untuk menambal lain kali (tidak ikut ke halaman).
const extras = (rows, w) => {
    const tk = technical(rows), fl = flow(rows, w.left), d = dailyTail(rows), g = d ? w.left.filter((x) => x >= d.t0) : [];
    return { ...(tk ? { tk } : {}), ...(fl ? { fl } : {}), ...(d ? { d } : {}), ye: yearEnds(rows), ...(g.length ? { g } : {}), r: remember(rows, w.patched) };
};
const bWhole = await whole(B.symbol, bench, old && old.bench, true), bRows = despike(bWhole.rows).rows, bStats = dailyStats(bRows, QV), bW = toWeekly(bRows);
const stocks = [], khusus = (t) => { const l = specials(t.khusus); return l.length ? { khusus: l } : {}; };
for (const t of profile.tickers) {
    const d = raw.get(t.code), before = oldBy.get(t.code);
    if (!d) { if (stale.includes(t.code)) stocks.push({ ...before, name: t.name, sector: t.sector, ...khusus(t) }); continue; }
    const wh = await whole(t.symbol || t.code + profile.suffix, d, before), spikes = despike(wh.rows), cut = trimFlat(spikes.rows, FLOOR), rows = cut.rows, w = despikeWeekly(toWeekly(rows), JMP), s = dailyStats(rows, QV);
    if (w.c.length < 8) { failed.push({ code: t.code, error: 'riwayat terlalu pendek' }); continue; }
    const fresh = {
        code: t.code, name: t.name, sector: t.sector, w0: w.w0, c: w.c, last: s.last, lastDay: s.lastDay, hi52: s.hi52, lo52: s.lo52, mdv: s.mdv, pk: peakOf(rows), div: addDividends(d.div, t.dividen), split: d.split,
        flags: [...flagsOf(w, s, bStats.lastDay, spikes.fixed + w.fixed, JMP), ...cut.flags], ...(t.self ? { self: true } : {}), ...khusus(t), ...extras(rows, wh),
    }, row = keepNewer(fresh, before, bStats.lastDay);
    if (row !== fresh) kept.push(t.code);
    stocks.push(row);
}

// Kurs ke rupiah, hanya untuk TAMPILAN (tombol IDR): 1 satuan mata uang harga = berapa rupiah. Pence (GBX) = seperseratus pound.
//  Kurs langsung diuji silang lewat dolar (repair.mjs: pickRate). Gagal mengambil kurs tidak menggagalkan data harga: kurs terakhir yang baik
//  dipakai lagi, dan halaman menulis tanggalnya.
let idr = null;
if (profile.currency !== 'IDR') {
    const from = profile.currency === 'GBX' ? 'GBP' : profile.currency, k = profile.currency === 'GBX' ? 0.01 : 1, why = [];
    const leg = async (pair, to) => { await sleep(PAUSE); try { const d = await chart(pair, now - 14 * DAY, now); if (d.currency && d.currency !== to) throw new Error('mata uangnya ' + d.currency); if (!d.rows.length) throw new Error('kosong' + (d.tail.length ? ` (${tailTxt(d)})` : '')); return d.rows; } catch (e) { why.push(pair + ' ' + e.message); return []; } };
    const direct = await leg(from + 'IDR=X', 'IDR'), usd = from === 'USD' ? [] : await leg('USDIDR=X', 'IDR'), cur = from === 'USD' ? [] : await leg('USD' + from + '=X', from), prev = old && old.idr, q = pickRate(direct, usd, cur, prev ? { rate: prev.rate / k, day: prev.day } : null);
    if (q) idr = { rate: sig(q.rate * k), day: q.day, ...(q.via === 'silang' ? { silang: q.why } : q.via === 'lama' && prev.silang ? { silang: prev.silang } : {}) };
    else { idr = (old && old.idr) || null; note('warning', 'Kurs rupiah gagal diambil', `${profile.short}: ${why.join('; ')}. ${idr ? 'Memakai kurs terakhir.' : 'Tombol IDR tidak akan aktif.'}`); }
    if (q && q.via === 'lama') note('warning', 'Kurs tidak bisa diuji silang', `${profile.short}: ${from}IDR=X ${sig(q.rate * (1 + q.gap))} berselisih ${(q.gap * 100).toFixed(1)}% dari kurs terakhir (${why.join('; ')}); kurs lama ${q.rate} (${daysTxt([q.day])}) dipertahankan.`);
    if (q && q.lone && from !== 'USD') note('warning', 'Kurs tidak bisa diuji silang', `${profile.short}: ${why.join('; ')}. ${from}IDR=X ${q.rate} dipakai tanpa pembanding.`);
    if (q && q.via === 'silang') note(q.why === 'beda' ? 'warning' : 'notice', 'Kurs dihitung lewat dolar', `${profile.short}: ${from}IDR=X ${{ kosong: 'tidak terbaca', tertinggal: 'tertinggal', beda: `berselisih ${((q.gap || 0) * 100).toFixed(1)}% dari kurs silangnya` }[q.why]}; dipakai USDIDR ÷ USD${from} = ${q.rate} (${daysTxt([q.day])}).`);
    if (idr && Math.floor(now / DAY) - idr.day > RP.FX_OLD) note('warning', 'Kurs rupiah sudah tua', `${profile.short}: kurs terakhir ${daysTxt([idr.day])}.`);
}

const body = {
    v: 1, market: profile.id, short: profile.short, name: profile.name, ...(profile.kind ? { kind: profile.kind } : {}), currency: profile.currency, ...(idr ? { idr } : {}), universe: profile.universe,
    source: 'Yahoo Finance (titik data tidak resmi)', lastDay: bStats.lastDay,
    bench: { symbol: B.symbol, name: B.name, ...(B.note ? { note: B.note } : {}), w0: bW.w0, c: bW.c, last: bStats.last, ...extras(bRows, bWhole) },
    stocks, failed,
};
const same = old && JSON.stringify({ ...old, fetchedAt: 0 }) === JSON.stringify({ ...body, fetchedAt: 0 });
if (!same) { await mkdir(path.dirname(file), { recursive: true }); await writeFile(file, JSON.stringify({ ...body, fetchedAt: new Date().toISOString() }) + '\n'); }

const flagged = stocks.filter((s) => s.flags.length).map((s) => s.code + ' (' + s.flags.join(', ') + ')');
const lastDate = daysTxt([bStats.lastDay]), seri = raw.size + 1, per = (m) => [...m.entries()].sort((a, b) => a[0] - b[0]).slice(-8).map(([d, n]) => `${daysTxt([d])} (${n} dari ${seri} seri)`).join(', ');
note('notice', 'Data ' + profile.short, `${raw.size} dari ${profile.tickers.length} saham terambil; ${B.name} (${B.symbol}) ${bW.c.length} minggu sampai ${lastDate}; ${same ? 'tidak ada perubahan' : 'berkas diperbarui'}.`);
if (bench.tail.length) note('notice', 'Hari yang belum dipakai', `${profile.short}: ${tailTxt(bench)}.`, true);
if (mended.size) note('notice', 'Hari kosong ditambal', `${profile.short}: ${per(mended)}.`);
if (lost.size) note([...lost.values()].some((n) => n > seri / 2) ? 'warning' : 'notice', 'Hari bursa kosong di sumber', `${profile.short}: ${per(lost)}.`);
if (stale.length) note('warning', 'Memakai data lama', `${stale.join(', ')}: gagal diambil kali ini, baris lamanya dipertahankan.`);
if (kept.length) note('notice', 'Penutupan lama dipertahankan', `${kept.join(', ')}: sumber kali ini kehilangan hari yang sudah pernah terbaca.`);
if (failed.length) note('warning', 'Saham gagal diambil', failed.map((f) => f.code + ': ' + f.error).join('; '));
if (flagged.length) note('warning', 'Tanda mutu data', flagged.join('; '));
