// ====================================================================
// DIVIDEN SATU SAHAM: seberapa sering, berapa nominalnya, seberapa rutin, dan apa yang janggal.
//  Bahan: st.div = [[hari ex-date, nominal per saham], …], sudah disesuaikan untuk stock split oleh sumbernya; st.c = penutupan mingguan.
//  Butir berisian ketiga (tautan) tidak ada di sumber data dan ditambahkan dari pengumuman (markets/<pasar>.json: "dividen").
//  Sumbernya hanya memuat ex-date dan nominal: tanggal pembayaran, jenis (interim, final, khusus), dan pajaknya tidak ada. Karena itu
//  "khusus" di sini dugaan dari besarnya, kecuali yang sudah dicocokkan dengan pengumuman emiten: st.khusus = [[hari, bagian, tautan], …],
//  bagian = porsi nominalnya yang khusus (1 = seluruhnya). "Berikutnya" selalu perkiraan dari pola, bukan jadwal.
// ====================================================================
import { fin } from '../core/util.js';
import { at, median } from './equity.js';

export const DV = {
    ODD: 2.5,        // pembagian lain disebut "sekelas" bila nominalnya paling sedikit 1/2,5 dari pembagian ini
    NEAR: 1100,      // pembanding dicari dalam sekitar 3 tahun sebelum dan sesudahnya (butuh MIN_OTHER pembagian lain)
    MIN_OTHER: 3,
    YEARLY: 0.6,     // yang rutin, termasuk dividen final setahun sekali, punya yang sekelas paling sedikit 0,6 kali per tahun
    ALONE: 250,      // tidak ada pembagian lain dalam sekian hari = inilah dividen tahun itu, bukan tambahan
    BIG: 0.15,       // satu pembagian di atas 15% harga saat itu selalu ditandai
    DRIFT: 60,       // ex-date tahun depan boleh bergeser sekian hari dan masih disebut pola yang sama
    SPAN: 5,         // rentang pertumbuhan, tahun
    MERGE: [0.75, 0.995, 3], // penggabungan saham kecil (misalnya 24:25) paling jauh 3 hari dari ex-date = pengembalian modal, bukan dividen rutin
    QUARTER: [75, 105], // jarak wajar antara dua pembagian triwulanan
    SQUEEZE: 45,     // sekian hari atau kurang dari tetangganya, di sela dua pembagian yang berjarak satu triwulan = tambahan
    KNOWN: 3,        // ex-date di pengumuman dan di sumber boleh berselisih sekian hari
    JUMP: 2,         // jumlah 12 bulan yang naik lebih dari sekian kali lewat pembagian yang lebih banyak disebut di halaman
    LATE: [30, 180], // pembagian yang tahun lalu ada disebut "belum tercatat" bila ulang tahunnya sudah lewat sekian sampai sekian hari
    LOOK: 10,        // berapa tahun kalender penuh yang dihitung untuk keteraturan dan naik/turun
};
const weekOf = (day) => Math.floor((day + 3) / 7), date = (day) => new Date(day * 864e5), yearOf = (day) => date(day).getUTCFullYear(), jan1 = (y) => Date.UTC(y, 0, 1) / 864e5;
const total = (l) => l.reduce((a, e) => a + e.amt, 0), routine = (l) => l.reduce((a, e) => a + e.reg, 0), base = (e) => e.amt - e.sp;   // sp = bagian yang pasti khusus

// Tambahan di luar kebiasaan? Dividen final yang jauh lebih besar daripada interimnya BUKAN tambahan: di musim yang sama tahun sebelum atau
//  sesudahnya ada yang sekelas. Kenaikan permanen juga bukan: pembagian sesudahnya sekelas. Yang tersisa: besar, jarang, dan tidak berlanjut.
function extra(ev, e, i) {
    const o = ev.filter((q) => q !== e && Math.abs(q.day - e.day) <= DV.NEAR), peer = (q) => base(q) * DV.ODD > base(e), nx = ev[i + 1];
    if (o.length < DV.MIN_OTHER || (nx && peer(nx)) || o.some((q) => Math.abs(Math.abs(q.day - e.day) - 365) <= DV.DRIFT && peer(q)) || !o.some((q) => Math.abs(q.day - e.day) <= DV.ALONE)) return false;
    const span = (Math.min(e.day + DV.NEAR, ev[ev.length - 1].day) - Math.max(e.day - DV.NEAR, ev[0].day)) / 365;
    return o.filter(peer).length < DV.YEARLY * span;
}
// Satu pembagian yang terselip di antara dua pembagian triwulanan (Thomson Reuters Mei 2026: pengembalian modal 16 hari sebelum dividen biasa).
//  Tetangganya harus memang triwulanan: kebanyakan jarak di sekitarnya, tanpa yang terselip itu, sepanjang satu triwulan. Yang nominalnya di bawah
//  biasanya tidak ikut: dana properti kadang memecah satu pembagian rutin menjadi dua. Yang setahun di sekitarnya hanya berisi empat pembagian juga
//  tidak: tidak ada yang kelebihan, hanya tanggalnya yang berdekatan (StarHub April dan Mei 2015).
function squeezed(ev, i) {
    const q = (d) => d >= DV.QUARTER[0] && d <= DV.QUARTER[1], span = (k) => (ev[k - 1] && ev[k + 1] ? ev[k + 1].day - ev[k - 1].day : 0), e = ev[i];
    if (!q(span(i)) || Math.min(e.day - ev[i - 1].day, ev[i + 1].day - e.day) > DV.SQUEEZE) return false;
    // Dua calon bersebelahan: yang dibuang adalah yang sesudah dibuang meninggalkan jarak paling dekat dengan 91 hari.
    const twin = ev[i + 1].day - e.day <= DV.SQUEEZE ? i + 1 : i - 1; if (q(span(twin)) && Math.abs(span(twin) - 91) < Math.abs(span(i) - 91)) return false;
    if (ev.filter((x) => Math.abs(x.day - e.day) <= 182 && !(fin(x.y) && x.y > DV.BIG)).length <= 4) return false;
    const near = ev.filter((_, k) => k !== i && Math.abs(k - i) <= 4), gaps = near.slice(1).map((x, k) => x.day - near[k].day);
    return gaps.length >= 4 && gaps.filter(q).length >= Math.min(4, gaps.length - 1) && e.amt >= median(near.map((x) => x.amt));
}
// Tiap pembagian: nominal, harga seminggu sebelumnya, imbalnya terhadap harga itu, jarak dari pembagian sebelumnya, dan apakah janggal.
//  why = sebab ia disebut janggal: 'resmi' (khusus menurut pengumuman emiten), 'besar' (jauh di atas biasanya), 'gabung' (bersamaan dengan penggabungan
//  saham), 'sela' (terselip di antara yang triwulanan). sp = bagian yang khusus menurut pengumuman, reg = bagian yang rutin. Pengumuman mengalahkan dugaan.
export function payments(st) {
    const ev = st.div.map(([day, amt, url], i) => { const w = weekOf(day), px = at(st, w - 1) || at(st, w) || null; const k = (st.khusus || []).find((q) => Math.abs(q[0] - day) <= DV.KNOWN); return { day, amt, y: px ? amt / px : null, gap: i ? day - st.div[i - 1][0] : null, odd: false, why: null, sp: k ? amt * k[1] : 0, reg: amt, ...(url || k ? { url: url || k[2] } : {}) }; });
    const merged = (e) => (st.split || []).some(([d, a, b]) => Math.abs(d - e.day) <= DV.MERGE[2] && a / b >= DV.MERGE[0] && a / b <= DV.MERGE[1]);
    ev.forEach((e, i) => { e.why = e.sp > 0 ? (e.sp > 0.98 * e.amt ? 'resmi' : null) : merged(e) ? 'gabung' : squeezed(ev, i) ? 'sela' : (fin(e.y) && e.y > DV.BIG) || extra(ev, e, i) ? 'besar' : null; e.odd = e.why != null; e.reg = e.odd ? 0 : base(e); });
    return ev;
}
// Nominal lama yang tampaknya belum disesuaikan sumbernya: sebelum sebuah split kebanyakan pembagian janggal, sesudahnya tidak ada. Hanya ditandai,
//  tidak dikalikan: faktornya tidak selalu sama dengan nisbah split-nya (Melrose 2016).
export function unadjusted(st, ev) {
    for (const [day, a, b] of [...(st.split || [])].reverse()) {
        if (Math.max(a / b, b / a) < 1.5) continue;
        const pre = ev.filter((e) => e.day < day && e.day > day - 1825), post = ev.filter((e) => e.day >= day && e.day < day + 1825);
        if (pre.length >= 3 && post.length >= 2 && pre.filter((e) => e.odd).length * 2 >= pre.length && !post.some((e) => e.odd)) return day;
    }
    return null;
}

// Seberapa sering. `n` = jumlah pembagian dalam tiga jendela 12 bulan, yang terbaru dulu (null = sahamnya belum tercatat selama itu).
//  Pola tetap dicari dulu lewat jarak setahun: pembagian ke-i dan ke-(i+p) terpisah kira-kira 365 hari berarti p kali setahun. Cara ini tidak
//  tertipu oleh ex-date yang bergeser beberapa hari melewati batas jendela, yang membuat hitungan biasa meleset satu.
export function frequency(ev, lastDay, firstDay) {
    if (!ev.length) return { key: 'belum', n: [0, 0, 0], now: 0 };
    const n = [0, 1, 2].map((k) => { const c = ev.filter((e) => e.day > lastDay - 365 * (k + 1) && e.day <= lastDay - 365 * k).length; return k && !c && firstDay > lastDay - 365 * (k + 1) + 7 ? null : c; });
    const now = n[0], past = n.slice(1).filter((x) => x != null), reg = ev.filter((e) => !e.odd && e.day > lastDay - 1095 - DV.DRIFT), out = (key, o = {}) => ({ key, n, now, ...o });
    //  `every` = polanya cocok dengan SEMUA pembagian; kalau tidak, dicoba lagi tanpa yang janggal (dividen khusus di sela yang rutin).
    const recent = ev.filter((e) => e.day > lastDay - 1095 - DV.DRIFT);
    for (const l of [recent, reg]) for (const p of [1, 2, 3, 4, 6, 12]) {
        const lag = l.slice(p).map((e, i) => e.day - l[i].day), due = l.length > p ? lastDay - l[l.length - p].day : Infinity;
        if (lag.length >= 2 && lag.every((d) => Math.abs(d - 365) <= DV.DRIFT) && due <= 365 + DV.DRIFT) return out('tetap', { per: p, every: l === recent });
    }
    // Ada yang bolong di data (sumbernya sesekali melewatkan satu pembagian): jarak yang lazim masih menunjukkan iramanya. Jeda panjang yang
    //  hanya terjadi sekali dilaporkan sebagai `hole`; yang berulang tiap tahun adalah musimnya sendiri.
    const gaps = recent.slice(1).map((e, i) => e.day - recent[i].day), g = median(gaps), all = n.reduce((a, x) => a + (x || 0), 0);
    const long = gaps.map((d, i) => (d > 1.7 * g ? { from: recent[i].day, to: recent[i + 1].day } : null)).filter(Boolean), hole = long.length === 1 ? long[0] : null;
    if (gaps.length >= 5 && now) { if (g >= 75 && g <= 105 && Math.abs(now - 4) <= 1 && all >= 9) return out('tetap', { per: 4, every: true, hole }); if (g >= 20 && g <= 45 && Math.abs(now - 12) <= 2 && all >= 30) return out('tetap', { per: 12, every: true, hole }); }
    if (!now) return out('henti');
    if (!past.length || past.every((x) => x === 0)) return out('baru', { again: ev.some((e) => e.day <= lastDay - 365) });
    if (past.every((x) => x === now)) return out('tetap', { per: now, every: true });
    if (past.every((x) => x === past[0])) return out('berubah', { prev: past[0] });
    return out('beragam', { lo: Math.min(...n.filter((x) => x != null)), hi: Math.max(...n) });
}

// Pembagian yang membentuk pola: semuanya, atau tanpa yang janggal bila polanya baru terlihat sesudah itu disisihkan.
const ruled = (ev, f) => (f.every ? ev : ev.filter((e) => !e.odd));
// Satu putaran terakhir. Untuk pola tetap: persis `per` pembagian terakhir, supaya ex-date yang bergeser melewati batas 12 bulan tidak
//  dihitung dua kali atau hilang. Pembagian janggal dalam 365 hari terakhir ikut di jumlah, dan dipisahkan di `reg`.
//  plain = isinya sama dengan semua pembagian 365 hari terakhir. Kalau tidak, halaman tidak boleh menyebutnya "12 bulan terakhir".
//  Bila ulangan pembagian tahun lalu sudah jelas belum tercatat (miss), yang tahun lalu itu tidak ikut dijumlahkan: menghitungnya berarti
//  menganggap ia pasti dibagikan lagi. Yang dipakai 365 hari persis, dan halaman menyebut pembagian yang belum tercatat itu.
export function lastRound(ev, f, st, lastDay, miss = null) {
    const year = ev.filter((e) => e.day > lastDay - 365 && e.day <= lastDay); let list = year;
    if (f.key === 'tetap' && !miss) { const r = ruled(ev, f).slice(-f.per).filter((e) => e.day > lastDay - 365 - DV.DRIFT); list = r.concat(list.filter((e) => e.odd && !r.includes(e))).sort((a, b) => a.day - b.day); }
    const sum = total(list), odd = list.filter((e) => e.odd), part = list.filter((e) => !e.odd && e.sp > 0), reg = routine(list), px = st.last > 0 ? st.last : null;
    return { list, sum, reg, odd, part, plain: list.length === year.length && list.every((e) => year.includes(e)), year: total(year), y: px ? sum / px : null, yReg: px ? reg / px : null };
}

// Per tahun kalender (menurut ex-date), dari tahun pertama yang ada pembagiannya. Tahun tanpa pembagian tetap ditulis.
//  `full` = seluruh tahun itu ada di data; tahun berjalan dan tahun pertama yang datanya baru mulai di tengah tidak dipakai untuk membandingkan.
//  `cmp` = nominal untuk membandingkan antartahun, tanpa yang janggal. Ex-date yang bergeser dari Desember ke Januari membuat satu tahun berisi satu
//  pembagian lebih banyak dan tahun sebelahnya kurang satu. Pada pembagi triwulanan atau bulanan yang nominalnya rata, tahun seperti itu disetarakan
//  ke jumlah pembagian yang sama; pada yang lain, tahun yang kelebihan tidak dibandingkan (null). Tahun yang datanya bolong juga tidak.
export function perYear(ev, st, f, lastDay, firstDay) {
    if (!ev.length) return [];
    const cur = yearOf(lastDay), out = [], per = f.key === 'tetap' ? f.per : 0;
    const same = (y, l, r, reg) => {
        const n = (f.every ? l : r).length, a = r.map((e) => e.reg), flat = a.length && Math.max(...a) <= 1.6 * Math.min(...a);
        if (per && r.length < l.length && r.length < per) return null;   // yang janggal menggantikan pembagian biasa: sisanya tidak sebanding
        if (!per || !n || n === per) return reg;
        if (f.hole && n < per && (yearOf(f.hole.from) === y || yearOf(f.hole.to) === y)) return null;
        if (per >= 4 && flat && r.length === l.length && Math.abs(n - per) <= (per > 6 ? 2 : 1)) return reg / n * per;
        return n > per ? null : reg;
    };
    for (let y = yearOf(ev[0].day); y <= cur; y++) {
        const l = ev.filter((e) => yearOf(e.day) === y), r = l.filter((e) => !e.odd), px = [];
        for (let w = weekOf(jan1(y)); w <= weekOf(jan1(y + 1) - 1); w++) { const c = at(st, w); if (c > 0) px.push(c); }
        const sum = total(l), reg = routine(l), avg = px.length ? px.reduce((a, c) => a + c, 0) / px.length : null, full = y < cur && firstDay <= jan1(y) + 31;
        out.push({ y, n: l.length, sum, odd: l.some((e) => e.odd || e.sp > 0), open: y === cur, full, list: l, y12: avg ? sum / avg : null, cmp: same(y, l, r, reg) });
    }
    out.forEach((q, i) => { const p = out[i - 1]; q.chg = p && p.full && q.full && p.cmp > 0 && q.cmp != null ? q.cmp / p.cmp - 1 : null; });
    return out;
}

const near = (list, day, tol) => list.some((e) => Math.abs(e.day - day) <= tol);
// Bulan-bulan yang berulang, dan kira-kira kapan pembagian berikutnya bila polanya berlanjut. null = polanya tidak cukup teratur.
export function season(ev, f, lastDay) {
    const reg = ev.filter((e) => !e.odd), tol = 45; let last;
    if (f.key === 'henti' || f.key === 'belum') return { months: [], next: null };
    const often = f.key === 'tetap' && f.per >= 4, all = f.key === 'tetap' ? ruled(ev, f) : reg;
    if (f.key === 'tetap' && !often) last = all.slice(-f.per);
    else last = all.filter((e) => e.day > lastDay - 365 && near(all, e.day - 365, tol));
    // Pembagi triwulanan dan bulanan: `per` bulan yang paling sering muncul dalam tiga tahun, supaya satu pembagian yang luput tidak menghapus
    //  bulannya dan ex-date yang sekali bergeser ke bulan sebelah tidak menambah bulan.
    const mon = (e) => date(e.day).getUTCMonth(), three = all.filter((e) => e.day > lastDay - 1095).map(mon), cnt = (m) => three.filter((x) => x === m).length;
    const months = (often ? [...new Set(three)].filter((m) => cnt(m) >= 2).sort((a, b) => cnt(b) - cnt(a) || three.lastIndexOf(b) - three.lastIndexOf(a)).slice(0, f.per) : [...new Set(last.map(mon))]).sort((a, b) => a - b);
    const due = last.map((e) => e.day + 365).filter((d) => !near(all, d, f.per >= 6 ? 14 : tol));
    return { months, next: due.length ? Math.min(...due) : null };
}

// Pembagian tahun lalu yang tidak terlihat ulangannya tahun ini: bisa memang tidak dibagikan, bisa luput dari sumbernya. Satu tahun sebelumnya cukup.
//  Pola tetap yang jumlah pembagiannya sudah lengkap dalam 365 hari terakhir tidak kehilangan apa pun: tanggalnya saja yang maju atau mundur jauh.
export function missing(ev, f, lastDay) {
    if (f.key === 'henti' || f.key === 'belum' || f.hole || (f.key === 'tetap' && ev.filter((e) => !e.odd && e.day > lastDay - 365 && e.day <= lastDay).length >= f.per)) return null;
    return ev.filter((e) => !e.odd && lastDay - e.day - 365 >= DV.LATE[0] && lastDay - e.day - 365 <= DV.LATE[1] && !near(ev, e.day + 365, DV.DRIFT)).pop() || null;
}

// Jumlah 12 bulan yang melompat lewat pembagian yang lebih banyak: bisa kebijakan baru, bisa dividen khusus yang tidak ditandai sumbernya.
//  Dihitung tanpa yang sudah dikenali sebagai khusus. null = tidak melompat, atau tahun sebelumnya tidak tercatat penuh.
export function jumped(ev, f, lastDay) {
    const of = (k) => ev.filter((e) => e.reg > 0 && e.day > lastDay - 365 * (k + 1) && e.day <= lastDay - 365 * k), a = of(0), b = of(1), was = routine(b);
    return f.n[1] != null && !f.hole && was > 0 && a.length > b.length && routine(a) > DV.JUMP * was ? { x: routine(a) / was, was, n: b.length } : null;
}

// Semua angka dividen satu saham. lastDay = hari terakhir data pasar.
export function dividends(st, lastDay) {
    const firstDay = st.w0 * 7 - 3, ev = payments(st).filter((e) => e.day <= lastDay), f = frequency(ev, lastDay, firstDay), miss = missing(ev, f, lastDay), round = lastRound(ev, f, st, lastDay, miss), years = perYear(ev, st, f, lastDay, firstDay);
    const cur = yearOf(lastDay), covered = []; for (let y = cur - 1; y > cur - 1 - DV.LOOK && firstDay <= jan1(y) + 31; y--) covered.push(y);
    const of = (y) => years.find((q) => q.y === y), paid = covered.filter((y) => of(y) && of(y).n).length;
    let since = null; for (let y = cur - 1; of(y) && of(y).n; y--) since = y;   // tahun pertama dari rangkaian tanpa putus
    const cmp = years.filter((q) => covered.includes(q.y) && fin(q.chg)), moved = { up: cmp.filter((q) => q.chg > 0.01).length, dn: cmp.filter((q) => q.chg < -0.01).length, of: cmp.length, cut: cmp.filter((q) => q.chg < -0.01).pop() || null };
    const a = of(cur - 1 - DV.SPAN), b = of(cur - 1), grow = a && b && a.full && b.full && a.cmp > 0 && b.cmp > 0 ? { from: a, to: b, cagr: Math.pow(b.cmp / a.cmp, 1 / DV.SPAN) - 1 } : null;
    return { ev, f, round, years, miss, jump: jumped(ev, f, lastDay), unadj: unadjusted(st, ev), last: ev[ev.length - 1] || null, paid, of: covered.length, since, moved, grow, firstDay, ...season(ev, f, lastDay) };
}
// Imbal 12 bulan tanpa pembagian yang janggal; null bila di atas 15% harga (hampir selalu galat data atau pembagian sekali bayar).
export function regularYield(st, lastDay) { const y = dividends(st, lastDay).round.yReg; return fin(y) && y <= DV.BIG ? y : null; }
