// Uji asap: buka hasil build di Chromium tanpa kepala dengan jaringan tiruan, lalu periksa bahwa tiap bagian benar-benar terisi,
// grafik langsung menerima candle, lab kuantum selesai, jalur streaming AI bekerja, dan tidak ada galat di konsol.
// Pemakaian: node tools/smoke.mjs [berkas.html] [--shots folder] [--mobile]
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { aiSse, mockNetwork } from './mock-network.mjs';

// require(): Playwright bisa terpasang global (NODE_PATH) atau lokal; import ESM tidak membaca NODE_PATH.
const { chromium } = createRequire(import.meta.url)('playwright');
const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const args = process.argv.slice(2), take = (flag, hasVal) => { const i = args.indexOf(flag); return i < 0 ? null : hasVal ? args.splice(i, 2)[1] : (args.splice(i, 1), true); };
const shots = take('--shots', true), mobile = take('--mobile', false);
const file = path.resolve(args[0] || path.join(ROOT, 'dist', 'index.html'));
if (shots) fs.mkdirSync(shots, { recursive: true });

const KOMENTAR = JSON.stringify({ sikap: 'SETUJU', alasanSikap: 'Bacaan aturan sudah seimbang.', poin: [{ judul: 'Daya tahan', isi: 'Jawaban tiruan lewat aliran: daya tahan dinilai dari bacaan aturan.', rujukan: ['bacaanAturan.putusan'] }, { judul: 'Risiko utama', isi: 'Jawaban tiruan lewat aliran: risiko mengikuti penjelasan aturan.', rujukan: ['bacaanAturan.penjelasan'] }], bertentangan: [], cekDulu: [] });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 }, deviceScaleFactor: shots ? 2 : 1 });
const errors = [], fails = [];
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|net::ERR|WebSocket/.test(m.text())) errors.push('console: ' + m.text()); });
await mockNetwork(page, { ai: aiSse(KOMENTAR) });
await page.goto(pathToFileURL(file).href);
await page.waitForFunction(() => document.querySelectorAll('#tbl tr[data-sym]').length > 10, null, { timeout: 30000 });
await page.waitForTimeout(2500);

const txt = (sel) => page.evaluate((s) => { const el = document.querySelector(s); return el ? el.textContent.trim() : null; }, sel);
const need = async (sel, what, min = 40) => { const t = await txt(sel); if (t == null || t.length < min) fails.push(`${what} (${sel}) kosong atau tidak ada`); };
const want = async (sel, re, what) => { const t = await txt(sel); if (t == null || !re.test(t)) fails.push(`${what}: "${String(t).slice(0, 140)}"`); };
// kanvas benar-benar digambar (bukan kosong): hitung piksel yang tidak transparan
const drawn = (sel) => page.evaluate((s) => { const cv = document.querySelector(s); if (!cv || !cv.width) return 0; const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data; let n = 0; for (let i = 3; i < d.length; i += 4 * 13) if (d[i]) n++; return n; }, sel);
const snap = async (sel, name) => { if (!shots) return; const el = page.locator(sel).first(); if (await el.count()) { await el.scrollIntoViewIfNeeded(); await page.waitForTimeout(200); await el.screenshot({ path: path.join(shots, name + '.png') }); } };

for (const [sel, what] of [['#mk', 'Keadaan pasar'], ['#picks', 'Kandidat'], ['#det', 'Rincian koin'], ['#kor', 'Korelasi'], ['#arus', 'Makro'], ['#lab', 'Lab kuantum'], ['#plan', 'Rencana'], ['#fc', 'Rapor AI'], ['#risk', 'Meja risiko'], ['#pc-read', 'Bacaan grafik']]) await need(sel, what, 20);

// 1. Grafik multi-rentang: tersambung langsung, tiap rentang bisa dibuka, kanvasnya terisi, kerucut dan uji majunya terbaca
await page.locator('#sec-grafik').scrollIntoViewIfNeeded(); await page.waitForTimeout(1200);
await want('#pc-live', /langsung/, 'Grafik tidak tersambung langsung');
for (const tf of ['1s', '1m', '1d', '1h']) {
    await page.locator(`#pc-tf [data-tf="${tf}"]`).click(); await page.waitForTimeout(900);
    if (await drawn('#pc') < 1000) fails.push(`Kanvas grafik kosong pada rentang ${tf}`);
    await want('#pc-read', /Kerucut/, `Bacaan kerucut tidak muncul pada rentang ${tf}`);
    await want('#pc-read', /Uji maju|Belum cukup/, `Uji maju kerucut tidak muncul pada rentang ${tf}`);
}
const c1 = await txt('#pc-ohlc'); await page.waitForTimeout(900); const c2 = await txt('#pc-ohlc');
if (c1 === c2) fails.push('Candle berjalan tidak berubah padahal aliran langsung mengirim pembaruan');
for (const k of ['garis', 'candle', 'log', 'log', 'ema', 'ema', 'cone', 'cone', 'out', 'in', 'reset']) await page.locator(`#pc-tools [data-pc="${k}"]`).click();
await page.locator('#pc').hover({ position: { x: 300, y: 150 } }); await page.waitForTimeout(150);
await snap('#sec-grafik + section', 'grafik');

// 2. Rencana beli + meja risiko
await page.locator('#pl-dana').fill('500000000'); await page.locator('#pl-auto').click(); await page.waitForTimeout(600);
for (const re of [/Gejolak setahun/, /Minggu buruk/, /Siapa yang menyumbang risiko/, /Uji tekanan/, /tahun ke depan/]) await want('#risk', re, 'Meja risiko tidak lengkap ' + re);
if (await drawn('#risk-fan') < 1000) fails.push('Kipas risiko tidak tergambar');
await page.locator('#risk-fan').hover({ position: { x: 300, y: 120 } }); await page.waitForTimeout(150);
await snap('#sec-rencana + section', 'rencana'); await snap('#sec-risiko + section', 'risiko');

// 3. Lab kuantum sampai selesai, termasuk VaR
await page.locator('#lab-go').click();
await page.waitForFunction(() => /Putusan:/.test(document.querySelector('#lab').textContent), null, { timeout: 120000 }).catch(() => fails.push('Lab kuantum tidak selesai'));
await want('#lab', /Hitungan biasa \(jawaban pasti\)/, 'VaR kuantum tidak muncul');
if (await drawn('#qv-chart') < 250) fails.push('Grafik skala galat kuantum tidak tergambar');
await snap('#sec-lab + section', 'lab');
// Rapor uji mundur: dua belas klaim, tiap klaim punya putusan tertulis, dan angka dasarnya tampil.
const bt = await page.evaluate(() => ({ rows: document.querySelectorAll('#bt table tbody tr').length, chips: document.querySelectorAll('#bt table .chip').length, tiles: document.querySelectorAll('#bt .tile .v').length, ivl: document.querySelectorAll('#bt .ivl').length, txt: document.getElementById('bt').textContent }));
if (bt.tiles !== 4 || bt.chips < 12 || bt.ivl < 12) fails.push('Rapor uji mundur tidak lengkap: ' + JSON.stringify({ tiles: bt.tiles, chips: bt.chips, ivl: bt.ivl }));
if (/NaN|undefined|null/.test(bt.txt)) fails.push('Rapor uji mundur memuat angka rusak');
await snap('#sec-uji + section', 'uji');

// 4. AI: pasang kunci tiruan, tes sambungan, lalu komentar lewat aliran SSE
await page.locator('#set-open').click(); await page.locator('#ai-key').fill('sk-ant-kunci-tiruan-untuk-uji-asap-0000'); await page.locator('#ai-save').click();
await page.locator('#ai-test').click(); await page.waitForTimeout(500); await want('#ai-test-res', /Kunci diterima/, 'Tes sambungan AI gagal');
await page.locator('#set-close').click();
const tabs = await page.locator('#det [role=tab]').count();
for (let i = 0; i < tabs; i++) { await page.locator('#det [role=tab]').nth(i).click(); await page.waitForTimeout(150); if (await page.locator('#kom-go').isVisible()) break; }
if (await page.locator('#kom-go').isVisible()) { await page.locator('#kom-go').click(); // Hanya menunggu jawabannya. Dulu juga berhenti pada kata "gagal", tetapi tab ini selalu memuat judul "Kenapa bisa gagal",
    // sehingga tunggunya langsung selesai dan pemeriksaan di bawah berpacu dengan aliran jawaban (lulus di mesin cepat, gagal di mesin lambat).
    await page.waitForFunction(() => /Jawaban tiruan lewat aliran/.test(document.querySelector('#det').textContent), null, { timeout: 20000 }).catch(() => null); await want('#det', /Jawaban tiruan lewat aliran/, 'Komentar AI lewat aliran SSE tidak sampai ke layar'); }
else fails.push('Tombol Komentar AI tidak ditemukan');
// rantai nilai: tab pertama, terisi, dan tombol salinnya mengisi catatan tesis yang kosong
await page.locator('#tab-nilai').click(); await page.waitForTimeout(150);
for (const re of [/Mata rantainya, satu per satu/, /Alasan nilainya bisa naik/, /Yang harus terjadi supaya naik/, /Tanda alasannya patah/]) await want('#pane-nilai', re, 'Rantai nilai tidak lengkap ' + re);
if ((await page.locator('#pane-nilai .chain > li').count()) < 3) fails.push('Rantai nilai kurang dari 3 mata rantai');
await snap('#det', 'rantai-nilai');
{ // koin tanpa tesis awal: tombol salin harus mengisi catatan, lalu kembali ke koin semula
    const prev = await page.locator('#tbl tr.coin.sel').getAttribute('data-sym').catch(() => null), row = page.locator('#tbl button.symb[data-sym="AAVE"]');
    if (await row.count()) {
        await row.click(); await page.waitForTimeout(250); await page.locator('#tab-nilai').click(); await page.waitForTimeout(150);
        if (await page.locator('#vc-copy').isEnabled()) { await page.locator('#vc-copy').click(); await page.waitForTimeout(200); if (!(await page.locator('#t-kill').inputValue()).length && !(await page.locator('#t-bull').inputValue()).length) fails.push('Salin ke catatan tesis tidak mengisi apa pun'); }
        else fails.push('Tombol salin rantai nilai mati pada koin tanpa catatan');
        if (prev) { await page.locator('#tbl button.symb[data-sym="' + prev + '"]').click(); await page.waitForTimeout(250); }
    }
}
// tiap tab rincian harus bisa dibuka tanpa galat
for (let i = 0; i < tabs; i++) { await page.locator('#det [role=tab]').nth(i).click(); await page.waitForTimeout(150); }

// 5. Tampilan terang, lalu uji diri bawaan halaman
if (shots) await page.screenshot({ path: path.join(shots, 'halaman-gelap.png'), fullPage: true });
await page.locator('#themes [data-theme-btn="terang"]').click(); await page.waitForTimeout(400);
if (await page.evaluate(() => document.body.getAttribute('data-theme')) !== 'terang') fails.push('Tampilan terang tidak aktif');
if (shots) { await snap('#sec-grafik + section', 'grafik-terang'); await snap('#sec-risiko + section', 'risiko-terang'); await snap('#sec-lab + section', 'lab-terang'); await page.screenshot({ path: path.join(shots, 'halaman-terang.png'), fullPage: true }); }
await page.evaluate(() => { document.querySelectorAll('details').forEach((d) => { d.open = true; }); });
await page.locator('#test-go').click();
await page.waitForFunction(() => /\d+ dari \d+ uji/.test(document.querySelector('#test').textContent), null, { timeout: 60000 }).catch(() => fails.push('Uji diri tidak selesai'));
const test = await page.locator('#test').innerText(), head = /(\d+) dari (\d+) uji/.exec(test);
if (!head || head[1] !== head[2]) fails.push('Uji diri: ' + test.split('\n').filter((l) => /✕/.test(l)).join(' | ').slice(0, 600));
console.log('Uji diri:', test.split('\n')[0].slice(0, 200));
// lebar halaman tidak boleh meluber ke samping
const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
if (over > 2) fails.push('Halaman meluber ke samping ' + over + 'px');
await browser.close();
if (errors.length) console.log('GALAT KONSOL:\n' + [...new Set(errors)].slice(0, 20).join('\n'));
if (fails.length) console.log('GAGAL:\n' + fails.join('\n'));
if (errors.length || fails.length) process.exit(1);
console.log('Uji asap lulus:', path.relative(ROOT, file), mobile ? '(lebar ponsel)' : '');
