import { NOTE_HEADS } from '../ai/prompts.js';
import { aiWaitTxt, okErr } from '../ai/status.js';
import { esc, hostOf, safeUrl } from '../core/dom.js';
import { nf } from '../core/format.js';
import { S } from '../core/state.js';
import { clamp, str } from '../core/util.js';
import { renderAll } from './sections.js';

// ====================================================================
// TAMPILAN — bahasa rupa yang sama dengan Crypto Pulse (d15). Semua teks dari data luar (nama, jawaban AI, alamat sumber)
// melewati esc() sebelum masuk ke halaman. Grafik digambar di kanvas; warna dibaca dari tema yang aktif.
// ====================================================================
export const dataOf = (sym, now) => ({ mk: S.mk[sym] || null, hist: S.hist[sym] || null, fees: S.fees[sym] || null, stab: S.stab[sym] || null, gh: S.gh[sym] || null, man: S.man[sym] || null, btc: S.hist.BTC || null, now });
export const EV = { kuat: 'bukti kuat', sedang: 'bukti sedang', lemah: 'bukti lemah', opini: 'pendapat' };
export const chipOf = (A) => A.status === 'gugur' ? '<span class="chip no">✕ Gugur</span>' : A.status === 'data' ? '<span class="chip wait">Data kurang</span>' : '<span class="chip ok">✓ Lolos</span>';
export const link = (u, t) => { const s = safeUrl(u); return s ? '<a href="' + esc(s) + '" target="_blank" rel="noopener noreferrer">' + esc(t || hostOf(s)) + '</a>' : esc(t || ''); };
export const ratio = (t) => (t.max ? t.got / t.max : 0);
let renderT = 0;
export function renderSoon() { if (renderT) return; renderT = setTimeout(() => { renderT = 0; renderAll(); }, 250); }

// ---------- komponen kecil ----------
// Skor sebagai batang berlabel (v2.4, menggantikan lingkar): panjang = poin yang didapat dibanding poin yang datanya tersedia
export const mini = (label, t, cls) => '<div class="mini"><span>' + label + '</span><span class="num b">' + (t.max ? nf(t.got) + '<span class="mute">/' + nf(t.max) + '</span>' : '–') + '</span></div><div class="bar" aria-hidden="true"><span class="' + cls + '" style="width:' + Math.round(ratio(t) * 100) + '%"></span></div>';
// Kotak galat AI: selalu tiga baris — apa yang terjadi, biaya, yang bisa dilakukan. (Catatan lama berupa satu kalimat tetap ditampilkan.)
export const errBox = (x) => (!x ? '' : okErr(x) ? '<div class="err" role="alert"><div><b>Apa yang terjadi</b><span>' + esc(x.a) + '</span></div><div><b>Ada biaya?</b><span>' + esc(x.u) + '</span></div><div><b>Yang bisa dilakukan</b><span>' + esc(x.l) + '</span></div></div>' : '<div class="err" role="alert">AI gagal: ' + esc(String(x)) + '</div>');
export const waitBox = () => '<div class="waitbox mt8"><span class="dot spin" aria-hidden="true"></span><span data-wait class="grow">' + esc(aiWaitTxt()) + '</span><button type="button" data-ai-stop class="btn">Hentikan</button></div><p class="small mute mt4">Bisa 1–3 menit. Halaman tetap bisa dipakai; jangan tutup tab ini sampai selesai.</p>';
// Isian kunci tepat di tempat AI dipakai (v2.4): tidak perlu mencari kartu Pengaturan di bawah halaman.
export const keyBox = (id) => '<div class="ai-box mt8"><p class="b ai">Pasang kunci Claude API dulu</p><p class="small ink2 mt4">Kunci dibuat di Claude Console (platform.claude.com, menu API Keys). Biaya tiap panggilan ditagih Anthropic ke akun Anda, bukan lewat halaman ini. Tanpa kunci, semua bagian lain halaman ini tetap jalan.</p>'
    + '<label class="mt8">Kunci API<input id="' + id + '" data-key-in type="password" autocomplete="new-password" spellcheck="false" placeholder="tempel kunci di sini (sk-ant-…)"></label>'
    + '<label class="chk mt8"><input id="' + id + '-keep" type="checkbox"><span>Simpan di browser ini (tanpa sandi; jangan di komputer bersama). Bila tidak dicentang, kunci hilang saat tab ditutup.</span></label>'
    + '<div class="row wrapf mt8"><button type="button" data-key-save="' + id + '" class="btn ai-main">Pasang kunci</button><button type="button" data-set-open class="btn">Pengaturan AI lengkap</button><span class="small warn" data-key-note></span></div></div>';
// Catatan AI (teks biasa): judul bagian ditebalkan, baris "- " dijadikan butir, penanda [S3] dijadikan tautan ke sumber nomor 3.
export function noteHtml(text, sources) {
    const src = Array.isArray(sources) ? sources : [];
    const cite = (t) => t.replace(/\[S(\d+)\]/g, (m, n) => { const x = src[Number(n) - 1], u = x && safeUrl(x.u); return u ? '<a class="cite" href="' + esc(u) + '" target="_blank" rel="noopener noreferrer" title="' + esc(x.t || hostOf(u)) + '">' + Number(n) + '</a>' : ''; });
    return '<div class="note">' + esc(text).split(/\n+/).map((x) => x.trim()).filter(Boolean).map((x) => {
        const bare = x.replace(/\[S\d+\]/g, '').replace(/^[#*\s]+|[*:\s]+$/g, '');
        if (NOTE_HEADS.indexOf(bare.toUpperCase()) >= 0 || /^(Fakta|Analisis|Yang belum pasti)$/i.test(bare)) return '<h4>' + bare + '</h4>';
        return '<p>' + cite(x.replace(/^[-•]\s+/, '• ').replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')) + '</p>';
    }).join('') + '</div>';
}
export const srcLinks = (sources, n) => (Array.isArray(sources) ? sources : []).slice(0, n).map((x, i) => '<a class="cite" href="' + esc(safeUrl(x.u)) + '" target="_blank" rel="noopener noreferrer">' + (i + 1) + '</a> ' + link(x.u, x.t ? str(x.t, 70) : '')).join(' • ');
// Garis kecil harga dua tahun terakhir (skala logaritma)
export function spark(h, w, ht) {
    if (!h || !h.ks || h.ks.length < 8) return '';
    const a = h.ks.slice(-104).map((k) => Math.log(k[1])), lo = Math.min.apply(null, a), hi = Math.max.apply(null, a), sp = hi - lo || 1;
    const pts = a.map((v, i) => (i / (a.length - 1) * w).toFixed(1) + ',' + (ht - 2 - (v - lo) / sp * (ht - 4)).toFixed(1)).join(' ');
    return '<svg width="' + w + '" height="' + ht + '" viewBox="0 0 ' + w + ' ' + ht + '" aria-hidden="true"><polyline points="' + pts + '" fill="none" style="stroke:var(--accent)" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"/></svg>';
}
export const meter = (frac, cls) => '<div class="meter"><i class="' + cls + '" style="width:' + Math.round(clamp(frac, 0, 1) * 100) + '%"></i></div>';
