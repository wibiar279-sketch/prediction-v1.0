// Dipakai tools/ci/simpan.sh (GABUNG) bila cabangnya maju selagi data diambil: memilih PER BERKAS mana yang lebih baru, bukan menimpa semuanya.
//   node tools/ci/pilih-data.mjs <folder hasil pengambilan ini> <folder di cabang>
//  Harga satu pasar: lastDay terbesar, dan bila sama fetchedAt terakhir. Laporan keuangan: fetchedAt terakhir. data/agent hanya ditulis alur agen,
//  jadi yang ada di cabang selalu menang. Berkas lain (laporan QC) disalin.
import { copyFile, mkdir, readFile, readdir } from 'node:fs/promises';
import path from 'node:path';

const [from, to] = process.argv.slice(2);
if (!from || !to) { console.error('Pakai: node tools/ci/pilih-data.mjs <folder hasil> <folder tujuan>'); process.exit(2); }
const json = async (f) => { try { return JSON.parse(await readFile(f, 'utf8')); } catch { return null; } };
const newer = (a, b) => !b || (a.lastDay || 0) > (b.lastDay || 0) || ((a.lastDay || 0) === (b.lastDay || 0) && String(a.fetchedAt || '') > String(b.fetchedAt || ''));
for (const e of await readdir(from, { recursive: true, withFileTypes: true })) {
    if (!e.isFile()) continue;
    const src = path.join(e.parentPath || e.path, e.name), rel = path.relative(from, src), dst = path.join(to, rel);
    if (rel.split(path.sep)[0] === 'agent') continue;
    if (e.name.endsWith('.json')) { const mine = await json(src); if (!mine || !newer(mine, await json(dst))) { console.log(`${rel}: yang di cabang lebih baru atau sama, dipertahankan`); continue; } }
    await mkdir(path.dirname(dst), { recursive: true }); await copyFile(src, dst); console.log(`${rel}: dipakai dari pengambilan ini`);
}
