// Perbaikan dan pemeriksaan deret harga sebelum disimpan: hari yang kosong di sumber, harga yang diam bertahun-tahun, kurs yang tidak cocok dengan
//  kurs dolarnya, dan dividen yang luput. Semuanya fungsi murni yang diuji tanpa jaringan (tests/market-repair.test.mjs).
//  Baris harian = { day, c, v, h, l } seperti keluaran parseChart (lib.mjs).
import { sig, weekOf } from './lib.mjs';

export const RP = { WIN: 200, PEERS: 3, KEEP: 10, SCALE: 0.005, FLAT_CUT: 52, FLAT_FLAG: 26, FX_TOL: 0.01, FX_OLD: 7, REUSE: 10, DIV_NEAR: 5 };
const iso = (day) => new Date(day * 864e5).toISOString().slice(0, 10);
export const isoDay = (t) => Math.floor(Date.parse(t + 'T00:00:00Z') / 864e5);

// ---------- hari yang kosong ----------
// Kalender pasar dari datanya sendiri: hari → berapa seri yang punya penutupan hari itu.
export function calendarOf(list) { const m = new Map(); list.forEach((rows) => rows.forEach((r) => m.set(r.day, (m.get(r.day) || 0) + 1))); return m; }
// Hari di TENGAH deret (sebelum batang terakhir) yang tidak punya penutupan, padahal sumbernya menyebut hari itu (`empty`) atau paling sedikit
//  PEERS seri lain punya penutupannya. Hari libur bursa tidak ikut: tidak satu seri pun memilikinya. Hanya WIN hari terakhir yang dilihat.
export function holesOf(rows, empty, calendar) {
    if (!rows.length) return [];
    const first = rows[0].day, last = rows[rows.length - 1].day, have = new Set(rows.map((r) => r.day)), out = new Set(empty);
    calendar.forEach((n, day) => { if (n >= RP.PEERS) out.add(day); });
    return [...out].filter((d) => d > first && d < last && d > last - RP.WIN && !have.has(d)).sort((a, b) => a - b);
}
// Hari kosong diisi dari berkas lama bila pernah terbaca: `r` = baris lengkap yang diingat, `d` = ekor harian (hanya penutupan dan volume).
//  Skala harganya dicocokkan dulu pada hari terdekat yang ada di keduanya: sesudah stock split angka lama tidak boleh dicampur.
export function patchHoles(rows, holes, old) {
    const by = new Map(), d = old && old.d;
    if (d && Array.isArray(d.t)) d.t.forEach((t, i) => by.set(d.t0 + t, { day: d.t0 + t, c: d.c[i], v: d.v[i], h: d.c[i], l: d.c[i] }));
    ((old && old.r) || []).forEach(([day, c, v, h, l]) => by.set(day, { day, c, v, h, l }));
    const now = new Map(rows.map((r) => [r.day, r.c])), shared = [...by.keys()].filter((x) => now.has(x));
    const fits = (day) => { if (!shared.length) return false; const n = shared.reduce((a, x) => (Math.abs(x - day) < Math.abs(a - day) ? x : a)); return Math.abs(now.get(n) / by.get(n).c - 1) <= RP.SCALE; };
    const filled = holes.filter((x) => by.has(x) && fits(x)), left = holes.filter((x) => !filled.includes(x));
    return { rows: filled.length ? rows.concat(filled.map((x) => by.get(x))).sort((a, b) => a.day - b.day) : rows, filled, left };
}
// Penutupan satu hari kosong dari ringkasan sumber (meta.chartPreviousClose = penutupan sebelum rentang yang diminta, jadi rentangnya dimulai
//  SESUDAH hari kosong itu). Bila angkanya sama dengan penutupan sesi sebelum lubang, sumbernya melompati hari itu: tidak dipakai.
export function previousClose(rows, day, value) {
    const before = rows.filter((r) => r.day < day).pop();
    if (!before || !(value > 0) || Math.abs(value / before.c - 1) < 1e-4 || value / before.c > 1.5 || value / before.c < 0.5) return null;
    return { day, c: value, v: 0, h: value, l: value };
}
// Baris lengkap yang diingat untuk pengambilan berikutnya: KEEP hari terakhir, ditambah hari yang tidak ada di sumber (kalau tidak, ia hilang lagi).
export const remember = (rows, patched) => rows.filter((r, i) => i >= rows.length - RP.KEEP || patched.includes(r.day)).map((r) => [r.day, sig(r.c), sig(r.v, 4) || 0, sig(r.h), sig(r.l)]);

// Satu seri tidak boleh mundur di UJUNGNYA. Sumber kadang mengosongkan penutupan kemarin hanya untuk sebagian kode, sementara indeksnya terbaca: untuk
//  kode itu isi berkas lama dipakai lagi. Hanya untuk selisih yang masih segar terhadap indeks, supaya saham yang dihentikan tidak tampak baru selamanya.
export const keepNewer = (fresh, old, benchDay) => (old && old.lastDay > fresh.lastDay && old.lastDay >= benchDay - 5 ? { ...old, name: fresh.name, sector: fresh.sector } : fresh);
// Saham yang gagal diambil karena gangguan sesaat memakai barisnya yang lama, selama belum terlalu tua. Galat tetap (simbol tidak dikenal, mata uang
//  berbeda) tidak ditutupi.
export const reuse = (old, error, benchDay) => (old && !error.final && old.lastDay >= benchDay - RP.REUSE ? old : null);

// ---------- harga yang diam ----------
// Deretan minggu berpenutupan persis sama. Hanya minggu yang punya batang di sumber yang dihitung: perdagangan yang dihentikan tanpa batang bukan ini.
export function flatRuns(rows, floor = 0) {
    const wk = new Map(); rows.forEach((r) => wk.set(weekOf(r.day), r.c));
    const list = [...wk.entries()], out = [];
    for (let i = 0; i < list.length;) { let j = i; while (j + 1 < list.length && list[j + 1][1] === list[i][1]) j++; if (j - i + 1 >= RP.FLAT_FLAG && !(floor > 0 && list[i][1] <= floor)) out.push({ n: j - i + 1, from: list[i][0], to: list[j][0], c: list[i][1], end: j === list.length - 1 }); i = j + 1; }
    return out;
}
// Harga yang diam setahun lebih lalu bergerak lagi bukan harga yang pernah terjadi (contoh: Nestlé India tertulis 527,05 selama 158 minggu, padahal
//  waktu itu kira-kira 77). Riwayat dimulai SESUDAH deretan seperti itu, supaya zona, puncak, dan uji mundur tidak dihitung dari angka karangan.
//  `floor` = harga terendah yang diizinkan bursa (Rp50 di Jakarta): diam di situ memang bisa terjadi.
export function trimFlat(rows, floor = 0) {
    const runs = flatRuns(rows, floor), cut = runs.filter((q) => q.n >= RP.FLAT_CUT && !q.end).pop();
    // Minggu peralihannya masih bisa memuat beberapa hari berharga lama: ikut dibuang.
    const from = cut ? rows.findIndex((r) => weekOf(r.day) > cut.to && r.c !== cut.c) : 0, left = from > 0 ? rows.slice(from) : rows, still = flatRuns(left, floor);
    return { rows: left, flags: [...(cut ? [`potong:${cut.n}:${weekOf(left[0].day)}`] : []), ...(still.length ? ['datar:' + Math.max(...still.map((q) => q.n))] : [])] };
}

// ---------- ringkasan yang butuh data harian ----------
// Penutupan hari bursa terakhir tiap tahun kalender: { y0, c }. Dari data mingguan angka ini tidak bisa didapat (minggu pergantian tahun berisi Januari).
export function yearEnds(rows) {
    if (!rows.length) return null;
    const yr = (day) => new Date(day * 864e5).getUTCFullYear(), y0 = yr(rows[0].day), c = new Array(yr(rows[rows.length - 1].day) - y0 + 1).fill(null);
    rows.forEach((r) => { c[yr(r.day) - y0] = sig(r.c); });
    return { y0, c };
}
// Puncak dari penutupan HARIAN: [hari, penutupan].
export const peakOf = (rows) => { const p = rows.reduce((a, r) => (!a || r.c >= a.c ? r : a), null); return p ? [p.day, sig(p.c)] : null; };

// ---------- kurs ----------
// Kurs satu mata uang dengan uji silang lewat dolar. `direct` = deret kurs langsung (CUR→tujuan), `usdTo` = USD→tujuan, `usdCur` = USD→CUR.
//  Kurs langsung dipakai bila cocok (selisih paling besar FX_TOL) dengan hasil silang pada hari yang sama; kalau tidak, atau bila kosong, dipakai
//  hasil silangnya. Contoh: EUR→IDR langsung 19.083, padahal 18.379 ÷ 0,9354 = 19.648.
export function pickRate(direct, usdTo, usdCur) {
    const by = new Map((usdCur || []).map((r) => [r.day, r.c])), leg = [...(usdTo || [])].reverse().find((r) => by.has(r.day)), D = direct && direct.length ? direct[direct.length - 1] : null;
    const cross = leg ? { rate: leg.c / by.get(leg.day), day: leg.day } : null;
    if (!D && !cross) return null;
    if (!cross) return { rate: sig(D.c), day: D.day, via: 'langsung', gap: null };
    const same = direct ? [...direct].reverse().find((r) => r.day <= cross.day) : null, gap = same ? same.c / cross.rate - 1 : null;
    return D && D.day >= cross.day && Math.abs(gap) <= RP.FX_TOL ? { rate: sig(D.c), day: D.day, via: 'langsung', gap: sig(gap, 3) } : { rate: sig(cross.rate), day: cross.day, via: 'silang', gap: gap == null ? null : sig(gap, 3) };
}

// ---------- dividen yang luput dari sumber ----------
// `extra` = [{ ex: 'YYYY-MM-DD', amt, url }] dari profil pasar, tiap butir dengan tautan pengumumannya. Dibuang begitu sumbernya memuat pembagian yang
//  sama (ex-date berselisih paling banyak DIV_NEAR hari), supaya tidak terhitung dua kali. Butir tambahan membawa tautannya sebagai isian ketiga.
export function addDividends(div, extra = []) {
    const add = extra.filter((e) => e.amt > 0 && /^\d{4}-\d\d-\d\d$/.test(e.ex) && /^https:\/\//.test(e.url)).map((e) => [isoDay(e.ex), sig(e.amt), e.url]).filter(([day]) => !div.some((q) => Math.abs(q[0] - day) <= RP.DIV_NEAR));
    return add.length ? div.concat(add).sort((a, b) => a[0] - b[0]) : div;
}
export const daysTxt = (days, max = 6) => days.slice(-max).map(iso).join(', ') + (days.length > max ? ` (dan ${days.length - max} hari sebelumnya)` : '');
