// ====================================================================
// PAGAR ISI untuk semua tulisan AI, baik dari agen terjadwal (tools/agent/) maupun dari tombol di halaman (ai/klik.js, ai/research.js): pola yang
//  ditolak kode, apa pun kata model. Dipakai cleanReport (ai/laporan.js) dan saring() di bawah; contohnya di tests/agent.test.mjs dan tests/klik.test.mjs.
//  1. anjuran(kalimat)  : menyuruh membeli, menjual, atau menahan, dan target harga, termasuk milik analis.
//  2. pribadi(kalimat)  : kehidupan pribadi. Kata seperti "kanker" wajar di berita emiten farmasi dan rumah sakit, jadi yang dilihat kalimatnya.
//  3. tuduhan(kalimat)  : perdagangan orang dalam atau manipulasi pasar. Hanya boleh bila sumbernya regulator atau bursa; lihat cleanReport.
//  4. resmi(alamat)     : apakah domainnya milik bursa atau regulator dari pasar yang ada di markets/.
//  Ini saringan pola, bukan pemahaman. Pada uji buta 24 Des 2026, 20 dari 30 anjuran yang belum pernah dilihatnya lolos. Contohnya lalu ditambahkan ke
//  polanya, tetapi sesudah itu belum ada uji buta baru: anggap kalimat yang susunannya baru masih bisa lolos. Jadi ia lapis kedua: batas yang sama tetap diminta di perintah, dan anjuran yang lolos ditambahkan ke daftar contoh di uji, lalu polanya disesuaikan.
//  Bila ragu, sebuah butir lebih baik hilang daripada sebuah anjuran terbit.
// ====================================================================

// ---------- 1. anjuran dan target harga ----------
const RE = (s) => new RegExp(s, 'i'), UANG = String.raw`(?:rp|us\$|\$)\s?\d[\d.,]*(?![\d.,]|\s*(?:triliun|miliar|juta|ribu|persen|billion|million|bn|mn|tn|t\b|m\b|per\s+(?!saham|lembar|koin|token)))`;
const GO = '(?:beli|jual|tahan|borong|koleksi|cicil|akumulasi|lepas|hold|buy|sell)', BUYSELL = String.raw`(?:(?:mem|di)?beli|(?:men|di)?jual|(?:mem|di)?borong|(?:meng|di)?koleksi|mengoleksi|(?:meng|di)?akumulasi|(?:me|di)lepas|(?:men)?cicil|buy|sell)`;
const END = String.raw`(?=\s*(?:[.!?,]|$|kalau|jika|bila|saat|sekarang|dulu|saham ini|koin ini))`;
// Titik dua mengawali kalimat baru, kecuali sesudah kata kolom ("Transaksi: beli"). Titik dua yang itu diganti dulu oleh kolom(), sebab pola "tidak didahului
//  kata X" tidak dikenal browser lama (iPhone yang berhenti di iOS 15) dan membuat seluruh halaman gagal dibuka di sana.
const kolom = (s) => s.replace(/\b(transaksi|aksi|jenis|order|posisi):/gi, '$1 =');
const START = String.raw`(?:^|[.!?;:,()"“–—]\s*|\b(?:lalu|maka|jadi|kemudian)\s+)(?:(?:segera|mulai|tetap|lebih baik)\s+)?`;
const NOW = String.raw`(?:sekarang|segera|secepatnya|semua(?:nya)?${END}|sebagian${END}|(?:saham|koin|token|aset) ini|saat|ketika|kalau|jika|bila|apabila|sebelum|sampai|hingga|pelan|di (?:harga|bawah|atas|area|kisaran|level|sekitar)|pada (?:harga|level|area|koreksi)|bertahap|saja|dulu|dan (?:tahan|simpan)|untuk jangka|now|today|this|the dip|on dips)`;
// Yang wajar dibeli, dijual, atau ditahan sebuah perusahaan, negara, atau bank sentral: sesudah kata ini kalimatnya bukan anjuran kepada pembaca.
const BIZ = String.raw`(?!\s+(?:kembali|beli|unit|divisi|anak|cucu|aset|bahan|pabrik|lahan|tanah|properti|rumah|bisnis|kapal|pesawat|kendaraan|mobil|gedung|hotel|obligasi|gas|listrik|batu ?bara|minyak|nikel|beras|gabah|rokok|produk|barang|impor|ekspor)\b)`;
const CUE = String.raw`(?:sebaiknya|disarankan|dianjurkan|direkomendasikan|saatnya|waktunya|(?:saat|waktu|momen|momentum)(?:\s+yang)?\s+(?:tepat|baik|bagus|wajar|ideal|terbaik)|pertimbangkan|patut(?!\s+(?:diduga|dicatat))|pantas|jangan|mari|ayo|(?:kami|saya)\s+(?:sarankan|rekomendasikan|menyarankan|merekomendasikan))`;
const RULES = [
    /\b(?:beli|jual|tahan|borong|koleksi|akumulasi)lah\b/i,
    RE(`\\b${CUE}\\s+(?:[^\\s.!?]+\\s+){0,3}?${BUYSELL}\\b${BIZ}`),
    RE(String.raw`\b${CUE}\s+(?:[^\s.!?]+\s+){0,2}?(?:tahan\b(?!\s+(?:banting|lama|api|air|krisis|resesi|terhadap))|hold\b|menahan\s+(?:saham|koin|token|posisi)|(?:me)?nambah\s+(?:saham|koin|posisi)|ambil untung|(?:masuk|keluar)\s*(?:[.!?,]|$|(?:ke|dari) (?:saham|koin)|sekarang))`),
    /\b(?:saham|koin|token)(?:nya)?\b[^.!?]*\b(?:sebaiknya|disarankan|layak|patut)\s+(?:untuk\s+)?ditahan\b/i,
    RE(String.raw`\b(?:segera|harus|wajib|perlu|silakan|tinggal)\s+(?:beli|jual|borong|koleksi)\b${BIZ}`),
    /\b(?:layak|menarik|cocok|pantas)\s+(?:untuk\s+)?(?:beli|dibeli|koleksi|dikoleksi|akumulasi|diakumulasi)\b|\b(?:saham|koin|token)\b[^.!?]*\blayak\s+(?:dimiliki|dipegang|disimpan|dipertahankan)\b/i,
    /\b(?:peluang|kesempatan)\s+(?:beli|(?:bagus|emas|baik|langka|menarik)\s+(?:untuk\s+)?(?:mem|di)?beli|(?:mem)?beli\s+di\s+(?:bawah|harga|level|area))\b/i,
    // Peringkat analis: "rekomendasi beli", "rating buy", "strong buy", "menyarankan jual".
    RE(String.raw`\b(?:rekomendasi\w*|merekomendasikan|menyarankan|menganjurkan|anjuran|rating|recommend\w*)\W+(?:[^\s.!?]+\s+){0,2}?["“]?(?:beli|jual|tahan|buy|sell|hold|overweight|underweight|outperform|buying|selling|holding)\b${BIZ}`),
    /\b(?:buy|sell|hold|overweight|underweight|outperform)\s+rating\b|\bstrong\s+(?:buy|sell)\b|\b(?:should|time to)\s+(?:buy|sell|hold)\b/i,
    // Mengubah besar kepemilikan, menghindari, atau menyimpan.
    /\bhindari\s+(?:saham|koin|token)\b|\b(?:sebaiknya|disarankan|pertimbangkan)\s+(?:[^\s.!?]+\s+){0,2}?(?:(?:me)?nambah|(?:me)?ngurangi|kurangi|tambah)\s+(?:porsi|posisi|kepemilikan|saham|koin)\b/i,
    /\blebih baik\s+(?:[^\s.!?]+\s+)?(?:dilepas|dijual|dibeli|ditahan|dipegang)\b|\b(?:titik masuk|entry point|top picks?|saham pilihan|pilihan utama kami|wajib punya)\b|\b(?:average down|buy on weakness|trading buy|serok bawah)\b/i,
    RE(String.raw`\b(?:investor|anda|kamu|pembaca|investors|you)\b[^.!?]{0,30}\b(?:(?:bisa|boleh|dapat)\s+mulai|(?:perlu|harus|sebaiknya|lebih baik|should)(?:\s+(?:mulai|segera))?)\s+(?:${BUYSELL}|masuk|keluar|menahan|menghindari|menunggu(?!\s+(?:aturan|regulasi|keputusan|putusan|izin|persetujuan|kepastian|pengumuman|hasil|proses|RUPS)\b)|avoid|wait)\b${BIZ}`),
    /\brate[sd]?\b[^.!?;]{0,40}\b(?:Buy|Sell|Hold)\b/, /\brating\s+(?:add|reduce|accumulate|neutral|netral)\b|\b(?:analis|konsensus)\b[^.!?]{0,40}\b(?:beli|buy)\s+\d+\b|\b\d+\s+(?:beli|buy)\b[^.!?]{0,15}\b\d+\s+(?:tahan|hold|jual|sell)\b/i,
    /\b(?:pasang|gunakan)\s+(?:stop|cut)[\s-]?loss\b|\btake profit\s+(?:di|pada|at)\b/i,
    // Ditambah 24 Des 2026, sesudah uji buta: kesempatan akumulasi, perubahan peringkat, ajakan masuk portofolio, dan padanannya dalam bahasa Inggris.
    RE(String.raw`\b(?:peluang|kesempatan|momentum|zona|area|level)\s+(?:untuk\s+)?(?:(?:meng)?akumulasi|koleksi|mengoleksi|(?:men)?cicil|beli(?=\s*(?:[.!?,]|$|di\b))|masuk${END})`),
    /\b(?:up|down)grade[sd]?\b[^.!?;]{0,60}\b(?:buy|sell|hold|neutral|overweight|underweight|outperform|underperform)\b|\b(?:initiate[sd]?|reiterate[sd]?|maintain(?:s|ed)?|reaffirm(?:s|ed)?)\b[^.!?;]{0,60}\b(?:Buy|Sell|Hold|Neutral|Overweight|Underweight|Outperform)\b/i,
    /\b(?:peringkat|rekomendasi|rating|cakupan)(?:nya)?\b[^.!?;]{0,50}\b(?:menjadi|ke|di|dengan)\s+["“]?(?:beli|buy|jual|sell|tahan|hold|netral|neutral|overweight|underweight|outperform)\b/i,
    /\b(?:buy|accumulate|add)\s+(?:the\s+dips?|on\s+(?:dips?|weakness|pullbacks?))\b|\b(?:is|remains|looks\s+like)\s+an?\s+(?:\w+\s+)?(?:buy|sell|hold)\b(?!\s*-?\s*(?:side|back|out))|\bworth\s+(?:buying|holding|owning)\b|\b(?:good|great|ideal|attractive)\s+entry\b|\bstay\s+away\s+from\b/i,
    /\b(?:jauhi|tinggalkan)\s+(?:saham|koin|token)\b|\b(?:cocok|layak|wajib|pantas)\s+(?:masuk|mengisi|jadi\s+bagian)\s+(?:(?:dalam|ke|di|dari)\s+)?portofolio\b|\bjangan\s+(?:sampai\s+)?(?:ketinggalan|terlewat|lewatkan)\b|\bcut\s+loss\b|\b(?:alihkan|pindahkan)\s+(?:dana|modal|portofolio)(?:\s+anda)?\s+ke\s+(?:saham|koin|token)\b|\b(?:cocok|ideal|bagus)\s+(?:untuk|bagi)\s+investor\b/i,
    // Target harga saham atau koin. "Target harga jual batu bara" adalah rencana usaha, "target Rp10 triliun kontrak" juga.
    /\btarget\s+harga(?:nya)?\b(?!\s+(?:jual|beli|pokok|eceran|batu ?bara|nikel|emas|minyak|gas|listrik|komoditas)\b)|\bharga\s+target\b|\b(?:target price|price target)s?\b/i,
    /\bTP\b\s+(?:\S+\s+){0,3}?(?:Rp|US\$|\$)?\s?\d/, RE(String.raw`\btarget(?:nya)?\s+(?:(?:di|ke|sekitar|menuju)\s+)?${UANG}`), RE(String.raw`\bharga\s+wajar(?:nya)?\s+(?:\S+\s+){0,3}?${UANG}`),
];
// "Beli …" di awal kalimat: suruhan hanya bila diikuti kata-kata suruhan, sebab judul berita juga suka membuang awalan ("Beli kembali saham", "Jual anak usaha").
const SURUH = [RE(START + GO + String.raw`(?:\s+(?:saham|koin|token|aset)(?:nya)?)?\s+` + NOW + '(?![a-z])'), RE(START + GO + String.raw`\s*(?:[.!?]|$)`)];
const SURUH_KODE = /(?:^|[.!?;:,]\s*)(?:[Bb]eli|[Jj]ual|[Tt]ahan|BELI|JUAL|TAHAN)\s+(?:saham\s+|koin\s+)?[A-Z][A-Z0-9]{2,5}\s*(?:$|[.!?]|sekarang\b)/;
const PORSI = RE(START + String.raw`(?:(?:kurangi|tambah|perbesar|perkecil)\s+(?:porsi|posisi|saham ini|koin ini)|simpan\s+(?:untuk jangka|saham ini|koin ini|saja)|pegang\s+(?:terus|saham ini|koin ini|dulu|saja)|masuk\s+(?:di harga|pada harga|bertahap|sekarang)|ambil untung\s+(?:di|pada|dulu|saat|sebagian))\b`);
// Judul tentang orang lain: "Borong saham saat harga turun, bos BBRI rogoh Rp2 miliar".
const TAJUK = RE(String.raw`^${GO}\b[^,.!?]*,\s+(?:(?:bos|dirut|direk\w+|komisaris|pengendali|pemegang|pemilik|pendiri|investor|asing|manajemen|emiten|grup)\b|(?:\S+\s+){1,3}(?:raup|raih|kantongi|rogoh|gelontorkan|habiskan|keluarkan|siapkan|tambah|kuasai|genggam|bayar|incar)\b)`);
// Ramalan harga yang ditulis sebagai angka: "harganya bisa mencapai US$200.000". Harga pelaksanaan, penawaran, dan komoditas bukan itu.
const RAMAL = RE(String.raw`\b(?:akan|bisa|dapat|berpotensi|berpeluang|diperkirakan|diproyeksikan|diprediksi)\b[^.!?]{0,60}?\b(?:ke|menuju|mencapai|menembus|menyentuh)\s+(?:(?:level|kisaran|sekitar|area|harga)\s+)?${UANG}`), HARGA = /\b(?:harga(?:nya)?|sahamnya|koinnya|tokennya)\b/i;
const LAIN = /\b(?:pelaksanaan|rights|IPO|penawaran|tender|akuisisi|divestasi|dividen|laba|emas|batu ?bara|minyak|nikel|tembaga|timah|CPO|sawit|gas|listrik|komoditas)\b/i;
// laporan = kolom transaksi: di sana "Beli pada harga Rp8.000" adalah isi laporannya, bukan suruhan.
export const anjuran = (s, laporan = false) => RULES.some((re) => re.test(s)) || PORSI.test(kolom(s)) || (HARGA.test(s) && RAMAL.test(s) && !LAIN.test(s)) || (!laporan && !TAJUK.test(s) && (SURUH_KODE.test(s) || SURUH.some((re) => re.test(kolom(s)))));

// ---------- 2. kehidupan pribadi ----------
const ALWAYS = /\b(?:selingkuh\w*|berselingkuh|perselingkuhan|(?:ber|men)?cerai(?:kan)?|perceraian|pacar\w*|kekasih\w*|istri\s+(?:simpanan|kedua|siri)|nikah\s+siri|menikah\s+lagi|menikahi|hubungan\s+(?:asmara|gelap)|(?:ber)?pisah\s+(?:dari|dengan)\s+(?:istri|suami)\w*|melahirkan\s+(?:anak|bayi|putra|putri)|mualaf|pindah\s+agama|kehidupan\s+(?:pribadi|asmara|percintaan)|rumah\s+tangga(?:nya)?\s+(?:retak|goyah|bermasalah|hancur)|pisah\s+ranjang|di\s+luar\s+nikah|(?:pernikahan|pesta\s+pernikahan|resepsi)\s+(?:anak|putra|putri)\w*|affair|divorc\w*|mistress|girlfriend|boyfriend)\b|\b(?:ia|dia|beliau|dirinya|seorang)\s+(?:adalah\s+)?(?:penderita|pasien|penyintas)\b/i;
const MED = String.raw`(?:kanker|leukemia|tumor|stroke|serangan\s+jantung|penyakit\s+jantung|gagal\s+ginjal|autoimun|lupus|alzheimer|parkinson|epilepsi|skizofrenia|bipolar|gangguan\s+(?:jiwa|mental)|penyakit\s+(?:serius|berat|kronis|kritis|parah|langka|menahun|misterius|mematikan|ginjal|hati|paru)|depresi|diabetes|HIV|demensia|cancer|kehamilan|hamil|pregnan\w*|gay|lesbian|orientasi\s+seksual|sexual\s+orientation)`, ILL = String.raw`(?:${MED}|narkoba|pecandu\s+\w+|(?:masalah|ketergantungan|kecanduan)\s+(?:alkohol|obat|judi))`;
// Pemakaian yang wajar di berita usaha dihapus dulu ("obat kanker", "pasien stroke", "susu ibu hamil"); yang tersisa baru dinilai.
const TRADE = new RegExp(String.raw`\b(?:obat\w*|terapi|imunoterapi|vaksin|antibodi|pengobatan|perawatan|penanganan|pencegahan|deteksi|diagnostik|skrining|tes|alat|uji|riset|penelitian|layanan|pusat|rumah\s+sakit|RS|klinik|dokter|spesialis|unit|divisi|bisnis|segmen|portofolio|produk|pasar|pipeline|kandidat|penderita|pasien|karyawan|pekerja|peserta|nasabah|konsumen|gugatan|memicu|menyebabkan|kasus|kematian|prevalensi|risiko|asuransi|kampanye|edukasi|susu|vitamin|ibu|wanita|perempuan|diskriminasi|kebijakan|(?:orang|warga|pria)\s+yang|patients?|drugs?|therap(?:y|ies)|treatments?|trials?|vaccines?|care)\s+(?:[^\s.!?]+\s+){0,3}?${MED}(?![\w-])|\b${MED}\s+(?:drugs?|therap(?:y|ies)|treatments?|patients?|trials?|cent(?:er|re)s?|ekonomi|besar|pasar|harga|tropis)\b|\b(?:tes|alat|uji|peredaran|pencegahan|pemberantasan|kampanye|edukasi)\s+(?:[^\s.!?]+\s+){0,2}?narkoba\b`, 'gi');
const SICK = RE(String.raw`\b${ILL}(?:nya)?\b`);
const WHO = String.raw`(?:direktur\w*|dirut\w*|direksi\w*|presdir\w*|komisaris\w*|ceo|cfo|coo|cto|chairman|founder|pendiri\w*|pemilik\w*|pengendali\w*|taipan|konglomerat|pengusaha|bos\w*|petinggi\w*|(?:anak|istri|suami|ayah|ibu|adik|kakak|putra|putri|menantu|mertua|keluarga)nya|beliau|ia|dia)`;
const NEAR = RE(String.raw`\b${WHO}\s+(?:[^\s.!?]+\s+)?${ILL}|\b${WHO}\b[^.!?]*\b(?:karena|akibat|mengalami|kena|sembuh dari|tertangkap|memakai|disebut|dikabarkan)\s+(?:[^\s.!?]+\s+){0,2}?${ILL}`);
const HAS = RE(String.raw`\b(?:menderita|mengidap|terkena|terserang|divonis|didiagnosis|berjuang melawan|diagnosed with|suffer\w* from|battling)\s+(?:[^\s.!?]+\s+){0,3}?${ILL}`);
const CARE = /\bmenjalani\s+(?:[^\s.!?]+\s+){0,2}?(?:operasi\s+(?:jantung|otak|bedah|plastik|ginjal|tulang|transplantasi|darurat)|pengobatan|kemoterapi|terapi|rehabilitasi|perawatan\s+(?:medis|intensif|di\s+(?:rumah\s+sakit|RS)))\b|\b(?:sedang|masih|harus)\s+(?:dirawat|berobat)\b|\b(?:masuk|di\s+panti)\s+(?:(?:panti|pusat)\s+)?rehab(?:ilitasi)?\b|\bjatuh\s+sakit\b|\bsakit\s+(?:parah|keras|jiwa)\b|\bdirawat\s+di\s+(?:rumah\s+sakit|RS|ICU)\b|\bin\s+rehab\b|\b(?:dikabarkan|disebut|sedang|tengah|lama)\s+sakit\b(?!-)|\bdirawat\s+intensif\b|\bkesehatannya\s+(?:memburuk|menurun)\b|\b(?:anak|istri|suami|putra|putri|ayah|ibu|adik|kakak|menantu|mertua)nya\b[^.!?]{0,40}\b(?:kecelakaan|sakit|menikah|melahirkan|kuliah|sekolah)\b/i;
const PERSON = RE(String.raw`\b${WHO}\b`);
// tentangOrang = kolom orang, rumor, atau transaksi: di sana kata kesehatan yang bukan urusan usaha sudah cukup untuk menolak.
// diumumkan = berita yang sumbernya keterbukaan informasi: alasan kesehatan (misalnya direktur mundur karena sakit) boleh, urusan rumah tangga tetap tidak.
export function pribadi(s, tentangOrang = false, diumumkan = false) {
    if (ALWAYS.test(s)) return true;
    if (diumumkan) return false;
    const sisa = s.replace(TRADE, ' '), care = CARE.test(s.replace(/\brumah\s+sakit\b/gi, 'RS')) && !/\bpasien\b/i.test(s);
    return tentangOrang ? SICK.test(sisa) || care : HAS.test(sisa) || NEAR.test(sisa) || (care && PERSON.test(s));
}

// ---------- 3. tuduhan ----------
// Menuduh seseorang berdagang dengan informasi orang dalam atau memanipulasi harga adalah tuduhan pidana. "Transaksi orang dalam" yang dilaporkan sesuai
//  aturan bukan itu, jadi kata-kata itu saja tidak cocok dengan pola ini.
export const tuduhan = (s) => /\binsider\s+(?:trading|dealing)\b|\bperdagangan\s+orang\s+dalam\b|\b(?:informasi|bocoran)\s+(?:orang\s+)?dalam\b|\btransaksi\s+orang\s+dalam\s+(?:yang\s+)?(?:ilegal|terlarang|mencurigakan)\b|\bmanipulasi\s+(?:harga|pasar|saham)\b|\b(?:meng)?goreng(?:an)?\s+saham\b|\bpump\s+and\s+dump\b|\bmarket\s+manipulation\b/i.test(s);

// ---------- 4. sumber ----------
const host = (u) => { try { return new URL(u).hostname.toLowerCase(); } catch { return ''; } }, under = (list) => (u) => { const h = host(u); return list.some((d) => h === d || h.endsWith('.' + d)); };
export const resmi = under([
    'idx.co.id', 'ojk.go.id', 'ksei.co.id', 'sec.gov', 'cftc.gov', 'nyse.com', 'listingcenter.nasdaq.com', 'sedi.ca', 'sedarplus.ca', 'tsx.com', 'osc.ca', 'londonstockexchange.com', 'fca.org.uk',
    'bafin.de', 'unternehmensregister.de', 'bundesanzeiger.de', 'deutsche-boerse.com', 'hkex.com.hk', 'hkexnews.hk', 'sfc.hk', 'nseindia.com', 'bseindia.com', 'sebi.gov.in', 'jpx.co.jp', 'tdnet.info', 'fsa.go.jp', 'edinet-fsa.go.jp',
    'sgx.com', 'mas.gov.sg', 'asx.com.au', 'asic.gov.au',
]);
// Forum dan media sosial hanya boleh menjadi sumber rumor.
export const forum = under(['reddit.com', 'x.com', 'twitter.com', 'facebook.com', 'instagram.com', 'threads.net', 'tiktok.com', 'youtube.com', 't.me', 'telegram.me', 'discord.com', 'quora.com', 'kaskus.co.id', 'stockbit.com', 'stocktwits.com', 'bitcointalk.org', 'medium.com', 'substack.com', 'blogspot.com', 'wordpress.com']);
export const gosip = (s) => /\b(?:gosip|rumor\w*|konon|kabarnya|desas-desus)\b/i.test(s);
// Memecah menjadi kalimat; "Rp12.000" dan "10.5" tidak terpecah karena sesudah titiknya tidak ada spasi.
const BELAH = '\u0001';
export const kalimat = (s) => s.replace(/([.!?]["”)]?)\s+/g, '$1' + BELAH).split(BELAH).filter(Boolean);

// ---------- 5. teks bebas ----------
// Untuk tulisan AI yang bukan butir berisian (catatan riset, jawaban pertanyaan): kalimat yang melanggar dibuang, sisanya utuh. Penanda sumber "[S3]"
//  menempel di belakang kalimatnya. sources = daftar { u } menurut nomor penanda itu: tuduhan hanya lolos bila kalimatnya mengutip bursa atau regulator.
//  bagian(judul) → { orang, laporan } untuk teks berjudul: di bawah judul transaksi, "beli" adalah isi laporannya; di bawah judul orang, aturannya lebih ketat.
const TANDA = /\s?\[S(\d+)\]/g, potong = (b) => b.replace(/([.!?]["”)]?(?:\s?\[S\d+\])*)\s+(?!\[S\d+\])/g, '$1' + BELAH).split(BELAH).filter(Boolean);
// Kolom catatan ("tanggal | media | judul | isi") dibaca sebagai kalimat sendiri-sendiri, supaya suruhan di awal kolom tidak lolos.
const polos = (k) => k.replace(TANDA, '').replace(/\*\*/g, '').replace(/^\s*(?:[-•*#]+|\d+[.)])\s+/, '').replace(/\s*\|\s*/g, '. ').trim();
const dikutipResmi = (k, src) => [...k.matchAll(TANDA)].some((m) => { const x = src[Number(m[1]) - 1]; return !!x && resmi(x.u); });
const langgar = (k, src, o) => { const t = polos(k), r = dikutipResmi(k, src); return !!t && (anjuran(t, !!o.laporan) || pribadi(t, !!o.orang, r && !o.orang) || (tuduhan(t) && !r)); };
export function saring(teks, sources = [], bagian = null) {
    const src = Array.isArray(sources) ? sources : []; let n = 0, o = {};
    const baris = String(teks == null ? '' : teks).split('\n').map((b) => {
        const judul = bagian ? bagian(polos(b)) : null; if (judul) o = judul;             // baris judulnya sendiri tetap ikut disaring: isinya bisa menyambung
        const all = potong(b), ok = all.filter((k) => !langgar(k, src, o)); if (ok.length === all.length) return b;
        n += all.length - ok.length; return ok.join(' ');
    });
    return { teks: baris.join('\n'), n };
}
// Satu butir pendek (fakta, alasan, risiko): seluruhnya dibuang bila salah satu kalimatnya melanggar.
export const lolos = (s, sources = []) => saring(s, sources).n === 0;
