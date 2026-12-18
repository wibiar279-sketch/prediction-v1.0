// Data pasar tiruan yang selalu sama (untuk uji unit dan uji asap halaman saham). Bentuknya sama dengan data/<pasar>.json.
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
// Jalan acak dengan hanyutan `mu` dan gejolak `sd` per minggu; `pull` > 0 menarik harga kembali ke garis trennya (harga murah cenderung pulih).
export function walk(seed, n, { start = 1000, mu = 0.001, sd = 0.03, pull = 0 } = {}) {
    const r = rng(seed), c = []; let dev = 0;
    for (let i = 0; i < n; i++) { const z = (r() + r() + r() + r() - 2) * Math.sqrt(3); dev = dev * (1 - pull) + z * sd; c.push(+(start * Math.exp(mu * i + dev)).toPrecision(6)); }
    return c;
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
            mk('CCCC', 'Citra Naik', 'Energi', 13, N, { mu: 0.003, sd: 0.03 }),
            mk('DDDD', 'Delta Baru', 'Energi', 14, 150, { sd: 0.04 }, { flags: ['pendek:150'] }),
            mk('EEEE', 'Eka Lompat', 'Ritel', 15, N, { sd: 0.03 }, { flags: ['lompat:2', 'tambal:1'] }),
        ],
        failed: [],
    };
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
        EEEE: { cur: 'IDR', fy: fy([{ rev: 10e12, ni: 1e12, fcf: 0.5e12, debt: 1e12, cash: 2e12, eq: 8e12, sh: SH }, { rev: 11e12, ni: e * SH, eps: e, fcf: 0.6e12, debt: 1e12, cash: 2e12, eq: 9e12, sh: SH * 40 }]), ttm: null, bs: null },
    } } };
}
