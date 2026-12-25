import { usdS } from './budget.js';
import { CFG } from '../config.js';
import { emit } from '../core/bus.js';
import { nf } from '../core/format.js';
import { S } from '../core/state.js';
import { isObj, str } from '../core/util.js';

// Keadaan AI untuk chip di kepala halaman: belum ada kunci / kunci terpasang (belum pernah dicoba) / siap (pernah berhasil) / ditolak
export const aiState = () => (!S.key ? 'belum' : S.aiSt === 'tolak' ? 'tolak' : S.aiSt === 'siap' ? 'siap' : 'ada');
export const aiBusy = () => !!(S.busy.ai || S.busy.kom || S.busy.cand || S.busy.tidy || S.busy.makro || S.busy.klik);

const TOLAK_KUNCI = 'Kunci API ditolak Anthropic';
// ---------- kegagalan: selalu tiga hal — apa yang terjadi, apakah ada biaya, apa yang bisa dilakukan ----------
export function aiFail(kind, info) { const e = new Error(kind); e.kind = kind; if (info) Object.assign(e, info); return e; }
// biaya = angka, atau S.aiRun: { usd, tak }. tak = ada jawaban yang ditagih tetapi jumlahnya tidak bisa dihitung (tarif modelnya tidak dikenal).
export function aiErr(e, biaya) {
    const spent = isObj(biaya) ? biaya.usd : biaya, tak = isObj(biaya) && !!biaya.tak, ada = spent > 0 || tak, GELAP = 'jumlahnya tidak bisa dihitung halaman ini karena tarif modelnya tidak dikenal; lihat Claude Console.';
    const R = (a, u, l) => ({ a, u, l }), m = String((e && e.message) || ''), st = e && e.status, model = (e && e.model) || S.cfg.model || CFG.AI_MODEL;
    const paid = spent > 0 ? 'Yang sudah selesai sebelum gagal tercatat ±' + usdS(spent) + (tak ? ', dan sebagian lagi ' + GELAP : '.') : tak ? 'Jawaban sebelumnya tetap ditagih; ' + GELAP : '', free = 'Permintaan yang ditolak tidak menghasilkan jawaban, jadi tidak ditagih.' + (paid ? ' ' + paid : '');
    const billed = spent > 0 ? 'Ya: ±' + usdS(spent) + ', sudah masuk hitungan bulan ini' + (tak ? '; sebagian lagi ' + GELAP : '.') : tak ? 'Ya, tetapi ' + GELAP : 'Tidak tercatat biaya.';
    if (!e) return R('Gagal tanpa keterangan.', billed, 'Coba lagi.');
    const henti = 'Langkah berikutnya tidak dikirim.';
    if (e.kind === 'nokey') return R(ada ? 'Kunci AI dihapus sebelum langkah berikutnya.' : 'Kunci AI belum dipasang.', ada ? billed + ' ' + henti : 'Tidak ada biaya: tidak ada yang dikirim.', 'Tempel kunci Claude API di kotak isian, atau buka tombol AI di kanan atas.');
    if (e.kind === 'cap') return R('Batas belanja AI bulan ini (US$' + nf(S.cfg.cap, 2) + ') sudah tercapai menurut hitungan halaman ini.', ada ? billed + ' ' + henti : 'Tidak ada biaya: permintaan tidak dikirim.', 'Naikkan batasnya lewat tombol AI di kanan atas' + (ada ? ', lalu tekan Rapikan lagi.' : ', atau tunggu bulan depan.'));
    if (e.kind === 'cari') return R('Pencarian web di sisi Anthropic gagal, jadi catatannya tidak punya sumber dan tidak dirapikan.', billed, 'Coba lagi beberapa menit lagi. Catatan di bawah ditulis model tanpa membaca web: jangan dijadikan pegangan.');
    if (e.kind === 'cut1') return R('Catatan riset terpotong: AI mencapai batas panjang jawaban (' + nf(CFG.AI_TOK.riset) + ' token) sebelum selesai menulis.', billed, 'Bagian yang sempat ditulis tersimpan di bawah. Anda bisa merapikannya (murah), atau meriset ulang dengan mode Hemat.');
    if (e.kind === 'cut2') return R('Hasil penyalinan terpotong karena batas panjang jawaban tercapai.', billed, 'Tekan Rapikan lagi (murah). Catatannya tersimpan dan tidak perlu dicari ulang.');
    if (e.kind === 'cut') return R('Jawaban AI terpotong karena batas panjang jawaban tercapai.', billed, 'Coba sekali lagi. Bila terulang, ganti ke mode lain lewat tombol AI di kanan atas.');
    if (e.kind === 'refused') return R('AI menolak menjawab permintaan ini.', billed, 'Coba lagi nanti. Bila terulang untuk kode yang sama, lewati riset AI untuk kode itu.');
    if (e.kind === 'stream') return R((e.overloaded ? 'Layanan Claude kewalahan di tengah jawaban' : 'Sambungan ke AI terputus di tengah jawaban') + (e.detail ? ' (' + e.detail + ')' : '') + '.', (ada ? billed + ' ' : '') + 'Bagian yang sudah dibuat sebelum putus bisa tetap ditagih Anthropic, jadi tagihan sebenarnya bisa lebih besar daripada hitungan halaman ini.', 'Coba sekali lagi. Bila terulang, tunggu beberapa menit atau pakai mode Hemat.');
    if (e.kind === 'empty') return R('AI tidak mengirim jawaban yang bisa dibaca.', billed, 'Coba sekali lagi.');
    if (e.kind === 'shape') return R('Jawaban AI tidak lolos pemeriksaan bentuk (isian wajib kosong atau tidak sesuai).', billed, 'Tekan "Rapikan lagi" bila ada, atau ulangi permintaannya.');
    if (e.kind === 'kosong') return R('Tidak ada butir yang lolos pemeriksaan: semuanya tanpa sumber, tanpa tanggal, atau melanggar batas isi.', billed, 'Catatan mentahnya ada di bawah. Meriset ulang berbayar lagi, dan hasilnya belum tentu berbeda.');
    if (e.kind === 'saring') return R('Komentar AI habis dibuang saringan isi: poinnya berisi anjuran, target harga, hal pribadi, atau tuduhan tanpa sumber resmi.', billed, 'Boleh dicoba sekali lagi. Putusan aturan di atas tetap berlaku tanpa komentar AI.');
    if (e.kind === 'guard') return R('Jawaban AI ditolak penjaga: poin-poinnya tidak merujuk data yang dikirim, atau sikapnya di luar pilihan yang diizinkan.', billed, 'Coba sekali lagi. Putusan aturan di atas tetap berlaku tanpa komentar AI.');
    if (e.kind === 'henti' || e.name === 'AbortError') {
        const batal = e.why === 'batal', diam = e.why === 'diam';
        return R(batal ? 'Dihentikan oleh Anda.' : diam ? 'Tidak ada data dari AI selama ' + nf(CFG.AI_IDLE / 1000) + ' detik, jadi sambungannya dianggap mati dan dihentikan.' : 'AI belum selesai menjawab setelah ' + nf(CFG.AI_TIMEOUT / 60000) + ' menit, jadi permintaan dihentikan.',
            (spent > 0 ? 'Paling sedikit ±' + usdS(spent) + ' sudah dihitung; tagihan sebenarnya bisa lebih besar' : 'Permintaan yang sedang berjalan saat dihentikan mungkin tetap ditagih Anthropic, dan jumlahnya tidak terbaca halaman ini') + ' (lihat Claude Console).',
            batal ? 'Tekan tombolnya lagi bila ingin mengulang.' : diam ? 'Periksa sambungan internet, lalu coba lagi.' : 'Coba lagi beberapa menit lagi, atau pakai mode Hemat.');
    }
    // Bentuk galat ini (429 berkode, atau 400 dengan kalimat "usage limits") diambil dari dokumentasi Anthropic, belum pernah ditemui langsung.
    if (e.code === 'enforced_spend_limit_reached' || (st >= 400 && st < 500 && /usage limits|spend(?:ing)? limit/i.test(m))) return R('Batas belanja akun Anthropic Anda tercapai: ' + str(m, 160), free, 'Naikkan batasnya di Claude Console (bagian Limits), atau tunggu sampai tanggal yang disebut di pesan itu.');
    if (/credit balance|billing/i.test(m) || st === 402) return R('Saldo kredit API di akun Anthropic Anda habis atau belum diisi.', free, 'Isi saldo di Claude Console (bagian Billing), lalu coba lagi.');
    if (st === 401) return /CORS/i.test(m) ? R('Organisasi pemilik kunci ini tidak mengizinkan panggilan langsung dari browser.', free, 'Pakai kunci dari akun pribadi, atau minta pengelola organisasi mengizinkannya.') : R(TOLAK_KUNCI + '.', free, 'Salin ulang kuncinya dari Claude Console (API Keys) lalu pasang lagi lewat tombol AI di kanan atas.');
    if (st === 403) return R('Kunci ini tidak diizinkan memakai model atau fitur yang diminta.', free, 'Coba mode lain lewat tombol AI di kanan atas, atau periksa izin kunci di Claude Console.');
    if (st === 404) return R('Model "' + model + '" tidak dikenal oleh kunci ini.', free, 'Pilih mode lain (Teliti atau Hemat) lewat tombol AI di kanan atas.');
    if (st === 413) return R('Permintaan terlalu besar untuk diterima API.', free, 'Ini kesalahan halaman, bukan kesalahan Anda. Coba kode lain dan laporkan pesan ini.');
    if (st === 429) return R('Batas kecepatan atau kuota kunci Anda tercapai.', free, 'Tunggu 1–2 menit lalu coba lagi. Bila terus terjadi, lihat batas pemakaian (rate limits) di Claude Console.');
    if (st === 529 || st >= 500) return R('Layanan Claude sedang sibuk atau terganggu (status ' + st + ').', free, 'Coba lagi beberapa menit lagi. Tidak ada yang perlu diubah.');
    if (st === 400) return R('Permintaan ditolak API: ' + str(m, 160), free, 'Ini kemungkinan kesalahan halaman, bukan kesalahan Anda. Coba mode lain, dan catat pesan di atas.');
    if (st) return R('Ditolak API (status ' + st + '): ' + str(m, 140), free, 'Coba lagi nanti.');
    return R('Layanan AI tidak terjangkau dari jaringan atau browser ini.', (paid ? paid + ' ' : '') + 'Permintaan kemungkinan besar tidak sampai, jadi tidak ditagih.', 'Periksa sambungan internet, matikan pemblokir iklan untuk halaman ini, lalu coba lagi.');
}
export const aiErrLine = (x) => (isObj(x) ? [x.a, x.u, x.l].filter(Boolean).join(' ') : String(x || ''));
export const ditolakKunci = (x) => isObj(x) && String(x.a).startsWith(TOLAK_KUNCI);      // galat 401: hilang begitu kuncinya terbukti diterima
export const okErr = (x) => isObj(x) && typeof x.a === 'string' && typeof x.u === 'string' && typeof x.l === 'string';

// ---------- penanda tunggu: langkah dan lama berjalan, diperbarui tiap detik tanpa menggambar ulang halaman ----------
let aiWaitT = 0;
export const aiWaitTxt = () => { if (!S.aiWait) return ''; const s = Math.max(0, Math.floor((Date.now() - S.aiWait.t0) / 1000)); return S.aiWait.step + (S.aiWait.live ? ' • ' + S.aiWait.live : '') + ' • ' + Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
function aiWaitDraw() { const t = aiWaitTxt(); document.querySelectorAll('[data-wait]').forEach((el) => { if (el.textContent !== t) el.textContent = t; }); }
// Memuat ulang, menutup, atau berpindah halaman saat AI bekerja membuang jawaban yang mungkin sudah ditagih: browser diminta bertanya dulu.
const tahan = (e) => { if (!aiBusy()) return undefined; e.preventDefault(); e.returnValue = ''; return ''; }, jendela = () => (typeof window !== 'undefined' && window.addEventListener ? window : null);
export function aiWaitStart(say) { const w = jendela(); if (w) w.addEventListener('beforeunload', tahan); S.aiRun = { usd: 0 }; S.aiWait = { t0: Date.now(), step: say }; clearInterval(aiWaitT); aiWaitT = setInterval(aiWaitDraw, 1000); }
export function aiWaitStep(say) { if (S.aiWait) { if (S.aiWait.step !== say) S.aiWait.live = ''; S.aiWait.step = say; } aiWaitDraw(); }
export function aiWaitStop() { const w = jendela(); if (w && w.removeEventListener) w.removeEventListener('beforeunload', tahan); clearInterval(aiWaitT); aiWaitT = 0; S.aiWait = null; }
// Saat sebuah tindakan AI mulai: gambar ulang rincian koin, tombol kandidat, dan chip kepala halaman (semua tombol AI lain terkunci selama menunggu).
export function aiPaint() { emit('render:detail', true); emit('render:cand'); emit('render:aichip'); }
export function aiStop() { if (S.aiAbort) { S.aiAbort.why = 'batal'; S.aiAbort.abort(); } }
