import { aiLeft, usdS } from '../ai/budget.js';
import { aiBusy, aiState } from '../ai/status.js';
import { DAY } from '../config.js';
import { FED_NOTE, fedNoteLate } from '../content/coins.js';
import { $, esc, setHtml, setText } from '../core/dom.js';
import { blnTh, curIdr, fxNote, mny, mnyBig, mnyShort, nf, nfS, pct, rp, tglUtc, umur } from '../core/format.js';
import { S, dataOf, fxRate } from '../core/state.js';
import { clamp, fin } from '../core/util.js';
import { histKs, ratioKs, refKs, relOf, vsBtc } from '../domain/relative.js';
import { ddOf, ddPast, histStale } from '../domain/scoring.js';
import { meter, mini, spark } from './components.js';

export function renderStat() {
    const n = S.coins.filter((c) => S.mk[c.sym]).length, bad = Object.keys(S.src).filter((k) => S.src[k].st === 'gagal'), el = $('stat');
    setText('stat', S.busy.load ? (S.stale ? 'Memperbarui… yang tampil dari simpanan ' + umur(Date.now() - S.stale.ts) : 'Memuat data… ' + n + ' dari ' + S.coins.length + ' koin') : (S.loadedAt ? 'Data ' + umur(Date.now() - S.loadedAt) : 'Belum ada data') + ' • ' + n + ' dari ' + S.coins.length + ' koin' + (bad.length ? ' • sumber gagal: ' + bad.join(', ') : ''));
    el.className = 'chip ' + (S.busy.load ? 'wait' : bad.length ? 'wrn' : n ? 'ok' : 'wait');
    $('btn-reload').disabled = !!S.busy.load;
    $('reload-ico').classList.toggle('spin', !!S.busy.load);
    document.querySelectorAll('#cur button').forEach((b) => b.classList.toggle('on', b.getAttribute('data-cur') === (curIdr() ? 'idr' : 'usd')));
    const idr = document.querySelector('#cur [data-cur="idr"]'), fx = fxRate(); if (idr) idr.title = 'Tampilkan harga dalam rupiah. ' + (fx ? 'Kurs ' + rp(fx) + ' per US$ (' + fxNote() + ').' : 'Kurs belum tersedia.');
    document.querySelectorAll('#themes button').forEach((b) => b.classList.toggle('on', b.getAttribute('data-theme-btn') === S.cfg.theme));
    renderAiChip();
}
export function renderAiChip() {
    const el = $('ai-chip'), st = aiState(), busy = aiBusy();
    if (!el) return;
    const t = busy ? 'AI sedang bekerja…' : st === 'belum' ? 'AI belum diatur' : st === 'tolak' ? 'AI: kunci ditolak' : (st === 'siap' ? 'AI siap' : 'AI: kunci terpasang') + ' • sisa ' + usdS(aiLeft());
    el.className = 'chip-btn' + (st === 'belum' ? ' wrn' : st === 'tolak' ? ' no' : st === 'siap' ? ' ok' : '');
    const h = '<i aria-hidden="true"></i>' + esc(t);
    if (el.__h !== h) { el.innerHTML = h; el.__h = h; }
}
// Arah The Fed dari data NY Fed: perubahan batas atas target dalam 26 minggu terakhir
export function fedNow() {
    const f = S.ref.fed;
    if (!f || !fin(f.eff)) return null;
    const ks = f.ks || [], last = ks.length ? ks[ks.length - 1][1] : null, old = ks.length > 26 ? ks[ks.length - 27][1] : null, d = fin(last) && fin(old) ? last - old : null, lastChg = f.chg && f.chg.length ? f.chg[f.chg.length - 1] : null;
    return { f, d, dir: d == null ? '' : d > 0.2 ? 'naik' : d < -0.2 ? 'turun' : 'datar', lastChg, range: fin(f.lo) && fin(f.hi) ? nfS(f.lo, 2) + '–' + nfS(f.hi, 2) + '%' : nf(f.eff, 2) + '%' };
}
// Bitcoin dalam ons emas (BTC ÷ PAXG) dan perubahannya setahun
export function btcGold() {
    const kb = histKs('BTC'), kg = refKs('gold');
    if (!kb || !kg) return null;
    const r = ratioKs(kb, kg); if (r.length < 2) return null;
    const last = r[r.length - 1], yr = r.length > 52 ? r[r.length - 53] : null;
    return { oz: last[1], t: last[0], y1: yr ? last[1] / yr[1] - 1 : null, ks: r };
}
export function renderMarket(now, rows) {
    const hb = S.hist.BTC && S.hist.BTC.ks && !histStale(S.hist.BTC, now) ? S.hist.BTC : null, mb = S.mk.BTC && S.mk.BTC.price && S.mk.BTC.ath && S.mk.BTC.athT ? S.mk.BTC : null;
    const b = hb || (mb ? { dd: Math.min(0, mb.price / mb.ath - 1), ath: mb.ath, athT: mb.athT } : null), sa = S.stabAll, fd = fedNow(), bg = btcGold();
    // skala berlabel: kiri = di puncak, kanan = turun 85%; garis di −35% dan −70% (awal kedalaman dasar siklus lalu)
    const fr = b ? clamp(-b.dd / 0.85, 0, 1) : 0, col = !b ? 'var(--mute)' : b.dd <= -0.35 ? 'var(--accent)' : 'var(--warn)';
    const gagal = !b && ((S.src.riwayat && S.src.riwayat.st === 'gagal') || !!(S.hist.BTC && S.hist.BTC.err));
    const title = !b ? (gagal ? 'Riwayat harga gagal dimuat' : 'Menunggu riwayat harga…') : b.dd <= -0.7 ? 'Sedalam dasar siklus lalu' : b.dd <= -0.35 ? 'Turun dalam, belum tentu dasar' : b.dd <= -0.15 ? 'Sedang koreksi' : 'Dekat puncak';
    const stat = (cls, k, v, bar, t) => '<div class="stat ' + cls + '"><div class="k">' + k + '</div><div class="v">' + v + '</div>' + bar + '<div class="s">' + t + '</div></div>';
    const nL = rows.filter((r) => r.A.status === 'lolos').length, nG = rows.filter((r) => r.A.status === 'gugur').length;
    const m90 = sa && fin(sa.m90) ? sa.m90 : null, w90 = m90 == null ? 0 : clamp(Math.abs(m90) / 0.10, 0, 1) * 50;
    setHtml('mk',
        '<div class="lead"><div class="grow"><div class="small mute b">Bitcoin dari puncaknya</div><div class="big">' + (b ? '<span class="num">' + pct(b.dd, 0) + '</span> • ' : '') + title + '</div>'
        + '<div class="scale" role="img" aria-label="' + (b ? 'Bitcoin ' + pct(b.dd, 0) + ' dari puncak, pada skala nol sampai minus 85 persen' : 'Belum ada data') + '"><span style="left:' + (35 / 85 * 100).toFixed(1) + '%">−35%</span><span style="left:' + (70 / 85 * 100).toFixed(1) + '%">−70%</span><b style="left:' + (35 / 85 * 100).toFixed(1) + '%"></b><b style="left:' + (70 / 85 * 100).toFixed(1) + '%"></b>'
        + (b ? '<i style="width:' + (fr * 100).toFixed(1) + '%;background:' + col + '"></i><em style="left:' + (fr * 100).toFixed(1) + '%;border-color:' + col + '"></em>' : '') + '</div>'
        + '<div class="small ink2 mt8">' + (b ? 'puncak ' + mny(b.ath) + ' (' + blnTh(b.athT) + '), ' + nf((now - b.athT) / DAY, 0) + ' hari lalu • dasar siklus-siklus lalu: −75% sampai −84%' : gagal ? 'Binance dan sumber data pasar tidak terjangkau. Coba tombol muat ulang.' : 'riwayat harga belum masuk') + '</div></div></div>'
        + stat(fd && fd.dir === 'naik' ? 'c-warn' : fd && fd.dir === 'turun' ? 'c-up' : 'c-info', 'Suku bunga The Fed', fd ? '<span class="num">' + fd.range + '</span>' : '<span class="num">' + nfS(FED_NOTE.lo, 2) + '–' + nfS(FED_NOTE.hi, 2) + '%</span>', '',
            fd ? (fd.dir ? 'sedang ' + (fd.dir === 'datar' ? 'ditahan' : fd.dir === 'naik' ? 'dinaikkan' : 'diturunkan') + ' (' + (fd.d >= 0 ? '+' : '−') + nf(Math.abs(fd.d), 2) + ' poin dalam 26 minggu) • ' : '') + 'efektif ' + nf(fd.f.eff, 2) + '% per ' + tglUtc(fd.f.date) + ' • NY Fed' : 'catatan ' + esc(FED_NOTE.asof) + ' (data NY Fed tidak terjangkau' + (fedNoteLate(Date.now()) ? '; sudah lewat rapat ' + esc(FED_NOTE.nextTxt) : '') + ')')
        + stat(m90 != null && m90 < -0.01 ? 'c-dn' : m90 != null && m90 > 0.01 ? 'c-up' : 'c-info', 'Uang di pasar (stablecoin)', sa ? '<span style="white-space:nowrap;font-size:18px">' + mnyBig(sa.now) + '</span>' : '–', '<div class="meter"><b></b><i class="' + (m90 != null && m90 < 0 ? 'bg-dn' : 'bg-up') + '" style="left:' + (m90 != null && m90 < 0 ? 50 - w90 : 50) + '%;width:' + w90 + '%"></i></div>', sa ? (m90 != null ? pct(m90, 1) + ' dalam 90 hari' : '') + (fin(sa.yoy) ? ' • ' + pct(sa.yoy, 0) + ' setahun' : '') : 'tidak tersedia')
        + stat(bg && fin(bg.y1) && bg.y1 < 0 ? 'c-dn' : 'c-acc', 'Bitcoin dalam emas', bg ? '<span class="num">' + nf(bg.oz, 1) + '</span> ons' : '–', '', bg ? (fin(bg.y1) ? pct(bg.y1, 0) + ' setahun, diukur dalam emas' : 'riwayat belum setahun') + ' • emas dari PAXG' : 'harga emas tidak tersedia')
        + stat('c-up', 'Lolos saringan', '<span class="num">' + nL + '</span> dari ' + rows.length + ' koin', meter(rows.length ? nL / rows.length : 0, 'bg-up'), nG + ' gugur • ' + (rows.length - nL - nG) + ' data kurang'));
    let t = '';
    if (b) {
        t = b.dd <= -0.7 ? 'Bitcoin sudah turun ' + nf(-b.dd * 100, 0) + '% dari puncak, sedalam dasar siklus-siklus lalu (75–84%). '
            : b.dd <= -0.35 ? 'Bitcoin turun ' + nf(-b.dd * 100, 0) + '% dari puncak. Dasar siklus-siklus lalu baru terbentuk di penurunan 75–84%, jadi belum tentu ini sudah dasar. '
            : 'Bitcoin ' + (b.dd <= -0.15 ? 'turun ' + nf(-b.dd * 100, 0) + '% dari puncak. ' : 'dekat puncaknya (' + pct(b.dd, 0) + '). ') + 'Dasar siklus-siklus lalu terbentuk di penurunan 75–84%. ';
        const h = ddPast(histKs('BTC'), b.dd);
        if (h) t += 'Sejak ' + blnTh(h.from) + ', Bitcoin sedalam ini atau lebih dalam pada <b>' + nf(h.m) + ' dari ' + nf(h.n) + ' minggu</b> (' + nf(h.m / h.n * 100, 0) + '%); yang terdalam ' + pct(h.min, 0) + ' (' + blnTh(h.minT) + '). Dihitung dari penutupan mingguan Binance.';
        if (fd && fd.dir === 'naik') t += ' The Fed sedang menaikkan suku bunga: itu biasanya menekan aset berisiko, termasuk kripto.';
        if (m90 != null && m90 < -0.01) t += ' Stablecoin menyusut dalam 90 hari: uang masih keluar dari pasar.';
    }
    setHtml('mk-read', t ? t + ' <span class="mute">(Catatan masa lalu, bukan ramalan dan bukan alat penentu waktu.)</span>' : '');
}
export const vbChip = (v) => '<span class="chip ' + ({ up: 'ok', dn: 'no', warn: 'wrn', acc: 'acc', mute: 'wait' }[v.tone] || 'wait') + '">' + esc(v.chip) + '</span>';
export function renderPicks(now, rows) {
    const top = rows.filter((r) => r.A.status === 'lolos').slice(0, 8);
    setText('picks-sub', top.length ? 'Koin yang lolos saringan, diurutkan menurut jumlah bukti. Bukan anjuran beli.' : S.busy.load ? 'Menunggu data…' : 'Belum ada koin yang lolos saringan dengan data yang tersedia.');
    setHtml('picks', top.map((r) => {
        const c = r.c, mk = S.mk[c.sym], d = dataOf(c.sym, now), dd = ddOf(d), h = d.hist && d.hist.ks ? d.hist : null, vb = vsBtc(relOf(c.sym));
        return '<button type="button" class="pick' + (c.sym === S.sel ? ' sel' : '') + '" data-sym="' + esc(c.sym) + '" aria-label="Buka ' + esc(c.name) + '">'
            + '<div class="row between"><span class="name">' + esc(c.sym) + '</span>' + (dd != null ? '<span class="chip ' + (dd <= -0.5 ? 'no' : 'wait') + '">' + pct(dd, 0) + ' dari puncak</span>' : '') + '</div>'
            + '<div class="small mute dua" title="' + esc(c.name) + ' • ' + esc(c.sek || '') + '">' + esc(c.name) + ' • ' + esc(c.sek || '') + '</div>'
            + spark(h) + '<div class="row between mt4" style="align-items:baseline"><span class="num b">' + (mk ? mny(mk.price) : h ? mny(h.px) : '–') + '</span><span class="small mute num">' + (mk && mk.cap ? mnyShort(mk.cap) : '') + '</span></div>'
            + mini('Daya tahan', r.A.surv, 'bg-up') + mini('Ruang naik', r.A.up, 'bg-info') + '<div class="mt8">' + vbChip(vb) + '</div></button>';
    }).join(''));
}
