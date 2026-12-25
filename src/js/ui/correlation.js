import { aiEstNote, aiEstShort, aiEstTxt, usdS } from '../ai/budget.js';
import { aiBusy } from '../ai/status.js';
import { CFG } from '../config.js';
import { ETF_ASOF, ETF_FLOW, FED_NOTE, fedNoteLate } from '../content/coins.js';
import { $, cssVar, esc, setHtml } from '../core/dom.js';
import { blnTh, mnyBig, nf, nfS, pct, tgl, tglUtc, umur, usd } from '../core/format.js';
import { S, coinOf } from '../core/state.js';
import { fin } from '../core/util.js';
import { TRE } from '../data/fundamentals.js';
import { corrOf, corrWord, fedRegimes, histKs, lagTest, refKs, relOf, rollCorr, vsBtc } from '../domain/relative.js';
import { bhPass, median } from '../domain/stats.js';
import { dibuang, errBox, jagaIsian, keyBox, link, noteHtml, waitBox } from './aibox.js';
import { treLine } from './detail.js';
import { btcGold, fedNow, vbChip } from './market.js';
import { hexA } from './plot.js';

// ====================================================================
// TAMPILAN i2: kaitan dengan Bitcoin per koin, bagian Korelasi, bagian Makro & dana besar, tab Dukungan dana.
//  Semua angka di sini dihitung dari data yang ditarik otomatis (domain/relative.js, data/macro.js). Yang dikutip dari riset orang lain
//  diberi nama sumber dan tautannya, dan dibedakan dari hitungan halaman ini.
// ====================================================================
const ciTxt = (c) => (c ? nfS(c.lo, 2) + ' sampai ' + nfS(c.hi, 2) : '');
const xTxt = (v) => (fin(v) ? nf(v, 2) + '×' : '–');
// Sel korelasi berwarna: biru = searah, jingga = berlawanan (pasangan warna yang aman untuk buta warna), putih = nol.
//  Garis putus-putus = selang 95%-nya memotong nol (tidak bisa dibedakan dari nol).
function corrCell(c, tag) {
    if (!c) return '<' + (tag || 'td') + ' class="r mute">–</' + (tag || 'td') + '>';
    const a = Math.min(0.6, Math.abs(c.r) * 0.6), bg = hexA(cssVar(c.r >= 0 ? '--div-pos' : '--div-neg'), a);
    return '<' + (tag || 'td') + ' class="r num cc' + (c.zero ? ' z' : '') + '" style="background:' + bg + '" title="korelasi ' + nfS(c.r, 2) + ', selang 95% ' + ciTxt(c) + ', ' + c.n + ' minggu' + (c.zero ? ': tidak bisa dibedakan dari nol' : '') + '">' + (c.r < 0 ? '−' : '') + nf(Math.abs(c.r), 2) + '</' + (tag || 'td') + '>';
}
const relCell = (v) => '<td class="r num ' + (fin(v) ? (v >= 1 ? 'up b' : 'dn') : 'mute') + '">' + xTxt(v) + '</td>';

// ---------- per koin: tab "Kaitan BTC" (di bawah grafik) ----------
export function btcBlock(c, rel) {
    const v = vsBtc(rel), tile = (cls, k, val, s) => '<div class="tile ' + cls + '"><div class="k">' + k + '</div><div class="v num">' + val + '</div><div class="s">' + s + '</div></div>';
    if (!rel) return '<p class="small mute mt12">Riwayat harga belum tersedia, jadi kaitan dengan Bitcoin belum bisa dihitung.</p>';
    if (rel.isBtc) {
        const g = rel.gold52, g3 = rel.gold156, bg = btcGold();
        return '<div class="soft mt12"><p class="b">Bitcoin adalah patokan halaman ini</p><p class="small ink2 mt4">Tiap koin lain diukur terhadap Bitcoin. Untuk Bitcoin sendiri, pembandingnya emas.</p></div>'
            + '<div class="tiles mt8" style="grid-template-columns:repeat(auto-fit,minmax(150px,1fr))">' + tile('c-acc', 'Bitcoin dalam emas', bg ? nf(bg.oz, 1) + ' ons' : '–', bg && fin(bg.y1) ? pct(bg.y1, 0) + ' setahun' : 'emas dari PAXG')
            + tile('', 'Korelasi dengan emas, 52 minggu', g ? nfS(g.r, 2) : '–', g ? 'selang 95% ' + ciTxt(g) + ' • ' + corrWord(g) : 'belum cukup data')
            + tile('', 'Korelasi dengan emas, 3 tahun', g3 ? nfS(g3.r, 2) : '–', g3 ? 'selang 95% ' + ciTxt(g3) + ' • ' + corrWord(g3) : 'belum cukup data') + '</div>';
    }
    const b = rel.b104, c52 = rel.c52, c156 = rel.c156, dn = rel.down, r = rel.rel || [], g = rel.gold52;
    return '<div class="pn mt12 ' + (v.tone === 'up' ? 'p-up' : v.tone === 'dn' ? 'p-dn' : '') + '"><h3>Ada alasan memegang ' + esc(c.sym) + ' lebih dari Bitcoin? ' + vbChip(v) + '</h3><p class="mt4">' + esc(v.t) + '</p></div>'
        + '<div class="tiles mt8" style="grid-template-columns:repeat(auto-fit,minmax(150px,1fr))">'
        + tile(fin(r[0]) ? (r[0] >= 1 ? 'c-up' : 'c-dn') : '', 'Memegang ini vs Bitcoin, 1 tahun', xTxt(r[0]), fin(r[0]) ? 'Rp100 di sini menjadi senilai Rp' + nf(r[0] * 100, 0) + ' bila tadinya di Bitcoin = Rp100' : 'riwayat belum setahun')
        + tile(fin(r[1]) ? (r[1] >= 1 ? 'c-up' : 'c-dn') : '', '3 tahun', xTxt(r[1]), fin(r[1]) ? (r[1] >= 1 ? 'mengalahkan Bitcoin' : 'kalah dari Bitcoin') : 'riwayat belum 3 tahun')
        + tile(fin(r[2]) ? (r[2] >= 1 ? 'c-up' : 'c-dn') : '', '5 tahun', xTxt(r[2]), fin(r[2]) ? (r[2] >= 1 ? 'mengalahkan Bitcoin' : 'kalah dari Bitcoin') : 'riwayat belum 5 tahun')
        + tile('c-info', 'Beta ke Bitcoin (2 tahun)', b ? nfS(b.beta, 2) : '–', b ? '±' + nf(b.r2 * 100, 0) + '% naik-turun mingguannya mengikuti Bitcoin' + (b.beta < 0 ? ' (terbalik)' : '') : 'riwayat bersama belum 2 tahun')
        + tile('', 'Korelasi 52 minggu', c52 ? nfS(c52.r, 2) : '–', c52 ? 'selang 95% ' + ciTxt(c52) + (c156 ? ' • 3 tahun: ' + nfS(c156.r, 2) : '') + (fin(c52.rs) && Math.abs(c52.rs - c52.r) > 0.15 ? ' • dipengaruhi minggu ekstrem' : '') : 'belum cukup data (butuh 52 minggu)')
        + tile(dn && dn.coin < dn.btc ? 'c-dn' : '', 'Saat Bitcoin jatuh > 10% seminggu', dn ? pct(dn.coin, 0) : '–', dn ? 'rata-rata koin ini pada ' + dn.n + ' minggu itu; Bitcoin ' + pct(dn.btc, 0) : 'kejadiannya kurang dari 4 dalam 3 tahun')
        + tile('', 'Korelasi dengan emas, 52 minggu', g ? nfS(g.r, 2) : '–', g ? corrWord(g) : 'belum cukup data') + '</div>'
        + '<p class="small mute mt8">Dihitung halaman ini dari imbal hasil mingguan (candle Binance). "Kekayaan relatif" 0,50× berarti hasilnya separuh dari sekadar memegang Bitcoin pada rentang yang sama. Angka masa lalu, bukan ramalan.</p>';
}
// ---------- per koin: tab "Dukungan dana" ----------
export function danaBlock(c, d) {
    const st = d.stab && !d.stab.none ? d.stab : null, tr = S.tre[c.sym] ? treLine(c.sym) : null, mk = d.mk, fe = d.fees && !d.fees.none ? d.fees : null, dp = S.depth[c.sym], m = S.man[c.sym] || {}, tv = fin(S.tvl[c.sym]) ? S.tvl[c.sym] : null;
    const etf = typeof m.etf === 'boolean' ? m.etf : typeof c.etf === 'boolean' ? c.etf : null, tile = (cls, k, v, s) => '<div class="tile ' + cls + '"><div class="k">' + k + '</div><div class="v">' + v + '</div><div class="s">' + s + '</div></div>';
    let h = '<h3 class="mt12">Dari mana dana untuk ' + esc(c.sym) + ' bisa datang <span class="chip wait" style="vertical-align:middle">alat baca</span></h3><p class="small mute mt4">Semua ditarik otomatis kecuali yang diberi tanda. Dana besar cenderung MENGIKUTI harga, bukan mendahuluinya (lihat bagian Korelasi), jadi ini ukuran daya tahan dan kemudahan keluar-masuk, bukan sinyal beli.</p>'
        + '<div class="tiles mt8" style="grid-template-columns:repeat(auto-fit,minmax(200px,1fr))">'
        + tile(etf === true ? 'c-up' : etf === false ? '' : 'c-warn', 'ETF spot di AS', etf === true ? 'Ada' : etf === false ? 'Belum ada' : 'Belum diketahui', etf == null ? 'isi di tab Skor, atau minta riset AI' : 'catatan per ' + esc(ETF_ASOF) + (typeof m.etf === 'boolean' ? ' (isian Anda)' : '') + ' • pintu masuk dana lembaga; arusnya mengikuti harga')
        + tile('c-info', 'Volume sehari (semua bursa)', mk && fin(mk.vol) ? esc(mnyBig(mk.vol)) : '–', mk && fin(mk.vol) && mk.cap ? nf(mk.vol / mk.cap * 100, 1) + '% dari nilai pasar • CoinGecko' : 'tidak tersedia')
        + tile(dp && !dp.err && Math.min(dp.bid, dp.ask) < 500000 ? 'c-warn' : '', 'Antrean beli–jual ±2% di Binance', dp && !dp.err ? esc(mnyBig(dp.bid)) + ' / ' + esc(mnyBig(dp.ask)) : S.busy.depth === c.sym ? 'memuat…' : '–',
            dp && !dp.err ? 'beli / jual yang antre dalam ' + (dp.part ? '±' + nf(dp.reach * 100, 1) + '% (batas data)' : '±2%') + ' dari harga • selisih beli–jual ' + nf(dp.spread * 100, 3) + '% • ' + umur(Date.now() - dp.ts) : dp && dp.err ? 'tidak tersedia: ' + esc(dp.err) : d.hist && d.hist.none ? 'koin ini tidak diperdagangkan di Binance' : 'dimuat saat tab ini dibuka')
        + (c.chain ? tile(st && fin(st.yoy) ? (st.yoy >= 0 ? 'c-up' : 'c-dn') : '', 'Stablecoin di jaringan ' + esc(c.chain), st ? esc(mnyBig(st.now)) : '–', st ? (fin(st.yoy) ? pct(st.yoy, 0) + ' setahun' : 'perubahan setahun tidak tersedia') + ' • uang yang parkir di jaringan ini (DefiLlama)' : 'tidak tersedia') : '')
        + (c.chain ? tile('', 'Nilai terkunci (TVL) di jaringan', tv ? esc(mnyBig(tv)) : '–', tv && S.tvl.tot ? nf(tv / S.tvl.tot * 100, 1) + '% dari seluruh TVL • DefiLlama' : 'tidak tersedia') : '')
        + tile('', 'Fee setahun', fe && fin(fe.f1y) ? esc(mnyBig(fe.f1y)) + (fe.fEst ? ' <span class="small mute">(taksiran)</span>' : '') : '–', fe ? (fin(fe.r1y) ? 'pendapatan protokol ' + esc(mnyBig(fe.r1y)) + ' • ' : '') + 'yang dibayar pemakai sungguhan (DefiLlama)' : 'tidak ada baris yang cocok di DefiLlama')
        + (tr ? tile('c-acc', esc(c.name) + ' di kas perusahaan terbuka', tr.v, tr.s) : '')
        + tile(fin(m.unlock) ? (m.unlock > CFG.MAX_UNLOCK ? 'c-dn' : 'c-up') : 'c-warn', 'Unlock 12 bulan ke depan', fin(m.unlock) ? nf(m.unlock, 1) + '%' : 'Belum dicek', fin(m.unlock) ? 'dari suplai beredar (isian Anda atau usulan AI yang Anda setujui) • pasokan baru = tekanan jual' : 'tidak ada sumber gratis; isi di tab Skor atau minta riset AI')
        + '</div>';
    if (!tr) h += '<p class="small mute mt8">Kas perusahaan: sumber gratisnya (CoinGecko) hanya mencakup Bitcoin, Ethereum, dan Solana.</p>';
    return h;
}
// ---------- bagian KORELASI ----------
export function renderKor() {
    if (!$('kor')) return;
    const now = Date.now(), kb = histKs('BTC'), kg = refKs('gold'), ks = refKs('stab'), fed = S.ref.fed;
    if (!kb) { setHtml('kor', '<p class="mute">' + (S.busy.load ? 'Menunggu riwayat harga Bitcoin…' : 'Riwayat harga Bitcoin tidak tersedia, jadi korelasi tidak bisa dihitung.') + '</p>'); return; }
    const rows = S.coins.map((c) => ({ c, rel: relOf(c.sym) })).filter((x) => x.rel && !x.rel.isBtc);
    const withB = rows.filter((x) => x.rel.b104), r2 = median(withB.map((x) => x.rel.b104.r2)), bMed = median(withB.map((x) => x.rel.b104.beta));
    const pB = bhPass(rows.map((x) => (x.rel.c52 ? x.rel.c52.p : null)), 0.10), nRealB = pB.filter(Boolean).length, nC52 = rows.filter((x) => x.rel.c52).length;
    const pG = bhPass(rows.map((x) => (x.rel.gold52 ? x.rel.gold52.p : null)), 0.10), nRealG = pG.filter(Boolean).length, nG52 = rows.filter((x) => x.rel.gold52).length;
    const have = (i) => rows.map((x) => x.rel.rel && x.rel.rel[i]).filter(fin), win = (i) => have(i).filter((v) => v > 1).length;
    // 1. Bitcoin
    let h = '<div class="q4">'
        + '<div class="pn p-acc"><p class="k">1 • Kaitan dengan Bitcoin</p><p class="v">' + (!fin(r2) ? 'Belum cukup data' : r2 >= 0.5 ? 'Ya, paling besar' : r2 >= 0.25 ? 'Ya, cukup besar' : 'Lemah pada daftar ini') + '</p><p class="s">'
        + (fin(r2) ? 'Koin median di daftar ini: <b>±' + nf(r2 * 100, 0) + '%</b> naik-turun mingguannya mengikuti Bitcoin (beta median ' + nfS(bMed, 2) + ', 2 tahun). ' + nRealB + ' dari ' + nC52 + ' koin berkorelasi nyata dengan Bitcoin setelah koreksi uji-banyak.' : 'Butuh riwayat 2 tahun bersama Bitcoin.')
        + (have(1).length ? ' Dalam 3 tahun, <b>' + win(1) + ' dari ' + have(1).length + '</b> koin mengalahkan Bitcoin (median ' + xTxt(median(have(1))) + ').' : '') + (have(2).length ? ' Dalam 5 tahun: ' + win(2) + ' dari ' + have(2).length + ' (median ' + xTxt(median(have(2))) + ').' : '')
        + '</p><p class="s mute">Daftar ini berisi koin yang SELAMAT sampai hari ini, jadi angka di atas terlalu bagus. Riset atas 746 koin (T. Madu, data 14 Okt 2026, belum ditelaah sejawat): koin median tinggal 0,06× dibanding memegang Bitcoin 5 tahun. IMF (2023): satu faktor bersama menjelaskan ±80% gerak harga kripto. ' + link('https://github.com/tcmadt/coin-history-research', 'Madu') + ', ' + link('https://www.imf.org/en/publications/wp/issues/2023/08/04/the-crypto-cycle-and-us-monetary-policy-534834', 'IMF WP/23/163') + '</p></div>';
    // 2. The Fed
    const fr = fed && fed.ks ? fedRegimes(fed.ks, kb) : null, fd = fedNow(), lab = { naik: 'dinaikkan', datar: 'ditahan', turun: 'diturunkan' };
    h += '<div class="pn p-warn"><p class="k">2 • Kaitan dengan The Fed</p><p class="v">' + (fr ? 'Ada menurut riset, tetapi bukan alat penentu waktu' : 'Data NY Fed tidak terjangkau') + '</p>'
        + (fr ? '<table class="plain-table small mt4"><thead><tr><th scope="col">Masa suku bunga</th><th scope="col" class="r">Minggu</th><th scope="col" class="r">Kali terjadi</th><th scope="col" class="r">Bitcoin per tahun</th></tr></thead><tbody>'
            + ['turun', 'datar', 'naik'].map((g) => { const o = fr.by[g]; return '<tr' + (fd && fd.dir === g ? ' style="background:var(--card)"' : '') + '><td>' + lab[g] + (fd && fd.dir === g ? ' <b>(sekarang)</b>' : '') + '</td><td class="r num">' + nf(o.n) + '</td><td class="r num">' + nf(o.ep) + '</td><td class="r num b ' + (fin(o.yr) ? (o.yr >= 0 ? 'up' : 'dn') : 'mute') + '">' + (fin(o.yr) ? pct(o.yr, 0) : 'terlalu sedikit') + '</td></tr>'; }).join('') + '</tbody></table>'
            + '<p class="s">Dihitung halaman ini dari suku bunga NY Fed dan harga Bitcoin, ' + blnTh(fr.from) + '–' + blnTh(fr.to) + '. "Masa" = arah batas atas target dalam 26 minggu sebelumnya.' + (fin(fr.by.naik.yr) && fin(fr.by.turun.yr) ? ' Di data ini Bitcoin <b>' + (fr.by.naik.yr < fr.by.turun.yr ? 'lebih lemah' : 'lebih kuat') + '</b> pada masa suku bunga dinaikkan daripada pada masa diturunkan.' : '') + '</p><p class="s mute"><b>Hanya beberapa kali terjadi</b> (lihat kolom ketiga): terlalu sedikit untuk dijadikan aturan, dan tidak berguna untuk menentukan kapan membeli. IMF (2023) menemukan pengetatan The Fed menekan harga kripto lewat selera risiko, sama seperti pada saham.</p>'
            : '<p class="s">' + esc(FED_NOTE.txt) + ' <span class="mute">(catatan ' + esc(FED_NOTE.asof) + ')</span>' + (fedNoteLate(Date.now()) ? ' <b class="warn">' + esc(fedNoteLate(Date.now())) + '</b>' : '') + '</p><p class="s mute">Tabel "Bitcoin pada masa suku bunga naik / ditahan / turun" membutuhkan riwayat suku bunga dari NY Fed.</p>') + '</div>';
    // 3. Emas dan perak
    const g52 = kg ? corrOf(kg, kb, 52, 0) : null, g156 = kg ? corrOf(kg, kb, 156, 0) : null, roll = kg ? rollCorr(kg, kb, 52).map((k) => k[1]) : [], sp = S.ref.spot || {}, prem = sp.XAU && S.ref.gold ? S.ref.gold.px / sp.XAU.px - 1 : null;
    h += '<div class="pn p-info"><p class="k">3 • Kaitan dengan emas dan perak</p><p class="v">' + (g52 ? (g52.zero && (!g156 || g156.zero) ? 'Tidak terbukti' : 'Lemah dan berubah-ubah') : 'Belum cukup data') + '</p><p class="s">'
        + (g52 ? 'Bitcoin–emas 52 minggu: <b>' + nfS(g52.r, 2) + '</b> (selang 95% ' + ciTxt(g52) + ': ' + corrWord(g52) + ')' + (g156 ? '; 3 tahun: ' + nfS(g156.r, 2) + ' (' + corrWord(g156) + ')' : '') + '.' + (roll.length > 20 ? ' Sejak ' + blnTh(S.ref.gold.first) + ' angka 52 minggunya berayun dari <b>' + nfS(Math.min.apply(null, roll), 2) + ' sampai ' + nfS(Math.max.apply(null, roll), 2) + '</b>: tidak ada hubungan yang tetap.' : '') + ' ' + nRealG + ' dari ' + nG52 + ' koin berkorelasi nyata dengan emas setelah koreksi.' : 'Harga emas (PAXG di Binance) belum tersedia.')
        + '</p><p class="s">' + (sp.XAU ? 'Emas sekarang ' + usd(sp.XAU.px) + ' per ons' + (prem != null ? ' (PAXG ' + pct(prem, 1) + ' dari harga itu)' : '') + '. ' : '') + (sp.XAG ? 'Perak ' + usd(sp.XAG.px) + ' per ons. ' : '') + '<span class="mute">Perak: tidak ada riwayat mingguan gratis yang bisa dibaca browser, jadi korelasinya TIDAK dihitung. Emas dari PAXG baru ada sejak Agustus 2020.</span></p></div>';
    // 4. Dana: stablecoin
    const l1 = ks ? lagTest(ks, kb, 208) : null, l2 = ks ? lagTest(kb, ks, 208) : null, anyReal = (l) => l && l.some((r) => r.real), lagRow = (r) => '<tr><td>' + (r.lag ? r.lag + ' minggu' : 'minggu yang sama') + '</td>' + (r.none ? '<td class="r mute" colspan="3">belum cukup data</td>' : corrCell({ r: r.r, lo: r.lo, hi: r.hi, n: r.n, zero: r.lo <= 0 && r.hi >= 0 }) + '<td class="r">' + (r.same ? 'ya' : 'tidak') + '</td><td class="r b ' + (r.real ? 'up' : 'mute') + '">' + (r.real ? 'nyata' : 'tidak') + '</td>') + '</tr>';
    const lagTbl = (l, cap) => '<table class="plain-table small mt4"><caption class="small b" style="text-align:left;caption-side:top">' + cap + '</caption><thead><tr><th scope="col">Jeda</th><th scope="col" class="r">Korelasi</th><th scope="col" class="r">Searah di 2 paruh data?</th><th scope="col" class="r">Lolos koreksi?</th></tr></thead><tbody>' + l.map(lagRow).join('') + '</tbody></table>';
    h += '<div class="pn p-up"><p class="k">4 • Faktor pendukung dana (stablecoin)</p><p class="v">' + (!l1 ? 'Belum cukup data' : anyReal(l1) && l1.slice(1).some((r) => r.real) ? 'Ada tanda mendahului harga' : anyReal(l1) || anyReal(l2) ? 'Searah, tidak mendahului' : 'Tidak terbukti mendahului harga') + '</p>'
        + (l1 ? lagTbl(l1, 'Perubahan suplai stablecoin → Bitcoin sesudahnya') + '<p class="s">Arah sebaliknya (Bitcoin → stablecoin sesudahnya): <b>' + (anyReal(l2) ? 'ada jeda yang lolos uji' : 'tidak ada jeda yang lolos uji') + '</b>.</p><details class="mt4"><summary class="small">Tabel arah sebaliknya</summary>' + lagTbl(l2, 'Bitcoin → perubahan suplai stablecoin sesudahnya') + '</details>'
            + '<p class="s">Empat tahun terakhir, imbal hasil mingguan. Jeda (0, 1, 4, 13 minggu) ditetapkan sebelum melihat data. "Nyata" = lolos koreksi uji-banyak DAN arahnya sama di paruh pertama dan kedua.</p><p class="s mute">Untuk arus ETF tidak ada sumber gratis; riset (Lim; Fabus dkk., pracetak SSRN) menemukan hubungannya dua arah dan daya ramalnya kecil: arus terutama mengikuti harga.</p>' : '<p class="s">Riwayat stablecoin (DefiLlama) belum tersedia.</p>') + '</div></div>';
    // tabel per koin, diurutkan menurut beta
    const sorted = rows.slice().sort((a, b) => (b.rel.b104 ? b.rel.b104.beta : -9) - (a.rel.b104 ? a.rel.b104.beta : -9));
    h += '<h3 class="mt16">Tiap koin terhadap Bitcoin dan emas</h3><p class="small mute mt4">Diurutkan dari yang paling memperbesar gerak Bitcoin (beta tertinggi). <span class="cc" style="background:color-mix(in srgb, var(--div-pos) 45%, transparent);padding:1px 6px;border-radius:5px">biru</span> searah, <span class="cc" style="background:color-mix(in srgb, var(--div-neg) 45%, transparent);padding:1px 6px;border-radius:5px">jingga</span> berlawanan, <span class="cc z" style="padding:1px 6px;border-radius:5px">garis putus</span> = tidak bisa dibedakan dari nol. Sentuh sel untuk selang dan jumlah minggunya.</p>'
        + '<div class="mt8" style="overflow-x:auto"><table class="plain-table small kor"><thead><tr><th scope="col">Koin</th><th scope="col" class="r">Beta (2 th)</th><th scope="col" class="r" title="Porsi naik-turun mingguan yang mengikuti Bitcoin (kuadrat korelasi, 2 tahun)">Ikut BTC</th><th scope="col" class="r">ρ BTC 52 mgg</th><th scope="col" class="r">ρ BTC 3 th</th><th scope="col" class="r">Saat BTC jatuh</th><th scope="col" class="r">vs BTC 1 th</th><th scope="col" class="r">3 th</th><th scope="col" class="r">5 th</th><th scope="col" class="r">ρ emas 52 mgg</th></tr></thead><tbody>'
        + sorted.map((x) => { const r = x.rel, b = r.b104, dn = r.down, rr = r.rel || []; return '<tr><th scope="row"><button type="button" class="symb" data-sym="' + esc(x.c.sym) + '">' + esc(x.c.sym) + '</button></th><td class="r num b">' + (b ? nfS(b.beta, 2) : '<span class="mute">–</span>') + '</td><td class="r num">' + (b ? nf(b.r2 * 100, 0) + '%' : '<span class="mute">–</span>') + '</td>' + corrCell(r.c52) + corrCell(r.c156) + '<td class="r num ' + (dn && dn.coin < dn.btc ? 'dn' : '') + '">' + (dn ? pct(dn.coin, 0) + ' <span class="mute">(BTC ' + pct(dn.btc, 0) + ')</span>' : '<span class="mute">–</span>') + '</td>' + relCell(rr[0]) + relCell(rr[1]) + relCell(rr[2]) + corrCell(r.gold52) + '</tr>'; }).join('')
        + '</tbody></table></div>';
    // klaim populer yang lemah
    h += '<details class="mt12"><summary><b>Klaim populer yang ternyata lemah</b> (dan karena itu tidak dipakai di halaman ini)</summary><ul class="plain ink2 mt8">'
        + '<li><b>"Bitcoin mengikuti uang beredar (M2) global dengan jeda 10–12 minggu."</b> Korelasi tinggi itu dihitung dari TINGKAT harga dua deret yang sama-sama naik (korelasi semu). Dengan imbal hasil harian, korelasinya ±0,02; jeda "terbaik" berbeda-beda menurut siapa yang menghitung, tanda jeda dipilih setelah melihat data. ' + link('https://cryptoslate.com/the-truth-about-when-m2-money-supply-and-the-dollar-move-bitcoin-price-what-influencers-arent-telling-you/', 'CryptoSlate') + '. Data M2 juga tidak bisa ditarik browser.</li>'
        + '<li><b>"Bitcoin adalah emas digital."</b> Lihat kotak 3: korelasinya berayun lebar dan sering tidak bisa dibedakan dari nol.</li>'
        + '<li><b>"Siklus halving menjamin puncak berikutnya."</b> Baru empat kali terjadi; empat titik tidak bisa membedakan pola dari kebetulan. Karena itu "bulan sejak halving" dibuang dari i2.</li>'
        + '<li><b>"Musim altcoin pasti datang."</b> Dominasi Bitcoin dan indeks altseason dihitung dari harga yang sudah terjadi; tidak ditemukan bukti bahwa keduanya meramal. Lihat kolom "vs BTC" di tabel.</li>'
        + '<li><b>"Arus ETF menggerakkan harga."</b> Hubungannya dua arah, dan setelah jam perdagangannya diselaraskan daya ramalnya kecil (' + link('https://papers.ssrn.com/sol3/papers.cfm?abstract_id=7545019', 'Fabus dkk., pracetak') + ').</li>'
        + '<li><b>"Sudah masuk 100 besar berarti aman."</b> CryptoRank (Agu 2026): 71,9% dari 1.539 koin yang pernah masuk 100 besar kini praktis mati (' + link('https://bitcoinworld.co.in/cryptorank-71-9-percent-top-100-cryptocurrencies-defunct/', 'laporan') + ').</li>'
        + '<li><b>Sengaja tidak dipakai karena alat jangka pendek:</b> indeks takut–serakah, RSI dan rata-rata bergerak, tekanan beli–jual bulanan, dan berita harian (terlalu pendek untuk pegangan 5–10 tahun).</li></ul></details>'
        + '<details class="mt8"><summary><b>Cara menghitung</b></summary><p class="small ink2 mt8">Semua korelasi dari imbal hasil log mingguan (bukan tingkat harga), candle mingguan Binance. Jendela 52 minggu dan 156 minggu; di bawah 52 pasang tidak ada angka. Selang 95% memakai transformasi Fisher z. Beta = kemiringan garis regresi imbal hasil koin terhadap Bitcoin (104 minggu); "ikut BTC" = kuadrat korelasinya. Label "nyata" memakai koreksi Benjamini–Hochberg (tingkat temuan palsu 10%). Korelasi bukan sebab-akibat dan berubah menurut masa; lihat garis bergulirnya di tab "Kaitan BTC" tiap koin. Emas = PAXG/USDT di Binance; stablecoin = total suplai DefiLlama; The Fed = batas atas target dari NY Fed. Terakhir dihitung ' + tgl(now) + '.</p></details>';
    setHtml('kor', h);
}
// ---------- bagian MAKRO & DANA BESAR ----------
export function renderArus() {
    if (!$('arus')) return;
    const sa = S.stabAll, m90 = sa && fin(sa.m90) ? sa.m90 : null, fd = fedNow(), bg = btcGold(), sp = S.ref.spot || {}, prem = sp.XAU && S.ref.gold ? S.ref.gold.px / sp.XAU.px - 1 : null;
    const mxE = ETF_FLOW.rows.reduce((m, r) => Math.max(m, Math.abs(r[1])), 1);
    const etf = ETF_FLOW.rows.map((r) => '<div class="hbar"><span class="b">' + esc(r[0]) + '</span><div><i class="' + (r[1] >= 0 ? 'bg-up' : 'bg-dn') + '" style="' + (r[1] >= 0 ? 'left:50%' : 'right:50%') + ';width:' + (Math.abs(r[1]) / mxE * 50).toFixed(1) + '%"></i></div><span class="num" style="text-align:right">' + (r[1] >= 0 ? '+' : '−') + nf(Math.abs(r[1]), 1) + '</span></div>').join('');
    const box = (bg0, line, k, v, s) => '<div style="background:' + bg0 + (line ? ';border-color:' + line : '') + '"><div class="k">' + k + '</div>' + (v ? '<div class="v">' + v + '</div>' : '') + '<div class="s">' + s + '</div></div>';
    const tre = TRE.map((x) => ({ sym: x[0], t: treLine(x[0]) }));
    const html = '<div class="arus4">'
        + box(fd && fd.dir === 'naik' ? 'var(--warn-bg)' : fd && fd.dir === 'turun' ? 'var(--up-bg)' : 'var(--info-bg)', '', 'The Fed <span class="chip ' + (fd ? 'ok' : 'wrn') + '">' + (fd ? 'otomatis • NY Fed' : 'catatan ' + esc(FED_NOTE.asof)) + '</span>', fd ? fd.range : nfS(FED_NOTE.lo, 2) + '–' + nfS(FED_NOTE.hi, 2) + '%',
            (fd ? 'Suku bunga efektif ' + nf(fd.f.eff, 2) + '% per ' + tglUtc(fd.f.date) + '.' + (fd.dir ? ' Sedang <b>' + (fd.dir === 'datar' ? 'ditahan' : fd.dir === 'naik' ? 'dinaikkan' : 'diturunkan') + '</b> (' + (fd.d >= 0 ? '+' : '−') + nf(Math.abs(fd.d), 2) + ' poin dalam 26 minggu).' : '') + (fd.lastChg ? ' Perubahan terakhir: ' + nf(fd.lastChg.from, 2) + '% → ' + nf(fd.lastChg.to, 2) + '% sekitar ' + tglUtc(fd.lastChg.t) + '.' : '') + '<br>' : '')
            + (fd ? '<details class="mt4"><summary>Catatan ' + esc(FED_NOTE.asof) + ': ketua, rapat terakhir, rapat berikutnya</summary><span class="mute">' : '<span class="mute">Catatan ' + esc(FED_NOTE.asof) + ': ') + esc(FED_NOTE.txt) + ' ' + FED_NOTE.src.map((x) => link(x[1], x[0])).join(', ') + '.' + (fedNoteLate(Date.now()) ? ' <b class="warn">' + esc(fedNoteLate(Date.now())) + '</b>' : '') + '</span>' + (fd ? '</details>' : ''))
        + box('var(--accent-bg)', 'var(--accent-line)', 'Emas dan perak <span class="chip ok">otomatis</span>', sp.XAU ? esc(usd(sp.XAU.px)) + ' / ons' : S.ref.gold ? esc(usd(S.ref.gold.px)) + ' / ons' : '–',
            (sp.XAU ? 'Emas spot (gold-api.com)' + (prem != null ? '; PAXG di Binance ' + pct(prem, 1) + ' dari harga itu' : '') + '. ' : S.ref.gold ? 'Harga PAXG di Binance (emas spot tidak terjangkau). ' : 'Tidak tersedia. ') + (sp.XAG ? 'Perak ' + esc(usd(sp.XAG.px)) + ' per ons. ' : 'Harga perak tidak tersedia. ')
            + (bg ? '<br>Satu Bitcoin = <b>' + nf(bg.oz, 1) + ' ons emas</b>' + (fin(bg.y1) ? ', ' + pct(bg.y1, 0) + ' setahun' : '') + '. Diukur dalam emas, bukan dolar: naik dalam dolar belum tentu naik dalam daya beli.' : ''))
        + box(m90 != null && m90 < -0.01 ? 'var(--dn-bg)' : m90 != null && m90 > 0.01 ? 'var(--up-bg)' : 'var(--soft)', '', 'Stablecoin seluruh pasar <span class="chip ok">otomatis</span>', sa ? esc(mnyBig(sa.now)) : '–', sa ? (m90 != null ? '<b class="' + (m90 < 0 ? 'dn' : 'up') + '">' + pct(m90, 1) + '</b> dalam 90 hari' : '') + (fin(sa.yoy) ? ' • ' + pct(sa.yoy, 0) + ' setahun' : '') + '.<br>' + (m90 == null ? '' : m90 < -0.01 ? 'Menyusut: uang sedang keluar dari pasar kripto.' : m90 > 0.01 ? 'Bertambah: uang baru masuk dan menunggu dibelanjakan.' : 'Datar: tidak ada uang baru yang berarti.') + ' Sumber: DefiLlama.' : 'Tidak tersedia.')
        + box('var(--info-bg)', 'var(--info-line)', 'ETF spot Bitcoin di AS <span class="chip wrn">catatan ' + esc(ETF_FLOW.asof) + '</span>', '', '<div class="mt4">' + etf + '</div>Arus bersih, US$ miliar. 2024 dan 2025 = setahun penuh; Jun dan Nov 2026 = sebulan. ' + esc(ETF_FLOW.note) + ' ' + ETF_FLOW.src.map((x) => link(x[1], x[0])).join(', ') + '. Tidak ada sumber gratis yang bisa ditarik otomatis.')
        + tre.map((x) => box('var(--soft)', '', coinOf(x.sym) ? esc(coinOf(x.sym).name) + ' di kas perusahaan <span class="chip ok">otomatis</span>' : x.sym, x.t.v, x.t.s)).join('')
        + '</div>' + makroBlock()
        + '<details class="mt12"><summary><b>Yang tidak bisa ditarik otomatis, dan kenapa</b></summary><ul class="plain ink2 mt8"><li><b>Neraca The Fed, M2, imbal hasil riil, indeks dolar, indeks saham AS.</b> Sumber resminya (FRED) tidak mengizinkan dibaca langsung oleh halaman di browser; tanpa server perantara, halaman satu-berkas tidak bisa mengambilnya.</li><li><b>Arus ETF harian dan daftar ETF per koin.</b> Hanya tersedia sebagai tabel di situs, bukan data yang boleh diambil browser. Bisa diminta lewat tombol AI di atas (dengan sumber dan tanggal).</li><li><b>Riwayat harga perak, sebaran pemegang besar, jadwal unlock.</b> Tidak ada sumber gratis yang terverifikasi.</li><li><b>Sengaja tidak dipakai:</b> funding rate, long/short, open interest (ukuran pasar berjangka harian), dan dominasi Bitcoin (menggambarkan yang sudah terjadi).</li></ul></details>';
    jagaIsian('arus', 'arus', () => setHtml('arus', html));
}
// Fakta makro lewat AI: tombol, hasil yang lolos pemeriksaan, yang ditolak beserta alasannya
function makroBlock() {
    const m = S.makro, v = m && m.v, lama = v && m.vInfo, i = lama || m, busy = !!S.busy.makro, dis = aiBusy() || !S.key ? ' disabled' : '';
    let h = '<div class="pn mt12" style="border-left:4px solid var(--ai)"><h3><span class="ai">✦</span> Fakta yang tidak bisa ditarik otomatis <span class="chip ai" style="vertical-align:middle">AI + web, hanya saat diklik</span></h3>'
        + '<p class="small mute mt4">Keputusan dan jadwal rapat The Fed, imbal hasil obligasi, indeks dolar, arus ETF bulan berjalan, harga emas dan perak, status peraturan. Tiap butir wajib punya sumber dan tanggal; yang tanpa sumber, di luar rentang wajar, atau lebih tua dari ' + CFG.MAKRO_MAX_DAYS + ' hari ditolak. Hasilnya hanya ditampilkan: tidak masuk skor atau hitungan korelasi.</p>'
        + (busy ? waitBox() : !S.key ? keyBox('ai-key5') : '<div class="row wrapf mt8"><button type="button" id="makro-go" class="btn ai-main"' + dis + ' title="' + esc(aiEstTxt('makro')) + '">✦ ' + (v ? 'Perbarui fakta' : 'Ambil fakta terbaru') + ' <span class="cost">• ' + esc(aiEstShort('makro')) + '</span></button><span class="small mute">' + esc(aiEstNote('makro')) + (v ? ' • terakhir diambil ' + umur(Date.now() - (m.vTs || m.ts)) : '') + '</span></div>')
        + errBox(m && m.err);
    if (v) {
        h += (lama ? '<div class="flag a mt8">Fakta di bawah dari pengambilan sebelumnya (' + tgl(m.vTs) + '): pengambilan terakhir belum jadi. Catatannya ada di paling bawah kotak ini.</div>' : '') + (v.ok.length ? '<div class="mt8" style="overflow-x:auto"><table class="plain-table small"><thead><tr><th scope="col">Fakta</th><th scope="col">Nilai</th><th scope="col">Per tanggal</th><th scope="col">Sumber</th></tr></thead><tbody>'
            + v.ok.map((x) => '<tr><td class="b">' + esc(x.label) + '</td><td>' + (x.unit ? '<span class="num b">' + nf(x.val, x.unit === '%' ? 2 : Math.abs(x.val) < 100 ? 2 : 0) + '</span> ' + esc(x.unit) + (x.teks ? '<div class="mute">' + esc(x.teks) + '</div>' : '') : esc(x.teks)) + (x.beda ? '<div class="warn">' + esc(x.beda) + '</div>' : '') + '</td><td class="num" style="white-space:nowrap">' + tglUtc(x.t) + '</td><td>' + x.src.map((u) => link(u)).join(', ') + (x.prim ? ' <span class="chip ok">sumber resmi</span>' : ' <span class="chip wait">sumber kedua</span>') + (x.cek ? '' : ' <span class="warn">(tidak dikutip langsung: periksa)</span>') + '</td></tr>').join('') + '</tbody></table></div>' : '<p class="mute mt8">Tidak ada butir yang lolos pemeriksaan.</p>')
            + (v.tolak.length ? '<p class="small warn mt8"><b>Ditolak pemeriksa (' + v.tolak.length + '):</b> ' + v.tolak.map((x) => esc(x.label) + ' — ' + esc(x.why)).join('; ') + '.</p>' : '')
            + (v.miss.length ? '<p class="small mute mt4"><b>Tidak ditemukan AI:</b> ' + v.miss.map(esc).join('; ') + '.</p>' : '')
            + '<p class="small mute mt8">' + esc(i.model || '') + ' • ' + tgl(m.vTs || m.ts) + ' • ' + nf(i.searched || 0) + ' pencarian web' + (fin(i.usd) && i.usd > 0 ? ' • ±' + usdS(i.usd) : '') + '. AI bisa salah membaca sumber: buka tautannya untuk angka yang penting.' + dibuang(i.buang) + (!lama && m.jeda ? ' Pencariannya belum selesai saat dihentikan: butirnya bisa kurang lengkap.' : '') + '</p>';
    }
    if (m && m.note && (!v || lama)) h += '<details class="mt8"><summary>Catatan AI yang sempat ditulis (belum lolos pemeriksaan)</summary><div class="mt8">' + noteHtml(m.note, m.sources) + '</div><p class="small mute mt4">' + dibuang(m.buang) + '</p></details>';
    return h + '</div>';
}
