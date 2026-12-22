// ====================================================================
// TEKNIKAL dan JEJAK ARUS — membaca ringkasan harian yang dihitung pengambil data (tools/market/lib.mjs: technical, flow).
//  Tidak tahu apa-apa tentang layar atau jaringan.
//
//  Dua hal yang perlu diingat saat memakai hasilnya:
//    1. Teknikal bicara tentang beberapa minggu sampai beberapa bulan. Halaman ini bicara tentang memegang bertahun-tahun.
//       Keduanya bisa berlawanan tanpa ada yang salah: saham bisa murah terhadap sejarahnya dan tetap dalam tren turun.
//    2. Jejak arus di sini dibuat dari harga dan volume. Itu BUKAN bandarmology yang sebenarnya: data broker (siapa membeli dan menjual)
//       tidak ada di sumber. Volume besar saat harga naik bisa pembelian besar, bisa juga satu berita.
//  Semua ambang dipilih sebelum melihat hasil dan tidak diuji mundur di sini.
// ====================================================================
import { fin } from '../core/util.js';

export const TK = { RSI_HI: 70, RSI_LO: 30, CMF: 0.08, NET: 0.1, MOVE: 0.05, VR: 1.5, NEAR: 0.03 };

// Tren: letak harga terhadap rata-rata 50 dan 200 hari. `cross` = hari bursa sejak MA50 memotong MA200 (+ ke atas, − ke bawah).
export function trendOf(tk, last) {
    if (!tk || !fin(last) || !fin(tk.ma50)) return null;
    const a50 = last >= tk.ma50, has200 = fin(tk.ma200), a200 = has200 ? last >= tk.ma200 : null, stack = has200 ? Math.sign(tk.ma50 - tk.ma200) : 0;
    const key = !has200 ? (a50 ? 'naik' : 'turun') : a50 && a200 && stack > 0 ? 'naik' : !a50 && !a200 && stack < 0 ? 'turun' : 'campuran';
    return { key, a50, a200, d50: last / tk.ma50 - 1, d200: has200 ? last / tk.ma200 - 1 : null, cross: fin(tk.cross) ? tk.cross : null };
}
// Momentum: RSI 14 hari dan MACD. `macd` = arah selisih MACD terhadap garis sinyalnya, dibanding lima hari lalu.
export function momentumOf(tk) {
    if (!tk || !fin(tk.rsi)) return null;
    const h = fin(tk.macd) && fin(tk.macdS) ? tk.macd - tk.macdS : null, h5 = fin(tk.macdH5) ? tk.macdH5 : null;
    return { rsi: tk.rsi >= TK.RSI_HI ? 'jenuh-beli' : tk.rsi <= TK.RSI_LO ? 'jenuh-jual' : 'netral', hist: h, macd: h == null ? null : h > 0 ? (h5 != null && h < h5 ? 'naik-melemah' : 'naik') : h5 != null && h > h5 ? 'turun-mereda' : 'turun' };
}
// Batas terdekat dari 60 hari terakhir: jarak ke terendah (penahan) dan tertinggi (penghalang).
export function rangeOf(tk, last) {
    if (!tk || !fin(last) || !fin(tk.lo60) || !fin(tk.hi60)) return null;
    const toLo = last / tk.lo60 - 1, toHi = tk.hi60 / last - 1;
    return { lo: tk.lo60, hi: tk.hi60, toLo, toHi, at: toLo <= TK.NEAR ? 'dasar' : toHi <= TK.NEAR ? 'puncak' : 'tengah' };
}
const TREND_TXT = { naik: 'Tren naik: harga di atas rata-rata 50 dan 200 hari, dan rata-rata 50 hari di atas 200 hari', turun: 'Tren turun: harga di bawah rata-rata 50 dan 200 hari, dan rata-rata 50 hari di bawah 200 hari', campuran: 'Tren campuran: harga dan kedua rata-ratanya tidak tersusun searah' };
export function technicalOf(tk, last) {
    const trend = trendOf(tk, last), mom = momentumOf(tk), range = rangeOf(tk, last);
    if (!trend || !mom) return null;
    const rsiTxt = mom.rsi === 'jenuh-beli' ? `RSI ${Math.round(tk.rsi)}: sudah naik cepat (di atas ${TK.RSI_HI})` : mom.rsi === 'jenuh-jual' ? `RSI ${Math.round(tk.rsi)}: sudah turun cepat (di bawah ${TK.RSI_LO})` : `RSI ${Math.round(tk.rsi)}: tidak ekstrem`;
    const text = (fin(tk.ma200) ? TREND_TXT[trend.key] : trend.key === 'naik' ? 'Harga di atas rata-rata 50 hari (riwayat belum cukup untuk rata-rata 200 hari)' : 'Harga di bawah rata-rata 50 hari (riwayat belum cukup untuk rata-rata 200 hari)') + '. ' + rsiTxt + '.';
    return { trend, mom, range, text, tone: trend.key === 'naik' ? 'up' : trend.key === 'turun' ? 'dn' : 'mute' };
}

// Jejak arus: dua ukuran harus searah (letak penutupan berbobot volume, dan volume hari naik lawan hari turun) supaya diberi nama.
//  `diverge` = arus berlawanan dengan arah harga 20 hari: tanda yang paling dicari orang dalam bandarmology, dan paling sering menipu.
//  `strong` = jendela 60 hari mengatakan hal yang sama dengan jendela 20 hari.
export function flowOf(fl) {
    if (!fl || !fin(fl.cmf20) || !fin(fl.net20)) return null;
    const dir = fl.cmf20 >= TK.CMF && fl.net20 >= TK.NET ? 1 : fl.cmf20 <= -TK.CMF && fl.net20 <= -TK.NET ? -1 : 0;
    const key = dir > 0 ? 'akumulasi' : dir < 0 ? 'distribusi' : 'netral';
    const strong = dir !== 0 && fin(fl.cmf60) && fin(fl.net60) && Math.sign(fl.cmf60) === dir && Math.sign(fl.net60) === dir && Math.abs(fl.cmf60) >= TK.CMF / 2;
    const diverge = dir > 0 && fl.p20 <= -TK.MOVE ? 'akumulasi-turun' : dir < 0 && fl.p20 >= TK.MOVE ? 'distribusi-naik' : null;
    const busy = fin(fl.vr) && fl.vr >= TK.VR;
    const text = key === 'akumulasi' ? (diverge ? 'Volume condong ke pembeli padahal harga turun dalam 20 hari: ada yang menampung saat harga jatuh' : 'Volume condong ke pembeli dalam 20 hari terakhir')
        : key === 'distribusi' ? (diverge ? 'Volume condong ke penjual padahal harga naik dalam 20 hari: ada yang melepas saat harga naik' : 'Volume condong ke penjual dalam 20 hari terakhir')
            : 'Tidak ada arah yang jelas dari volume 20 hari terakhir';
    return { key, strong, diverge, busy, text: text + (strong ? ', dan 60 hari terakhir searah' : dir ? ', tetapi 60 hari terakhir tidak searah' : '') + '.', tone: key === 'akumulasi' ? 'up' : key === 'distribusi' ? 'dn' : 'mute' };
}

// Harga jangka panjang (zona terhadap sejarahnya) dibaca bersama tren harian. Keterangan keadaan, bukan anjuran, dan tidak diuji mundur di sini.
export function techReading(zone, trendKey) {
    if (!zone || !trendKey) return null;
    if (zone === 'murah') return trendKey === 'turun' ? { tone: 'warn', text: 'Murah terhadap sejarahnya dan trennya masih turun. Belum ada tanda penurunan berhenti: sejarah zona murah di atas menunjukkan harga bisa turun lebih jauh sesudah masuk zona.' }
        : trendKey === 'naik' ? { tone: 'up', text: 'Murah terhadap sejarahnya dan trennya sudah naik. Itu tidak menjamin kelanjutan: tren harian sering berbalik dalam beberapa minggu.' }
            : { tone: 'acc', text: 'Murah terhadap sejarahnya, dan trennya tidak lagi turun searah tetapi belum naik.' };
    if (zone === 'mahal') return trendKey === 'naik' ? { tone: 'acc', text: 'Mahal terhadap sejarahnya dan trennya naik: yang bekerja di sini momentum, bukan harga yang rendah.' }
        : trendKey === 'turun' ? { tone: 'dn', text: 'Mahal terhadap sejarahnya dan trennya turun.' } : { tone: 'warn', text: 'Mahal terhadap sejarahnya, trennya campuran.' };
    return { tone: 'mute', text: trendKey === 'naik' ? 'Harga wajar terhadap sejarahnya, trennya naik.' : trendKey === 'turun' ? 'Harga wajar terhadap sejarahnya, trennya turun.' : 'Harga wajar terhadap sejarahnya, trennya campuran.' };
}
// Volume bersih kumulatif dari ekor harian: (volume hari naik − volume hari turun) dijumlah berjalan, dibagi seluruh volume jendela itu.
//  Garis naik selagi harga datar atau turun = volume lebih banyak di hari naik. null bila sumbernya tanpa volume.
export function cumFlow(d) {
    if (!d || !Array.isArray(d.c) || !Array.isArray(d.v)) return null;
    const total = d.v.reduce((a, x) => a + (x > 0 ? x : 0), 0); if (!(total > 0)) return null;
    let acc = 0; return d.c.map((c, i) => { if (i) acc += Math.sign(c - d.c[i - 1]) * (d.v[i] || 0); return acc / total; });
}
