// Pengolah data harga saham (dipakai pengambil data dan diuji tanpa jaringan).
//  Satuan waktu: "hari" = hari ke-n sejak 1 Jan 1970 menurut jam bursa; "minggu" = Senin–Minggu, bernomor sejak 1970.
export const DAY = 86400;
export const weekOf = (day) => Math.floor((day + 3) / 7);
export const weekMonday = (w) => w * 7 - 3;
export const sig = (x, n = 6) => (typeof x === 'number' && Number.isFinite(x) ? +x.toPrecision(n) : null);

// Jawaban Yahoo (v8/finance/chart) → baris harian yang bersih. Penutupan sudah disesuaikan untuk stock split, belum untuk dividen.
//  Bila `now` (detik) diberikan dan bursa sedang buka, batang hari itu dibuang: yang disimpan hanya penutupan sesi yang sudah selesai.
export function parseChart(json, now = null) {
    const r = json && json.chart && json.chart.result && json.chart.result[0];
    if (!r || !Array.isArray(r.timestamp)) throw new Error((json && json.chart && json.chart.error && json.chart.error.description) || 'jawaban tanpa deret harga');
    const off = (r.meta && r.meta.gmtoffset) || 0, q = (r.indicators && r.indicators.quote && r.indicators.quote[0]) || {}, byDay = new Map();
    const reg = r.meta && r.meta.currentTradingPeriod && r.meta.currentTradingPeriod.regular;
    const open = now != null && reg && now >= reg.start && now < reg.end ? reg.start : Infinity;
    r.timestamp.forEach((ts, i) => {
        const c = q.close && q.close[i];
        if (ts >= open) return;
        if (typeof c === 'number' && Number.isFinite(c) && c > 0) byDay.set(Math.floor((ts + off) / DAY), { c, v: (q.volume && q.volume[i]) || 0 });
    });
    const rows = [...byDay.entries()].sort((a, b) => a[0] - b[0]).map(([day, x]) => ({ day, c: x.c, v: x.v }));
    const ev = r.events || {}, dayOf = (e) => Math.floor((e.date + off) / DAY);
    const div = Object.values(ev.dividends || {}).filter((d) => d.amount > 0).map((d) => [dayOf(d), sig(d.amount)]).sort((a, b) => a[0] - b[0]);
    const split = Object.values(ev.splits || {}).filter((s) => s.numerator > 0 && s.denominator > 0).map((s) => [dayOf(s), s.numerator, s.denominator]).sort((a, b) => a[0] - b[0]);
    return { rows, div, split, currency: (r.meta && r.meta.currency) || '', name: (r.meta && (r.meta.longName || r.meta.shortName)) || '' };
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
export function despike(rows) { const f = fixSpikes(rows.map((r) => r.c), 2, 0.5); return { rows: rows.map((r, i) => ({ ...r, c: f.c[i] })), fixed: f.fixed }; }
// Mingguan: ambang yang sama dengan tanda "lompat" di flagsOf (2,5× atau 0,4×), untuk galat yang berlangsung beberapa hari dalam satu minggu.
export function despikeWeekly(weekly) { const f = fixSpikes(weekly.c, 2.5, 0.4); return { ...weekly, c: f.c, fixed: f.fixed }; }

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
export function dailyStats(rows) {
    if (!rows.length) return { last: null, lastDay: null, hi52: null, lo52: null, mdv: null };
    const last = rows[rows.length - 1], yr = rows.filter((r) => r.day > last.day - 365), cs = yr.map((r) => r.c);
    return { last: sig(last.c), lastDay: last.day, hi52: sig(Math.max(...cs)), lo52: sig(Math.min(...cs)), mdv: sig(median(rows.slice(-60).map((r) => r.c * r.v)), 3) };
}

// Tanda bahaya mutu data. Halaman menampilkannya apa adanya; saham bertanda tidak ikut uji mundur.
export function flagsOf(weekly, stats, benchLastDay, fixed = 0) {
    const f = [], c = weekly.c;
    if (fixed) f.push('tambal:' + fixed);
    let jumps = 0;
    for (let i = 1; i < c.length; i++) { const r = c[i] / c[i - 1]; if (r > 2.5 || r < 0.4) jumps++; }
    if (jumps) f.push('lompat:' + jumps);
    if (stats.lastDay != null && benchLastDay != null && stats.lastDay < benchLastDay - 10) f.push('basi:' + (benchLastDay - stats.lastDay));
    if (c.length < 156) f.push('pendek:' + c.length);
    if (weekly.filled > c.length * 0.05) f.push('bolong:' + weekly.filled);
    return f;
}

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
