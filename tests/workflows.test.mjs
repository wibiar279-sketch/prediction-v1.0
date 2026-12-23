import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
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
// Menjalankan langkah simpan di repositori tiruan dengan remote lokal; bash -e seperti di Actions.
function save(yml, change) {
    const dir = mkdtempSync(path.join(tmpdir(), 'i2-wf-')), repo = path.join(dir, 'repo'), out = path.join(dir, 'out'), env = { ...process.env, GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1', GITHUB_OUTPUT: out, GITHUB_REF_NAME: 'main' };
    const git = (...a) => execFileSync('git', a, { cwd: repo, env, stdio: 'pipe' }).toString();
    try {
        mkdirSync(path.join(repo, 'dist'), { recursive: true }); mkdirSync(path.join(repo, 'data')); writeFileSync(out, '');
        execFileSync('git', ['init', '-q', '--bare', '-b', 'main', path.join(dir, 'remote.git')], { env });
        git('init', '-q', '-b', 'main'); git('remote', 'add', 'origin', path.join(dir, 'remote.git'));
        writeFileSync(path.join(repo, 'dist', 'a.html'), 'a'); writeFileSync(path.join(repo, 'data', 'idx.json'), '{}');
        git('add', '-A'); git('-c', 'user.name=uji', '-c', 'user.email=uji@contoh.test', 'commit', '-qm', 'awal'); git('push', '-q', 'origin', 'main');
        change(repo);
        const r = spawnSync('bash', ['-e', '-c', script(yml, 'Simpan bila ada perubahan')], { cwd: repo, env, encoding: 'utf8' });
        return { code: r.status, err: r.stderr, out: readFileSync(out, 'utf8').trim(), files: git('ls-tree', '-r', '--name-only', 'origin/main').trim().split('\n') };
    } finally { rmSync(dir, { recursive: true, force: true }); }
}

test('alur agen: tanpa catatan apa pun (data/agent belum ada) selesai dengan sukses, tanpa commit', () => {
    const r = save(wf('agent.yml'), () => {});
    assert.equal(r.code, 0, r.err); assert.equal(r.out, 'changed=false');
});

test('alur agen: catatan pertama tersimpan dan terdorong', () => {
    const r = save(wf('agent.yml'), (repo) => { mkdirSync(path.join(repo, 'data', 'agent')); writeFileSync(path.join(repo, 'data', 'agent', 'idx.json'), '{}'); writeFileSync(path.join(repo, 'dist', 'a.html'), 'b'); });
    assert.equal(r.code, 0, r.err); assert.equal(r.out, 'changed=true'); assert.ok(r.files.includes('data/agent/idx.json'));
});

test('alur data pasar: tanpa perubahan tidak ada commit, dengan perubahan terdorong', () => {
    const a = save(wf('market-data.yml'), () => {}), b = save(wf('market-data.yml'), (repo) => writeFileSync(path.join(repo, 'data', 'idx.json'), '{"v":1}'));
    assert.equal(a.code, 0, a.err); assert.equal(a.out, 'changed=false'); assert.equal(b.code, 0, b.err); assert.equal(b.out, 'changed=true');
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
});
