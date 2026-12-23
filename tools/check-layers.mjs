// Penjaga arsitektur: sebuah modul hanya boleh mengimpor dari lapisannya sendiri atau lapisan di bawahnya.
// Lapisan atas berbicara ke bawah lewat impor; lapisan bawah berbicara ke atas hanya lewat core/bus.js (peristiwa).
import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(path.dirname(fileURLToPath(import.meta.url))), 'src', 'js');
const LAYER = { config: 0, content: 0, core: 1, domain: 2, quantum: 2, risk: 2, data: 3, ai: 4, ui: 5, main: 6, selftest: 6, saham: 6, kripto: 6 };
const layerOf = (rel) => { const top = rel.split('/')[0].replace(/\.js$/, ''); return LAYER[top]; };
const walk = (dir) => readdirSync(dir).flatMap((f) => { const p = path.join(dir, f); return statSync(p).isDirectory() ? walk(p) : p.endsWith('.js') ? [p] : []; });

const bad = [];
for (const file of walk(ROOT)) {
    const rel = path.relative(ROOT, file).split(path.sep).join('/'), mine = layerOf(rel);
    if (mine == null) { bad.push(`${rel}: folder ini belum punya lapisan di tools/check-layers.mjs`); continue; }
    for (const m of readFileSync(file, 'utf8').matchAll(/^import\s[^'"]*['"](\.[^'"]+)['"]/gm)) {
        const dep = path.relative(ROOT, path.resolve(path.dirname(file), m[1])).split(path.sep).join('/'), theirs = layerOf(dep);
        if (theirs == null || theirs > mine) bad.push(`${rel} (lapisan ${mine}) mengimpor ${dep} (lapisan ${theirs})`);
    }
}
if (bad.length) { console.error('Pelanggaran lapisan:\n  ' + bad.join('\n  ')); process.exit(1); }
console.log('Lapisan modul rapi.');
