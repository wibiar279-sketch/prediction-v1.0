import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { chmodSync, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { SCHED } from '../src/js/config.js';

const wf = (f) => readFileSync(new URL('../.github/workflows/' + f, import.meta.url), 'utf8');
// Isi `run: |` dari langkah bernama `name`, tanpa indentasinya.
function script(yml, name) {
    const l = yml.split('\n'), i = l.findIndex((x) => x.trim() === '- name: ' + name), j = l.findIndex((x, k) => k > i && x.trim() === 'run: |'), pad = l[j + 1].match(/^ */)[0], out = [];
    for (let k = j + 1; k < l.length && (l[k].startsWith(pad) || !l[k].trim()); k++) out.push(l[k].slice(pad.length));
    return out.join('\n');
}
// Menjalankan langkah simpan di repositori tiruan dengan remote lokal; bash -e seperti di Actions. `change` = hasil alurnya di folder kerja;
//  `moved` = yang sementara itu didorong orang lain ke main. dist/a.html di sini "dibangun" dari isi data/, seperti aslinya.
const BUILD = `const fs=require('fs');const ls=(d)=>fs.existsSync(d)?fs.readdirSync(d).filter((f)=>f.endsWith('.json')).sort().map((f)=>f+fs.readFileSync(d+'/'+f)).join(''):'';fs.writeFileSync('dist/a.html','<p>'+ls('data')+ls('data/agent'));`;
const TOOLS = fileURLToPath(new URL('../tools/ci', import.meta.url));
function save(yml, change, moved = null) {
    const dir = mkdtempSync(path.join(tmpdir(), 'i2-wf-')), repo = path.join(dir, 'repo'), out = path.join(dir, 'out'), env = { ...process.env, GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1', GITHUB_OUTPUT: out, GITHUB_REF_NAME: 'main' };
    const run = (cwd, ...a) => execFileSync('git', ['-c', 'user.name=uji', '-c', 'user.email=uji@contoh.test', ...a], { cwd, env, stdio: 'pipe' }).toString(), git = (...a) => run(repo, ...a);
    const put = (at, f, t) => { mkdirSync(path.dirname(path.join(at, f)), { recursive: true }); writeFileSync(path.join(at, f), t); }, build = (at) => execFileSync('node', ['build.cjs'], { cwd: at });
    try {
        mkdirSync(repo); writeFileSync(out, ''); execFileSync('git', ['init', '-q', '--bare', '-b', 'main', path.join(dir, 'remote.git')], { env });
        git('init', '-q', '-b', 'main'); git('remote', 'add', 'origin', path.join(dir, 'remote.git'));
        put(repo, 'build.cjs', BUILD); put(repo, 'package.json', '{"scripts":{"build":"node build.cjs"}}'); put(repo, 'package-lock.json', '{}'); put(repo, 'dist/a.html', ''); put(repo, 'data/idx.json', '{"lastDay":1,"fetchedAt":"a"}'); put(repo, 'data/usa.json', '{"lastDay":1,"fetchedAt":"a"}'); cpSync(TOOLS, path.join(repo, 'tools', 'ci'), { recursive: true });
        build(repo); git('add', '-A'); git('commit', '-qm', 'awal'); git('push', '-q', 'origin', 'main');
        if (moved) { const other = path.join(dir, 'lain'); execFileSync('git', ['clone', '-q', path.join(dir, 'remote.git'), other], { env, stdio: 'pipe' }); moved((f, t) => put(other, f, t)); build(other); run(other, 'add', '-A'); run(other, 'commit', '-qm', 'orang lain'); run(other, 'push', '-q', 'origin', 'main'); }
        change((f, t) => put(repo, f, t)); build(repo);
        const r = spawnSync('bash', ['-e', '-c', script(yml, 'Simpan bila ada perubahan')], { cwd: repo, env, encoding: 'utf8' });
        git('fetch', '-q', 'origin', 'main'); const read = (f) => git('show', 'origin/main:' + f), files = git('ls-tree', '-r', '--name-only', 'origin/main').trim().split('\n'), html = read('dist/a.html');
        git('checkout', '-q', '--force', 'origin/main'); build(repo);
        return { code: r.status, err: r.stderr + r.stdout, out: readFileSync(out, 'utf8').trim(), files, read: Object.fromEntries(files.filter((f) => /^(data|docs)\//.test(f)).map((f) => [f, read(f)])), sama: html === readFileSync(path.join(repo, 'dist', 'a.html'), 'utf8') };
    } finally { rmSync(dir, { recursive: true, force: true }); }
}

test('alur agen: tanpa catatan apa pun (data/agent belum ada) selesai dengan sukses, tanpa commit', () => {
    const r = save(wf('agent.yml'), () => {});
    assert.equal(r.code, 0, r.err); assert.equal(r.out, 'changed=false');
});

test('alur agen: catatan pertama tersimpan dan terdorong', () => {
    const r = save(wf('agent.yml'), (put) => put('data/agent/idx.json', '{}'));
    assert.equal(r.code, 0, r.err); assert.equal(r.out, 'changed=true'); assert.ok(r.files.includes('data/agent/idx.json'));
});

test('alur data pasar: tanpa perubahan tidak ada commit, dengan perubahan terdorong', () => {
    const a = save(wf('market-data.yml'), () => {}), b = save(wf('market-data.yml'), (put) => put('data/idx.json', '{"lastDay":2,"fetchedAt":"b"}'));
    assert.equal(a.code, 0, a.err); assert.equal(a.out, 'changed=false'); assert.equal(b.code, 0, b.err); assert.equal(b.out, 'changed=true');
});

// Pernah terjadi 18 Des 2026: PR digabung selagi data diambil, rebase bentrok di dist/, dan hasil 10 menit pengambilan hilang.
test('main maju selagi alur berjalan: hasilnya tetap masuk, dan dist/ cocok dengan datanya', () => {
    const a = save(wf('agent.yml'), (put) => put('data/agent/idx.json', '{"catatan":1}'), (put) => { put('data/idx.json', '{"lastDay":5,"fetchedAt":"z"}'); put('README.md', 'baru'); });
    assert.equal(a.code, 0, a.err); assert.equal(a.out, 'changed=true'); assert.ok(a.sama); assert.ok(a.files.includes('README.md'));
    assert.equal(a.read['data/agent/idx.json'], '{"catatan":1}'); assert.equal(a.read['data/idx.json'], '{"lastDay":5,"fetchedAt":"z"}');
    // Data: tiap pasar memakai yang lebih baru, dari mana pun asalnya; catatan agen di main tidak tersentuh.
    const d = save(wf('market-data.yml'), (put) => { put('data/idx.json', '{"lastDay":2,"fetchedAt":"b"}'); put('data/usa.json', '{"lastDay":3,"fetchedAt":"b"}'); put('docs/qc/terakhir.md', 'laporan'); }, (put) => { put('data/idx.json', '{"lastDay":2,"fetchedAt":"c"}'); put('data/agent/idx.json', '{"catatan":2}'); });
    assert.equal(d.code, 0, d.err); assert.equal(d.out, 'changed=true'); assert.ok(d.sama);
    assert.equal(d.read['data/idx.json'], '{"lastDay":2,"fetchedAt":"c"}'); assert.equal(d.read['data/usa.json'], '{"lastDay":3,"fetchedAt":"b"}'); assert.equal(d.read['data/agent/idx.json'], '{"catatan":2}'); assert.equal(d.read['docs/qc/terakhir.md'], 'laporan');
});

// Dua alur yang bertumpuk: laporan QC harus menerangkan isi gabungannya, bukan data yang sempat dilihat salah satunya, dan bisa menahan hasilnya.
test('main maju selagi data diambil: robot QC dijalankan lagi atas isi gabungannya', () => {
    const qc = (kode) => `import fs from 'node:fs'; const n = (f) => JSON.parse(fs.readFileSync('data/' + f + '.json')).lastDay; fs.mkdirSync('docs/qc', { recursive: true }); fs.writeFileSync('docs/qc/terakhir.md', 'idx ' + n('idx') + ', usa ' + n('usa')); if (${kode} === 3) { fs.appendFileSync(process.env.GITHUB_OUTPUT, 'gagal=ditahan\\n'); process.exit(3); }`;
    const lari = (kode) => save(wf('market-data.yml'), (put) => { put('data/usa.json', '{"lastDay":3,"fetchedAt":"b"}'); put('docs/qc/terakhir.md', 'idx 1, usa 3'); }, (put) => { put('data/idx.json', '{"lastDay":5,"fetchedAt":"c"}'); put('docs/qc/terakhir.md', 'idx 5, usa 1'); put('tools/qc/data.mjs', qc(kode)); });
    const a = lari(0); assert.equal(a.code, 0, a.err); assert.equal(a.read['docs/qc/terakhir.md'], 'idx 5, usa 3'); assert.ok(a.sama);
    const b = lari(3); assert.equal(b.code, 1); assert.match(b.err, /Hasil ditahan/); assert.match(b.out, /gagal=ditahan/); assert.equal(b.read['data/usa.json'], '{"lastDay":1,"fetchedAt":"a"}', 'tidak ada yang didorong');
});

// Situs dan perintah gh tiruan: skripnya harus menunggu sampai yang tayang sama dengan main, dan gagal terang-terangan bila tidak pernah sama.
test('penerbitan dipastikan dari isi situsnya, bukan dari alurnya', () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'i2-terbit-')), repo = path.join(dir, 'repo'), situs = path.join(dir, 'situs'), bin = path.join(dir, 'bin'), env = { ...process.env, GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1', PATH: bin + ':' + process.env.PATH, SITUS: 'https://situs.contoh', PUTARAN: '3', JEDA: '0', FOLDER: situs, CATAT: path.join(dir, 'gh.txt') };
    const git = (...a) => execFileSync('git', ['-c', 'user.name=uji', '-c', 'user.email=uji@contoh.test', ...a], { cwd: repo, env, stdio: 'pipe' });
    try {
        for (const d of [repo, situs, bin, path.join(repo, 'dist')]) mkdirSync(d, { recursive: true });
        writeFileSync(path.join(bin, 'gh'), '#!/bin/bash\necho "$@" > "$CATAT"\n'); writeFileSync(path.join(bin, 'curl'), '#!/bin/bash\nu="${@: -1}"; u="${u%%\\?*}"; cat "$FOLDER/${u##*/}"\n'); for (const f of ['gh', 'curl']) chmodSync(path.join(bin, f), 0o755);
        execFileSync('git', ['init', '-q', '--bare', '-b', 'main', path.join(dir, 'remote.git')], { env }); git('init', '-q', '-b', 'main'); git('remote', 'add', 'origin', path.join(dir, 'remote.git'));
        for (const f of ['index.html', 'saham.html']) { writeFileSync(path.join(repo, 'dist', f), 'baru ' + f); writeFileSync(path.join(situs, f), 'baru ' + f); } git('add', '-A'); git('commit', '-qm', 'x'); git('push', '-q', 'origin', 'main');
        const run = () => spawnSync('bash', [path.join(TOOLS, 'terbit.sh')], { cwd: repo, env, encoding: 'utf8' });
        const ok = run(); assert.equal(ok.status, 0, ok.stderr + ok.stdout); assert.match(readFileSync(env.CATAT, 'utf8'), /workflow run pages\.yml --ref main/);
        writeFileSync(path.join(situs, 'saham.html'), 'lama'); const no = run(); assert.equal(no.status, 1); assert.match(no.stdout, /::error title=Halaman belum terbit::.*saham\.html/); assert.doesNotMatch(no.stdout, /index\.html/);
    } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('alur data: robot QC berjalan sesudah build dan sebelum simpan; hanya kode 3 yang menahan penyimpanan', () => {
    const y = wf('market-data.yml'), at = (n) => y.indexOf('- name: ' + n), order = ['Bangun ulang halaman', 'Robot QC memeriksa data dan halaman', 'Simpan bila ada perubahan', 'Terbitkan ulang halaman dan pastikan tayang', 'Tandai gagal'].map(at);
    assert.ok(order.every((x, i) => x > 0 && (!i || x > order[i - 1]))); assert.ok(existsSync(new URL('../tools/qc/data.mjs', import.meta.url)));
    const dir = mkdtempSync(path.join(tmpdir(), 'i2-qc-')), out = path.join(dir, 'out');
    try {
        for (const [code, want, says] of [[0, 0, ''], [3, 1, ''], [1, 0, 'gagal=robot QC berhenti dengan kode 1']]) {
            writeFileSync(out, ''); writeFileSync(path.join(dir, 'node'), `#!/bin/bash\nexit ${code}\n`); chmodSync(path.join(dir, 'node'), 0o755);
            const r = spawnSync('/bin/bash', ['-e', '-c', script(y, 'Robot QC memeriksa data dan halaman')], { env: { ...process.env, PATH: dir + ':' + process.env.PATH, GITHUB_OUTPUT: out }, encoding: 'utf8' });
            assert.equal(r.status, want, `kode ${code}`); assert.equal(readFileSync(out, 'utf8').trim(), says);
        }
    } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('jadwal yang ditulis di halaman sama dengan cron-nya, dan agen berjalan sesudah data', () => {
    // UTC → WIB (+7 jam): jam yang lewat tengah malam jatuh pada hari berikutnya.
    const NM = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
    const crons = (f) => [...wf(f).matchAll(/cron: '(\d+) (\d+) \* \* (\d)-(\d)'/g)].map(([, m, h, a, b]) => { const x = +h + 7, d = x >= 24 ? 1 : 0; return { at: +h * 60 + +m, txt: `${NM[(+a + d) % 7]}–${NM[(+b + d) % 7]} ${String(x % 24).padStart(2, '0')}.${m.padStart(2, '0')}` }; });
    const data = crons('market-data.yml'), agent = crons('agent.yml');
    assert.equal(data.length, 2); assert.equal(agent.length, 1);
    assert.equal(SCHED.data, data.map((c) => c.txt).join(' dan ') + ' WIB'); assert.equal(SCHED.agent, agent[0].txt + ' WIB'); assert.ok(agent[0].at - data[0].at >= 30);
    // Pengambilan kedua: sesudah New York tutup (21.00 UTC di musim dingin) dan jauh sebelum sesi berikutnya.
    assert.ok(data[1].at > 21 * 60);
    // Kripto: tiap hari termasuk Minggu, hanya pasar itu, dan pada jam ketika penutupan kemarin sudah terisi di sumbernya.
    const y = wf('market-data.yml'), [, m, h] = y.match(/cron: '(\d+) (\d+) \* \* \*'/);
    assert.equal(SCHED.kripto, `tiap hari ${String(+h + 7).padStart(2, '0')}.${m}, ditambah ${SCHED.data}`); assert.ok(+h >= 8 && +h <= 14);
    assert.equal(y.split(`github.event.schedule == '${+m} ${+h} * * *' && `).length, 3);   // antrean sendiri, dan daftar pasar 'kripto'
});
