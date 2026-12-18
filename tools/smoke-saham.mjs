// Uji asap halaman saham: build dari data tiruan, buka di Chromium (layar lebar dan ponsel), periksa bahwa halaman hidup tanpa jaringan.
//  Jalankan: node tools/smoke-saham.mjs
import { createRequire } from 'node:module';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { buildMarketHtml } from '../build.mjs';
import { fixtureMarket } from '../tests/fixtures/market.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const data = fixtureMarket(), { html } = await buildMarketHtml(data);
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'i2-saham-')), file = path.join(dir, 'saham-uji.html');
fs.writeFileSync(file, html);

const fails = [], check = (ok, what) => { if (!ok) fails.push(what); };
const browser = await chromium.launch();
for (const [label, viewport] of [['layar lebar', { width: 1366, height: 900 }], ['ponsel', { width: 390, height: 844 }]]) {
    const ctx = await browser.newContext({ viewport }), page = await ctx.newPage(), errs = [], reqs = [];
    page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
    page.on('pageerror', (e) => errs.push(String(e && e.message)));
    page.on('request', (r) => { if (!/^(file|data):/.test(r.url())) reqs.push(r.url()); });
    await page.goto(pathToFileURL(file).href);
    const t = (sel) => page.locator(sel).innerText();
    check((await page.locator('#tbl tbody tr').count()) === data.stocks.length, `${label}: jumlah baris tabel tidak sama dengan jumlah saham`);
    check(/Data per \d+ \w+ \d{4}/.test(await t('#stat')), `${label}: tanggal data tidak tampil`);
    check(/Indeks Uji/.test(await t('#ring')), `${label}: ringkasan pasar kosong`);
    check(/Riwayat terlalu pendek/.test(await t('#tbl')), `${label}: saham berriwayat pendek tidak ditandai`);
    check((await page.locator('#tbl .chip.wrn', { hasText: 'data ?' }).count()) === 1, `${label}: tanda mutu data tidak tampil tepat sekali`);
    await page.locator('#tbl [data-code="CCCC"] .symb').click();
    check(/CCCC/.test(await t('#det h2')), `${label}: klik baris tidak membuka rincian`);
    check(/mengalahkan indeks/.test(await t('#det')), `${label}: rekam jejak CCCC tidak terbaca`);
    const ink = () => page.evaluate(() => ['cv-harga', 'cv-rel'].map((id) => { const c = document.getElementById(id), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i]) n++; return n; }));
    check((await ink()).every((n) => n > 2000), `${label}: grafik kosong`);
    await page.locator('#det [data-range="0"]').click();
    check((await page.locator('#det [data-range="0"].on').count()) === 1 && (await ink()).every((n) => n > 2000), `${label}: tombol rentang tidak bekerja`);
    await page.locator('#tbl [data-code="EEEE"] .symb').click();
    check(/tidak ikut uji mundur/.test(await t('#det')), `${label}: peringatan lompatan harga tidak tampil di rincian`);
    await page.locator('#sort [data-sort="abjad"]').click();
    check((await page.locator('#tbl tbody tr').first().getAttribute('data-code')) === 'AAAA', `${label}: urutan A–Z salah`);
    await page.locator('#f-sektor').selectOption('Energi');
    check((await page.locator('#tbl tbody tr').count()) === 2, `${label}: saringan sektor salah`);
    check(/Klaim 1/.test(await t('#uji')) && /Klaim 2/.test(await t('#uji')) && /EEEE/.test(await t('#uji')), `${label}: uji mundur tidak lengkap`);
    await page.locator('[data-theme-btn="terang"]').click();
    check((await page.getAttribute('body', 'data-theme')) === 'terang', `${label}: tema tidak berganti`);
    await page.reload();
    check((await page.getAttribute('body', 'data-theme')) === 'terang' && /EEEE/.test(await t('#det h2')), `${label}: pilihan tidak diingat sesudah muat ulang`);
    check((await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)) <= 0, `${label}: halaman melebar ke samping`);
    check(!reqs.length, `${label}: halaman membuka koneksi (${reqs[0]})`);
    check(!errs.length, `${label}: galat konsol (${errs[0]})`);
    await ctx.close();
}
// Pasar kedua: mata uang lain, nama indeks yang memuat "&", kode saham bertitik, dan tautan antarhalaman.
{
    const usd = { ...data, market: 'uji-dua', short: 'UJ2', currency: 'GBX', bench: { ...data.bench, name: 'S&P Uji' }, stocks: data.stocks.map((s) => (s.code === 'CCCC' ? { ...s, code: 'CC.C' } : s)) };
    const markets = [{ market: 'uji', short: 'UJI' }, { market: 'uji-dua', short: 'UJ2' }];
    const file2 = path.join(dir, 'saham-uji-dua.html');
    fs.writeFileSync(file2, (await buildMarketHtml(usd, { markets })).html);
    const page = await browser.newPage(), errs = [];
    page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
    page.on('pageerror', (e) => errs.push(String(e && e.message)));
    await page.goto(pathToFileURL(file2).href);
    const body = await page.locator('body').innerText();
    check(/S&P Uji/.test(body) && !/&amp;/.test(body), 'pasar kedua: nama indeks dengan "&" tampil salah');
    check(/\dp\b/.test(await page.locator('#tbl').innerText()) && !/GBX/.test(body), 'pasar kedua: harga dalam pence tidak ditulis dengan "p"');
    check((await page.locator('#pasar a[href="saham-uji.html"]:not(.on)').count()) === 1 && (await page.locator('#pasar a.on[href="saham-uji-dua.html"]').count()) === 1 && (await page.locator('#pasar a[href="index.html"]').count()) === 1, 'pasar kedua: deret tombol antarhalaman salah');
    await page.locator('#tbl [data-code="CC.C"] .symb').click();
    check(/CC\.C/.test(await page.locator('#det h2').innerText()), 'pasar kedua: saham berkode titik tidak bisa dibuka');
    check(!errs.length, `pasar kedua: galat konsol (${errs[0]})`);
    await page.close();
}
await browser.close();
fs.rmSync(dir, { recursive: true, force: true });
if (fails.length) { console.error('UJI ASAP SAHAM GAGAL:\n  ' + fails.join('\n  ')); process.exit(1); }
console.log('Uji asap halaman saham lulus (layar lebar dan ponsel).');
