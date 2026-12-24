// Pengolah data harga saham (dipakai pengambil data dan diuji tanpa jaringan).
//  Satuan waktu: "hari" = hari ke-n sejak 1 Jan 1970 menurut jam bursa; "minggu" = Senin–Minggu, bernomor sejak 1970.
export const DAY = 86400;
export const weekOf = (day) => Math.floor((day + 3) / 7);
export const weekMonday = (w) => w * 7 - 3;
export const sig = (x, n = 6) => (typeof x === 'number' && Number.isFinite(x) ? +x.toPrecision(n) : null);

// Jawaban Yahoo (v8/finance/chart) → baris harian yang bersih. Penutupan sudah disesuaikan untuk stock split, belum untuk dividen.
//  Bila `now` (detik) diberikan dan bursa sedang buka, batang hari itu dibuang: yang disimpan hanya penutupan sesi yang sudah selesai.
const pos = (x) => (typeof x === 'number' && Number.isFinite(x) && x > 0 ? x : null);
const EMPTY = 'penutupan kosong di sumber';
export function parseChart(json, now = null) {
    const r = json && json.chart && json.chart.result && json.chart.result[0];
    if (!r || !Array.isArray(r.timestamp)) throw new Error((json && json.chart && json.chart.error && json.chart.error.description) || 'jawaban tanpa deret harga');
    const off = (r.meta && r.meta.gmtoffset) || 0, q = (r.indicators && r.indicators.quote && r.indicators.quote[0]) || {}, byDay = new Map(), skip = [];
    const reg = r.meta && r.meta.currentTradingPeriod && r.meta.currentTradingPeriod.regular;
    const open = now != null && reg && now >= reg.start && now < reg.end ? reg.start : Infinity;
    r.timestamp.forEach((ts, i) => {
        const c = q.close && q.close[i];
        if (ts >= open) { skip.push([Math.floor((ts + off) / DAY), 'sesi belum tutup']); return; }
        if (!(typeof c === 'number' && Number.isFinite(c) && c > 0)) skip.push([Math.floor((ts + off) / DAY), EMPTY]);
        else byDay.set(Math.floor((ts + off) / DAY), { c, v: (q.volume && q.volume[i]) || 0, h: Math.max(c, pos(q.high && q.high[i]) || c), l: Math.min(c, pos(q.low && q.low[i]) || c) });
    });
    // Sesudah tengah malam waktu bursa sumber mengosongkan penutupan hari sebelumnya selama beberapa jam, padahal harga terakhir sesi itu tetap ada
    //  di ringkasan jawaban yang sama (meta). Dipakai hanya bila harinya persis hari kosong yang paling akhir dan sesinya pasti sudah tutup.
    const m = r.meta || {}, md = Math.floor((m.regularMarketTime + off) / DAY), k = skip.findIndex(([d, why]) => d === md && why === EMPTY);
    if (now != null && reg && m.regularMarketTime < open && k >= 0 && pos(m.regularMarketPrice) && md > Math.max(...byDay.keys())) {
        const c = m.regularMarketPrice; skip.splice(k, 1);
        byDay.set(md, { c, v: pos(m.regularMarketVolume) || 0, h: Math.max(c, pos(m.regularMarketDayHigh) || c), l: Math.min(c, pos(m.regularMarketDayLow) || c) });
    }
    const rows = [...byDay.entries()].sort((a, b) => a[0] - b[0]).map(([day, x]) => ({ day, c: x.c, v: x.v, h: x.h, l: x.l }));
    const ev = r.events || {}, dayOf = (e) => Math.floor((e.date + off) / DAY);
    const div = Object.values(ev.dividends || {}).filter((d) => d.amount > 0).map((d) => [dayOf(d), sig(d.amount)]).sort((a, b) => a[0] - b[0]);
    const split = Object.values(ev.splits || {}).filter((s) => s.numerator > 0 && s.denominator > 0).map((s) => [dayOf(s), s.numerator, s.denominator]).sort((a, b) => a[0] - b[0]);
    // tail  = hari sesudah batang terakhir yang terpakai, beserta alasan ia dibuang: supaya log bisa menjelaskan data yang tertinggal.
    // empty = hari di TENGAH deret yang disebut sumber tetapi penutupannya kosong; ditambal atau dilaporkan oleh repair.mjs.
    const end = rows.length ? rows[rows.length - 1].day : -Infinity, tail = skip.filter(([d]) => d > end), empty = skip.filter(([d, why]) => d < end && why === EMPTY && !byDay.has(d)).map(([d]) => d);
    return { rows, tail, empty, off, div, split, currency: (r.meta && r.meta.currency) || '', name: (r.meta && (r.meta.longName || r.meta.shortName)) || '' };
}

// Titik tunggal yang salah skala (biasanya satu hari, atau satu minggu, yang luput dari penyesuaian stock split): harga melompat atau jatuh
//  jauh, lalu titik berikutnya kembali ke kisaran semula. Titik seperti itu diganti dengan penutupan sebelumnya dan dihitung.
//  Lompatan yang TIDAK kembali dibiarkan apa adanya (bisa saja asli) dan ditandai oleh flagsOf.
function fixSpikes(c, up, down) {
    const out = c.slice(); let fixed = 0;
    for (let i = 1; i < out.length - 1; i++) {
        const a = out[i - 1], r1 = out[i] / a, r2 = out[i + 1] / a;
        if ((r1 > up || r1 < down) && r2 > 0.7 && r2 < 1.43) { out[i] = a; fixed++; }
    }
    return { c: out, fixed };
}
// Harian: lebih dari 2× atau kurang dari separuh dalam sehari.
//  Batang yang ditambal kehilangan rentang hariannya (tertinggi = terendah = penutupan), supaya rentang yang salah skala tidak ikut dihitung.
export function despike(rows) { const f = fixSpikes(rows.map((r) => r.c), 2, 0.5); return { rows: rows.map((r, i) => (f.c[i] === r.c ? r : { ...r, c: f.c[i], h: f.c[i], l: f.c[i] })), fixed: f.fixed }; }
// Mingguan: ambang yang sama dengan tanda "lompat" di flagsOf (2,5× atau 0,4×), untuk galat yang berlangsung beberapa hari dalam satu minggu.
//  `jump` = [naik, turun] bisa diganti per pasar (markets/<pasar>.json: "jump"): di kripto lompatan 2,5× seminggu pernah benar-benar terjadi
//  dan tidak ada stock split yang bisa salah disesuaikan, jadi ambangnya dilonggarkan di sana.
export const JUMP = [2.5, 0.4];
export function despikeWeekly(weekly, jump = JUMP) { const f = fixSpikes(weekly.c, jump[0], jump[1]); return { ...weekly, c: f.c, fixed: f.fixed }; }

// Harian → penutupan mingguan (penutupan terakhir tiap minggu). Minggu tanpa perdagangan memakai penutupan sebelumnya; jumlahnya dicatat.
export function toWeekly(rows) {
    if (!rows.length) return { w0: 0, c: [], filled: 0 };
    const w0 = weekOf(rows[0].day), w1 = weekOf(rows[rows.length - 1].day), c = new Array(w1 - w0 + 1).fill(null);
    rows.forEach((r) => { c[weekOf(r.day) - w0] = r.c; });
    let filled = 0;
    for (let i = 1; i < c.length; i++) if (c[i] == null) { c[i] = c[i - 1]; filled++; }
    return { w0, c: c.map((x) => sig(x)), filled };
}

const median = (a) => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };

// Ringkasan dari data harian: harga terakhir, rentang 52 minggu, dan nilai transaksi harian tengah (ukuran likuiditas).
//  quoteVol: volume sumber sudah dalam mata uang (aset kripto), jadi tidak dikalikan harga lagi.
export function dailyStats(rows, quoteVol = false) {
    if (!rows.length) return { last: null, lastDay: null, hi52: null, lo52: null, mdv: null };
    const last = rows[rows.length - 1], yr = rows.filter((r) => r.day > last.day - 365), cs = yr.map((r) => r.c);
    return { last: sig(last.c), lastDay: last.day, hi52: sig(Math.max(...cs)), lo52: sig(Math.min(...cs)), mdv: sig(median(rows.slice(-60).map((r) => (quoteVol ? r.v : r.c * r.v))), 3) };
}

// Tanda bahaya mutu data. Halaman menampilkannya apa adanya; saham bertanda tidak ikut uji mundur.
export function flagsOf(weekly, stats, benchLastDay, fixed = 0, jump = JUMP) {
    const f = [], c = weekly.c;
    if (fixed) f.push('tambal:' + fixed);
    let jumps = 0;
    for (let i = 1; i < c.length; i++) { const r = c[i] / c[i - 1]; if (r > jump[0] || r < jump[1]) jumps++; }
    if (jumps) f.push('lompat:' + jumps);
    if (stats.lastDay != null && benchLastDay != null && stats.lastDay < benchLastDay - 10) f.push('basi:' + (benchLastDay - stats.lastDay));
    if (c.length < 156) f.push('pendek:' + c.length);
    if (weekly.filled > c.length * 0.05) f.push('bolong:' + weekly.filled);
    return f;
}

// ---------- teknikal dan jejak arus (dari data HARIAN) ----------
// Semua angka di bawah dihitung pengambil data dari seluruh riwayat harian, lalu hanya ringkasannya yang disimpan.
//  Artinya (naik, turun, akumulasi, distribusi) ditentukan di halaman: src/js/domain/technical.js.
const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);
const smaAt = (c, n) => (c.length >= n ? mean(c.slice(-n)) : null);
function emaSeries(c, n) { const k = 2 / (n + 1), out = []; let e = null; c.forEach((v, i) => { e = i < n - 1 ? null : i === n - 1 ? mean(c.slice(0, n)) : v * k + e * (1 - k); out.push(e); }); return out; }

// Penutupan terakhir pada atau sebelum `day`; null bila riwayatnya belum sepanjang itu atau celahnya lebih dari 14 hari.
function closeAt(rows, day) { for (let i = rows.length - 1; i >= 0; i--) if (rows[i].day <= day) return day - rows[i].day <= 14 ? rows[i].c : null; return null; }

// Ringkasan teknikal harian. null bila riwayatnya kurang dari 60 hari bursa.
//  ma20/50/200 = rata-rata sederhana • rsi = RSI 14 hari (Wilder) • macd/macdS = MACD 12-26 dan garis sinyal 9 • macdH5 = selisih keduanya 5 hari lalu
//  atr = rentang harian rata-rata 14 hari ÷ harga • lo60/hi60 = terendah dan tertinggi 60 hari
//  r21/r63/r126 = hasil 1, 3, 6 bulan, dihitung menurut TANGGAL (30, 91, 182 hari), bukan jumlah batang: satu hari yang hilang di sumber menggeser
//  hitungan batang, dan pernah membalik tanda hasil 1 bulan 24 saham (22 Des 2026).
//  cross = hari bursa sejak MA50 memotong MA200 (positif: ke atas, negatif: ke bawah; null bila tidak ada dalam 250 hari)
export function technical(rows) {
    const n = rows.length; if (n < 60) return null;
    const c = rows.map((r) => r.c), last = c[n - 1], ret = (days) => { const b = closeAt(rows, rows[n - 1].day - days); return b ? sig(last / b - 1, 4) : null; };
    let up = 0, dn = 0; const from = Math.max(1, n - 250);
    for (let i = from; i < n; i++) { const d = c[i] - c[i - 1], g = Math.max(d, 0), l = Math.max(-d, 0), k = i - from; if (k < 14) { up += g / 14; dn += l / 14; } else { up = (up * 13 + g) / 14; dn = (dn * 13 + l) / 14; } }
    const rsi = up + dn > 0 ? 100 * up / (up + dn) : 50;
    const tail = c.slice(-400), e12 = emaSeries(tail, 12), e26 = emaSeries(tail, 26), line = tail.map((_, i) => (e26[i] == null ? null : e12[i] - e26[i])).filter((v) => v != null), sigl = emaSeries(line, 9);
    const m = line.length, macd = m ? line[m - 1] : null, macdS = m ? sigl[m - 1] : null, h5 = m > 5 && sigl[m - 6] != null ? line[m - 6] - sigl[m - 6] : null;
    let atr = null; for (let i = Math.max(1, n - 120); i < n; i++) { const r = rows[i], pc = c[i - 1], tr = Math.max(r.h - r.l, Math.abs(r.h - pc), Math.abs(r.l - pc)); atr = atr == null ? tr : (atr * 13 + tr) / 14; }
    let cross = null;
    if (n >= 201) { const diff = (end) => mean(c.slice(end - 50, end)) - mean(c.slice(end - 200, end)), now = Math.sign(diff(n)); for (let k = 1; k <= 250 && n - k >= 200; k++) if (Math.sign(diff(n - k)) !== now && now !== 0) { cross = now * k; break; } }
    const w = rows.slice(-60), v5 = mean(rows.slice(-5).map((r) => r.v)), v60 = mean(w.map((r) => r.v));
    return {
        ma20: sig(smaAt(c, 20), 5), ma50: sig(smaAt(c, 50), 5), ma200: sig(smaAt(c, 200), 5), rsi: sig(rsi, 3),
        macd: sig(macd / last, 3), macdS: sig(macdS / last, 3), macdH5: h5 == null ? null : sig(h5 / last, 3), atr: sig(atr / last, 3),
        r21: ret(30), r63: ret(91), r126: ret(182), lo60: sig(Math.min(...w.map((r) => r.l)), 5), hi60: sig(Math.max(...w.map((r) => r.h)), 5), cross, vr: v60 > 0 ? sig(v5 / v60, 3) : null,
    };
}

// Jejak arus dari harga dan volume harian: pengganti kasar untuk "bandarmology". Ini BUKAN data broker: siapa yang membeli tidak terlihat.
//  cmf20/cmf60 = Chaikin Money Flow: volume ditimbang letak penutupan dalam rentang harinya (+1 tutup di puncak, −1 di dasar)
//  net20/net60 = (volume hari naik − volume hari turun) ÷ jumlah keduanya • spU/spD = hari bervolume > 2,5× nilai tengah 60 hari, saat naik/turun (20 hari)
//  vr = volume 5 hari ÷ volume 60 hari • p20/p60 = perubahan harga 20 dan 60 hari bursa. null bila kurang dari 65 hari atau sumbernya tanpa volume.
//  holes = hari bursa yang penutupannya kosong di sumber: tetap dihitung sebagai hari, supaya "20 hari" berarti 20 hari bursa yang sebenarnya.
export function flow(rows, holes = []) {
    const n = rows.length; if (n < 65) return null;
    const w60 = rows.slice(-60); if (w60.filter((r) => r.v > 0).length < 40) return null;
    const cmf = (k) => { let a = 0, b = 0; for (const r of rows.slice(-k)) { const rg = r.h - r.l; a += (rg > 0 ? (2 * r.c - r.h - r.l) / rg : 0) * r.v; b += r.v; } return b > 0 ? sig(a / b, 3) : null; };
    const net = (k) => { let u = 0, d = 0; for (let i = n - k; i < n; i++) { const x = rows[i].c - rows[i - 1].c; if (x > 0) u += rows[i].v; else if (x < 0) d += rows[i].v; } return u + d > 0 ? sig((u - d) / (u + d), 3) : null; };
    const med = median(w60.map((r) => r.v)); let spU = 0, spD = 0;
    for (let i = n - 20; i < n; i++) if (med > 0 && rows[i].v > 2.5 * med) { if (rows[i].c >= rows[i - 1].c) spU++; else spD++; }
    const v5 = mean(rows.slice(-5).map((r) => r.v)), v60 = mean(w60.map((r) => r.v)), days = rows.slice(-130).map((r) => r.day).concat(holes).sort((a, b) => a - b), chg = (k) => { const b = closeAt(rows, days[days.length - 1 - k]); return b ? sig(rows[n - 1].c / b - 1, 4) : null; };
    return { cmf20: cmf(20), cmf60: cmf(60), net20: net(20), net60: net(60), spU, spD, vr: v60 > 0 ? sig(v5 / v60, 3) : null, p20: chg(20), p60: chg(60) };
}

// Ekor data harian untuk grafik jangka pendek: penutupan dan volume `n` hari bursa terakhir. t = selisih hari tiap titik dari t0.
export function dailyTail(rows, n = 130) { const t = rows.slice(-n); return t.length < 20 ? null : { t0: t[0].day, t1: t[t.length - 1].day, t: t.map((r) => r.day - t[0].day), c: t.map((r) => sig(r.c, 5)), v: t.map((r) => sig(r.v, 3) || 0) }; }

// ---------- laporan keuangan ----------
// Pos yang diambil, dengan nama cadangan bila nama pertama kosong. ALIR = selama satu periode (tahunan dan 12 bulan terakhir);
//  POSISI = pada satu tanggal neraca (tahunan dan kuartal terakhir).
export const F_KEYS = {
    rev: ['TotalRevenue', 'OperatingRevenue'], ni: ['NetIncomeCommonStockholders', 'NetIncome'], eps: ['DilutedEPS', 'BasicEPS'], ocf: ['OperatingCashFlow', 'CashFlowFromContinuingOperatingActivities'], fcf: ['FreeCashFlow'],
    debt: ['TotalDebt'], cash: ['CashCashEquivalentsAndShortTermInvestments', 'CashAndCashEquivalents'], eq: ['StockholdersEquity'], sh: ['OrdinarySharesNumber', 'ShareIssued'],
};
export const F_FLOW = ['rev', 'ni', 'eps', 'ocf', 'fcf'], F_STOCK = ['debt', 'cash', 'eq', 'sh'];
export const fundTypes = () => [
    ...[...F_FLOW, ...F_STOCK].flatMap((k) => F_KEYS[k].map((n) => 'annual' + n)),
    ...F_FLOW.flatMap((k) => F_KEYS[k].map((n) => 'trailing' + n)),
    ...F_STOCK.flatMap((k) => F_KEYS[k].map((n) => 'quarterly' + n)),
];

// Jawaban Yahoo (fundamentals-timeseries) → { cur, fy: [{ d, rev, ni, eps, ocf, fcf, debt, cash, eq, sh }], ttm, bs }.
//  fy  = sampai 5 tahun buku terakhir, urut lama → baru; d = tanggal tutup buku.
//  ttm = pos alir 12 bulan terakhir (bila sumber punya); bs = pos neraca kuartal terakhir (bila ada).
//  cur = mata uang LAPORAN, yang bisa berbeda dari mata uang harga saham. Angka dalam mata uang lain dibuang, tidak dicampur.
export function parseTimeseries(json) {
    const res = json && json.timeseries && json.timeseries.result;
    if (!Array.isArray(res)) {
        const e = (json && json.timeseries && json.timeseries.error) || (json && json.finance && json.finance.error);
        throw new Error((e && (e.description || e.code)) || 'jawaban tanpa deret laporan');
    }
    const got = new Map();
    for (const r of res) {
        const type = r && r.meta && Array.isArray(r.meta.type) && r.meta.type[0], arr = type && r[type];
        if (!Array.isArray(arr)) continue;
        const rows = arr.filter((e) => e && e.reportedValue && Number.isFinite(e.reportedValue.raw) && /^\d{4}-\d\d-\d\d$/.test(e.asOfDate))
            .map((e) => ({ d: e.asOfDate, v: e.reportedValue.raw, cur: e.currencyCode || '', p: e.periodType || '' })).sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : 0));
        if (rows.length) got.set(type, rows);
    }
    const pick = (prefix, key, period) => { for (const n of F_KEYS[key]) { const a = (got.get(prefix + n) || []).filter((e) => !period || !e.p || e.p === period); if (a.length) return a; } return []; };
    const all = [...F_FLOW, ...F_STOCK], ann = Object.fromEntries(all.map((k) => [k, pick('annual', k, '12M')]));
    const lead = ann.ni.length ? ann.ni : ann.rev;
    if (!lead.length) throw new Error('tanpa laporan tahunan');
    // Pos tanpa kode mata uang (sumbernya tidak selalu menulisnya, misalnya pada laba per saham) dianggap semata uang dengan laporannya.
    const cur = lead[lead.length - 1].cur, ok = (e) => e && (e.cur === cur || e.cur === ''), val = (a, d) => { const e = a.find((x) => x.d === d); return ok(e) ? sig(e.v, 5) : null; };
    const dates = [...new Set([...ann.ni, ...ann.rev].filter(ok).map((e) => e.d))].sort().slice(-5);
    const fy = dates.map((d) => ({ d, ...Object.fromEntries(all.map((k) => [k, val(ann[k], d)])) }));
    const tr = Object.fromEntries(F_FLOW.map((k) => [k, pick('trailing', k)])), tLead = tr.ni.length ? tr.ni : tr.rev, tD = tLead.length ? tLead[tLead.length - 1].d : null;
    const ttm = tD && tD >= dates[dates.length - 1] ? { d: tD, ...Object.fromEntries(F_FLOW.map((k) => [k, val(tr[k], tD)])) } : null;
    const qt = Object.fromEntries(F_STOCK.map((k) => [k, pick('quarterly', k)])), qD = qt.eq.length ? qt.eq[qt.eq.length - 1].d : null;
    const bs = qD && qD >= dates[dates.length - 1] && ok(qt.eq[qt.eq.length - 1]) ? { d: qD, ...Object.fromEntries(F_STOCK.map((k) => [k, val(qt[k], qD)])) } : null;
    return { cur, fy, ttm, bs };
}
