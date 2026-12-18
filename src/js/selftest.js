import { aiCostOf } from './ai/budget.js';
import { jsonOf } from './ai/client.js';
import { aiCheckMakro } from './ai/macro.js';
import { aiCheckCand, aiCheckCoin } from './ai/research.js';
import { aiErr, aiFail, okErr } from './ai/status.js';
import { CFG, DAY } from './config.js';
import { esc, safeUrl, setHtml } from './core/dom.js';
import { big, pct, rp, usd } from './core/format.js';
import { errTxt, getJson } from './core/net.js';
import { rngOf } from './core/rng.js';
import { fin, pickKeys } from './core/util.js';
import { FED_NOTE, fedNoteLate } from './content/coins.js';
import { histFrom, histMerge, histPack, histStitch, histUnpack } from './data/history.js';
import { depthOf, fedParse } from './data/macro.js';
import { mkFromCp } from './data/markets.js';
import { BENCH, alignCloses, benchCheck, benchList, cmpChange, cmpStats, recoveries } from './domain/benchmark.js';
import { corrOf, downWeeks, relPerf, vsBtc } from './domain/relative.js';
import { assess, floatOf, growthMath, histOf, llamaSum, planCalc, pxAt, stabTrend } from './domain/scoring.js';
import { valueCase } from './domain/valuecase.js';
import { WEEK, Z95, bhPass, erfc, fisher, normCdf, pearson } from './domain/stats.js';
import { labBins, labScore, labSims } from './quantum/lab.js';
import { LAB } from './quantum/params.js';
import { qaeRun } from './quantum/qae.js';
import { qaoaRun } from './quantum/qaoa.js';
import { fanOf } from './risk/portfolio.js';
import { cleanMan } from './ui/actions.js';
import { link } from './ui/components.js';
import { timeTicks } from './ui/plot.js';

// ====================================================================
// UJI DIRI — hitungan diperiksa dengan data buatan; sumber data diperiksa dari jaringan pengguna sendiri.
// ====================================================================
export function selfTestPure() {
    const out = [], t = (name, ok) => out.push({ name, ok: !!ok }), now = Date.UTC(2026, 11, 3), W = 7 * DAY;
    const mkS = (vals, end) => histOf(vals.map((v, i) => ({ t: end - (vals.length - 1 - i) * W, h: v, l: v, c: v })));
    t('Tulisan angka: persen nol tanpa tanda, minus sungguhan, koma desimal', pct(-0.00001, 1) === '0,0%' && pct(-0.123, 1) === '−12,3%' && pct(0.5, 0) === '+50%');
    t('Tulisan uang: titik ribuan dan satuan besar', usd(1234.4) === 'US$1.234' && usd(0.5) === 'US$0,5000' && big(42.9e9) === 'US$42,9 miliar' && rp(1235593) === 'Rp1.235.593' && usd(NaN) === '–');
    const vals = []; for (let i = 0; i < 330; i++) vals.push(i < 100 ? 1 + i : i < 160 ? 100 - (i - 100) * 1.58 : 5.2 + (i - 160) * 0.09);
    const h = mkS(vals, now);
    t('Riwayat harga: puncak, penurunan dari puncak, dan penurunan terdalam', h.ath === 100 && Math.abs(h.dd - (h.px / 100 - 1)) < 1e-9 && h.maxDD < -0.94 && h.maxDD > -0.96 && h.n === 330 && fin(h.r52));
    t('Harga pada tanggal tertentu diambil dari candle terakhir sebelum tanggal itu', pxAt(h, h.ks[10][0] + DAY) === h.ks[10][1] && pxAt(h, h.first - DAY) === null);
    const good = { sym: 'AAA', name: 'A', type: 'rantai', ll: ['aaa'], chain: 'AAA', etf: true, accr: 2, since: 2019 };
    const mk = { price: 20, cap: 8e9, rank: 20, fdv: 9e9, vol: 3e8, circ: 9e8, total: 1e9, max: 1e9, ath: 100 };
    const D = (o) => Object.assign({ mk, hist: h, fees: { f30: 20e6, f1y: 200e6, r30: 8e6, r1y: 90e6, fEst: false, names: ['AAA'] }, stab: { now: 5e9, yoy: 0.3 }, gh: { n: 40 }, man: { pakd: 'ada', unlock: 4 }, btc: mkS(vals.map((v) => v * 2), now), now }, o || {});
    const A = assess(good, D());
    const vcOf = (cc, dd) => valueCase(cc, dd, assess(cc, dd)), vcG = valueCase(good, D(), A), vc0 = vcOf(Object.assign({}, good, { accr: 0 }), D());
    t('Rantai nilai: koin sehat punya alasan naik dan tanda patah; tidak ada mata rantai putus', vcG.links.length === 5 && vcG.alasan.length >= 4 && vcG.patah.length >= 4 && vcG.v.k !== 'putus' && vcG.v.k !== 'buta');
    t('Rantai nilai: pendapatan yang tidak sampai ke pemegang memutus seluruh alasan', vc0.v.k === 'putus' && vc0.links.find((l) => l.k === 'sampai').st === 'putus' && vc0.syarat.length >= 1);
    t('Rantai nilai: data yang kosong tidak dianggap tersambung', vcOf(good, D({ fees: { none: true }, stab: null })).v.k === 'buta');
    t('Koin sehat lolos saringan dan semua kriteria dinilai', A.status === 'lolos' && A.surv.max === 50 && A.up.max === 50 && A.surv.got > 30 && A.surv.got <= 50 && A.up.got <= 50);
    t('Saringan: umur di bawah 2 tahun menggugurkan', assess(Object.assign({}, good, { since: 2026 }), D({ hist: mkS(vals.slice(-40), now) })).status === 'gugur');
    t('Saringan: beredar di bawah 30% menggugurkan', assess(good, D({ mk: Object.assign({}, mk, { circ: 2e8 }) })).status === 'gugur');
    t('Saringan: volume di bawah US$1 juta menggugurkan', assess(good, D({ mk: Object.assign({}, mk, { vol: 5e5 }) })).status === 'gugur');
    t('Saringan: unlock di atas 15% menggugurkan; tidak ada di pedagang berizin juga', assess(good, D({ man: { pakd: 'ada', unlock: 22 } })).status === 'gugur' && assess(good, D({ man: { pakd: 'tidak' } })).status === 'gugur');
    const jatuh = assess(good, D({ mk: Object.assign({}, mk, { price: 8 }) })).up, ket = A.up.items.filter((x) => x.info);
    t('Ruang naik v2.3: jatuh 90% dari puncak = 0 dari 15; momentum dan stablecoin hanya keterangan, tidak masuk pembagi', A.up.items.find((x) => x.k === 'utuh').pts === 15 && jatuh.items.find((x) => x.k === 'utuh').pts === 0 && jatuh.max === 50 && ket.length === 2 && ket.every((x) => x.pts === null && x.max === 0) && A.up.full === 50);
    const B = assess(good, D({ fees: { none: true }, stab: null, gh: null, man: {} }));
    t('Data yang tidak tersedia tidak dinilai (bukan dianggap nol) dan memunculkan peringatan', B.status === 'lolos' && B.surv.max === 25 && B.up.items.find((x) => x.k === 'val').pts === null && B.flags.some((f) => f.lv === 'a' && /fee/.test(f.t)) && B.flags.some((f) => /OJK/.test(f.t)));
    const tepi = (price) => assess(good, D({ mk: Object.assign({}, mk, { price }) })).up.items.find((x) => x.k === 'utuh');
    t('Dekat batas 90%: dicatat bahwa 15 poin bisa berbalik; jauh dari batas tidak dicatat', /bisa berbalik/.test(tepi(mk.ath * 0.105).val) && tepi(mk.ath * 0.105).pts === 15 && /bisa berbalik/.test(tepi(mk.ath * 0.095).val) && tepi(mk.ath * 0.095).pts === 0 && !/bisa berbalik/.test(tepi(mk.ath * 0.5).val));
    const U = assess({ sym: 'BTC', name: 'B', type: 'uang', ll: ['bitcoin'], etf: true, since: 2010 }, D());
    t('Alat bayar: kriteria pendapatan tidak diberlakukan', U.up.items.find((x) => x.k === 'accr').pts === null && U.up.items.find((x) => x.k === 'val').pts === null && U.up.items.find((x) => x.k === 'utuh').pts === 15);
    const list = [{ name: 'AAA', category: 'Chain', total30d: 10, total1y: 100 }, { name: 'AAA', category: 'Dexs', total30d: 99, total1y: 999 }, { name: 'Bbb V3', parentProtocol: 'parent#bbb', total30d: 5, total1y: 50 }, { name: 'Bbb V2', parentProtocol: 'parent#bbb', total30d: 1 }];
    const s1 = llamaSum(list, good), s2 = llamaSum(list, { type: 'aplikasi', ll: ['bbb'] }), s3 = llamaSum(list, { type: 'aplikasi', ll: ['zzz'] });
    t('Fee DefiLlama: jaringan dicocokkan ke baris jaringan, aplikasi ke induknya', s1 && s1.y1 === 100 && s1.n === 1 && s2 && s2.d30 === 6 && s2.y1 === 50 && s2.n === 2 && s3 === null);
    const dup = llamaSum([{ name: 'Ccc', slug: 'ccc', total30d: 100, total1y: 1000 }, { name: 'Ccc Perps', parentProtocol: 'parent#ccc', total30d: 60, total1y: 600 }, { name: 'Ccc Spot', parentProtocol: 'parent#ccc', total30d: 40, total1y: 400 }], { type: 'aplikasi', ll: ['ccc'] });
    t('Fee DefiLlama: baris induk dan anak-anaknya tidak dihitung dua kali', dup && dup.y1 === 1000 && dup.n === 2);
    const od = llamaSum([{ name: 'Ondo Yield Assets', parentProtocol: 'parent#ondo-finance', total30d: 7, total1y: 70 }, { name: 'OP Mainnet', category: 'Chain', protocolType: 'chain', total30d: 1, total1y: 9 }], { type: 'aplikasi', ll: ['ondo finance'] });
    t('Fee DefiLlama: nama dicocokkan tanpa spasi dan tanda hubung', od && od.y1 === 70 && llamaSum([{ name: 'OP Mainnet', category: 'Chain', protocolType: 'chain', total30d: 1, total1y: 9 }], { type: 'rantai', ll: ['op mainnet'] }).y1 === 9);
    const feeOf = (f30, f1y) => assess(good, D({ fees: { f30, f1y, r30: 0, r1y: 1, fEst: false, names: ['x'] } })).surv.items.find((x) => x.k === 'fee');
    t('Fee kecil yang sedang naik tidak mendapat poin arah penuh: arah dibatasi poin besaran', feeOf(2000, 6000).pts === 2 && /masih kecil/.test(feeOf(2000, 6000).val) && feeOf(40e6, 400e6).pts === 15 && !/masih kecil/.test(feeOf(40e6, 400e6).val) && feeOf(1e6, 10e6).pts === 4 && feeOf(5e6, 200e6).pts === 6 + 1);
    const Z = assess(good, D({ fees: { f30: 7e6, f1y: 70e6, r30: 0, r1y: 0, fEst: false, rEst: false, names: ['x'] } })).up.items.find((x) => x.k === 'val');
    t('Pendapatan protokol nol tidak diganti fee: nilainya nol dan ditulis terang', Z.pts === 0 && /pendapatan protokol setahun nol/.test(Z.val));
    const old = mkS(vals, now - 60 * DAY), O = assess(good, D({ hist: old }));
    t('Riwayat harga yang berhenti lama ditandai basi dan tidak dipakai membandingkan dengan Bitcoin', O.flags.some((f) => /sudah basi/.test(f.t)) && O.up.items.find((x) => x.k === 'mom').val === 'tidak tersedia');
    t('CoinPaprika (tanpa suplai beredar): dihitung dari nilai pasar ÷ harga; batas suplai 0 = tidak ada', (() => { const m = mkFromCp({ rank: 7, total_supply: 638e6, max_supply: 0, quotes: { USD: { price: 66.9, market_cap: 39.65e9, volume_24h: 2.2e9, ath_price: 294.2, ath_date: '2025-01-19T11:17:03Z' } } }); return Math.abs(m.circ - 39.65e9 / 66.9) < 1 && m.max === null && Math.abs(floatOf(m) - 39.65e9 / 66.9 / 638e6) < 1e-9 && m.athT > 0; })());
    const st = stabTrend([{ t: now - 400 * DAY, v: 80 }, { t: now - 366 * DAY, v: 100 }, { t: now - 31 * DAY, v: 130 }, { t: now, v: 120 }]);
    t('Stablecoin: perubahan setahun dan sebulan', Math.abs(st.yoy - 0.2) < 1e-9 && Math.abs(st.m30 - (120 / 130 - 1)) < 1e-9);
    const src = [{ u: 'https://contoh.org/a' }, { u: 'https://contoh.org/b' }], J = (o) => Object.assign({ ringkasan: 'Ringkasan yang cukup panjang.', fakta: [{ isi: 'Fakta satu [S1]', sumber: [1], tanggal: '2026-11-01' }, { isi: 'Fakta dua', sumber: [9] }, { isi: 'Fakta tiga', sumber: [] }, { isi: 'Fakta empat', sumber: [2] }], analisis: ['a'], rumor: [{ isi: 'r', asal: 'X' }], tidak_terverifikasi: [],
        skenario: { buruk: { peluang: 50, uraian: 'x' }, dasar: { peluang: 35, uraian: 'y' }, baik: { peluang: 15, uraian: 'z' } }, ramalan: { naik12Bulan: 40, kalahkanBitcoin12Bulan: 150, masih100Besar3Tahun: 70 }, syarat_gugur: ['k'], andai_gagal: 'g', usulan: { etfSpotAS: 'ya', unlock12BulanPersen: 250, nilaiKeToken: 7, sumber: [1, 44] }, angka: { hargaUsd: 30, nilaiPasarUsd: 8e9 } }, o || {});
    const v = aiCheckCoin(J(), src, 1, mk);
    t('Penjaga AI: alamat sumber diambil dari daftar pencarian menurut nomor; fakta tanpa nomor yang sah dipindah ke "tidak terverifikasi"', v && v.fakta.length === 2 && v.fakta[0].u === 'https://contoh.org/a' && v.fakta[0].isi === 'Fakta satu' && v.fakta[0].cek === true && v.fakta[1].cek === false && v.tak.length === 2 && v.sk.reduce((a, x) => a + x.p, 0) === 100);
    t('Penjaga AI: ramalan di luar 1–99 dibuang; usulan di luar batas dan nomor sumber yang tidak ada dibuang', v && v.fc === null && v.usul.etf === true && v.usul.unlock === null && v.usul.accr === null && v.usul.src.length === 1);
    t('Penjaga AI: harga yang berbeda lebih dari 10% dari data pasar ditandai', v && v.cek.length === 1 && /Harga/.test(v.cek[0]));
    const v2 = aiCheckCoin(J({ skenario: { buruk: { peluang: 80 }, dasar: { peluang: 60 }, baik: { peluang: 30 } } }), src, 1, mk);
    t('Penjaga AI: peluang yang tidak berjumlah 100 tidak ditampilkan; jawaban tanpa ringkasan ditolak', v2 && v2.sk === null && aiCheckCoin({ fakta: [] }, src, 1, mk) === null && aiCheckCoin(jsonOf('maaf, saya tidak bisa'), src, 1, mk) === null);
    const cd = aiCheckCand({ kandidat: [{ simbol: 'BTC', nama: 'x' }, { simbol: 'new coin!', nama: 'y' }, { simbol: 'ZZTEST9', nama: 'Injective', idCoinGecko: 'injective-protocol', jenis: 'rantai', alasan: 'a', risiko: 'r', sumber: [1] }] }, src, 1);
    t('Penjaga AI: kandidat yang sudah ada atau bersimbol tidak sah dibuang', cd && cd.list.length === 1 && cd.list[0].sym === 'ZZTEST9' && cd.list[0].cek === true);
    // ---- korelasi (i2) ----
    const W0 = Math.round(Date.UTC(2020, 0, 6) / WEEK), mkKs = (rets) => { const ser = [[W0 * WEEK, 100]]; rets.forEach((r, i) => ser.push([(W0 + i + 1) * WEEK, ser[i][1] * Math.exp(r)])); return ser; };
    let seed = 12345; const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648 - 0.5; };
    const rx = Array.from({ length: 160 }, () => rnd() * 0.1), ry2 = rx.map((r) => 2 * r), rneg = rx.map((r) => -r), rind = Array.from({ length: 160 }, () => rnd() * 0.1);
    const kx = mkKs(rx), c2 = corrOf(kx, mkKs(ry2), 104, 0), cn = corrOf(kx, mkKs(rneg), 52, 0);
    t('Korelasi: deret yang selalu bergerak 2× pembandingnya → korelasi 1, beta 2; yang selalu berlawanan → −1', c2 && Math.abs(c2.r - 1) < 1e-9 && Math.abs(c2.beta - 2) < 1e-9 && c2.n === 104 && cn && Math.abs(cn.r + 1) < 1e-9);
    const up1 = mkKs(rx.map((r) => r + 0.02)), up2 = mkKs(rind.map((r) => r + 0.02)), lv = pearson(up1.map((k) => k[1]), up2.map((k) => k[1])), rr = corrOf(up1, up2, 156, 0);
    t('Jebakan korelasi semu: dua deret yang sama-sama naik tampak berkorelasi tinggi pada TINGKAT harga, padahal imbal hasilnya tidak berkaitan', lv && lv.r > 0.85 && rr && Math.abs(rr.r) < 0.25 && rr.zero === true, lv && rr ? lv.r.toFixed(2) + ' vs ' + rr.r.toFixed(2) : '');
    const fz = fisher(0.5, 52);
    t('Selang 95% (Fisher z): korelasi 0,50 dari 52 minggu = 0,26 sampai 0,68', fz && Math.abs(fz.lo - 0.263) < 0.005 && Math.abs(fz.hi - 0.681) < 0.005 && fz.p < 0.001 && Math.abs(normCdf(1.96) - 0.975) < 1e-4);
    t('Korelasi tidak ditampilkan bila pasangannya kurang dari 52 minggu', corrOf(kx.slice(0, 40), mkKs(ry2).slice(0, 40), 52, 0) === null && corrOf(kx, null, 52, 0) === null);
    t('Koreksi uji-banyak (Benjamini–Hochberg, 10%): 0,001 0,04 0,03 0,5 → tiga pertama lolos', bhPass([0.001, 0.04, 0.03, 0.5], 0.10).join() === 'true,true,true,false' && bhPass([0.2, 0.3], 0.10).join() === 'false,false');
    const coin = mkKs(Array.from({ length: 60 }, () => Math.log(2) / 52)), btcK = mkKs(Array.from({ length: 60 }, () => Math.log(4) / 52));
    t('Kekayaan relatif: koin naik 2× saat Bitcoin naik 4× dalam setahun = 0,50×', Math.abs(relPerf(coin, btcK, 52) - 0.5) < 1e-9 && relPerf(coin, btcK, 156) === null);
    const dwn = downWeeks(mkKs(rx.map((r, i2) => (i2 % 20 === 0 ? -0.3 : r))), mkKs(rx.map((r, i2) => (i2 % 20 === 0 ? -0.15 : r))), 156, -0.10);
    t('Saat Bitcoin jatuh > 10%: rata-rata koin dihitung hanya pada minggu-minggu itu', dwn && dwn.n === 7 && Math.abs(dwn.btc - (Math.exp(-0.15) - 1)) < 1e-9 && Math.abs(dwn.coin - (Math.exp(-0.3) - 1)) < 1e-9);
    const vb = (r) => vsBtc({ isBtc: false, rel: r }).k;
    t('Putusan terhadap Bitcoin: unggul di semua jendela / kalah di semua / campur / riwayat pendek / patokan', vb([1.2, 1.5, 2]) === 'unggul' && vb([0.8, 0.4, 0.1]) === 'kalah' && vb([1.3, 0.6, null]) === 'campur' && vb([1.4, null, null]) === 'pendek' && vsBtc({ isBtc: true }).k === 'patokan' && vsBtc(null).k === 'data');
    const fp = fedParse({ refRates: [{ effectiveDate: '2026-09-17', type: 'EFFR', percentRate: 3.89, targetRateFrom: 3.75, targetRateTo: 4 }, { effectiveDate: '2026-09-16', type: 'EFFR', percentRate: 3.64, targetRateFrom: 3.5, targetRateTo: 3.75 }, { effectiveDate: 'x', percentRate: 'y' }] });
    t('The Fed (NY Fed): suku bunga terakhir, batas target, dan tanggal perubahan dibaca dari data harian', fp && fp.eff === 3.89 && fp.lo === 3.75 && fp.hi === 4 && fp.chg.length === 1 && fp.chg[0].from === 3.75 && fp.chg[0].to === 4 && fedParse({ refRates: [] }) === null && fedParse(null) === null);
    const dp = depthOf({ bids: [['99', '10'], ['98.5', '10'], ['90', '100']], asks: [['101', '5'], ['101.9', '5'], ['120', '100']] });
    t('Antrean beli–jual: hanya yang berada dalam ±2% dari harga tengah yang dijumlahkan', dp && dp.mid === 100 && Math.abs(dp.bid - (990 + 985)) < 1e-9 && Math.abs(dp.ask - (505 + 509.5)) < 1e-9 && dp.part === false && depthOf({ bids: [], asks: [] }) === null);
    const nowT = Date.now(), dOk = new Date(nowT - 3 * DAY).toISOString().slice(0, 10), dOld = new Date(nowT - 200 * DAY).toISOString().slice(0, 10);
    const mv = aiCheckMakro({ butir: [{ kunci: 'fed_batas_atas', angka: 4.25, teks: 'naik', per_tanggal: dOk, sumber: [1] }, { kunci: 'imbal_hasil_10_tahun', angka: 4.6, teks: '', per_tanggal: dOk, sumber: [] }, { kunci: 'indeks_dolar_dxy', angka: 104, teks: '', per_tanggal: dOld, sumber: [1] }, { kunci: 'emas_usd_per_ons', angka: 9e6, teks: '', per_tanggal: dOk, sumber: [1] }, { kunci: 'karangan', angka: 1, teks: '', per_tanggal: dOk, sumber: [1] }, { kunci: 'clarity_act', angka: 0, teks: 'Belum disahkan Senat.', per_tanggal: dOk, sumber: [2] }], tidak_ditemukan: [] }, [{ u: 'https://www.federalreserve.gov/x' }, { u: 'https://contoh.org/b' }], 1, nowT);
    t('Penjaga fakta makro AI: tanpa sumber, tanggal terlalu lama, dan angka di luar rentang ditolak; kunci karangan dibuang; sumber resmi dibedakan', mv && mv.ok.length === 2 && mv.ok[0].k === 'fed_batas_atas' && mv.ok[0].prim === true && mv.ok[1].prim === false && mv.ok[1].cek === false && mv.tolak.length === 3 && /tidak menunjuk sumber/.test(mv.tolak[0].why) && /lebih dari/.test(mv.tolak[1].why) && /rentang wajar/.test(mv.tolak[2].why) && mv.miss.length === 5 && aiCheckMakro({}, [], 0, nowT) === null);
    const er = aiErr(Object.assign(new Error('x'), { status: 429 }), 0.1234), ec = aiErr(aiFail('cut1'), 0.2);
    t('Pesan gagal AI selalu tiga bagian: apa yang terjadi, biaya, yang bisa dilakukan', okErr(er) && /tidak ditagih/.test(er.u) && /US\$0,12/.test(er.u) && okErr(ec) && /terpotong/.test(ec.a) && /US\$0,20/.test(ec.u) && okErr(aiErr(null, 0)));
    const P = planCalc({ dana: 100e6, kripto: 3, inti: 65, bulan: 18 }, ['AAA', 'BBB', 'CCC', 'DDD', 'EEE', 'FFF']), tot = P.rows.reduce((a, r) => a + r.tot, 0);
    t('Rencana beli: jumlah semua bagian = porsi kripto; BTC 70% dari inti', Math.abs(tot - 3e6) < 1e-6 && Math.abs(P.rows[0].tot - 3e6 * 0.65 * 0.7) < 1e-6 && Math.abs(P.rows[2].bulan - (3e6 * 0.35 / 6 / 18)) < 1e-6 && P.warn.length === 0);
    t('Rencana beli: peringatan bila porsi di atas 10%, keranjang kurang dari 5, atau satu koin di atas 2%', planCalc({ dana: 100e6, kripto: 30, inti: 50, bulan: 12 }, ['AAA', 'BBB']).warn.length === 3);
    const gm = growthMath(1e9, 2e11, 1e12);
    t('Pembanding kenaikan: 10× dari US$1 miliar = 5% nilai pasar Ethereum contoh', gm.length === 3 && gm[1].cap === 1e10 && Math.abs(gm[1].eth - 0.05) < 1e-12);
    const pk = pickKeys(JSON.parse('{"__proto__":{"x":1},"AAA":{"pakd":"ada","etf":"ya","unlock":999,"accr":9}}'), ['AAA']), cm = cleanMan(pk.AAA);
    t('Data tersimpan dibaca dengan hati-hati: kunci aneh dan nilai di luar batas dibuang', Object.keys(pk).length === 1 && cm.pakd === 'ada' && cm.etf === undefined && cm.unlock === undefined && cm.accr === undefined && ({}).x === undefined);
    t('Biaya AI dihitung dari pemakaian; model tak dikenal tidak diberi harga', Math.abs(aiCostOf('claude-sonnet-5-5', { input_tokens: 1e6, output_tokens: 1e5, server_tool_use: { web_search_requests: 5 } }) - 3.05) < 1e-9 && aiCostOf('model-lain', { input_tokens: 5 }) === null);
    t('Tautan: hanya http dan https yang dijadikan tautan; teks luar di-escape', safeUrl('javascript:alert(1)') === '' && safeUrl('https://a.b/c') === 'https://a.b/c' && esc('<img onerror=x>') === '&lt;img onerror=x&gt;' && link('javascript:x', 't') === 't');
    { // ---------- v1.1: presisi, sambungan riwayat, dan Lab kuantum (dalam blok sendiri supaya namanya tidak bertabrakan) ----------
    const fpv = fisher(0.9, 100);
    t('Sebaran normal presisi penuh: nilai acuan cocok sampai 12 angka, dan nilai-p yang sangat kecil tidak lagi terbaca nol', Math.abs(normCdf(Z95) - 0.975) < 1e-12 && Math.abs(erfc(0.5) - 0.4795001221869535) < 1e-14 && Math.abs(erfc(3) / 2.209049699858544e-5 - 1) < 1e-12 && Math.abs(erfc(-1) - 1.8427007929497148) < 1e-14 && fpv.p > 0 && fpv.p < 1e-40);
    const mkC = (n, bump) => Array.from({ length: n }, (_, i) => [W * (100 + i), 10 + i + (bump === i ? 0.5 : 0), 9 + i]), oldC = mkC(30), newC = mkC(33);
    oldC[29] = [oldC[29][0], 38.2, 37.1];                                  // candle terakhir simpanan masih berjalan saat disimpan: boleh berbeda
    t('Riwayat tersimpan + 12 candle terakhir = riwayat penuh; beda sekecil apa pun di candle yang sudah tutup membatalkan sambungan', JSON.stringify(histMerge(oldC, newC.slice(-12))) === JSON.stringify(newC) && histMerge(oldC, mkC(33, 27).slice(-12)) === null && histMerge(oldC, newC.slice(-2)) === null && histMerge(mkC(15), newC.slice(-12)) === null && JSON.stringify(histUnpack(histPack(newC))) === JSON.stringify(newC) && JSON.stringify(histFrom(newC)) === JSON.stringify(histOf(newC.map((k) => ({ t: k[0], h: k[1], l: k[2], c: k[2] })))));
    const qp = new Float64Array(64); qp[10] = 0.7; qp[50] = 0.3;
    const qr = qaeRun(qp, 32, rngOf(1), LAB.SHOTS, LAB.MS), th0 = Math.asin(Math.sqrt(0.3));
    t('Lab: putaran Grover di vektor keadaan = sin²((2m+1)θ); taksiran amplitudo dekat nilai pasti; 7 qubit', qr.pg.every((pv, k) => Math.abs(pv - Math.pow(Math.sin((2 * LAB.MS[k] + 1) * th0), 2)) < 1e-12) && Math.abs(qr.a - 0.3) < 0.03 && qr.qubits === 7 && qr.queries === LAB.SHOTS * 68);
    const lb = labBins(new Float64Array([-0.3, -0.1, 0.2, 0.4, 0.05, -0.02, 0.6, -0.7]), 6);
    let lbUp = 0; for (let i = lb.kneg; i < 64; i++) lbUp += lb.p[i];
    t('Lab: memasukkan sebaran ke 64 kotak tidak mengubah peluang "di atas nol"; benih sama memberi hasil sama', lb.exact === 0.5 && Math.abs(lbUp - 0.5) < 1e-12 && rngOf(7)() === rngOf(7)() && labSims([0.01, -0.02, 0.03, 0.01, 0, 0.02], 52, 4, 8, rngOf(3)).join() === labSims([0.01, -0.02, 0.03, 0.01, 0, 0.02], 52, 4, 8, rngOf(3)).join());
    const qs = [0.9, 0.2, 0.8, 0.3, 0.7, 0.1], qrho = qs.map((_, i) => qs.map((__, j) => (i === j ? 0 : (i + j) % 2 ? 0.2 : 0.9))), qa = qaoaRun(qs, qrho, 2);
    let bfv = Infinity, bf = ''; for (let a = 0; a < 6; a++) for (let b = a + 1; b < 6; b++) { const cv = qrho[a][b] - (qs[a] + qs[b]) / 2; if (cv < bfv) { bfv = cv; bf = a + ',' + b; } }
    t('Lab: QAOA — jawaban hitung-semua sama dengan hitung ulang terpisah; jumlah koin terpilih selalu tepat; peluang jawaban terbaik di atas tebakan rata', qa.exact.join() === bf && Math.abs(qa.pFeas - 1) < 1e-9 && qa.nFeas === 15 && qa.pOpt > qa.pUniform);
    const fk = (f) => labScore(Array.from({ length: 80 }, (_, i) => ({ sym: 'X', t: i, y: i % 2, p0: 0.5, p1: f(i), p2: f(i), mc: 0.5 })));
    t('Lab: putusan — ramalan sempurna menang; ramalan yang sama dengan angka dasar kalah; di bawah 60 ramalan tidak diputus', fk((i) => i % 2).k === 'menang' && fk(() => 0.5).k === 'kalah' && labScore([{ sym: 'X', t: 1, y: 1, p0: 0.5, p1: 1, p2: 1, mc: 1 }]).k === 'kurang');
    }
    // --- v2.3.3: temuan dari QC dengan data nyata 17 Des 2026 ---
    const RK = []; for (let i = 0; i < 60; i++) RK.push([i < 3 || i >= 57 ? -0.10 : 0.012 + 0.03 * Math.sin(i * 1.7)]);
    const kz = fanOf(RK, [1], 11, true), kzMed = kz.q[kz.q.length - 1][2];
    t('Kipas tanpa arah: nilai tengah tetap di nilai awal walau kedua ujung jendela sedang turun (blok melingkar)', Math.abs(kzMed - 1) < 0.08 && kz.pLoss > 0.42 && kz.pLoss < 0.58);
    const wkS = (n, t0, p0, p1) => Array.from({ length: n }, (_, i) => [t0 + i * W, (p0 + (p1 - p0) * i / (n - 1)) * 1.05, p0 + (p1 - p0) * i / (n - 1)]);
    const tBaru = Date.UTC(2026, 5, 29), lamaS = wkS(98, tBaru - 97 * W, 6.2, 1.6), baruS = wkS(23, tBaru, 1.78, 0.8), sbg = histStitch(lamaS, baruS);
    t('Pasangan berganti nama (TON → GRAM): riwayat lama disambung, minggu peralihan tidak dobel; harga yang tidak bersambung atau berjeda lama ditolak',
        sbg.length === 97 + 23 && sbg[96][0] === tBaru - W && sbg[97][0] === tBaru && sbg[97][2] === 1.78 && sbg.every((k, i) => !i || k[0] > sbg[i - 1][0])
        && histStitch(wkS(98, tBaru - 97 * W, 900, 1800), baruS) === baruS && histStitch(wkS(98, tBaru - 120 * W, 6.2, 1.6), baruS) === baruS && histStitch([], baruS) === baruS && histStitch(null, baruS) === baruS);
    const jamS = Array.from({ length: 60 }, (_, i) => ({ t: Date.UTC(2026, 11, 14, 5) + i * 36e5 })), tq = timeTicks(jamS, 0, 59, 10 * 36e5, () => -420), tqI = timeTicks(jamS, 0, 59, 36e5, () => -330);
    t('Sumbu waktu grafik: langkah bulat menurut jam perangkat (12 jam di WIB = 00:00 dan 12:00), tanggal di candle pertama tiap hari; zona setengah jam tetap bertanda',
        tq.length === 4 && tq.every((k) => new Date(jamS[k.i].t + 7 * 36e5).getUTCHours() % 12 === 0) && tq.filter((k) => k.day).length === 2 && tq.filter((k) => k.day).every((k) => new Date(jamS[k.i].t + 7 * 36e5).getUTCHours() === 0) && tqI.length === 59);
    t('Catatan The Fed: sesudah rapat berikutnya lewat, catatan ditandai belum memuat hasilnya', fedNoteLate(FED_NOTE.next - 1) === '' && /belum tercatat/.test(fedNoteLate(FED_NOTE.next + 1)) && FED_NOTE.hi - FED_NOTE.lo === 0.25);
    // --- v2.4: pembanding mapan dan grafik banding ---
    const ksOf = (a) => a.map((c, i) => [i * W, c]), dua = ksOf([100, 25, 120, 30, 150, 140]), satu = ksOf([100, 25, 120, 40, 90]);
    t('Pembanding mapan: "pulih" hanya dihitung bila jatuh ≥ 70% lalu mencetak puncak baru', recoveries(dua) === 2 && recoveries(satu) === 1 && recoveries(ksOf([100, 40, 130])) === 0 && recoveries([]) === 0);
    const naikTurun = (amp) => { const a = [100]; for (let i = 1; i < 140; i++) a.push(a[i - 1] * Math.exp(amp * (i % 2 ? 1 : -1) + (i === 5 || i === 15 ? -1.4 : i === 6 || i === 16 ? 1.6 : 0))); return { ks: ksOf(a) }; };
    const hB = naikTurun(0.03), mkB = { rank: 1, vol: 3e10, price: 40, ath: 100 }, cB = benchCheck(mkB, hB, hB), cRibut = benchCheck({ rank: 30, vol: 1e8, price: 5, ath: 100 }, naikTurun(0.09), hB), cButa = benchCheck(null, null, hB);
    t('Pembanding mapan: rapor empat kriteria; data yang tidak ada tidak dihitung lolos', cB.n === 4 && cRibut.n === 1 && cRibut.rows.find((r) => r.k === 'pulih').ok === true && cRibut.rows.find((r) => r.k === 'tenang').ok === false && cButa.n === 0 && cButa.known === 0);
    const dB = { BTC: { mk: mkB, hist: hB }, ETH: { mk: { rank: 2, vol: 1e10, price: 5, ath: 100 }, hist: naikTurun(0.09) }, AAA: { mk: { rank: 4, vol: 9e8, price: 40, ath: 100 }, hist: naikTurun(0.03) }, BBB: { mk: { rank: 40, vol: 1e7, price: 5, ath: 100 }, hist: naikTurun(0.09) }, CCC: { mk: mkB, hist: { none: true } } };
    const lB = benchList([{ sym: 'CCC' }, { sym: 'BBB' }, { sym: 'AAA' }, { sym: 'ETH' }, { sym: 'BTC' }], (x) => dB[x]);
    t('Pembanding mapan: BTC dan ETH selalu tampil sebagai patokan; koin lain hanya bila lolos ' + BENCH.PASS + ' dari 4; koin tanpa riwayat tidak ikut', lB.map((b) => b.sym).join() === 'BTC,ETH,AAA' && lB[1].fixed && lB[1].chk.n < BENCH.PASS && !lB[2].fixed);
    const rA = [{ t: 1, c: 10 }, { t: 2, c: 11 }, { t: 3, c: 12 }, { t: 4, c: 9 }], al = alignCloses(rA, [{ t: 2, c: 100 }, { t: 3, c: 100 }, { t: 4, c: 50 }]), chg = cmpChange(rA.map((r) => r.c), al, 1, 3);
    const sxB = [], syB = [], rrB = rngOf(8); let pxB = 100, pyB = 50; for (let i = 0; i < 400; i++) { const e = (rrB() - 0.5) * 0.04; pxB *= Math.exp(e); pyB *= Math.exp(1.5 * e + (rrB() - 0.5) * 0.004); sxB.push(pxB); syB.push(pyB); } const ks2 = cmpStats(syB, sxB);
    t('Grafik banding: candle diselaraskan menurut waktu, "diukur dalam pembanding" = (1 + a) / (1 + b) − 1, beta dan korelasi dikenali', al[0] === null && al[1] === 100 && Math.abs(chg.a - (9 / 11 - 1)) < 1e-12 && Math.abs(chg.b + 0.5) < 1e-12 && Math.abs(chg.rel - ((9 / 11) / 0.5 - 1)) < 1e-12 && cmpChange([1, 2], [null, 2], 0, 1) === null && Math.abs(ks2.beta - 1.5) < 0.03 && ks2.corr > 0.98 && Math.abs(ks2.volRatio - 1.5) < 0.05 && cmpStats([1, 2, 3], [1, 2, 3]) === null);
    return out;
}
const PROBES = [
    ['Data pasar • CoinGecko', CFG.CG + '/ping'], ['Data pasar cadangan • CoinPaprika', CFG.CP + '/global'], ['Riwayat harga • Binance (cermin)', CFG.BINANCE[0] + '/api/v3/ping'], ['Riwayat harga • Binance', CFG.BINANCE[1] + '/api/v3/ping'],
    ['Fee • DefiLlama', CFG.LLAMA + '/overview/fees?excludeTotalDataChart=true&excludeTotalDataChartBreakdown=true&dataType=dailyFees'], ['Stablecoin • DefiLlama', CFG.STABLE + '/stablecoinchains'],
    ['Kurs • open.er-api.com', CFG.FX], ['Pengembang • GitHub', CFG.GH + '/rate_limit'],
    ['Suku bunga The Fed • NY Fed', CFG.NYFED + '/api/rates/unsecured/effr/last/1.json'], ['Emas dan perak • gold-api.com', CFG.GOLDAPI + '/price/XAU'], ['Emas (riwayat) • PAXG di Binance', CFG.BINANCE[0] + '/api/v3/klines?symbol=PAXGUSDT&interval=1w&limit=2']
];
export async function runSelfTest() {
    const pure = selfTestPure(), okN = pure.filter((r) => r.ok).length, row = (ok, t) => '<div><span class="' + (ok ? 'up' : 'dn') + '">' + (ok ? '✓' : '✕') + '</span> ' + esc(t) + '</div>';
    const html = '<p class="b">' + okN + ' dari ' + pure.length + ' uji hitungan lulus</p>' + pure.map((r) => row(r.ok, r.name)).join('') + '<p class="b mt8">Jangkauan sumber data dari jaringan Anda</p>';
    setHtml('test', html + '<p class="mute">Memeriksa…</p>');
    const res = await Promise.all(PROBES.map((p) => getJson(p[1], 12000).then(() => ({ ok: true, t: p[0] }), (e) => ({ ok: false, t: p[0] + ': ' + errTxt(e) }))));
    setHtml('test', html + res.map((r) => row(r.ok, r.t)).join('') + '<p class="mute mt4">AI tidak diuji di sini. Untuk mengetes kunci AI tanpa biaya, buka tombol AI di kanan atas lalu tekan "Tes sambungan".</p>');
}
