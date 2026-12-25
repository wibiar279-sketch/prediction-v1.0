// ====================================================================
// KUNCI DAN PENGATURAN AI KLIK — satu laci yang sama di ketiga halaman (isi HTML-nya: src/partials/aiset.html).
//  Kunci di sini HANYA untuk tombol bertanda ✦. Kunci agen terjadwal adalah secret di GitHub Actions dan tidak pernah lewat halaman.
//  Kunci, mode, batas, dan hitungan belanja disimpan di browser; ketiga halaman berada di satu alamat situs, jadi cukup dipasang sekali.
// ====================================================================
import { errBox, meter, modeName, segBtn } from './aibox.js';
import { aiBud, aiBudLoad, aiBudSync, aiCap, aiEstNote, aiEstShort, aiLeft, tarifOf, usdS } from '../ai/budget.js';
import { aiTest } from '../ai/client.js';
import { aiBusy, aiState, aiStop } from '../ai/status.js';
import { CFG } from '../config.js';
import { emit, on } from '../core/bus.js';
import { $, esc, setHtml, setText } from '../core/dom.js';
import { nf } from '../core/format.js';
import { S } from '../core/state.js';
import { LS, lsGet, lsSet } from '../core/storage.js';
import { fin, isObj, low, numOr } from '../core/util.js';

const MODEL = /^[a-z0-9][a-z0-9.-]{2,60}$/, okCap = (x) => fin(x) && x >= 0 && x <= 500;
// Yang berbeda antar halaman: apa yang digambar ulang sesudah kunci berubah, daftar tombol di tabel biaya, apa yang dikirim ke AI, dan tombol
//  termurah di halaman itu (uji).
let H = { after: () => {}, biaya: [], kirim: '', uji: undefined }, luar = false;

// ---------- simpanan ----------
export function loadAi() {
    const cfg = lsGet(LS.cfg, {});
    if (isObj(cfg)) { if (MODEL.test(String(cfg.model || ''))) S.cfg.model = cfg.model; if (okCap(cfg.cap)) S.cfg.cap = cfg.cap; }
    // Kunci yang tersimpan didahulukan dari kunci milik tab: tab yang lama tidak dibuka tidak boleh menghidupkan lagi kunci yang sudah diganti atau dihapus
    //  di tab lain. Kunci milik tab yang lebih tua daripada "Hapus kunci" terakhir dibuang.
    let k = String(lsGet(LS.key, '') || ''), t = 0;
    if (k) sesi(k);
    else {
        try { k = sessionStorage.getItem(LS.key) || ''; t = Number(sessionStorage.getItem(LS.keyDel)) || 0; } catch (e) { k = ''; }
        const hapus = Number(lsGet(LS.keyDel, 0)) || 0;
        if (k && hapus && t <= hapus) { k = ''; sesi(''); }
    }
    S.key = k;
}
// Digabungkan ke pengaturan yang sudah ada: halaman saham hanya mengenal model dan batas, sisanya milik halaman Kripto langsung.
function saveAi() { const cfg = lsGet(LS.cfg, {}); lsSet(LS.cfg, Object.assign(isObj(cfg) ? cfg : {}, { model: S.cfg.model, cap: S.cfg.cap })); }
const sesi = (k) => { try { if (k) { sessionStorage.setItem(LS.key, k); sessionStorage.setItem(LS.keyDel, String(Math.max(Date.now(), (Number(lsGet(LS.keyDel, 0)) || 0) + 1))); } else { sessionStorage.removeItem(LS.key); sessionStorage.removeItem(LS.keyDel); } } catch (e) { /* tetap di memori */ } };      // di sessionStorage, keyDel = waktu dipasang; selalu sesudah "Hapus kunci" terakhir, juga bila jam komputernya sempat maju
const lupaTersimpan = () => { try { localStorage.removeItem(LS.key); } catch (e) { /* tidak tersimpan */ } };
const PUTUS = 'Kuncinya terputus spasi atau baris baru. Salin ulang sekali utuh.', KOSONG = 'Tempel kuncinya dulu.';
// Memasang kunci (dipakai laci ini dan isian kunci di tempat AI dipakai). Mengembalikan pesan bila ditolak, '' bila berhasil.
//  Hanya teks berbentuk kunci API Claude yang diterima: kunci layanan lain, kunci dompet, atau kata sandi yang salah tempel tidak boleh terkirim ke mana pun.
export function saveKey(teks, keep) {
    teks = String(teks || '').trim();
    if (!teks) return KOSONG;
    const m = /sk-ant-[A-Za-z0-9_-]+/.exec(teks), k = m ? m[0] : '';
    if (!m) return 'Ini bukan kunci Claude (awalannya sk-ant-). Tidak disimpan, tidak dikirim, dan isiannya dikosongkan.';
    if (/^\s+[A-Za-z0-9_-]{4}/.test(teks.slice(m.index + k.length)) || k.length < 20 || k.length > 300) return PUTUS;
    if (/sk-ant-/.test(k.slice(7))) return 'Ada dua kunci yang tertempel menyambung. Tempel satu saja; isiannya dikosongkan.';
    if (/^sk-ant-(?:admin|oat|ort|sid)/.test(k)) return 'Ini bukan kunci API biasa (kunci admin atau token masuk). Tidak disimpan. Buat kunci baru di bagian API Keys.';
    S.key = k; S.aiSt = ''; S.aiTestRes = null; sesi(k);
    if (keep) { if (!lsSet(LS.key, k)) keep = false; } else lupaTersimpan();
    if ($('ai-keep')) $('ai-keep').checked = !!keep;
    emit('kunci:baru');                                                    // galat dari kunci lama tidak lagi berlaku
    return '';
}
const forgetKey = () => { S.key = ''; S.aiSt = ''; S.aiTestRes = null; sesi(''); if ($('ai-key')) $('ai-key').value = ''; if ($('ai-keep')) $('ai-keep').checked = false; };
// Isian yang ditolak dikosongkan supaya rahasia yang salah tempel tidak tertinggal di halaman; yang terputus dibiarkan supaya bisa dibetulkan.
const tolak = (inp, err) => { if (!inp) return; if (err !== PUTUS && err !== KOSONG) inp.value = ''; inp.focus(); };

// ---------- laci: <dialog> bawaan browser (fokus terkurung, Esc menutup, fokus kembali ke tombol pembukanya) ----------
export function openSet() {
    const d = $('set'); if (!d) return;
    emit('render:settings'); renderAiChip();
    try { if (typeof d.showModal === 'function') { if (!d.open) d.showModal(); } else d.setAttribute('open', ''); } catch (e) { d.setAttribute('open', ''); }
    const f = $(S.key ? 'set-close' : 'ai-key'); if (f) { try { f.focus(); } catch (e) { /* tidak apa-apa */ } }
}
export function closeSet() { const d = $('set'); if (!d) return; try { if (typeof d.close === 'function' && d.open) { d.close(); return; } } catch (e) { /* peramban lama */ } d.removeAttribute('open'); sesudahTutup(); }
// Kunci yang ditempel tetapi tidak disimpan tidak ditinggal di isian. Fokus yang jatuh ke <body> (tombol pembukanya sudah digambar ulang) dikembalikan.
function sesudahTutup() {
    ['ai-key', 'cg-key'].forEach((id) => { if ($(id)) $(id).value = ''; });
    if (S.aiTestRes && S.aiTestRes.simpan) S.aiTestRes = null;
    ISIAN.forEach((id) => { if ($(id)) $(id).__v = undefined; });             // yang diketik tetapi tidak disimpan tidak terbawa ke pembukaan berikutnya
    const a = document.activeElement; if (a && a !== document.body && !$('set').contains(a)) return;      // saat peristiwa ini datang, fokusnya bisa masih di dalam laci
    const f = [document.querySelector('#klik [data-set-open]'), $('ai-chip')].filter((x) => x && x.offsetParent)[0]; if (f) f.focus({ preventScroll: true });
}

// ---------- gambar ----------
const ISIAN = ['ai-model', 'ai-cap'], isiPaksa = (id, v) => { const el = $(id); if (el) { el.value = v; el.__v = v; } };
export const keyTxt = () => { const st = aiState(); return st === 'belum' ? 'Kunci belum dipasang.' : 'Kunci terpasang' + (lsGet(LS.key, '') ? ' dan tersimpan di browser ini' : ' untuk tab ini saja') + (st === 'siap' ? '; sudah pernah berhasil dipakai.' : st === 'tolak' ? '; DITOLAK Anthropic pada percobaan terakhir.' : '; belum dites sejak halaman ini dibuka (tombol Tes sambungan ada di Pengaturan AI klik).'); };
export function renderAiSet() {
    if (!$('ai-key')) return;
    aiBudSync();
    // Laci bisa digambar ulang selagi diisi (AI selesai, tab lain berbelanja): angka yang sudah diketik tetapi belum disimpan tidak ditimpa.
    const set = (id, v) => { const el = $(id); if (el && document.activeElement !== el && (el.__v === undefined || el.value === el.__v)) isiPaksa(id, v); };
    const cur = S.cfg.model || CFG.AI_MODEL, md = CFG.AI_MODES.filter((m) => m[0] === cur)[0], cap = S.cfg.cap >= 0 ? S.cfg.cap : CFG.BUDGET_USD, tr = S.aiTestRes;
    set('ai-model', cur); set('ai-cap', String(cap));
    setText('ai-note', keyTxt());
    setHtml('ai-bud', '<div class="row between small"><span class="b">Terpakai bulan ini</span><span class="num">±' + usdS(aiBud.usd) + ' dari US$' + nf(cap, 2) + ' • ' + nf(aiBud.calls) + ' panggilan</span></div>' + meter(cap > 0 ? aiBud.usd / cap : 1, aiBud.usd >= cap ? 'bg-dn' : aiBud.usd >= cap * 0.8 ? 'bg-warn' : 'bg-ai'));
    setHtml('ai-mode', CFG.AI_MODES.map((m) => segBtn('data-m', m[0], m[1], cur === m[0])).join(''));
    setText('ai-mode-note', md ? md[2] + '.' : 'Model lain: ' + cur + '. ' + (tarifOf(cur) ? 'Tarifnya dikenal, jadi biayanya dihitung sesudah dipakai.' : 'Tarifnya tidak dikenal halaman ini: biayanya TIDAK dihitung, dan batas di bawah tidak menahannya.'));
    $('ai-forget').disabled = !S.key;
    $('ai-test').disabled = !!S.busy.test; $('ai-test').textContent = S.busy.test ? 'Menghubungi Anthropic…' : 'Tes sambungan (gratis)';
    setHtml('ai-test-res', !tr ? '' : tr.x ? errBox(tr.x) : '<div class="flag ' + (tr.ok ? 'k">✓ ' : 'a">') + esc(tr.t) + '</div>');
    setHtml('ai-costs', '<p class="small b ink2">Taksiran biaya per tombol dengan mode ' + esc(modeName()) + '</p><table class="plain-table small"><tbody>' + H.biaya.map((e) => '<tr><td>' + e[0] + '<div class="mute">' + esc(aiEstNote(e[1])) + '</div></td><td class="r num b">' + esc(aiEstShort(e[1])) + '</td></tr>').join('') + '</tbody></table>'
        + '<p class="small mute mt8">"Taksiran" = hitungan dari tarif resmi dan dua riset di Kripto langsung (±US$0,25). Biaya panggilan pertama Anda bisa berbeda; sesudah itu angkanya diganti rata-rata panggilan Anda sendiri. Angka pasti selalu di Claude Console. ' + H.kirim + ' Tidak ada pengulangan berbayar otomatis.</p>');
}
export function renderAiChip() {
    const el = $('ai-chip'), st = aiState(); if (!el) return;
    const t = aiBusy() ? 'AI sedang bekerja…' : st === 'belum' ? 'Pasang kunci AI' : st === 'tolak' ? 'AI: kunci ditolak' : (st === 'siap' ? 'AI siap' : 'AI: kunci terpasang') + ' • sisa ' + usdS(aiLeft());
    el.className = 'chip-btn' + (st === 'belum' ? ' ajak' : st === 'tolak' ? ' no' : st === 'siap' ? ' ok' : '');
    const h = '<i aria-hidden="true"></i>' + esc(t);
    if (el.__h !== h) { el.innerHTML = h; el.__h = h; }
}

// ---------- sambungan ----------
export function wireAiSet(h) {
    H = Object.assign(H, h);
    aiBudLoad(); loadAi();
    if ($('ai-keep')) $('ai-keep').checked = !!lsGet(LS.key, '');
    on('render:aichip', renderAiChip);
    const pasang = () => {                                                  // isian kunci → terpasang; false bila ditolak
        const k = $('ai-key').value.trim(), keep = $('ai-keep').checked;
        if (k) { const err = saveKey(k, keep); if (err) { setText('ai-note', err); tolak($('ai-key'), err); return false; } $('ai-key').value = ''; }
        else if (keep && S.key) lsSet(LS.key, S.key); else lupaTersimpan();
        return true;
    };
    $('ai-save').addEventListener('click', () => {
        if (!pasang()) return;
        const md = low($('ai-model').value), cap = numOr($('ai-cap').value.trim().replace(',', '.')), salah = [];
        if (MODEL.test(md)) S.cfg.model = md; else salah.push('Model tidak diubah: namanya hanya huruf kecil, angka, titik, dan strip.');
        if (okCap(cap)) S.cfg.cap = cap; else salah.push('Batas tidak diubah: isi angka 0 sampai 500.');
        saveAi(); isiPaksa('ai-model', S.cfg.model || CFG.AI_MODEL); isiPaksa('ai-cap', String(aiCap()));
        S.aiTestRes = { ok: !salah.length, simpan: true, t: salah.length ? salah.join(' ') : 'Tersimpan. ' + (S.key ? '' : 'Kunci belum diisi. ') + 'Batas bulan ini US$' + nf(aiCap(), 2) + '.' };
        H.after(); renderAiSet();
    });
    $('ai-mode').addEventListener('click', (e) => {
        const b = e.target.closest('[data-m]'); if (!b) return;
        S.cfg.model = b.getAttribute('data-m'); isiPaksa('ai-model', S.cfg.model); S.aiTestRes = null; saveAi(); H.after(); renderAiSet();
        const x = document.querySelector('#ai-mode [data-m="' + S.cfg.model + '"]'); if (x) x.focus({ preventScroll: true });
    });
    $('ai-test').addEventListener('click', () => { if ($('ai-key').value.trim()) { if (!pasang()) return; H.after(); } aiTest(H.uji); });      // yang dites selalu kunci yang tampak di isian
    // Kuncinya dulu, baru waktu hapusnya: penyimpanan yang penuh tidak boleh menggagalkan penghapusan. Dikosongkan dulu, baru dihapus: tab lain yang sedang terbuka membedakan "kunci dihapus" dari "kunci tidak lagi disimpan".
    $('ai-forget').addEventListener('click', () => { forgetKey(); lsSet(LS.key, ''); lupaTersimpan(); lsSet(LS.keyDel, Date.now()); H.after(); renderAiSet(); $('ai-key').focus(); setText('live', 'Kunci AI dihapus dari browser ini.'); });
    $('set-close').addEventListener('click', closeSet);
    $('set').addEventListener('close', sesudahTutup);
    // Klik di luar laci menutupnya, tetapi hanya bila tekanannya juga dimulai di luar: menyeret untuk memilih teks tidak boleh menutup laci.
    const diLuar = (e) => { const r = $('set').getBoundingClientRect(); return e.target === $('set') && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom); };
    $('set').addEventListener('pointerdown', (e) => { luar = diLuar(e); });
    $('set').addEventListener('click', (e) => { if (luar && diLuar(e)) closeSet(); luar = false; });
    // Tombol yang bisa muncul di beberapa tempat: buka laci, pasang kunci di tempat, hentikan AI.
    document.addEventListener('click', (e) => {
        const t = e.target && e.target.closest ? e.target : null; if (!t) return;
        if (t.closest('[data-ai-stop]')) { aiStop(); return; }
        if (t.closest('[data-set-open]') || t.closest('#ai-chip') || t.closest('#set-open')) { openSet(); return; }
        const ks = t.closest('[data-key-save]'); if (!ks) return;
        const id = ks.getAttribute('data-key-save'), inp = $(id), keep = $(id + '-keep'), err = saveKey(inp ? inp.value : '', !!(keep && keep.checked));
        if (err) { const n = ks.parentNode.querySelector('[data-key-note]'); if (n) n.textContent = err; tolak(inp, err); } else { H.after(); renderAiSet(); setText('live', 'Kunci AI terpasang.'); }
    });
    document.addEventListener('keydown', (e) => {
        if (e.key !== 'Enter' || !e.target) return;
        if (e.target.id === 'ai-key' || e.target.id === 'ai-cap') { e.preventDefault(); $('ai-save').click(); return; }
        if (e.target.hasAttribute && e.target.hasAttribute('data-key-in')) { e.preventDefault(); const b = document.querySelector('[data-key-save="' + e.target.id + '"]'); if (b) b.click(); }
    });
    document.addEventListener('input', (e) => { const x = e.target; if (x && (x.id === 'klik-q' || x.id === 'ai-q')) setText(x.id + '-n', x.value.length >= x.maxLength ? 'Sudah ' + nf(x.maxLength) + ' huruf; sisanya terpotong.' : ''); });
    // Halaman i2 lain yang terbuka di tab lain mengubah kunci, mode, batas, atau hitungan belanja: tab ini ikut.
    window.addEventListener('storage', (e) => {
        if (e.key === LS.bud) { aiBudLoad(); renderAiSet(); renderAiChip(); return; }
        if (e.key === LS.cfg) { const k = S.key; loadAi(); S.key = k; }
        else if (e.key === LS.key) {
            const v = lsGet(LS.key, null);
            if (e.newValue === '""') forgetKey();
            else if (typeof v === 'string' && v) { if (v !== S.key) { S.key = v; S.aiSt = ''; S.aiTestRes = null; sesi(v); emit('kunci:baru'); } $('ai-keep').checked = true; }
            else $('ai-keep').checked = false;                             // di tab lain diputuskan tidak disimpan: tab ini tidak menyimpannya lagi diam-diam
        }
        else return;
        H.after(); renderAiSet();
    });
    // Tombol Kembali menghidupkan halaman dari ingatan browser, beserta kunci dan batas yang berlaku saat ditinggalkan: dibaca ulang dari simpanan.
    window.addEventListener('pageshow', (e) => {
        if (!e.persisted) return;
        const k = S.key; loadAi(); aiBudSync(); $('ai-keep').checked = !!lsGet(LS.key, '');
        if (S.key !== k) { S.aiSt = ''; S.aiTestRes = null; emit('kunci:baru'); }
        H.after(); renderAiSet(); renderAiChip();
    });
    document.addEventListener('visibilitychange', () => { if (!document.hidden) { renderAiSet(); renderAiChip(); emit('render:klik'); } });      // belanja tab lain, atau bulan yang berganti
}
