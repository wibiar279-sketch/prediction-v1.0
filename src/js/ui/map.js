import { $, cssVar, esc, setText } from '../core/dom.js';
import { mnyBig, nf } from '../core/format.js';
import { S, coinOf } from '../core/state.js';
import { clamp } from '../core/util.js';

// ---------- peta koin: daya tahan (mendatar) × ruang naik (tegak), besar lingkaran = nilai pasar ----------
export let mapPts = [], mapHover = '';
export const setMapHover = (k) => { mapHover = k; };
export function drawMap(rows) {
    const cv = $('map'); if (!cv) return;
    const W = cv.clientWidth || 520, H = window.innerWidth < 640 ? 270 : 320, dpr = Math.min(2, window.devicePixelRatio || 1), ctx = cv.getContext('2d');
    if (!ctx) return;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); cv.style.height = H + 'px'; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    const pl = 46, pr = 14, pt = 14, pb = 30, x = (v) => pl + v / 50 * (W - pl - pr), y = (v) => H - pb - v / 50 * (H - pt - pb);
    const acc = cssVar('--accent'), dn = cssVar('--dn'), line = cssVar('--line'), mute = cssVar('--mute'), ink = cssVar('--ink'), soft = cssVar('--soft');
    ctx.fillStyle = soft; ctx.fillRect(x(25), pt, x(50) - x(25), y(25) - pt);                       // kuadran kanan-atas: yang dicari
    ctx.strokeStyle = line; ctx.lineWidth = 1; ctx.font = "12px 'DM Mono', monospace"; ctx.fillStyle = mute; ctx.textBaseline = 'middle';
    for (let v = 0; v <= 50; v += 10) { ctx.beginPath(); ctx.moveTo(x(v), pt); ctx.lineTo(x(v), H - pb); ctx.stroke(); ctx.beginPath(); ctx.moveTo(pl, y(v)); ctx.lineTo(W - pr, y(v)); ctx.stroke(); ctx.textAlign = 'center'; ctx.fillText(String(v), x(v), H - pb + 10); ctx.textAlign = 'right'; ctx.fillText(String(v), pl - 6, y(v)); }
    ctx.font = "600 12px 'Plus Jakarta Sans', sans-serif"; ctx.textAlign = 'right'; ctx.fillText('daya tahan →', W - pr, H - 6);
    ctx.save(); ctx.translate(11, (pt + H - pb) / 2); ctx.rotate(-Math.PI / 2); ctx.textAlign = 'center'; ctx.fillText('ruang naik →', 0, 0); ctx.restore();
    const nar = W < 460, qd = nar ? ['yang dicari', 'rawan mati', 'lemah', 'tahan, sempit'] : ['bertahan dan masih punya ruang', 'ruang lebar, rawan mati', 'lemah di keduanya', 'bertahan, ruang sempit'];   // layar sempit: keterangan pendek supaya tidak bertumpuk
    ctx.textAlign = 'right'; ctx.fillStyle = acc; ctx.fillText(qd[0], W - pr - 6, pt + 10);
    ctx.fillStyle = mute; ctx.textAlign = 'left'; ctx.fillText(qd[1], pl + 6, pt + 10); ctx.fillText(qd[2], pl + 6, H - pb - 10); ctx.textAlign = 'right'; ctx.fillText(qd[3], W - pr - 6, H - pb - 10);
    // Koin yang datanya kurang tidak punya tempat di peta, jadi tidak digambar; yang data fee atau data pasarnya belum masuk digambar putus-putus karena tempatnya masih bisa bergeser
    const ada = rows.filter((r) => r.A.status !== 'data' && (r.A.surv.max || r.A.up.max)), kurang = rows.length - ada.length;
    setText('map-kurang', kurang ? nf(kurang) + ' koin tidak digambar: data kurang.' : '');
    mapPts = ada.map((r) => { const cap = S.mk[r.c.sym] && S.mk[r.c.sym].cap; return { sym: r.c.sym, st: r.A.status === 'lolos' && !(S.fees[r.c.sym] && S.mk[r.c.sym]) ? 'tunggu' : r.A.status, x: x(r.A.surv.got), y: y(r.A.up.got), r: cap ? clamp(4 + 2.6 * Math.log10(cap / 1e8), 5, 17) : 5, s: r.A.surv.got, u: r.A.up.got }; }).sort((a, b) => b.r - a.r);
    const boxes = [];
    mapPts.forEach((p) => {
        const selP = p.sym === S.sel, hov = p.sym === mapHover;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        if (p.st === 'gugur') { ctx.fillStyle = cssVar('--canvas'); ctx.fill(); ctx.strokeStyle = dn; ctx.lineWidth = 1.8; ctx.stroke(); }
        else if (p.st === 'tunggu') { ctx.fillStyle = cssVar('--canvas'); ctx.fill(); ctx.setLineDash([3, 2.5]); ctx.strokeStyle = acc; ctx.lineWidth = 1.8; ctx.stroke(); ctx.setLineDash([]); }
        else { ctx.globalAlpha = selP || hov ? 0.95 : 0.6; ctx.fillStyle = acc; ctx.fill(); ctx.globalAlpha = 1; ctx.strokeStyle = cssVar('--canvas'); ctx.lineWidth = 2; ctx.stroke(); }
        if (selP || hov) { ctx.beginPath(); ctx.arc(p.x, p.y, p.r + 3.5, 0, Math.PI * 2); ctx.strokeStyle = ink; ctx.lineWidth = 1.6; ctx.stroke(); }
    });
    $('map-tunggu').hidden = !mapPts.some((p) => p.st === 'tunggu');
    ctx.font = "600 12px 'Plus Jakarta Sans', sans-serif"; ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
    // nama: yang terpilih dulu, lalu yang besar; dicoba di kanan, kiri, atas, bawah, dan dilewati bila semuanya menabrak nama atau lingkaran lain
    const hit = (b, p) => boxes.some((q) => !(b[2] < q[0] || b[0] > q[2] || b[3] < q[1] || b[1] > q[3])) || mapPts.some((o) => o !== p && Math.hypot(o.x - clamp(o.x, b[0], b[2]), o.y - clamp(o.y, b[1], b[3])) < o.r);
    mapPts.slice().sort((a, b) => (b.sym === S.sel) - (a.sym === S.sel) || b.r - a.r).forEach((p) => {
        const w = ctx.measureText(p.sym).width, g = p.r + (p.sym === S.sel ? 7 : 4);
        const at = [[p.x + g, p.y], [p.x - g - w, p.y], [p.x - w / 2, p.y - g - 6], [p.x - w / 2, p.y + g + 6]].filter((q) => q[0] >= pl && q[0] + w < W - pr && q[1] > pt + 6 && q[1] < H - pb - 6).map((q) => ({ x: q[0], y: q[1], b: [q[0] - 1, q[1] - 7, q[0] + w + 1, q[1] + 7] }));
        const t = at.find((q) => !hit(q.b, p)) || (p.sym === S.sel ? at[0] : null);
        if (t) { boxes.push(t.b); ctx.fillStyle = p.st === 'gugur' ? dn : ink; ctx.fillText(p.sym, t.x, t.y); }
    });
}
export function mapAt(ev) {
    const cv = $('map'), rc = cv.getBoundingClientRect(), mx = ev.clientX - rc.left, my = ev.clientY - rc.top;
    let best = null, bd = 1e9;
    mapPts.forEach((p) => { const d = Math.hypot(p.x - mx, p.y - my) - p.r; if (d < bd) { bd = d; best = p; } });
    return bd <= 8 ? best : null;
}
export function mapTip(p) {
    const tip = $('map-tip'), cv = $('map');
    if (!p) { tip.style.display = 'none'; return; }
    const c = coinOf(p.sym), mk = S.mk[p.sym];
    tip.innerHTML = '<b>' + esc(c ? c.name : p.sym) + '</b> (' + esc(p.sym) + ')' + (p.st === 'gugur' ? ' • gugur saringan' : p.st === 'tunggu' ? (mk ? ' • data fee belum masuk' : ' • data pasar belum masuk') : '') + '<br>daya tahan ' + nf(p.s) + ' • ruang naik ' + nf(p.u) + (mk && mk.cap ? '<br>nilai pasar ' + esc(mnyBig(mk.cap)) : '');
    tip.style.display = 'block';
    const tw = tip.offsetWidth || 160;
    tip.style.left = clamp(p.x - tw / 2, 4, (cv.clientWidth || 400) - tw - 4) + 'px'; tip.style.top = Math.max(4, p.y - p.r - 66) + 'px';
}
