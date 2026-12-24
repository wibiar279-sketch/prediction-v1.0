// ====================================================================
// GRAFIK MULTI-RENTANG — candle 1 detik sampai 1 minggu, pembaruan langsung, dan kerucut ramalan yang diuji maju.
//  Satu sumbu harga (volume di panel sendiri di bawahnya, bukan sumbu kedua). Candle naik = berongga, candle turun = terisi, jadi arah
//  tetap terbaca tanpa bergantung pada warna; bila badan candle terlalu sempit, keduanya terisi dan keterangannya ikut berubah. Geser = seret mendatar; perbesar = tombol −/+ atau Ctrl + roda.
// ====================================================================
import { CFG, DAY } from '../config.js';
import { $, cssVar, esc, setHtml, setText } from '../core/dom.js';
import { BLN, big, mny, mnyAxis, nf, pct, tgl } from '../core/format.js';
import { errTxt } from '../core/net.js';
import { hashStr } from '../core/rng.js';
import { S, bnOf, coinOf } from '../core/state.js';
import { clamp } from '../core/util.js';
import { TF, klineFeed, loadKlines, tfOf } from '../data/klines.js';
import { BENCH, alignCloses, benchList, cmpChange, cmpStats } from '../domain/benchmark.js';
import { coneBacktest, coneOf, emaOf } from '../domain/forecast.js';
import { saveCfg } from './actions.js';
import { prepCanvas } from './chart.js';
import { hexA, niceTicks, onColor, timeTicks } from './plot.js';

let pcStream = null, pcSeq = 0, pcGeo = null, pcDrag = null, pcRaf = 0, pcSeen = true, pcNewSince = 0, pcCmpStreams = {}, pcCmpKey = '', pcCmpT = 0, pcLegendMemo = '';
const PC_H = () => (window.innerWidth < 640 ? 340 : 440);
const pcDefN = () => (window.innerWidth < 640 ? 56 : window.innerWidth < 1100 ? 100 : 140);      // candle yang tampil: lebih sedikit di layar sempit supaya tetap terbaca
const p2 = (n) => String(n).padStart(2, '0');
// Label waktu menurut rentang (waktu perangkat Anda)
function pcTime(t, ms, long) {
    const d = new Date(t), hm = p2(d.getHours()) + ':' + p2(d.getMinutes()), dm = d.getDate() + ' ' + BLN[d.getMonth()];
    if (ms < 60000) return (long ? dm + ' ' : '') + hm + ':' + p2(d.getSeconds());
    if (ms < DAY) return long ? dm + ' ' + hm : hm;
    return ms < 7 * DAY ? dm + (long ? ' ' + d.getFullYear() : '') : long ? tgl(t) : BLN[d.getMonth()] + ' ' + String(d.getFullYear()).slice(2);
}
const pxTxt = (v) => mny(v);                                           // harga dari sumber selalu dolar; mny() yang mengubah ke rupiah bila dipilih
const durTxt = (ms) => (ms < 60000 ? nf(ms / 1000) + ' detik' : ms < 3600000 ? nf(ms / 60000) + ' menit' : ms < DAY ? nf(ms / 3600000, ms % 3600000 ? 1 : 0) + ' jam' : nf(ms / DAY, ms % DAY ? 1 : 0) + ' hari');

function pcStop() { if (pcStream) { pcStream.close(); pcStream = null; } Object.keys(pcCmpStreams).forEach((k) => pcCmpStreams[k].close()); pcCmpStreams = {}; }
// ---------- PEMBANDING (v2.4): BTC dan ETH sebagai patokan, plus satu koin lain yang lolos kriteria "mapan" ----------
//  Warna mengikuti koinnya, bukan urutannya: BTC selalu --s1, ETH selalu --s2, pembanding tambahan --s3 (hanya satu sekaligus, karena
//  hanya tiga warna pertama palet yang lolos uji buta warna untuk semua pasangan). Koin terpilih digambar dengan warna teks.
const cmpVar = (sym) => (sym === 'BTC' ? '--s1' : sym === 'ETH' ? '--s2' : '--s3');
const cmpList = () => benchList(S.coins, (sym) => ({ mk: S.mk[sym], hist: S.hist[sym] })).filter((b) => b.sym !== S.sel);
function cmpOn() { const L = cmpList(); return S.cfg.pc.cmp.filter((x) => L.some((b) => b.sym === x)).slice(0, BENCH.MAX_ON); }
function cmpStart(sym) {
    const P = S.pc, seq = pcSeq;
    if (!pcStream || pcCmpStreams[sym] || !P.cmp[sym] || P.cmp[sym].st !== 'ok') return;
    pcCmpStreams[sym] = klineFeed(sym, P.tf, P.cmp[sym].rows, CFG.KL_MAX, () => { if (seq === pcSeq && P.cmp[sym]) pcSoon(); }, () => { /* status sambungan cukup dari koin utama */ });
}
// Menyamakan candle pembanding dengan pilihan: yang dimatikan dibuang, yang baru dinyalakan dimuat pada rentang yang sama
function cmpSync() {
    const P = S.pc, on = cmpOn(), seq = pcSeq;
    Object.keys(P.cmp).forEach((k) => { if (on.indexOf(k) < 0) { if (pcCmpStreams[k]) { pcCmpStreams[k].close(); delete pcCmpStreams[k]; } delete P.cmp[k]; } });
    if (P.st !== 'ok') return;
    on.forEach((sym) => {
        if (P.cmp[sym]) return;
        P.cmp[sym] = { st: 'muat', rows: [] };
        loadKlines(sym, P.tf).then((rows) => { if (seq !== pcSeq || !P.cmp[sym]) return; P.cmp[sym] = { st: 'ok', rows }; cmpStart(sym); renderPc(); },
            (e) => { if (seq !== pcSeq || !P.cmp[sym]) return; P.cmp[sym] = { st: 'err', rows: [], err: errTxt(e) }; renderPc(); });
    });
}
function cmpToggle(sym) {
    const L = cmpList(), it = L.find((b) => b.sym === sym), pref = S.cfg.pc; if (!it) return;
    if (pref.cmp.indexOf(sym) >= 0) pref.cmp = pref.cmp.filter((x) => x !== sym);
    else pref.cmp = pref.cmp.filter((x) => it.fixed || BENCH.FIXED.indexOf(x) >= 0).concat([sym]);      // pembanding tambahan hanya satu: yang baru menggantikan yang lama
}
function pcForecast(full) {
    const P = S.pc, f = tfOf(P.tf), rows = P.rows;
    if (rows.length < 30) { P.cone = null; P.bt = null; return; }
    const closes = rows.map((r) => r.c), seed = hashStr(P.sym + ':' + P.tf + ':' + rows[rows.length - 1].t);
    P.cone = coneOf(closes, f.H, seed);
    // Uji maju hanya memakai candle yang sudah tutup, dan cukup dihitung saat data dimuat lalu tiap 30 candle baru
    if (full || pcNewSince >= 30) { P.bt = coneBacktest(closes.slice(0, -1), f.H, hashStr(P.sym + ':' + P.tf + ':uji')); pcNewSince = 0; }
}
function pcStart() {
    if (pcStream || S.pc.st !== 'ok' || !pcSeen || document.hidden) return;
    const seq = pcSeq, P = S.pc;
    pcStream = klineFeed(P.sym, P.tf, P.rows, CFG.KL_MAX, (r) => {
        if (seq !== pcSeq) return;
        if (P.off) P.off += r.baru;                                        // yang sedang dilihat tidak bergeser saat candle baru masuk
        if (r.baru || r.ganti) { pcNewSince += r.baru; pcForecast(r.ganti); renderPcRead(); }
        pcSoon();
    }, (st) => { if (seq === pcSeq) { P.live = st; pcStatus(); } });
    Object.keys(P.cmp).forEach(cmpStart);
}
async function pcLoad() {
    const sym = S.sel, tf = tfOf(S.cfg.pc.tf).k, seq = ++pcSeq, P = S.pc;
    pcStop();
    Object.assign(P, { st: 'muat', sym, tf, rows: [], live: '', cone: null, bt: null, off: 0, hover: null, err: '', n: pcDefN(), cmp: {} });
    renderPc();
    if (S.hist[sym] && S.hist[sym].none) { P.st = 'none'; renderPc(); return; }
    try {
        const rows = await loadKlines(sym, tf);
        if (seq !== pcSeq) return;
        P.rows = rows; P.st = 'ok'; pcNewSince = 0; pcForecast(true); cmpSync(); renderPc(); pcStart();
    } catch (e) { if (seq !== pcSeq) return; P.st = e.none ? 'none' : 'err'; P.err = errTxt(e); renderPc(); }
}
// Dipanggil tiap kali koin terpilih atau rentang berubah. Tidak memuat ulang bila tidak ada yang berubah.
export function pcSync(force) {
    if (!$('pc')) return;
    if (force || S.pc.sym !== S.sel || S.pc.tf !== tfOf(S.cfg.pc.tf).k) pcLoad(); else renderPc();
}
// Aliran langsung hanya berjalan selama grafik terlihat dan tab aktif (hemat kuota dan baterai)
function pcWatch() {
    const cv = $('pc'); if (!cv) return;
    const wake = () => {
        if (!pcSeen || document.hidden) { pcStop(); if (S.pc.st === 'ok') { S.pc.live = 'jeda'; pcStatus(); } return; }
        pcStart();                                                         // candle selama jeda ditambal oleh klineFeed, berapa pun lamanya
    };
    if (typeof IntersectionObserver !== 'undefined') new IntersectionObserver((es) => { pcSeen = es[es.length - 1].isIntersecting; wake(); }, { rootMargin: '200px' }).observe(cv);
    document.addEventListener('visibilitychange', wake);
}
function pcStatus() {
    const P = S.pc, el = $('pc-live'); if (!el) return;
    const M = { langsung: ['ok', '<i class="live-dot on"></i> langsung'], berkala: ['wait', 'diperbarui berkala (WebSocket tidak tersedia)'], sambung: ['wait', 'menyambung…'], putus: ['wrn', 'terputus, mencoba lagi…'], jeda: ['wait', 'dijeda (grafik tidak terlihat)'] };
    const m = P.st === 'muat' ? ['wait', 'memuat…'] : P.st === 'none' ? ['wait', 'tidak ada di Binance'] : P.st === 'err' ? ['no', 'gagal dimuat'] : M[P.live] || ['wait', 'menunggu'];
    el.className = 'chip ' + m[0]; if (el.__h !== m[1]) { el.innerHTML = m[1]; el.__h = m[1]; }
}
// Sumbu waktu (dipakai grafik candle dan grafik banding)
function pcTimeAxis(ctx, rows, i0, i1, x, cw, f, padL, right, yy, ink2, mute) {
    ctx.textAlign = 'center'; ctx.fillStyle = mute;
    if (f.ms < DAY) {                                                    // intrahari: langkah waktu bulat, tanggal ditulis di candle pertama tiap hari
        const vis = (gap) => { let lastX = -1e9; return timeTicks(rows, i0, i1, (gap / cw) * f.ms).filter((k) => { const xx = x(k.i); if (xx < padL + 18 || xx > right - 30 || xx - lastX < gap - 6) return false; lastX = xx; return true; }); };
        let tks = vis(84); for (const gap of [58, 46]) if (tks.length < 2) { const alt = vis(gap); if (alt.length > tks.length) tks = alt; }      // layar sempit: tanda dirapatkan supaya sumbu tidak kosong
        tks.forEach((k) => { const d = new Date(rows[k.i].t); ctx.fillStyle = k.day ? ink2 : mute; ctx.fillText(k.day ? d.getDate() + ' ' + BLN[d.getMonth()] : pcTime(rows[k.i].t, f.ms), x(k.i), yy); });
        ctx.fillStyle = mute;
    } else { const every = Math.max(1, Math.ceil(84 / cw)); for (let i = i1 - (i1 % every); i >= i0; i -= every) { const xx = x(i); if (xx < padL + 30 || xx > right - 30) continue; ctx.fillText(pcTime(rows[i].t, f.ms), xx, yy); } }
}
// Lebar badan candle, dan bentuk yang digambar: 'garis', 'rongga' (naik berongga, turun terisi), atau 'isi' (dua-duanya terisi)
const pcBody = (cw) => Math.max(1, Math.min(24, cw - (cw > 4 ? 2 : 0.5)));
export const pcLook = (tipe, cw) => (tipe === 'garis' || cw < 2.2 ? 'garis' : pcBody(cw) >= 3 ? 'rongga' : 'isi');
function pcSoon() { if (!pcRaf) pcRaf = requestAnimationFrame(() => { pcRaf = 0; pcDraw(); }); }

export function pcDraw() {
    const cv = $('pc'); if (!cv) return;
    const P = S.pc, pref = S.cfg.pc, rows = P.rows, G = prepCanvas(cv, PC_H()); if (!G) return;
    const ctx = G.ctx, W = G.W, H = G.H, ink2 = cssVar('--ink2'), mute = cssVar('--mute'), line = cssVar('--line'), up = cssVar('--up'), dn = cssVar('--dn'), s1 = cssVar('--s1'), s2 = cssVar('--s2'), s3 = cssVar('--s3'), card = cssVar('--canvas');
    ctx.font = "11.5px 'DM Mono', monospace"; ctx.textBaseline = 'middle';
    if (!rows.length) {
        pcGeo = null; ctx.fillStyle = mute; ctx.textAlign = 'center'; ctx.font = "13px 'Plus Jakarta Sans', sans-serif";
        ctx.fillText(P.st === 'muat' ? 'Memuat candle…' : P.st === 'none' ? 'Pasangan ' + bnOf(P.sym) + '/USDT tidak diperdagangkan di Binance: grafik ini tidak tersedia.' : P.st === 'err' ? 'Candle tidak bisa dimuat (' + P.err + ').' : '', W / 2, H / 2);
        setHtml('pc-ohlc', ''); if (P.st !== 'muat') { pcLegendMemo = ''; setHtml('pc-legend', ''); } return;
    }
    const f = tfOf(P.tf), nAll = rows.length, lastRow = rows[nAll - 1], fut = pref.cone && P.cone && P.off === 0 ? f.H : 0;
    P.n = clamp(Math.round(P.n), 20, nAll); P.off = clamp(P.off, 0, Math.max(0, nAll - 20));
    if (cmpOn().length) { pcDrawCmp(G); return; }
    const i1 = nAll - 1 - P.off, i0 = Math.max(0, i1 - P.n + 1), padL = 6, axisW = 74, padT = 28, volH = Math.round(H * 0.15), gap = 10, axisH = 22;
    const plotW = W - padL - axisW, priceH = H - padT - volH - gap - axisH, slots = i1 - i0 + 1 + fut + (fut ? 1 : 0.5), cw = plotW / slots, x = (i) => padL + (i - i0 + 0.5) * cw;
    let lo = Infinity, hi = -Infinity, vmax = 0;
    for (let i = i0; i <= i1; i++) { const r = rows[i]; if (r.l < lo) lo = r.l; if (r.h > hi) hi = r.h; if (r.v > vmax) vmax = r.v; }
    if (fut) P.cone.q.forEach((q) => { lo = Math.min(lo, lastRow.c * Math.exp(q[0])); hi = Math.max(hi, lastRow.c * Math.exp(q[4])); });
    const T = pref.log ? Math.log : (v) => v, Ti = pref.log ? Math.exp : (v) => v, a = T(lo), b = T(hi), padv = (b - a) * 0.06 || Math.abs(b) * 0.002 || 1, y0 = a - padv, y1 = b + padv;
    const y = (v) => padT + (y1 - T(v)) / (y1 - y0) * priceH, yInv = (py) => Ti(y1 - (py - padT) / priceH * (y1 - y0)), right = padL + plotW, volTop = padT + priceH + gap, volBot = volTop + volH;
    pcGeo = { i0, i1, cw, padL, right, padT, priceBot: padT + priceH, volBot, fut, nAll, yInv, W, H };
    // kisi mendatar + label harga (garis tipis, tidak putus-putus)
    ctx.lineWidth = 1; ctx.textAlign = 'left';
    const ticks = pref.log ? niceTicks(a, b, 5).map(Ti) : niceTicks(lo, hi, 5), lastY = y(lastRow.c);
    ticks.forEach((v) => { const yy = Math.round(y(v)) + 0.5; if (yy < padT || yy > padT + priceH) return; ctx.strokeStyle = line; ctx.beginPath(); ctx.moveTo(padL, yy); ctx.lineTo(right, yy); ctx.stroke(); if (Math.abs(yy - lastY) > 12) { ctx.fillStyle = mute; ctx.fillText(mnyAxis(v), right + 6, yy); } });
    // sumbu waktu
    pcTimeAxis(ctx, rows, i0, i1, x, cw, f, padL, right, H - axisH / 2, ink2, mute);
    if (fut) { ctx.fillStyle = ink2; ctx.fillText('+' + f.hz, clamp(x(nAll - 1 + fut), padL + 30, right - 26), H - axisH / 2); ctx.strokeStyle = line; ctx.beginPath(); const xn = Math.round(x(nAll - 1) + cw / 2) + 0.5; ctx.moveTo(xn, padT); ctx.lineTo(xn, volBot); ctx.stroke(); }
    // volume (panel sendiri)
    const bw = pcBody(cw), look = pcLook(pref.tipe, cw), lg = pcLegend(look, fut > 0);
    if (lg !== pcLegendMemo) { pcLegendMemo = lg; setHtml('pc-legend', lg); }
    for (let i = i0; i <= i1; i++) { const r = rows[i], h = vmax > 0 ? Math.max(1, r.v / vmax * (volH - 2)) : 0; ctx.fillStyle = hexA(r.c >= r.o ? up : dn, 0.45); ctx.fillRect(x(i) - bw / 2, volBot - h, bw, h); }
    ctx.fillStyle = mute; ctx.textAlign = 'left'; ctx.fillText('Volume', right + 6, volTop + 6);
    // harga: candle atau garis
    if (look === 'garis') {
        ctx.beginPath(); for (let i = i0; i <= i1; i++) { if (i === i0) ctx.moveTo(x(i), y(rows[i].c)); else ctx.lineTo(x(i), y(rows[i].c)); }
        ctx.strokeStyle = s1; ctx.lineWidth = 2; ctx.lineJoin = 'round'; ctx.stroke();
        ctx.lineTo(x(i1), padT + priceH); ctx.lineTo(x(i0), padT + priceH); ctx.closePath(); ctx.fillStyle = hexA(s1, 0.1); ctx.fill();
    } else {
        for (let i = i0; i <= i1; i++) {
            const r = rows[i], naik = r.c >= r.o, col = naik ? up : dn, xx = Math.round(x(i)) + 0.5, yo = y(r.o), yc = y(r.c), top = Math.min(yo, yc), hh = Math.max(1, Math.abs(yc - yo));
            ctx.strokeStyle = col; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(xx, y(r.h)); ctx.lineTo(xx, y(r.l)); ctx.stroke();
            if (naik && look === 'rongga') { ctx.fillStyle = card; ctx.fillRect(xx - bw / 2, top, bw, hh); ctx.strokeRect(xx - bw / 2 + 0.5, top + 0.5, bw - 1, Math.max(0, hh - 1)); }      // naik = berongga
            else { ctx.fillStyle = col; ctx.fillRect(xx - bw / 2, top, bw, hh); }                                                                               // turun = terisi
        }
    }
    // rata-rata bergerak (dihitung dari seluruh deret, digambar pada bagian yang terlihat)
    if (pref.ema && nAll > 55) {
        const closes = rows.map((r) => r.c);
        [[20, s2], [50, s3]].forEach((e) => { const m = emaOf(closes, e[0]); ctx.beginPath(); for (let i = Math.max(i0, e[0]); i <= i1; i++) { if (i === Math.max(i0, e[0])) ctx.moveTo(x(i), y(m[i])); else ctx.lineTo(x(i), y(m[i])); } ctx.strokeStyle = e[1]; ctx.lineWidth = 2; ctx.lineJoin = 'round'; ctx.stroke(); });
    }
    // kerucut ramalan: pita 90% dan 50% (satu warna, dua kepekatan) + garis tengah
    if (fut) {
        const c0 = lastRow.c, xs = (h) => x(nAll - 1 + h), band = (lo_, hi_, alpha) => { ctx.beginPath(); ctx.moveTo(xs(0), y(c0)); for (let h = 1; h <= fut; h++) ctx.lineTo(xs(h), y(c0 * Math.exp(P.cone.q[h - 1][hi_]))); for (let h = fut; h >= 1; h--) ctx.lineTo(xs(h), y(c0 * Math.exp(P.cone.q[h - 1][lo_]))); ctx.closePath(); ctx.fillStyle = hexA(s1, alpha); ctx.fill(); };
        band(0, 4, 0.13); band(1, 3, 0.22);
        ctx.setLineDash([6, 4]); ctx.strokeStyle = ink2; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(xs(0), y(c0)); for (let h = 1; h <= fut; h++) ctx.lineTo(xs(h), y(c0 * Math.exp(P.cone.q[h - 1][2]))); ctx.stroke(); ctx.setLineDash([]);
        const qe = P.cone.q[fut - 1]; ctx.fillStyle = ink2; ctx.textAlign = 'right'; ctx.font = "11px 'Plus Jakarta Sans', sans-serif";
        ctx.fillText('90%', xs(fut) - 3, clamp(y(c0 * Math.exp(qe[4])) + 9, padT + 8, padT + priceH - 8)); ctx.fillText('50%', xs(fut) - 3, clamp(y(c0 * Math.exp(qe[3])) + 9, padT + 8, padT + priceH - 8));
        ctx.font = "11.5px 'DM Mono', monospace";
    }
    // garis harga terakhir + labelnya di sumbu
    const naikL = lastRow.c >= lastRow.o, tag = (yy, txt, bg, fg) => { const ly = clamp(yy, padT + 9, padT + priceH - 9); ctx.fillStyle = bg; ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(right + 2, ly - 9, axisW - 4, 18, 4); else ctx.rect(right + 2, ly - 9, axisW - 4, 18); ctx.fill(); ctx.fillStyle = fg; ctx.textAlign = 'left'; ctx.fillText(txt, right + 6, ly); };
    if (P.off === 0 || (lastRow.c >= Ti(y0) && lastRow.c <= Ti(y1))) { ctx.setLineDash([2, 3]); ctx.strokeStyle = naikL ? up : dn; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(padL, Math.round(lastY) + 0.5); ctx.lineTo(right, Math.round(lastY) + 0.5); ctx.stroke(); ctx.setLineDash([]); tag(lastY, mnyAxis(lastRow.c), naikL ? up : dn, onColor(naikL ? up : dn)); }
    // garis silang
    const hv = P.hover; let read = lastRow, readFut = 0;
    if (hv && hv.i >= i0 && hv.i <= nAll - 1 + fut) {
        const xx = Math.round(x(hv.i)) + 0.5; ctx.setLineDash([3, 3]); ctx.strokeStyle = mute; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(xx, padT); ctx.lineTo(xx, volBot); ctx.stroke();
        if (hv.py >= padT && hv.py <= padT + priceH) { ctx.beginPath(); ctx.moveTo(padL, Math.round(hv.py) + 0.5); ctx.lineTo(right, Math.round(hv.py) + 0.5); ctx.stroke(); ctx.setLineDash([]); tag(hv.py, mnyAxis(yInv(hv.py)), cssVar('--tip-bg'), cssVar('--tip-ink')); }
        ctx.setLineDash([]);
        if (hv.i <= nAll - 1) read = rows[hv.i]; else readFut = hv.i - (nAll - 1);
    }
    // bacaan di pojok kiri atas: candle yang ditunjuk (atau candle terakhir), atau pita kerucut pada langkah yang ditunjuk
    if (readFut && P.cone) {
        const q = P.cone.q[readFut - 1], c0 = lastRow.c, pv = (k) => pxTxt(c0 * Math.exp(q[k]));
        setHtml('pc-ohlc', '<span>+' + readFut + ' candle (±' + esc(durTxt(readFut * f.ms)) + ' lagi)</span><span>pita 50% <b>' + pv(1) + ' – ' + pv(3) + '</b></span><span>pita 90% <b>' + pv(0) + ' – ' + pv(4) + '</b></span>');
    } else {
        const ch = read.o > 0 ? read.c / read.o - 1 : 0;
        setHtml('pc-ohlc', '<span>' + esc(pcTime(read.t, f.ms, true)) + '</span><span>B <b>' + pxTxt(read.o) + '</b></span><span>T <b>' + pxTxt(read.h) + '</b></span><span>R <b>' + pxTxt(read.l) + '</b></span><span>P <b>' + pxTxt(read.c) + '</b></span><span class="' + (ch >= 0 ? 'up' : 'dn') + '">' + (ch >= 0 ? '▲ ' : '▼ ') + pct(ch, 2) + '</span><span>Vol <b>' + nf(read.v, read.v >= 100 ? 0 : 2) + '</b></span>');
    }
}
// Deret untuk mode banding: koin terpilih + pembanding yang candlenya sudah dimuat, diselaraskan ke waktu candle koin terpilih.
//  base = candle paling kiri yang tampil dan dimiliki SEMUA deret; dari situ tiap garis mulai di 0%.
function cmpSeries() {
    const P = S.pc, rows = P.rows, nAll = rows.length, i1 = nAll - 1 - P.off, i0 = Math.max(0, i1 - P.n + 1), on = cmpOn();
    const ser = [{ sym: P.sym, main: true, cl: rows.map((r) => r.c) }].concat(on.filter((x) => P.cmp[x] && P.cmp[x].st === 'ok' && P.cmp[x].rows.length).map((x) => ({ sym: x, cl: alignCloses(rows, P.cmp[x].rows) })));
    let base = -1; for (let i = i0; i <= i1 && base < 0; i++) if (ser.every((q) => q.cl[i] > 0)) base = i;
    return { ser, on, i0, i1, base, wait: on.filter((x) => !P.cmp[x] || P.cmp[x].st === 'muat'), bad: on.filter((x) => P.cmp[x] && P.cmp[x].st === 'err') };
}
const cmpDig = (span) => (span < 0.02 ? 2 : span < 0.3 ? 1 : 0);
// Grafik banding: tiap garis = perubahan sejak candle paling kiri yang tampil. Satu sumbu (persen), tanpa volume dan tanpa kerucut.
function pcDrawCmp(G) {
    const P = S.pc, pref = S.cfg.pc, rows = P.rows, ctx = G.ctx, W = G.W, H = G.H, f = tfOf(P.tf), nAll = rows.length;
    const ink = cssVar('--ink'), ink2 = cssVar('--ink2'), mute = cssVar('--mute'), line = cssVar('--line'), axis = cssVar('--axis'), card = cssVar('--canvas');
    const C = cmpSeries(), i0 = C.i0, i1 = C.i1, padL = 6, axisW = W < 420 ? 96 : 108, padT = 28, axisH = 22, plotW = W - padL - axisW, priceH = H - padT - axisH - 10, cw = plotW / (i1 - i0 + 1.5), x = (i) => padL + (i - i0 + 0.5) * cw, right = padL + plotW;
    const msg = (t) => { pcGeo = null; ctx.fillStyle = mute; ctx.textAlign = 'center'; ctx.font = "13px 'Plus Jakarta Sans', sans-serif"; ctx.fillText(t, W / 2, H / 2); setHtml('pc-ohlc', ''); };
    if (C.base < 0) { msg('Pembanding tidak punya candle pada bagian yang tampil. Geser grafik ke kanan.'); return; }
    C.ser.forEach((q) => { q.col = q.main ? ink : cssVar(cmpVar(q.sym)); q.v = q.cl.map((c, i) => (i >= C.base && i <= i1 && c > 0 ? c / q.cl[C.base] : null)); let e = i1; while (e > C.base && q.v[e] == null) e--; q.end = e; });
    let lo = Infinity, hi = -Infinity; C.ser.forEach((q) => { for (let i = C.base; i <= i1; i++) { const v = q.v[i]; if (v == null) continue; if (v < lo) lo = v; if (v > hi) hi = v; } });
    const T = pref.log ? Math.log : (v) => v, Ti = pref.log ? Math.exp : (v) => v, a = T(lo), b = T(hi), padv = (b - a) * 0.08 || 0.002, y0 = a - padv, y1 = b + padv, y = (v) => padT + (y1 - T(v)) / (y1 - y0) * priceH, yInv = (py) => Ti(y1 - (py - padT) / priceH * (y1 - y0));
    pcGeo = { i0, i1, cw, padL, right, padT, priceBot: padT + priceH, volBot: padT + priceH, fut: 0, nAll, yInv, W, H };
    const dig = cmpDig(hi - lo), lab = (v) => pct(v - 1, dig);
    // label ujung garis: nama + perubahan, digeser supaya tidak bertumpuk
    const ends = C.ser.map((q) => ({ q, y: y(q.v[q.end]), txt: q.sym + ' ' + lab(q.v[q.end]) })).sort((u, w) => u.y - w.y);
    for (let k = 1; k < ends.length; k++) if (ends[k].y - ends[k - 1].y < 15) ends[k].y = ends[k - 1].y + 15;
    for (let k = ends.length - 1; k >= 0; k--) { const max = padT + priceH - 7 - (ends.length - 1 - k) * 15; if (ends[k].y > max) ends[k].y = max; }
    // kisi + label persen (yang bertabrakan dengan label ujung dilewati); garis 0% lebih tegas
    ctx.lineWidth = 1; ctx.textAlign = 'left';
    const ticks = (pref.log ? niceTicks(a, b, 5).map(Ti) : niceTicks((lo - 1) * 100, (hi - 1) * 100, 5).map((v) => 1 + v / 100));
    ticks.forEach((v) => { const yy = Math.round(y(v)) + 0.5; if (yy < padT || yy > padT + priceH) return; ctx.strokeStyle = Math.abs(v - 1) < 1e-9 ? axis : line; ctx.beginPath(); ctx.moveTo(padL, yy); ctx.lineTo(right, yy); ctx.stroke(); if (ends.every((e) => Math.abs(e.y - yy) > 13)) { ctx.fillStyle = mute; ctx.fillText(lab(v), right + 6, yy); } });
    if (y(1) >= padT && y(1) <= padT + priceH && !ticks.some((v) => Math.abs(v - 1) < 1e-9)) { const yy = Math.round(y(1)) + 0.5; ctx.strokeStyle = axis; ctx.beginPath(); ctx.moveTo(padL, yy); ctx.lineTo(right, yy); ctx.stroke(); }
    pcTimeAxis(ctx, rows, i0, i1, x, cw, f, padL, right, H - axisH / 2, ink2, mute);
    // garis: pembanding dulu, koin terpilih paling atas
    C.ser.slice().reverse().forEach((q) => {
        ctx.beginPath(); let pen = false;
        for (let i = C.base; i <= i1; i++) { const v = q.v[i]; if (v == null) { pen = false; continue; } if (pen) ctx.lineTo(x(i), y(v)); else { ctx.moveTo(x(i), y(v)); pen = true; } }
        ctx.strokeStyle = q.col; ctx.lineWidth = q.main ? 2.5 : 2; ctx.lineJoin = 'round'; ctx.stroke();
    });
    const dot = (xx, yy, col) => { ctx.beginPath(); ctx.arc(xx, yy, 6, 0, 6.2832); ctx.fillStyle = card; ctx.fill(); ctx.beginPath(); ctx.arc(xx, yy, 4, 0, 6.2832); ctx.fillStyle = col; ctx.fill(); };
    C.ser.forEach((q) => dot(x(q.end), y(q.v[q.end]), q.col));
    ctx.textAlign = 'left';
    ends.forEach((e) => { ctx.fillStyle = e.q.col; ctx.fillRect(right + 6, e.y - 4, 8, 8); ctx.fillStyle = ink; ctx.font = (e.q.main ? '600 ' : '') + "11.5px 'DM Mono', monospace"; ctx.fillText(e.txt, right + 18, e.y); });
    ctx.font = "11.5px 'DM Mono', monospace";
    // garis silang + bacaan
    const hv = P.hover; let at = i1;
    if (hv && hv.i >= C.base && hv.i <= i1) {
        at = hv.i; const xx = Math.round(x(at)) + 0.5; ctx.setLineDash([3, 3]); ctx.strokeStyle = mute; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(xx, padT); ctx.lineTo(xx, padT + priceH); ctx.stroke(); ctx.setLineDash([]);
        C.ser.forEach((q) => { if (q.v[at] != null) dot(x(at), y(q.v[at]), q.col); });
    }
    setHtml('pc-ohlc', '<span>' + esc(pcTime(rows[at].t, f.ms, true)) + '</span>' + C.ser.map((q) => '<span><i class="sw" style="background:' + (q.main ? 'var(--ink)' : 'var(' + cmpVar(q.sym) + ')') + '"></i>' + esc(q.sym) + ' <b>' + (q.v[at] == null ? '–' : pct(q.v[at] - 1, Math.max(1, dig))) + '</b></span>').join('') + (C.wait.length ? '<span class="mute">memuat ' + esc(C.wait.join(', ')) + '…</span>' : ''));
    // keterangan warna dan panel bacaan mengikuti jendela yang tampil
    const lg = C.ser.map((q) => '<span class="lg"><i style="background:' + (q.main ? 'var(--ink)' : 'var(' + cmpVar(q.sym) + ')') + '"></i>' + esc(q.sym) + (q.main ? ' (koin terpilih)' : '') + '</span>').join('') + '<span class="lg">0% = ' + esc(pcTime(rows[C.base].t, f.ms, true)) + '</span>';
    if (lg !== pcLegendMemo) { pcLegendMemo = lg; setHtml('pc-legend', lg); }
    const key = P.sym + P.tf + i0 + ':' + i1 + ':' + C.base + C.ser.map((q) => q.sym).join() + C.wait.join() + C.bad.join();
    if (key !== pcCmpKey) { pcCmpKey = key; clearTimeout(pcCmpT); pcCmpT = setTimeout(renderPcRead, 120); }
}
// Keterangan gambar mengikuti yang benar-benar digambar: badan candle yang sempit terisi dua-duanya, dan yang lebih sempit lagi menjadi garis
export function pcLegend(look, cone) {
    const box = (css, t) => '<span class="lg"><i style="' + css + ';height:9px;width:7px;border-radius:1px"></i>' + t + '</span>', band = (o, t) => '<span class="lg"><i class="band" style="background:var(--s1);opacity:' + o + '"></i>' + t + '</span>';
    const harga = look === 'garis' ? '<span class="lg"><i style="background:var(--s1)"></i>harga penutupan</span>'
        : look === 'rongga' ? box('background:transparent;border:1.5px solid var(--up)', 'candle naik (berongga)') + box('background:var(--dn)', 'candle turun (terisi)')
            : box('background:var(--up)', 'candle naik (hijau)') + box('background:var(--dn)', 'candle turun (merah)');
    return harga + (cone ? band('.5', 'pita 50%') + band('.25', 'pita 90%') : '');
}
// Panel bacaan di samping grafik: apa arti gambar itu, dan seberapa bisa dipercaya
function renderPcRead() {
    const P = S.pc, f = tfOf(P.tf);
    if (P.st !== 'ok' || !P.rows.length) { setHtml('pc-read', P.st === 'none' ? '<div class="flag a">' + esc(P.sym) + '/USDT tidak diperdagangkan di Binance, jadi candle intrahari tidak tersedia. Grafik mingguan dan semua skor di rincian koin tetap berjalan.</div>' : P.st === 'err' ? '<div class="err" role="alert">Candle tidak bisa dimuat: ' + esc(P.err) + '. <button type="button" class="btn" data-pc="ulang">Coba lagi</button></div>' : '<p class="mute">Memuat…</p>'); setHtml('pc-table', ''); return; }
    if (cmpOn().length) { renderCmpRead(); return; }
    const rows = P.rows, last = rows[rows.length - 1], c = P.cone, bt = P.bt, tile = (cls, k, v, s) => '<div class="tile' + (cls ? ' ' + cls : '') + '"><div class="k">' + k + '</div><div class="v">' + v + '</div>' + (s ? '<div class="s">' + s + '</div>' : '') + '</div>';
    let h = '';
    if (c) {
        const ratio = c.sigma / c.sigmaLong, q = c.last, pv = (k) => pxTxt(last.c * Math.exp(q[k]));
        h += tile(ratio > 1.4 ? 'c-warn' : '', 'Gejolak sekarang', nf(ratio, 1) + '× biasanya', (ratio > 1.4 ? 'Lebih ribut dari biasanya' : ratio < 0.7 ? 'Lebih tenang dari biasanya' : 'Sekitar normal') + ': simpangan baku ±' + nf(c.sigma * 100, c.sigma < 0.001 ? 3 : 2) + '% per candle ' + esc(f.nama) + ' (rata-rata ' + nf(c.n) + ' candle: ±' + nf(c.sigmaLong * 100, c.sigmaLong < 0.001 ? 3 : 2) + '%).');
        h += tile('c-info', 'Kerucut ' + esc(f.hz) + ' ke depan', pv(1) + ' – ' + pv(3), 'Itu pita 50% (separuh kemungkinan jatuh di dalamnya). Pita 90%: <span class="num">' + pv(0) + ' – ' + pv(4) + '</span> (' + pct(Math.exp(q[0]) - 1, 1) + ' sampai ' + pct(Math.exp(q[4]) - 1, 1) + '). Kerucut meramal <b>lebar</b> gerakan, bukan arahnya.');
    } else h += tile('', 'Kerucut ramalan', 'belum bisa', 'Butuh sedikitnya 120 candle yang harganya bergerak; rentang ini baru punya ' + nf(rows.length) + '.');
    if (bt && bt.n) {
        const V = { pas: ['c-up', 'Pita 90% cocok dengan masa lalu', 'Kerucut ini boleh dipakai sebagai ukuran "seberapa jauh harga wajar bergerak".'], sempit: ['c-dn', 'Pita terlalu sempit', 'Harga lebih sering keluar pita daripada seharusnya: anggap risikonya LEBIH BESAR dari gambar.'], lebar: ['c-warn', 'Pita terlalu lebar', 'Harga lebih jarang keluar pita daripada seharusnya: gambar ini berlebihan menakut-nakuti.'], kurang: ['', 'Belum cukup titik uji', 'Jangan pakai kerucut ini sebagai pegangan.'] }[bt.verdict];
        h += tile(V[0], 'Uji maju kerucut (' + nf(bt.n) + ' titik masa lalu)', V[1], 'Pita 90% memuat <b>' + nf(bt.cov90 * 100) + '%</b> hasil nyata (seharusnya ±90%); pita 50% memuat ' + nf(bt.cov50 * 100) + '%. Pembanding "gejolak dianggap tetap": ' + nf(bt.covNaive * 100) + '%. ' + V[2] + ' Titik uji saling tumpang-tindih, jadi buktinya setara ±' + nf(bt.nEff) + ' titik bebas.');
        if (bt.dirN >= 12 && bt.dir) { const coin = bt.dir.lo <= 0.5 && bt.dir.hi >= 0.5; h += tile(coin ? '' : 'c-warn', 'Bisakah arahnya ditebak?', coin ? 'Tidak lebih baik dari lempar koin' : nf(bt.dir.p * 100) + '% searah', '"Ikut arah ' + esc(f.hz) + ' terakhir" benar ' + nf(bt.dirHit) + ' dari ' + nf(bt.dirN) + ' kali (' + nf(bt.dir.p * 100) + '%; selang 95%: ' + nf(bt.dir.lo * 100) + '–' + nf(bt.dir.hi * 100) + '%). ' + (coin ? 'Selang itu memuat 50%: tidak ada bukti arah bisa diramal dari grafik ini.' : 'Selang itu tidak memuat 50%, tetapi contohnya sedikit dan biaya transaksi belum dihitung: jangan dijadikan alasan berdagang.')); }
    }
    h += '<p class="small mute">Untuk pegangan 5–10 tahun, gerak detik sampai jam adalah derau. Grafik ini menunjukkan <b>seberapa liar</b> koin ini bergerak, bukan ke mana arahnya. Sumber: candle ' + esc(bnOf(P.sym)) + '/USDT Binance; jam mengikuti perangkat Anda.</p>';
    setHtml('pc-read', h);
    setHtml('pc-table', '<div style="overflow-x:auto"><table class="plain-table"><thead><tr><th scope="col">Waktu buka</th><th scope="col" class="r">Buka</th><th scope="col" class="r">Tertinggi</th><th scope="col" class="r">Terendah</th><th scope="col" class="r">Tutup</th><th scope="col" class="r">Volume (' + esc(P.sym) + ')</th></tr></thead><tbody>'
        + rows.slice(-24).reverse().map((r) => '<tr><td class="num">' + esc(pcTime(r.t, f.ms, true)) + '</td><td class="r num">' + pxTxt(r.o) + '</td><td class="r num">' + pxTxt(r.h) + '</td><td class="r num">' + pxTxt(r.l) + '</td><td class="r num">' + pxTxt(r.c) + '</td><td class="r num">' + nf(r.v, r.v >= 100 ? 0 : 2) + '</td></tr>').join('') + '</tbody></table></div>');
}
// Panel bacaan mode banding: koin terpilih diukur dalam tiap pembanding, pada jendela yang sedang tampil
function renderCmpRead() {
    const P = S.pc, f = tfOf(P.tf), rows = P.rows, C = cmpSeries(), me = C.ser[0], tile = (k, v, s) => '<div class="tile"><div class="k">' + k + '</div><div class="v">' + v + '</div><div class="s">' + s + '</div></div>';
    let h = '';
    C.on.forEach((sym) => {
        const q = C.ser.find((z) => z.sym === sym), st = P.cmp[sym];
        if (!q) { h += tile(esc(P.sym) + ' diukur dalam ' + esc(sym), st && st.st === 'err' ? 'gagal dimuat' : 'memuat…', st && st.st === 'err' ? 'Candle ' + esc(bnOf(sym)) + '/USDT tidak bisa dimuat: ' + esc(st.err) + '.' : 'Mengambil candle ' + esc(bnOf(sym)) + '/USDT pada rentang yang sama.'); return; }
        if (C.base < 0) { h += tile(esc(P.sym) + ' diukur dalam ' + esc(sym), 'tidak ada candle bersama', 'Pada bagian yang tampil, ' + esc(sym) + ' tidak punya candle. Geser grafik ke kanan.'); return; }
        let at = C.i1; while (at > C.base && !(q.cl[at] > 0)) at--;
        const ch = cmpChange(me.cl, q.cl, C.base, at), ks = cmpStats(me.cl, q.cl), n = at - C.base + 1;
        if (!ch) { h += tile(esc(P.sym) + ' diukur dalam ' + esc(sym), '–', 'Belum cukup candle bersama.'); return; }
        const d = cmpDig(Math.abs(ch.rel) * 3), head = Math.abs(ch.rel) < 0.0005 ? 'setara' : (ch.rel > 0 ? 'unggul ' : 'kalah ') + nf(Math.abs(ch.rel) * 100, Math.max(1, d)) + '%';
        h += tile(esc(P.sym) + ' diukur dalam ' + esc(sym), head, 'Sejak ' + esc(pcTime(rows[C.base].t, f.ms, true)) + ' (' + nf(n) + ' candle ' + esc(f.nama) + '): ' + esc(P.sym) + ' ' + pct(ch.a, Math.max(1, d)) + ', ' + esc(sym) + ' ' + pct(ch.b, Math.max(1, d)) + '. Satu ' + esc(P.sym) + ' kini membeli ' + (+(Math.abs(ch.rel) * 100).toFixed(Math.max(1, d)) === 0 ? 'hampir sama banyak ' : nf(Math.abs(ch.rel) * 100, Math.max(1, d)) + '% ' + (ch.rel < 0 ? 'lebih sedikit ' : 'lebih banyak ')) + esc(sym) + ' dibanding awal rentang itu.'
            + (ks ? ' Dari ' + nf(ks.n) + ' candle yang dimuat: korelasi <b>' + nf(ks.corr, 2) + '</b>; tiap ' + esc(sym) + ' bergerak 1%, ' + esc(P.sym) + ' rata-rata bergerak ' + nf(Math.abs(ks.beta), 2) + '% ' + (ks.beta < 0 ? 'berlawanan arah' : 'searah') + '; gejolak ' + esc(P.sym) + ' ' + nf(ks.volRatio, 1) + '× ' + esc(sym) + '.' : ' Candle bersama belum cukup (kurang dari 30) untuk menghitung korelasi.'));
    });
    h += '<p class="small mute">Tiap garis mulai dari 0% di candle paling kiri yang tampil, jadi angkanya <b>berubah bila grafik digeser atau diperbesar</b>. Ini catatan apa yang sudah terjadi, bukan ramalan: korelasi dan beta berubah menurut masa. Untuk pegangan 5–10 tahun, pakai rentang 1 mgg. Sumber: candle ' + esc(C.ser.map((q) => bnOf(q.sym) + '/USDT').join(', ')) + ' Binance.</p>';
    setHtml('pc-read', h);
    if (C.base < 0) { setHtml('pc-table', ''); return; }
    const idx = []; for (let i = C.i1; i >= C.base && idx.length < 24; i--) idx.push(i);
    setHtml('pc-table', '<div style="overflow-x:auto"><table class="plain-table"><thead><tr><th scope="col">Waktu buka</th>' + C.ser.map((q) => '<th scope="col" class="r">' + esc(q.sym) + '</th>').join('') + '</tr></thead><tbody>'
        + idx.map((i) => '<tr><td class="num">' + esc(pcTime(rows[i].t, f.ms, true)) + '</td>' + C.ser.map((q) => '<td class="r num">' + (q.cl[i] > 0 ? pct(q.cl[i] / q.cl[C.base] - 1, 2) : '–') + '</td>').join('') + '</tr>').join('') + '</tbody></table><p class="small mute mt4">Perubahan sejak ' + esc(pcTime(rows[C.base].t, f.ms, true)) + '.</p></div>');
}
// Baris tombol pembanding + rapor kriteria "mapan"
function renderCmpBar() {
    const P = S.pc, L = cmpList(), on = cmpOn();
    if (P.st === 'none' || !L.length) { setHtml('pc-cmp', ''); return; }
    const btn = (b) => '<button type="button" class="tool" data-cmp="' + esc(b.sym) + '" aria-pressed="' + (on.indexOf(b.sym) >= 0 ? 'true' : 'false') + '" title="' + (b.fixed ? 'Patokan' : 'Lolos ' + b.chk.n + ' dari 4 kriteria mapan') + '"><i style="background:var(' + cmpVar(b.sym) + ')"></i>' + esc(b.sym) + '</button>';
    const fx = L.filter((b) => b.fixed), ex = L.filter((b) => !b.fixed), nm = { pulih: 'Pulih 2 kali dari jatuh ≥ 70%', besar: '10 besar dan volume ≥ US$500 juta', tenang: 'Gejolak ≤ 1,5× Bitcoin', utuh: 'Belum jatuh 90% dari puncak' };
    const cell = (r) => { const m = r.ok === null ? '? ' : r.ok ? '✓ ' : '✕ '; return '<td class="num">' + m + (r.k === 'pulih' ? (r.rec == null ? 'tidak ada riwayat' : nf(r.rec) + ' kali') : r.k === 'besar' ? (r.rank == null ? 'tidak ada data' : '#' + nf(r.rank) + ' • ' + big(r.vol)) : r.k === 'tenang' ? (r.x == null ? 'riwayat kurang' : nf(r.x, 2) + '× (±' + nf(r.v * 100) + '% setahun)') : (r.dd == null ? 'tidak ada data' : pct(r.dd, 0))) + '</td>'; };
    setHtml('pc-cmp', '<span class="small ink2 b">Bandingkan dengan</span>' + fx.map(btn).join('') + (ex.length ? '<span class="small mute">lolos kriteria mapan (satu saja):</span>' + ex.map(btn).join('') : '')
        + (on.length ? '<button type="button" class="tool" data-cmp="-">Kembali ke candle</button>' : '')
        + '<details style="flex:1 1 100%;min-width:0"><summary class="small">Kenapa koin-koin ini, dan apa arti "mapan"</summary><div class="small ink2 mt4"><p>"Mapan" di sini berarti <b>sudah terbukti bertahan</b>, bukan harganya tenang: Bitcoin sendiri bergejolak puluhan persen setahun. BTC dan ETH selalu tampil sebagai patokan. Koin lain tampil bila lolos sedikitnya ' + BENCH.PASS + ' dari 4 kriteria di bawah, dihitung ulang dari data yang baru ditarik.</p>'
        + '<div style="overflow-x:auto"><table class="plain-table"><thead><tr><th scope="col">Koin</th>' + ['pulih', 'besar', 'tenang', 'utuh'].map((k) => '<th scope="col">' + nm[k] + '</th>').join('') + '<th scope="col" class="r">Lolos</th></tr></thead><tbody>'
        + L.concat(coinOf(S.sel) && !L.some((b) => b.sym === S.sel) ? benchList(S.coins, (sym) => ({ mk: S.mk[sym], hist: S.hist[sym] })).filter((b) => b.sym === S.sel) : []).map((b) => '<tr><td class="b">' + esc(b.sym) + (b.fixed ? ' <span class="mute">patokan</span>' : '') + '</td>' + b.chk.rows.map(cell).join('') + '<td class="r num">' + b.chk.n + ' dari 4</td></tr>').join('') + '</tbody></table></div>'
        + '<p class="mute mt4">Empat kriteria ditetapkan sebelum hasilnya dilihat; batas lulus 3 dari 4 dipilih sesudahnya. Puncak dan jatuhnya dihitung dari penutupan mingguan di Binance. Gejolak hanya melihat 104 minggu terakhir, jadi lonjakan yang lebih tua dari itu keluar dari hitungan dan nilainya bisa berubah tajam dari satu minggu ke minggu berikutnya. Pembanding tambahan hanya satu sekaligus, supaya warna garis tetap bisa dibedakan oleh mata buta warna.</p></div></details>');
}
function renderPc() {
    if (!$('pc')) return;
    const pref = S.cfg.pc, c = coinOf(S.sel);
    setText('pc-sym', (c ? c.name + ' • ' : '') + bnOf(S.sel) + '/USDT');
    setHtml('pc-tf', TF.map((f) => '<button type="button" data-tf="' + f.k + '"' + (f.k === tfOf(pref.tf).k ? ' class="on" aria-pressed="true"' : ' aria-pressed="false"') + '>' + f.nama + '</button>').join(''));
    const tg = (k, on, label, sw) => '<button type="button" class="tool" data-pc="' + k + '" aria-pressed="' + (on ? 'true' : 'false') + '">' + (sw || '') + label + '</button>', banding = cmpOn().length > 0;
    setHtml('pc-tools', (banding ? '<span class="chip inf">Mode banding: % sejak candle paling kiri</span>' + tg('log', pref.log, 'Skala log')
        : '<div class="seg" role="group" aria-label="Bentuk grafik"><button type="button" data-pc="candle"' + (pref.tipe === 'candle' ? ' class="on"' : '') + '>Candle</button><button type="button" data-pc="garis"' + (pref.tipe === 'garis' ? ' class="on"' : '') + '>Garis</button></div>'
        + tg('ema', pref.ema, 'Rata-rata 20 / 50', '<i style="background:var(--s2)"></i><i style="background:var(--s3)"></i>') + tg('cone', pref.cone, 'Kerucut ramalan', '<i style="background:var(--s1);opacity:.5;height:9px"></i>') + tg('log', pref.log, 'Skala log'))
        + '<span class="grow"></span><button type="button" class="tool" data-pc="out" aria-label="Perkecil (lebih banyak candle)" title="Lebih banyak candle">−</button><button type="button" class="tool" data-pc="in" aria-label="Perbesar (lebih sedikit candle)" title="Lebih sedikit candle">+</button><button type="button" class="tool" data-pc="reset" title="Kembali ke candle terbaru">Terbaru</button>');
    renderCmpBar();
    $('pc').setAttribute('aria-label', banding ? 'Grafik garis: perubahan persen koin terpilih dan pembandingnya sejak candle paling kiri; angkanya ada di tabel di bawah grafik' : 'Grafik candle koin terpilih dengan volume dan kerucut ramalan; angka terakhir ada di tabel di bawah grafik');
    pcCmpKey = ''; pcStatus(); pcDraw(); renderPcRead();
}
// ---------- interaksi ----------
function pcAt(e) {
    const cv = $('pc'), g = pcGeo; if (!cv || !g) return null;
    const r = cv.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top;
    return { i: clamp(g.i0 + Math.floor((px - g.padL) / g.cw), g.i0, g.nAll - 1 + g.fut), py, px };
}
function pcZoom(factor) { const P = S.pc; P.n = clamp(Math.round(P.n * factor), 20, Math.max(20, P.rows.length)); pcDraw(); }
export function pcWire() {
    const cv = $('pc'); if (!cv) return;
    cv.addEventListener('pointerdown', (e) => { if (!pcGeo) return; pcDrag = { x: e.clientX, off: S.pc.off }; try { cv.setPointerCapture(e.pointerId); } catch (er) { /* penunjuk sudah lepas */ } });
    cv.addEventListener('pointermove', (e) => {
        if (!pcGeo) return;
        if (pcDrag && Math.abs(e.clientX - pcDrag.x) > 3) { S.pc.off = clamp(pcDrag.off + Math.round((e.clientX - pcDrag.x) / pcGeo.cw), 0, Math.max(0, S.pc.rows.length - 20)); S.pc.hover = null; cv.style.cursor = 'grabbing'; pcSoon(); return; }
        S.pc.hover = pcAt(e); pcSoon();
    });
    const end = () => { pcDrag = null; cv.style.cursor = ''; };
    cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
    cv.addEventListener('pointerleave', () => { if (!pcDrag) { S.pc.hover = null; pcSoon(); } });
    cv.addEventListener('wheel', (e) => { if (!e.ctrlKey && !e.metaKey) return; e.preventDefault(); pcZoom(e.deltaY > 0 ? 1.15 : 1 / 1.15); }, { passive: false });
    cv.addEventListener('keydown', (e) => {
        const P = S.pc, step = Math.max(1, Math.round(P.n / 10));
        if (e.key === 'ArrowLeft') P.off = clamp(P.off + step, 0, Math.max(0, P.rows.length - 20)); else if (e.key === 'ArrowRight') P.off = Math.max(0, P.off - step);
        else if (e.key === '+' || e.key === '=') { pcZoom(1 / 1.3); e.preventDefault(); return; } else if (e.key === '-') { pcZoom(1.3); e.preventDefault(); return; } else return;
        e.preventDefault(); pcDraw();
    });
    $('pc-tf').addEventListener('click', (e) => { const b = e.target.closest('[data-tf]'); if (!b) return; S.cfg.pc.tf = tfOf(b.getAttribute('data-tf')).k; S.pc.n = pcDefN(); saveCfg(); pcSync(); });
    const act = (e) => {
        const b = e.target.closest('[data-pc]'); if (!b) return;
        const k = b.getAttribute('data-pc'), pref = S.cfg.pc;
        if (k === 'candle' || k === 'garis') pref.tipe = k; else if (k === 'ema' || k === 'cone' || k === 'log') pref[k] = !pref[k];
        else if (k === 'in') { pcZoom(1 / 1.4); return; } else if (k === 'out') { pcZoom(1.4); return; } else if (k === 'reset') { S.pc.off = 0; S.pc.n = pcDefN(); } else if (k === 'ulang') { pcSync(true); return; }
        saveCfg(); renderPc();
    };
    $('pc-tools').addEventListener('click', act); $('pc-read').addEventListener('click', act);
    $('pc-cmp').addEventListener('click', (e) => { const b = e.target.closest('[data-cmp]'); if (!b) return; const k = b.getAttribute('data-cmp'); if (k === '-') S.cfg.pc.cmp = []; else cmpToggle(k); S.pc.hover = null; saveCfg(); cmpSync(); renderPc(); });
    pcWatch();
}
