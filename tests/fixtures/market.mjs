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
