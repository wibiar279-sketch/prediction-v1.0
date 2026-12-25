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
const errors = [], fails = [], minta = [];
const awasi = (p) => { p.on('pageerror', (e) => errors.push('pageerror: ' + e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|net::ERR|WebSocket/.test(m.text())) errors.push('console: ' + m.text()); }); };
awasi(page);
await mockNetwork(page, { ai: aiSse(KOMENTAR), log: minta });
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
// keterangan gambar mengikuti lebar candle: garis saat sangat sempit, berongga saat lebar
const klik = async (k, n) => { for (let i = 0; i < n; i++) await page.locator(`#pc-tools [data-pc="${k}"]`).click(); };
await klik('reset', 1); await klik('in', 6); await want('#pc-legend', /naik \(berongga\).*turun \(terisi\).*pita 90%/, 'Keterangan candle lebar'); await snap('#sec-grafik + section', 'grafik-lebar');
await klik('out', 14); await want('#pc-legend', /^harga penutupan/, 'Keterangan candle sangat sempit'); await klik('reset', 1);
{ const lg = await txt('#pc-legend'); if (!/naik \((berongga|hijau)\)/.test(lg) && !(mobile && /harga penutupan/.test(lg))) fails.push('Keterangan candle bawaan: ' + lg); console.log('Keterangan candle bawaan:', lg); }
// jeda (grafik keluar layar) lalu kembali: candle selama jeda diminta lagi lewat REST sebelum aliran langsung dilanjutkan
await page.locator('#pc-cmp [data-cmp="BTC"]').click(); await page.waitForTimeout(700);
minta.length = 0; await page.evaluate(() => window.scrollTo(0, 0)); await page.waitForTimeout(500); await want('#pc-live', /dijeda/, 'Grafik tidak dijeda saat keluar layar');
await page.locator('#pc').scrollIntoViewIfNeeded(); await page.waitForTimeout(900); await want('#pc-live', /langsung/, 'Grafik tidak tersambung lagi sesudah jeda');
for (const s of ['SOL', 'BTC']) if (!minta.some((u) => u.endsWith(`symbol=${s}USDT&interval=1h&limit=3`))) fails.push(`Candle ${s} selama jeda tidak ditambal: ` + minta.join(' ').slice(0, 300));
await page.locator('#pc-cmp [data-cmp="-"]').click();
for (const k of ['garis', 'candle', 'log', 'log', 'ema', 'ema', 'cone', 'cone', 'out', 'in', 'reset']) await page.locator(`#pc-tools [data-pc="${k}"]`).click();
await page.locator('#pc').hover({ position: { x: 300, y: 150 } }); await page.waitForTimeout(150);
await snap('#sec-grafik + section', 'grafik');

// Keadaan pasar: catatan sejarah berangka, tanpa ajakan; kurs rupiah menyebut asal dan tanggalnya; semua koin tergambar di peta
await want('#mk-read', /dari \d+ minggu.*Dihitung dari penutupan mingguan Binance/, 'Catatan sejarah penurunan Bitcoin'); if (/membeli/i.test(await txt('#mk-read'))) fails.push('Keadaan pasar memuat ajakan membeli');
const judulIdr = (p) => p.locator('#cur [data-cur="idr"]').getAttribute('title');
if (!/Kurs Rp16\.650 per US\$ \(open\.er-api\.com, diambil \d+ \S+ 20\d\d\)/.test(await judulIdr(page))) fails.push('Judul tombol IDR: ' + await judulIdr(page));
if (await txt('#map-kurang') || await page.locator('#map-tunggu').isVisible()) fails.push('Peta koin melaporkan data kurang padahal semua sumber hidup');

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
// Yang sedang diketik di kotak kunci Fakta makro tidak hilang saat bagiannya digambar ulang.
await page.locator('#ai-key5').focus(); await page.keyboard.type('sk-ant-sebagian'); await page.evaluate(() => window.dispatchEvent(new StorageEvent('storage', { key: 'i1_cfg_v1' }))); await page.waitForTimeout(400);
if ((await page.locator('#ai-key5').inputValue()) !== 'sk-ant-sebagian' || (await page.evaluate(() => document.activeElement.id)) !== 'ai-key5') fails.push('Fakta makro: kunci yang sedang diketik atau fokusnya hilang saat digambar ulang');
await page.locator('#ai-key5').fill('');
await page.locator('#set-open').click(); await page.locator('#ai-key').fill('sk-ant-kunci-tiruan-untuk-uji-asap-0000'); await page.locator('#ai-save').click();
await page.locator('#ai-test').click(); await page.waitForTimeout(500); await want('#ai-test-res', /Kunci diterima/, 'Tes sambungan AI gagal');
// kunci CoinGecko bisa dihapus lagi
const cg = () => page.evaluate(() => localStorage.getItem('i1_cg_key'));
if (await page.locator('#cg-forget').isEnabled()) fails.push('Tombol hapus kunci CoinGecko hidup padahal belum ada kunci');
await page.locator('#cg-key').fill('CG-kuncitiruan0000'); await page.locator('#data-save').click(); await page.waitForTimeout(200); if (!/kuncitiruan/.test(await cg())) fails.push('Kunci CoinGecko tidak tersimpan');
await page.locator('#cg-forget').click(); if (await cg() !== null || await page.locator('#cg-forget').isEnabled()) fails.push('Kunci CoinGecko tidak terhapus');
await snap('#set', 'pengaturan');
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

// 5. Ganti tema, lalu uji diri bawaan halaman
if (shots) await page.screenshot({ path: path.join(shots, 'halaman-anggur.png'), fullPage: true });
await page.locator('#themes [data-theme-btn="malam"]').click(); await page.waitForTimeout(400);
if (await page.evaluate(() => document.body.getAttribute('data-theme')) !== 'malam') fails.push('Tema malam tidak aktif');
if (shots) { await snap('#sec-grafik + section', 'grafik-malam'); await snap('#sec-risiko + section', 'risiko-malam'); await snap('#sec-lab + section', 'lab-malam'); await page.screenshot({ path: path.join(shots, 'halaman-malam.png'), fullPage: true }); }
await page.evaluate(() => { document.querySelectorAll('details').forEach((d) => { d.open = true; }); });
await page.locator('#test-go').click();
await page.waitForFunction(() => /\d+ dari \d+ uji/.test(document.querySelector('#test').textContent), null, { timeout: 60000 }).catch(() => fails.push('Uji diri tidak selesai'));
const test = await page.locator('#test').innerText(), head = /(\d+) dari (\d+) uji/.exec(test);
if (!head || head[1] !== head[2]) fails.push('Uji diri: ' + test.split('\n').filter((l) => /✕/.test(l)).join(' | ').slice(0, 600));
console.log('Uji diri:', test.split('\n')[0].slice(0, 200));
// lebar halaman tidak boleh meluber ke samping
// Menekan tombol AI lewat papan ketik: selama dan sesudah bekerja fokusnya di judul, bukan hilang ke <body> dan bukan di tombol berbayar.
for (const [tombol, wadah] of [['#makro-go', '#arus'], ['#cand-go', '#cand']]) {
    await page.locator(tombol).focus(); await page.keyboard.press('Enter'); const fokus = () => page.evaluate(() => document.activeElement.tagName); const saat = await fokus();
    await page.waitForFunction((w) => !document.querySelector(w + ' [data-ai-stop]'), wadah, { timeout: 15000 }).catch(() => fails.push(tombol + ' tidak pernah selesai')); await page.waitForTimeout(200); const usai = await fokus();
    if (!/^H[2-4]$/.test(saat) || !/^H[2-4]$/.test(usai)) fails.push(`Fokus ${tombol}: ${saat} lalu ${usai}`);
}
const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
if (over > 2) fails.push('Halaman meluber ke samping ' + over + 'px');
// 6. Sumber data gagal: yang tidak ada ditulis tidak ada, bukan dinilai atau digambar
const gagal = async (fail, tunggu, nama) => {
    const p = await (await browser.newContext({ viewport: page.viewportSize() })).newPage(); awasi(p); await mockNetwork(p, { fail }); await p.goto(pathToFileURL(file).href);
    await p.waitForFunction((s) => new RegExp(s).test(document.querySelector('#stat').textContent), tunggu, { timeout: 30000 }).catch(() => fails.push(nama + ': status tidak pernah menjadi ' + tunggu)); await p.waitForTimeout(400);
    if (shots) await p.screenshot({ path: path.join(shots, 'gagal-' + nama + '.png'), fullPage: true });
    return { p, ada: async (sel, re, what) => { const t = await p.locator(sel).first().textContent(); if (!re.test(t)) fails.push(`${nama}: ${what}: "${t.trim().slice(0, 200)}"`); } };
};
{
    const { p, ada } = await gagal(['binance', 'coingecko', 'coinpaprika', 'llama.fi', 'er-api', 'newyorkfed', 'gold-api'], '^Belum ada data', 'semua');
    await ada('#mk', /Riwayat harga gagal dimuat/, 'kartu Bitcoin'); await ada('#map-kurang', /^\d+ koin tidak digambar: data kurang/, 'catatan peta'); await ada('#src-stat', /gold-api\.com tidak terjangkau(?! \(harga emas)/, 'cadangan PAXG dijanjikan');
    const kurs = await p.locator('meta[name="i2-kurs"]').getAttribute('content'); if (kurs) { await ada('#src-stat', /Kurs yang dipakai: Rp[\d.]+ per US\$ \(cadangan di berkas ini, \d+ \S+ 20\d\d\)/, 'asal kurs'); if (!/cadangan di berkas ini, \d+ \S+ 20\d\d/.test(await judulIdr(p))) fails.push('semua: judul tombol IDR: ' + await judulIdr(p)); }
    await p.context().close();
}
{
    const { p, ada } = await gagal(['api.llama.fi'], 'sumber gagal: .*fee', 'fee');
    await ada('#vd-open', /Belum bisa diputuskan: data fee belum masuk.*Skor sementara/, 'putusan tanpa data fee'); if (!await p.locator('#map-tunggu').isVisible()) fails.push('fee: keterangan peta untuk data fee yang belum masuk tidak tampil');
    await p.context().close();
}
await browser.close();
if (errors.length) console.log('GALAT KONSOL:\n' + [...new Set(errors)].slice(0, 20).join('\n'));
if (fails.length) console.log('GAGAL:\n' + fails.join('\n'));
if (errors.length || fails.length) process.exit(1);
console.log('Uji asap lulus:', path.relative(ROOT, file), mobile ? '(lebar ponsel)' : '');
