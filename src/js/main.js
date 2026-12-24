import { aiBudLoad } from './ai/budget.js';
import { aiTest } from './ai/client.js';
import { aiMakro } from './ai/macro.js';
import { aiCandidates, aiComment, aiFree, aiResearch, aiTidy } from './ai/research.js';
import { aiStop } from './ai/status.js';
import { APP_VER, TAB_KEYS, THEMES } from './config.js';
import { THESIS0 } from './content/coins.js';
import { on } from './core/bus.js';
import { $, setText } from './core/dom.js';
import { S, coinOf, dataOf, fxRate } from './core/state.js';
import { LS, lsGet, lsSet } from './core/storage.js';
import { clamp, low, numOr, str } from './core/util.js';
import { loadGh, loadTreasury } from './data/fundamentals.js';
import { loadAll } from './data/load.js';
import { loadDepth } from './data/macro.js';
import { assess } from './domain/scoring.js';
import { valueCase } from './domain/valuecase.js';
import { renderBacktest } from './ui/backtest.js';
import { runSelfTest } from './selftest.js';
import { addCoin, cleanMan, closeSet, loadState, openSet, qOf, refocus, saveCfg, saveKey, saveThSoon, select } from './ui/actions.js';
import { chartHoverReset, drawChart } from './ui/chart.js';
import { renderSoon } from './ui/components.js';
import { renderArus } from './ui/correlation.js';
import { renderDetail } from './ui/detail.js';
import { drawLab, labRun, renderLab } from './ui/lab.js';
import { drawMap, mapAt, mapHover, mapTip, setMapHover } from './ui/map.js';
import { renderAiChip, renderStat } from './ui/market.js';
import { pcDraw, pcWire } from './ui/prochart.js';
import { drawRisk } from './ui/risk.js';
import { lastRows, renderAll, renderCand, renderLists, renderPlan, renderSettings, renderStart, renderStatic } from './ui/sections.js';

$('tbl').addEventListener('click', (e) => { const tr = e.target.closest('tr[data-sym]'); if (!tr) return; const sym = tr.getAttribute('data-sym'), viaBtn = !!e.target.closest('.symb'); select(sym); if (viaBtn) refocus('#tbl .symb[data-sym="' + sym + '"]'); });
$('flt').addEventListener('click', (e) => { const b = e.target.closest('[data-f]'); if (b) { S.filter = b.getAttribute('data-f'); renderLists(); } });
setText('app-ver', APP_VER);
// Berkas yang diunduh adalah salinan beku; halaman yang dibuka dari web selalu terbitan terakhir.
setText('app-ver-note', location.protocol === 'file:' ? 'Berkas ini tidak memperbarui dirinya sendiri: versi baru harus diunduh ulang.' : 'Dibuka dari web: ini terbitan terakhir. Catatan dan pengaturan tersimpan per alamat, jadi terpisah dari berkas yang diunduh.');
$('btn-reload').addEventListener('click', () => loadAll(true));
$('picks').addEventListener('click', (e) => { const b = e.target.closest('[data-sym]'); if (!b) return; const sym = b.getAttribute('data-sym'); select(sym); refocus('#picks [data-sym="' + sym + '"]'); });
$('cur').addEventListener('click', (e) => { const b = e.target.closest('[data-cur]'); if (!b) return; S.cfg.cur = b.getAttribute('data-cur'); saveCfg(); renderAll(true); if (S.cfg.cur === 'idr' && !fxRate()) setText('stat', 'Kurs rupiah belum tersedia: angka tetap dalam dolar AS'); });
$('themes').addEventListener('click', (e) => { const b = e.target.closest('[data-theme-btn]'); if (!b || THEMES.indexOf(b.getAttribute('data-theme-btn')) < 0) return; S.cfg.theme = b.getAttribute('data-theme-btn'); saveCfg(); renderAll(true); });
$('map').addEventListener('pointermove', (e) => { const p = mapAt(e), k = p ? p.sym : ''; $('map').style.cursor = p ? 'pointer' : 'default'; if (k !== mapHover) { setMapHover(k); drawMap(lastRows); } mapTip(p); });
$('map').addEventListener('pointerleave', () => { if (mapHover) { setMapHover(''); drawMap(lastRows); } mapTip(null); });
$('map').addEventListener('click', (e) => { const p = mapAt(e); if (p) select(p.sym); });
$('det').addEventListener('change', (e) => {
    const id = e.target && e.target.id, sym = S.sel, m = Object.assign({}, S.man[sym]);
    if (id === 'm-pakd') { if (e.target.value) m.pakd = e.target.value; else delete m.pakd; }
    else if (id === 'm-etf') { if (e.target.value) m.etf = e.target.value === 'ya'; else delete m.etf; }
    else if (id === 'm-unlock') { const v = numOr(e.target.value); if (v != null && v >= 0 && v <= 100) m.unlock = v; else delete m.unlock; }
    else if (id === 'm-accr') { const v = numOr(e.target.value); if (v != null) m.accr = clamp(Math.round(v), 0, 3); else delete m.accr; }
    else return;
    S.man[sym] = cleanMan(m); lsSet(LS.man, S.man);
    renderLists(); renderDetail(true); renderPlan(Date.now()); refocus('#' + id);
});
$('det').addEventListener('input', (e) => {
    const id = e.target && e.target.id, k = id === 't-bull' ? 'bull' : id === 't-bear' ? 'bear' : id === 't-kill' ? 'kill' : '';
    if (!k) return;
    const cur = S.th[S.sel] || Object.assign({ bull: '', bear: '', kill: '', rev: 0 }, THESIS0[S.sel] || {});
    cur[k] = String(e.target.value).slice(0, 600); S.th[S.sel] = cur; saveThSoon();
});
$('det').addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target && e.target.id === 'ai-q') { e.preventDefault(); aiFree(S.sel, e.target.value); } });
// Tab rincian mengikuti pola tab W3C (ARIA Authoring Practices): panah kiri/kanan, Home, End memindahkan dan langsung membuka tab.
$('det').addEventListener('keydown', (e) => {
    const t = e.target && e.target.closest ? e.target.closest('[role="tab"]') : null;
    if (!t) return;
    const i = TAB_KEYS.indexOf(t.getAttribute('data-t')), n = TAB_KEYS.length, j = e.key === 'ArrowRight' ? (i + 1) % n : e.key === 'ArrowLeft' ? (i + n - 1) % n : e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : -1;
    if (i < 0 || j < 0) return;
    e.preventDefault(); S.tab = TAB_KEYS[j]; renderDetail(true); refocus('#tab-' + TAB_KEYS[j]); if (S.tab === 'dana') loadDepth(S.sel);
});
$('det').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    const sym = S.sel, a = S.ai[sym], back = qOf(b);
    setTimeout(() => { if (back && !document.body.contains(b)) refocus(back); }, 0);
    if (b.hasAttribute('data-t')) { if (TAB_KEYS.indexOf(b.getAttribute('data-t')) >= 0) { S.tab = b.getAttribute('data-t'); renderDetail(true); if (S.tab === 'dana') loadDepth(sym); } }
    else if (b.hasAttribute('data-r')) { S.cfg.range = b.getAttribute('data-r'); saveCfg(); chartHoverReset(); renderDetail(true); }
    else if (b.hasAttribute('data-s')) { S.cfg.sub = b.getAttribute('data-s'); saveCfg(); renderDetail(true); }
    else if (b.id === 'ch-log') { S.cfg.log = !S.cfg.log; saveCfg(); renderDetail(true); }
    else if (b.id === 'bkt-tog') { const i = S.bkt.indexOf(sym); if (i >= 0) S.bkt.splice(i, 1); else if (S.bkt.length < 15) S.bkt.push(sym); lsSet(LS.bkt, S.bkt); renderLists(); renderDetail(true); renderPlan(Date.now()); }
    else if (b.id === 'gh-go') loadGh(sym);
    else if (b.id === 't-rev') { const cur = S.th[sym] || Object.assign({ bull: '', bear: '', kill: '', rev: 0 }, THESIS0[sym] || {}); cur.rev = Date.now(); S.th[sym] = cur; lsSet(LS.th, S.th); renderDetail(true); }
    else if (b.id === 'ai-go') aiResearch(sym);
    else if (b.id === 'ai-tidy') aiTidy(sym);
    else if (b.id === 'kom-go') aiComment(sym);
    else if (b.id === 'vd-open') { S.tab = 'analisa'; renderDetail(true); }
    else if (b.id === 'vc-copy') {                                   // isi kolom catatan tesis yang masih kosong dari rantai nilai; tulisan pengguna tidak ditimpa
        const now = Date.now(), c = coinOf(sym), d = dataOf(sym, now), dr = valueCase(c, d, assess(c, d)).draf, cur = S.th[sym] || Object.assign({ bull: '', bear: '', kill: '', rev: 0 }, THESIS0[sym] || {});
        ['bull', 'bear', 'kill'].forEach((k) => { if (!cur[k] && dr[k]) cur[k] = dr[k]; });
        S.th[sym] = cur; lsSet(LS.th, S.th); S.tab = 'catatan'; renderDetail(true); refocus('#tab-catatan');
    }
    else if (b.id === 'ai-ask') { const q = $('ai-q'); if (q) aiFree(sym, q.value); }
    else if (b.id === 'ai-kill' && a && a.v) { const cur = S.th[sym] || Object.assign({ bull: '', bear: '', kill: '', rev: 0 }, THESIS0[sym] || {}); cur.kill = str((cur.kill ? cur.kill + ' ' : '') + a.v.kill.join('; '), 600); S.th[sym] = cur; lsSet(LS.th, S.th); renderDetail(true); }
    else if (b.id === 'ai-apply' && a && a.v) {
        const m = Object.assign({}, S.man[sym]), u = a.v.usul;
        if (u.etf != null) m.etf = u.etf; if (u.unlock != null) m.unlock = u.unlock; if (u.accr != null) m.accr = u.accr;
        S.man[sym] = cleanMan(m); lsSet(LS.man, S.man); renderLists(); renderDetail(true);
    }
});
$('add-go').addEventListener('click', () => {
    const err = addCoin({ sym: $('add-sym').value, name: $('add-name').value, cg: low($('add-cg').value), type: $('add-type').value, ll: [$('add-ll').value] });
    setText('add-note', err || 'Ditambahkan. Datanya sedang dimuat; koin baru tetap harus melewati saringan.');
    if (!err) ['add-sym', 'add-name', 'add-cg', 'add-ll'].forEach((id) => { $(id).value = ''; });
});
$('cand-go').addEventListener('click', () => aiCandidates());
$('cand').addEventListener('click', (e) => {
    const b = e.target.closest('[data-cand]'), k = b && S.cand && S.cand.list && S.cand.list[Number(b.getAttribute('data-cand'))];
    if (!k) return;
    const err = addCoin({ sym: k.sym, name: k.name, cg: k.cg, type: k.type, ll: [k.name] });
    if (err) { b.textContent = err; b.disabled = true; } else { S.cand.list = S.cand.list.filter((x) => x !== k); renderCand(); }
});
['pl-dana', 'pl-kripto', 'pl-inti', 'pl-bulan'].forEach((id) => $(id).addEventListener('input', () => {
    const v = numOr($(id).value), k = id.slice(3);
    S.cfg.plan[k] = v != null && v >= 0 ? v : 0; saveCfg(); renderPlan(Date.now());
}));
$('pl-auto').addEventListener('click', () => {
    const now = Date.now();
    S.bkt = S.coins.filter((c) => c.sym !== 'BTC' && c.sym !== 'ETH').map((c) => ({ s: c.sym, A: assess(c, dataOf(c.sym, now)) })).filter((x) => x.A.status === 'lolos').sort((a, b) => b.A.ord - a.A.ord).slice(0, 6).map((x) => x.s);
    lsSet(LS.bkt, S.bkt); renderAll();
});
$('ai-save').addEventListener('click', () => {
    const k = $('ai-key').value.trim(), md = low($('ai-model').value), cap = numOr($('ai-cap').value), keep = $('ai-keep').checked;
    if (k) { const err = saveKey(k, keep); if (err) { setText('ai-note', err); return; } }
    else if (keep && S.key) lsSet(LS.key, S.key); else { try { localStorage.removeItem(LS.key); } catch (e) { /* tidak tersimpan */ } }
    if (/^[a-z0-9][a-z0-9.-]{2,60}$/.test(md)) S.cfg.model = md;
    if (cap != null && cap >= 0 && cap <= 500) S.cfg.cap = cap;
    $('ai-key').value = ''; saveCfg(); renderAll(true);
});
$('ai-mode').addEventListener('click', (e) => { const b = e.target.closest('[data-m]'); if (!b) return; S.cfg.model = b.getAttribute('data-m'); $('ai-model').value = S.cfg.model; S.aiTestRes = null; saveCfg(); renderAll(true); refocus('#ai-mode [data-m="' + S.cfg.model + '"]'); });
$('ai-test').addEventListener('click', () => aiTest());
$('set-close').addEventListener('click', closeSet);
$('set').addEventListener('click', (e) => { if (e.target !== $('set')) return; const r = $('set').getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) closeSet(); });     // klik di luar laci menutupnya
// Tombol yang bisa muncul di beberapa tempat: buka pengaturan, pasang kunci di tempat, hentikan AI, tutup kartu "Mulai dari sini".
document.addEventListener('click', (e) => {
    const t = e.target && e.target.closest ? e.target : null; if (!t) return;
    if (t.closest('[data-ai-stop]')) { aiStop(); return; }
    if (t.closest('#makro-go')) { aiMakro(); return; }
    if (t.closest('#lab-go')) { labRun(); return; }
    const kc = t.closest('#kor .symb'); if (kc) { select(kc.getAttribute('data-sym')); const dt = $('det'); if (dt && dt.scrollIntoView) dt.scrollIntoView(); return; }
    if (t.closest('[data-set-open]') || t.closest('#ai-chip') || t.closest('#set-open')) { openSet(); return; }
    if (t.closest('#mulai-tutup')) { S.cfg.seen = true; saveCfg(); renderStart(); refocus('#nav a'); return; }
    const ks = t.closest('[data-key-save]');
    if (ks) {
        const id = ks.getAttribute('data-key-save'), inp = $(id), keep = $(id + '-keep'), err = saveKey(inp ? inp.value : '', !!(keep && keep.checked));
        if (err) { const n = ks.parentNode.querySelector('[data-key-note]'); if (n) n.textContent = err; if (inp) inp.focus(); } else { renderAll(true); setText('live', 'Kunci AI terpasang.'); }
    }
});
document.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target && e.target.hasAttribute && e.target.hasAttribute('data-key-in')) { e.preventDefault(); const b = document.querySelector('[data-key-save="' + e.target.id + '"]'); if (b) b.click(); } });
$('ai-forget').addEventListener('click', () => { S.key = ''; S.aiSt = ''; S.aiTestRes = null; try { sessionStorage.removeItem(LS.key); localStorage.removeItem(LS.key); } catch (e) { /* tidak ada yang dihapus */ } $('ai-key').value = ''; $('ai-keep').checked = false; renderAll(true); });
$('data-save').addEventListener('click', () => {
    const k = $('cg-key').value.trim(), fx = numOr($('fx-man').value);
    if (k && /^[\x21-\x7e]{8,120}$/.test(k)) { S.cgKey = k; lsSet(LS.cgk, k); $('cg-key').value = ''; }
    S.cfg.fx = fx != null && fx > 5000 && fx < 100000 ? fx : null; saveCfg(); renderAll();
    if (k && (!S.tre.BTC || S.tre.BTC.err)) loadTreasury().then(() => renderAll());       // kunci CoinGecko baru: coba lagi kas perusahaan
});
$('cg-forget').addEventListener('click', () => { S.cgKey = ''; try { localStorage.removeItem(LS.cgk); } catch (e) { /* tidak ada yang dihapus */ } $('cg-key').value = ''; renderSettings(); $('cg-key').focus(); setText('live', 'Kunci CoinGecko dihapus.'); });
$('data-export').addEventListener('click', () => {
    const data = { aplikasi: APP_VER, dibuat: new Date().toISOString(), isian: S.man, tesis: S.th, risetAI: S.ai, ramalan: S.fc, keranjang: S.bkt, rencana: S.cfg.plan, koinTambahan: S.coins.filter((c) => c.custom), faktaMakroAI: S.makro };
    const a = document.createElement('a'), d = new Date();
    a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 1)], { type: 'application/json' }));
    a.download = 'i2-catatan-' + d.getFullYear() + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0') + '.json';
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
});
$('test-go').addEventListener('click', () => runSelfTest());
let rsT = 0;
const redraw = () => { drawMap(lastRows); if (S.tab === 'btc') drawChart(S.sel); pcDraw(); drawRisk(); drawLab(); };
window.addEventListener('resize', () => { clearTimeout(rsT); rsT = setTimeout(redraw, 150); });

// Navigasi bagian: tandai bagian yang sedang dilihat (jangkar terakhir yang sudah lewat tepi atas layar)
let navT = 0;
function navMark() {
    navT = 0;
    let cur = '';
    document.querySelectorAll('#nav a').forEach((a) => { const el = $(a.getAttribute('href').slice(1)); if (el && (!cur || el.getBoundingClientRect().top <= 96)) cur = a.getAttribute('href'); });
    const all = document.querySelectorAll('#nav a');
    if (all.length && window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) cur = all[all.length - 1].getAttribute('href');      // sudah di dasar halaman
    document.querySelectorAll('#nav a').forEach((a) => { const on = a.getAttribute('href') === cur; a.classList.toggle('on', on); if (on) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); });
}
window.addEventListener('scroll', () => { if (!navT) navT = setTimeout(navMark, 120); }, { passive: true });

// Lapisan data, AI, dan kuantum hanya mengumumkan peristiwa; di sinilah peristiwa itu disambungkan ke tampilan.
function wireBus() {
    on('render', renderAll); on('render:soon', renderSoon); on('render:detail', renderDetail); on('render:stat', renderStat);
    on('render:lab', renderLab); on('render:settings', renderSettings); on('render:arus', renderArus); on('render:aichip', renderAiChip); on('render:cand', renderCand);
}
function init() {
    wireBus();
    aiBudLoad(); loadState();
    $('ai-keep').checked = !!lsGet(LS.key, '');
    pcWire();
    renderStatic(); renderBacktest(); renderAll(); navMark();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(redraw).catch(() => { /* huruf bawaan dipakai */ });      // kanvas digambar ulang setelah huruf siap
    loadAll(false);
}
init();
