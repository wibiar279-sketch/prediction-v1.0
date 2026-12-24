// Kotak-kotak AI yang dipakai ketiga halaman: isian kunci, penanda tunggu, galat, dan catatan bersumber. Tidak mengimpor bagian halaman mana pun, jadi
//  halaman saham bisa memakainya tanpa ikut membawa seluruh halaman Kripto langsung.
import { KLIK_HEADS, NOTE_HEADS } from '../ai/sumber.js';
import { aiWaitTxt, okErr } from '../ai/status.js';
import { CFG } from '../config.js';
import { esc, hostOf, safeUrl } from '../core/dom.js';
import { nf } from '../core/numfmt.js';
import { S } from '../core/state.js';
import { clamp, str } from '../core/util.js';

// Kalimat atau butir yang dibuang saringan isi (domain/pagar.js) selalu disebut jumlahnya: pembaca berhak tahu ada yang hilang.
export const dibuang = (n, alasan = 'anjuran, target harga, hal pribadi, atau tuduhan tanpa sumber resmi') => (n > 0 ? ' Dibuang saringan isi: ' + nf(n) + ' butir atau kalimat (' + alasan + ').' : '');
const HEADS = new Set([...NOTE_HEADS, ...KLIK_HEADS]);
export const link = (u, t) => { const s = safeUrl(u); return s ? '<a href="' + esc(s) + '" target="_blank" rel="noopener noreferrer">' + esc(t || hostOf(s)) + '</a>' : esc(t || ''); };
export const meter = (frac, cls) => '<div class="meter"><i class="' + cls + '" style="width:' + Math.round(clamp(frac, 0, 1) * 100) + '%"></i></div>';
export const segBtn = (attr, val, label, on) => '<button type="button" ' + attr + '="' + val + '"' + (on ? ' class="on" aria-pressed="true"' : ' aria-pressed="false"') + '>' + label + '</button>';
export const modeName = () => { const m = S.cfg.model || CFG.AI_MODEL, x = CFG.AI_MODES.filter((q) => q[0] === m)[0]; return x ? x[1] : m; };
// Kotak galat AI: selalu tiga baris — apa yang terjadi, biaya, yang bisa dilakukan. (Catatan lama berupa satu kalimat tetap ditampilkan.)
export const errBox = (x) => (!x ? '' : okErr(x) ? '<div class="err" role="alert"><div><b>Apa yang terjadi</b><span>' + esc(x.a) + '</span></div><div><b>Ada biaya?</b><span>' + esc(x.u) + '</span></div><div><b>Yang bisa dilakukan</b><span>' + esc(x.l) + '</span></div></div>' : '<div class="err" role="alert">AI gagal: ' + esc(String(x)) + '</div>');
export const waitBox = () => '<div class="waitbox mt8"><span class="dot spin" aria-hidden="true"></span><span data-wait class="grow">' + esc(aiWaitTxt()) + '</span><button type="button" data-ai-stop class="btn">Hentikan</button></div><p class="small mute mt4">Bisa 1–3 menit. Halaman tetap bisa dipakai; jangan tutup tab ini sampai selesai.</p>';
// Isian kunci tepat di tempat AI dipakai (v2.4): tidak perlu mencari kartu Pengaturan di bawah halaman.
export const keyBox = (id) => '<div class="ai-box mt8"><p class="b ai">Pasang kunci Claude API untuk AI klik</p><p class="small ink2 mt4">Kunci dibuat di Claude Console (platform.claude.com, menu API Keys). Biaya tiap panggilan ditagih Anthropic ke akun Anda, bukan lewat halaman ini. Tanpa kunci, semua bagian lain halaman ini tetap jalan.</p>'
    + '<label class="mt8">Kunci API<input id="' + id + '" data-key-in type="password" autocomplete="new-password" spellcheck="false" placeholder="tempel kunci di sini (sk-ant-…)"></label>'
    + '<label class="chk mt8"><input id="' + id + '-keep" type="checkbox"><span>Simpan di browser ini (tanpa sandi; jangan di komputer bersama). Bila tidak dicentang, kunci hilang saat tab ditutup.</span></label>'
    + '<div class="row wrapf mt8"><button type="button" data-key-save="' + id + '" class="btn ai-main">Pasang kunci</button><button type="button" data-set-open class="btn">Pengaturan AI lengkap</button><span class="small warn" data-key-note></span></div></div>';
// Catatan AI (teks biasa): judul bagian ditebalkan, baris "- " dijadikan butir, penanda [S3] dijadikan tautan ke sumber nomor 3.
export function noteHtml(text, sources) {
    const src = Array.isArray(sources) ? sources : [];
    const cite = (t) => t.replace(/\[S(\d+)\]/g, (m, n) => { const x = src[Number(n) - 1], u = x && safeUrl(x.u); return u ? '<a class="cite" href="' + esc(u) + '" target="_blank" rel="noopener noreferrer" title="' + esc(x.t || hostOf(u)) + '">' + Number(n) + '</a>' : ''; });
    return '<div class="note">' + esc(text).split(/\n+/).map((x) => x.trim()).filter(Boolean).map((x) => {
        const bare = x.replace(/\[S\d+\]/g, '').replace(/^[#*\s]+|[*:\s]+$/g, '');
        if (HEADS.has(bare.toUpperCase()) || /^(Fakta|Analisis|Yang belum pasti)$/i.test(bare)) return '<h4>' + bare + '</h4>';
        return '<p>' + cite(x.replace(/^[-•]\s+/, '• ').replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')) + '</p>';
    }).join('') + '</div>';
}
export const srcLinks = (sources, n) => (Array.isArray(sources) ? sources : []).slice(0, n).map((x, i) => '<a class="cite" href="' + esc(safeUrl(x.u)) + '" target="_blank" rel="noopener noreferrer">' + (i + 1) + '</a> ' + link(x.u, x.t ? str(x.t, 70) : '')).join(' • ');
