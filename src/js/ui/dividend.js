// ====================================================================
// TAB DIVIDEN di rincian saham, dan sel dividen di daftar. Hitungannya di domain/dividend.js; di sini hanya kalimat, tabel, dan batang.
//  u = pembantu halaman: { money, cash, axis, yieldTxt, moon } — uang mengikuti tombol IDR, jadi tidak ada mata uang yang ditulis di sini.
// ====================================================================
import { esc, hostOf, safeUrl } from '../core/dom.js';
import { BLN, nf } from '../core/numfmt.js';
import { fin } from '../core/util.js';
import { DV } from '../domain/dividend.js';
import { FN } from '../domain/fundamental.js';
import { chip, cls, dayStr, p0, tile, verdict } from './eqfmt.js';

const ymd = (day) => new Date(day * 864e5), yr = (day) => ymd(day).getUTCFullYear(), dayMon = (day) => ymd(day).getUTCDate() + ' ' + BLN[ymd(day).getUTCMonth()], monYear = (day) => BLN[ymd(day).getUTCMonth()] + ' ' + yr(day);
const list = (a) => (a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + (a.length > 2 ? ', dan ' : ' dan ') + a[a.length - 1]);
const pcs = (x, d = 1) => (fin(x) ? nf(x * 100, d) + '%' : '–'), y2 = (x) => pcs(x, x >= 0.0995 ? 1 : 2);
// Kenapa sebuah pembagian ditandai (domain/dividend.js: payments().why). Sebabnya berbeda, jadi kalimatnya berbeda. Hanya 'resmi' yang pasti.
const ODD = {
    resmi: ['khusus', 'Dividen khusus atau pengembalian modal menurut pengumuman emiten', (t) => `${t} adalah dividen khusus atau pengembalian modal menurut pengumuman emiten, jadi bukan pembagian yang berulang.`],
    besar: ['janggal', 'Jauh di atas pembagian biasanya: mungkin dividen khusus sekali bayar, mungkin galat sumber', (t) => `${t} jauh di atas pembagian biasanya. Biasanya ini dividen khusus sekali bayar; kadang angka sumber yang keliru atau belum disesuaikan untuk stock split.`],
    gabung: ['pengembalian modal?', 'Bersamaan dengan penggabungan saham: biasanya pengembalian modal, bukan dividen rutin', (t) => `${t} jatuh bersamaan dengan penggabungan saham. Itu biasanya pengembalian modal, kadang tercampur dividen biasa: uangnya dibagikan dan jumlah sahamnya dikurangi sekaligus, jadi belum tentu berulang.`],
    sela: ['tambahan?', 'Terselip di antara dua pembagian triwulanan: mungkin dividen khusus atau pengembalian modal', (t) => `${t} terselip di antara pembagian triwulanan yang biasa. Mungkin dividen khusus atau pengembalian modal, jadi belum tentu berulang.`],
};
const oddChip = (e, t) => { if (e && !e.odd && e.sp > 0) return chip('wrn', t || 'sebagian khusus', 'Sebagian nominalnya dividen khusus menurut pengumuman emiten'); const [tag, why] = ODD[(e && e.why) || 'besar']; return chip('wrn', t || tag, why); };
const mark = (e) => e.odd || e.sp > 0;

// Frekuensi: `tag` untuk petak dan tabel, `long` untuk judul.
export function freqText(f) {
    const now = `${nf(f.now)} kali dalam 12 bulan terakhir`;
    if (f.key === 'tetap') return f.per >= 12 ? { tag: 'Tiap bulan', long: 'Membagi dividen tiap bulan' } : f.per === 1 ? { tag: '1× setahun', long: 'Membagi dividen sekali setahun' } : { tag: nf(f.per) + '× setahun', long: `Membagi dividen ${nf(f.per)} kali setahun${f.per === 4 ? ', kira-kira tiap 3 bulan' : ''}` };
    if (f.key === 'berubah') return { tag: nf(f.now) + '× setahun', long: `${now}, sebelumnya ${nf(f.prev)} kali setahun` };
    if (f.key === 'beragam') return { tag: nf(f.now) + '× setahun', long: now + (f.lo ? `; dalam 3 tahun terakhir berkisar ${nf(f.lo)}–${nf(f.hi)} kali setahun` : ', tetapi tidak tiap tahun membagi') };
    if (f.key === 'baru') return { tag: nf(f.now) + '× setahun', long: (f.again ? 'Baru membagi lagi: ' : 'Baru mulai membagi: ') + now };
    return f.key === 'henti' ? { tag: 'Berhenti', long: 'Tidak ada pembagian dalam 12 bulan terakhir' } : { tag: 'Belum pernah', long: 'Belum pernah membagi dividen' };
}

// Pembagian di putaran terakhir yang seluruhnya atau sebagian di luar yang rutin.
const extraOf = (r) => r.list.filter(mark);
// Sel di daftar: persen dari harga, lalu nominal per saham dan berapa kali.
export function divCell(d, u) {
    if (!d || !d.last) return '<span class="mute">–</span>';
    if (!d.round.list.length) return `<span class="mute">–</span><div class="small mute">terakhir ${yr(d.last.day)}</div>`;
    return `<b>${u.yieldTxt(d.round.y, '–')}</b><div class="small mute">${u.money(d.round.sum)} • ${d.f.key === 'tetap' && d.f.per >= 12 ? 'tiap bln' : nf(d.round.list.length) + '×'}</div>${extraOf(d.round).length ? oddChip(extraOf(d.round).pop(), extraOf(d.round).every((e) => e.sp > 0) ? '+khusus' : '+khusus?') : ''}`;
}

// Batang per tahun; tiap ruas = satu pembagian (yang pertama di bawah), jadi frekuensi dan nominal terbaca sekaligus.
function bars(d, u, code) {
    const ys = d.years.slice(-12), top = Math.max(...ys.map((q) => q.sum)), H = 132; if (!(top > 0)) return '';
    const col = (q) => {
        const h = Math.max(q.n ? 4 : 0, q.sum / top * H), merge = h / q.n < 4, seg = (amt, odd) => `<i${odd ? ' class="odd"' : ''} style="flex-grow:${(amt / top * 1000).toFixed(2)}"></i>`;
        const reg = q.list.reduce((a, e) => a + e.reg, 0), odd = q.sum - reg, parts = merge ? (reg > 0 ? seg(reg) : '') + (odd > 1e-9 ? seg(odd, true) : '') : q.list.map((e) => (!e.odd && e.sp > 0 ? seg(e.reg) + seg(e.sp, true) : seg(e.amt, e.odd))).join('');
        const tip = `<b>${q.y}${q.open ? ' (berjalan)' : ''}: ${q.n ? u.money(q.sum) : 'tidak ada'}</b>${q.list.map((e) => `<br>${dayMon(e.day)} • ${u.money(e.amt)}${e.odd ? ` (${ODD[e.why][0].replace('?', '')})` : e.sp > 0 ? ` (${u.money(e.sp)} khusus)` : ''}`).join('')}`;
        return `<div class="dvy${q.open ? ' open' : ''}" data-tip="${esc(tip)}"><span class="dvt num">${q.n ? u.axis(q.sum) : '0'}</span><div class="dvs" style="height:${h.toFixed(1)}px">${parts}</div><span class="dvl num">${q.y}</span></div>`;
    };
    const odd = ys.some((q) => q.odd), open = ys.some((q) => q.open && q.n);
    return `<h3 class="mt16">Dividen per saham tiap tahun</h3><p class="sub">Satu batang = satu tahun, satu ruas = satu pembagian. ${d.unadj != null ? `Nominal sebelum ${dayStr(d.unadj)} tampaknya belum disesuaikan untuk perubahan jumlah saham.` : 'Nominalnya sudah disesuaikan untuk stock split.'}</p>
        <div class="chart-box mt8"><div class="dvb" role="img" aria-label="Batang dividen per saham ${esc(code)} tiap tahun; angkanya ada di tabel di bawah">${ys.map(col).join('')}</div><div class="tip"></div></div>
        ${odd || open ? `<div class="keys"><span><i style="background:var(--s1)"></i>pembagian biasa</span>${open ? '<span><i class="opn"></i>tahun berjalan, belum lengkap</span>' : ''}${odd ? '<span><i style="background:var(--s2)"></i>di luar kebiasaan (khusus, atau pengembalian modal)</span>' : ''}</div>` : ''}`;
}
// Keterangan mengambang di atas batang (penunjuk atau ketukan). Sesudah ketukan ia tetap tampil sampai pengguna menggulir atau mengetuk tempat lain.
export function bindBars(root) {
    const hide = () => root.querySelectorAll('.dvb + .tip').forEach((t) => { t.style.display = 'none'; });
    root.addEventListener('pointerover', (e) => {
        const y = e.target.closest('.dvy'); if (!y) { hide(); return; }
        const box = y.closest('.chart-box'), t = box.querySelector('.tip'); t.innerHTML = y.getAttribute('data-tip'); t.style.display = 'block';
        const x = y.offsetLeft + y.offsetWidth + 6, w = t.offsetWidth; t.style.left = Math.max(0, x + w > box.clientWidth ? y.offsetLeft - w - 6 : x) + 'px'; t.style.top = '8px';
    });
    root.addEventListener('pointerleave', (e) => { if (e.pointerType !== 'touch') hide(); }); root.addEventListener('pointercancel', hide);
    document.addEventListener('pointerdown', (e) => { if (!(e.target.closest && e.target.closest('.dvy'))) hide(); });
}

export function dividendBlock(a, st, u) {
    const d = a.dv, f = d.f, r = d.round, from = Math.max(d.firstDay, 0);
    if (f.key === 'belum') return `<h3 class="mt16">Dividen</h3>${verdict('mute', 'Belum pernah membagi dividen', `Tidak ada satu pun pembagian ${a.code} di data ini sejak ${monYear(from)}. Banyak perusahaan yang sedang tumbuh menahan labanya untuk usahanya sendiri; tidak adanya dividen bukan tanda baik atau buruk.`)}`;
    const tx = freqText(f), odd = extraOf(r).length > 0, tidakRutin = extraOf(r).every((e) => e.sp > 0) ? 'yang khusus' : 'yang janggal', L = d.last, mon = d.months.length >= 12 ? [] : d.months.map((m) => BLN[m]), payout = a.fn && fin(a.fn.payout) ? a.fn.payout : null, g = d.grow, mv = d.moved, long = d.since != null && ymd(d.firstDay).getUTCFullYear() + 1 >= d.since;
    // Putaran terakhir bisa berisi satu pembagian yang umurnya lewat setahun (ulangannya belum tercatat), atau membuang satu yang terhitung dua kali.
    const lama = r.list.find((e) => e.day <= a.lastDay - 365);
    const say = [
        r.list.length ? `${r.plain ? 'Dalam 12 bulan terakhir' : `Dalam satu putaran terakhir (${r.list.length > 1 ? dayStr(r.list[0].day) + ' sampai ' + dayStr(r.list[r.list.length - 1].day) : dayStr(r.list[0].day)})`} ${a.code} membagi ${u.money(r.sum)} per saham lewat ${nf(r.list.length)} pembagian, setara ${y2(r.y)} dari harga sekarang.${r.plain ? '' : lama ? ` Yang ber-ex-date ${dayStr(lama.day)} sudah lebih dari setahun lalu, tetapi ulangannya belum tercatat; tanpa itu jumlahnya ${u.money(r.year)}.` : ` Ex-date-nya bergeser dari tahun ke tahun, jadi hitungan 365 hari persis (${u.money(r.year)}) menggandakan satu pembagian.`}` : `Pembagian terakhir ${u.money(L.amt)} per saham, ex-date ${dayStr(L.day)}.`,
        mon.length ? `Ex-date biasanya jatuh di ${list(mon)}.` : '',
        d.of >= 3 ? (d.paid === d.of && d.since != null ? `Tidak pernah absen sejak ${long ? 'data ini mulai (' + d.since + ')' : d.since}.` : `Membagi dividen di ${d.paid} dari ${d.of} tahun penuh terakhir.`) : '',
    ].filter(Boolean).join(' ');
    const flags = [
        odd ? `${Object.keys(ODD).map((k) => r.odd.filter((e) => e.why === k)).filter((l) => l.length).map((l) => ODD[l[0].why][2](list(l.map((e) => `${u.money(e.amt)} (ex-date ${dayStr(e.day)})`)))).join(' ')} ${r.part.map((e) => `Dari ${u.money(e.amt)} (ex-date ${dayStr(e.day)}), ${u.money(e.sp)} adalah dividen khusus menurut pengumuman emiten. `).join('')}<b>Tanpa itu, dividennya ${u.money(r.reg)}, atau ${y2(r.yReg)} dari harga.</b>` : '',
        d.jump ? `Nominal rutin 12 bulan ini ${nf(d.jump.x, 1)}× 12 bulan sebelumnya (${u.money(d.jump.was)}), lewat pembagian yang lebih banyak. Bisa kebijakan baru, bisa ada dividen khusus yang tidak ditandai sumbernya: periksa pengumuman emiten.` : '',
        d.miss ? `Tahun lalu ada pembagian ${u.money(d.miss.amt)} dengan ex-date ${dayStr(d.miss.day)}; tahun ini belum ada yang sepadan di data. Bisa memang tidak dibagikan atau diundur, bisa luput dari sumbernya: periksa pengumuman emiten.` : '',
        d.unadj != null ? `Nominal sebelum ${dayStr(d.unadj)} tampaknya belum disesuaikan sumbernya untuk perubahan jumlah saham pada tanggal itu. Angka lamanya jangan dibandingkan langsung dengan yang sekarang.` : '',
        f.hole ? `Ada jeda panjang di data: tidak ada pembagian antara ${dayStr(f.hole.from)} dan ${dayStr(f.hole.to)}. Bisa memang tidak dibagikan, bisa luput dari sumbernya. Jumlah 12 bulan di atas mungkin terlalu rendah.` : '',
        payout > FN.PAYOUT ? `Dividennya ${pcs(payout, 0)} dari labanya: lebih besar daripada yang dihasilkan. Wajar untuk dana properti (REIT); untuk usaha lain tidak bisa berlangsung terus.` : '',
        a.suspect ? 'Data harga saham ini punya tanda mutu, jadi persen terhadap harga di masa lalu bisa keliru.' : '',
    ].filter(Boolean).map((t) => `<div class="flag a mt8">${t}</div>`).join('');
    const nextTxt = d.next == null ? null : 'sekitar ' + monYear(d.next), late = d.next != null && d.next <= a.lastDay;
    const tiles = `<div class="tiles mt12">
        ${tile(r.plain ? 'Dividen 12 bulan per saham' : 'Dividen per saham, satu putaran terakhir', r.list.length ? u.money(r.sum) : 'tidak ada', r.list.length ? `${nf(r.list.length)} pembagian • ${y2(r.y)} dari harga${odd ? ` (${y2(r.yReg)} tanpa ${tidakRutin})` : ''}` : `terakhir ${dayStr(L.day)}`)}
        ${tile('Frekuensi', tx.tag, `${f.n.map((x) => (x == null ? 'belum tercatat' : nf(x) + '×')).join(', ')} dalam tiga masa 12 bulan, terbaru dulu`)}
        ${tile('Pembagian terakhir', u.money(L.amt), `ex-date ${dayStr(L.day)}${fin(L.y) ? ` • ${y2(L.y)} dari harga waktu itu` : ''}`)}
        ${tile('Berikutnya menurut pola', nextTxt || 'tidak terbaca', nextTxt ? (late ? 'sudah lewat dan belum tercatat di data; bisa mundur, bisa tidak dibagikan' : 'perkiraan dari pola tahun lalu, bukan jadwal resmi; bisa berubah atau batal') : 'polanya tidak cukup teratur untuk diperkirakan')}
        ${tile('Untuk 100 lembar', r.reg > 0 ? u.cash(r.reg * 100) : '–', `setahun, sebelum pajak${odd ? `, tanpa ${tidakRutin}` : ''} • modalnya ${u.cash(a.last * 100)} pada harga sekarang${u.lot ? ' (1 lot)' : ''}`)}
        ${tile(`Pertumbuhan ${DV.SPAN} tahun`, g ? `<span class="${cls(g.cagr)}">${p0(g.cagr)}</span> per tahun` : '–', g ? `${u.money(g.from.cmp)} (${g.from.y}) menjadi ${u.money(g.to.cmp)} (${g.to.y})` : 'tidak ada dua tahun penuh yang bisa dibandingkan')}
        ${tile('Naik atau turun', mv.of ? `${nf(mv.up)} naik, ${nf(mv.dn)} turun` : '–', mv.of ? `dari ${nf(mv.of)} perbandingan antartahun${mv.cut ? ` • terakhir turun ${mv.cut.y} (${p0(mv.cut.chg)})` : ' • tidak pernah turun'}` : 'belum cukup tahun penuh')}
        ${tile('Dividen ÷ laba', payout != null ? pcs(payout, 0) : '–', payout != null ? `bagian laba 12 bulan terakhir yang dibagikan${odd ? `, tanpa ${tidakRutin}` : ''}` : 'tidak bisa dihitung: laporan atau PER-nya tidak ada')}
    </div>`;
    const yRow = (q) => `<tr><td>${q.y}${q.open ? ' <span class="small mute brj">berjalan</span>' : ''}</td><td class="num r">${q.n ? nf(q.n) + '×' : '–'}</td><td class="num r">${q.n ? u.money(q.sum) : 'tidak ada'}${q.odd ? ' ' + oddChip(q.list.find(mark)) : ''}</td><td class="num r ${cls(q.chg)}">${p0(q.chg)}</td><td class="num r">${q.n ? u.yieldTxt(q.y12, '–') : '–'}</td></tr>`;
    // Pembagian yang luput dari sumber harga dan ditambahkan dari pengumuman (markets/<pasar>.json: "dividen") menyebut asalnya.
    const src = (e) => { const s = e.url ? safeUrl(e.url) : null; return s ? `<div class="small smb"><a href="${esc(s)}" target="_blank" rel="noopener noreferrer">${e.sp > 0 ? 'pengumuman' : 'dari'} ${esc(hostOf(s) || 'pengumuman')}</a></div>` : ''; };
    const eRow = (e) => `<tr><td style="white-space:nowrap">${dayStr(e.day)}${src(e)}</td><td class="num r">${u.money(e.amt)}${mark(e) ? ' ' + oddChip(e) : ''}</td><td class="num r">${y2(e.y)}</td><td class="num r">${e.gap ? nf(Math.round(e.gap / 30.4)) + ' bln' : '–'}</td></tr>`;
    const yT = (rows) => `<div style="overflow-x:auto"><table class="plain-table mt8"><thead><tr><th>Tahun</th><th class="r">Frekuensi</th><th class="r">Total per saham</th><th class="r">Perubahan</th><th class="r" title="Total dividen dibagi harga rata-rata tahun itu">% harga</th></tr></thead><tbody>${rows.map(yRow).join('')}</tbody></table></div>`;
    const eT = (rows) => `<div style="overflow-x:auto"><table class="plain-table mt8"><thead><tr><th>Ex-date</th><th class="r">Nominal per saham</th><th class="r" title="Dibagi harga penutupan minggu sebelumnya">% harga</th><th class="r" title="Jarak dari pembagian sebelumnya">Jarak</th></tr></thead><tbody>${rows.map(eRow).join('')}</tbody></table></div>`;
    const ys = [...d.years].reverse(), es = [...d.ev].reverse(), sp = (st.split || []).filter((s) => s[0] > d.ev[0].day && s[0] <= a.lastDay && s[1] !== s[2] && s[0] !== d.unadj).slice(-2);
    return `<h3 class="mt16">Dividen</h3>${verdict(f.key === 'henti' || odd || f.hole ? 'warn' : 'acc', tx.long, say)}${flags}${tiles}
        ${bars(d, u, a.code)}
        <h3 class="mt16">Angka per tahun</h3><p class="sub">Tahun dihitung menurut ex-date. “% harga” = total tahun itu dibagi harga rata-ratanya. Perubahan dihitung tanpa pembagian yang janggal, dan dikosongkan bila jumlah pembagiannya tidak sebanding.</p>
        ${yT(ys.slice(0, 10))}${ys.length > 10 ? `<details class="mt8"><summary class="small">${nf(ys.length - 10)} tahun sebelumnya (${ys[ys.length - 1].y}–${ys[10].y})</summary>${yT(ys.slice(10))}</details>` : ''}
        <h3 class="mt16">Tiap pembagian</h3><p class="sub">“% harga” = nominal dibagi harga penutupan minggu sebelumnya; “jarak” dihitung dari pembagian sebelumnya.</p>
        ${eT(es.slice(0, 8))}${es.length > 8 ? `<details class="mt8"><summary class="small">${nf(es.length - 8)} pembagian sebelumnya, sejak ${monYear(es[es.length - 1].day)}</summary>${eT(es.slice(8))}</details>` : ''}
        <ul class="plain ink2 small mt12">
            <li><b>Ex-date bukan tanggal bayar.</b> Yang berhak adalah pemegang saham sebelum ex-date; uangnya masuk beberapa hari sampai beberapa minggu kemudian. Tanggal bayar tidak ada di sumbernya.</li>
            <li><b>Dividen bukan uang tambahan.</b> Pada ex-date harga biasanya turun kira-kira sebesar dividennya, jadi membeli sehari sebelumnya demi dividen tidak otomatis untung.</li>
            <li><b>Persen yang tinggi bisa berarti harganya jatuh</b>, bukan dividennya bagus. Lihat apakah labanya cukup untuk membayarnya, dan apakah nominalnya pernah dipangkas.</li>
            <li>Semua nominal sebelum pajak${sp.length && d.unadj == null ? ` dan sudah disesuaikan untuk perubahan jumlah saham (${list(sp.map((s) => `${nf(s[1])}:${nf(s[2])} pada ${dayStr(s[0])}`))}); yang diumumkan sebelum itu angkanya berbeda` : ''}. Sumbernya bisa melewatkan pembagian; pastikan di pengumuman resmi emiten atau bursa.</li>
        </ul>`;
}
