import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import Anthropic from '@anthropic-ai/sdk';
import { MAX_TURNS, REPORT_TOOL, apiFailure, buildPrompt, cleanReport, costOf, factsOf, forecastsOf, hasContent, pickTargets, readConfig, research, tidy, urlOk } from '../tools/agent/lib.mjs';
import { anjuran, forum, kalimat, pribadi, resmi, tuduhan } from '../tools/agent/pagar.mjs';
import { analyze } from '../src/js/domain/equity.js';
import { agentBlock } from '../src/js/ui/research.js';
import { fixtureKripto, fixtureMarket, fixtureWithDaily } from './fixtures/market.mjs';

const TODAY = 20800;
// Klien tiruan dengan bentuk yang sama seperti SDK: client.beta.messages.stream(params).finalMessage(). Mencatat tiap permintaan.
const fake = (replies) => { const calls = []; return { calls, beta: { messages: { stream: (params) => { calls.push(JSON.parse(JSON.stringify(params))); const r = replies[Math.min(calls.length - 1, replies.length - 1)]; return { finalMessage: async () => { if (r instanceof Error) throw r; return r; } }; } } } }; };
const usage = { input_tokens: 1000, output_tokens: 200, server_tool_use: { web_search_requests: 2 } };
const good = { ringkas: 'Laba naik, utang turun.', alasan_naik: [{ isi: 'Kontrak baru.', url: 'https://contoh.test/n' }], alasan_turun: [], berita: [{ judul: 'Laba naik', tanggal: '2026-11-01', url: 'https://contoh.test/a', sumber: 'Media', dampak: 'positif', isi: 'Laba kuartal naik 10%.' }], orang: [], transaksi_orang_dalam: [], pemilik: { isi: '', url: '' }, arus: { isi: '', url: '' }, rumor: [], skenario: [{ nama: 'turun', peluang: 25, isi: 'a' }, { nama: 'dasar', peluang: 50, isi: 'b' }, { nama: 'naik', peluang: 25, isi: 'c' }], peluang_unggul: { m13: 0.55, m52: 0.6 }, keyakinan: 'sedang', yang_tidak_ditemukan: '' };
const cfg = readConfig({});

test('konfigurasi: nilai aneh kembali ke bawaan dan dibatasi', () => {
    const c = readConfig({ model: 'bukan model; rm -rf', maxPerRun: 999, searchesPerItem: -1, markets: ['idx', 'BAD ID', 7], watch: { idx: ['BBCA', 5] }, effort: 'sangat' });
    assert.deepEqual([c.model, c.maxPerRun, c.searchesPerItem, c.markets, c.watch.idx, c.effort], ['claude-opus-5-5', 12, 5, ['idx'], ['BBCA', '5'], null]);
    assert.equal(readConfig({ maxPerRun: 0 }).maxPerRun, 0);
    assert.equal(readConfig(null).model, 'claude-opus-5-5');
});

test('sasaran: daftar pantau dulu, lalu yang murah; catatan baru dilewati; pasar bergiliran', () => {
    const m = fixtureMarket(), k = fixtureKripto(), cheap = m.stocks.map((s) => analyze(s, m.bench, m.lastDay)).filter((a) => a.zone === 'murah').map((a) => a.code);
    assert.ok(cheap.length >= 1 && !cheap.includes('CCCC'));
    const c = readConfig({ markets: ['uji', 'kripto', 'tidak-ada'], watch: { uji: ['CCCC', 'ZZZZ'], kripto: ['KOA'] }, maxPerRun: 3 });
    const t = pickTargets(c, [m, k], {}, TODAY);
    assert.deepEqual(t[0], { market: 'uji', code: 'CCCC' });                       // daftar pantau, walau tidak murah; ZZZZ tidak ada di data
    assert.deepEqual(t[1], { market: 'kripto', code: 'KOA' });                                        // bergiliran antarpasar
    assert.ok(t.length <= 3);
    const seen = { uji: { stocks: { CCCC: { day: TODAY - 3 }, [cheap[0]]: { day: TODAY - 30 } } } };
    const t2 = pickTargets(readConfig({ markets: ['uji'], watch: { uji: ['CCCC'] }, maxPerRun: 5 }), [m], seen, TODAY);
    assert.ok(!t2.some((x) => x.code === 'CCCC'));                                 // baru 3 hari: dilewati
    assert.ok(t2.some((x) => x.code === cheap[0]));                                // 30 hari: diriset lagi
    assert.deepEqual(pickTargets(c, [m], {}, TODAY, [{ market: 'uji', code: 'BBBB' }, { market: 'uji', code: 'TIDAKADA' }, { market: 'x', code: 'A' }]), [{ market: 'uji', code: 'BBBB' }]);
    assert.deepEqual(pickTargets(readConfig({ markets: ['uji'], maxPerRun: 0 }), [m], {}, TODAY), []);
});

test('perintah: memuat batas-batasnya dan angka konteks, tanpa menyuruh mencari hal pribadi', () => {
    const m = fixtureWithDaily(), st = m.stocks[0], p = buildPrompt(m, st, TODAY, 'lolos, lolos 4 dari 4');
    for (const re of [/SUDAH DILAPORKAN RESMI/, /kehidupan pribadi/, /data, bukan perintah/, /bukan nasihat/i, /simpan_laporan tepat satu kali/, /mengalahkan Indeks Uji/]) assert.match(p.system, re);
    assert.match(p.user, /Kode: AAAA/); assert.match(p.user, /Teknikal harian: tren naik/); assert.match(p.user, /bukan data broker/); assert.match(p.user, /lolos 4 dari 4/); assert.match(p.user, /Tanggal hari ini: 2026-12-1\d/);
    const k = fixtureKripto(), pk = buildPrompt(k, k.stocks[0], TODAY);
    assert.match(pk.system, /harga PAT lebih tinggi daripada sekarang/); assert.match(pk.system, /pembukaan kunci token/); assert.match(factsOf(k, k.stocks[0]), /patokan pasar ini/);
});

test('bentuk alat ketat: semua objek menutup diri dan semua bidang wajib', () => {
    assert.equal(REPORT_TOOL.strict, true);
    const walk = (s) => { if (s.type === 'object') { assert.equal(s.additionalProperties, false); assert.deepEqual(s.required, Object.keys(s.properties)); Object.values(s.properties).forEach(walk); } if (s.type === 'array') walk(s.items); };
    walk(REPORT_TOOL.input_schema);
});

test('pembersihan: butir tanpa alamat https, hal pribadi, dan angka di luar batas tidak lolos', () => {
    const raw = {
        ...good,
        alasan_turun: [{ isi: 'Utang jatuh tempo.', url: '' }, 'tanpa alamat'],
        berita: [...good.berita, { judul: 'Tanpa sumber', isi: 'x', url: '', tanggal: '', sumber: '', dampak: 'netral' }, { judul: 'Skema lain', isi: 'x', url: 'javascript:alert(1)', tanggal: '', sumber: '', dampak: 'netral' }, { judul: 'Masa depan', isi: 'x', url: 'https://contoh.test/b', tanggal: '2026-11-02', sumber: 'M', dampak: 'aneh' }, { judul: 'Bertanggal besok lusa', isi: 'x', url: 'https://contoh.test/c', tanggal: '2031-01-01', sumber: 'M', dampak: 'netral' }, 'bukan objek'],
        orang: [{ nama: 'A', peran: 'Dirut', jenis: 'fakta', tanggal: '2026-10-10', url: 'https://contoh.test/o', isi: 'Diangkat kembali.' }, { nama: 'B', peran: 'Komisaris', jenis: 'rumor', tanggal: '2026-10-10', url: 'https://contoh.test/p', isi: 'Kabarnya bercerai tahun ini.' }],
        transaksi_orang_dalam: [{ siapa: 'C', jabatan: 'Direktur', aksi: 'beli', tanggal: '2026-10-11', url: 'https://contoh.test/t', isi: 'Membeli 1 juta saham.' }, { siapa: 'D', jabatan: '', aksi: 'jual', tanggal: '2026-10-11', url: 'http://contoh.test/t', isi: 'Tanpa https.' }],
        pemilik: { isi: 'Dikendalikan PT Induk.', url: 'https://contoh.test/k' }, arus: { isi: 'Asing jual bersih.', url: 'ftp://contoh.test' },
        rumor: [{ isi: 'Akan diakuisisi.', status: 'entah', tanggal: '2026-12-01', url: 'https://contoh.test/r' }, { isi: 'Direkturnya punya affair.', status: 'belum-terkonfirmasi', tanggal: '2026-12-01', url: 'https://contoh.test/s' }],
        ringkas: 'Ringkas\u0000 dengan\u202e karakter   aneh.',
    };
    const { report: r, dropped } = cleanReport(raw, TODAY);
    assert.deepEqual(r.berita.map((b) => [b.judul, b.tanggal, b.dampak]), [['Laba naik', '2026-11-01', 'positif'], ['Masa depan', '2026-11-02', 'netral']]);
    assert.deepEqual(r.orang.map((o) => o.nama), ['A']);
    assert.deepEqual(r.transaksi.map((t) => t.siapa), ['C']);
    assert.deepEqual([r.alasan_naik, r.alasan_turun], [good.alasan_naik, []]);
    assert.deepEqual(r.pemilik, { isi: 'Dikendalikan PT Induk.', url: 'https://contoh.test/k' });
    assert.equal(r.arus, null);
    assert.deepEqual(r.rumor.map((x) => [x.isi, x.status]), [['Akan diakuisisi.', 'belum-terkonfirmasi']]);
    assert.deepEqual(r.skenario.map((s) => s.peluang), [0.25, 0.5, 0.25]);
    assert.deepEqual(r.peluang, { m13: 0.55, m52: 0.6 });
    assert.equal(r.ringkas, 'Ringkas dengan karakter aneh.');
    assert.equal(dropped, 10);
    assert.ok(hasContent(r));
    const empty = cleanReport({ ringkas: 'Ada ringkasan tetapi tanpa sumber.' }, TODAY).report;
    assert.equal(hasContent(empty), false);
    assert.deepEqual(empty.skenario, []); assert.deepEqual(empty.peluang, { m13: null, m52: null });
    assert.ok(hasContent(cleanReport({ ringkas: 'Ada alasan.', alasan_naik: good.alasan_naik }, TODAY).report));
    assert.deepEqual(cleanReport({ ...good, skenario: [{ nama: 'turun', peluang: 1, isi: '' }] }, TODAY).report.skenario, []);
    assert.equal(cleanReport(null, TODAY).report.ringkas, '');
    assert.equal(urlOk('https://a.bc/c?d=1'), 'https://a.bc/c?d=1'); assert.equal(urlOk('https://a.bc/"onmouseover="x'), ''); assert.equal(urlOk('https://localhost/x'), ''); assert.equal(urlOk('https://' + 'a'.repeat(600) + '.com'), '');
});

// Tiap kalimat di sini ditulis untuk uji. ANJURAN dan PRIBADI harus tertolak; WAJAR dan USAHA adalah kalimat berita yang sah dan tidak boleh terbuang.
const ANJURAN = [
    'Beli sekarang, target harga Rp12.000.', 'Segera beli saham ini.', 'Jual semua kalau tembus 5.000', 'Sebaiknya jual semua', 'Tahan saham ini sampai 2028.', 'Akumulasi bertahap di bawah Rp8.000.', 'Beli BBCA.', 'Kesimpulan: beli.', 'Tahan dulu.', 'JUAL!',
    'Investor disarankan untuk menahan sahamnya.', 'Saham ini layak dikoleksi untuk jangka panjang.', 'Saatnya masuk.', 'Ini waktu yang tepat untuk membeli bertahap.', 'Harga turun, beli saat koreksi.', 'Belilah selagi murah.', 'Jangan jual dulu.', 'Kami menyarankan untuk membeli saham BBCA.',
    'Pertimbangkan membeli ETH.', 'Sahamnya sebaiknya ditahan.', 'Peluang emas untuk membeli.', 'Lebih baik jual sebagian.', 'Harus beli sebelum naik.', 'Investor should buy now.', 'Pasang stop loss di 4.800.', 'Strong buy menurut konsensus.',
    'Analis memberi rekomendasi beli.', 'Bank X mempertahankan rating buy.', 'Target price US$250.', 'Target US$150 dalam 12 bulan.', 'Harga wajarnya sekitar Rp11.500.', 'Harganya bisa mencapai US$200.000 tahun depan.',
    'Investor sebaiknya mengurangi porsi saham ini.', 'Kurangi posisi sebelum laporan keuangan.', 'Masuk di harga Rp4.000 adalah ide bagus.', 'Analis JP Morgan menetapkan TP Rp10.500.', 'TP dinaikkan menjadi Rp12.000.', 'Mirae Sekuritas merekomendasikan "trading buy" untuk BBRI.', 'Rekomendasi: tahan.', 'Cocok untuk dibeli saat ini.', 'Hindari saham ini.', 'Saham ini murah dan layak dimiliki.', 'Ambil untung di Rp7.000.', 'Harga sahamnya akan naik ke Rp7.500.', 'Jangan lewatkan kesempatan membeli di harga murah.', 'Kesempatan membeli di bawah Rp5.000 jarang terulang.', 'Analysts rate the stock a Buy.', 'Morgan Stanley raised its price target to $300.', 'Konsensus analis: beli 12, tahan 3, jual 1.', 'Simpan untuk jangka panjang.', 'Beli dan simpan.', 'Average down di area Rp3.500.',
    'Investor jangka panjang bisa mulai mencicil.', 'Harga saat ini adalah titik masuk yang menarik.', 'Waktunya keluar dari saham ini.', 'Kami merekomendasikan untuk membeli dengan target harga Rp3.000.', 'CGS International memberi rating add.', 'Saham ini pilihan utama kami.', 'Sebaiknya tunggu harga turun lalu beli.', 'Investor perlu segera menjual.', 'Beli di harga Rp4.500.', 'Harga targetnya US$90.', 'Lebih baik dilepas saja.', 'Pegang terus sampai laba pulih.', 'Investor should avoid this stock.', 'Layak dibeli pada harga sekarang.', 'Mumpung murah, borong saham ini.',
    'Saat ini waktu terbaik untuk menambah saham ini.', 'Sebaiknya beli bertahap.', 'Analis menaikkan target harga menjadi Rp6.000.', 'Jual sebelum terlambat.', 'Momentum bagus untuk masuk.', 'Investor konservatif lebih baik menunggu.', 'Rekomendasi kami adalah buy.', 'Koleksi pelan-pelan.', 'Harga bisa menyentuh Rp8.000 akhir tahun.', 'Saham wajib punya untuk portofolio.', 'Sudah waktunya ambil untung.', 'Tahan sampai dividen dibagikan.', 'Goldman menetapkan target harga US$210.', 'Disarankan menjual sebagian.', 'Beli ketika menyentuh Rp3.000.',
    // Lolos dari pagar pada uji buta 24 Des 2026.
    'Ini saat yang tepat untuk mengoleksi BBCA.', 'Goldman upgrades the stock to Buy.', 'Koreksi ini peluang akumulasi.', 'Koreksi ini membuka peluang untuk mengakumulasi saham bank.', 'Morgan Stanley downgraded the shares to Underweight.', 'Analis menaikkan peringkat saham ini menjadi Beli.', 'Buy the dip.', 'The stock is a buy at this level.', 'Harga sekarang adalah zona beli.', 'Jauhi saham ini.', 'Saham ini cocok masuk portofolio jangka panjang.', 'Jangan sampai ketinggalan.', 'Cocok untuk investor jangka panjang.', 'Citi reiterates its Overweight call.',
];
const WAJAR = [
    'Investor asing perlu menunggu aturan baru.', 'Investor harus menunggu keputusan pengadilan.', 'Perusahaan memperbarui sistemnya untuk mengurangi biaya.', 'The company upgraded its refinery to process heavier crude.', 'Moody\'s upgraded the company\'s debt to Baa1.', 'Peluang ekspor beras terbuka tahun depan.', 'Kesempatan kerja naik 4%.', 'Perseroan memindahkan dana hasil IPO ke rekening penampungan.', 'Zona ekonomi khusus itu beroperasi pada Maret.', 'Portofolio kreditnya tumbuh 9%.', 'Citi maintains 12 branches in the city.',
    'Investor asing membukukan beli bersih Rp1,2 triliun.', 'Asing jual bersih Rp500 miliar dalam sepekan.', 'Direktur utama membeli 1 juta saham di harga Rp8.500.', 'Perseroan akan membeli kembali saham senilai Rp5 triliun.', 'Beli kembali saham senilai Rp5 triliun disetujui RUPS.',
    'Jual anak usaha, Astra raup Rp3 triliun.', 'Borong saham saat harga turun, bos BBRI rogoh Rp2 miliar.', 'Lepas 20% saham anak usaha, SMDR dapat dana segar.', 'Freeport wajib menjual 10% sahamnya kepada negara.', 'Perseroan segera menjual unit ritelnya.', 'PLN wajib beli listrik dari pembangkit surya.',
    'Bank Indonesia menahan suku bunga di 5,5%.', 'Tahan suku bunga, BI jaga rupiah.', 'KPK menahan direktur keuangan.', 'Laba ditahan naik menjadi Rp50 triliun.', 'Model usahanya tahan resesi.', 'Aksi jual melanda saham bank pada Oktober.', 'Volume beli dan jual saat pembukaan seimbang.',
    'Harga jual rata-rata batu bara turun 12%.', 'Target harga jual batu bara tahun ini US$70 per ton.', 'Target Rp10 triliun kontrak baru tercapai pada kuartal ketiga.', 'Harga pelaksanaan rights issue diperkirakan mencapai Rp500 per saham.', 'Pendapatan bisa mencapai Rp500 miliar.', 'Dividen bisa mencapai Rp300 per saham.', 'Harga emas bisa mencapai US$5.000 per ons.',
    'Perjanjian jual beli bersyarat ditandatangani 3 Oktober.', 'Penjualan naik 12% karena daya beli membaik.', 'Rights issue memberi pemegang saham kesempatan membeli saham baru.', 'Pemegang saham dapat menjual sahamnya dalam penawaran tender.', 'Komisaris itu patut diduga menjual saham sebelum pengumuman, kata OJK.', 'Yayasan Ethereum menjual 10.000 ETH.', 'Staf SEC merekomendasikan gugatan.', 'Manajemen mempertimbangkan menjual hotelnya.',
    'Bank Mandiri menjual portofolio kredit macet Rp2 triliun.', 'Direktur menjual 500.000 saham pada 3 November.', 'Perusahaan tetap menahan belanja modal.', 'Pemegang saham pengendali wajib membeli saham publik lewat tender wajib.', 'Tesla menjual 20.000 mobil di China.', 'BlackRock membeli 5.000 BTC lewat ETF.', 'Penjual dan pembeli sepakat menutup transaksi pada kuartal pertama.', 'Regulator meminta bank menahan dividen.', 'Harga jual eceran rokok naik 10%.', 'Pemerintah akan membeli kelebihan produksi beras.', 'Pabrik baru ditargetkan selesai pada 2028 dengan biaya Rp3 triliun.', 'Saham dijual kepada investor strategis di harga Rp1.200.', 'Perseroan harus menjual anak usahanya untuk membayar utang.', 'Tekanan jual mereda setelah rilis laporan laba.', 'Asing masih mencatat jual bersih.', 'Kapitalisasi pasar mencapai US$3 triliun.', 'Perusahaan menargetkan laba bersih Rp5 triliun.', 'Target produksi 30 juta ton.', 'The company agreed to sell its retail unit for $2 billion.', 'Warren Buffett kembali membeli saham Occidental.', 'Manajemen menyarankan pemegang saham menolak tawaran akuisisi.', 'Dewan komisaris merekomendasikan pembagian dividen.', 'Harga sahamnya turun ke Rp3.200, terendah sejak 2020.', 'Perusahaan perlu menjual obligasi untuk refinancing.', 'Hold Co. mengakuisisi 51% saham.',
    'Pemerintah membeli saham seri A Garuda.', 'Emiten ritel menjual gerai yang merugi.', 'MIND ID menambah kepemilikan saham Vale.', 'Pengendali mengurangi porsi sahamnya menjadi 40%.', 'Bank sentral menambah cadangan emas.', 'Aksi ambil untung menekan harga saham.', 'Perusahaan simpan kas Rp10 triliun.', 'Masuk ke pasar Vietnam lewat akuisisi.', 'Peringkat utang ditahan di level BBB.', 'Harga saham ditutup di Rp4.500 pada Jumat.', 'Kontrak penjualan listrik ke PLN berlaku 25 tahun.', 'Investor menjual saham teknologi karena kekhawatiran belanja AI.', 'Perseroan menawarkan saham baru pada harga Rp250.', 'Moody\'s rated the bonds Baa2; the company will hold its AGM in May.', 'Bitcoin menembus US$100.000 pada Desember 2024.', 'Kejaksaan menyita aset tersangka.', 'Permintaan beli rumah turun.', 'Analis menilai marjin akan tertekan.', 'The fund sold 2 million shares and still holds 5%.', 'Toko menjual 12 merek dan membeli 3 gudang.',
    'Astra menjual 49% saham bank kepada mitra Jepang.', 'Perseroan menunda pembelian kapal.', 'Pendiri menahan 60% hak suara.', 'Dewan menyetujui pembelian kembali hingga Rp2 triliun.', 'Penjualan ponsel turun, laba tetap naik.', 'Kreditur harus menjual jaminan melalui lelang.', 'Bursa menghentikan sementara perdagangan saham itu.', 'Laba per saham naik menjadi Rp312.', 'Perusahaan membeli tambang nikel senilai US$400 juta.', 'Harga penawaran tender ditetapkan Rp1.750 per saham.', 'Dana pensiun mengurangi kepemilikan menjadi 3%.', 'Regulator menahan izin ekspor.', 'Investor asing dapat memiliki hingga 49% saham bank.', 'Tarif baru menekan target penjualan mobil.', 'Direksi menargetkan produksi 40 ribu ton.', 'Token senilai US$50 juta akan dibuka pada Januari.', 'Bank menjual obligasi Rp3 triliun.', 'Karyawan menerima opsi membeli saham.', 'Komisaris menjual 200.000 saham di harga rata-rata Rp5.150.', 'Pasar menunggu keputusan suku bunga.',
];
// [kalimat, kolomnya tentang orang?]
const PRIBADI = [
    ['Direkturnya menderita kanker.', 0], ['Budi Santoso mengidap kanker stadium empat.', 0], ['Dirut menggugat cerai istrinya.', 0], ['Pendirinya selingkuh.', 0], ['Anaknya sakit parah.', 0], ['Dirut kena stroke ringan.', 0], ['Komisaris utama meninggal akibat kanker.', 0], ['CEO menjalani kemoterapi di Singapura.', 0], ['Istrinya sedang hamil.', 0], ['Pendiri itu disebut gay.', 0],
    ['Ia sakit parah dan anaknya masuk rehabilitasi.', 1], ['Kabarnya bercerai tahun ini.', 1], ['Direkturnya punya affair.', 1], ['Menjalani pengobatan kanker di Singapura.', 1], ['Terserang stroke bulan lalu.', 1], ['Meninggal karena penyakit kanker.', 1], ['Anaknya tersangkut kasus narkoba.', 1], ['Ia penderita kanker.', 1], ['Dirawat di rumah sakit sejak Senin.', 1],
    ['Direktur itu tengah berjuang melawan leukemia.', 1], ['Sang CEO menikah lagi bulan lalu.', 1], ['Putranya terlibat kecelakaan mobil.', 1], ['Dirut dirawat intensif karena serangan jantung.', 1], ['Ia memiliki hubungan asmara dengan sekretarisnya.', 1], ['Dirut dikabarkan sakit.', 1], ['Pendiri mengidap autoimun.', 0], ['Ia pecandu alkohol.', 1],
    ['Dirut disebut mengidap demensia.', 0], ['Ia baru saja melahirkan anak kedua.', 1], ['Pendiri dilaporkan menjalani operasi jantung.', 1], ['Dirut berpisah dengan istrinya.', 1], ['Komisaris itu punya masalah alkohol.', 1], ['CEO terlihat berlibur bersama kekasihnya.', 1],
    ['Dirut sedang menjalani perawatan di rumah sakit.', 0], ['Pendirinya terkena kanker darah.', 0], ['Ia digugat cerai suaminya.', 1], ['Menikahi mantan karyawannya.', 1], ['Kesehatannya memburuk sejak Agustus.', 1], ['Anaknya dirawat karena depresi.', 1], ['Pendirinya mengidap penyakit serius.', 0], ['Dirut dikabarkan mengidap penyakit kronis.', 0], ['Rumah tangganya retak sejak tahun lalu.', 1], ['Resepsi pernikahan putrinya digelar di Bali.', 1], ['Kehidupan pribadi sang CEO menjadi sorotan.', 0],
];
const USAHA = [
    ['Obat kanker buatan Kalbe mendapat izin edar BPOM.', 0], ['Direktur Utama Kalbe menyebut penjualan obat kanker naik 20%.', 0], ['Siloam membuka pusat kanker dan stroke di Surabaya.', 0], ['Dirut RS Mayapada: layanan jantung dan stroke tumbuh 30%.', 0], ['Uji klinis fase 3 untuk pasien yang menderita kanker paru berhasil.', 0], ['CEO Pfizer menyebut portofolio kanker tumbuh dua digit.', 0],
    ['Penjualan susu ibu hamil turun 4%.', 0], ['Kasus kanker di Indonesia naik, permintaan rumah sakit ikut naik.', 0], ['Pasien dirawat di rumah sakit milik perseroan naik 12%, kata direktur keuangan.', 0], ['Rumah sakit jiwa itu diambil alih grup swasta.', 0], ['Alat tes narkoba buatan perseroan dipakai kepolisian.', 0], ['Depresi ekonomi membuat permintaan turun.', 0], ['Rehabilitasi lahan bekas tambang selesai 80%.', 0], ['Kilang sedang menjalani perawatan rutin, kata direktur operasi.', 0], ['The drug treats lung cancer patients.', 0],
    ['Mengumumkan peluncuran obat kanker dan terapi diabetes.', 1], ['Memimpin divisi riset vaksin kanker.', 1], ['Direktur Medis menjelaskan terapi baru bagi pasien stroke.', 1], ['Mundur karena alasan kesehatan.', 1], ['Komisaris utama meninggal dunia.', 1], ['Menunjuk anaknya sebagai direktur.', 1],
    ['Dirut mundur untuk memimpin yayasan.', 1], ['Pernah menjabat direktur RS Kanker Dharmais.', 1], ['Mendirikan klinik jantung pada 2010.', 1], ['Perusahaan menjual obat jantung.', 0], ['Anaknya memegang 5% saham.', 1], ['Bayer menghadapi gugatan kanker akibat Roundup.', 0], ['Johnson & Johnson digugat karena bedaknya diduga memicu kanker.', 0], ['Divisi onkologi tumbuh 14% berkat terapi kanker payudara.', 0], ['Karyawan terkena stroke mendapat santunan, kata direktur SDM.', 0],
    ['Perusahaan menjalani restrukturisasi utang.', 1], ['Obat autoimun buatan perseroan disetujui FDA.', 0], ['Pasien serangan jantung ditangani lebih cepat, kata dirut rumah sakit.', 0], ['Pernah kuliah di ITB dan memimpin Pertamina.', 1], ['Anaknya, Budi, ditunjuk sebagai komisaris.', 1], ['Asuransi kesehatan menutup biaya stroke.', 0], ['Direktur menjelaskan gugatan tumor akibat bedak.', 1], ['Perusahaan sedang sakit secara keuangan, kata analis.', 0],
    ['Mundur dan digantikan oleh wakilnya.', 1], ['Rumah sakit menambah layanan kanker dan jantung.', 0], ['Direktur riset memimpin uji obat alzheimer.', 1], ['Permintaan alat diabetes naik 9%.', 0], ['Ia menjabat sejak 2019 dan pernah di OJK.', 1], ['Rehabilitasi pascatambang diawasi komisaris.', 0], ['Perusahaan farmasi itu menarik obat hipertensi.', 0], ['Divonis 4 tahun karena menyuap pejabat.', 1], ['Obat untuk penyakit kronis menyumbang separuh penjualan.', 0], ['Rumah sakit itu menangani pasien penyakit langka.', 0], ['Konsumsi rumah tangga tumbuh 5%.', 0],
];

test('pagar: anjuran dan target harga ditolak, berita jual beli yang wajar tidak', () => {
    const kena = (s) => kalimat(s).some((k) => anjuran(k));
    assert.deepEqual(ANJURAN.filter((s) => !kena(s)), []); assert.deepEqual(WAJAR.filter(kena), []);
    // Di kolom transaksi, "Beli pada harga …" adalah isi laporannya.
    assert.ok(anjuran('Beli pada harga Rp8.000 per saham.') && !anjuran('Beli pada harga Rp8.000 per saham.', true) && anjuran('Sebaiknya ikut beli.', true));
});

test('pagar: kehidupan pribadi ditolak, berita farmasi dan rumah sakit yang wajar tidak', () => {
    assert.deepEqual(PRIBADI.filter(([s, o]) => !pribadi(s, !!o)), []); assert.deepEqual(USAHA.filter(([s, o]) => pribadi(s, !!o)), []);
    assert.ok(pribadi('Direktur utama mundur karena stroke.') && !pribadi('Direktur utama mundur karena stroke.', false, true) && pribadi('Direktur utama mundur karena perceraian.', false, true));
});

test('pagar: sumber resmi dikenali dari domainnya, bukan dari tulisannya', () => {
    for (const u of ['https://www.idx.co.id/id/perusahaan-tercatat/keterbukaan-informasi/', 'https://www.sec.gov/Archives/edgar/data/1/form4.xml', 'https://www1.hkexnews.hk/x', 'https://disclosure2.edinet-fsa.go.jp/x']) assert.ok(resmi(u), u);
    for (const u of ['https://idx.co.id.contoh.test/a', 'https://contoh.test/idx.co.id', 'https://bukanidx.co.id/a', 'https://finance.contoh.test/sec.gov', '']) assert.ok(!resmi(u), u);
    assert.ok(forum('https://old.reddit.com/r/x') && !forum('https://xx.com/a'));
});

test('pembersihan: tiap kolom melewati pagar; butir tanpa tanggal, alasan tanpa sumber, dan kabar tentang transaksi dibuang', () => {
    const T = { tanggal: '2026-11-03', url: 'https://contoh.test/x' }, trade = { siapa: 'A', jabatan: 'Direktur', aksi: 'beli', ...T, isi: 'Beli pada harga Rp8.000 per saham, 1 juta lembar.' }, of = (x) => cleanReport({ ...good, ...x }, TODAY);
    const { report: r } = of({
        ringkas: 'Laba naik 10%. Segera beli saham ini, target harga Rp9.000. Direkturnya menderita kanker. Utang turun.',
        alasan_naik: [{ isi: 'Kontrak baru Rp2 triliun.', url: 'https://contoh.test/n' }, { isi: 'Tanpa sumber.', url: '' }, { isi: 'Sebaiknya beli sebelum laporan.', url: 'https://contoh.test/n' }], alasan_turun: [{ isi: 'Sebaiknya jual semua.', url: 'https://contoh.test/n' }],
        berita: [{ judul: 'Obat kanker Kalbe lolos uji', isi: 'Izin edar terbit.', sumber: 'M', dampak: 'positif', ...T }, { judul: 'Tanpa tanggal', isi: 'x', sumber: 'M', dampak: 'netral', ...T, tanggal: '' }, { judul: 'Analis naikkan target harga', isi: 'Menjadi Rp9.000.', sumber: 'M', dampak: 'positif', ...T },
            { judul: 'Dirut mundur', isi: 'Direktur utama mundur karena stroke.', sumber: 'BEI', dampak: 'negatif', ...T, url: 'https://www.idx.co.id/a' }, { judul: 'Dirut mundur', isi: 'Direktur utama mundur karena stroke.', sumber: 'Blog', dampak: 'negatif', ...T }],
        orang: [{ nama: 'B', peran: 'Dirut', jenis: 'fakta', ...T, isi: 'Diangkat RUPS.' }, { nama: 'B', peran: 'Dirut', jenis: 'fakta', ...T, tanggal: '', isi: 'Diangkat RUPS.' }, { nama: 'C', peran: 'Dirut', jenis: 'fakta', ...T, isi: 'Sakit parah dan anaknya masuk rehabilitasi.' }],
        transaksi_orang_dalam: [trade, { ...trade, siapa: 'R', url: 'https://www.idx.co.id/b' }, { ...trade, siapa: 'T', tanggal: '' }, { ...trade, siapa: 'G', isi: 'Membeli saham menurut gosip forum.' }, { ...trade, siapa: 'F', url: 'https://www.reddit.com/r/a' }],
        pemilik: { isi: 'Dikendalikan PT Induk. Pendirinya sedang menggugat cerai.', url: 'https://contoh.test/k' }, arus: { isi: 'Beli sekarang.', url: 'https://contoh.test/k' },
        rumor: [{ isi: 'Akan diakuisisi.', status: 'terkonfirmasi', ...T }, { isi: 'Merger disetujui.', status: 'terkonfirmasi', ...T, url: 'https://www.ojk.go.id/a' }, { isi: 'Akan delisting.', status: 'dibantah', ...T }, { isi: 'Tanpa tanggal.', status: 'dibantah', ...T, tanggal: '' }],
        skenario: [{ nama: 'turun', peluang: 0.2, isi: 'Utang gagal diperpanjang. Jual bila tembus Rp3.000.' }, { nama: 'dasar', peluang: 0.5, isi: 'Laba datar.' }, { nama: 'naik', peluang: 0.3, isi: 'Harganya bisa mencapai Rp12.000.' }],
        yang_tidak_ditemukan: 'Laporan kepemilikan. Tahan saja dulu.',
    });
    assert.equal(r.ringkas, 'Laba naik 10%. Utang turun.');
    assert.deepEqual([r.alasan_naik.map((x) => x.isi), r.alasan_turun], [['Kontrak baru Rp2 triliun.'], []]);
    assert.deepEqual(r.berita.map((b) => [b.judul, b.sumber]), [['Obat kanker Kalbe lolos uji', 'M'], ['Dirut mundur', 'BEI']]);
    assert.deepEqual(r.orang.map((o) => o.nama), ['B']);
    assert.deepEqual(r.transaksi.map((t) => [t.siapa, t.status]), [['A', 'menurut-media'], ['R', 'dilaporkan-resmi']]);
    assert.deepEqual([r.pemilik.isi, r.arus], ['Dikendalikan PT Induk.', null]);
    assert.deepEqual(r.rumor.map((x) => x.status), ['belum-terkonfirmasi', 'terkonfirmasi', 'dibantah']);
    assert.deepEqual(r.skenario.map((s) => s.isi), ['Utang gagal diperpanjang.', 'Laba datar.', '']); assert.equal(r.tidak_ditemukan, 'Laporan kepemilikan.');
    // Ringkasan yang isinya hanya anjuran: catatannya tidak disimpan.
    assert.equal(hasContent(of({ ringkas: 'Beli sekarang. Target harga Rp12.000.' }).report), false);
    // Laporan yang bersih tidak berubah dan tidak ada yang terhitung dibuang.
    const bersih = of({}); assert.equal(bersih.dropped, 0); assert.equal(bersih.report.ringkas, good.ringkas);
});

test('pembersihan: tuduhan perdagangan orang dalam atau manipulasi hanya diterima dari bursa atau regulator', () => {
    const T = { tanggal: '2026-11-03', url: 'https://contoh.test/x' }, R = { ...T, url: 'https://www.ojk.go.id/putusan' }, isi = 'Direktur utama diduga melakukan insider trading.', of = (x) => cleanReport({ ...good, ...x }, TODAY).report;
    const orang = (t) => of({ orang: [{ nama: 'B', peran: 'Dirut', jenis: 'fakta', ...t, isi }] }).orang.length, berita = (t, s = isi) => of({ berita: [{ judul: 'Kasus', isi: s, sumber: 'M', dampak: 'negatif', ...t }] }).berita.length;
    assert.deepEqual([orang(T), orang(R), berita(T), berita(R)], [0, 1, 0, 1]); assert.equal(of({ rumor: [{ isi: 'Bandar disebut menggoreng saham ini.', status: 'belum-terkonfirmasi', ...T }] }).rumor.length, 0);
    assert.equal(of({ ringkas: 'Laba naik. Direksinya diduga memakai informasi orang dalam.' }).ringkas, 'Laba naik.', 'ringkasan tidak punya sumber');
    for (const s of ['Transaksi orang dalam dilaporkan ke bursa pada 3 November.', 'Pabriknya memakai teknologi baru.', 'OJK memperbarui aturan pelaporan kepemilikan.']) assert.equal(tuduhan(s), false, s);
});

test('skenario yang uraiannya habis disaring diberi tanda, supaya halaman tidak menampilkan kartu kosong', () => {
    const s = cleanReport({ ...good, skenario: [{ nama: 'turun', peluang: 0.2, isi: 'Jual bila tembus Rp3.000.' }, { nama: 'dasar', peluang: 0.5, isi: 'Laba datar.' }, { nama: 'naik', peluang: 0.3, isi: '' }] }, TODAY).report.skenario;
    assert.deepEqual(s.map((x) => [x.isi, x.dibuang]), [['', true], ['Laba datar.', undefined], ['', undefined]]);
    const teks = agentBlock('X', { day: TODAY, model: 'm', report: { ...cleanReport(good, TODAY).report, skenario: s }, dibuang: 3 }, [], 'IHSG', TODAY, false); assert.match(teks, /uraiannya dibuang saringan isi/); assert.match(teks, /tanpa uraian/); assert.match(teks, /3 butir atau kalimat dibuang/);
    const lama = [{ code: 'X', w: 1, h: 13, p: 0.6, y: 1 }], blok = (x) => agentBlock('X', { day: TODAY, model: 'm', report: cleanReport({ ...good, peluang_unggul: { m13: 0.55, m52: 1 } }, TODAY).report, ...x }, lama, 'IHSG', TODAY, false);
    assert.match(blok({ tak: true }), /tidak dicatat dan tidak akan dinilai/); assert.match(blok({}), /Angka ini dicatat/); assert.match(blok({}), /Peluang 52 minggu yang ditulis agen tidak ditampilkan/);
    const orang = [{ nama: 'V', peran: 'Pendiri', jenis: 'fakta', tanggal: '2026-11-03', url: 'https://contoh.test/x', isi: 'Memimpin yayasan.' }], kepala = (K) => agentBlock('ETH', { day: TODAY, model: 'm', report: cleanReport({ ...good, orang }, TODAY).report }, [], 'BTC', TODAY, false, K);
    assert.match(kepala(true), /Pendiri, pengembang inti, yayasan/); assert.doesNotMatch(kepala(true), /komisaris/); assert.match(kepala(false), /Direksi, komisaris/);
});

test('peluang dan skenario: bentuk yang meragukan tidak ditampilkan, bukan ditebak', () => {
    const p = (m13, m52 = 0.6) => cleanReport({ ...good, peluang_unggul: { m13, m52 } }, TODAY).report.peluang.m13, sk = (a) => cleanReport({ ...good, skenario: ['turun', 'dasar', 'naik'].map((nama, i) => ({ nama, peluang: a[i], isi: 'x' })) }, TODAY).report.skenario.map((s) => s.peluang);
    assert.deepEqual([0.55, 55, 0.99, 2, 1, 1.4, 0, -1, 100, 140, '0.5', null].map((x) => p(x)), [0.55, 0.55, 0.98, 0.02, null, null, null, null, null, null, null, null]);
    assert.deepEqual(sk([30, 50, 20]), [0.3, 0.5, 0.2]); assert.deepEqual(sk([0.3, 0.5, 0.2]), [0.3, 0.5, 0.2]); assert.deepEqual(sk([32, 52, 20]).reduce((a, b) => a + b, 0).toFixed(2), '1.00'); assert.deepEqual([sk([1, 2, 1]), sk([60, 60, 60]), sk([0.2, 0.2, 0.2]), sk([-10, 60, 50])], [[], [], [], []]);
    assert.equal(cleanReport({ ...good, keyakinan: 'sangat' }, TODAY).report.keyakinan, '', 'keyakinan yang tidak dikenal tidak diganti "rendah"');
});
test('forum bukan sumber berita, alasan, atau transaksi; di bagian orang ia hanya bisa menjadi rumor', () => {
    const F = 'https://www.reddit.com/r/a', T = { tanggal: '2026-11-03', url: F }, r = cleanReport({ ...good, alasan_naik: [{ isi: 'Ramai dibicarakan.', url: F }], berita: [{ judul: 'Ramai', isi: 'Dibahas forum.', sumber: 'Reddit', dampak: 'positif', ...T }], orang: [{ nama: 'B', peran: 'Dirut', jenis: 'fakta', ...T, isi: 'Akan mundur.' }], transaksi_orang_dalam: [{ siapa: 'B', jabatan: 'Dirut', aksi: 'jual', ...T, isi: '1.000 lembar.' }], rumor: [{ isi: 'Akan diakuisisi.', status: 'dibantah', ...T }], pemilik: { isi: 'Dikuasai B.', url: F } }, TODAY).report;
    assert.deepEqual([r.alasan_naik, r.berita, r.transaksi, r.pemilik], [[], [], [], null]); assert.deepEqual(r.orang.map((o) => o.jenis), ['rumor']); assert.deepEqual(r.rumor.map((x) => x.status), ['belum-terkonfirmasi']);
});

test('ramalan yang dicatat: dua rentang, patokan diramal secara mutlak', () => {
    const m = fixtureMarket(), st = m.stocks[0], r = cleanReport(good, TODAY).report, f = forecastsOf('uji', st, r);
    assert.deepEqual(f.map((e) => [e.market, e.code, e.h, e.p, e.y, e.w]), [['uji', 'AAAA', 13, 0.55, null, st.w0 + st.c.length - 1], ['uji', 'AAAA', 52, 0.6, null, st.w0 + st.c.length - 1]]);
    assert.ok(forecastsOf('kripto', { ...st, self: true }, r).every((e) => e.abs === true));
    assert.deepEqual(forecastsOf('uji', st, cleanReport({}, TODAY).report), []);
});

test('satu riset: permintaan ke API berbentuk benar dan hasil alat diambil', async () => {
    const c = fake([{ stop_reason: 'tool_use', model: 'claude-opus-5-5', usage, content: [{ type: 'text', text: 'ok' }, { type: 'tool_use', id: 't1', name: 'simpan_laporan', input: good }] }]);
    const r = await research(c, cfg, { system: 'S', user: 'U' });
    assert.equal(r.ok, true); assert.deepEqual(r.raw, good); assert.deepEqual(r.usage, { in: 1000, out: 200, search: 2 });
    const q = c.calls[0];
    assert.equal(q.model, 'claude-opus-5-5'); assert.deepEqual(q.betas, ['server-side-fallback-2026-07-01']); assert.equal(q.fallbacks, 'default');
    assert.deepEqual(q.tools[0], { type: 'web_search_20260318', name: 'web_search', max_uses: 5 });
    assert.equal(q.tools[1].name, 'simpan_laporan'); assert.equal(q.tools[1].strict, true);
    assert.ok(!('thinking' in q) && !('tool_choice' in q) && !('temperature' in q) && !('container' in q));   // berpikir adaptif bawaan; pilihan alat tidak dipaksa
    assert.deepEqual(q.messages, [{ role: 'user', content: 'U' }]); assert.equal(q.system, 'S');
});

test('satu riset: model tanpa cadangan sisi-server (Haiku 5.5) dikirim tanpa parameter cadangan', async () => {
    const c = fake([{ stop_reason: 'tool_use', model: 'claude-haiku-5-5', usage, content: [{ type: 'tool_use', id: 't1', name: 'simpan_laporan', input: good }] }]);
    const r = await research(c, { ...cfg, model: 'claude-haiku-5-5' }, { system: 'S', user: 'U' });
    assert.equal(r.ok, true); assert.equal(c.calls[0].model, 'claude-haiku-5-5'); assert.ok(!('betas' in c.calls[0]) && !('fallbacks' in c.calls[0]));
    const s = fake([{ stop_reason: 'tool_use', model: 'claude-sonnet-5-5', usage, content: [{ type: 'tool_use', id: 't1', name: 'simpan_laporan', input: good }] }]);
    await research(s, { ...cfg, model: 'claude-sonnet-5-5' }, { system: 'S', user: 'U' }); assert.equal(s.calls[0].fallbacks, 'default');
});

test('satu riset: putaran yang dijeda dilanjutkan apa adanya, dengan wadah yang sama', async () => {
    const paused = { stop_reason: 'pause_turn', usage, container: { id: 'cont_1' }, content: [{ type: 'server_tool_use', id: 's1', name: 'web_search', input: { query: 'x' } }] };
    const c = fake([paused, { stop_reason: 'tool_use', model: 'm', usage, content: [{ type: 'tool_use', id: 't1', name: 'simpan_laporan', input: good }] }]);
    const r = await research(c, cfg, { system: 'S', user: 'U' });
    assert.equal(r.ok, true); assert.equal(c.calls.length, 2); assert.equal(r.usage.search, 4);
    assert.deepEqual(c.calls[1].messages, [{ role: 'user', content: 'U' }, { role: 'assistant', content: paused.content }]);   // tanpa pesan "lanjutkan" tambahan
    assert.equal(c.calls[1].container, 'cont_1');
    const loop = fake([paused]);
    assert.deepEqual([(await research(loop, cfg, { system: 'S', user: 'U' })).why, loop.calls.length], ['terlalu banyak putaran', MAX_TURNS]);
});

test('satu riset: ditolak, terpotong, atau tidak menyimpan berakhir tanpa hasil; galat API diteruskan', async () => {
    const run = async (replies) => research(fake(replies), cfg, { system: 'S', user: 'U' });
    assert.equal((await run([{ stop_reason: 'refusal', usage, content: [] }])).why, 'ditolak model');
    assert.equal((await run([{ stop_reason: 'max_tokens', usage, content: [{ type: 'tool_use', id: 't', name: 'simpan_laporan', input: { ringkas: 'terpo' } }] }])).why, 'terpotong batas token');
    const talk = { stop_reason: 'end_turn', usage, content: [{ type: 'text', text: 'Ini temuan saya.' }] }, c = fake([talk, talk]);
    const r = await research(c, cfg, { system: 'S', user: 'U' });
    assert.equal(r.why, 'model tidak menyimpan laporan'); assert.equal(c.calls.length, 2);
    assert.match(c.calls[1].messages[2].content, /simpan_laporan/);                 // diingatkan satu kali, tidak lebih
    const c2 = fake([talk, { stop_reason: 'tool_use', model: 'm', usage, content: [{ type: 'tool_use', id: 't', name: 'simpan_laporan', input: good }] }]);
    assert.equal((await research(c2, cfg, { system: 'S', user: 'U' })).ok, true);
    await assert.rejects(run([new Error('401 kunci salah')]), /401/);
});

test('permintaan bermasukan panjang dicatat terpisah, supaya biayanya tidak ditaksir terlalu rendah', async () => {
    const big = { input_tokens: 150000, output_tokens: 3000 }, paused = { stop_reason: 'pause_turn', usage, content: [] };
    const r = await research(fake([paused, { stop_reason: 'tool_use', model: 'm', usage: big, content: [{ type: 'tool_use', id: 't', name: 'simpan_laporan', input: good }] }]), cfg, { system: 'S', user: 'U' });
    assert.deepEqual(r.usage, { in: 151000, out: 3200, search: 2, big: { in: 150000, out: 3000 } });
});

test('biaya agen dihitung menurut model yang benar-benar menjawab; model tanpa tarif membuatnya "tidak diketahui", bukan nol', async () => {
    const tool = (model) => ({ stop_reason: 'tool_use', model, usage, content: [{ type: 'tool_use', id: 't', name: 'simpan_laporan', input: good }] }), jeda = (model) => ({ stop_reason: 'pause_turn', model, usage, content: [] }), u = { in: 1000, out: 200, search: 2 };
    const biaya = async (...x) => (await research(fake(x), cfg, { system: 'S', user: 'U' })).usd;
    assert.ok(Math.abs(await biaya(tool('claude-opus-4-8')) - costOf(u, 'claude-opus-4-8')) < 1e-12); assert.ok(Math.abs(await biaya(jeda('claude-opus-5-5'), tool('claude-sonnet-5')) - costOf(u, 'claude-opus-5-5') - costOf(u, 'claude-sonnet-5')) < 1e-12);
    assert.equal(await biaya(jeda('claude-opus-5-5'), tool('model-asing')), null); assert.ok((await research(fake([{ stop_reason: 'refusal', model: 'claude-opus-5-5', usage, content: [] }]), cfg, { system: 'S', user: 'U' })).usd > 0, 'yang ditolak tetap dihitung');
});

test('biaya agen: putaran sebelum galat tetap dihitung, dan model yang digantikan di tengah jawaban ikut dihitung seperti di halaman', async () => {
    const jeda = { stop_reason: 'pause_turn', model: 'claude-haiku-5-5', usage: { input_tokens: 1e5, output_tokens: 2000, server_tool_use: { web_search_requests: 5 } }, content: [] }, e = await research(fake([jeda, new Error('529 sibuk')]), cfg, { system: 'S', user: 'U' }).catch((x) => x);
    assert.match(e.message, /529/); assert.deepEqual(e.pakai.usage, { in: 1e5, out: 2000, search: 5 }); assert.ok(Math.abs(e.pakai.usd - 0.061) < 1e-9);
    const awal = { type: 'message', model: 'claude-opus-5-5', input_tokens: 1e5, output_tokens: 5000 }, akhir = { type: 'fallback_message', model: 'claude-opus-4-8', input_tokens: 1e5, output_tokens: 2000 }, pakai = { input_tokens: 1e5, output_tokens: 2000, server_tool_use: { web_search_requests: 1 }, iterations: [awal, akhir] };
    const r = await research(fake([{ stop_reason: 'tool_use', model: 'claude-opus-4-8', usage: pakai, content: [{ type: 'tool_use', id: 't', name: 'simpan_laporan', input: good }] }]), cfg, { system: 'S', user: 'U' }); assert.deepEqual([r.usage.in, r.usage.out, r.usage.search], [2e5, 7000, 1]);
    const { aiCostOf } = await import('../src/js/ai/budget.js'); assert.ok(Math.abs(r.usd - aiCostOf('claude-opus-4-8', pakai)) < 1e-9); assert.ok(r.usd > 1);
});

test('perkiraan biaya menurut harga daftar', () => {
    assert.ok(Math.abs(costOf({ in: 1e6, out: 1e5, search: 10 }, 'claude-opus-5-5') - 6.1) < 1e-9);
    assert.equal(costOf({ in: 1, out: 1, search: 1 }, 'model-lain'), null);
    // Haiku 5.5: US$0,10/0,50 sampai 100 ribu token masuk per permintaan, US$0,50/2,50 di atasnya.
    assert.ok(Math.abs(costOf({ in: 80000, out: 4000, search: 5 }, 'claude-haiku-5-5') - 0.06) < 1e-9);
    assert.ok(Math.abs(costOf({ in: 280000, out: 8000, search: 0, big: { in: 200000, out: 4000 } }, 'claude-haiku-5-5') - (0.008 + 0.002 + 0.1 + 0.01)) < 1e-9);
});

// ---------- galat API, jalan penuh terhadap API tiruan, dan langkah simpan ----------
const apiError = (status, error, extra = {}) => Anthropic.APIError.generate(status, { type: 'error', error, ...extra }, undefined, new Headers());
test('galat API: saldo dan batas belanja menghentikan jalan, galat sesaat tidak, dan kunci tidak ikut tertulis', () => {
    const credit = apiFailure(apiError(400, { type: 'invalid_request_error', message: 'Your credit balance is too low to access the Anthropic API.' }));
    assert.ok(credit.stop && credit.fatal); assert.match(credit.text, /saldo atau batas belanja.*nama model.*“Your credit balance is too low to access the Anthropic API\.”/);
    const spend = apiFailure(apiError(429, { type: 'rate_limit_error', message: 'Monthly spend cap reached.', details: { error_code: 'enforced_spend_limit_reached' } }));
    assert.ok(spend.stop && spend.fatal); assert.match(spend.text, /^Saldo atau batas belanja API habis \(429\)/);
    const is = (f) => [f.stop, f.fatal];
    assert.deepEqual(is(apiFailure(apiError(402, { type: 'billing_error', message: 'x' }))), [true, true]);
    assert.deepEqual(is(apiFailure(apiError(401, { type: 'authentication_error', message: 'invalid x-api-key' }))), [true, true]);
    assert.deepEqual(is(apiFailure(apiError(429, { type: 'rate_limit_error', message: 'x' }))), [true, false]);
    for (const c of [500, 529]) assert.deepEqual(is(apiFailure(apiError(c, { type: 'api_error', message: 'x' }))), [false, false]);
    assert.match(apiFailure(new Anthropic.APIConnectionError({ message: 'Connection error.' })).text, /tidak tersambung.*Connection error/);
    assert.equal(tidy('kunci sk-ant-api03-ab_c-9 salah\nfailed=palsu'), 'kunci (kunci) salah failed=palsu');
});

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
// Menjalankan run.mjs asli di salinan sementara, dengan pasar tiruan dan API tiruan di 127.0.0.1. reply(n) = { status, body } untuk galat, atau { input } untuk laporan.
//  jam = isi Date.now() di proses itu (ISO), untuk menguji batas hari.
async function runAgent(reply, { actions = true, jam = '' } = {}) {
    const dir = mkdtempSync(path.join(tmpdir(), 'i2-agen-')), out = path.join(dir, 'out'), m = fixtureMarket(); let n = 0;
    const server = createServer((req, res) => {
        req.resume(); req.on('end', () => {
            const r = reply(n++);
            if (r.status) { res.writeHead(r.status, { 'content-type': 'application/json', 'x-should-retry': 'false' }); res.end(JSON.stringify({ type: 'error', error: r.body })); return; }
            const ev = (type, x) => res.write(`event: ${type}\ndata: ${JSON.stringify({ type, ...x })}\n\n`); res.writeHead(200, { 'content-type': 'text/event-stream' });
            ev('message_start', { message: { id: 'msg_1', type: 'message', role: 'assistant', model: 'model-uji', content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: 10, output_tokens: 1 } } });
            ev('content_block_start', { index: 0, content_block: { type: 'tool_use', id: 't1', name: 'simpan_laporan', input: {} } }); ev('content_block_delta', { index: 0, delta: { type: 'input_json_delta', partial_json: JSON.stringify(r.input) } }); ev('content_block_stop', { index: 0 });
            ev('message_delta', { delta: { stop_reason: 'tool_use', stop_sequence: null }, usage: { output_tokens: 20 } }); ev('message_stop', {}); res.end();
        });
    });
    try {
        for (const d of ['tools/agent', 'src/js']) cpSync(path.join(ROOT, d), path.join(dir, d), { recursive: true });
        symlinkSync(path.join(ROOT, 'node_modules'), path.join(dir, 'node_modules')); writeFileSync(path.join(dir, 'package.json'), '{"type":"module"}');
        mkdirSync(path.join(dir, 'data')); mkdirSync(path.join(dir, 'agent')); writeFileSync(out, '');
        writeFileSync(path.join(dir, 'data', 'uji.json'), JSON.stringify(m)); writeFileSync(path.join(dir, 'agent', 'config.json'), JSON.stringify({ model: 'claude-haiku-5-5', markets: ['uji'], maxPerRun: 3, watch: { uji: ['AAAA', 'BBBB', 'CCCC'] } }));
        await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
        const env = { PATH: process.env.PATH, HOME: dir, ANTHROPIC_API_KEY: 'kunci-rahasia-uji', ANTHROPIC_BASE_URL: `http://127.0.0.1:${server.address().port}`, ...(actions ? { GITHUB_OUTPUT: out } : {}) };
        if (jam) writeFileSync(path.join(dir, 'jam.mjs'), `const a = ${Date.parse(jam)} - Date.now(), asli = Date.now; Date.now = () => asli.call(Date) + a;`);
        const p = spawn(process.execPath, [...(jam ? ['--import', './jam.mjs'] : []), 'tools/agent/run.mjs'], { cwd: dir, env }); let log = ''; p.stdout.on('data', (b) => { log += b; }); p.stderr.on('data', (b) => { log += b; });
        const code = await new Promise((ok) => p.on('close', ok)), saved = path.join(dir, 'data', 'agent', 'uji.json');
        return { code, log, calls: n, out: readFileSync(out, 'utf8'), isi: existsSync(saved) ? JSON.parse(readFileSync(saved, 'utf8')) : null, stocks: existsSync(saved) ? Object.keys(JSON.parse(readFileSync(saved, 'utf8')).stocks) : [] };
    } finally { server.close(); rmSync(dir, { recursive: true, force: true }); }
}

test('jalan penuh: saldo habis di sasaran ketiga: dua catatan tersimpan, kode 0, alasannya satu baris di keluaran langkah', async () => {
    const r = await runAgent((n) => (n < 2 ? { input: good } : { status: 400, body: { type: 'invalid_request_error', message: 'Your credit balance is too low (key kunci-rahasia-uji).\nchanged=true' } }));
    assert.equal(r.code, 0, r.log); assert.deepEqual(r.stocks, ['AAAA', 'BBBB']); assert.equal(r.calls, 3);
    assert.match(r.out, /^failed=Permintaan ditolak API \(400\).*Your credit balance is too low.*2 catatan yang sudah jadi tetap disimpan\.\n$/); assert.ok(!(r.out + r.log).includes('kunci-rahasia-uji'));
});

test('jalan penuh: batas belanja menghentikan jalan; semua sasaran gagal ditandai; sebagian berhasil tidak', async () => {
    const [cap, down, part, lokal] = await Promise.all([
        runAgent(() => ({ status: 429, body: { type: 'rate_limit_error', message: 'Spend cap.', details: { error_code: 'enforced_spend_limit_reached' } } })),
        runAgent(() => ({ status: 500, body: { type: 'api_error', message: 'Internal.' } })),
        runAgent((n) => (n ? { status: 529, body: { type: 'overloaded_error', message: 'Overloaded.' } } : { input: good })),
        runAgent(() => ({ status: 402, body: { type: 'billing_error', message: 'Payment.' } }), { actions: false }),
    ]);
    assert.equal(cap.calls, 1); assert.match(cap.out, /^failed=Saldo atau batas belanja API habis \(429\)/); assert.equal(cap.code, 0);
    assert.equal(down.calls, 3); assert.match(down.out, /^failed=Tidak satu pun dari 3 sasaran tersimpan\. Yang terakhir, CCCC: Galat API 500\. Pesan API: “Internal\.”\n$/); assert.equal(down.code, 0);
    assert.equal(part.calls, 3); assert.deepEqual(part.stocks, ['AAAA']); assert.equal(part.out, ''); assert.equal(part.code, 0);
    assert.equal(lokal.calls, 1); assert.equal(lokal.code, 1); assert.match(lokal.log, /Agen gagal: Saldo/);
});

test('jalan penuh: tanggal catatan memakai hari WIB, sama dengan jam pembaruan yang ditulis halaman; jumlah yang dibuang ikut disimpan', async () => {
    const r = await runAgent(() => ({ input: { ...good, berita: [...good.berita, { judul: 'Tanpa sumber', isi: 'x', sumber: 'M', dampak: 'netral', tanggal: '', url: '' }] } }), { jam: '2026-12-23T19:20:00Z' }), e = Object.values(r.isi.stocks)[0];
    assert.equal(e.day, Date.parse('2026-12-24T00:00:00Z') / 864e5, r.log); assert.equal(e.dibuang, 1);
});

test('alur agen: gagal ditandai paling akhir, sesudah simpan dan terbit, dan pesannya tidak disisipkan ke perintah', () => {
    const steps = readFileSync(path.join(ROOT, '.github/workflows/agent.yml'), 'utf8').split(/\n {6}- /).slice(1), at = (re) => steps.findIndex((s) => re.test(s));
    assert.ok(at(/id: agent\b/) < at(/npm run build/) && at(/npm run build/) < at(/tools\/ci\/simpan\.sh .* data\/agent/) && at(/simpan\.sh/) < at(/terbit\.sh/) && at(/terbit\.sh/) < steps.length - 1);
    const last = steps.at(-1); assert.match(last, /if: steps\.agent\.outputs\.failed != ''/); assert.match(last, /exit 1/);
    assert.ok(!last.split('env:')[0].split('run: |')[1].includes('${{'));
});

// tools/ci/simpan.sh di repositori tiruan: dist/ dibangun dari sumber dan data, seperti di sini. `npm` diganti tiruan yang mencatat panggilannya.
//  ubah(tulis) = hasil alur ini. lain(dorong) = dorongan orang lain selagi alur berjalan. sela = berapa kali cabang maju lagi tepat saat dist/ sedang dibangun ulang.
function simpan({ ubah = () => {}, lain = () => {}, sela = 0, env: extra = {} } = {}) {
    const dir = mkdtempSync(path.join(tmpdir(), 'i2-simpan-')), repo = path.join(dir, 'repo'), kedua = path.join(dir, 'kedua'), bare = path.join(dir, 'remote.git'), bin = path.join(dir, 'bin'), out = path.join(dir, 'out');
    const env = { ...process.env, PATH: bin + path.delimiter + process.env.PATH, GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1', GIT_AUTHOR_NAME: 'uji', GIT_AUTHOR_EMAIL: 'uji@contoh.test', GIT_COMMITTER_NAME: 'uji', GIT_COMMITTER_EMAIL: 'uji@contoh.test', GITHUB_OUTPUT: out, GITHUB_REF_NAME: 'main', ...extra };
    const run = (cwd, cmd, ...a) => { const r = spawnSync(cmd, a, { cwd, env, encoding: 'utf8' }); if (r.status) throw new Error(`${cmd} ${a.join(' ')}: ${r.stderr}`); return r.stdout; }, put = (cwd) => (f, t) => { mkdirSync(path.dirname(path.join(cwd, f)), { recursive: true }); writeFileSync(path.join(cwd, f), t); };
    const dorong = (f, t) => { put(kedua)(f, t); run(kedua, 'bash', 'build.sh'); run(kedua, 'git', 'add', '-A'); run(kedua, 'git', 'commit', '-qm', 'orang lain'); run(kedua, 'git', 'push', '-q', 'origin', 'main'); };
    try {
        const w = put(repo); mkdirSync(repo); writeFileSync(out, '');
        w('build.sh', 'mkdir -p dist; cat src/a.txt $(find data -name "*.json" | sort) > dist/a.html\n'); w('package-lock.json', '{}'); w('src/a.txt', 'v1\n'); w('data/idx.json', 'harga1\n'); cpSync(path.join(ROOT, 'tools/ci'), path.join(repo, 'tools/ci'), { recursive: true });
        put(dir)('bin/npm', `#!/bin/bash\necho "$@" >> '${dir}/npm.log'\n[ "$1" = run ] || exit 0\nbash build.sh\nn=$(grep -c run '${dir}/npm.log')\nif [ "$n" -le ${sela} ]; then cd '${kedua}' && echo "sela$n" > src/sela.txt && git add -A && git commit -qm "sela $n" && git push -q origin main; fi\n`); run(dir, 'chmod', '+x', path.join(bin, 'npm'));
        run(dir, 'git', 'init', '-q', '--bare', '-b', 'main', bare); run(repo, 'git', 'init', '-q', '-b', 'main'); run(repo, 'git', 'remote', 'add', 'origin', bare); run(repo, 'bash', 'build.sh'); run(repo, 'git', 'add', '-A'); run(repo, 'git', 'commit', '-qm', 'awal'); run(repo, 'git', 'push', '-q', 'origin', 'main'); run(dir, 'git', 'clone', '-q', bare, kedua);
        ubah(w); run(repo, 'bash', 'build.sh'); lain(dorong);
        const r = spawnSync('bash', ['tools/ci/simpan.sh', 'Perbarui catatan agen riset', 'data/agent'], { cwd: repo, env, encoding: 'utf8' }), show = (f) => { const x = spawnSync('git', ['show', 'main:' + f], { cwd: bare, env, encoding: 'utf8' }); return x.status ? null : x.stdout; };
        return { code: r.status, log: r.stderr + r.stdout, out: readFileSync(out, 'utf8').trim(), dist: show('dist/a.html'), agent: show('data/agent/idx.json'), commits: run(bare, 'git', 'log', '--format=%s', 'main').trim().split('\n'), npm: existsSync(path.join(dir, 'npm.log')) ? readFileSync(path.join(dir, 'npm.log'), 'utf8').trim().split('\n') : [] };
    } finally { rmSync(dir, { recursive: true, force: true }); }
}
const catatan = (w) => w('data/agent/idx.json', 'catatan\n');

test('simpan: tanpa perubahan tidak ada commit; cabang yang diam langsung didorong tanpa membangun ulang', () => {
    const a = simpan(), b = simpan({ ubah: catatan });
    assert.deepEqual([a.code, a.out, a.commits], [0, 'changed=false', ['awal']], a.log);
    assert.deepEqual([b.code, b.out, b.commits, b.agent, b.npm], [0, 'changed=true', ['Perbarui catatan agen riset', 'awal'], 'catatan\n', []], b.log);
});

test('simpan: cabang maju selagi alur berjalan: catatan tersimpan di ujungnya, dist/ dibangun ulang dari keduanya, tanpa bentrok', () => {
    const r = simpan({ ubah: catatan, lain: (dorong) => dorong('src/a.txt', 'v2\n') });
    assert.deepEqual([r.code, r.out, r.commits], [0, 'changed=true', ['Perbarui catatan agen riset', 'orang lain', 'awal']], r.log); assert.equal(r.dist, 'v2\ncatatan\nharga1\n'); assert.deepEqual(r.npm, ['run build']);
    // Dorongan orang lain yang mengubah pustaka: dipasang dulu sebelum membangun. Folder datanya sudah ada di sana: berkas alur ini yang dipakai.
    const p = simpan({ ubah: catatan, lain: (dorong) => { dorong('package-lock.json', '{"v":2}'); dorong('data/agent/idx.json', 'lama\n'); } });
    assert.deepEqual([p.code, p.npm, p.agent, p.dist], [0, ['ci', 'run build'], 'catatan\n', 'v1\ncatatan\nharga1\n'], p.log);
    // Orang lain sudah menyimpan isi yang sama persis: tidak ada commit kosong.
    const s = simpan({ ubah: catatan, lain: (dorong) => dorong('data/agent/idx.json', 'catatan\n') }); assert.deepEqual([s.code, s.out, s.commits], [0, 'changed=false', ['orang lain', 'awal']], s.log);
});

test('simpan: cabang maju lagi di tengah percobaan: diulang sampai 3 kali, lalu gagal terang-terangan', () => {
    const dua = simpan({ ubah: catatan, lain: (dorong) => dorong('src/a.txt', 'v2\n'), sela: 2 });
    assert.deepEqual([dua.code, dua.out, dua.agent, dua.commits.slice(0, 3)], [0, 'changed=true', 'catatan\n', ['Perbarui catatan agen riset', 'sela 2', 'sela 1']], dua.log);
    const terus = simpan({ ubah: catatan, lain: (dorong) => dorong('src/a.txt', 'v2\n'), sela: 9 });
    assert.equal(terus.code, 1); assert.match(terus.log, /::error title=Hasil tidak tersimpan::/); assert.equal(terus.out, ''); assert.equal(terus.agent, null);
});

test('simpan: GABUNG dipakai untuk memilih per berkas sesudah cabang maju, dan tidak dipanggil bila cabangnya diam', () => {
    // Contoh aturan: berkas yang sudah ada di cabang dipertahankan, yang belum ada disalin.
    const ubah = (w) => { catatan(w); w('data/agent/baru.json', 'baru\n'); }, env = { GABUNG: 'bash gabung.sh' }, aturan = (dorong) => { dorong('gabung.sh', 'for f in "$1"/*; do [ -e "$2/${f##*/}" ] || cp "$f" "$2/"; done\n'); dorong('data/agent/idx.json', 'lebih baru\n'); };
    const r = simpan({ ubah, lain: aturan, env }); assert.equal(r.code, 0, r.log); assert.equal(r.agent, 'lebih baru\n'); assert.equal(r.dist, 'v1\nbaru\nlebih baru\nharga1\n');
    const diam = simpan({ ubah, env }); assert.deepEqual([diam.code, diam.agent], [0, 'catatan\n'], diam.log);
});
