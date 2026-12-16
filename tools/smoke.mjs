// Uji asap: buka hasil build di Chromium tanpa kepala dengan jaringan tiruan, lalu periksa bahwa tiap bagian benar-benar terisi
// dan tidak ada galat di konsol. Pemakaian: node tools/smoke.mjs [berkas.html] [--shot gambar.png]
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { mockNetwork } from './mock-network.mjs';

// require(): Playwright bisa terpasang global (NODE_PATH) atau lokal; import ESM tidak membaca NODE_PATH.
const { chromium } = createRequire(import.meta.url)('playwright');
const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const args = process.argv.slice(2), shotAt = args.indexOf('--shot');
const shot = shotAt >= 0 ? args.splice(shotAt, 2)[1] : null;
const file = path.resolve(args[0] || path.join(ROOT, 'dist', 'index.html'));

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
const errors = [];
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|net::ERR/.test(m.text())) errors.push('console: ' + m.text()); });
await mockNetwork(page);
await page.goto(pathToFileURL(file).href);
await page.waitForFunction(() => document.querySelectorAll('#tbl tr[data-sym]').length > 10, null, { timeout: 30000 });
await page.waitForTimeout(2500);

const fails = [];
const need = async (sel, what, min = 40) => { const n = await page.evaluate((s) => { const el = document.querySelector(s); return el ? el.textContent.trim().length : -1; }, sel); if (n < min) fails.push(`${what} (${sel}) kosong atau tidak ada: ${n}`); };
for (const [sel, what] of [['#mk', 'Keadaan pasar'], ['#picks', 'Kandidat'], ['#det', 'Rincian koin'], ['#kor', 'Korelasi'], ['#arus', 'Makro'], ['#lab', 'Lab kuantum'], ['#plan', 'Rencana'], ['#fc', 'Rapor AI']]) await need(sel, what);
if (await page.locator('#sec-grafik').count()) { await need('#pc-read', 'Bacaan grafik pro', 20); await need('#risk', 'Meja risiko'); }

// tiap tab rincian harus bisa dibuka tanpa galat
const tabs = await page.locator('#det [role=tab]').count();
for (let i = 0; i < tabs; i++) { await page.locator('#det [role=tab]').nth(i).click(); await page.waitForTimeout(150); }
// uji diri bawaan halaman
await page.evaluate(() => { document.querySelectorAll('details').forEach((d) => { d.open = true; }); });
await page.locator('#test-go').click();
await page.waitForFunction(() => /lulus|gagal/i.test(document.querySelector('#test').textContent), null, { timeout: 60000 }).catch(() => fails.push('Uji diri tidak selesai'));
const test = await page.locator('#test').innerText();
const bad = test.split('\n').filter((l) => /✗|GAGAL/.test(l));
if (bad.length) fails.push('Uji diri: ' + bad.join(' | ').slice(0, 600));
console.log('Uji diri:', test.split('\n')[0].slice(0, 200));
if (shot) await page.screenshot({ path: shot, fullPage: true });
await browser.close();
if (errors.length) console.log('GALAT KONSOL:\n' + [...new Set(errors)].slice(0, 20).join('\n'));
if (fails.length) console.log('GAGAL:\n' + fails.join('\n'));
if (errors.length || fails.length) process.exit(1);
console.log('Uji asap lulus:', path.relative(ROOT, file));
