// ====================================================================
// SAHAM — hitungan murni untuk halaman saham per pasar. Tidak tahu apa-apa tentang layar atau jaringan.
//  Seri harga = { w0, c }: penutupan mingguan berurutan, w0 = nomor minggu pertama (Senin–Minggu sejak 1970), tanpa lubang.
//  Dua pertanyaan dijawab terpisah, supaya "murah" tidak tertukar dengan "bagus":
//    1. HARGA: dibanding sejarahnya sendiri, saham ini sedang murah atau mahal?  → cheapness()
//    2. REKAM JEJAK: dalam 3, 5, dan 10 tahun, ia mengalahkan indeks pasarnya atau tidak?  → track()
//  backtest() lalu memeriksa apakah "murah" menurut ukuran (1) pernah berarti apa-apa di pasar ini.
// ====================================================================
import { fin } from '../core/util.js';

export const EQ = { MA: 200, MIN_HIST: 260, CHEAP: 0.2, DEAR: 0.8, STEP: 13, SPANS: [156, 260, 520], MIN_BUCKET: 30, MIN_YEARS: 5, MIN_YEAR_OBS: 5, MIN_STOCK_OBS: 4, GAP: 13, AGREE: 0.7 };
export const weekMonday = (w) => w * 7 - 3;                       // hari ke-n sejak 1970 untuk Senin minggu w
export const lastW = (s) => s.w0 + s.c.length - 1;
export const at = (s, w) => { const i = w - s.w0; return i >= 0 && i < s.c.length ? s.c[i] : null; };
export const median = (a) => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
export function quantile(sorted, q) { if (!sorted.length) return null; const p = (sorted.length - 1) * q, i = Math.floor(p), f = p - i; return i + 1 < sorted.length ? sorted[i] + (sorted[i + 1] - sorted[i]) * f : sorted[i]; }

export function ret(s, weeks, wEnd = lastW(s)) { const a = at(s, wEnd - weeks), b = at(s, wEnd); return a > 0 && b > 0 ? b / a - 1 : null; }
// Selisih terhadap pembanding, secara nisbah: +10% berarti uang di saham ini jadi 1,10× uang di indeks pada rentang yang sama.
// Akhir rentang bawaan = minggu terakhir yang ADA DI KEDUA seri: di awal minggu harga saham sering sudah masuk minggu baru sementara indeksnya
//  belum (atau sebaliknya), dan tanpa ini seluruh perbandingan menjadi kosong.
export function excess(s, b, weeks, wEnd = Math.min(lastW(s), lastW(b))) { const rs = ret(s, weeks, wEnd), rb = ret(b, weeks, wEnd); return rs == null || rb == null ? null : (1 + rs) / (1 + rb) - 1; }

export function fromPeak(s) {
    let peak = 0, peakW = s.w0;
    s.c.forEach((x, i) => { if (x >= peak) { peak = x; peakW = s.w0 + i; } });
    return { dd: peak > 0 ? s.c[s.c.length - 1] / peak - 1 : null, peak, peakW };
}
export function maxDrawdown(s, weeks) {
    const c = weeks ? s.c.slice(-weeks) : s.c; let peak = 0, worst = 0;
    for (const x of c) { if (x > peak) peak = x; else if (peak > 0) worst = Math.min(worst, x / peak - 1); }
    return worst;
}
export function volAnn(s, weeks = 104) {
    const c = s.c.slice(-(weeks + 1)); if (c.length < 27) return null;
    const r = []; for (let i = 1; i < c.length; i++) r.push(Math.log(c[i] / c[i - 1]));
    const m = r.reduce((a, x) => a + x, 0) / r.length, v = r.reduce((a, x) => a + (x - m) * (x - m), 0) / (r.length - 1);
    return Math.sqrt(v * 52);
}
// Harga dibagi rata-rata n minggu terakhirnya. 1,00 = tepat di rata-rata; null selama riwayat belum n minggu.
export function maRatio(c, n = EQ.MA) {
    const out = new Array(c.length).fill(null); let sum = 0;
    for (let i = 0; i < c.length; i++) { sum += c[i]; if (i >= n) sum -= c[i - n]; if (i >= n - 1) out[i] = c[i] / (sum / n); }
    return out;
}
export function maSeries(c, n = EQ.MA) { const r = maRatio(c, n); return r.map((v, i) => (v == null ? null : c[i] / v)); }

// Posisi harga terhadap sejarahnya sendiri. pctl = bagian minggu lain yang LEBIH MURAH daripada sekarang (0 = belum pernah semurah ini).
//  cheapBelow / dearAbove = harga hari ini yang setara persentil 20 dan 80 dari sejarah itu.
export function cheapness(s) {
    const r = maRatio(s.c), hist = r.filter((v) => v != null);
    if (hist.length < EQ.MIN_HIST) return null;
    const cur = r[r.length - 1], sorted = [...hist].sort((a, b) => a - b), ma = s.c[s.c.length - 1] / cur;
    const below = hist.filter((v) => v < cur).length, ties = hist.filter((v) => v === cur).length - 1;
    const pctl = (below + ties / 2) / (hist.length - 1);         // nilai yang sama persis dihitung setengah (harga yang tidak bergerak = di tengah, bukan "termurah")
    return { ratio: cur, pctl, ma, cheapBelow: quantile(sorted, EQ.CHEAP) * ma, dearAbove: quantile(sorted, EQ.DEAR) * ma, weeks: hist.length };
}
export const zoneOf = (pctl) => (pctl == null ? null : pctl <= EQ.CHEAP ? 'murah' : pctl >= EQ.DEAR ? 'mahal' : 'wajar');

export function track(s, b) {
    const x = EQ.SPANS.map((w) => excess(s, b, w)), known = x.filter((v) => v != null);
    return { x3: x[0], x5: x[1], x10: x[2], wins: known.filter((v) => v > 0).length, of: known.length };
}
export const trackOf = (t) => (t.of < 2 ? null : t.wins === t.of ? 'kuat' : t.wins === 0 ? 'lemah' : 'campuran');

// Tanda mutu yang membuat angka satu seri tidak bisa dipercaya penuh: lompatan yang tidak jelas, harga yang diam berbulan-bulan, atau harga basi.
//  `doubtful` = tidak ikut uji mundur (harga basi tetap ikut: riwayatnya benar, hanya ujungnya yang tertinggal).
export const doubtful = (st) => (st.flags || []).some((f) => /^(lompat|datar)/.test(f));
// Ambang lompatan mingguan yang dipakai pengambil data (tools/market/lib.mjs: JUMP; markets/kripto.json: "jump"). Diikat uji.
export const JUMP = { saham: [2.5, 0.4], kripto: [6, 0.15] };
// Satu saham → semua angka yang ditampilkan. `flags` datang dari pengambil data (lompat, datar, potong, basi, pendek, bolong, tambal).
//  `st.pk` = [hari, penutupan] puncak dari data HARIAN; berkas data yang lebih lama belum memuatnya, jadi dipakai puncak penutupan mingguan (peakDay kosong).
//  `st.self` = seri ini adalah pembandingnya sendiri (Bitcoin di halaman kripto): rekam jejak terhadap dirinya tidak punya arti, jadi dikosongkan.
//  Jatuh terdalam dihitung dari penutupan mingguan, sedangkan jarak dari puncak dari penutupan harian. Bila sekarang justru titik terdalamnya, yang
//  mingguan bisa lebih dangkal daripada keadaan hari ini; karena itu diambil yang lebih dalam, asal puncaknya ada di rentang 10 tahun yang sama.
const MDD_W = 520, deepest = (st, pk) => { const m = maxDrawdown(st, MDD_W); return fin(pk.dd) && pk.peakW >= st.w0 + st.c.length - MDD_W ? Math.min(m, pk.dd) : m; };
export function analyze(st, bench, lastDay) {
    const ch = cheapness(st), tr = st.self ? { x3: null, x5: null, x10: null, wins: 0, of: 0 } : track(st, bench), wk = fromPeak(st), pk = Array.isArray(st.pk) && st.pk[1] >= wk.peak * 0.999 ? { dd: st.last / st.pk[1] - 1, peak: st.pk[1], peakW: Math.floor((st.pk[0] + 3) / 7), peakDay: st.pk[0] } : { ...wk, peakDay: null }, zone = ch ? zoneOf(ch.pctl) : null, rec = trackOf(tr);
    return {
        code: st.code, name: st.name, sector: st.sector, last: st.last, flags: st.flags || [], weeks: st.c.length, self: !!st.self,
        ch, zone, tr, rec, dd: pk.dd, peak: pk.peak, peakW: pk.peakW, peakDay: pk.peakDay, mdd: deepest(st, pk), vol: volAnn(st),
        r1: ret(st, 52), x1: st.self ? null : excess(st, bench, 52), lastDay, hi52: st.hi52, lo52: st.lo52, mdv: st.mdv,
        suspect: (st.flags || []).some((f) => /^(lompat|datar|basi)/.test(f)),
    };
}
// Kalimat pendek yang menggabungkan dua sumbu. Ini keterangan keadaan, bukan anjuran membeli atau menjual.
export function labelOf(a, benchName) {
    if (!a.ch) return { key: 'pendek', tone: 'mute', text: 'Riwayat terlalu pendek untuk dinilai' };
    const z = a.zone, r = a.rec;
    if (z === 'murah') return r === 'kuat' ? { key: 'murah-kuat', tone: 'up', text: 'Murah, rekam jejak kuat' } : r === 'lemah' ? { key: 'murah-lemah', tone: 'warn', text: 'Murah, tetapi kalah dari ' + benchName } : { key: 'murah', tone: 'acc', text: 'Murah terhadap sejarahnya' };
    if (z === 'mahal') return r === 'kuat' ? { key: 'mahal-kuat', tone: 'acc', text: 'Rekam jejak kuat, sedang mahal' } : r === 'lemah' ? { key: 'mahal-lemah', tone: 'dn', text: 'Mahal dan kalah dari ' + benchName } : { key: 'mahal', tone: 'warn', text: 'Mahal terhadap sejarahnya' };
    return r === 'kuat' ? { key: 'wajar-kuat', tone: 'acc', text: 'Harga wajar, rekam jejak kuat' } : r === 'lemah' ? { key: 'wajar-lemah', tone: 'mute', text: 'Harga wajar, kalah dari ' + benchName } : { key: 'wajar', tone: 'mute', text: 'Harga wajar' };
}

const lowerBound = (a, v) => { let lo = 0, hi = a.length; while (lo < hi) { const m = (lo + hi) >> 1; if (a[m] < v) lo = m + 1; else hi = m; } return lo; };
const upperBound = (a, v) => { let lo = 0, hi = a.length; while (lo < hi) { const m = (lo + hi) >> 1; if (a[m] <= v) lo = m + 1; else hi = m; } return lo; };
const summarize = (xs) => ({ n: xs.length, median: median(xs), hit: xs.length ? xs.filter((x) => x > 0).length / xs.length : null });
// Putusan butuh dua hal sekaligus: arah angka gabungan DAN konsistensi (menang di ≥ 70% tahun atau saham). Di antaranya = tidak jelas.
const judge = (n, groups, edge, share) => (n < EQ.MIN_BUCKET || groups < EQ.MIN_YEARS ? 'kurang-data' : edge > 0 && share >= EQ.AGREE ? 'terdukung' : edge <= 0 && share <= 1 - EQ.AGREE ? 'terbantah' : 'tidak-jelas');

// Persentil "seberapa murah" pada tiap minggu, dihitung HANYA dari minggu-minggu sebelumnya (jendela memanjang, tanpa mengintip ke depan).
//  null selama sejarah nisbahnya belum MIN_HIST minggu: sebelum itu "murah" hanya berarti "lebih rendah dari beberapa tahun yang kebetulan ramai".
export function pctlSeries(c) {
    const r = maRatio(c), seen = [], out = new Array(c.length).fill(null);
    for (let i = EQ.MA - 1; i < r.length; i++) { const k = lowerBound(seen, r[i]); if (seen.length >= EQ.MIN_HIST) out[i] = (k + upperBound(seen, r[i])) / 2 / seen.length; seen.splice(k, 0, r[i]); }
    return out;
}

// Masa-masa lalu ketika seri ini masuk zona murah, dan apa yang terjadi sesudahnya DIHITUNG DARI MINGGU MASUK (bukan dari dasarnya, yang
//  baru diketahui belakangan). Masa murah yang berjarak kurang dari GAP minggu dianggap satu masa: weeks = panjang masa itu, inZone = minggu yang
//  benar-benar di dalam zona. further = titik terendah sesudah masuk, dicari sampai masanya selesai dan sedikitnya 52 minggu, supaya tidak pernah lebih
//  tinggi daripada hasil 1 tahun di kolom sebelahnya.
export function episodes(s) {
    const p = pctlSeries(s.c), c = s.c, runs = [];
    for (let i = 0; i < c.length; i++) {
        if (p[i] == null || p[i] > EQ.CHEAP) continue;
        const last = runs[runs.length - 1];
        if (last && i - last.end <= EQ.GAP) { last.end = i; last.n++; } else runs.push({ start: i, end: i, n: 1 });
    }
    return runs.map((q) => {
        let lo = q.start; for (let i = q.start; i <= Math.min(c.length - 1, Math.max(q.end, q.start + 52)); i++) if (c[i] < c[lo]) lo = i;
        const fwd = (n) => (q.start + n < c.length ? c[q.start + n] / c[q.start] - 1 : null);
        return { w: s.w0 + q.start, price: c[q.start], weeks: q.end - q.start + 1, inZone: q.n, lowW: s.w0 + lo, low: c[lo], further: c[lo] / c[q.start] - 1, f1: fwd(52), f3: fwd(156), open: q.end === c.length - 1 };
    });
}

// KE DEPAN, dari sejarah seri itu sendiri: tiap STEP minggu ketika seri ini berada di zona yang sama dengan sekarang (dinilai hanya dari
//  data sampai minggu itu), apa hasilnya `horizon` minggu kemudian? Ini sebaran masa lalu, bukan ramalan: pengamatannya tumpang tindih,
//  jumlahnya kecil, dan semuanya berasal dari satu seri yang selamat sampai hari ini. null bila pengamatannya kurang dari OUT_MIN.
export const OUT_MIN = 8;
export function outlook(s, horizon = 52) {
    const ch = cheapness(s); if (!ch) return null;
    const zone = zoneOf(ch.pctl), p = pctlSeries(s.c), xs = [];
    for (let i = 0; i + horizon < s.c.length; i++) if (p[i] != null && (s.w0 + i) % EQ.STEP === 0 && zoneOf(p[i]) === zone) xs.push(s.c[i + horizon] / s.c[i] - 1);
    if (xs.length < OUT_MIN) return { zone, horizon, n: xs.length };
    const sorted = [...xs].sort((a, b) => a - b);
    return { zone, horizon, n: xs.length, q25: quantile(sorted, 0.25), median: quantile(sorted, 0.5), q75: quantile(sorted, 0.75), worst: sorted[0], best: sorted[sorted.length - 1], hit: xs.filter((x) => x > 0).length / xs.length };
}

// UJI MUNDUR: tiap STEP minggu, tiap saham digolongkan murah/wajar/mahal dari data sampai minggu itu saja, lalu dicatat hasilnya `horizon`
//  minggu kemudian: mutlak (a) dan terhadap pembanding (x). Dua klaim diuji terpisah:
//    silang = "pada tahun yang sama, saham yang murah mengalahkan saham lain"  → selisih median x per tahun
//    waktu  = "untuk saham yang sama, membeli saat murah lebih baik daripada saat lain" → selisih median a per saham
//  Keterbatasan yang tidak bisa dihapus dari sini: daftar sahamnya adalah daftar hari ini (yang gagal dan keluar bursa tidak ikut),
//  dividen tidak dihitung, dan pengamatan yang berdekatan saling tumpang tindih. Karena itu putusan melihat konsistensi per tahun dan
//  per saham, bukan hanya angka gabungan.
export function backtest(stocks, bench, horizon = 52) {
    const obs = [];
    for (const st of stocks) {
        const p = pctlSeries(st.c);
        for (let i = 0; i + horizon < st.c.length; i++) {
            const w = st.w0 + i; if (p[i] == null || w % EQ.STEP !== 0) continue;
            const x = excess(st, bench, horizon, w + horizon);
            if (fin(x)) obs.push({ code: st.code, w, z: zoneOf(p[i]), x, a: st.c[i + horizon] / st.c[i] - 1 });
        }
    }
    const pick = (f, k) => obs.filter(f).map((o) => o[k]), isM = (o) => o.z === 'murah';
    const rows = ['murah', 'wajar', 'mahal'].map((z) => ({ zone: z, x: summarize(pick((o) => o.z === z, 'x')), a: summarize(pick((o) => o.z === z, 'a')) }));
    const lain = { x: summarize(pick((o) => !isM(o), 'x')), a: summarize(pick((o) => !isM(o), 'a')) };
    const group = (keyOf, k) => {
        const m = new Map(); obs.forEach((o) => { const key = keyOf(o), g = m.get(key) || { m: [], o: [] }; (isM(o) ? g.m : g.o).push(o[k]); m.set(key, g); });
        return [...m.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1));
    };
    const yearOf = (o) => new Date(weekMonday(o.w) * 864e5).getUTCFullYear();
    const years = group(yearOf, 'x').filter(([, g]) => g.m.length >= EQ.MIN_YEAR_OBS && g.o.length >= EQ.MIN_YEAR_OBS).map(([y, g]) => ({ y, n: g.m.length, diff: median(g.m) - median(g.o) }));
    const per = group((o) => o.code, 'a').filter(([, g]) => g.m.length >= EQ.MIN_STOCK_OBS && g.o.length >= EQ.MIN_STOCK_OBS).map(([code, g]) => ({ code, n: g.m.length, diff: median(g.m) - median(g.o) }));
    const nM = obs.filter(isM).length, share = (a) => (a.length ? a.filter((q) => q.diff > 0).length / a.length : null);
    const edgeX = nM && nM < obs.length ? median(pick(isM, 'x')) - median(pick((o) => !isM(o), 'x')) : null;
    const edgeA = nM && nM < obs.length ? median(pick(isM, 'a')) - median(pick((o) => !isM(o), 'a')) : null;
    return {
        horizon, n: obs.length, nM, stocks: new Set(obs.map((o) => o.code)).size, rows, lain,
        from: obs.length ? Math.min(...obs.map((o) => o.w)) : null, to: obs.length ? Math.max(...obs.map((o) => o.w)) : null,
        silang: { edge: edgeX, years, won: years.filter((q) => q.diff > 0).length, verdict: judge(nM, years.length, edgeX, share(years)) },
        waktu: { edge: edgeA, per, won: per.filter((q) => q.diff > 0).length, verdict: judge(nM, per.length, edgeA, share(per)) },
    };
}
