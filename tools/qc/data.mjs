// Robot QC data: memeriksa data/ dan dist/ sesudah build, SEBELUM hasilnya disimpan.   Pakai: node tools/qc/data.mjs
//  Menulis docs/qc/terakhir.md (umur dihitung terhadap pengambilan terbaru, supaya isinya hanya berubah bila datanya berubah), dan di GitHub Actions
//  juga ringkasan jalan ($GITHUB_STEP_SUMMARY) serta keluaran `gagal` (umur dihitung terhadap hari ini) yang dibaca langkah terakhir alurnya.
//  Kode keluar 3 = hasil ini tidak boleh disimpan (rahasia terselip, atau halamannya tidak cocok dengan datanya). Selain itu selalu 0.
import { appendFile, mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { periksa, tulis, umur } from './periksa.mjs';

const ROOT = path.dirname(path.dirname(path.dirname(fileURLToPath(import.meta.url)))), at = (...p) => path.join(ROOT, ...p);
const text = (f) => readFile(f, 'utf8').catch(() => ''), json = async (f) => { try { return JSON.parse(await readFile(f, 'utf8')); } catch { return null; } };
const names = async (dir, re) => (await readdir(at(dir)).catch(() => [])).filter((f) => re.test(f)).sort();
const byId = async (dir) => Object.fromEntries(await Promise.all((await names(dir, /^[a-z0-9-]+\.json$/)).map(async (f) => [f.slice(0, -5), await json(at(dir, f))])));

const data = await byId('data'), list = Object.values(data).filter(Boolean).sort((a, b) => (b.market === 'idx') - (a.market === 'idx') || String(a.short).localeCompare(String(b.short), 'id'));
if (!list.length) { console.log('Belum ada data untuk diperiksa.'); process.exit(0); }
const notes = await byId(path.join('data', 'agent')); delete notes.log;
const pages = {}; for (const f of await names('dist', /\.html$/)) pages[f] = await text(at('dist', f));
const files = [...Object.entries(pages).map(([f, t]) => ['dist/' + f, t])]; for (const dir of ['data', 'data/fund', 'data/agent']) for (const f of await names(dir, /\.json$/)) files.push([dir + '/' + f, await text(at(dir, f))]);
const b = { list, fund: await byId(path.join('data', 'fund')), notes, profil: await byId('markets'), pages, files };

const stempel = list.map((d) => d.fetchedAt).sort().pop(), q = periksa(b, Math.floor(Date.parse(stempel) / 864e5)), md = tulis(q, list, stempel.slice(0, 16).replace('T', ' '));
await mkdir(at('docs', 'qc'), { recursive: true }); await writeFile(at('docs', 'qc', 'terakhir.md'), md);
if (process.env.GITHUB_STEP_SUMMARY) await appendFile(process.env.GITHUB_STEP_SUMMARY, md);
for (const x of q) console.log(`${x.tingkat.padEnd(8)}${x.judul}: ${x.hasil}`);

const now = umur(list, Math.floor(Date.now() / 864e5)), bad = [now, ...q.filter((x) => x.id !== 'umur')].filter((x) => x.tingkat === 'gagal').map((x) => `${x.judul}: ${x.hasil}`);
if (process.env.GITHUB_OUTPUT) await appendFile(process.env.GITHUB_OUTPUT, `gagal=${bad.join(' | ').replace(/[\r\n]/g, ' ')}\n`);
if (q.some((x) => x.henti)) { console.log('::error title=Hasil ditahan::' + bad.join(' | ').replace(/[\r\n]/g, ' ')); process.exit(3); }
