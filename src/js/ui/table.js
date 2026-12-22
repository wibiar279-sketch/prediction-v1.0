import { esc, setHtml } from '../core/dom.js';
import { mny, mnyShort, nf, pct } from '../core/format.js';
import { S, dataOf } from '../core/state.js';
import { fin } from '../core/util.js';
import { relOf, vsBtc } from '../domain/relative.js';
import { ddOf } from '../domain/scoring.js';
import { chipOf, ratio } from './components.js';

const scoreCell = (t, cls) => t.max ? '<span style="white-space:nowrap"><span class="num b">' + nf(t.got) + '</span><span class="num mute">/' + nf(t.max) + '</span></span><div class="bar" aria-hidden="true"><span class="' + cls + '" style="width:' + Math.round(ratio(t) * 100) + '%"></span></div>' : '<span class="mute">–</span>';
export function renderTable(now, rows) {
    const list = rows.filter((x) => S.filter === 'semua' || (S.filter === 'lolos' ? x.A.status === 'lolos' : x.A.status === 'gugur'));
    setHtml('tbl', list.length ? list.map((x) => {
        const c = x.c, mk = S.mk[c.sym], dd = ddOf(dataOf(c.sym, now)), rl = relOf(c.sym), vb = vsBtc(rl), r3 = rl && rl.rel ? (fin(rl.rel[1]) ? rl.rel[1] : rl.rel[0]) : null;
        return '<tr class="coin' + (c.sym === S.sel ? ' sel' : '') + '" data-sym="' + esc(c.sym) + '">'
            + '<td><div class="name"><button type="button" class="symb" data-sym="' + esc(c.sym) + '" aria-label="Lihat rincian ' + esc(c.name) + '"' + (c.sym === S.sel ? ' aria-current="true"' : '') + '>' + esc(c.sym) + '</button>' + (S.bkt.indexOf(c.sym) >= 0 ? ' <span class="accent" title="Ada di keranjang rencana beli" aria-label="di keranjang">★</span>' : '') + ' ' + chipOf(x.A) + '</div><div class="small mute">' + esc(c.name) + (x.A.nWarn ? ' <span class="warn" style="white-space:nowrap" title="' + x.A.nWarn + ' peringatan">• ⚠\uFE0E ' + x.A.nWarn + '</span>' : '') + '</div></td>'
            + '<td class="r num hm">' + (mk ? mny(mk.price) + (mk.cap ? '<div class="small mute">' + mnyShort(mk.cap) + '</div>' : '') : '–') + '</td><td class="r num hm ' + (dd != null && dd <= -0.5 ? 'dn' : '') + '">' + (dd != null ? pct(dd, 0) : '–') + '</td>'
            + '<td>' + scoreCell(x.A.surv, 'bg-up') + '</td><td>' + scoreCell(x.A.up, 'bg-info') + '</td>'
            + '<td class="r" title="' + esc(vb.t) + '">' + (rl && rl.isBtc ? '<span class="mute small">patokan</span>' : fin(r3) ? '<span class="num b ' + (r3 >= 1 ? 'up' : 'dn') + '">' + nf(r3, 2) + '×</span><div class="small mute">' + (rl.rel && fin(rl.rel[1]) ? '3 th' : '1 th') + '</div>' : '<span class="mute">–</span>') + '</td></tr>';
    }).join('') : '<tr><td colspan="6" class="mute">Tidak ada koin di saringan ini.</td></tr>');
    document.querySelectorAll('#flt button').forEach((b) => b.classList.toggle('on', b.getAttribute('data-f') === S.filter));
}
