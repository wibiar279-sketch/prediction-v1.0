// Uji asap halaman saham dan halaman riset kripto: build dari data tiruan, buka di Chromium (layar lebar dan ponsel), periksa bahwa halaman
//  hidup tanpa jaringan: satu pasar, dua pasar dalam satu berkas, laporan keuangan, data harian + catatan agen, dan mode kripto. Harga langsung
//  kripto diuji dengan Binance dan CoinGecko tiruan.
//  Jalankan: node tools/smoke-saham.mjs
import { createRequire } from 'node:module';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { buildEquityHtml, buildMarketHtml } from '../build.mjs';
import { klikRoute } from './mock-network.mjs';
import { fixtureAgent, fixtureFund, fixtureKini, fixtureKripto, fixtureMarket, fixtureWithDaily } from '../tests/fixtures/market.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const data = fixtureMarket(), { html } = await buildMarketHtml(data);
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'i2-saham-')), file = path.join(dir, 'saham-uji.html');
fs.writeFileSync(file, html);

const fails = [], check = (ok, what) => { if (!ok) fails.push(what); };
// Isi rincian dibagi dalam tab: baca semuanya dengan membuka tab satu per satu, lalu kembali ke tab Harga.
const detail = async (page) => { let all = ''; for (const k of await page.locator('#det [data-tab]').evaluateAll((b) => b.map((x) => x.dataset.tab))) { await page.locator(`#det [data-tab="${k}"]`).click(); all += (await page.locator('#det').innerText()) + '\n'; } await page.locator('#det [data-tab="harga"]').click(); return all; };
const inkOf = (page, ids) => page.evaluate((ids) => ids.map((id) => { const c = document.getElementById(id); if (!c || !c.clientWidth) return 0; const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i]) n++; return n; }), ids);
// Tabel di semua tab rincian yang lebih lebar dari tempatnya: kolom yang terpotong tidak memberi tanda bahwa ia ada.
const terpotong = (page) => page.evaluate(() => { const out = []; for (const tab of [...document.querySelectorAll('#det [data-tab]')].map((x) => x.dataset.tab)) { document.querySelector(`#det [data-tab="${tab}"]`).click(); document.querySelectorAll('#det details').forEach((d) => { d.open = true; }); for (const t of document.querySelectorAll('#det table')) { const x = t.offsetParent ? t.scrollWidth - t.parentElement.clientWidth : 0; if (x > 1) out.push(`${tab}/${t.querySelector('th').textContent} +${x}`); } } document.querySelector('#det [data-tab="harga"]').click(); return out; });
const browser = await chromium.launch();
// Tiap bagian berdiri sendiri (berkas dan konteks peramban sendiri), jadi semuanya berjalan bersamaan.
const parts = [];
parts.push(async () => {
    for (const [label, viewport] of [['layar lebar', { width: 1366, height: 900 }], ['ponsel', { width: 390, height: 844 }]]) {
        const ctx = await browser.newContext({ viewport }), page = await ctx.newPage(), errs = [], reqs = [];
        page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
        page.on('pageerror', (e) => errs.push(String(e && e.message)));
        page.on('request', (r) => { if (!/^(file|data):/.test(r.url())) reqs.push(r.url()); });
        await page.goto(pathToFileURL(file).href);
        const t = (sel) => page.locator(sel).innerText();
        check((await page.locator('#tbl tbody tr').count()) === data.stocks.length, `${label}: jumlah baris tabel tidak sama dengan jumlah saham`);
        check(/Berkas ini potret/.test(await t('#auto')) && /WIB/.test(await t('#auto')) && /Agen AI belum menyala/.test(await t('#auto')) && /Senin–Jumat 19\.41 WIB \(GitHub sering terlambat/.test(await t('#agen')), `${label}: status pembaruan dan agen di kepala halaman salah`);
        check((await page.locator('#pasar').isHidden()) && /Agen belum menyala/.test(await t('#agen')) && /Riwayat hariannya belum cukup[\s\S]*bukan data broker/i.test(await detail(page)), `${label}: tanpa data harian dan tanpa agen, halaman tidak mengatakannya`);
        check(/Penutupan \d+ \w+ \d{4}/.test(await t('#stat')) && /sudah [\d.]+ hari/.test(await t('#auto-tgl')), `${label}: tanggal data atau arti tanggalnya tidak tampil`);
        check(/Indeks Uji/.test(await t('#ring')), `${label}: ringkasan pasar kosong`);
        check(/Riwayat terlalu pendek/.test(await page.locator('#tbl').textContent()), `${label}: saham berriwayat pendek tidak ditandai`);
        check((await page.locator('#tbl .chip.wrn', { hasText: 'data ?' }).count()) === 1, `${label}: tanda mutu data tidak tampil tepat sekali`);
        await page.locator('#tbl [data-code="CCCC"] .symb').click();
        check(/CCCC/.test(await t('#det h2')), `${label}: klik baris tidak membuka rincian`);
        check(/mengalahkan indeks/.test(await t('#det')), `${label}: rekam jejak CCCC tidak terbaca`);
        const ink = () => inkOf(page, ['cv-harga', 'cv-rel']);
        check((await ink()).every((n) => n > 2000), `${label}: grafik kosong`);
        await page.locator('#det [data-range="0"]').click();
        check((await page.locator('#det [data-range="0"].on').count()) === 1 && (await ink()).every((n) => n > 2000), `${label}: tombol rentang tidak bekerja`);
        await page.locator('#tbl [data-code="EEEE"] .symb').click();
        check(/tidak ikut uji mundur/.test(await t('#det')), `${label}: peringatan lompatan harga tidak tampil di rincian`);
        // Dividen: CCCC = triwulanan, naik tiap tahun, satu dividen khusus; DDDD dan lainnya memakai dua pembagian tahunan bawaan.
        await page.locator('#sort [data-sort="dividen"]').click();
        check((await page.locator('#tbl th.dvc').isVisible()) && !(await page.locator('#tbl th.posc').isVisible()) && /\d%[\s\S]*Rp[\d.,]+ • 5×[\s\S]*khusus/.test(await t('#tbl tr[data-code="CCCC"] td.dvc')), `${label}: kolom dividen tidak memuat persen, nominal, dan jumlah pembagian`);
        await page.locator('#tbl [data-code="CCCC"] .symb').click(); await page.locator('#det [data-tab="div"]').click();
        const dv = await t('#det');
        check(/Membagi dividen 4 kali setahun/.test(dv) && /Rp500 \(ex-date/.test(dv) && /Tanpa itu, dividennya Rp114/.test(dv) && /Berikutnya menurut pola/.test(dv) && /bukan jadwal resmi/.test(dv) && /\+10% per tahun/.test(dv) && /perubahan jumlah saham \(5:1/.test(dv) && /Ex-date bukan tanggal bayar/.test(dv), `${label}: tab Dividen CCCC tidak lengkap`);
        check((await page.locator('#det .dvb .dvy').count()) === 12 && (await page.locator('#det .dvb i.odd').count()) === 1, `${label}: batang dividen salah`);
        await page.locator('#det .dvb .dvy').last().hover(); check(/berjalan/.test(await t('#det .dvb + .tip')) && /Rp500 \(janggal\)/.test(await t('#det .dvb + .tip')), `${label}: keterangan batang dividen tidak muncul`);
        await page.locator('#det [data-tab="harga"]').click(); check(!(await page.locator('#det .dvb').isVisible()), `${label}: tab Dividen tidak tertutup`);
        await page.locator('#tbl [data-code="EEEE"] .symb').click();
        await page.locator('#sort [data-sort="abjad"]').click();
        check((await page.locator('#tbl tbody tr').first().getAttribute('data-code')) === 'AAAA', `${label}: urutan A–Z salah`);
        await page.locator('#f-sektor').selectOption('Energi');
        check((await page.locator('#tbl tbody tr').count()) === 2, `${label}: saringan sektor salah`);
        check(JSON.stringify(await page.locator('#f-saring option').evaluateAll((o) => o.map((x) => x.value))) === '["","murah","murah-kuat"]' && (await page.locator('#saring-note').isHidden()), `${label}: tanpa laporan keuangan, saringan gabungan menawarkan pilihan yang butuh laporan`);
        await page.locator('#f-sektor').selectOption('');
        await page.locator('#f-saring').selectOption('murah');
        check((await page.locator('#tbl tbody tr.coin').count()) === 1 && /1 dari 5 saham/.test(await t('#tbl-sub')) && /bukan daftar beli/.test(await t('#saring-note')), `${label}: saringan “Murah” salah`);
        await page.locator('#saring-note button[data-sieve=""]').click();
        check((await page.locator('#tbl tbody tr.coin').count()) === data.stocks.length && (await page.locator('#saring-note').isHidden()), `${label}: “Tampilkan semua” tidak menghapus saringan`);
        await page.locator('#f-sektor').selectOption('Energi');
        check((await page.locator('#sort-lap').isHidden()) && /tidak membaca laporan keuangan/.test(await page.locator('#base-sum').innerText()) && !(await page.locator('#lap').count()), `${label}: tanpa data laporan keuangan, halaman tidak kembali ke mode harga saja`);
        check(/Klaim 1/.test(await t('#uji')) && /Klaim 2/.test(await t('#uji')) && /EEEE/.test(await t('#uji')), `${label}: uji mundur tidak lengkap`);
        const wide = () => page.locator('#tbl th.x').first().isVisible();
        check(!(await wide()), `${label}: tabel ringkas masih menampilkan kolom lengkap`);
        await page.locator('#mode').click(); check((await page.locator('#kerja').getAttribute('data-mode')) === 'lengkap' && (viewport.width < 640 || await wide()), `${label}: tombol “Tabel lengkap” tidak bekerja`); await page.locator('#mode').click();
        check((await page.locator('#cur').isHidden()) && (await page.locator('#ring .dial').count()) === 1, `${label}: tombol mata uang tampil di pasar rupiah, atau busur ukur hilang`);
        check((await page.locator('#picks .pick').count()) >= 1, `${label}: kartu sorotan kosong`);
        await page.locator('[data-theme-btn="langit"]').click();
        check((await page.getAttribute('body', 'data-theme')) === 'langit', `${label}: tema tidak berganti`);
        await page.reload();
        check((await page.getAttribute('body', 'data-theme')) === 'langit' && /EEEE/.test(await t('#det h2')), `${label}: pilihan tidak diingat sesudah muat ulang`);
        check((await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)) <= 0, `${label}: halaman melebar ke samping`);
        check(!reqs.length, `${label}: halaman membuka koneksi (${reqs[0]})`);
        check(!errs.length, `${label}: galat konsol (${errs[0]})`);
        await ctx.close();
    }
});
// Dua pasar dalam SATU berkas: pemilih pasar, mata uang lain, nama indeks yang memuat "&", kode saham bertitik, dan tautan antarhalaman.
parts.push(async () => {
    const usd = { ...data, market: 'uji-dua', short: 'UJ2', name: 'Bursa Kedua', currency: 'GBX', idr: { rate: 215, day: data.lastDay }, bench: { ...data.bench, name: 'S&P Uji' }, stocks: data.stocks.map((s) => (s.code === 'CCCC' ? { ...s, code: 'CC.C' } : s)) };
    const file2 = path.join(dir, 'saham.html');
    fs.writeFileSync(file2, (await buildEquityHtml([data, usd], { pages: ['saham', 'kripto'] })).html);
    const page = await browser.newPage(), errs = [];
    page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
    page.on('pageerror', (e) => errs.push(String(e && e.message)));
    await page.goto(pathToFileURL(file2).href);
    check((await page.locator('#pasar button[data-market]').count()) === 2 && (await page.locator('#pasar button.on').getAttribute('data-market')) === 'uji' && /Indeks Uji/.test(await page.locator('#ring').innerText()), 'dua pasar: pasar pertama tidak tampil lebih dulu');
    check((await page.locator('#hal a[href="index.html"]:not(.on)').count()) === 1 && (await page.locator('#hal a.on[href="saham.html"]').count()) === 1 && (await page.locator('#hal a[href="kripto.html"]').count()) === 1, 'dua pasar: deret tombol antarhalaman salah');
    await page.locator('#tbl [data-code="CCCC"] .symb').click();
    await page.locator('#pasar button[data-market="uji-dua"]').click();
    const body = await page.locator('body').innerText();
    check(/S&P Uji/.test(body) && !/&amp;/.test(body) && !/Indeks Uji/.test(await page.locator('#isi').innerText()), 'dua pasar: berganti pasar tidak mengganti isi halaman');
    check(/\dp\b/.test(await page.locator('#tbl').innerText()) && !/GBX/.test(body), 'dua pasar: harga dalam pence tidak ditulis dengan "p"');
    check(/pasar=uji-dua/.test(page.url()) && /Bursa Kedua/.test(await page.locator('#hd-sub').innerText()), 'dua pasar: alamat dan kepala halaman tidak mengikuti pasar');
    // Rupiah: 1 pence = Rp215; pilihan diingat, dan kembali ke mata uang asli tanpa sisa.
    const px = async () => (await page.locator('#tbl tr[data-code="AAAA"] td').nth(1).innerText()).trim(), num = (x) => Number(x.replace(/[^\d,]/g, '').replace(',', '.')), asli = await px(), hari = data.stocks.find((x) => x.code === 'AAAA').last;
    await page.locator('#cur-idr').click(); const rp = await px();
    check(/^Rp/.test(rp) && Math.abs(num(rp) / (hari * 215) - 1) < 0.002 && /satu kurs/.test(await page.locator('#det').innerText()), `dua pasar: harga rupiah salah (${asli} menjadi ${rp})`);
    await page.reload(); check((await px()) === rp, 'dua pasar: pilihan rupiah tidak diingat');
    await page.locator('#cur-asli').click(); check((await px()) === asli, 'dua pasar: kembali ke mata uang asli tidak bekerja');
    await page.locator('#tbl [data-code="CC.C"] .symb').click();
    check(/CC\.C/.test(await page.locator('#det h2').innerText()), 'dua pasar: saham berkode titik tidak bisa dibuka');
    await page.goto(pathToFileURL(file2).href);
    check((await page.locator('#pasar button.on').getAttribute('data-market')) === 'uji-dua' && /CC\.C/.test(await page.locator('#det h2').innerText()), 'dua pasar: pasar dan saham terakhir tidak diingat');
    await page.locator('#pasar button[data-market="uji"]').click();
    check(/CCCC/.test(await page.locator('#det h2').innerText()), 'dua pasar: pilihan saham tidak disimpan per pasar');
    await page.goto(pathToFileURL(file2).href + '?pasar=uji-dua');
    check((await page.locator('#pasar button.on').getAttribute('data-market')) === 'uji-dua', 'dua pasar: ?pasar= di alamat tidak dipakai');
    await page.goto(pathToFileURL(file2).href + '?pasar=tidak-ada');
    check((await page.locator('#tbl tbody tr').count()) === data.stocks.length, 'dua pasar: ?pasar= yang tidak dikenal membuat halaman kosong');
    check(!errs.length, `dua pasar: galat konsol (${errs[0]})`);
    await page.close();
});
// Pasar dengan laporan keuangan: kolom, urutan, rincian tiap keadaan (sehat, rugi, mata uang lain, tanpa laporan, PER yang tidak boleh ditulis).
parts.push(async () => {
    const file3 = path.join(dir, 'saham-uji-lap.html');
    fs.writeFileSync(file3, (await buildMarketHtml(fixtureFund(data))).html);
    for (const [label, viewport] of [['laporan, layar lebar', { width: 1366, height: 900 }], ['laporan, ponsel', { width: 390, height: 844 }]]) {
        const ctx = await browser.newContext({ viewport }), page = await ctx.newPage(), errs = [], reqs = [];
        page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
        page.on('pageerror', (e) => errs.push(String(e && e.message)));
        page.on('request', (r) => { if (!/^(file|data):/.test(r.url())) reqs.push(r.url()); });
        await page.goto(pathToFileURL(file3).href);
        const t = (sel) => page.locator(sel).innerText(), open = async (code) => { await page.locator(`#tbl [data-code="${code}"] .symb`).click(); return detail(page); };
        check(/belum diuji mundur/.test(await t('#base-sum')) && /laporan lolos semua/i.test(await t('#ring')), `${label}: ringkasan laporan keuangan tidak tampil`);
        check(/4\/4/.test(await t('#tbl tr[data-code="AAAA"]')) && /5\/6/.test(await t('#tbl tr[data-code="CCCC"]')), `${label}: kolom Laporan salah`);
        const a = await open('AAAA');
        check(/Laporan keuangan/.test(a) && /Lolos semua: lolos 4 dari 4/.test(a) && /12,0×/.test(a) && /2,0×/.test(a) && /Tidak dipakai untuk bank/.test(a), `${label}: rincian laporan AAAA salah`);
        const b = await open('BBBB');
        check(/Lemah/.test(b) && /12 bulan terakhir rugi/.test(b), `${label}: saham yang rugi tidak ditandai lemah`);
        const c = await open('CCCC');
        check(/1 USD = 16\.000 IDR/.test(c) && /10,0×/.test(c) && /2,00× ekuitas/.test(c) && /Gagal/.test(c) && /US\$/.test(c), `${label}: laporan dalam mata uang lain salah`);
        check(/tidak punya laporan keuangan/.test(await open('DDDD')), `${label}: saham tanpa laporan tidak dijelaskan`);
        check(/tidak ditulis/.test(await open('EEEE')), `${label}: PER yang meragukan tetap ditulis`);
        await page.locator('#sort [data-sort="laporan"]').click();
        check((await page.locator('#tbl tbody tr').first().getAttribute('data-code')) === 'AAAA' && (await page.locator('#tbl tbody tr').last().getAttribute('data-code')) === 'DDDD', `${label}: urutan Laporan salah`);
        // Saringan gabungan: dari petak ringkasan, dari pilihan, keadaan kosong, dan kembali ke semua saham.
        check(/Digabung dengan harga/.test(await t('#uji')), `${label}: tengok ke belakang untuk saringan gabungan tidak tampil`);
        await page.locator('#f-sektor').selectOption('Energi');
        await page.locator('#ring button[data-sieve="murah-lolos"]').click();
        const coins = page.locator('#tbl tbody tr.coin');
        check((await coins.count()) === 1 && (await coins.first().getAttribute('data-code')) === 'AAAA' && (await page.locator('#f-saring').inputValue()) === 'murah-lolos' && (await page.locator('#f-sektor').inputValue()) === '', `${label}: tombol saringan di petak ringkasan salah`);
        check(/Murah \+ laporan lolos semua/.test(await t('#saring-note')) && /bukan daftar beli/.test(await t('#saring-note')) && /terlalu sedikit|tengok ke belakang/.test(await t('#saring-note')), `${label}: keterangan saringan gabungan tidak lengkap`);
        await page.locator('#f-saring').selectOption('murah-lemah');
        check((await coins.count()) === 0 && /Tidak ada saham yang cocok/.test(await t('#tbl')) && /0 dari 5 saham/.test(await t('#tbl-sub')), `${label}: saringan tanpa hasil tidak dijelaskan`);
        await page.locator('#f-saring').selectOption('tiga');
        check((await coins.count()) === 0 && /Tiga syarat sekaligus/.test(await t('#saring-note')), `${label}: saringan tiga syarat salah`);
        await page.locator('#saring-note button[data-sieve=""]').click();
        check((await coins.count()) === data.stocks.length && (await page.locator('#saring-note').isHidden()) && (await page.locator('#f-saring').inputValue()) === '', `${label}: “Tampilkan semua” tidak menghapus saringan`);
        check((await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)) <= 0, `${label}: halaman melebar ke samping`);
        check(!reqs.length, `${label}: halaman membuka koneksi (${reqs[0]})`);
        check(!errs.length, `${label}: galat konsol (${errs[0]})`);
        await ctx.close();
    }
});
// Data harian dan catatan agen: teknikal, jejak arus, sebaran ke depan, catatan agen (teks dan alamat berbahaya harus tampil sebagai teks).
parts.push(async () => {
    const full = fixtureAgent(fixtureWithDaily(data)), file4 = path.join(dir, 'saham-agen.html');
    fs.writeFileSync(file4, (await buildMarketHtml(full)).html);
    for (const [label, viewport] of [['agen, layar lebar', { width: 1366, height: 900 }], ['agen, ponsel', { width: 390, height: 844 }]]) {
        const ctx = await browser.newContext({ viewport }), page = await ctx.newPage(), errs = [], reqs = [];
        page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
        page.on('pageerror', (e) => errs.push(String(e && e.message)));
        page.on('request', (r) => { if (!/^(file|data):/.test(r.url())) reqs.push(r.url()); });
        await page.goto(pathToFileURL(file4).href);
        const t = (sel) => page.locator(sel).innerText(), open = async (code) => { await page.locator(`#tbl [data-code="${code}"] .symb`).click(); return detail(page); };
        check(/tren harian naik/.test(await t('#ring')), `${label}: tren indeks tidak tampil di ringkasan`);
        const a = await open('AAAA');
        check(/Tren naik/.test(a) && /RSI 14 hari/.test(a) && /Akumulasi, searah di dua jendela/.test(a) && /Bukan data broker/.test(a) && /Volume bersih kumulatif/.test(a), `${label}: teknikal atau jejak arus AAAA salah`);
        await open('AAAA'); await page.locator('#det [data-tab="tek"]').click();
        const ink = () => inkOf(page, ['cv-hari', 'cv-arus']);
        check((await ink()).every((n) => n > 1500), `${label}: grafik harian kosong`);
        check(/Ke depan/.test(a) && /kuartil bawah/i.test(a) && /bukan ramalan/.test(a), `${label}: sebaran ke depan tidak tampil`);
        check(/Ringkasan agen/.test(a) && /Transaksi orang dalam/.test(a) && /menurut media/.test(a) && /belum terkonfirmasi/.test(a) && /Dikendalikan PT Induk Uji/.test(a) && /55%/.test(a) && /Skenario dasar/.test(a), `${label}: catatan agen AAAA tidak lengkap`);
        check(/<img src=x onerror/.test(a) && /Laba naik <b>tebal<\/b>/.test(a) && (await page.evaluate(() => window.__xss)) === undefined && (await page.locator('#det img').count()) === 0 && (await page.locator('#det b').evaluateAll((els) => els.filter((e) => e.textContent.trim() === 'tebal').length)) === 0, `${label}: teks dari agen tidak ditampilkan sebagai teks`);
        check((await page.locator('#det a[href^="https://contoh.test"][rel="noopener noreferrer"][target="_blank"]').count()) === 7 && (await page.locator('#det a[href^="javascript"]').count()) === 0, `${label}: tautan sumber agen salah`);
        const b = await open('BBBB');
        check(/Tren turun/.test(b) && /Distribusi/.test(b) && /Belum ada catatan agen untuk BBBB/.test(b), `${label}: rincian BBBB (tren turun, tanpa catatan agen) salah`);
        check(/Riwayat hariannya belum cukup/.test(await open('CCCC')), `${label}: saham tanpa data harian tidak dijelaskan`);
        check(/tren naik/.test(await page.locator('#tbl tr[data-code="AAAA"]').textContent()), `${label}: kolom tren dan arus kosong`);
        const g = await t('#agen');
        check(/Agen AI sudah menulis \d+ saham/.test(await t('#auto')), `${label}: kepala halaman tidak mengatakan agen sudah menulis`);
        check(/bukan di halaman ini/.test(g) && /Rekam jejak ramalan agen/.test(g) && /Belum bisa dinilai/.test(g) && /Ramalan terbaru/.test(g) && /tidak terjadi/.test(g) && /menunggu sampai/.test(g) && /model-uji/.test(g), `${label}: bagian Agen tidak lengkap`);
        await page.locator('#agen table .symb[data-code="BBBB"]').first().click();
        check(/BBBB/.test(await t('#det h2')), `${label}: kode di bagian Agen tidak membuka rincian`);
        check((await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)) <= 0, `${label}: halaman melebar ke samping`);
        check(!reqs.length, `${label}: halaman membuka koneksi (${reqs[0]})`);
        check(!errs.length, `${label}: galat konsol (${errs[0]})`);
        await ctx.close();
    }
});
// Halaman riset kripto: mesin yang sama, kata-kata dan kolom yang berbeda, patokan yang tidak dibandingkan dengan dirinya sendiri.
parts.push(async () => {
    const kr = { ...fixtureAgent(fixtureKripto(), 'KOA'), idr: { rate: 16000, day: data.lastDay } }, file5 = path.join(dir, 'kripto.html');
    fs.writeFileSync(file5, (await buildEquityHtml([kr], { page: 'kripto', pages: ['saham', 'kripto'] })).html);
    for (const [label, viewport] of [['kripto, layar lebar', { width: 1366, height: 900 }], ['kripto, ponsel', { width: 390, height: 844 }]]) {
        const ctx = await browser.newContext({ viewport }), page = await ctx.newPage(), errs = [], reqs = [];
        page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
        page.on('pageerror', (e) => errs.push(String(e && e.message)));
        page.on('request', (r) => { if (!/^(file|data):/.test(r.url())) reqs.push(r.url()); });
        await page.routeWebSocket(/binance/, (ws) => ws.close());        // harga langsung tidak terjangkau: halaman tetap utuh dengan penutupan harian
        await page.goto(pathToFileURL(file5).href);
        const t = (sel) => page.locator(sel).innerText(), open = async (code) => { await page.locator(`#tbl [data-code="${code}"] .symb`).click(); return detail(page); };
        check(/^i2 Kripto/.test(await page.title()) && /Kripto/.test(await t('#hd-kind')) && /Koin/.test(await t('#nav-unit')) && /Koin/.test(await t('#tbl-h')) && (await page.locator('#hal a.on[href="kripto.html"]').count()) === 1 && (await page.locator('#pasar').isHidden()), `${label}: kepala halaman kripto salah`);
        check((await page.locator('#sort-div').isHidden()) && (await page.locator('#det [data-tab="div"]').count()) === 0 && !/Dividen/.test(await t('#tbl')) && /Semua kategori/.test(await t('#f-sektor')), `${label}: kolom dividen atau kata sektor masih tampil`);
        const pat = await open('PAT');
        check(/patokan halaman ini/.test(pat) && (await page.locator('#cv-rel').count()) === 0 && /Hasil 1 tahun/.test(pat) && !/kalah dari/.test(await t('#tbl tr[data-code="PAT"]')), `${label}: patokan dibandingkan dengan dirinya sendiri`);
        await page.locator('#cur-idr').click(); check(/Rp197/.test(await t('#tbl tr[data-code="KOA"]')), `${label}: harga koin dalam rupiah salah`);
        await page.locator('#cur-asli').click();
        const koa = await open('KOA');
        check(/US\$0,0123/.test(koa) && /Nilai transaksi harian/.test(koa) && !/Dividen/.test(koa) && /Tren naik/.test(koa) && /mengalahkan Koin Patokan/.test(koa), `${label}: rincian koin salah`);
        check(/tentang saham ini/.test(koa), `${label}: teks dari agen ikut diganti katanya`);
        const whole = await page.evaluate(() => { const c = document.getElementById('isi').cloneNode(true); c.querySelectorAll('[data-raw]').forEach((e) => e.remove()); document.body.appendChild(c); const s = c.innerText; c.remove(); return s; });
        check(!/\b(saham|emiten|indeks)\b/i.test(whole), `${label}: kata khas bursa saham masih tampil (${(whole.match(/.{0,30}\b(saham|emiten|indeks)\b.{0,30}/i) || [''])[0]})`);
        check(/penyintas/.test(await t('#uji')) && /Koin bisa turun lebih dari 90%/.test(await t('#foot-note')) && /tidak punya laporan keuangan/.test(await t('#base-sum')), `${label}: peringatan khas kripto tidak tampil`);
        check(/Harga langsung tidak terjangkau/.test(await t('#live-st')) && /^Penutupan harian\. Zona dan semua hitungan lain/.test(await t('#live-line')), `${label}: tanpa harga langsung, halaman tidak mengatakannya`);
        check((await page.locator('#tbl tbody tr').count()) === 3 && !/PAT/.test(await t('#uji h2')), `${label}: tabel koin salah`);
        check((await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)) <= 0, `${label}: halaman melebar ke samping`);
        check(!reqs.length, `${label}: halaman membuka koneksi (${reqs[0]})`);
        check(!errs.length, `${label}: galat konsol (${errs[0]})`);
        await ctx.close();
    }
});
// Harga langsung di halaman riset kripto: BTC dari Binance, ETH janggal di Binance (10×) dan XMR tidak ada di sana, jadi keduanya dari CoinGecko.
parts.push(async () => {
    const name = { PAT: 'BTC', KOA: 'ETH', KOB: 'XMR' }, base = fixtureKripto(), kr = { ...base, idr: { rate: 16000, day: data.lastDay }, stocks: base.stocks.map((s) => ({ ...s, code: name[s.code] })) }, file6 = path.join(dir, 'kripto-langsung.html');
    const html6 = (await buildEquityHtml([kr], { page: 'kripto', pages: ['saham', 'kripto'] })).html, last = Object.fromEntries(kr.stocks.map((s) => [s.code, s.last]));
    fs.writeFileSync(file6, html6);
    check(/connect-src wss:\/\/data-stream\.binance\.vision wss:\/\/stream\.binance\.com:9443 https:\/\/api\.coingecko\.com https:\/\/api\.anthropic\.com;/.test(html6) && /connect-src https:\/\/api\.anthropic\.com;/.test(html) && !/new WebSocket/.test(html.slice(html.lastIndexOf('<script>'))), 'langsung: halaman saham memuat kode jaringan, atau izin koneksi kripto salah');
    await Promise.all([['langsung, layar lebar', { width: 1366, height: 900 }], ['langsung, ponsel', { width: 390, height: 844 }]].map(async ([label, viewport]) => {
        const ctx = await browser.newContext({ viewport }), page = await ctx.newPage(), errs = [], reqs = [], open = new Set();
        page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
        page.on('pageerror', (e) => errs.push(String(e && e.message)));
        page.on('request', (r) => { if (!/^(file|data):/.test(r.url())) reqs.push(r.url()); });
        let mult = 1.05, usdc = 1, down = false;
        await page.routeWebSocket(/binance/, (ws) => {
            if (down) { ws.close(); return; }
            open.add(ws); const say = (s, c, o) => ws.send(JSON.stringify({ stream: 'x', data: { e: '24hrMiniTicker', E: Date.now(), s, c: String(c), o: String(o) } }));
            const timer = setInterval(() => { say('BTCUSDT', last.BTC * mult, last.BTC); say('ETHUSDT', last.ETH * 10, last.ETH); say('USDCUSDT', usdc, 1); }, 200);
            timer.unref();       // tanpa ini proses uji tidak pernah berakhir: konteks yang ditutup tidak selalu memanggil onClose
            ws.onClose(() => { clearInterval(timer); open.delete(ws); });
        });
        await page.route(/coingecko/, (r) => (down ? r.fulfill({ status: 429, headers: { 'access-control-allow-origin': '*' }, json: {} }) : r.fulfill({ headers: { 'access-control-allow-origin': '*' }, json: { monero: { usd: last.XMR * 0.9, usd_24h_change: -4 }, ethereum: { usd: last.ETH * 1.2, usd_24h_change: 3 } } })));
        await page.goto(pathToFileURL(file6).href);
        const t = (sel) => page.locator(sel).innerText(), num = (x) => Number(x.replace(/[^\d,]/g, '').replace(',', '.')), px = async (c) => num((await t(`#tbl tr[data-code="${c}"] [data-live]`))), near = (x, y) => Math.abs(x / y - 1) < 0.01;
        await page.waitForFunction(() => /CoinGecko untuk 2 koin/.test(document.getElementById('live-st').innerText), null, { timeout: 15000 });
        check(/langsung dari Binance untuk 1 koin, dan tiap menit dari CoinGecko untuk 2 koin/.test(await t('#live-st')), `${label}: status harga langsung salah (${await t('#live-st')})`);
        check(near(await px('BTC'), last.BTC * 1.05 * 16000) && near(await px('ETH'), last.ETH * 1.2 * 16000) && near(await px('XMR'), last.XMR * 0.9 * 16000), `${label}: harga langsung dalam rupiah salah`);
        check(/\+5,0% 24 jam/.test(await t('#tbl tr[data-code="BTC"]')) && /−4,0% 24 jam/.test(await t('#tbl tr[data-code="XMR"]')), `${label}: perubahan 24 jam tidak tampil`);
        await page.locator('#tbl [data-code="BTC"] .symb').click();
        const zone = await t('#det .kanan .chip'), det = await t('#det');
        check(near(num(await t('#det .harga')), last.BTC * 1.05 * 16000) && near(num(await t('#det [data-asli]')), last.BTC * 1.05) && near(num(await t('#tab-harga .tile .v >> nth=0')), last.BTC * 16000) && /Penutupan \d+ \w+ \d{4}/.test(det) && /dari Binance \(1 USDT dianggap 1 dolar\)/.test(await t('#live-line')), `${label}: rincian mencampur harga langsung dan penutupan`);
        await page.locator('#cur-asli').click(); await page.locator('#sort [data-sort="abjad"]').click();
        check(near(await px('BTC'), last.BTC * 1.05) && near(num(await t('#ring [data-live]')), last.BTC * 1.05), `${label}: harga langsung hilang sesudah ganti mata uang atau urutan`);
        check(zone === 'Mahal' && !/kira-kira/.test(await t('#live-line')), `${label}: data tiruan tidak lagi di zona mahal`);
        mult = 0.5; await page.waitForFunction(() => /kira-kira sudah di zona murah/.test(document.getElementById('live-line').innerText), null, { timeout: 5000 }).catch(() => fails.push(`${label}: harga yang melewati batas zona tidak dijelaskan`));
        check((await t('#det .kanan .chip')) === zone, `${label}: zona ikut berubah oleh harga langsung`);
        check((await page.locator('[data-live]:not([aria-live="off"])').count()) === 0, `${label}: pembaca layar akan mengucapkan harga tiap detik`);
        check(!/Perhatian|harga lama|penutupan harian/.test(await t('#live-st')), `${label}: status memperingatkan tanpa sebab (${await t('#live-st')})`);
        usdc = 1.06; await page.waitForFunction(() => /1 USDT kini 0,943 USDC/.test(document.getElementById('live-st').innerText), null, { timeout: 5000 }).catch(() => fails.push(`${label}: USDT yang lepas dari USDC tidak diperingatkan`)); usdc = 1;
        const hide = (h) => page.evaluate((v) => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => v }); document.dispatchEvent(new Event('visibilitychange')); }, h);
        await hide(true); await page.waitForTimeout(400); check(open.size === 0, `${label}: sambungan tetap terbuka saat tab tidak dilihat`);
        await hide(false); await page.waitForTimeout(1500); check(open.size === 1 && /langsung dari Binance/.test(await t('#live-st')), `${label}: sambungan tidak dibuka lagi`);
        check(reqs.every((u) => u.startsWith('https://api.coingecko.com/api/v3/simple/price?')) && reqs.length <= 2, `${label}: permintaan jaringan di luar rencana (${reqs.length}: ${reqs[0]})`);
        check((await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)) <= 0, `${label}: halaman melebar ke samping`);
        check(!errs.length, `${label}: galat konsol (${errs[0]})`);
        // Semua sumber hilang: harganya tetap tampil, tetapi disebut harga terakhir, tanpa persen 24 jam.
        down = true; [...open].forEach((ws) => ws.close());
        await page.waitForFunction(() => /Harga langsung terputus.*harga terakhir/.test(document.getElementById('live-st').innerText) && /^Harga terakhir yang diterima, \d\d\.\d\d\.\d\d WIB, dari Binance/.test(document.getElementById('live-line').innerText), null, { timeout: 5000 }).catch(async () => fails.push(`${label}: harga yang sudah lama masih disebut langsung (${await t('#live-st')} | ${await t('#live-line')})`));
        check(!/24 jam/.test(await t('#live-line')) && /harga lama/.test(await t('#tbl tr[data-code="BTC"]')) && near(await px('BTC'), last.BTC * 0.5), `${label}: harga terakhir tidak ditandai lama`);
        await ctx.close();
    }));
});
// Versi web di ponsel sempit dengan jam yang diatur: umur data, tombol Kembali, sentuhan pada grafik, dan tabel yang tidak boleh terpotong.
parts.push(async () => {
    const satu = fixtureWithDaily(fixtureFund({ ...data, stocks: data.stocks.map((s) => (s.code === 'BBBB' && s.div.length ? { ...s, khusus: [[s.div[s.div.length - 1][0], 0.4, 'https://pengumuman-emiten-bernama-panjang.contoh.test/umum']] } : s)) })), dua = { ...satu, market: 'dua', short: 'Dua', name: 'Bursa Kedua', currency: 'HKD', idr: { rate: 2347.01, day: data.lastDay } }, label = 'web, ponsel 360';
    const web = (await buildEquityHtml([satu, dua].map((d) => ({ ...d, fetchedAt: new Date((d.lastDay + 1) * 864e5 - 6 * 36e5).toISOString() })))).html, hari = (n) => (data.lastDay + n) * 864e5 + 3 * 36e5;
    const ctx = await browser.newContext({ viewport: { width: 360, height: 800 }, isMobile: true, hasTouch: true }), page = await ctx.newPage(), errs = [], t = (sel) => page.locator(sel).innerText();
    page.on('pageerror', (e) => errs.push(String(e && e.message))); await page.route('https://web.uji/**', (r) => r.fulfill({ contentType: 'text/html', body: web })); await page.clock.install({ time: hari(1) });
    await page.goto('https://web.uji/saham.html?pasar=dua');
    const chip = async () => [(await page.locator('#stat').getAttribute('class')).split(' ').pop(), await t('#stat')].join(' '), muat = () => page.evaluate(() => { const s = document.querySelector('#daftar .scroll-y'); return s.scrollWidth - s.clientWidth; });
    check(/^ok Penutupan/.test(await chip()) && /hari bursa terakhir yang datanya sudah lengkap/.test(await t('#auto-tgl')), `${label}: data segar tidak dijelaskan (${await chip()})`);
    check(/muat ulang halaman/.test(await t('#auto')) && !/versi web/.test(await t('#auto')), `${label}: versi web disuruh membuka versi web`);
    check((await muat()) <= 2 && (await page.locator('#tbl .lapm .chip').count()) > 0, `${label}: daftar saham terpotong (${await muat()} px)`);
    await page.evaluate(() => { const b = [...document.querySelectorAll('[data-cur="idr"]')].find((x) => x.offsetParent) || document.querySelector('[data-cur="idr"]'); b.click(); });
    check((await muat()) <= 2, `${label}: daftar saham dalam rupiah terpotong (${await muat()} px)`);
    for (const kode of ['CCCC', 'BBBB']) { await page.evaluate((k) => document.querySelector(`#tbl [data-code="${k}"]`).click(), kode); const x = await terpotong(page); check(!x.length, `${label}: tabel ${kode} terpotong: ${x.join(', ')}`); }
    check((await page.locator('#det .smb a[href*="bernama-panjang"]').count()) > 0, `${label}: tautan pengumuman dividen khusus tidak ada`);
    // Tab yang dibiarkan terbuka: umur datanya tetap dihitung.
    await page.clock.setFixedTime(hari(12)); await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); check(/^wait Penutupan .*muat ulang halaman/.test(await chip()) && /Halaman ini dibuka .*Muat ulang/.test(await t('#auto-tgl')), `${label}: tab yang lama terbuka tetap dianggap segar (${await chip()})`);
    // Ketukan pada grafik: angkanya tinggal sesudah jari diangkat, dan hilang saat mengetuk tempat lain.
    await page.evaluate(() => document.querySelector('#det canvas').scrollIntoView({ block: 'center' })); await page.locator('#det canvas').first().tap(); const tip = page.locator('#det .chart-box .tip').first();
    check(await tip.isVisible(), `${label}: angka grafik hilang begitu jari diangkat`); await page.locator('#det h2').first().tap(); check(!(await tip.isVisible()), `${label}: angka grafik tidak bisa ditutup`);
    // Tab terakhir tetap terlihat sesudah berganti saham.
    const tabs = page.locator('#det [data-tab]'); await tabs.last().click(); await page.evaluate(() => document.querySelector('#tbl [data-code="BBBB"]').click());
    check(await page.evaluate(() => { const b = document.querySelector('#det .tabs').getBoundingClientRect(), o = document.querySelector('#det .tabs [aria-selected="true"]').getBoundingClientRect(); return o.left >= b.left - 1 && o.right <= b.right + 1; }), `${label}: tab yang aktif keluar dari layar`);
    // Dibuka baru pada hari itu dan datanya tetap lama: barulah pembaruannya yang dicurigai.
    await page.reload(); check(/^wrn Penutupan .*sudah 12 hari/.test(await chip()) && /mungkin berhenti/.test(await t('#auto-tgl')), `${label}: data lama tidak ditandai (${await chip()})`);
    // Tombol Kembali: alamat dan isinya menyebut pasar yang sama.
    await page.evaluate(() => { location.hash = '#uji'; }); await page.evaluate(() => document.querySelector('#pasar [data-market="uji"]').click()); const pas = () => page.evaluate(() => [new URLSearchParams(location.search).get('pasar'), document.querySelector('#pasar [aria-pressed="true"]').dataset.market]);
    const depan = await pas(); await page.goBack(); await page.waitForTimeout(100); const balik = await pas(); check(depan[0] === 'uji' && balik[0] === 'dua' && balik[1] === 'dua', `${label}: tombol Kembali: alamat ${balik[0]}, isi ${balik[1]}`);
    check((await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)) <= 0, `${label}: halaman melebar ke samping`); check(!errs.length, `${label}: galat konsol (${errs[0]})`);
    await ctx.close();
});
// Satu pasar yang macet di antara pasar yang jalan: tetap netral (mungkin libur), tetapi umurnya ditulis dan titik "Data otomatis" tidak hijau.
parts.push(async () => {
    const jam = (d) => new Date((d + 1) * 864e5 - 6 * 36e5).toISOString(), segar = { ...fixtureWithDaily(data), fetchedAt: jam(data.lastDay) }, macet = { ...segar, market: 'dua', short: 'Dua', name: 'Bursa Kedua', lastDay: data.lastDay - 9, fetchedAt: jam(data.lastDay - 9) }, web = (await buildEquityHtml([segar, macet])).html;
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } }), page = await ctx.newPage(); await page.route('https://web.uji/**', (r) => r.fulfill({ contentType: 'text/html', body: web })); await page.clock.install({ time: (data.lastDay + 1) * 864e5 + 3 * 36e5 });
    const baca = async (m) => { await page.goto(`https://web.uji/saham.html?pasar=${m}`); return [await page.locator('#stat').getAttribute('class'), await page.locator('#stat').innerText(), await page.locator('#auto-tgl').innerText(), await page.locator('#auto > span').nth(1).locator('i').getAttribute('class')]; };
    const a = await baca('dua'), b = await baca('uji'); check(/wait/.test(a[0]) && /10 hari lalu/.test(a[1]) && /10 hari lalu: bursanya libur, atau pengambilan pasar ini saja yang gagal/.test(a[2]) && a[3] !== 'on', `pasar yang macet tidak menyebut umurnya (${a.join(' | ')})`);
    check(/ok/.test(b[0]) && b[3] === 'on', `pasar yang jalan ikut ditandai (${b.join(' | ')})`); await ctx.close();
});
const kini = fixtureKini(data);
// AI klik di kedua halaman, dengan API Claude tiruan: tidak ada permintaan sebelum tombol ditekan, kunci dipasang di laci, hasilnya disaring dan tersimpan.
for (const [label, page_, list, kode, viewport] of [['AI klik saham, layar lebar', 'saham', [fixtureAgent(fixtureWithDaily(fixtureFund(kini))), { ...kini, market: 'dua', short: 'Dua', name: 'Bursa Kedua' }], 'CCCC', { width: 1366, height: 900 }], ['AI klik saham, ponsel', 'saham', [kini], 'CCCC', { width: 360, height: 780 }], ['AI klik kripto, ponsel', 'kripto', [fixtureKini(fixtureKripto())], 'KOA', { width: 390, height: 844 }]]) parts.push(async () => {
    const web = (await buildEquityHtml(list, { page: page_, pages: ['saham', 'kripto'] })).html, KUNCI = 'sk-ant-kunci-tiruan-untuk-uji-asap-0000', ctx = await browser.newContext({ viewport }), ai = [], lain = [], errs = [], sibuk = [], tunda = { ms: 0 };
    await ctx.route('https://web.uji/**', (r) => r.fulfill({ contentType: 'text/html', body: web })); await ctx.route(/coingecko/, (r) => r.abort()); await ctx.route('https://api.anthropic.com/**', (r) => (sibuk.length ? new Promise(() => {}) : klikRoute(ai, tunda.ms)(r)));
    const buka = async () => { const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(String(e && e.message))); p.on('request', (r) => { if (!/web\.uji|^data:|^blob:/.test(r.url())) lain.push(r.url()); }); await p.routeWebSocket(/binance/, (ws) => ws.close()); await p.goto(`https://web.uji/${page_}.html`); return p; };
    const page = await buka(), t = (sel) => page.locator(sel).innerText(), pasang = (k) => page.locator('#ai-key').fill(k).then(() => page.locator('#ai-save').click()), lebar = () => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    const tunggu = (re, what) => page.waitForFunction((s) => new RegExp(s).test(document.getElementById('klik').innerText), re.source, { timeout: 8000 }).catch(async () => fails.push(`${label}: ${what} (${(await t('#klik')).slice(0, 300)})`));
    check(/Pasang kunci AI/.test(await t('#ai-chip')) && (viewport.width < 720 || /AI klik/.test(await t('#auto'))) && /Kunci API/.test(await t('#aiklik')) && /Agen terjadwal/i.test(await t('#aiklik')), `${label}: tempat kunci AI tidak tampil`);
    await page.locator(`#tbl [data-code="${kode}"] .symb`).click(); const zona = await t('#det .kanan .chip'); await page.locator('#det [data-go-klik]').first().click();
    const kotak = await page.locator('#det [data-tab="klik"]').boundingBox(); check(kotak && kotak.x >= 0 && kotak.x + kotak.width <= viewport.width, `${label}: tab AI klik berada di luar layar`);
    check((await page.locator('#tab-klik').isVisible()) && (await page.locator('#ai-key6').isVisible()), `${label}: tombol Riset AI tidak membuka tab dan isian kuncinya`);
    await page.locator('#ai-chip').click(); check(/Bukan untuk agen terjadwal/.test(await t('#set')) && /api\.anthropic\.com/.test(await page.locator('#set').textContent()), `${label}: laci tidak membedakan kunci klik dan kunci agen`);
    await pasang('sk-proj-kunci-layanan-lain-000000000000'); check(/bukan kunci Claude/.test(await t('#ai-note')) && !(await page.locator('#ai-key').inputValue()), `${label}: kunci layanan lain diterima, atau tertinggal di isian`); await pasang('sk-ant-admin01-kunci-admin-0000000000'); check(/admin/.test(await t('#ai-note')), `${label}: kunci admin diterima`);
    await pasang('sk-ant-api03-kunci-yang terputus-spasi'); check(/terputus/.test(await t('#ai-note')) && (await page.locator('#ai-key').inputValue()) !== '', `${label}: kunci terputus tidak dijelaskan`);
    check(!ai.length, `${label}: ada panggilan AI sebelum diminta`);
    await pasang(KUNCI); check(/Kunci terpasang untuk tab ini saja/.test(await t('#ai-note')) && !(await page.evaluate(() => JSON.stringify(localStorage))).includes('sk-ant'), `${label}: kunci tersimpan padahal tidak dicentang`);
    check(!ai.length, `${label}: memasang kunci memanggil API`); await page.locator('#ai-test').click(); await page.waitForFunction(() => /Kunci diterima/.test(document.getElementById('ai-test-res').innerText), null, { timeout: 5000 }).catch(() => fails.push(`${label}: tes kunci gagal`));
    check(ai.length === 1 && ai[0].method === 'GET' && (await lebar()) <= 0, `${label}: tes sambungan mengirim lebih dari satu permintaan, atau laci melebar`); await page.locator('#set-close').click();
    // Batas dan mode disimpan tanpa menghapus pengaturan halaman lain; yang diketik di kotak tanya tidak hilang saat riset selesai dan halaman digambar ulang.
    await page.evaluate(() => localStorage.setItem('i1_cfg_v1', JSON.stringify({ ...JSON.parse(localStorage.getItem('i1_cfg_v1') || '{}'), fx: 17000, theme: 'dark' }))); await page.locator('#ai-chip').click(); await page.locator('#ai-cap').fill('7,5'); await page.locator('#ai-cap').press('Enter');
    check((await page.evaluate(() => { const c = JSON.parse(localStorage.getItem('i1_cfg_v1')); return [c.cap, c.fx, c.theme].join(); })) === '7.5,17000,dark' && /7,50/.test(await t('#ai-test-res')), `${label}: batas dengan koma ditolak, atau pengaturan halaman lain hilang`); await page.locator('#set-close').click();
    const panjang = 'Apa arti https://contoh.test/' + 'a'.repeat(200) + ' bagi usahanya?'; await page.locator('#klik-go').click(); await page.locator('#klik-q').fill(panjang); await tunggu(/Ringkasan AI/i, 'hasil riset tidak tampil'); const r = await t('#klik');
    check((await page.locator('#klik-q').inputValue()) === panjang && (await lebar()) <= 0, `${label}: ketikan hilang saat hasil riset datang`);
    check(ai.length === 3 && ai.slice(1).every((x) => x.headers['x-api-key'] === KUNCI && x.url === 'https://api.anthropic.com/v1/messages'), `${label}: jumlah atau tujuan panggilan salah (${ai.length})`);
    check(!/Sebaiknya beli|bercerai|karangan/.test(r) && /Dibuang saringan isi: \d/.test(r) && /Kontrak baru menambah pendapatan/.test(r) && /dilaporkan resmi/i.test(r) && /belum terkonfirmasi/i.test(r) && /±US\$/.test(r), `${label}: isi hasil salah`);
    check((await page.locator('#klik a[href^="https://www.idx.co.id/"]').count()) > 0 && (await page.locator('#klik a[target="_blank"]:not([rel*="noopener"])').count()) === 0 && (await t('#det .kanan .chip')) === zona, `${label}: tautan sumber salah, atau zona ikut berubah`);
    await page.locator('#klik-q').press('Enter'); await tunggu(/perusahaan Contoh/, 'jawaban tidak tampil'); check(!/Sebaiknya beli/.test(await t('#klik')) && !(await page.locator('#klik-q').inputValue()), `${label}: anjuran di jawaban lolos, atau pertanyaannya tidak dikosongkan`);
    check((await page.evaluate(() => document.getElementById('klik').scrollWidth - document.getElementById('klik').clientWidth)) <= 0 && (await lebar()) <= 0, `${label}: pertanyaan panjang melebarkan halaman`);
    check(/Catatan AI klik untuk halaman ini \(1\)/.test(await t('#aiklik')) && /Rapor ramalan AI klik/.test(await t('#aiklik')) && (await lebar()) <= 0, `${label}: catatan tidak tercatat di bagian AI klik, atau halaman melebar`);
    if (page_ === 'kripto') { const w = (await t('#klik') + await t('#aiklik') + await t('#auto')).replace(/pemegang saham/g, ''); check(!/\b(saham|emiten|indeks)\b/i.test(w), `${label}: kata khas bursa saham tampil (${(w.match(/.{0,40}\b(saham|emiten|indeks)\b.{0,30}/i) || [''])[0]})`); }
    // Dihentikan di tengah jalan: catatan lama tetap ada. Lalu dimuat ulang: catatan dan kuncinya (di tab ini) masih ada.
    sibuk.push(1); await page.locator('#klik-go').click(); await page.locator('#klik [data-ai-stop]').click(); await tunggu(/Dihentikan oleh Anda/, 'tombol Hentikan tidak bekerja'); check(/Ringkasan AI/i.test(await t('#klik')), `${label}: catatan lama hilang sesudah dihentikan`); sibuk.length = 0;
    // Papan ketik: sesudah riset dimulai, selesai, atau dihentikan, fokusnya tidak pernah jatuh ke tombol berbayar atau tombol Hentikan, dan Spasi tidak mengirim apa pun.
    const fokus = () => page.evaluate(() => { const a = document.activeElement; return !a || a === document.body ? 'tidak ada' : a.closest('.ai-main, [data-ai-stop], #klik button') ? 'tombol ' + a.textContent.slice(0, 40) : a.tagName; }), aman = async (kapan) => { const f = await fokus(), k = lain.length; check(/^H[2-4]$/.test(f), `${label}: fokus ${kapan} jatuh ke ${f}`); await page.keyboard.press('Space'); await page.waitForTimeout(150); check(lain.length === k, `${label}: Spasi ${kapan} memanggil AI`); };
    tunda.ms = 700; await page.locator('#klik-go').focus(); await page.keyboard.press('Enter'); await page.waitForFunction(() => document.querySelector('#klik [data-ai-stop]'), null, { timeout: 4000 }).catch(() => fails.push(`${label}: Enter di tombol riset tidak memulai riset`)); await aman('saat riset berjalan');
    await page.waitForFunction(() => !document.querySelector('#klik [data-ai-stop]'), null, { timeout: 8000 }).catch(() => {}); tunda.ms = 0; await aman('sesudah riset selesai');
    // Dimuat ulang, lalu pindah kode dan tab: tidak satu pun memanggil AI (ditunggu 2 detik, karena panggilan yang ditunda tidak langsung terlihat).
    const n = ai.length; await page.reload(); await page.waitForTimeout(1200); check(/Ringkasan AI/i.test(await t('#klik')) && !/Dihentikan/.test(await t('#klik')) && ai.length === n, `${label}: catatan hilang sesudah dimuat ulang, atau AI terpanggil sendiri`);
    const kode2 = page_ === 'kripto' ? 'KOB' : 'BBBB'; await page.evaluate((k) => document.querySelector(`#tbl [data-code="${k}"]`).click(), kode2); await page.locator('#det [data-tab]').first().click(); await page.waitForTimeout(300); await page.locator('#det [data-go-klik]').first().click(); await page.waitForTimeout(800); check(ai.length === n, `${label}: berpindah kode, berpindah tab, atau membuka tab AI klik memanggil AI`);
    check((await page.evaluate(() => JSON.parse(localStorage.getItem('i2_klik_ramalan_v1') || '[]').map((e) => e.code).join())) === `${kode},${kode}`, `${label}: ramalan tidak tercatat untuk kode yang diriset`);
    // Pindah kode di tengah riset: hasilnya masuk ke kode yang diminta, dan kode yang sedang dibuka hanya memberi tahu bahwa AI sibuk.
    await page.locator('#det [data-go-klik]').first().click(); tunda.ms = 500; await page.locator('#klik-go').click(); await page.evaluate((k) => document.querySelector(`#tbl [data-code="${k}"]`).click(), kode); await tunggu(/AI sedang mengerjakan/, 'kode lain tidak memberi tahu AI sedang sibuk');
    await page.waitForFunction((k) => Object.keys(JSON.parse(localStorage.getItem('i2_klik_v1') || '{"items":{}}').items).some((x) => x.endsWith(':' + k) && JSON.parse(localStorage.getItem('i2_klik_v1')).items[x].report), kode2, { timeout: 8000 }).catch(() => fails.push(`${label}: riset tidak masuk ke kode yang diminta`)); tunda.ms = 0; await page.waitForFunction(() => !document.querySelector('#klik [data-ai-stop]'), null, { timeout: 5000 }).catch(() => {});
    if (viewport.width > 720 && page_ === 'saham') { await page.evaluate(() => { location.hash = ''; document.querySelector('#pasar [data-market="dua"]').click(); }); await page.evaluate((k) => document.querySelector(`#tbl [data-code="${k}"]`).click(), kode); await page.locator('#det [data-go-klik]').first().click(); check(!/Ringkasan AI/i.test(await t('#klik')), `${label}: catatan kode yang sama dari pasar lain ikut tampil`); await page.evaluate(() => document.querySelector('#pasar [data-market="uji"]').click()); await page.evaluate((k) => document.querySelector(`#tbl [data-code="${k}"]`).click(), kode); }
    const [unduhan] = await Promise.all([page.waitForEvent('download', { timeout: 5000 }), page.locator('#klik-unduh').click()]), isiUnduhan = fs.readFileSync(await unduhan.path(), 'utf8'); check(/"catatan"/.test(isiUnduhan) && isiUnduhan.includes(kode) && !isiUnduhan.includes('sk-ant'), `${label}: unduhan kosong atau memuat kunci`);
    // Kunci disimpan → tab kedua ikut punya; dihapus di satu tab → hilang di dua-duanya.
    await page.locator('#ai-chip').click(); await page.locator('#ai-keep').check(); await page.locator('#ai-save').click(); const dua = await buka(); check(!/Pasang kunci/.test(await dua.locator('#ai-chip').innerText()), `${label}: kunci tersimpan tidak terbaca di tab kedua`);
    await page.locator('#ai-forget').click(); await dua.waitForFunction(() => /Pasang kunci/.test(document.getElementById('ai-chip').innerText), null, { timeout: 5000 }).catch(() => fails.push(`${label}: menghapus kunci tidak berlaku di tab lain`)); await dua.close();
    check(!(await page.evaluate(() => JSON.stringify(localStorage) + JSON.stringify(sessionStorage))).includes('sk-ant'), `${label}: kunci tertinggal sesudah dihapus`); await page.locator('#set-close').click();
    await page.locator('#klik-hapus').dblclick(); check(/Tekan lagi/.test(await t('#klik-hapus')), `${label}: klik ganda langsung menghapus`); await page.waitForTimeout(800); await page.locator('#klik-hapus').click(); check(!/Ringkasan AI/i.test(await t('#klik')) && (await page.locator('#ai-key6').isVisible()), `${label}: catatan tidak terhapus`);
    await page.locator('[data-klik-kosong]').click(); await page.waitForTimeout(800); await page.locator('[data-klik-kosong]').click(); check(!/Catatan AI klik untuk halaman ini/.test(await t('#aiklik')) && !(await page.evaluate(() => localStorage.getItem('i2_klik_v1'))), `${label}: hapus semua menyisakan catatan`);
    // Tombol Kembali: halaman yang dihidupkan dari ingatan browser memakai kunci yang berlaku sekarang di tab ini, bukan yang berlaku saat ditinggalkan.
    const KB = 'sk-ant-kunci-tiruan-pengganti-1111', mulai = ai.length; await page.locator('#ai-chip').click(); await page.locator('#ai-key').fill(KUNCI); await page.locator('#ai-save').click(); await page.locator('#set-close').click();
    await page.evaluate((k) => { sessionStorage.setItem('i1_ai_key', k); sessionStorage.setItem('i1_ai_key_hapus', String(Date.now() + 1)); window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })); }, KB);
    await page.locator('#ai-chip').click(); await page.locator('#ai-test').click(); await page.waitForTimeout(500); check(ai.length === mulai + 1 && ai.at(-1).headers['x-api-key'] === KB, `${label}: sesudah tombol Kembali, kunci lama yang terkirim`);
    await page.locator('#ai-forget').click(); await page.locator('#set-close').click();
    // Kunci dari isian di dalam tab, tanpa dicentang: tidak pernah masuk localStorage. Ramalan pasar lain baru dinilai saat pasarnya sendiri dibuka.
    await page.locator('#ai-key6').fill(KUNCI); await page.locator('#ai-key6').press('Enter'); await page.waitForFunction(() => !document.getElementById('ai-key6'), null, { timeout: 4000 }).catch(() => fails.push(`${label}: kunci dari isian di tab tidak terpasang`));
    check(!(await page.evaluate(() => JSON.stringify(localStorage))).includes('sk-ant'), `${label}: kunci dari isian di tab tersimpan padahal tidak dicentang`);
    if (list.length > 1) { const w = kini.stocks.find((x) => x.code === kode); await page.evaluate((e) => localStorage.setItem('i2_klik_ramalan_v1', JSON.stringify(e)), [{ market: 'dua', code: kode, w: w.w0 + w.c.length - 20, h: 13, p: 0.6, x: null, y: null }]); const nilai = () => page.evaluate(() => JSON.parse(localStorage.getItem('i2_klik_ramalan_v1'))[0].y); await page.goto('https://web.uji/saham.html?pasar=uji'); await page.waitForTimeout(300); const sebelum = await nilai(); await page.goto('https://web.uji/saham.html?pasar=dua'); await page.waitForTimeout(300); const sesudah = await nilai(); check(sebelum === null && (sesudah === 0 || sesudah === 1), `${label}: ramalan pasar lain dinilai di pasar yang salah, atau tidak dinilai di pasarnya sendiri (${sebelum}, ${sesudah})`); }
    // Browser tanpa <dialog>: lacinya tetap terbuka, bisa diisi, dan fokus kembali ke tombol pembukanya.
    if (viewport.width < 380) { const lama = await ctx.newPage(); lama.on('pageerror', (e) => errs.push(String(e && e.message))); await lama.addInitScript(() => { delete HTMLDialogElement.prototype.showModal; delete HTMLDialogElement.prototype.close; }); await lama.goto(`https://web.uji/${page_}.html`); await lama.locator('#ai-chip').click(); check(await lama.locator('#ai-key').isVisible(), `${label}: tanpa <dialog>, laci tidak terbuka`); await lama.locator('#set-close').click(); check(!(await lama.locator('#ai-key').isVisible()) && (await lama.evaluate(() => !!document.activeElement.closest('#ai-chip, #klik [data-set-open]'))), `${label}: tanpa <dialog>, laci tidak tertutup atau fokusnya hilang`); await lama.close(); }
    check(lain.every((u) => u.startsWith('https://api.anthropic.com/') || (page_ === 'kripto' && /coingecko/.test(u))), `${label}: permintaan di luar rencana (${lain[0]})`); check(!errs.length, `${label}: galat (${errs[0]})`);
    await ctx.close();
});
await Promise.all(parts.map((run) => run()));
await browser.close();
fs.rmSync(dir, { recursive: true, force: true });
if (fails.length) { console.error('UJI ASAP SAHAM GAGAL:\n  ' + fails.join('\n  ')); process.exit(1); }
console.log('Uji asap halaman saham dan kripto lulus (layar lebar dan ponsel; satu dan dua pasar; laporan keuangan; data harian dan catatan agen; mode kripto dan harga langsungnya; AI klik dengan API tiruan).');
