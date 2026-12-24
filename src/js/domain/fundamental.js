// ====================================================================
// LAPORAN KEUANGAN — hitungan murni untuk halaman saham. Tidak tahu apa-apa tentang layar atau jaringan.
//  Masukan satu emiten f = { cur, fy: [{ d, rev, ni, eps, ocf, fcf, debt, cash, eq, sh }], ttm, bs } (lihat parseTimeseries di tools/market/lib.mjs):
//    fy = tahun-tahun buku, lama → baru; ttm = 12 bulan terakhir; bs = neraca kuartal terakhir; cur = mata uang LAPORAN.
//  Tujuannya satu: membedakan "murah" dari "bermasalah". Harga yang rendah terhadap sejarahnya bisa berarti pasar sedang takut,
//  bisa juga berarti bisnisnya memang memburuk. Enam pemeriksaan di bawah membaca yang kedua.
//  AMBANG DIPILIH SEBELUM MELIHAT HASIL dan TIDAK DIUJI MUNDUR: sumbernya hanya memuat beberapa tahun buku terakhir, dan tidak
//  mencatat kapan tiap angka terbit. Jadi ini pemeriksaan kewajaran, bukan sinyal yang terbukti.
// ====================================================================
import { fin } from '../core/util.js';
import { EQ, at, lastW, median, pctlSeries } from './equity.js';

export const FN = { LAG: 17, MIN_GROUP: 5, ROE: 0.08, DEBT: 1, KEEP: 0.7, TOL: 0.2, PER_MIN: 1.5, PER_MAX: 300, PBV_MIN: 0.05, SPLIT_DAYS: 90, SPLIT_NEAR: 200, STALE: 550, MIN_CHECKS: 3, PAYOUT: 1, SH_JUMP: 1.5 };
// Bank, asuransi, dan lembaga keuangan: utang adalah bahan baku usahanya dan arus kas bebas tidak bermakna sama, jadi dua pemeriksaan itu dilewati.
export const isFinancial = (sector) => /^(bank|keuangan)/i.test(sector || '');
export const isoDay = (iso) => Math.floor(Date.parse(iso + 'T00:00:00Z') / 864e5);
const mean = (a) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : null);

// Valuasi. ctx = { price, scale, base, fx, splits, lastDay }: harga terakhir dalam satuan tampil (scale 100 = pence), mata uang dasarnya,
//  kurs { CUR: { rate } } ke mata uang dasar, daftar stock split [hari, pembilang, penyebut], dan hari data terakhir.
//  f.units = berapa unit yang diperdagangkan di bursa ini setara satu saham di laporan (CDI ResMed di Australia: 10; Berkshire kelas B: 1.500).
//  PER dihitung dua jalan yang tidak saling bergantung: harga ÷ laba per saham, dan nilai pasar ÷ laba bersih. PER TIDAK ditulis bila:
//    - keduanya ada tetapi berselisih lebih dari TOL (kelas saham ganda, perusahaan berbadan ganda, galat sumber),
//    - hasilnya di bawah PER_MIN (hampir pasti salah satuan, bukan saham yang sangat murah),
//    - jumlah sahamnya tidak bisa dipercaya: neraca kuartalan dan tahunan berbeda lebih dari 2×, atau pernah melompat lebih dari SH_JUMP× antara dua
//      tahun buku tanpa stock split (Bombardier: kelas B terhitung dua kali). f.shOk = lompatannya memang nyata (dari profil pasar),
//    - ada stock split dalam SPLIT_DAYS hari terakhir (sumber menyesuaikan angka per saham ke belakang, tetapi tidak seketika).
//  Angka yang salah lebih buruk daripada kosong.
// Lompatan jumlah saham terakhir yang tidak dijelaskan stock split: { d, x } atau null. SEMUA pasangan tahun buku dilihat, bukan hanya yang terakhir:
//  angka yang salah biasanya salah terus, jadi setahun kemudian lompatannya sudah bukan di ujung, sedangkan angkanya tetap salah.
export function shareLeap(f, splits) {
    if (f.shOk) return null;
    const last = f.fy[f.fy.length - 1], list = f.fy.map((y) => ({ d: y.d, sh: fin(y.sh) && y.sh > 0 ? y.sh : y === last && f.bs && fin(f.bs.sh) && f.bs.sh > 0 ? f.bs.sh : null })).filter((y) => y.sh);
    return list.slice(1).map((y, i) => ({ d: y.d, from: list[i].d, x: y.sh / list[i].sh })).filter((q) => q.x > FN.SH_JUMP && !(splits || []).some((z) => z[0] > isoDay(q.from) - FN.SPLIT_NEAR && z[0] <= isoDay(q.d) + FN.SPLIT_NEAR)).pop() || null;
}
export function valuation(f, ctx) {
    const L = f.fy[f.fy.length - 1], flow = f.ttm && fin(f.ttm.ni) ? { ...f.ttm, kind: 'ttm' } : { ...L, kind: 'fy' }, bal = f.bs && fin(f.bs.eq) ? f.bs : L;
    const rate = f.cur === ctx.base ? 1 : ctx.fx && ctx.fx[f.cur] && fin(ctx.fx[f.cur].rate) && ctx.fx[f.cur].rate > 0 ? ctx.fx[f.cur].rate : null;
    const units = fin(f.units) && f.units > 0 ? f.units : 1;
    const px = fin(ctx.price) && ctx.price > 0 && rate ? ctx.price * units / (ctx.scale || 1) / rate : null;   // harga satu saham dalam mata uang laporan
    // Jumlah saham: neraca kuartal terakhir, atau tahun buku terakhir bila kosong. Bila keduanya ada tetapi berbeda lebih dari 2×, salah satunya galat.
    const shQ = fin(bal.sh) && bal.sh > 0 ? bal.sh : null, shY = fin(L.sh) && L.sh > 0 ? L.sh : null, shOdd = shQ && shY && (shQ / shY > 2 || shQ / shY < 0.5);
    const leap = !!shareLeap(f, ctx.splits), sh = shOdd || leap ? null : shQ || shY, noSh = leap ? 'lompat' : shOdd ? 'beda' : sh ? null : 'nihil', mcap = px != null && sh ? px * sh : null;
    const out = { flow, bal, rate, units, converted: rate != null && rate !== 1, mcap, per: null, perWhy: null, pbv: null, pbvWhy: null, ey: null };
    if (px == null) { out.perWhy = out.pbvWhy = 'kurs'; return out; }
    if ((ctx.splits || []).some((x) => x[0] > ctx.lastDay - FN.SPLIT_DAYS)) { out.perWhy = out.pbvWhy = 'split'; return out; }
    if (fin(flow.ni) && flow.ni <= 0) out.perWhy = 'rugi';
    else if (leap) out.perWhy = 'lompat';   // laba per sahamnya memakai jumlah saham yang sama: ikut tidak bisa dipercaya
    else {
        const a = fin(flow.eps) && flow.eps > 0 ? px / flow.eps : null, b = mcap != null && fin(flow.ni) && flow.ni > 0 ? mcap / flow.ni : null, per = a != null ? a : b;
        if (per == null) out.perWhy = noSh || 'tanpa';
        else if ((a != null && b != null && Math.abs(a / b - 1) > FN.TOL) || per < FN.PER_MIN) out.perWhy = 'ragu';
        else if (per > FN.PER_MAX) out.perWhy = 'tipis';
        else { out.per = per; out.ey = 1 / per; }
    }
    const pbv = mcap != null && fin(bal.eq) && bal.eq > 0 ? mcap / bal.eq : null;
    if (out.perWhy !== 'ragu' && pbv != null && pbv >= FN.PBV_MIN) out.pbv = pbv;
    else out.pbvWhy = f.eqWhy ? 'ekuitas' : fin(bal.eq) && bal.eq <= 0 ? 'negatif' : noSh || 'ragu';
    return out;
}

// Enam pemeriksaan. ok = true (lolos), false (gagal), atau null (tidak berlaku / datanya tidak ada); null tidak dihitung ke mana pun.
//  Ekuitas nol atau negatif (rugi menumpuk, atau pembelian kembali saham yang besar) menggagalkan pemeriksaan utang SAJA: ROE-nya
//  tidak bisa dihitung, dan menghitung fakta yang sama dua kali akan menggolongkan perusahaan yang sangat untung sebagai "lemah".
//  Neraca kuartalan sumbernya sering tanpa pos utang (kebanyakan emiten Jerman): pemeriksaan utang lalu memakai utang, kas, dan ekuitas dari neraca
//  tahunan, ketiganya dari tanggal yang sama (`at` = tanggal itu).
export function checks(f, sector) {
    const fy = f.fy, L = fy[fy.length - 1], flow = f.ttm && fin(f.ttm.ni) ? f.ttm : L, bal = f.bs && fin(f.bs.eq) ? f.bs : L, bank = isFinancial(sector);
    const nis = fy.map((y) => y.ni).filter(fin), prior = fy.slice(0, -1).map((y) => y.ni).filter(fin), pm = mean(prior);
    const revs = fy.filter((y) => fin(y.rev)), fcfs = fy.map((y) => y.fcf).filter(fin);
    const debtOf = fin(bal.debt) || !fin(L.debt) || !fin(L.eq) ? bal : L, nd = fin(debtOf.debt) ? debtOf.debt - (fin(debtOf.cash) ? debtOf.cash : 0) : null, roe = fin(flow.ni) && fin(bal.eq) && bal.eq > 0 ? flow.ni / bal.eq : null;
    const list = [
        { key: 'laba', name: 'Laba di setiap tahun buku', ok: nis.length >= 2 && fin(flow.ni) ? nis.every((x) => x > 0) && flow.ni > 0 : null, years: nis.filter((x) => x > 0).length, of: nis.length },
        { key: 'tahan', name: `Laba terakhir paling sedikit ${FN.KEEP * 100}% dari rata-rata tahun-tahun sebelumnya`, ok: prior.length && fin(flow.ni) ? (pm > 0 ? flow.ni >= FN.KEEP * pm : flow.ni > pm) : null, ratio: pm > 0 && fin(flow.ni) ? flow.ni / pm : null },
        { key: 'rev', name: 'Pendapatan tidak menyusut', ok: revs.length >= 2 && revs[0].rev > 0 ? revs[revs.length - 1].rev >= revs[0].rev : null, change: revs.length >= 2 && revs[0].rev > 0 ? revs[revs.length - 1].rev / revs[0].rev - 1 : null, from: revs.length ? revs[0].d : null, to: revs.length ? revs[revs.length - 1].d : null },
        { key: 'kas', name: 'Arus kas bebas positif di lebih dari separuh tahun', ok: bank || fcfs.length < 2 ? null : fcfs.filter((x) => x > 0).length * 2 > fcfs.length, years: fcfs.filter((x) => x > 0).length, of: fcfs.length },
        { key: 'utang', name: 'Utang bersih tidak melebihi ekuitas', ok: bank || !fin(debtOf.eq) ? null : debtOf.eq <= 0 ? false : nd == null ? null : nd <= FN.DEBT * debtOf.eq, ratio: nd != null && debtOf.eq > 0 ? nd / debtOf.eq : null, netDebt: nd, at: debtOf === bal ? null : L.d },
        { key: 'roe', name: `Laba terhadap ekuitas (ROE) paling sedikit ${FN.ROE * 100}%`, ok: roe == null ? null : roe >= FN.ROE, ratio: roe },
    ];
    return { list, bank, roe, netDebt: debtOf === bal ? nd : null };
}

// Golongan: 'lolos' = semua pemeriksaan yang berlaku lolos; 'lemah' = 12 bulan terakhir rugi, atau separuh lebih gagal; 'campuran' = di antaranya;
//  'kurang' = kurang dari MIN_CHECKS pemeriksaan yang bisa dihitung, kurang dari dua tahun buku, atau laporan terakhirnya sudah lebih tua dari STALE hari.
export function gradeOf(c, f, lastDay) {
    const used = c.list.filter((q) => q.ok !== null), pass = used.filter((q) => q.ok).length, L = f.fy[f.fy.length - 1], flow = f.ttm && fin(f.ttm.ni) ? f.ttm : L;
    const stale = lastDay - isoDay(L.d) > FN.STALE;
    const key = f.fy.length < 2 || used.length < FN.MIN_CHECKS || stale ? 'kurang' : pass === used.length ? 'lolos' : (fin(flow.ni) && flow.ni <= 0) || pass * 2 <= used.length ? 'lemah' : 'campuran';
    return { key, pass, of: used.length, stale };
}

// Satu emiten → semua angka yang ditampilkan. st = saham dari data harga (last, split, sector); dy = imbal dividen 12 bulan (boleh null).
export function fundamentals(f, st, env, dy = null) {
    if (!f || !Array.isArray(f.fy) || !f.fy.length) return null;
    const v = valuation(f, { price: st.last, scale: env.scale, base: env.base, fx: env.fx, splits: st.split || [], lastDay: env.lastDay }), c = checks(f, st.sector), g = gradeOf(c, f, env.lastDay);
    // Bagian laba yang dibagikan = imbal dividen × PER. Di atas 100% berarti dividennya lebih besar daripada labanya.
    const payout = fin(dy) && dy > 0 && v.per != null ? dy * v.per : null;
    return { cur: f.cur, fy: f.fy, eqWhy: f.eqWhy || null, ...v, checks: c.list, bank: c.bank, roe: c.roe, netDebt: c.netDebt, grade: g.key, pass: g.pass, of: g.of, stale: g.stale, payout };
}

// Kalimat yang menggabungkan harga (zona) dengan laporan keuangan. Keterangan keadaan, bukan anjuran.
export function readingOf(zone, grade) {
    if (grade === 'kurang' || !grade) return null;
    if (zone === 'murah') return grade === 'lolos' ? { tone: 'up', text: 'Murah, dan laporan keuangannya lolos semua pemeriksaan: harga turun tanpa pemburukan yang terlihat di angka-angka ini.' }
        : grade === 'lemah' ? { tone: 'dn', text: 'Murah, dan laporan keuangannya lemah: harga rendah seperti ini punya alasan yang terlihat di angka.' }
            : { tone: 'warn', text: 'Murah, dengan laporan keuangan campuran: lihat pemeriksaan mana yang gagal sebelum menyebutnya “harga bagus”.' };
    if (zone === 'mahal') return grade === 'lemah' ? { tone: 'dn', text: 'Mahal terhadap sejarahnya, padahal laporan keuangannya lemah.' }
        : grade === 'lolos' ? { tone: 'acc', text: 'Laporan keuangannya lolos semua pemeriksaan, tetapi harganya sedang mahal terhadap sejarahnya.' } : { tone: 'warn', text: 'Mahal terhadap sejarahnya, dengan laporan keuangan campuran.' };
    return grade === 'lolos' ? { tone: 'acc', text: 'Laporan keuangannya lolos semua pemeriksaan.' } : grade === 'lemah' ? { tone: 'dn', text: 'Laporan keuangannya lemah.' } : { tone: 'mute', text: 'Laporan keuangannya campuran.' };
}

// TENGOK KE BELAKANG, SATU PERIODE (bukan uji mundur). Tiap emiten digolongkan hanya dari tahun-tahun buku SEBELUM yang terakhir, lalu
//  dicatat hasil harganya terhadap pembanding sejak LAG minggu sesudah tutup buku itu (jeda terbit laporan) sampai data terakhir.
//  Gunanya menjawab dengan jujur: apakah golongan ini pernah membedakan hasil? Keterbatasannya besar dan tidak bisa dihapus dari sini:
//  hanya satu periode; angkanya angka yang diketahui HARI INI (penyajian kembali ikut terbawa); dan daftar sahamnya daftar hari ini,
//  jadi emiten lemah yang sudah bangkrut atau keluar bursa tidak ikut dan golongan "lemah" tampak lebih baik daripada kenyataan.
export function lookBack(stocks, bench, fundStocks) {
    const g = { lolos: [], campuran: [], lemah: [] }, cheap = { lolos: [], campuran: [], lemah: [] }, spans = [];
    for (const s of stocks) {
        const f = fundStocks[s.code]; if (!f || !Array.isArray(f.fy) || f.fy.length < 3) continue;
        const past = { cur: f.cur, fy: f.fy.slice(0, -1), ttm: null, bs: null }, L = past.fy[past.fy.length - 1], w = Math.floor((isoDay(L.d) + 3) / 7) + FN.LAG, end = Math.min(lastW(s), lastW(bench));
        const key = gradeOf(checks(past, s.sector), past, isoDay(L.d)).key, a = at(s, w), b = at(bench, w), a1 = at(s, end), b1 = at(bench, end);
        if (!g[key] || !(a > 0) || !(b > 0) || !(a1 > 0) || !(b1 > 0) || end - w < 26) continue;
        const x = a1 / a / (b1 / b) - 1, p = pctlSeries(s.c)[w - s.w0];   // p: seberapa murah PADA minggu itu, dari data sampai minggu itu saja
        g[key].push(x); spans.push(end - w);
        if (p != null && p <= EQ.CHEAP) cheap[key].push(x);
    }
    const sum = (o) => Object.entries(o).map(([key, x]) => ({ key, n: x.length, median: median(x), hit: x.length ? x.filter((v) => v > 0).length / x.length : null }));
    const edge = (o) => (o.lolos.length >= FN.MIN_GROUP && o.lemah.length >= FN.MIN_GROUP ? median(o.lolos) - median(o.lemah) : null);
    // cheap = saringan gabungan ditengok ke belakang: hanya saham yang saat itu berada di zona murah.
    return { rows: sum(g), n: spans.length, weeks: median(spans), edge: edge(g), cheap: { rows: sum(cheap), n: cheap.lolos.length + cheap.campuran.length + cheap.lemah.length, edge: edge(cheap) } };
}

// Saringan gabungan untuk daftar saham: harga terhadap sejarahnya × rekam jejak × laporan keuangan.
//  Saringan hanya memilih baris yang tampil. Ia tidak menilai, dan syarat yang digabung tidak menjadi lebih terbukti karena digabung.
export const SIEVES = ['', 'murah', 'murah-kuat', 'murah-lolos', 'murah-lemah', 'tiga'];
export const sieveNeedsFund = (key) => key === 'murah-lolos' || key === 'murah-lemah' || key === 'tiga';
export function sieve(a, key) {
    if (!key) return true;
    if (!SIEVES.includes(key) || a.zone !== 'murah') return false;
    const g = a.fn ? a.fn.grade : null;
    return key === 'murah' || (key === 'murah-kuat' && a.rec === 'kuat') || (key === 'murah-lolos' && g === 'lolos') || (key === 'murah-lemah' && g === 'lemah') || (key === 'tiga' && g === 'lolos' && a.rec === 'kuat');
}
