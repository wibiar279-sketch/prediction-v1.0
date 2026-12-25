// Data pasar tiruan yang selalu sama (untuk uji unit dan uji asap halaman saham). Bentuknya sama dengan data/<pasar>.json.
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
// Jalan acak dengan hanyutan `mu` dan gejolak `sd` per minggu; `pull` > 0 menarik harga kembali ke garis trennya (harga murah cenderung pulih).
export function walk(seed, n, { start = 1000, mu = 0.001, sd = 0.03, pull = 0 } = {}) {
    const r = rng(seed), c = []; let dev = 0;
    for (let i = 0; i < n; i++) { const z = (r() + r() + r() + r() - 2) * Math.sqrt(3); dev = dev * (1 - pull) + z * sd; c.push(+(start * Math.exp(mu * i + dev)).toPrecision(6)); }
    return c;
}
// Pembagi triwulanan selama 12 tahun, naik 10% tiap tahun, dengan satu dividen khusus (20× yang biasa) 100 hari sebelum data terakhir.
export function fixtureDividends(lastDay) {
    const d = []; for (let k = 47; k >= 0; k--) d.push([lastDay - 30 - Math.round(k * 91.25), +(10 * Math.pow(1.1, 11 - Math.floor(k / 4))).toFixed(4)]);
    return d.concat([[lastDay - 100, 500]]).sort((a, b) => a[0] - b[0]);
}
export function fixtureMarket() {
    const W0 = 1930, N = 1040, lastDay = (W0 + N - 1) * 7 - 3 + 4;
    const mk = (code, name, sector, seed, n, o, extra = {}) => { const c = walk(seed, n, o), last = c[c.length - 1]; return { code, name, sector, w0: W0 + N - n, c, last, lastDay, hi52: Math.max(...c.slice(-52)), lo52: Math.min(...c.slice(-52)), mdv: 5e10, div: [[lastDay - 200, last * 0.03], [lastDay - 560, last * 0.02]], split: [], flags: [], ...extra }; };
    return {
        v: 1, market: 'uji', short: 'UJI', name: 'Bursa Tiruan', currency: 'IDR', universe: 'Lima saham tiruan untuk uji.', source: 'data tiruan', lastDay, fetchedAt: '2026-01-02T00:00:00.000Z',
        bench: { symbol: '^UJI', name: 'Indeks Uji', w0: W0, c: walk(1, N, { start: 5000, mu: 0.0008, sd: 0.02 }), last: 0 },
        stocks: [
            mk('AAAA', 'Alfa Pulih', 'Bank', 11, N, { mu: 0.0015, sd: 0.05, pull: 0.03 }),
            mk('BBBB', 'Beta Turun', 'Bank', 12, N, { mu: -0.001, sd: 0.03 }),
            mk('CCCC', 'Citra Naik', 'Energi', 13, N, { mu: 0.003, sd: 0.03 }, { div: fixtureDividends(lastDay), split: [[lastDay - 1500, 5, 1]] }),
            mk('DDDD', 'Delta Baru', 'Energi', 14, 150, { sd: 0.04 }, { flags: ['pendek:150'] }),
            mk('EEEE', 'Eka Lompat', 'Ritel', 15, N, { sd: 0.03 }, { flags: ['lompat:2', 'tambal:1'] }),
        ],
        failed: [],
    };
}

// Pasar tiruan yang sama, digeser ke minggu berjalan. Ramalan AI klik hanya dicatat bila datanya masih baru, dan "baru" diukur dengan jam sungguhan.
export function fixtureKini(data = fixtureMarket(), hari = Math.floor((Date.now() + 7 * 36e5) / 864e5)) {
    const n = Math.floor((hari + 3) / 7) - Math.floor((data.lastDay + 3) / 7), k = n * 7, baris = (a) => (a || []).map(([d, ...x]) => [d + k, ...x]), maju = (d) => (d ? { d: { ...d, t0: d.t0 + k, t1: d.t1 + k } } : {});
    return { ...data, lastDay: Math.min(data.kind === 'kripto' ? hari : data.lastDay + k, hari), bench: { ...data.bench, w0: data.bench.w0 + n, ...maju(data.bench.d) }, stocks: data.stocks.map((s) => ({ ...s, w0: s.w0 + n, lastDay: Math.min(data.kind === 'kripto' ? hari : s.lastDay + k, hari), div: baris(s.div), split: baris(s.split), ...maju(s.d) })) };
}

// Ringkasan harian tiruan (bentuk yang dibuat tools/market/lib.mjs: technical, flow, dailyTail). `up` = tren naik dengan arus masuk; selain itu turun.
export function fixtureDaily(last, up) {
    const k = up ? 1 : -1, c = Array.from({ length: 130 }, (_, i) => +(last * (1 - k * 0.2 * (129 - i) / 129) * (1 + 0.01 * Math.sin(i))).toPrecision(5));
    return {
        tk: { ma20: last * (1 - k * 0.03), ma50: last * (1 - k * 0.08), ma200: last * (1 - k * 0.15), rsi: up ? 62 : 27, macd: k * 0.012, macdS: k * 0.006, macdH5: k * 0.003, atr: 0.021, r21: k * 0.06, r63: k * 0.15, r126: k * 0.25, lo60: last * (up ? 0.86 : 0.99), hi60: last * (up ? 1.01 : 1.3), cross: k * 40, vr: 1.8 },
        fl: { cmf20: k * 0.2, cmf60: k * 0.12, net20: k * 0.3, net60: k * 0.2, spU: up ? 2 : 0, spD: up ? 0 : 2, vr: 1.8, p20: k * 0.07, p60: k * 0.18 },
        d: { t0: 20000, t1: 20000 + 129 + 52, t: c.map((_, i) => i + Math.floor(i / 5) * 2), c, v: c.map((_, i) => 1000 + (i * 37) % 400) },
    };
}
// Pasar tiruan yang sama, dengan data harian untuk dua saham dan indeksnya (saham lain sengaja tanpa data harian).
export function fixtureWithDaily(data = fixtureMarket()) {
    const bl = data.bench.c[data.bench.c.length - 1];
    return { ...data, bench: { ...data.bench, last: bl, ...fixtureDaily(bl, true) }, stocks: data.stocks.map((s) => (s.code === 'AAAA' ? { ...s, ...fixtureDaily(s.last, true) } : s.code === 'BBBB' ? { ...s, ...fixtureDaily(s.last, false) } : s)) };
}
// Halaman riset kripto tiruan: PAT adalah patokannya sendiri (self), KOA koin tua, KOB koin baru.
export function fixtureKripto() {
    const m = fixtureMarket(), b = m.bench, pick = (code) => m.stocks.find((s) => s.code === code);
    const pat = { ...pick('AAAA'), code: 'PAT', name: 'Koin Patokan', sector: 'Penyimpan nilai', c: b.c, w0: b.w0, last: b.c[b.c.length - 1], div: [], self: true, ...fixtureDaily(b.c[b.c.length - 1], false) };
    return {
        ...m, market: 'kripto', short: 'Kripto', name: 'Aset kripto tiruan', kind: 'kripto', currency: 'USD', universe: 'Tiga koin tiruan untuk uji.', bench: { ...b, symbol: 'PAT-USD', name: 'Koin Patokan', note: 'Patokan tiruan.' },
        stocks: [pat, { ...pick('CCCC'), code: 'KOA', name: 'Koin Alfa', sector: 'Platform kontrak pintar', div: [], last: 0.01234, ...fixtureDaily(0.01234, true) }, { ...pick('DDDD'), code: 'KOB', name: 'Koin Baru', sector: 'DeFi', div: [] }],
    };
}
// Catatan agen tiruan (bentuk `agent` yang ditempelkan build). Sengaja memuat teks dan alamat berbahaya: halaman harus menampilkannya sebagai teks.
export function fixtureAgent(data, code = 'AAAA') {
    const st = data.stocks.find((s) => s.code === code), w = st.w0 + st.c.length - 1;
    const report = {
        ringkas: 'Ringkasan uji <img src=x onerror="window.__xss=1"> tentang saham ini.', alasan_naik: [{ isi: 'Kontrak baru diumumkan.', url: 'https://contoh.test/alasan/1' }], alasan_turun: [{ isi: 'Utang jatuh tempo tahun depan.', url: 'https://contoh.test/alasan/2' }],
        berita: [{ judul: 'Laba naik <b>tebal</b>', isi: 'Laba kuartal naik.', url: 'https://contoh.test/berita/1', tanggal: '2025-12-01', sumber: 'Media Uji', dampak: 'positif' }, { judul: 'Tautan jahat', isi: 'Alamatnya bukan http.', url: 'javascript:window.__xss=2', tanggal: '', sumber: '', dampak: 'netral' }],
        orang: [{ nama: 'Budi Uji', peran: 'Direktur Utama', isi: 'Diangkat kembali oleh RUPS.', url: 'https://contoh.test/orang/1', tanggal: '2025-11-15', jenis: 'fakta' }],
        transaksi: [{ siapa: 'Siti Uji', jabatan: 'Komisaris', isi: 'Membeli 1 juta saham.', url: 'https://contoh.test/lapor/1', tanggal: '2025-11-20', aksi: 'beli', status: 'menurut-media' }],
        pemilik: { isi: 'Dikendalikan PT Induk Uji (60%).', url: 'https://contoh.test/pemilik' }, arus: null,
        rumor: [{ isi: 'Kabarnya akan diakuisisi.', url: 'https://contoh.test/rumor/1', tanggal: '2025-12-10', status: 'belum-terkonfirmasi' }],
        skenario: [{ nama: 'turun', peluang: 0.25, isi: 'Utang gagal diperpanjang.' }, { nama: 'dasar', peluang: 0.5, isi: 'Laba datar.' }, { nama: 'naik', peluang: 0.25, isi: 'Kontrak berulang.' }],
        peluang: { m13: 0.55, m52: 0.6 }, keyakinan: 'sedang', tidak_ditemukan: 'Tidak ada laporan kepemilikan baru.',
    };
    const log = [{ code, w, h: 13, p: 0.55, x: null, y: null }, { code, w, h: 52, p: 0.6, x: null, y: null }, { code, w: w - 60, h: 13, p: 0.7, x: 0.08, y: 1 }, { code: 'BBBB', w: w - 60, h: 13, p: 0.65, x: -0.12, y: 0 }];
    return { ...data, agent: { updatedAt: '2026-01-02T00:00:00.000Z', model: 'model-uji', stocks: { [code]: { day: data.lastDay - 3, model: 'model-uji', report } }, log } };
}

// Laporan keuangan tiruan untuk pasar tiruan di atas (bentuk `fund` yang ditempelkan build ke data pasar).
//  AAAA bank sehat (PER 12×) • BBBB bank yang 12 bulan terakhir rugi • CCCC melapor dalam USD, laba baik tetapi utangnya besar
//  DDDD tidak punya laporan • EEEE laba per saham dan jumlah sahamnya tidak cocok, jadi PER tidak boleh ditulis.
export function fixtureFund(data) {
    const px = Object.fromEntries(data.stocks.map((s) => [s.code, s.last])), yrs = ['2022-12-31', '2023-12-31', '2024-12-31', '2025-12-31'], blank = { rev: null, ni: null, eps: null, ocf: null, fcf: null, debt: null, cash: null, eq: null, sh: null };
    const fy = (rows) => rows.map((r, i) => ({ ...blank, d: yrs[i], ...r }));
    const SH = 1e9, FX = 16000;
    const a = px.AAAA / 12, c = px.CCCC / FX / 10, N = c * SH, K = px.BBBB * SH, e = px.EEEE / 15;
    return { ...data, fund: { fetchedAt: '2026-01-02T00:00:00.000Z', base: 'IDR', source: 'data tiruan', fx: { USD: { rate: FX, day: data.lastDay } }, stocks: {
        AAAA: { cur: 'IDR', fy: fy([{ rev: 40e12, ni: 0.8 * a * SH, eq: 5 * a * SH, sh: SH }, { rev: 44e12, ni: 0.9 * a * SH, eq: 5.4 * a * SH, sh: SH }, { rev: 47e12, ni: 0.95 * a * SH, eq: 5.8 * a * SH, sh: SH }, { rev: 50e12, ni: a * SH, eps: a, eq: 6 * a * SH, sh: SH }]), ttm: { d: '2026-09-30', rev: 52e12, ni: a * SH, eps: a, ocf: null, fcf: null }, bs: { d: '2026-09-30', debt: null, cash: null, eq: 6 * a * SH, sh: SH } },
        BBBB: { cur: 'IDR', fy: fy([[1.5, 0.15], [1.4, 0.1], [1.25, 0.05], [1.1, 0.01]].map(([r, n]) => ({ rev: r * K, ni: n * K, eq: 2 * K, sh: SH }))), ttm: { d: '2026-09-30', rev: K, ni: -0.075 * K, eps: -0.075 * px.BBBB, ocf: null, fcf: null }, bs: null },
        CCCC: { cur: 'USD', fy: fy([0.6, 0.75, 0.9, 1].map((k, i) => ({ rev: 10 * k * N, ni: k * N, ...(k === 1 ? { eps: c } : {}), fcf: i === 2 ? -0.1 * N : 0.5 * k * N, ocf: 1.2 * k * N, debt: 11 * N, cash: N, eq: 5 * N, sh: SH }))), ttm: null, bs: null },
        EEEE: { cur: 'IDR', fy: fy([{ rev: 10e12, ni: 1e12, fcf: 0.5e12, debt: 1e12, cash: 2e12, eq: 8e12, sh: SH * 40 }, { rev: 11e12, ni: e * SH, eps: e, fcf: 0.6e12, debt: 1e12, cash: 2e12, eq: 9e12, sh: SH * 40 }]), ttm: null, bs: null },
    } } };
}
