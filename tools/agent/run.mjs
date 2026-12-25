// Agen riset: dijalankan terjadwal oleh GitHub Actions (.github/workflows/agent.yml), bukan oleh halaman HTML.
//  1. Menilai ramalan lama yang sudah jatuh tempo (tanpa kunci API, tanpa biaya).
//  2. Bila ANTHROPIC_API_KEY ada: memilih beberapa saham atau koin, meminta model mencari di web, membersihkan hasilnya, menyimpannya ke
//     data/agent/<pasar>.json, dan mencatat ramalannya ke data/agent/log.json. Build berikutnya menanamnya ke halaman.
//  Tanpa kunci, langkah 2 dilewati dan alur selesai dengan sukses: agen tidak pernah memakai biaya sebelum pemilik repositori menyalakannya.
//  Kunci hanya dibaca dari lingkungan (secret GitHub). Jangan pernah menulisnya di berkas mana pun.
//  Bila riset gagal di tengah jalan, yang sudah jadi tetap disimpan. Di Actions alasannya ditulis ke keluaran langkah (failed=...) dan kodenya tetap 0,
//  supaya langkah simpan dan terbit jalan dulu; langkah terakhir agent.yml yang menandai gagal. Di luar Actions: kode keluar 1.
//
//  Pakai:  node tools/agent/run.mjs                      (menurut agent/config.json)
//          AGENT_ONLY="idx:BBCA,kripto:ETH" node tools/agent/run.mjs   (kode tertentu, dari pemicu manual)
//          AGENT_MAX=2 node tools/agent/run.mjs          (batas jumlah untuk sekali jalan)
import { appendFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { addForecasts, awalRamalan, resolveLog } from '../../src/js/domain/agentlog.js';
import { fundamentals } from '../../src/js/domain/fundamental.js';
import { regularYield } from '../../src/js/domain/dividend.js';
import { apiFailure, buildPrompt, cleanReport, forecastsOf, gradeTxt, hasContent, pickTargets, readConfig, research, tidy } from './lib.mjs';

const ROOT = path.dirname(path.dirname(path.dirname(fileURLToPath(import.meta.url))));
const file = (...p) => path.join(ROOT, ...p), json = (...p) => readFile(file(...p), 'utf8').then(JSON.parse, () => null);
const save = async (p, v) => { await mkdir(path.dirname(p), { recursive: true }); await writeFile(p, JSON.stringify(v) + '\n'); };
const note = async (line) => { console.log(line); if (process.env.GITHUB_STEP_SUMMARY) await appendFile(process.env.GITHUB_STEP_SUMMARY, line + '\n'); };

const cfg = readConfig(await json('agent', 'config.json'));
if (/^\d+$/.test(process.env.AGENT_MAX || '')) cfg.maxPerRun = Math.min(cfg.maxPerRun, Number(process.env.AGENT_MAX));
const only = (process.env.AGENT_ONLY || '').split(',').map((s) => s.trim()).filter((s) => /^[a-z0-9-]+:[A-Za-z0-9.&-]+$/.test(s)).map((s) => { const [market, code] = s.split(':'); return { market, code }; });
const ids = [...new Set([...cfg.markets, ...only.map((t) => t.market)])], today = Math.floor((Date.now() + 7 * 36e5) / 864e5);   // hari menurut WIB, sama dengan tanggal yang ditulis halaman
const markets = (await Promise.all(ids.map((id) => json('data', id + '.json')))).filter((m) => m && m.v === 1 && Array.isArray(m.stocks));
const byId = new Map(markets.map((m) => [m.market, m]));
if (!markets.length) { await note('Agen: tidak ada data pasar untuk ' + ids.join(', ') + '. Tidak ada yang dikerjakan.'); process.exit(0); }

// 1. Menilai ramalan yang jatuh tempo. Butuh data harga semua pasar yang punya ramalan, bukan hanya pasar yang sedang diriset.
let log = (await json('data', 'agent', 'log.json')) || [];
for (const id of new Set(log.map((e) => e && e.market))) if (id && !byId.has(id)) { const m = await json('data', id + '.json'); if (m && Array.isArray(m.stocks)) byId.set(id, m); }
const scored = resolveLog(log, (market, code) => { const m = byId.get(market), st = m && m.stocks.find((s) => s.code === code); return st ? { st, bench: m.bench } : null; });
log = scored.log;
if (scored.done) { await save(file('data', 'agent', 'log.json'), log); await note(`Agen: ${scored.done} ramalan lama dinilai dari harga yang sudah terjadi.`); }

// 2. Riset baru.
if (!process.env.ANTHROPIC_API_KEY) { await note('Agen: secret ANTHROPIC_API_KEY belum ada, jadi tidak ada riset baru dan tidak ada biaya. Tambahkan secret itu di pengaturan repositori untuk menyalakan agen.'); process.exit(0); }
const state = Object.fromEntries(await Promise.all(markets.map(async (m) => [m.market, (await json('data', 'agent', m.market + '.json')) || { v: 1, market: m.market, updatedAt: null, model: cfg.model, stocks: {} }])));
const targets = pickTargets(cfg, markets, state, today, only.length ? only : null);
if (!targets.length) { await note('Agen: tidak ada sasaran (semua catatan masih baru, atau tidak ada yang sedang murah). Tidak ada biaya.'); process.exit(0); }

const { default: Anthropic } = await import('@anthropic-ai/sdk');
const client = new Anthropic({ maxRetries: 1, timeout: 8 * 60 * 1000 });
// Alurnya dimatikan GitHub sesudah 45 menit, dan yang belum tersimpan ikut hilang. Karena itu tiap catatan ditulis begitu jadi, dan sesudah
// LAMA menit tidak ada sasaran baru yang dimulai.
const LAMA = 20, mulai = Date.now();
const total = { in: 0, out: 0, search: 0 }, fresh = [], tambah = (u, usd) => { total.in += u.in; total.out += u.out; total.search += u.search; cost = cost == null || usd == null ? null : cost + usd; }; let cost = 0, ok = 0, failed = 0, fatal = null, last = '';
for (const t of targets) {
    if (Date.now() - mulai > LAMA * 6e4) { await note(`- Berhenti sesudah ${LAMA} menit; sasaran berikutnya menunggu jadwal besok.`); break; }
    const m = byId.get(t.market), st = m.stocks.find((s) => s.code === t.code), fund = await json('data', 'fund', t.market + '.json');
    let grade = null;
    try { grade = gradeTxt(fund && fund.stocks && fund.stocks[t.code] ? fundamentals(fund.stocks[t.code], st, { scale: m.currency === 'GBX' ? 100 : 1, base: fund.base, fx: fund.fx || {}, lastDay: m.lastDay }, regularYield(st, m.lastDay)) : null); } catch { grade = null; }
    try {
        const res = await research(client, cfg, buildPrompt(m, st, today, grade));
        tambah(res.usage, res.usd);
        if (!res.ok) { failed++; last = `${t.code}: ${res.why}`; await note(`- ${t.market}:${t.code}: tidak tersimpan (${res.why}).`); continue; }
        const { report, dropped } = cleanReport(res.raw, today);
        if (!hasContent(report)) { failed++; last = `${t.code}: tidak ada butir bersumber atau ringkasan yang lolos saringan`; await note(`- ${t.market}:${t.code}: tidak tersimpan (tidak ada butir bersumber atau ringkasan yang lolos saringan; ${dropped} butir dibuang).`); continue; }
        const ramalan = forecastsOf(t.market, st, report, awalRamalan(st, m.bench, today)), adaPeluang = Object.values(report.peluang).some(Number.isFinite);
        state[t.market].stocks[t.code] = { day: today, model: res.model, report, ...(dropped ? { dibuang: dropped } : {}), ...(adaPeluang && !ramalan.length ? { tak: true } : {}) };
        state[t.market].updatedAt = new Date().toISOString(); state[t.market].model = res.model; fresh.push(...ramalan); ok++;
        await save(file('data', 'agent', t.market + '.json'), state[t.market]);
        if (fresh.length) await save(file('data', 'agent', 'log.json'), addForecasts(log, fresh));
        await note(`- ${t.market}:${t.code}: tersimpan (${report.berita.length} berita, ${report.orang.length} orang, ${report.transaksi.length} transaksi, ${report.rumor.length} rumor; ${dropped} butir dibuang; ${res.usage.search} pencarian).`);
    } catch (e) {
        if (e && e.pakai) tambah(e.pakai.usage, e.pakai.usd);                    // putaran yang selesai sebelum galat tetap ditagih
        // Kunci, saldo, batas belanja, permintaan ditolak, atau batas laju: berhenti dan simpan yang sudah jadi. Galat sesaat: lanjut ke sasaran berikutnya.
        const f = e instanceof Anthropic.APIError ? apiFailure(e) : { text: 'Galat di kode agen: ' + tidy(e && e.message), stop: true, fatal: true };
        failed++; last = `${t.code}: ${f.text}`; await note(`- ${t.market}:${t.code}: ${f.text}`);
        if (f.fatal) fatal = f.text;
        if (f.stop) break;
    }
}
await note(`Agen: ${ok} catatan tersimpan, ${failed} gagal, dari ${targets.length} sasaran. Token masuk ${total.in}, keluar ${total.out}, pencarian ${total.search}.${cost == null ? '' : ` Perkiraan biaya menurut harga daftar: US$${cost.toFixed(2)}.`}`);
const why = fatal ? `${fatal} ${ok} catatan yang sudah jadi tetap disimpan.` : ok ? '' : `Tidak satu pun dari ${targets.length} sasaran tersimpan. Yang terakhir, ${last}`;
if (why && process.env.GITHUB_OUTPUT) await appendFile(process.env.GITHUB_OUTPUT, `failed=${tidy(why, 600)}\n`);
else if (why) { console.error('Agen gagal: ' + why); process.exitCode = 1; }
