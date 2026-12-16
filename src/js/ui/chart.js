import { $, cssVar, esc, setText } from '../core/dom.js';
import { BLN, blnTh, curIdr, mny, mnyAxis, nfS, pct, tgl } from '../core/format.js';
import { S, fxRate } from '../core/state.js';
import { clamp, fin } from '../core/util.js';
import { histKs, refKs, rollCorr } from '../domain/relative.js';
import { ddSeries } from '../domain/scoring.js';
import { wkOf } from '../domain/stats.js';
import { onColor } from './plot.js';

// ---------- grafik harga: garis harga + garis harga sekarang, lalu panel bawah (dibanding Bitcoin / korelasi bergulir / jarak dari puncak) ----------
export let chartGeo = null, chartHover = -1;
export const chartHoverReset = () => { chartHover = -1; };
function chartView(sym) {
    const h = S.hist[sym];
    if (!h || !h.ks || h.ks.length < 3) return null;
    const fx = curIdr() ? fxRate() : 1, t = h.ks.map((k) => k[0]), c = h.ks.map((k) => k[1] * fx), n = S.cfg.range === '1y' ? 53 : S.cfg.range === '3y' ? 157 : c.length, i0 = Math.max(0, c.length - n);
    return { t, c, i0, n: c.length - i0 };
}
const axDate = (t) => { const d = new Date(t); return BLN[d.getUTCMonth()] + " '" + String(d.getUTCFullYear()).slice(2); };
export function prepCanvas(cv, H) {
    const W = cv.clientWidth || 600, dpr = Math.min(2, window.devicePixelRatio || 1), ctx = cv.getContext('2d');
    if (!ctx) return null;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); cv.style.height = H + 'px'; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    return { ctx, W, H };
}
export function drawChart(sym) {
    const cv = $('chart'), v = chartView(sym);
    if (!cv || !v) return;
    const P = prepCanvas(cv, window.innerWidth < 640 ? 240 : 300); if (!P) return;
    const ctx = P.ctx, W = P.W, H = P.H, pl = 8, pr = 72, pt = 14, pb = 22, log = S.cfg.log, acc = cssVar('--accent'), line = cssVar('--line'), mute = cssVar('--mute');
    let lo = Infinity, hi = 0;
    for (let i = v.i0; i < v.c.length; i++) { const q = v.c[i]; if (q > 0) { if (q < lo) lo = q; if (q > hi) hi = q; } }
    const f = (q) => (log ? Math.log(q) : q), a0 = f(lo), a1 = f(hi), padv = (a1 - a0) * 0.06 || 1, y0 = a0 - padv, y1 = a1 + padv;
    const x = (i) => pl + (i - v.i0) / Math.max(1, v.n - 1) * (W - pl - pr), y = (q) => pt + (y1 - f(q)) / (y1 - y0) * (H - pt - pb), inv = (yy) => { const a = y1 - (yy - pt) / (H - pt - pb) * (y1 - y0); return log ? Math.exp(a) : a; };
    chartGeo = { sym, v, x, pl, pr, W, H };
    const last = v.c[v.c.length - 1];
    ctx.font = "12px 'DM Mono', monospace"; ctx.textBaseline = 'middle'; ctx.textAlign = 'left'; ctx.lineWidth = 1;
    for (let i = 0; i <= 4; i++) { const yy = pt + (H - pt - pb) * i / 4, q = inv(yy); ctx.strokeStyle = line; ctx.beginPath(); ctx.moveTo(pl, yy); ctx.lineTo(W - pr, yy); ctx.stroke(); if (q > 0 && Math.abs(yy - y(last)) > 13) { ctx.fillStyle = mute; ctx.fillText(mnyAxis(curIdr() ? q / fxRate() : q), W - pr + 6, yy); } }
    // luas di bawah garis harga
    const grd = ctx.createLinearGradient(0, pt, 0, H - pb); grd.addColorStop(0, acc + '33'); grd.addColorStop(1, acc + '05');
    ctx.beginPath(); for (let i = v.i0; i < v.c.length; i++) { if (i === v.i0) ctx.moveTo(x(i), y(v.c[i])); else ctx.lineTo(x(i), y(v.c[i])); }
    ctx.lineTo(x(v.c.length - 1), H - pb); ctx.lineTo(x(v.i0), H - pb); ctx.closePath(); ctx.fillStyle = grd; ctx.fill();
    const pathOf = (arr, col, w, dash) => { ctx.setLineDash(dash || []); ctx.beginPath(); let on = false; for (let i = v.i0; i < arr.length; i++) { if (arr[i] == null || !(arr[i] > 0)) { on = false; continue; } if (on) ctx.lineTo(x(i), y(arr[i])); else { ctx.moveTo(x(i), y(arr[i])); on = true; } } ctx.strokeStyle = col; ctx.lineWidth = w; ctx.lineJoin = 'round'; ctx.stroke(); ctx.setLineDash([]); };
    pathOf(v.c, acc, 2.2);
    // garis putus-putus harga sekarang + labelnya
    ctx.setLineDash([5, 4]); ctx.strokeStyle = acc; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(pl, y(last)); ctx.lineTo(W - pr, y(last)); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = acc; const ly = clamp(y(last), pt + 10, H - pb - 10); ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(W - pr + 2, ly - 10, pr - 4, 20, 6); else ctx.rect(W - pr + 2, ly - 10, pr - 4, 20); ctx.fill();
    ctx.fillStyle = onColor(acc); ctx.font = "500 12px 'DM Mono', monospace"; ctx.fillText(mnyAxis(curIdr() ? last / fxRate() : last), W - pr + 7, ly);
    // titik puncak di rentang ini
    let pk = v.i0; for (let i = v.i0; i < v.c.length; i++) if (v.c[i] > v.c[pk]) pk = i;
    ctx.beginPath(); ctx.arc(x(pk), y(v.c[pk]), 3.5, 0, Math.PI * 2); ctx.fillStyle = cssVar('--canvas'); ctx.fill(); ctx.strokeStyle = acc; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = mute; ctx.font = "12px 'DM Mono', monospace"; ctx.textBaseline = 'alphabetic';
    const nt = W < 460 ? 2 : 4;                                 // layar sempit: tiga label tanggal saja supaya tidak bertumpuk
    for (let k = 0; k <= nt; k++) { const i = v.i0 + Math.round((v.n - 1) * k / nt); ctx.textAlign = k === 0 ? 'left' : k === nt ? 'right' : 'center'; ctx.fillText(axDate(v.t[i]), clamp(x(i), pl, W - pr), H - 6); }
    if (chartHover >= v.i0 && chartHover < v.c.length) { const hx = x(chartHover); ctx.strokeStyle = mute; ctx.lineWidth = 1; ctx.setLineDash([3, 3]); ctx.beginPath(); ctx.moveTo(hx, pt); ctx.lineTo(hx, H - pb); ctx.stroke(); ctx.setLineDash([]); ctx.beginPath(); ctx.arc(hx, y(v.c[chartHover]), 4, 0, Math.PI * 2); ctx.fillStyle = acc; ctx.fill(); ctx.strokeStyle = cssVar('--canvas'); ctx.lineWidth = 2; ctx.stroke(); }
    const pkAll = v.c.slice(v.i0).reduce((m, q) => Math.max(m, q), 0), loAll = v.c.slice(v.i0).reduce((m, q) => Math.min(m, q), Infinity), un = (q) => (curIdr() ? q / fxRate() : q);
    setText('chart-range', 'Sejak ' + blnTh(v.t[v.i0]) + ' • tertinggi ' + mny(un(pkAll)) + ' • terendah ' + mny(un(loAll)) + ' • sekarang ' + pct(last / pkAll - 1, 0) + ' dari tertinggi di rentang ini • candle mingguan Binance' + (log ? ' • skala logaritma (jarak tegak yang sama = kelipatan yang sama)' : ''));
    drawSub(sym, v);
}
function drawSub(sym, v) {
    const cv = $('sub'); if (!cv) return;
    const P = prepCanvas(cv, S.cfg.sub === 'kor' ? 132 : 104); if (!P) return;
    const ctx = P.ctx, W = P.W, H = P.H, pl = 8, pr = 72, pt = 8, pb = 8, acc = cssVar('--accent'), mute = cssVar('--mute'), up = cssVar('--up'), dn = cssVar('--dn'), mode = S.cfg.sub;
    const x = (i) => pl + (i - v.i0) / Math.max(1, v.n - 1) * (W - pl - pr), un = (q) => (curIdr() ? q / fxRate() : q);
    let arr, lo, hi, val = '', note = '';
    if (mode === 'dd') { arr = ddSeries(v.c).map((q) => q * 100); lo = Math.min.apply(null, arr.slice(v.i0)) - 4; hi = 2; val = pct(arr[arr.length - 1] / 100, 0); note = 'Jarak dari puncak: seberapa jauh harga di bawah harga tertingginya sampai saat itu. Makin dalam lembahnya, makin berat ujian yang pernah dilewati.'; }
    else if (mode === 'kor') {
        // korelasi bergulir 52 minggu: koin ini dengan Bitcoin (untuk Bitcoin sendiri: dengan emas)
        const isB = sym === 'BTC', other = isB ? refKs('gold') : histKs('BTC'), mine = histKs(sym), rc = other && mine ? rollCorr(other, mine, 52) : [], m = {};
        rc.forEach((k) => { m[wkOf(k[0])] = k[1]; });
        arr = v.t.map((t) => (fin(m[wkOf(t)]) ? m[wkOf(t)] : null)); lo = -1; hi = 1;
        const vis = arr.slice(v.i0).filter((q) => q != null);
        if (!vis.length) { arr = null; note = 'Butuh sedikitnya setahun riwayat bersama ' + (isB ? 'emas (PAXG)' : 'Bitcoin') + ' untuk menghitung korelasi bergulir.'; }
        else { val = nfS(vis[vis.length - 1], 2); note = 'Korelasi bergulir 52 minggu dengan ' + (isB ? 'emas' : 'Bitcoin') + ' (dari imbal hasil mingguan). +1 = selalu searah, 0 = tidak berhubungan, −1 = selalu berlawanan. Perhatikan garisnya berubah-ubah: satu angka korelasi tidak pernah menceritakan semuanya.' + (isB ? '' : ' Tertinggi di rentang ini ' + nfS(Math.max.apply(null, vis), 2) + ', terendah ' + nfS(Math.min.apply(null, vis), 2) + '.'); }
    } else {
        // dibanding Bitcoin (untuk Bitcoin sendiri: dibanding emas), awal rentang = 100
        const isB = sym === 'BTC', b = isB ? refKs('gold') : histKs('BTC'), bm = {}; if (b) b.forEach((k) => { bm[wkOf(k[0])] = k[1]; });   // dicocokkan per minggu
        arr = v.t.map((t, i) => (bm[wkOf(t)] ? un(v.c[i]) / bm[wkOf(t)] : null)); const base = arr.slice(v.i0).find((q) => q != null);
        arr = arr.map((q) => (q != null && base ? q / base * 100 : null));
        const vis = arr.slice(v.i0).filter((q) => q != null);
        if (!vis.length) { arr = null; note = isB ? 'Harga emas (PAXG) belum tersedia.' : 'Riwayat harga Bitcoin belum tersedia.'; }
        else { lo = Math.min.apply(null, vis) * 0.94; hi = Math.max.apply(null, vis) * 1.06; const lastV = vis[vis.length - 1]; val = pct(lastV / 100 - 1, 0); note = isB ? 'Bitcoin diukur dalam emas sejak awal rentang (awal = 100; emas dari PAXG, tersedia sejak Agustus 2020). Di atas 100 berarti Bitcoin menang dari emas pada rentang itu.' : 'Dibanding Bitcoin sejak awal rentang (awal = 100). Di atas 100 berarti lebih baik daripada sekadar memegang Bitcoin; kebanyakan koin kalah dari Bitcoin dalam jangka panjang.'; }
    }
    setText('sub-val', val); setText('sub-note', note);
    if (!arr) return;
    const y = (q) => pt + (hi - q) / (hi - lo) * (H - pt - pb);
    ctx.font = "12px 'DM Mono', monospace"; ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
    const hl = (q, col, lab) => { ctx.setLineDash([4, 4]); ctx.strokeStyle = col; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(pl, y(q)); ctx.lineTo(W - pr, y(q)); ctx.stroke(); ctx.setLineDash([]); ctx.fillStyle = mute; ctx.fillText(lab, W - pr + 6, y(q)); };
    if (mode === 'kor') { hl(0, mute, '0'); hl(0.5, up, '+0,5'); hl(-0.5, dn, '−0,5'); } else if (mode === 'dd') { hl(0, mute, '0%'); hl(-50, mute, '−50%'); if (lo < -85) hl(-80, mute, '−80%'); } else hl(100, mute, '100');
    ctx.beginPath(); let on = false, firstI = -1, lastI = -1;
    for (let i = v.i0; i < arr.length; i++) { if (arr[i] == null) { on = false; continue; } if (on) ctx.lineTo(x(i), y(arr[i])); else { ctx.moveTo(x(i), y(arr[i])); on = true; if (firstI < 0) firstI = i; } lastI = i; }
    ctx.strokeStyle = mode === 'dd' ? dn : acc; ctx.lineWidth = 1.8; ctx.lineJoin = 'round'; ctx.stroke();
    if (mode === 'dd' && firstI >= 0) { ctx.lineTo(x(lastI), y(0)); ctx.lineTo(x(firstI), y(0)); ctx.closePath(); ctx.fillStyle = dn + '22'; ctx.fill(); }
    if (chartHover >= v.i0 && chartHover < arr.length) { ctx.strokeStyle = mute; ctx.lineWidth = 1; ctx.setLineDash([3, 3]); ctx.beginPath(); ctx.moveTo(x(chartHover), pt); ctx.lineTo(x(chartHover), H - pb); ctx.stroke(); ctx.setLineDash([]); }
}
export function chartMove(ev) {
    const g = chartGeo, cv = $('chart'), tip = $('chart-tip');
    if (!g || !cv || !tip) return;
    if (!ev) { if (chartHover !== -1) { chartHover = -1; drawChart(g.sym); } tip.style.display = 'none'; return; }
    const rc = cv.getBoundingClientRect(), mx = ev.clientX - rc.left, v = g.v, i = clamp(Math.round(v.i0 + (mx - g.pl) / Math.max(1, g.W - g.pl - g.pr) * (v.n - 1)), v.i0, v.c.length - 1);
    if (i !== chartHover) { chartHover = i; drawChart(g.sym); }
    const un = (q) => (curIdr() ? q / fxRate() : q), pk = v.c.slice(0, i + 1).reduce((m, q) => Math.max(m, q), 0);
    tip.innerHTML = '<b>' + esc(tgl(v.t[i])) + '</b><br>harga ' + esc(mny(un(v.c[i]))) + '<br>' + esc(pct(v.c[i] / pk - 1, 0)) + ' dari puncak saat itu';
    tip.style.display = 'block';
    const tw = tip.offsetWidth || 170, px = g.x(i);
    tip.style.left = clamp(px + 12 + tw > g.W - g.pr ? px - tw - 12 : px + 12, 4, g.W - tw - 4) + 'px'; tip.style.top = '10px';
}
