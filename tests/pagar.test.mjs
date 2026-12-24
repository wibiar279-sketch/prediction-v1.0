// Saringan isi AI (src/js/domain/pagar.js), diuji dengan kalimat di fixtures/pagar.json. Kalimatnya ditulis pemeriksa yang belum membaca polanya:
//  40 yang dilarang (12 di antaranya lolos di v3.5.0 pertama), kalimat berita yang wajar, dan kasus hukum yang hanya boleh dari sumber resmi.
//  Lulus di sini berarti lulus untuk kalimat-kalimat ini, bukan untuk semua kalimat.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { bagianCatatan, KLIK_HEADS } from '../src/js/ai/sumber.js';
import { forum, saring } from '../src/js/domain/pagar.js';

const K = JSON.parse(readFileSync(new URL('./fixtures/pagar.json', import.meta.url), 'utf8'));

test('yang dilarang terbuang: anjuran, target harga, hal pribadi, tuduhan tanpa sumber resmi', () => { assert.ok(K.buang.length >= 50); assert.deepEqual(K.buang.filter((x) => !saring(x).n), []); });
test('kalimat berita yang wajar tidak ikut terbuang', () => { assert.ok(K.wajar.length >= 150); assert.deepEqual(K.wajar.filter((x) => saring(x).n), []); });
test('kasus hukum: hanya bila kalimatnya mengutip bursa atau regulator', () => {
    const src = [{ u: 'https://media.test/a' }, { u: 'https://www.sec.gov/news/1' }];
    for (const x of K.hukum) { assert.equal(saring(x, src).n, 1, x); assert.equal(saring(x.replace(/\.$/, '.[S1]'), src).n, 1, x); assert.equal(saring(x.replace(/\.$/, '.[S2]'), src).n, 0, x); }
});
test('perkiraan harga dikenali dalam mata uang mana pun, tetapi angka laba dan harga barang tidak', () => {
    const uang = ['HK$120', '£15', '€250', '¥3.200', '₹1.800', 'S$40', 'A$60', 'C$90', '250 dolar', '1.250p', 'HKD 120', 'USD 250', 'Rp12.000', 'US$250', 'Rp. 5.000'];
    for (const u of uang) for (const f of [`Harga sahamnya diperkirakan mencapai ${u}.`, `Targetnya ${u}.`, `Harga wajarnya ${u}.`, `Harganya bisa kembali ke ${u} bila laba pulih.`]) assert.equal(saring(f).n, 1, f);
});
test('singkatan bertitik tidak memecah kalimat, nomor daftar dan baris berkolom tidak meninggalkan sisa', () => {
    assert.deepEqual(saring('Analis J.P. Morgan menaikkan target harga J.B. Hunt menjadi US$250. Laba naik.'), { teks: 'Laba naik.', n: 1 });
    assert.deepEqual(saring('1. Beli sekarang.'), { teks: '', n: 1 });
    assert.deepEqual(saring('- 2026-01-02 | Budi | direktur | fakta | Istrinya bercerai. Ia diangkat RUPS.'), { teks: '', n: 1 }, 'satu baris berkolom = satu butir');
    assert.deepEqual(saring('Turun 30%: Jual bila tembus Rp3.000.'), { teks: 'Turun 30%: (uraian dibuang saringan isi)', n: 1 }, 'peluang skenarionya tetap terbaca');
    assert.deepEqual(saring('Naik 25%: Laba naik. Harganya bisa mencapai Rp9.000.'), { teks: 'Naik 25%: Laba naik.', n: 1 });
});
test('bagian transaksi boleh menyebut beli dan jual, bagian lain tidak', () => {
    const b = bagianCatatan(KLIK_HEADS), baris = '- 2026-12-01 | Budi | direktur | beli | 100 lembar pada harga Rp1.000';
    assert.equal(saring('TRANSAKSI ORANG DALAM\n' + baris, [], b).n, 0);
    assert.equal(saring('TRANSAKSI ORANG DALAM\n' + baris + '\nALASAN NAIK\n- Beli sekarang.', [], b).n, 1);
});
test('forum dan media sosial dikenali dari domainnya, termasuk alamat pendek dan subdomain', () => {
    for (const u of ['https://t.me/x', 'https://youtu.be/x', 'https://redd.it/x', 'https://orang.medium.com/a', 'https://stockbit.com/post/1']) assert.ok(forum(u), u);
    for (const u of ['https://x.company.test/a', 'https://notmedium.com/a', 'https://contoh.test/medium.com']) assert.ok(!forum(u), u);
});
