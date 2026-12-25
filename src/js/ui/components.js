import { nf } from '../core/format.js';
import { renderAll } from './sections.js';

export const EV = { kuat: 'bukti kuat', sedang: 'bukti sedang', lemah: 'bukti lemah', opini: 'pendapat' };
export const chipOf = (A) => A.status === 'gugur' ? '<span class="chip no">✕ Gugur</span>' : A.status === 'data' ? '<span class="chip wait">Data kurang</span>' : '<span class="chip ok">✓ Lolos</span>';
export const ratio = (t) => (t.max ? t.got / t.max : 0);
let renderT = 0;
export function renderSoon() { if (renderT) return; renderT = setTimeout(() => { renderT = 0; renderAll(); }, 250); }

// ---------- komponen kecil ----------
// Skor sebagai batang berlabel (v2.4, menggantikan lingkar): panjang = poin yang didapat dibanding poin yang datanya tersedia
export const mini = (label, t, cls) => '<div class="mini"><span>' + label + '</span><span class="num b">' + (t.max ? nf(t.got) + '<span class="mute">/' + nf(t.max) + '</span>' : '–') + '</span></div><div class="bar" aria-hidden="true"><span class="' + cls + '" style="width:' + Math.round(ratio(t) * 100) + '%"></span></div>';
// Garis kecil harga dua tahun terakhir (skala logaritma)
export function spark(h) {
    if (!h || !h.ks || h.ks.length < 8) return '<div class="spark mt8 small mute">riwayat harga belum cukup</div>';
    const a = h.ks.slice(-104).map((k) => Math.log(k[1])), lo = Math.min.apply(null, a), sp = Math.max.apply(null, a) - lo || 1;
    const pts = a.map((v, i) => (i / (a.length - 1) * 200).toFixed(1) + ',' + (35 - (v - lo) / sp * 32).toFixed(1)).join(' ');
    return '<svg class="spark mt8" viewBox="0 0 200 38" preserveAspectRatio="none" aria-hidden="true"><polygon points="0,38 ' + pts + ' 200,38" style="fill:var(--accent);opacity:.09"/><polyline points="' + pts + '" fill="none" style="stroke:var(--accent)" stroke-width="1.8" stroke-linejoin="round" vector-effect="non-scaling-stroke"/></svg>';
}
