// Jaringan tiruan untuk uji asap: semua sumber data dijawab dengan data SINTETIS yang deterministik.
// Tidak ada permintaan yang benar-benar keluar; jadi uji ini bisa jalan di CI tanpa internet dan tanpa kunci.
const DAY = 86400000;
const STEP = { '1s': 1000, '1m': 60000, '5m': 300000, '15m': 900000, '1h': 3600000, '4h': 14400000, '1d': DAY, '1w': 7 * DAY };
const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
const rng = (seed) => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const gauss = (r) => Math.sqrt(-2 * Math.log(r() || 1e-9)) * Math.cos(2 * Math.PI * r());
const BASE = { BTC: 91000, ETH: 3100, SOL: 140, BNB: 640, XRP: 2.1, PAXG: 4100 };
export const basePx = (sym) => BASE[sym] || 0.05 + (hash(sym) % 4000) / 100;

// Candle mundur dari sekarang; candle mingguan mulai Senin 00:00 UTC seperti Binance.
export function klines(sym, interval, limit, now = Date.now()) {
    const step = STEP[interval] || DAY, r = rng(hash(sym + interval));
    let t = Math.floor(now / step) * step;
    if (interval === '1w') t = Math.floor((now - 4 * DAY) / (7 * DAY)) * 7 * DAY + 4 * DAY;
    const ageWeeks = sym === 'BTC' || sym === 'ETH' ? 480 : 120 + (hash(sym) % 260);
    const n = Math.min(limit, interval === '1w' ? ageWeeks : limit);
    const vol = 0.045 * Math.sqrt(step / (7 * DAY)) * (sym === 'BTC' ? 1 : sym === 'PAXG' ? 0.3 : 1.6);
    const out = []; let c = basePx(sym);
    for (let i = 0; i < n; i++) {
        const ret = gauss(r) * vol + vol * vol * 0.4, o = c / Math.exp(ret);
        const h = Math.max(o, c) * (1 + Math.abs(gauss(r)) * vol * 0.4), l = Math.min(o, c) * (1 - Math.abs(gauss(r)) * vol * 0.4);
        const v = (800 + r() * 1200) * (step / 3600000 + 0.02);
        out.push([t, o.toPrecision(8), h.toPrecision(8), l.toPrecision(8), c.toPrecision(8), v.toFixed(3), t + step - 1, (v * c).toFixed(2), 100, '0', '0', '0']);
        c = o; t -= step;
    }
    return out.reverse();
}
const json = (route, body, status = 200) => route.fulfill({ status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(body) });

// fail = potongan nama host yang diputus; log = larik yang diisi alamat tiap permintaan (bila perlu diperiksa)
export async function mockNetwork(page, { ai = null, fail = [], log = null } = {}) {
    const seen = new Set();
    await page.route(/^https?:\/\//, async (route) => {
        const req = route.request(), u = new URL(req.url()), p = u.pathname, q = u.searchParams;
        seen.add(u.host); if (log) log.push(u.href);
        if (fail.some((h) => u.host.includes(h))) return route.abort('failed');
        if (u.host.includes('binance')) {
            if (p.endsWith('/klines')) {
                const sym = (q.get('symbol') || '').replace(/USDT$/, '');
                if (sym === 'ZZZ' || sym === 'HYPE') return json(route, { code: -1121, msg: 'Invalid symbol.' }, 400);
                return json(route, klines(sym, q.get('interval') || '1w', Math.min(1000, +q.get('limit') || 500)));
            }
            if (p.endsWith('/depth')) {
                const sym = (q.get('symbol') || '').replace(/USDT$/, ''), px = basePx(sym), side = (s) => Array.from({ length: 200 }, (_, i) => [(px * (1 + s * (i + 1) * 0.0004)).toPrecision(8), (5 + (i % 7)).toFixed(3)]);
                return json(route, { lastUpdateId: 1, bids: side(-1), asks: side(1) });
            }
            return json(route, {});
        }
        if (u.host === 'api.coingecko.com') {
            if (p.endsWith('/coins/markets')) {
                const ids = (q.get('ids') || '').split(',').filter(Boolean);
                return json(route, ids.map((id, i) => { const sym = { bitcoin: 'BTC', ethereum: 'ETH', solana: 'SOL', binancecoin: 'BNB', ripple: 'XRP' }[id] || id.toUpperCase(); const px = basePx(sym), circ = 1e9 / (i + 1) / Math.sqrt(px);
                    return { id, symbol: sym.toLowerCase(), current_price: px, market_cap: px * circ * 40, market_cap_rank: i + 1, fully_diluted_valuation: px * circ * 52, total_volume: px * circ * 2,
                        circulating_supply: circ * 40, total_supply: circ * 52, max_supply: i % 3 ? circ * 52 : null, ath: px * (1.3 + (i % 5) * 0.6), ath_date: '2025-10-06T00:00:00.000Z' }; }));
            }
            if (p.includes('/companies/public_treasury/')) return json(route, { total_holdings: 1100000, total_value_usd: 1e11, market_cap_dominance: 5.2, companies: [{ name: 'Contoh Tbk', total_holdings: 600000 }] });
            return json(route, { gecko_says: '(V3) To the Moon!' });
        }
        if (u.host === 'api.coinpaprika.com') return json(route, []);
        if (u.host === 'api.llama.fi') {
            if (p.startsWith('/overview/fees')) return json(route, { protocols: ['Ethereum', 'Solana', 'BSC', 'Tron', 'Hyperliquid', 'Aave', 'Uniswap'].map((name, i) => ({ name, displayName: name, category: i < 4 ? 'Chain' : 'Dexs', total30d: 4e7 / (i + 1), total1y: 5e8 / (i + 1), total24h: 1e6 / (i + 1) })) });
            if (p.startsWith('/v2/chains')) return json(route, ['Ethereum', 'Solana', 'BSC', 'Tron', 'Avalanche'].map((name, i) => ({ name, tvl: 6e10 / (i + 1) })));
            return json(route, {});
        }
        if (u.host === 'stablecoins.llama.fi') {
            if (p.startsWith('/stablecoincharts')) { const now = Math.floor(Date.now() / DAY) * DAY; return json(route, Array.from({ length: 900 }, (_, i) => ({ date: String((now - (899 - i) * DAY) / 1000), totalCirculatingUSD: { peggedUSD: 1.4e11 + i * 1.5e8 } }))); }
            if (p.startsWith('/stablecoinchains')) return json(route, ['Ethereum', 'Solana', 'BSC', 'Tron'].map((name, i) => ({ name, totalCirculatingUSD: { peggedUSD: 1.5e11 / (i + 1) } })));
        }
        if (u.host === 'open.er-api.com') return json(route, { result: 'success', rates: { IDR: 16650 } });
        if (u.host === 'markets.newyorkfed.org') {
            const now = Math.floor(Date.now() / DAY) * DAY, rows = [];
            for (let i = 0; i < 2400; i += 1) { const t = now - i * DAY, y = (now - t) / (365 * DAY), hi = y > 4.7 ? 0.25 : y > 3.3 ? 5.5 : y > 1.2 ? 4.5 : 3.75; rows.push({ effectiveDate: new Date(t).toISOString().slice(0, 10), type: 'EFFR', percentRate: hi - 0.17, targetRateFrom: hi - 0.25, targetRateTo: hi }); }
            return json(route, { refRates: rows });
        }
        if (u.host === 'api.gold-api.com') return json(route, { price: p.endsWith('XAG') ? 52.4 : 4105.5, updatedAt: new Date().toISOString() });
        if (u.host === 'api.github.com') return json(route, p.includes('/commits') ? Array.from({ length: 37 }, (_, i) => ({ sha: 'a' + i, commit: { author: { date: new Date(Date.now() - i * DAY).toISOString() } } })) : { rate: { remaining: 55 } });
        if (u.host === 'api.anthropic.com') { if (ai) return ai(route, req, u); return json(route, { type: 'error', error: { type: 'authentication_error', message: 'invalid x-api-key' } }, 401); }
        return route.abort('blockedbyclient');
    });
    // WebSocket candle Binance: candle berjalan diperbarui 4× per detik (harga bergoyang kecil), supaya jalur "langsung" ikut teruji
    if (page.routeWebSocket) await page.routeWebSocket(/binance/, (ws) => {
        const m = /\/ws\/([a-z0-9]+)usdt@kline_(\w+)/.exec(ws.url()); if (!m) { ws.close(); return; }
        const sym = m[1].toUpperCase(), tf = m[2], step = STEP[tf] || DAY; let i = 0;
        const timer = setInterval(() => { const last = klines(sym, tf, 1)[0], c = +last[4] * (1 + Math.sin(i++ / 3) * 0.0015);
            try { ws.send(JSON.stringify({ e: 'kline', s: sym + 'USDT', k: { t: last[0], T: last[0] + step - 1, i: tf, o: last[1], h: String(Math.max(+last[2], c)), l: String(Math.min(+last[3], c)), c: c.toPrecision(8), v: last[5], x: false } })); } catch { clearInterval(timer); } }, 250);
        ws.onClose(() => clearInterval(timer));
    });
    return seen;
}
// Jawaban Anthropic tiruan sebagai aliran SSE (bentuk peristiwanya sama dengan Messages API), untuk menguji jalur streaming di browser.
export function aiSse(text, model = 'claude-haiku-5-5') {
    return (route, req) => {
        if (req.method() === 'GET') return json(route, { id: model, display_name: 'Model tiruan', type: 'model' });
        const ev = (type, data) => 'event: ' + type + '\ndata: ' + JSON.stringify(Object.assign({ type }, data)) + '\n\n', parts = text.match(/[\s\S]{1,40}/g) || [''];
        const body = ev('message_start', { message: { id: 'msg_tiruan', type: 'message', role: 'assistant', model, content: [], stop_reason: null, usage: { input_tokens: 1200, output_tokens: 1 } } })
            + ev('content_block_start', { index: 0, content_block: { type: 'text', text: '' } }) + ev('ping', {})
            + parts.map((t) => ev('content_block_delta', { index: 0, delta: { type: 'text_delta', text: t } })).join('')
            + ev('content_block_stop', { index: 0 }) + ev('message_delta', { delta: { stop_reason: 'end_turn', stop_sequence: null }, usage: { output_tokens: 180 } }) + ev('message_stop', {});
        return route.fulfill({ status: 200, contentType: 'text/event-stream', headers: { 'access-control-allow-origin': '*' }, body });
    };
}

// ---------- API Claude tiruan untuk AI klik: pencarian web + kutipan (langkah 1), isian berskema (langkah 2), tanya, dan tes kunci ----------
//  blocks: [['cari'], ['hasil', [{ url, title }]], ['teks', 'isi', [url yang dikutip]]]
export function sseBody(blocks, { model = 'claude-sonnet-5-5', stop = 'end_turn', cari = 0 } = {}) {
    const ev = (type, data) => 'event: ' + type + '\ndata: ' + JSON.stringify(Object.assign({ type }, data)) + '\n\n';
    return ev('message_start', { message: { id: 'msg_tiruan', type: 'message', role: 'assistant', model, content: [], stop_reason: null, usage: { input_tokens: 9000, output_tokens: 1 } } })
        + blocks.map(([jenis, isi, kutip], i) => {
            const start = jenis === 'cari' ? { type: 'server_tool_use', id: 'srv_' + i, name: 'web_search', input: {} } : jenis === 'hasil' ? { type: 'web_search_tool_result', tool_use_id: 'srv_' + (i - 1), content: isi.map((x) => ({ type: 'web_search_result', ...x })) } : { type: 'text', text: '' };
            return ev('content_block_start', { index: i, content_block: start })
                + (jenis === 'cari' ? ev('content_block_delta', { index: i, delta: { type: 'input_json_delta', partial_json: '{"query":"uji"}' } }) : '')
                + (jenis === 'teks' ? (kutip || []).map((url) => ev('content_block_delta', { index: i, delta: { type: 'citations_delta', citation: { type: 'web_search_result_location', url, title: 'Judul ' + url, cited_text: 'x' } } })).join('') + (isi.match(/[\s\S]{1,60}/g) || []).map((text) => ev('content_block_delta', { index: i, delta: { type: 'text_delta', text } })).join('') : '')
                + ev('content_block_stop', { index: i });
        }).join('')
        + ev('message_delta', { delta: { stop_reason: stop, stop_sequence: null }, usage: { output_tokens: 1500, server_tool_use: { web_search_requests: cari } } }) + ev('message_stop', {});
}
const U = { resmi: 'https://www.idx.co.id/berita/123', media: 'https://contoh-media.test/a', media2: 'https://contoh-media.test/b' };
export const KLIK_TIRUAN = {
    url: U,
    // Catatan ini sengaja memuat yang harus dibuang kode: anjuran, target harga, hal pribadi, butir tanpa sumber, dan nomor sumber karangan.
    note: (tgl) => [
        ['cari'], ['hasil', [{ url: U.resmi, title: 'Keterbukaan informasi' }, { url: U.media, title: 'Media A' }, { url: U.media2, title: 'Media B' }]],
        ['teks', 'RINGKASAN\n'], ['teks', 'Laba kuartal ketiga naik 12% menurut laporan perusahaan.', [U.resmi]], ['teks', ' Sebaiknya beli sekarang sebelum terlambat.\n\nALASAN NAIK\n- '],
        ['teks', 'Kontrak baru menambah pendapatan sampai 2030.', [U.media]], ['teks', '\n- Alasan karangan tanpa sumber.\n\nALASAN TURUN\n- '], ['teks', 'Utang jatuh tempo besar tahun depan.', [U.media2]],
        ['teks', '\n\nBERITA\n- '], ['teks', tgl + ' | Media A | positif | Kontrak baru diumumkan | Perusahaan menandatangani kontrak lima tahun.', [U.media]],
        ['teks', '\n\nORANG\n- '], ['teks', tgl + ' | Budi Contoh | direktur utama | fakta | Diangkat menjadi direktur utama lewat rapat pemegang saham.', [U.resmi]], ['teks', '\n- '], ['teks', tgl + ' | Budi Contoh | direktur utama | rumor | Dikabarkan bercerai dari istrinya.', [U.media]],
        ['teks', '\n\nTRANSAKSI ORANG DALAM\n- '], ['teks', tgl + ' | Budi Contoh | direktur utama | beli | 100.000 lembar pada harga Rp1.000.', [U.resmi]],
        ['teks', '\n\nPEMILIK\n- tidak ada\n\nARUS DANA\n- tidak ada\n\nRUMOR\n- '], ['teks', tgl + ' | belum-terkonfirmasi | Dikabarkan akan mengakuisisi pesaingnya, menurut Media B.', [U.media2]],
        ['teks', '\n\nSKENARIO\nTurun 30%: laba melemah.\nDasar 50%: tumbuh pelan.\nNaik 20%: kontrak bertambah.\n\nPELUANG\n13 minggu: 52%\n52 minggu: 57%\nKeyakinan: rendah\n\nTIDAK DITEMUKAN\n- Transaksi pemegang saham pengendali.'],
    ],
    json: (tgl) => ({
        ringkas: 'Laba kuartal ketiga naik 12% menurut laporan perusahaan.', alasan_naik: [{ isi: 'Kontrak baru menambah pendapatan sampai 2030.', nomor: [2] }, { isi: 'Alasan karangan tanpa sumber.', nomor: [] }], alasan_turun: [{ isi: 'Utang jatuh tempo besar tahun depan.', nomor: [3] }],
        berita: [{ judul: 'Kontrak baru diumumkan', tanggal: tgl, nomor: [2], sumber: 'Media A', dampak: 'positif', isi: 'Perusahaan menandatangani kontrak lima tahun.' }, { judul: 'Berita bernomor karangan', tanggal: tgl, nomor: [99], sumber: 'Media X', dampak: 'positif', isi: 'Nomor 99 tidak ada di daftar.' }],
        orang: [{ nama: 'Budi Contoh', peran: 'direktur utama', jenis: 'fakta', tanggal: tgl, nomor: [1], isi: 'Diangkat menjadi direktur utama lewat rapat pemegang saham.' }],
        transaksi_orang_dalam: [{ siapa: 'Budi Contoh', jabatan: 'direktur utama', aksi: 'beli', tanggal: tgl, nomor: [1], isi: '100.000 lembar pada harga Rp1.000.' }],
        pemilik: { isi: '', nomor: [] }, arus: { isi: '', nomor: [] }, rumor: [{ isi: 'Dikabarkan akan mengakuisisi pesaingnya, menurut Media B.', status: 'belum-terkonfirmasi', tanggal: tgl, nomor: [3] }],
        skenario: [{ nama: 'turun', peluang: 0.3, isi: 'Laba melemah.' }, { nama: 'dasar', peluang: 0.5, isi: 'Tumbuh pelan.' }, { nama: 'naik', peluang: 0.2, isi: 'Kontrak bertambah.' }], peluang_unggul: { m13: 0.52, m52: 0.57 }, keyakinan: 'rendah', yang_tidak_ditemukan: 'Transaksi pemegang saham pengendali.',
    }),
    tanya: () => [['cari'], ['hasil', [{ url: U.media, title: 'Media A' }]], ['teks', 'Fakta\n'], ['teks', 'Pesaing terbesarnya adalah perusahaan Contoh.', [U.media]], ['teks', ' Sebaiknya beli sekarang.\n\nAnalisis\nMarginnya lebih tipis.\n\nYang belum pasti\nPangsa pasar tahun ini.']],
};
// Jawaban menurut isi permintaan. Dipakai uji unit (fetch tiruan) dan uji asap (rute Playwright).
export function klikJawab(body, tgl) {
    if (!body.tools) return sseBody([['teks', JSON.stringify(KLIK_TIRUAN.json(tgl))]], { model: body.model });
    return /Pertanyaan: /.test(body.messages[0].content) ? sseBody(KLIK_TIRUAN.tanya(), { model: body.model, cari: 1 }) : sseBody(KLIK_TIRUAN.note(tgl), { model: body.model, cari: 1 });
}
export const klikRoute = (catat = [], tunda = 0) => async (route) => {
    const req = route.request(), cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' };
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
    catat.push({ url: req.url(), method: req.method(), headers: req.headers(), body: req.postData() });
    if (req.method() === 'GET') return route.fulfill({ status: 200, headers: cors, json: { id: 'm', display_name: 'Model tiruan', type: 'model' } });
    if (tunda) await new Promise((r) => setTimeout(r, tunda));
    return route.fulfill({ status: 200, contentType: 'text/event-stream', headers: cors, body: klikJawab(JSON.parse(req.postData()), new Date().toISOString().slice(0, 10)) });
};
