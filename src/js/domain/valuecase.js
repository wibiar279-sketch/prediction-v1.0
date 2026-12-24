import { CFG } from '../config.js';
import { big, nf, pct } from '../core/format.js';
import { fin, str } from '../core/util.js';
import { floatOf, momOf } from './scoring.js';

// ====================================================================
// RANTAI NILAI — kenapa nilai sebuah koin BISA naik, diurai menjadi mata rantai sebab-akibat.
//
// Skor (scoring.js) MENJUMLAH kriteria. Nilai token tidak bekerja seperti penjumlahan, melainkan seperti perkalian:
// jaringan boleh ramai, tetapi bila bayarannya tidak sampai ke pemegang token, atau habis oleh koin baru yang terbit,
// harganya tidak ikut naik. Satu mata rantai putus, seluruh alasan gugur. Itu yang dibaca di sini.
//
// Semua status disusun dari data yang sama dengan Skor, dengan aturan tetap. Tidak ada pendapat dan tidak ada AI.
// Yang dijawab: "lewat jalan apa nilainya bisa naik, dan jalan itu tersambung atau tidak". BUKAN "harganya akan naik".
// Ambang tiap mata rantai adalah pilihan rancangan. Uji mundurnya (tools/backtest/fees.mjs) belum membuktikan maupun membantahnya.
// ====================================================================
export const VC_ST = { kuat: 'tersambung', sedang: 'setengah', lemah: 'lemah', putus: 'putus', kosong: 'belum diketahui' };
const MESIN = {
    rantai: 'Token sebuah jaringan naik nilainya lewat satu jalan: makin banyak orang membayar untuk memakai jaringannya, bayaran itu sampai ke pemegang token, dan koin baru yang terbit lebih sedikit daripada yang diserap.',
    aplikasi: 'Token sebuah aplikasi naik nilainya lewat satu jalan: makin banyak orang membayar untuk memakai aplikasinya, bayaran itu sampai ke pemegang token, dan koin baru yang terbit lebih sedikit daripada yang diserap.',
    uang: 'Koin jenis uang tidak punya pendapatan. Nilainya naik hanya bila makin banyak orang mau memegangnya sementara jumlahnya terbatas. Tidak ada angka pendapatan yang bisa menopang harga bila minat itu surut.'
};
const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;

// c = koin, d = data koin (dataOf), A = hasil assess. Keluaran murni: tidak membaca state, tidak menyentuh DOM.
export function valueCase(c, d, A) {
    const all = A.surv.items.concat(A.up.items), I = (k) => all.find((i) => i.k === k) || null, m = d.man || {}, mk = d.mk, fe = d.fees && !d.fees.none ? d.fees : null, fl = floatOf(mk);
    const L = [], add = (k, q, pos, neg, st, bukti, ev, need, patah) => L.push({ k, q, pos, neg, st, bukti, ev, need, patah });
    if (c.type === 'uang') {
        // 1. dipegang luas dan teruji waktu
        const lk = I('likuid'), um = I('umur'), have = [lk, um].filter((i) => i && i.pts != null), r = have.length ? have.reduce((a, i) => a + i.pts, 0) / have.reduce((a, i) => a + i.max, 0) : null;
        add('dipegang', 'Sudah dipegang banyak orang dan teruji waktu?', 'Dipegang luas dan teruji waktu', 'Belum dipegang luas atau belum teruji',
            r == null ? 'kosong' : r >= 0.7 ? 'kuat' : r >= 0.45 ? 'sedang' : 'lemah', have.length ? have.map((i) => i.val).join('; ') : 'Data pasar dan riwayat harga tidak tersedia.', 'sedang',
            'Bertahan melewati satu masa pasar turun penuh, dengan peringkat dan volume yang tidak merosot.', 'Peringkatnya turun keluar dari 30 besar, atau volume hariannya mengering.');
        // 2. jalur pembeli baru
        const e = I('etf'), p = I('pakd'), etf = e && e.pts != null ? e.pts > 0 : null, pk = m.pakd === 'ada' ? true : m.pakd === 'tidak' ? false : null;
        add('pembeli', 'Ada jalur resmi bagi pembeli baru?', 'Punya jalur resmi bagi pembeli baru', 'Jalur resmi bagi pembeli baru sempit',
            etf == null && pk == null ? 'kosong' : etf && pk ? 'kuat' : etf || pk ? 'sedang' : 'lemah', 'ETF spot di AS: ' + (e ? e.val : 'belum diketahui') + '; pedagang berizin OJK: ' + (p ? p.val : 'belum dicek'), 'sedang',
            'Terbit ETF spot di AS atau jalur resmi lain yang bisa dipakai lembaga, dan tersedia di pedagang berizin OJK.', 'ETF-nya ditutup, atau koinnya dihapus dari pedagang berizin.');
        // 3. kelangkaan
        add('langka', 'Jumlahnya terbatas?', 'Jumlahnya terbatas', 'Jumlahnya tidak terbatas',
            !mk ? 'kosong' : !mk.max ? 'lemah' : fl != null && fl >= 0.8 ? 'kuat' : 'sedang',
            !mk ? 'Data suplai tidak tersedia.' : (mk.max ? 'punya batas suplai' : 'tidak punya batas suplai: koin baru terus terbit') + (fl != null ? '; ' + nf(fl * 100, 0) + '% sudah beredar' : ''), 'sedang',
            mk && !mk.max ? 'Penerbitan koin baru melambat sampai jauh di bawah pertumbuhan pemegangnya.' : 'Sisa koin yang belum beredar selesai dilepas tanpa menekan harga.', 'Aturan suplainya diubah sehingga batasnya dilonggarkan.');
        // 4. bukan Bitcoin: uang cenderung mengerucut ke satu pemenang
        if (c.sym !== 'BTC') {
            const mo = momOf(c, d);                                 // keadaan sekarang, bukan ramalan: uji mundur membantah "yang baru unggul akan terus unggul"
            add('saing', 'Tidak kalah dari Bitcoin sebagai uang?', 'Tidak kalah dari Bitcoin', 'Tertinggal dari Bitcoin',
                !mo ? 'kosong' : mo.w === 2 ? 'kuat' : mo.w === 1 ? 'sedang' : 'lemah', !mo ? 'Riwayat harga setahun tidak tersedia.' : mo.val + '. Uang cenderung mengerucut ke satu pemenang; koin jenis uang selain Bitcoin perlu alasan kenapa orang memilihnya. Unggul baru-baru ini tidak meramal unggul berikutnya (lihat Rapor uji mundur).', 'lemah',
                'Bertahan tidak tertinggal dari Bitcoin selama beberapa tahun, disertai pemakaian nyata yang tidak dilayani Bitcoin.', 'Tertinggal dari Bitcoin dua tahun berturut-turut.');
        }
    } else {
        const f1 = fe && fin(fe.f1y) ? fe.f1y : null;
        // 1. pemakaian berbayar
        add('pakai', 'Ada yang membayar untuk memakainya?', 'Ada pemakaian berbayar yang nyata', 'Pemakaian berbayarnya kecil',
            f1 == null ? 'kosong' : f1 <= 0 ? 'putus' : f1 >= 1e8 ? 'kuat' : f1 >= 5e6 ? 'sedang' : 'lemah',
            f1 == null ? (d.fees ? 'Data fee tidak ditemukan di DefiLlama.' : 'Data fee dari DefiLlama belum masuk atau gagal diambil.') : f1 <= 0 ? 'Fee 12 bulan terakhir nol: belum ada yang membayar.' : 'fee 12 bulan ' + big(f1) + (fe.fEst ? ' (taksiran dari 30 hari terakhir)' : ''), 'sedang',
            'Pemakaian berbayar tumbuh sampai fee setahun melewati ' + big(1e8) + '.', f1 > 0 ? 'Fee setahun turun di bawah separuh angka sekarang (' + big(f1 / 2) + ').' : 'Pemakaian berbayarnya berhenti.');
        // 2. pemakaian bertambah: laju fee 30 hari terhadap rata-rata setahun. Stablecoin di jaringannya hanya ditulis sebagai keterangan:
        //    uji mundur membantah bahwa stablecoin yang bertambah diikuti hasil yang lebih baik, jadi ia tidak lagi menentukan status (v2.3).
        const ratio = fe && !fe.fEst && f1 > 0 && fin(fe.f30) ? fe.f30 * 12 / f1 : null, st = d.stab && !d.stab.none && fin(d.stab.yoy) ? d.stab : null, sig = [], ev2 = [];
        if (ratio != null) { sig.push(ratio >= 1 ? 1 : ratio >= 0.7 ? 0.5 : 0); ev2.push('laju fee 30 hari terakhir ' + nf(ratio * 100, 0) + '% dari rata-rata setahun'); }
        if (st) ev2.push('stablecoin di ' + c.chain + ' ' + pct(st.yoy, 0) + ' setahun (keterangan; tidak menentukan status)');
        const g = sig.length ? mean(sig) : null;
        add('tumbuh', 'Pemakaiannya sedang bertambah?', 'Pemakaiannya sedang bertambah', 'Pemakaiannya sedang menyusut',
            g == null ? 'kosong' : g >= 0.75 ? 'kuat' : g <= 0.25 ? 'lemah' : 'sedang', g == null ? 'Tidak ada data laju fee.' + (ev2.length ? ' ' + ev2.join('; ') + '.' : '') : ev2.join('; '), 'lemah',
            'Laju fee 30 hari kembali di atas rata-rata setahun.', 'Laju fee 30 hari bertahan di bawah 70% rata-rata setahun selama dua kuartal.');
        // 3. bayaran sampai ke pemegang token
        const ac = I('accr'), lv = ac && ac.pts != null ? Math.round(ac.pts / 5) : null, revZero = !!(fe && fin(fe.r1y) && fe.r1y <= 0 && !fe.rEst);
        add('sampai', 'Bayaran itu sampai ke pemegang token?', 'Pendapatan sampai ke pemegang token', 'Pendapatan tidak sampai ke pemegang token',
            revZero ? 'putus' : lv == null ? 'kosong' : lv >= 3 ? 'kuat' : lv === 2 ? 'sedang' : lv === 1 ? 'lemah' : 'putus',
            revZero ? 'Pendapatan protokol setahun nol' + (f1 > 0 ? ': fee ' + big(f1) + ' seluruhnya jatuh ke pihak lain.' : '.') : lv == null ? 'Belum diisi (tab Skor).' : String(ac.val).replace(/^[a-z ]+: /, ''), 'sedang',
            'Protokol mulai membakar, membeli kembali, atau membagikan pendapatannya ke pemegang token.', 'Pembelian kembali, pembakaran, atau pembagian pendapatan dihentikan atau dikurangi.');
        // 4. tidak habis oleh koin baru
        const un = fin(m.unlock) ? m.unlock : null, noMax = !!(mk && !mk.max);
        let s4 = un != null && un > CFG.MAX_UNLOCK ? 'putus' : fl != null && fl < CFG.MIN_FLOAT ? 'putus' : un == null && fl == null ? 'kosong'
            : un != null ? (un <= 5 ? 'kuat' : 'sedang') : fl >= CFG.FULL_FLOAT ? 'kuat' : fl >= 0.8 ? 'sedang' : 'lemah';
        if (s4 !== 'putus' && s4 !== 'kosong' && fl != null && fl < 0.6) s4 = 'lemah';
        if (s4 === 'kuat' && noMax) s4 = 'sedang';
        add('encer', 'Tidak habis oleh koin baru yang terbit?', 'Koin baru yang terbit kecil', 'Koin baru yang terbit masih banyak', s4,
            [fl != null ? nf(fl * 100, 0) + '% sudah beredar' : 'porsi beredar tidak tersedia', un != null ? 'unlock 12 bulan ke depan ' + nf(un, 1) + '% dari suplai beredar' : 'jadwal unlock belum diperiksa', noMax ? 'tidak punya batas suplai (imbalan staking terus menambah koin)' : ''].filter(Boolean).join('; '), 'sedang',
            un == null ? 'Periksa jadwal unlock 12 bulan ke depan, lalu isi angkanya di tab Skor.' : 'Sisa suplai terkunci selesai dilepas, atau unlock 12 bulan turun di bawah 5%.', 'Unlock 12 bulan ke depan melewati ' + CFG.MAX_UNLOCK + '% dari suplai beredar.');
        // 5. harga belum membayar semuanya di muka
        const rev = fe && fin(fe.r1y) && fe.r1y > 0 ? fe.r1y : null, base = rev || (!revZero && f1 > 0 ? f1 : null), ps = mk && mk.cap && base ? mk.cap / base : null;
        add('harga', 'Harga belum membayar semuanya di muka?', 'Harga belum mahal terhadap pendapatan', 'Harga sudah mendahului pendapatan',
            revZero && mk && mk.cap ? 'lemah' : ps == null ? 'kosong' : ps <= 50 ? 'kuat' : ps <= 300 ? 'sedang' : 'lemah',
            revZero && mk && mk.cap ? 'Pendapatan protokol nol, jadi seluruh nilai pasar ' + big(mk.cap) + ' berdiri di atas harapan.' : ps == null ? 'Butuh nilai pasar dan data pendapatan atau fee.' : 'nilai pasar ' + big(mk.cap) + ' = ' + nf(ps, ps >= 100 ? 0 : 1) + ' kali ' + (rev ? 'pendapatan' : 'fee (pendapatan tidak tersedia)') + ' setahun', 'lemah',
            'Pendapatan tumbuh lebih cepat daripada harga, sampai nilai pasar di bawah 300 kali pendapatan setahun.', 'Kelipatannya naik di atas 300 kali tanpa kenaikan pendapatan: harga lari mendahului bukti.');
    }
    const by = (s) => L.filter((l) => l.st === s), putus = by('putus'), lemah = by('lemah'), kosong = by('kosong'), kuat = by('kuat'), sedang = by('sedang'), n = L.length;
    const names = (a) => a.map((l) => '"' + l.q.replace(/\?$/, '') + '"').join(', ');
    let v;
    if (putus.length) v = { k: 'putus', tone: 'dn', title: 'Rantai nilainya putus', text: 'Putus di ' + names(putus) + '. Selama mata rantai itu belum tersambung, ramainya pemakaian tidak berubah menjadi kenaikan nilai token.' };
    else if (lemah.length) v = { k: 'lemah', tone: 'warn', title: 'Ada alasan, tetapi ' + (lemah.length === 1 ? 'satu' : nf(lemah.length)) + ' mata rantainya lemah', text: 'Lemah di ' + names(lemah) + '. Kekuatan seluruh rantai ditentukan mata rantai terlemahnya, bukan rata-ratanya.' };
    else if (kosong.length) v = { k: 'buta', tone: 'mute', title: 'Belum bisa disimpulkan', text: nf(kosong.length) + ' dari ' + nf(n) + ' mata rantai tidak ada datanya: ' + names(kosong) + '. Mata rantai yang tidak terlihat tidak boleh dianggap tersambung.' };
    else if (kuat.length >= n - 1) v = { k: 'utuh', tone: 'up', title: 'Rantai nilainya tersambung', text: 'Semua mata rantai tersambung menurut data hari ini. Ini alasan berangka kenapa nilainya bisa naik; bukan jaminan bahwa akan naik.' };
    else v = { k: 'setengah', tone: 'acc', title: 'Tersambung, tetapi belum kuat', text: nf(sedang.length) + ' dari ' + nf(n) + ' mata rantai baru setengah tersambung. Alasannya ada, buktinya belum tebal.' };
    if (A.status === 'gugur') v.text += ' Koin ini juga gugur di saringan, jadi rantai yang tersambung pun belum cukup.';
    const line = (l, lab) => lab + ': ' + l.bukti.replace(/\.$/, '') + '.';
    const alasan = kuat.concat(sedang).map((l) => line(l, l.pos)), lawan = putus.concat(lemah).map((l) => line(l, l.neg));
    const syarat = putus.concat(lemah, kosong.filter((l) => l.k === 'encer')).map((l) => l.need), patah = kuat.concat(sedang).map((l) => l.patah);
    // Draf catatan tesis: hanya dipakai untuk kolom yang masih kosong, tidak pernah menimpa tulisan pengguna.
    const draf = { bull: str((kuat.length ? kuat : sedang).map((l) => line(l, l.pos)).join(' '), 600), bear: str(lawan.join(' '), 600), kill: str(patah.slice(0, 3).join(' '), 600) };
    return { tipe: c.type, mesin: MESIN[c.type] || MESIN.aplikasi, links: L, v, alasan, lawan, syarat, patah, nKosong: kosong.length, draf };
}
