import { CFG, DAY } from '../config.js';
import { big, blnTh, nf, nfS, pct, tgl } from '../core/format.js';
import { fin, str } from '../core/util.js';
import { corrWord, relOf, vsBtc } from './relative.js';
import { floatOf } from './scoring.js';

// ====================================================================
// BACAAN — putusan dan komentar per koin yang dibuat dari ATURAN TETAP, tanpa AI. Semua fungsi murni (bisa diuji).
//
//  Dua pertanyaan yang dijawab ("Sekarang harus bagaimana", "Kenapa skornya segitu"):
//  satu kalimat putusan → yang menguatkan → yang melemahkan → apa yang belum dinilai → bacaan grafik →
//  apa yang mengubah putusan → langkah berikut.
//
//  Tidak ada angka atau klaim baru di sini: bacaan ini hanya MENYUSUN ULANG hasil saringan, skor, dan riwayat harga
//  menjadi kalimat. Garis batas 25 poin = garis tengah "Peta koin"; itu pilihan rancangan, belum diuji balik.
// ====================================================================
const READ_MID = 25;
// Bacaan "kaitan dengan Bitcoin" (i2; menggantikan bacaan RSI dan rata-rata bergerak, yang alat dagang jangka pendek).
//  h = ringkasan riwayat (histOf), rel = ukuran dari relOf(). Mengembalikan null bila riwayat tidak ada.
function chartRead(h, btc, isBtc, rel) {
    if (!h || !h.ks || h.ks.length < 8) return null;
    const b = rel && rel.b104, c52 = rel && rel.c52, dn = rel && rel.down, v = vsBtc(rel || null);
    const out = { lines: [], vs: v.k, beta: b ? +b.beta.toFixed(2) : null, r52: c52 ? +c52.r.toFixed(2) : null, r2: b ? Math.round(b.r2 * 100) : null, rel: rel && rel.rel ? rel.rel.map((x) => (fin(x) ? +x.toFixed(2) : null)) : null,
        down: dn ? { n: dn.n, coin: +(dn.coin * 100).toFixed(1), btc: +(dn.btc * 100).toFixed(1) } : null, wkAth: h.athT ? Math.max(0, Math.round((h.last - h.athT) / (7 * DAY))) : null, dd: h.dd, maxDD: h.maxDD };
    const L = (tone, t) => out.lines.push({ tone, t });
    L(v.tone === 'acc' ? 'mute' : v.tone, v.t);
    if (!isBtc && b) L('mute', 'Sekitar ' + nf(b.r2 * 100, 0) + '% naik-turun mingguannya mengikuti Bitcoin (2 tahun terakhir). Beta ' + nfS(b.beta, 2) + ': saat Bitcoin bergerak 10%, koin ini rata-rata bergerak ' + nf(Math.abs(b.beta) * 10, 0) + '% ke arah ' + (b.beta >= 0 ? 'yang sama' : 'sebaliknya') + '.' + (b.beta > 1.15 ? ' Artinya ia memperbesar naik-turun Bitcoin, bukan mengimbanginya.' : ''));
    else if (!isBtc) L('mute', 'Riwayat bersama Bitcoin belum 2 tahun, jadi beta dan korelasinya belum dihitung.');
    if (!isBtc && dn) L(dn.coin < dn.btc ? 'dn' : 'mute', 'Pada ' + dn.n + ' minggu ketika Bitcoin jatuh lebih dari 10% (3 tahun terakhir), koin ini rata-rata ' + pct(dn.coin, 0) + ', Bitcoin ' + pct(dn.btc, 0) + '.' + (dn.coin < dn.btc ? ' Saat pasar jatuh, ia jatuh lebih dalam.' : ''));
    if (fin(h.dd)) {
        const deepest = fin(h.maxDD) && h.dd <= h.maxDD * 0.98;
        L(h.dd <= -0.5 ? 'dn' : 'mute', (h.dd > -0.005 ? 'Harga berada di puncaknya.' : 'Turun ' + nf(-h.dd * 100, 0) + '% dari puncak di riwayat harga Binance' + (h.athT ? ' (' + blnTh(h.athT) + (out.wkAth ? ', ' + out.wkAth + ' minggu lalu' : '') + ')' : '') + '.')
            + (h.dd > -0.005 || !fin(h.maxDD) ? '' : deepest ? ' Ini penurunan terdalam sepanjang riwayat itu.' : ' Penurunan terdalam yang pernah dilewatinya: ' + nf(-h.maxDD * 100, 0) + '%.'));
    }
    const g = rel && rel.gold52;
    if (g) L('mute', 'Dengan emas (52 minggu): korelasi ' + nfS(g.r, 2) + ', ' + corrWord(g) + '.' + (g.zero ? ' Emas tidak membantu menjelaskan gerak koin ini.' : ''));
    return out;
}
const READ_HOW = { pakd: 'isi "Tersedia di pedagang berizin OJK?" di tab Skor', dev: 'tekan "Cek aktivitas pengembang di GitHub" di tab Skor', etf: 'isi "ETF spot di AS" di tab Skor', accr: 'isi "Pendapatan mengalir ke pemegang token" di tab Skor',
    fee: 'tidak ada baris yang cocok di DefiLlama', val: 'butuh data pendapatan dari DefiLlama', tumbuh: 'data stablecoin jaringan ini tidak tersedia', utuh: 'harga puncak tidak tersedia', umur: 'riwayat harga tidak tersedia', mom: 'riwayat harga setahun tidak tersedia', likuid: 'data pasar tidak tersedia', ruang: 'data pasar tidak tersedia', suplai: 'data suplai tidak tersedia' };
// c = koin, d = data koin (dataOf), A = hasil assess, x = { th: catatan tesis, hasAi, inBkt, now, feeSt: keadaan sumber fee }
//  d.fees null = DefiLlama belum menjawab atau gagal (putusan ditunda); { none: true } = sudah menjawab, koinnya memang tidak ada di sana.
//  d.mk null = harga, nilai pasar, dan suplai belum masuk atau gagal: putusan juga ditunda. Tanpa itu Bitcoin pernah tertulis "Lemah di keduanya".
export function readCoin(c, d, A, x) {
    x = x || {};
    const mkWait = !d.mk, feeWait = d.fees ? '' : x.feeSt === 'gagal' ? 'gagal diambil' : 'belum masuk';
    const all = A.surv.items.map((i) => Object.assign({ grp: 'Daya tahan' }, i)).concat(A.up.items.map((i) => Object.assign({ grp: 'Ruang naik' }, i)));
    const scored = all.filter((i) => i.pts != null), r = (i) => i.pts / i.max, brief = (i) => ({ k: i.k, grp: i.grp, label: i.label, val: i.val, pts: i.pts, max: i.max });
    const kuat = scored.filter((i) => r(i) >= 0.6).sort((a, b) => r(b) - r(a) || b.max - a.max).slice(0, 3).map(brief);
    const lemah = scored.filter((i) => r(i) <= 0.4).sort((a, b) => r(a) - r(b) || b.max - a.max).slice(0, 3).map(brief);
    const kosong = all.filter((i) => i.pts == null && !i.info && !/^tidak berlaku/.test(String(i.val))).map((i) => ({ k: i.k, label: i.label, max: i.max, how: feeWait && (i.k === 'fee' || i.k === 'val') ? 'data DefiLlama ' + feeWait : READ_HOW[i.k] || 'data tidak tersedia' }));
    const got = A.surv.max + A.up.max, s = A.surv.got, u = A.up.got, fg = A.flags.filter((f) => f.lv === 'g'), th = x.th || {};
    const lengkap = { got, full: 100, pct: Math.round(got) };
    let v;
    if (A.status === 'gugur') v = { k: 'gugur', tone: 'dn', title: 'Tidak layak dipegang 5–10 tahun', text: 'Gugur di saringan: ' + fg.map((f) => f.t).join(' ') };
    else if (A.status === 'data') v = { k: 'data', tone: 'mute', title: 'Belum bisa dinilai', text: 'Data pasar dan riwayat harganya tidak tersedia saat ini. Muat ulang, atau periksa ID CoinGecko koin ini.' };
    else {
        const tail = 'Daya tahan ' + nf(s) + ' dari ' + nf(A.surv.max) + ', ruang naik ' + nf(u) + ' dari ' + nf(A.up.max) + '.';
        if (mkWait) v = { k: 'data', tone: 'mute', title: 'Belum bisa diputuskan: data pasar belum masuk', text: 'Harga, nilai pasar, dan suplai koin ini belum masuk atau gagal diambil dari CoinGecko dan CoinPaprika, padahal ikut menentukan kedua skor. Skor sementara: ' + tail.charAt(0).toLowerCase() + tail.slice(1) };
        else if (feeWait) v = { k: 'data', tone: 'mute', title: 'Belum bisa diputuskan: data fee belum masuk', text: 'Data fee dan pendapatan dari DefiLlama ' + feeWait + ', padahal ikut menentukan kedua skor.' + (x.feeSt === 'gagal' ? ' Tekan tombol muat ulang untuk mencoba lagi.' : '') + ' Skor sementara: ' + tail.charAt(0).toLowerCase() + tail.slice(1) };
        else if (s >= READ_MID && u >= READ_MID) v = { k: 'cari', tone: 'up', title: 'Bertahan dan masih punya ruang', text: tail + ' Ini kuadran yang dicari di Peta koin. Lolos saringan tetap bukan anjuran beli.' };
        else if (s >= READ_MID) v = { k: 'tahan', tone: 'acc', title: 'Tahan banting, ruang naik sempit', text: tail + ' Lebih mirip penopang daripada pelipat ganda: buktinya kuat untuk bertahan, lemah untuk naik berkali-kali lipat.' };
        else if (u >= READ_MID) v = { k: 'spek', tone: 'warn', title: 'Ruang lebar, rawan mati', text: tail + ' Ruang naiknya ada, bukti bertahannya belum. Koin seperti ini yang paling sering hilang.' };
        else v = { k: 'lemah', tone: 'mute', title: 'Lemah di keduanya', text: tail + ' Belum ada alasan berangka untuk memegangnya 5–10 tahun.' };
        if (!mkWait && !feeWait && (Math.abs(s - READ_MID) <= 2 || Math.abs(u - READ_MID) <= 2)) v.text += ' Posisinya dekat garis batas: satu isian saja bisa memindahkannya.';
        if (!mkWait && !feeWait && got < 70) v.text += ' Putusan sementara: baru ' + nf(got) + ' dari 100 poin yang datanya tersedia.';
        if (A.nWarn) v.text += ' Ada ' + A.nWarn + ' peringatan yang belum dibereskan.';
    }
    const ch = chartRead(d.hist, d.btc, c.sym === 'BTC', relOf(c.sym)), noUnlock = A.flags.some((f) => /unlock/.test(f.t) && /belum diperiksa/.test(f.t)), noPakd = A.flags.some((f) => /OJK/.test(f.t) && /Belum dicek/.test(f.t)), fl = floatOf(d.mk);
    const turun = [], naik = [], langkah = [];
    if (A.status === 'gugur') fg.forEach((f) => naik.push('Kembali lolos hanya bila ini berubah: ' + f.t));
    else {
        if (noUnlock) turun.push('Gugur bila unlock 12 bulan ke depan ternyata di atas ' + CFG.MAX_UNLOCK + '% dari suplai beredar (belum diperiksa).');
        if (noPakd) turun.push('Gugur bila ternyata tidak tersedia di pedagang berizin OJK (belum dicek).');
        if (fl != null && fl < 0.45) turun.push('Koin yang beredar baru ' + nf(fl * 100, 0) + '%; di bawah ' + (CFG.MIN_FLOAT * 100) + '% akan gugur.');
        if (d.mk && fin(d.mk.vol) && d.mk.vol < 5 * CFG.MIN_VOL) turun.push('Volume sehari ' + big(d.mk.vol) + '; di bawah ' + big(CFG.MIN_VOL) + ' akan gugur.');
        lemah.slice(0, 2).forEach((i) => naik.push(i.grp + ' bertambah bila "' + i.label + '" membaik (sekarang ' + nf(i.pts) + ' dari ' + nf(i.max) + ').'));
        if (kosong.length) naik.push('Masih ada ' + nf(kosong.reduce((a, i) => a + i.max, 0)) + ' poin yang belum dinilai karena datanya kosong.');
    }
    turun.push(str(th.kill, 300) ? 'Syarat gugur Anda sendiri: "' + str(th.kill, 300) + '"' : 'Anda belum menulis syarat gugur sendiri untuk koin ini.');
    if (A.status === 'gugur') langkah.push(x.inBkt ? 'Keluarkan dari keranjang rencana beli: koin ini gugur saringan.' : 'Jangan dimasukkan ke rencana beli selama tanda yang menggugurkan masih ada.');
    if (noPakd) langkah.push('Cek apakah koin ini dijual di pedagang berizin OJK, lalu isi di tab Skor.');
    if (noUnlock) langkah.push('Cari jadwal unlock 12 bulan ke depan (bisa lewat Riset AI), lalu isi angkanya di tab Skor.');
    if (c.gh && kosong.some((i) => i.k === 'dev')) langkah.push('Tekan "Cek aktivitas pengembang di GitHub" di tab Skor.');
    if (!str(th.kill, 300)) langkah.push('Tulis syarat gugur di tab Catatan sebelum membeli.');
    else if (!th.rev || (x.now && x.now - th.rev > 91 * DAY)) langkah.push(th.rev ? 'Tinjau ulang catatan tesis: terakhir ditinjau ' + tgl(th.rev) + '.' : 'Baca ulang catatan tesis, lalu tandai sudah ditinjau.');
    if (!x.hasAi && A.status !== 'gugur') langkah.push('Jalankan Riset AI untuk berita dan risiko 12 bulan terakhir (berbayar, hanya saat diklik).');
    return { v, lengkap, kuat, lemah, kosong, grafik: ch, turun, naik, langkah: langkah.slice(0, 5) };
}
// Apakah jalur kunci ("dayaTahan.rincian.2.poin") benar-benar ada di objek? Dipakai untuk memeriksa rujukan AI.
export function pathExists(obj, path) {
    if (typeof path !== 'string' || !/^[A-Za-z0-9_.]{1,120}$/.test(path)) return false;
    let cur = obj;
    const parts = path.split('.');
    for (let i = 0; i < parts.length; i++) {
        if (cur == null || typeof cur !== 'object' || !Object.prototype.hasOwnProperty.call(cur, parts[i])) return false;
        cur = cur[parts[i]];
    }
    return cur != null;                                              // kunci yang isinya null = datanya tidak ada → tidak boleh dijadikan dasar
}
