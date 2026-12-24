// ====================================================================
// GRAFIK GARIS KECIL (dipakai meja risiko dan lab) — satu sumbu, pita opsional, label langsung di ujung garis, garis silang + tooltip.
//  Warna datang dari token CSS; teks selalu memakai warna teks, bukan warna deret.
// ====================================================================
import { cssVar } from '../core/dom.js';
import { clamp } from '../core/util.js';
import { prepCanvas } from './canvas.js';

export const hexA = (hex, a) => { const m = /^#?([0-9a-f]{6})$/i.exec(String(hex).trim()); if (!m) return hex; const n = parseInt(m[1], 16); return 'rgba(' + (n >> 16) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')'; };
export // Warna teks yang terbaca di atas warna isi (hitam atau putih, menurut kecerahan isi)
const onColor = (hex) => { const m = /^#?([0-9a-f]{6})$/i.exec(String(hex).trim()); if (!m) return '#fff'; const n = parseInt(m[1], 16), f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(n >> 16) + 0.7152 * f((n >> 8) & 255) + 0.0722 * f(n & 255) > 0.3 ? '#111111' : '#ffffff'; };
export function niceTicks(lo, hi, n) {
    const span = hi - lo; if (!(span > 0)) return [lo];
    const raw = span / n, mag = Math.pow(10, Math.floor(Math.log10(raw))), f = raw / mag, step = (f < 1.5 ? 1 : f < 3 ? 2 : f < 7 ? 5 : 10) * mag, out = [];
    for (let v = Math.ceil(lo / step - 1e-9) * step; v <= hi + step * 1e-9; v += step) out.push(Math.abs(v) < step * 1e-9 ? 0 : v);
    return out;
}
// Tanda sumbu waktu untuk candle di bawah 1 hari. Langkahnya bulat (… 15 menit, 1 jam, 6 jam, 12 jam, 1 hari) menurut jam perangkat, bukan
//  "tiap sekian candle" (yang menghasilkan 02:00, 20:00, 14:00). Tanda jatuh di candle pertama tiap langkah, jadi candle yang hilang dan
//  zona waktu setengah jam tetap benar; candle pertama tiap hari ditandai `day` supaya tanggalnya yang ditulis.
//  rows: [{ t }], minMs: jarak waktu terkecil antar-tanda supaya labelnya tidak bertumpuk, off(t): selisih zona waktu dalam menit.
const T_STEPS = [1e3, 2e3, 5e3, 1e4, 15e3, 3e4, 6e4, 12e4, 3e5, 6e5, 9e5, 18e5, 36e5, 72e5, 108e5, 144e5, 216e5, 432e5, 864e5, 1728e5, 6048e5];
export function timeTicks(rows, i0, i1, minMs, off = (t) => new Date(t).getTimezoneOffset()) {
    const step = T_STEPS.find((s) => s >= minMs) || T_STEPS[T_STEPS.length - 1], loc = (t) => t - off(t) * 60000, out = [];
    for (let i = Math.max(i0, 1); i <= i1; i++) {
        const a = loc(rows[i - 1].t), b = loc(rows[i].t);
        if (Math.floor(a / step) !== Math.floor(b / step)) out.push({ i, day: Math.floor(a / 864e5) !== Math.floor(b / 864e5) });
    }
    return out;
}
// Tanda sumbu logaritma: 1 dan 3 tiap dekade; bila rentangnya sempit (kurang dari tiga tanda), dipakai langkah yang lebih rapat.
function logTicks(lo, hi) {
    const make = (ms) => { const out = []; for (let e = Math.floor(Math.log10(lo)); e <= Math.ceil(Math.log10(hi)); e++) ms.forEach((m) => { const v = m * Math.pow(10, e); if (v >= lo * 0.999 && v <= hi * 1.001) out.push(v); }); return out; };
    const wide = make([1, 3]); if (wide.length >= 3) return wide;
    const close = make([1, 1.5, 2, 3, 4, 5, 7]); return close.length >= 3 ? close : niceTicks(lo, hi, 4).filter((v) => v > 0);
}
// Tanda sumbu tegak beserta jarak ke tanda terdekatnya; penulis label memakai jarak itu untuk menentukan jumlah desimal.
export function axisTicks(lo, hi, log) {
    const v = log ? logTicks(lo, hi) : niceTicks(lo, hi, 4);
    return v.map((x, i) => ({ v: x, step: Math.min(i ? x - v[i - 1] : Infinity, i < v.length - 1 ? v[i + 1] - x : Infinity) }));
}
// o: { H, xs, series: [{ name, color, ys, dash, w, points }], bands: [{ lo, hi, color, alpha }], ends: [{ y, text }], ref (garis acuan mendatar),
//      logX, logY, xTicks: [{ x, text }], yFmt(v, jarak ke tanda terdekat), tip(i) → html, padR (diabaikan di kanvas sempit: label ujung masuk ke dalam) }
export function plotXY(cv, o) {
    const G = prepCanvas(cv, o.H || 260); if (!G) return;
    const ctx = G.ctx, W = G.W, H = G.H, ink2 = cssVar('--ink2'), mute = cssVar('--mute'), line = cssVar('--line'), axis = cssVar('--axis'), surf = cssVar('--canvas');
    const narrow = W < 520, padL = o.padL || 58, padR = narrow ? 14 : o.padR || 64, padT = narrow && !o.ends ? 32 : 12, padB = 26, pw = W - padL - padR, ph = H - padT - padB, n = o.xs.length;
    const tx = o.logX ? Math.log : (v) => v, ty = o.logY ? Math.log : (v) => v, ok = (v) => typeof v === 'number' && Number.isFinite(v) && (!o.logY || v > 0);
    let lo = Infinity, hi = -Infinity; const see = (v) => { if (ok(v)) { if (v < lo) lo = v; if (v > hi) hi = v; } };
    o.series.forEach((s) => s.ys.forEach(see)); (o.bands || []).forEach((b) => { b.lo.forEach(see); b.hi.forEach(see); }); if (o.ref != null) see(o.ref);
    if (!(hi > lo)) { hi = lo + 1; }
    const a = ty(lo), b = ty(hi), pad = (b - a) * 0.07, y0 = a - pad, y1 = b + pad, x0 = tx(o.xs[0]), x1 = tx(o.xs[n - 1]);
    const X = (i) => padL + (x1 > x0 ? (tx(o.xs[i]) - x0) / (x1 - x0) : 0.5) * pw, Y = (v) => padT + (y1 - ty(v)) / (y1 - y0) * ph;
    ctx.font = "11.5px 'DM Mono', monospace"; ctx.textBaseline = 'middle'; ctx.lineWidth = 1;
    // kisi + label sumbu tegak (kiri)
    axisTicks(lo, hi, o.logY).forEach(({ v, step }) => { const yy = Math.round(Y(v)) + 0.5; if (yy < padT - 1 || yy > padT + ph + 1) return; ctx.strokeStyle = line; ctx.beginPath(); ctx.moveTo(padL, yy); ctx.lineTo(padL + pw, yy); ctx.stroke(); ctx.fillStyle = mute; ctx.textAlign = 'right'; ctx.fillText(o.yFmt ? o.yFmt(v, Number.isFinite(step) ? step : undefined) : String(v), padL - 6, yy); });
    if (o.ref != null) { const yy = Math.round(Y(o.ref)) + 0.5; ctx.strokeStyle = axis; ctx.beginPath(); ctx.moveTo(padL, yy); ctx.lineTo(padL + pw, yy); ctx.stroke(); }
    { // Label sumbu x: yang pertama dan terakhir selalu tampil; yang di tengah dilewati bila menabrak tetangganya. Tiap label berdiri di tengah tandanya
        //  dan digeser ke dalam hanya bila akan keluar dari bidang gambar: rata kanan membuat "Des" tercetak di bawah data November.
        const tk = (o.xTicks || []).map((t, k, arr) => { const xx = padL + (x1 > x0 ? (tx(t.x) - x0) / (x1 - x0) : 0.5) * pw, tw = ctx.measureText(t.text).width, al = xx - tw / 2 < padL - 4 && k === 0 ? 'left' : xx + tw / 2 > W - 4 && k === arr.length - 1 ? 'right' : 'center'; ctx.strokeStyle = axis; ctx.beginPath(); ctx.moveTo(xx, padT + ph); ctx.lineTo(xx, padT + ph + 4); ctx.stroke(); return { t, xx, al, a: al === 'left' ? xx : al === 'right' ? xx - tw : xx - tw / 2, b: al === 'left' ? xx + tw : al === 'right' ? xx : xx + tw / 2 }; });
        const lastA = tk.length > 1 ? tk[tk.length - 1].a : Infinity; let edge = -Infinity;
        tk.forEach((q, k) => { const end = k === tk.length - 1; if (!end && k > 0 && (q.a < edge + 8 || q.b > lastA - 8)) return; if (end && q.a < edge + 8 && k > 0) return; ctx.fillStyle = mute; ctx.textAlign = q.al; ctx.fillText(q.t.text, q.xx, H - padB / 2 + 2); edge = q.b; });
    }
    (o.bands || []).forEach((bd) => { ctx.beginPath(); for (let i = 0; i < n; i++) { if (i) ctx.lineTo(X(i), Y(bd.hi[i])); else ctx.moveTo(X(i), Y(bd.hi[i])); } for (let i = n - 1; i >= 0; i--) ctx.lineTo(X(i), Y(bd.lo[i])); ctx.closePath(); ctx.fillStyle = hexA(bd.color, bd.alpha); ctx.fill(); });
    o.series.forEach((s) => {
        ctx.beginPath(); let on = false; for (let i = 0; i < n; i++) { if (!ok(s.ys[i])) { on = false; continue; } if (on) ctx.lineTo(X(i), Y(s.ys[i])); else { ctx.moveTo(X(i), Y(s.ys[i])); on = true; } }
        ctx.setLineDash(s.dash || []); ctx.strokeStyle = s.color; ctx.lineWidth = s.w || 2; ctx.lineJoin = 'round'; ctx.stroke(); ctx.setLineDash([]);
        if (s.points) for (let i = 0; i < n; i++) if (ok(s.ys[i])) { ctx.beginPath(); ctx.arc(X(i), Y(s.ys[i]), 4, 0, Math.PI * 2); ctx.fillStyle = s.color; ctx.fill(); ctx.strokeStyle = surf; ctx.lineWidth = 2; ctx.stroke(); }
    });
    // label langsung di ujung kanan (digeser supaya tidak bertumpuk)
    const ends = (o.ends || o.series.filter((s) => s.name).map((s) => { let i = n - 1; while (i > 0 && !ok(s.ys[i])) i--; return { y: s.ys[i], text: s.name }; })).filter((e) => ok(e.y)).map((e) => ({ py: Y(e.y), text: e.text })).sort((p, q) => p.py - q.py);
    for (let k = 1; k < ends.length; k++) if (ends[k].py - ends[k - 1].py < 13) ends[k].py = ends[k - 1].py + 13;
    ctx.font = "11.5px 'Plus Jakarta Sans', sans-serif"; ctx.fillStyle = ink2;
    // Layar sempit: tidak ada ruang untuk label di ujung kanan. Nama seri pindah ke baris legenda di atas bidang gambar;
    // label ujung buatan pemanggil (o.ends) dilewati karena pemanggilnya sudah menyediakan legenda HTML.
    if (narrow) { if (!o.ends) { let lx = padL; ctx.textAlign = 'left'; o.series.filter((q) => q.name).forEach((q) => { ctx.strokeStyle = q.color; ctx.lineWidth = 2; ctx.setLineDash(q.dash || []); ctx.beginPath(); ctx.moveTo(lx, 14); ctx.lineTo(lx + 14, 14); ctx.stroke(); ctx.setLineDash([]); ctx.fillStyle = ink2; ctx.fillText(q.name, lx + 19, 14); lx += 19 + ctx.measureText(q.name).width + 14; }); } }
    else { ctx.textAlign = 'left'; ends.forEach((e) => ctx.fillText(e.text, padL + pw + 7, clamp(e.py, padT + 6, padT + ph))); }
    // garis silang
    const hi_ = cv.__hi;
    if (hi_ != null && hi_ >= 0 && hi_ < n) { const xx = Math.round(X(hi_)) + 0.5; ctx.setLineDash([3, 3]); ctx.strokeStyle = mute; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(xx, padT); ctx.lineTo(xx, padT + ph); ctx.stroke(); ctx.setLineDash([]); o.series.forEach((s) => { if (!ok(s.ys[hi_])) return; ctx.beginPath(); ctx.arc(xx, Y(s.ys[hi_]), 4.5, 0, Math.PI * 2); ctx.fillStyle = s.color; ctx.fill(); ctx.strokeStyle = surf; ctx.lineWidth = 2; ctx.stroke(); }); }
    cv.__plot = { o, X, n, W };
    if (!cv.__wired) {
        cv.__wired = true;
        const tipEl = () => cv.parentNode && cv.parentNode.querySelector('.tip');
        const move = (e) => {
            const P = cv.__plot; if (!P) return;
            const r = cv.getBoundingClientRect(), px = e.clientX - r.left; let best = 0, bd = Infinity;
            for (let i = 0; i < P.n; i++) { const d = Math.abs(P.X(i) - px); if (d < bd) { bd = d; best = i; } }
            if (cv.__hi !== best) { cv.__hi = best; plotXY(cv, P.o); }
            const t = tipEl(); if (t && P.o.tip) { t.innerHTML = P.o.tip(best); t.style.display = 'block'; const tw = t.offsetWidth, xx = P.X(best); t.style.left = clamp(xx + 12 + tw > P.W ? xx - tw - 12 : xx + 12, 0, Math.max(0, P.W - tw)) + 'px'; t.style.top = '8px'; }
        };
        cv.addEventListener('pointermove', move); cv.addEventListener('pointerdown', move);
        const hide = () => { if (cv.__hi == null) return; cv.__hi = null; const t = tipEl(); if (t) t.style.display = 'none'; if (cv.__plot && cv.isConnected) plotXY(cv, cv.__plot.o); };
        // Di layar sentuh "pointerleave" datang begitu jari diangkat: angkanya dibiarkan sampai pengguna menggulir (pointercancel) atau mengetuk tempat lain.
        cv.addEventListener('pointerleave', (e) => { if (e.pointerType !== 'touch') hide(); }); cv.addEventListener('pointercancel', hide);
        const outside = (e) => { if (!cv.isConnected) document.removeEventListener('pointerdown', outside); else if (e.target !== cv) hide(); }; document.addEventListener('pointerdown', outside);
    }
}
