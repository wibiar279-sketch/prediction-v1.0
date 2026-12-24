// Kripto langsung tidak memuat anjuran beli, jual, atau tahan (aturan repo di CLAUDE.md). Yang diperiksa: semua teks di sumber halaman itu.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SRC = path.join(path.dirname(path.dirname(fileURLToPath(import.meta.url))), 'src');
const POLA = [
    /\bjual (semua|separuh|sebagian|\d+)/, /\baturan jual\b(?! (di|dari) bursa)/, /(?<!sulit )\bdijual (karena|bila|saat|tiap)\b/,
    /\bwaktu (yang )?(wajar|tepat|baik|terbaik|bagus)\b.{0,40}\b(mem)?beli/, /\b(saatnya|waktunya|sebaiknya|segera|ayo|layak) (mulai )?(di)?(mem|men)?(beli|jual|cicil)\b/,
    /\b(beli|jual) (sedikit-sedikit|sekarang|bertahap (saja|dulu|selama))/, /\bmembeli (bertahap|mencicil) lebih (penting|baik|aman)\b/, /\bmembeli sekaligus\b/, /\bmemilih waktu (mencicil|membeli)\b/,
    /(^|[.:;'"]) ?beli (hanya|saat|bila|ketika|sebelum)\b/, /\b(tahan|pegang) (dulu|saja|terus)\b/, /\b(disarankan|dianjurkan|kami sarankan) (untuk )?(mem|men)?(beli|jual|tahan)/
];
// Penyangkalan ("bukan … waktu terbaik untuk membeli") bukan anjuran, jadi dibuang dulu
const bersih = (s) => s.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').toLowerCase().replace(/\bbukan (waktu|saat) [^.:;]{0,60}/g, ' ');
const langgar = (s) => { const t = bersih(s); return POLA.map((p) => { const m = p.exec(t); return m ? t.slice(Math.max(0, m.index - 40), m.index + 80) : null; }).filter(Boolean); };

// Semua modul yang ikut dibangun ke halaman ini, ditelusuri dari main.js. Komentar dibuang; petunjuk untuk AI ("jangan menyuruh membeli") memang memuat kata itu.
function modul(f, kena = new Set()) {
    if (kena.has(f)) return kena;
    kena.add(f);
    for (const m of readFileSync(f, 'utf8').matchAll(/(?:^|\n)(?:import|export)\s[^'"]*?from\s+['"](\.[^'"]+)['"]/g)) modul(path.resolve(path.dirname(f), m[1]), kena);
    return kena;
}

test('pola anjuran mengenali kalimat yang dulu tampil di halaman', () => {
    for (const s of ['Aturan jual yang disarankan (pendapat, bukan hasil uji)', 'jual 20–25% tiap kali harga naik 3×', 'jual semua bila syarat gugur terpenuhi', 'masa seperti ini dulu-dulu adalah waktu yang wajar untuk <b>mulai</b> membeli bertahap, bukan sekaligus.',
        'Untuk pegangan 5–10 tahun, membeli bertahap lebih penting lagi.', 'Membeli sekaligus di masa seperti ini paling berisiko.', 'beli sedikit-sedikit selama 1–2 tahun', 'memilih waktu mencicil dengan tenang', 'Dijual karena syarat gugur terpenuhi', '<li>Beli hanya lewat pedagang berizin OJK.', 'Sekarang saatnya membeli.', 'Sebaiknya jual.', 'Tahan dulu.'])
        assert.ok(langgar(s).length, 'tidak tertangkap: ' + s);
    for (const s of ['Lolos saringan tetap bukan anjuran beli.', 'Rencana beli bertahap', 'Ini menjelaskan keadaan, bukan waktu terbaik untuk membeli: daya ramalnya kecil', 'Antrean beli–jual ±2% di Binance', 'Pajak penghasilan final saat menjual 0,21%', 'Dibeli bertahap selama (bulan)'])
        assert.deepEqual(langgar(s), [], 'salah tangkap: ' + s);
});
test('sumber Kripto langsung bebas dari anjuran beli, jual, atau tahan', () => {
    const berkas = [...modul(path.join(SRC, 'js', 'main.js'))]; assert.ok(berkas.length > 40, 'modul yang ditelusuri: ' + berkas.length);
    assert.deepEqual(langgar(readFileSync(path.join(SRC, 'index.html'), 'utf8').replace(/<!--[\s\S]*?-->/g, '')), [], 'index.html');
    for (const f of berkas) assert.deepEqual(readFileSync(f, 'utf8').split('\n').filter((l) => !/^\s*\/\//.test(l)).flatMap((l) => langgar(l.replace(/(^|[\s;,{])\/\/ .*$/, '$1'))), [], path.relative(SRC, f));
});
