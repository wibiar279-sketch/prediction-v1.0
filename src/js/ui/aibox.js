// Kotak-kotak AI yang dipakai ketiga halaman: isian kunci, penanda tunggu, galat, dan catatan bersumber. Tidak mengimpor bagian halaman mana pun, jadi
//  halaman saham bisa memakainya tanpa ikut membawa seluruh halaman Kripto langsung.
import { KLIK_HEADS, NOTE_HEADS } from '../ai/sumber.js';
import { aiWaitTxt, okErr } from '../ai/status.js';
import { CFG } from '../config.js';
import { $, esc, hostOf, safeUrl } from '../core/dom.js';
import { nf } from '../core/numfmt.js';
import { S } from '../core/state.js';
import { clamp, str } from '../core/util.js';

// Kalimat atau butir yang dibuang saringan isi (domain/pagar.js) selalu disebut jumlahnya: pembaca berhak tahu ada yang hilang.
export const dibuang = (n, alasan = 'anjuran, target harga, hal pribadi, atau tuduhan tanpa sumber resmi') => (n > 0 ? ' Dibuang saringan isi: ' + nf(n) + ' butir atau kalimat (' + alasan + ').' : '');
export const HABIS = '<p>Seluruh jawabannya dibuang saringan isi. Yang memang tidak dijawab halaman ini: harus beli, jual, atau tahan; target harga; hal pribadi seseorang; dan tuduhan tanpa sumber resmi.</p>';
const HEADS = new Set([...NOTE_HEADS, ...KLIK_HEADS]);
export const link = (u, t) => { const s = safeUrl(u); return s ? '<a href="' + esc(s) + '" target="_blank" rel="noopener noreferrer">' + esc(t || hostOf(s)) + '</a>' : esc(t || ''); };
export const meter = (frac, cls) => '<div class="meter"><i class="' + cls + '" style="width:' + Math.round(clamp(frac, 0, 1) * 100) + '%"></i></div>';
export const segBtn = (attr, val, label, on) => '<button type="button" ' + attr + '="' + val + '"' + (on ? ' class="on" aria-pressed="true"' : ' aria-pressed="false"') + '>' + label + '</button>';
export const modeName = () => { const m = S.cfg.model || CFG.AI_MODEL, x = CFG.AI_MODES.filter((q) => q[0] === m)[0]; return x ? x[1] : m; };
// Kotak galat AI: selalu tiga baris — apa yang terjadi, biaya, yang bisa dilakukan. (Catatan lama berupa satu kalimat tetap ditampilkan.)
export const errBox = (x) => (!x ? '' : okErr(x) ? '<div class="err" role="alert"><div><b>Apa yang terjadi</b><span>' + esc(x.a) + '</span></div><div><b>Ada biaya?</b><span>' + esc(x.u) + '</span></div><div><b>Yang bisa dilakukan</b><span>' + esc(x.l) + '</span></div></div>' : '<div class="err" role="alert">AI gagal: ' + esc(String(x)) + '</div>');
export const waitBox = () => '<div class="waitbox mt8"><span class="dot spin" aria-hidden="true"></span><span data-wait class="grow">' + esc(aiWaitTxt()) + '</span><button type="button" data-ai-stop class="btn">Hentikan</button></div><p class="small mute mt4">Bisa 1–3 menit. Halaman tetap bisa dipakai; jangan tutup, muat ulang, atau pindah halaman di tab ini sampai selesai.</p>';
export const SESI = 'Bila tidak dicentang, kunci tidak ikut ke tab baru. Membuka kembali tab yang baru ditutup, atau memulihkan sesi browser, bisa mengembalikannya: di komputer bersama, tekan Hapus kunci sebelum pergi.';
// Isian kunci tepat di tempat AI dipakai (v2.4): tidak perlu mencari kartu Pengaturan di bawah halaman.
export const keyBox = (id) => '<div class="ai-box mt8"><p class="b ai">Pasang kunci Claude API untuk AI klik</p><p class="small ink2 mt4">Kunci dibuat di Claude Console (platform.claude.com, menu API Keys). Biaya tiap panggilan ditagih Anthropic ke akun Anda, bukan lewat halaman ini. Tanpa kunci, semua bagian lain halaman ini tetap jalan.</p>'
    + '<label class="mt8">Kunci API<input id="' + id + '" data-key-in type="password" autocomplete="new-password" spellcheck="false" placeholder="tempel kunci di sini (sk-ant-…)"></label>'
    + '<label class="chk mt8"><input id="' + id + '-keep" type="checkbox"><span>Simpan di browser ini (tanpa sandi; jangan di komputer bersama). ' + SESI + '</span></label>'
    + '<div class="row wrapf mt8"><button type="button" data-key-save="' + id + '" class="btn ai-main">Pasang kunci</button><button type="button" data-set-open class="btn">Pengaturan AI lengkap</button><span class="small warn" data-key-note role="alert"></span></div></div>';
// Catatan AI (teks biasa): judul bagian ditebalkan, baris "- " dijadikan butir, penanda [S3] dijadikan tautan ke sumber nomor 3.
export function noteHtml(text, sources) {
    const src = Array.isArray(sources) ? sources : [];
    const cite = (t) => t.replace(/\[S(\d+)\]/g, (m, n) => { const x = src[Number(n) - 1], u = x && safeUrl(x.u); return u ? '<a class="cite" href="' + esc(u) + '" target="_blank" rel="noopener noreferrer" title="' + esc(x.t ? x.t + ' (' + hostOf(u) + ')' : hostOf(u)) + '">' + Number(n) + '</a>' : ''; });
    return '<div class="note">' + esc(text).split(/\n+/).map((x) => x.trim()).filter(Boolean).map((x) => {
        const bare = x.replace(/\[S\d+\]/g, '').replace(/^[#*\s]+|[*:\s]+$/g, '');
        if (HEADS.has(bare.toUpperCase()) || /^(Fakta|Analisis|Yang belum pasti)$/i.test(bare)) return '<h4>' + bare + '</h4>';
        return '<p>' + cite(x.replace(/^[-•]\s+/, '• ').replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')) + '</p>';
    }).join('') + '</div>';
}
// Daftar sumber bernomor. Nama situsnya selalu ditulis di belakang judul: judul dikarang situsnya sendiri. hanya = nomor yang boleh tampil.
export const srcLinks = (sources, n, hanya = null) => (Array.isArray(sources) ? sources : []).map((x, i) => [x, i + 1]).filter(([, i]) => !hanya || hanya.has(i)).slice(0, n).map(([x, i]) => '<a class="cite" href="' + esc(safeUrl(x.u)) + '" target="_blank" rel="noopener noreferrer">' + i + '</a> ' + link(x.u, x.t ? str(x.t, 70) + ' (' + hostOf(x.u) + ')' : '')).join(' • ');
// Kaki sebuah jawaban: hanya sumber yang benar-benar dikutip di teksnya. Halaman yang sekadar muncul di pencarian tidak boleh tampak sebagai sandaran jawaban.
export function srcKutip(teks, sources, r = {}) {
    const no = new Set([...String(teks || '').matchAll(/\[S(\d+)\]/g)].map((m) => Number(m[1]))), ada = srcLinks(sources, 20, no);
    return (r.jeda ? '<br>Pencariannya belum selesai saat dihentikan: jawabannya bisa kurang lengkap.' : '') + (ada ? '<br>Sumber yang dikutip: ' + ada : '<br><b>Jawaban ini tidak mengutip satu sumber pun' + (r.gagal ? ' (pencarian webnya gagal)' : '') + ': anggap dari ingatan model.</b>');
}
// Menggambar ulang sebuah wadah tanpa merusak yang sedang dikerjakan pembacanya: ketikan, letak kursor, rincian yang dibuka, dan fokus. `kunci` = kode yang
//  sedang tampil; bila berganti, hanya isian kunci API yang dipertahankan.
//  Bila yang sedang difokus hilang, fokusnya pindah ke judul terdekat di atasnya, TIDAK PERNAH ke tombol: Spasi atau Enter berikutnya tidak boleh memulai
//  panggilan berbayar atau menghentikan yang sedang berjalan.
const nama = (d) => { const s = d.querySelector('summary'); return s ? s.textContent : ''; }, JUDUL = 'h2, h3, h4';
// Judul di dalam rincian yang tertutup punya letak tetapi tidak bisa difokus.
const tampak = (h) => !!h.offsetParent && !h.closest('details:not([open]) > :not(summary)');
const judulDekat = (w, a) => { let j = ''; w.querySelectorAll(JUDUL).forEach((h) => { if (tampak(h) && (h === a || (h.compareDocumentPosition(a) & 4))) j = h.textContent; }); return j; };
const judulSebelum = (el) => [...document.querySelectorAll(JUDUL)].filter((x) => tampak(x) && (x.compareDocumentPosition(el) & 4)).pop();
// Tombol yang akan dimatikan selagi difokus: fokusnya pindah ke judul terdekat di atasnya, supaya tidak jatuh ke <body>.
export function lepasFokus(el) {
    if (!el || document.activeElement !== el) return;
    const h = judulSebelum(el);
    if (h) { h.setAttribute('tabindex', '-1'); h.focus({ preventScroll: true }); }
}
export function jagaIsian(id, kunci, gambar) {
    const w = $(id), a = document.activeElement, sama = !!w && (w.__k === undefined || w.__k === kunci), dalam = !!w && !!a && w.contains(a), isi = [], buka = new Set(), judul = dalam ? judulDekat(w, a) : '', y = dalam ? a.getBoundingClientRect().top : 0; let sel = null;
    if (w) {
        w.querySelectorAll('[data-key-in], input[id$="-keep"]' + (sama ? ', #klik-q, #ai-q, #m-unlock' : '')).forEach((x) => { if (x.id) isi.push([x.id, x.type === 'checkbox' ? x.checked : x.value]); });
        if (sama) w.querySelectorAll('details[open]').forEach((d) => buka.add(nama(d)));
        if (dalam) try { sel = [a.selectionStart, a.selectionEnd, a.scrollLeft]; } catch (e) { sel = null; }
    }
    gambar();
    const v = $(id); if (!v) return; v.__k = kunci;
    isi.forEach(([k, x]) => { const el = $(k); if (!el || !v.contains(el)) return; if (typeof x === 'boolean') el.checked = x; else if (x && el.value !== x) el.value = x; });
    v.querySelectorAll('details').forEach((d) => { if (buka.has(nama(d))) d.open = true; });
    if (!dalam || document.activeElement === a) return;
    const el = a.id ? $(a.id) : null, tetap = !!el && v.contains(el) && !el.disabled, hs = tetap ? [] : [...v.querySelectorAll(JUDUL)].filter(tampak), f = tetap ? el : hs.find((h) => h.textContent === judul) || hs[0] || judulSebelum(v);
    if (!f) return;
    if (!tetap) f.setAttribute('tabindex', '-1');
    f.focus({ preventScroll: true });
    // Isi di atasnya bisa bertambah atau berkurang: yang sedang dipakai tetap di tempatnya di layar.
    const geser = tetap && y >= 0 && y < window.innerHeight ? f.getBoundingClientRect().top - y : 0; if (Math.abs(geser) > 1) window.scrollBy({ top: geser, behavior: 'instant' });
    if (tetap && sel && sel[0] != null) try { f.setSelectionRange(sel[0], sel[1]); f.scrollLeft = sel[2]; } catch (e) { /* bukan isian teks */ }
}
