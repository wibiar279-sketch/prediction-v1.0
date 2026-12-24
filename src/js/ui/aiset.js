// ====================================================================
// KUNCI DAN PENGATURAN AI KLIK — satu laci yang sama di ketiga halaman (isi HTML-nya: src/partials/aiset.html).
//  Kunci di sini HANYA untuk tombol bertanda ✦. Kunci agen terjadwal adalah secret di GitHub Actions dan tidak pernah lewat halaman.
//  Kunci, mode, batas, dan hitungan belanja disimpan di browser; ketiga halaman berada di satu alamat situs, jadi cukup dipasang sekali.
// ====================================================================
import { errBox, meter, modeName, segBtn } from './aibox.js';
import { aiBud, aiBudLoad, aiEstNote, aiEstShort, aiLeft, usdS } from '../ai/budget.js';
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
// Yang berbeda antar halaman: apa yang digambar ulang sesudah kunci berubah, daftar tombol di tabel biaya, dan apa yang dikirim ke AI.
let H = { after: () => {}, biaya: [], kirim: '' };

// ---------- simpanan ----------
export function loadAi() {
    const cfg = lsGet(LS.cfg, {});
    if (isObj(cfg)) { if (MODEL.test(String(cfg.model || ''))) S.cfg.model = cfg.model; if (okCap(cfg.cap)) S.cfg.cap = cfg.cap; }
    let k = ''; try { k = sessionStorage.getItem(LS.key) || ''; } catch (e) { k = ''; }
    S.key = k || String(lsGet(LS.key, '') || '');
}
// Digabungkan ke pengaturan yang sudah ada: halaman saham hanya mengenal model dan batas, sisanya milik halaman Kripto langsung.
function saveAi() { const cfg = lsGet(LS.cfg, {}); lsSet(LS.cfg, Object.assign(isObj(cfg) ? cfg : {}, { model: S.cfg.model, cap: S.cfg.cap })); }
const sesi = (k) => { try { if (k) sessionStorage.setItem(LS.key, k); else sessionStorage.removeItem(LS.key); } catch (e) { /* tetap di memori */ } };
const lupaTersimpan = () => { try { localStorage.removeItem(LS.key); } catch (e) { /* tidak tersimpan */ } };
// Memasang kunci (dipakai laci ini dan isian kunci di tempat AI dipakai). Mengembalikan pesan bila ditolak, '' bila berhasil.
export function saveKey(k, keep) {
    k = String(k || '').trim();
    if (!k) return 'Tempel kuncinya dulu.';
    if (!/^[\x21-\x7e]{20,300}$/.test(k)) return 'Kunci tidak berbentuk kunci API (20–300 huruf dan angka tanpa spasi).';
    // Kunci yang salah tempel tidak boleh terkirim ke mana pun: kunci layanan lain, kunci admin organisasi, dan token masuk aplikasi.
    if (/^(?:sk-(?!ant-)|gh[pousr]_|github_pat_|AIza|xox[abp]-)/.test(k)) return 'Ini kunci layanan lain, bukan kunci Claude. Tidak disimpan dan tidak dikirim.';
    if (/^sk-ant-(?:admin|oat|ort)/.test(k)) return 'Ini bukan kunci API biasa (kunci admin atau token masuk). Buat kunci baru di bagian API Keys.';
    S.key = k; S.aiSt = ''; S.aiTestRes = null; sesi(k);
    if (keep) { if (!lsSet(LS.key, k)) keep = false; } else lupaTersimpan();
    if ($('ai-keep')) $('ai-keep').checked = !!keep;
    return '';
}
function forgetKey() { S.key = ''; S.aiSt = ''; S.aiTestRes = null; sesi(''); if ($('ai-key')) $('ai-key').value = ''; if ($('ai-keep')) $('ai-keep').checked = false; }

// ---------- laci: <dialog> bawaan browser (fokus terkurung, Esc menutup, fokus kembali ke tombol pembukanya) ----------
export function openSet() {
    const d = $('set'); if (!d) return;
    emit('render:settings');
    try { if (typeof d.showModal === 'function') { if (!d.open) d.showModal(); } else d.setAttribute('open', ''); } catch (e) { d.setAttribute('open', ''); }
    const f = $(S.key ? 'set-close' : 'ai-key'); if (f) { try { f.focus(); } catch (e) { /* tidak apa-apa */ } }
}
export function closeSet() { const d = $('set'); if (!d) return; try { if (typeof d.close === 'function' && d.open) d.close(); else d.removeAttribute('open'); } catch (e) { d.removeAttribute('open'); } }

// ---------- gambar ----------
export const keyTxt = () => { const st = aiState(); return st === 'belum' ? 'Kunci belum dipasang.' : 'Kunci terpasang' + (lsGet(LS.key, '') ? ' dan tersimpan di browser ini' : ' untuk tab ini saja') + (st === 'siap' ? '; sudah pernah berhasil dipakai.' : st === 'tolak' ? '; DITOLAK Anthropic pada percobaan terakhir.' : '; belum pernah dicoba. Tekan "Tes sambungan".'); };
export function renderAiSet() {
    if (!$('ai-key')) return;
    const set = (id, v) => { const el = $(id); if (el && document.activeElement !== el) el.value = v; };
    const cur = S.cfg.model || CFG.AI_MODEL, md = CFG.AI_MODES.filter((m) => m[0] === cur)[0], cap = S.cfg.cap >= 0 ? S.cfg.cap : CFG.BUDGET_USD, tr = S.aiTestRes;
    set('ai-model', cur); set('ai-cap', String(cap));
    setText('ai-note', keyTxt());
    setHtml('ai-bud', '<div class="row between small"><span class="b">Terpakai bulan ini</span><span class="num">±' + usdS(aiBud.usd) + ' dari US$' + nf(cap, 2) + ' • ' + nf(aiBud.calls) + ' panggilan</span></div>' + meter(cap > 0 ? aiBud.usd / cap : 1, aiBud.usd >= cap ? 'bg-dn' : aiBud.usd >= cap * 0.8 ? 'bg-warn' : 'bg-ai'));
    setHtml('ai-mode', CFG.AI_MODES.map((m) => segBtn('data-m', m[0], m[1], cur === m[0])).join(''));
    setText('ai-mode-note', md ? md[2] + '.' : 'Model lain: ' + cur + '. Taksiran biaya hanya tersedia untuk keluarga model yang tarifnya dikenal halaman ini.');
    $('ai-forget').disabled = !S.key;
    $('ai-test').disabled = !!S.busy.test; $('ai-test').textContent = S.busy.test ? 'Menghubungi Anthropic…' : 'Tes sambungan (gratis)';
    setHtml('ai-test-res', !tr ? '' : tr.ok ? '<div class="flag k">✓ ' + esc(tr.t) + '</div>' : errBox(tr.x));
    setHtml('ai-costs', '<p class="small b ink2">Taksiran biaya per tombol dengan mode ' + esc(modeName()) + '</p><table class="plain-table small"><tbody>' + H.biaya.map((e) => '<tr><td>' + e[0] + '<div class="mute">' + esc(aiEstNote(e[1])) + '</div></td><td class="r num b">' + esc(aiEstShort(e[1])) + '</td></tr>').join('') + '</tbody></table>'
        + '<p class="small mute mt8">"Taksiran" = hitungan dari tarif resmi dan dua pengalaman nyata (riset v2.3 ±US$0,25). Begitu Anda memanggil AI, angkanya diganti rata-rata panggilan Anda sendiri. Angka pasti selalu di Claude Console. ' + H.kirim + ' Tidak ada pengulangan berbayar otomatis.</p>');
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
    $('ai-save').addEventListener('click', () => {
        const k = $('ai-key').value.trim(), md = low($('ai-model').value), cap = numOr($('ai-cap').value), keep = $('ai-keep').checked;
        if (k) { const err = saveKey(k, keep); if (err) { setText('ai-note', err); return; } }
        else if (keep && S.key) lsSet(LS.key, S.key); else lupaTersimpan();
        if (MODEL.test(md)) S.cfg.model = md;
        if (okCap(cap)) S.cfg.cap = cap;
        $('ai-key').value = ''; saveAi(); H.after(); renderAiSet();
    });
    $('ai-mode').addEventListener('click', (e) => {
        const b = e.target.closest('[data-m]'); if (!b) return;
        S.cfg.model = b.getAttribute('data-m'); $('ai-model').value = S.cfg.model; S.aiTestRes = null; saveAi(); H.after(); renderAiSet();
        const x = document.querySelector('#ai-mode [data-m="' + S.cfg.model + '"]'); if (x) x.focus({ preventScroll: true });
    });
    $('ai-test').addEventListener('click', () => aiTest());
    // Dikosongkan dulu, baru dihapus: tab lain yang sedang terbuka membedakan "kunci dihapus" dari "kunci tidak lagi disimpan".
    $('ai-forget').addEventListener('click', () => { forgetKey(); lsSet(LS.key, ''); lupaTersimpan(); H.after(); renderAiSet(); $('ai-key').focus(); setText('live', 'Kunci AI dihapus dari browser ini.'); });
    $('set-close').addEventListener('click', closeSet);
    $('set').addEventListener('click', (e) => { if (e.target !== $('set')) return; const r = $('set').getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) closeSet(); });     // klik di luar laci menutupnya
    // Tombol yang bisa muncul di beberapa tempat: buka laci, pasang kunci di tempat, hentikan AI.
    document.addEventListener('click', (e) => {
        const t = e.target && e.target.closest ? e.target : null; if (!t) return;
        if (t.closest('[data-ai-stop]')) { aiStop(); return; }
        if (t.closest('[data-set-open]') || t.closest('#ai-chip') || t.closest('#set-open')) { openSet(); return; }
        const ks = t.closest('[data-key-save]'); if (!ks) return;
        const id = ks.getAttribute('data-key-save'), inp = $(id), keep = $(id + '-keep'), err = saveKey(inp ? inp.value : '', !!(keep && keep.checked));
        if (err) { const n = ks.parentNode.querySelector('[data-key-note]'); if (n) n.textContent = err; if (inp) inp.focus(); } else { H.after(); renderAiSet(); setText('live', 'Kunci AI terpasang.'); }
    });
    document.addEventListener('keydown', (e) => {
        if (e.key !== 'Enter' || !e.target) return;
        if (e.target.id === 'ai-key') { e.preventDefault(); $('ai-save').click(); return; }
        if (e.target.hasAttribute && e.target.hasAttribute('data-key-in')) { e.preventDefault(); const b = document.querySelector('[data-key-save="' + e.target.id + '"]'); if (b) b.click(); }
    });
    // Halaman i2 lain yang terbuka di tab lain mengubah kunci, mode, batas, atau hitungan belanja: tab ini ikut.
    window.addEventListener('storage', (e) => {
        if (e.key === LS.bud) { aiBudLoad(); renderAiSet(); renderAiChip(); return; }
        if (e.key === LS.cfg) { const k = S.key; loadAi(); S.key = k; }
        else if (e.key === LS.key) { const v = lsGet(LS.key, null); if (e.newValue === '""') forgetKey(); else if (typeof v === 'string' && v) { if (v !== S.key) { S.key = v; S.aiSt = ''; S.aiTestRes = null; sesi(v); } $('ai-keep').checked = true; } else return; }
        else return;
        H.after(); renderAiSet();
    });
}
