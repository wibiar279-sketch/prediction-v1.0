// ====================================================================
// PAGAR ISI untuk semua tulisan AI, baik dari agen terjadwal (tools/agent/) maupun dari tombol di halaman (ai/klik.js, ai/research.js): pola yang
//  ditolak kode, apa pun kata model. Dipakai cleanReport (ai/laporan.js) dan saring() di bawah; contohnya di tests/agent.test.mjs dan tests/klik.test.mjs.
//  1. anjuran(kalimat)  : menyuruh membeli, menjual, atau menahan, dan target harga, termasuk milik analis.
//  2. pribadi(kalimat)  : kehidupan pribadi. Kata seperti "kanker" wajar di berita emiten farmasi dan rumah sakit, jadi yang dilihat kalimatnya.
//  3. tuduhan(kalimat)  : perdagangan orang dalam atau manipulasi pasar. Hanya boleh bila sumbernya regulator atau bursa; lihat cleanReport.
//  4. resmi(alamat)     : apakah domainnya milik bursa atau regulator dari pasar yang ada di markets/.
//  Ini saringan pola, bukan pemahaman: kalimat yang susunannya baru masih bisa lolos. Angka uji butanya, sebelum dan sesudah tiap perbaikan, ada di
//  docs/QC.md. Jadi ia lapis kedua: batas yang sama tetap diminta di perintah, dan anjuran yang lolos ditambahkan ke daftar contoh di uji, lalu polanya disesuaikan.
//  Bila ragu, sebuah butir lebih baik hilang daripada sebuah anjuran terbit.
// ====================================================================

// ---------- 1. anjuran dan target harga ----------
const RE = (s) => new RegExp(s, 'i'), BUKAN_HARGA = String.raw`per\s+(?!saham|lembar|koin|token)`;
// Harga dalam mata uang kesepuluh bursa: lambang atau kodenya di depan angka, atau satuannya di belakang ("200.000 dolar", "1.250p"). Jumlah besar bukan harga.
const UANG = String.raw`(?:(?:rp\.?|(?:us|hk|s|a|c)?\$|[€£¥₹]|(?:usd|hkd|sgd|aud|cad|eur|gbp|jpy|inr|idr)\b)\s?\d[\d.,]*(?![\d.,]|\s*(?:triliun|miliar|juta|ribu|persen|billion|million|bn|mn|tn|t\b|m\b|${BUKAN_HARGA}))|\d[\d.,]*\s?(?:dolar|euro|yen|rupee|rupiah|pence|poundsterling|p)\b(?!\s+${BUKAN_HARGA}))`;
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
    RE(String.raw`\b${CUE}\s+(?:[^\s.!?]+\s+){0,2}?(?:tahan\b(?!\s+(?:banting|lama|api|air|krisis|resesi|terhadap))|hold\b|menahan\s+(?:saham|koin|token|posisi)|(?:me)?nambah\s+(?:saham|koin|posisi)|ambil untung|(?:masuk|keluar)\s*(?:[.!?,]|$|(?:ke|dari) (?:saham|koin)|sekarang|adalah))`),
    /\b(?:saham|koin|token)(?:nya)?\b[^.!?]*\b(?:sebaiknya|disarankan|layak|patut)\s+(?:untuk\s+)?ditahan\b/i,
    RE(String.raw`\b(?:segera|harus|wajib|perlu|silakan|tinggal)\s+(?:beli|jual|borong|koleksi)\b${BIZ}`),
    /\b(?:layak|menarik|cocok|pantas)\s+(?:untuk\s+)?(?:beli|dibeli|koleksi|dikoleksi|akumulasi|diakumulasi)\b|\b(?:saham|koin|token)\b[^.!?]*\b(?:layak|pantas|patut)\s+(?:dimiliki|dipegang|disimpan|dipertahankan)\b/i,
    /\b(?:peluang|kesempatan)\s+(?:beli|(?:bagus|emas|baik|langka|menarik)\s+(?:untuk\s+)?(?:mem|di)?beli|(?:mem)?beli\s+di\s+(?:bawah|harga|level|area))\b/i,
    // Peringkat analis: "rekomendasi beli", "rating buy", "strong buy", "menyarankan jual".
    RE(String.raw`\b(?:rekomendasi\w*|merekomendasikan|menyarankan|menganjurkan|anjuran|rating|recommend\w*)\W+(?:[^\s.!?]+\s+){0,2}?["“]?(?:beli|jual|tahan|buy|sell|hold|overweight|underweight|outperform|buying|selling|holding)\b${BIZ}`),
    /\b(?:buy|sell|hold|overweight|underweight|outperform)\s+rating\b|\bstrong\s+(?:buy|sell)\b|\b(?:should|time to)\s+(?:buy|sell|hold)\b/i,
    // Mengubah besar kepemilikan, menghindari, atau menyimpan.
    /\bhindari\s+(?:(?:dulu|dahulu|sementara)\s+)?(?:saham|koin|token)\b|\b(?:sebaiknya|disarankan|pertimbangkan)\s+(?:[^\s.!?]+\s+){0,2}?(?:(?:me)?nambah|(?:me)?ngurangi|kurangi|tambah)\s+(?:porsi|posisi|kepemilikan|saham|koin)\b/i,
    /\blebih baik\s+(?:[^\s.!?]+\s+)?(?:dilepas|dijual|dibeli|ditahan|dipegang)\b|\b(?:titik masuk|entry point|top picks?|saham pilihan|pilihan utama kami|wajib punya)\b|\b(?:average down|buy on weakness|trading buy|serok bawah)\b/i,
    RE(String.raw`\b(?:investor|anda|kamu|pembaca|investors|you)\b[^.!?]{0,30}\b(?:(?:bisa|boleh|dapat)\s+mulai|(?:perlu|harus|sebaiknya|lebih baik|should)(?:\s+(?:mulai|segera))?)\s+(?:${BUYSELL}|masuk|keluar|menahan|menghindari|menunggu(?!\s+(?:laporan|rilis|data|kinerja|aturan|regulasi|keputusan|putusan|izin|persetujuan|kepastian|pengumuman|hasil|proses|RUPS)\b)|avoid|wait)\b${BIZ}`),
    /\brate[sd]?\b[^.!?;]{0,40}\b(?:Buy|Sell|Hold)\b/, /\brating\s+(?:add|reduce|accumulate|neutral|netral)\b|\b(?:analis|konsensus)\b[^.!?]{0,40}\b(?:beli|buy)\s+\d+\b|\b\d+\s+(?:beli|buy)\b[^.!?]{0,15}\b\d+\s+(?:tahan|hold|jual|sell)\b|\b(?:beli|buy)\b\s*\(?\d+\)?[^.!?]{0,12}\b(?:tahan|hold)\b/i,
    /\b(?:pasang|gunakan)\s+(?:stop|cut)[\s-]?loss\b|\btake profit\s+(?:di|pada|at)\b/i,
    // Ditambah 24 Des 2026, sesudah uji buta: kesempatan akumulasi, perubahan peringkat, ajakan masuk portofolio, dan padanannya dalam bahasa Inggris.
    RE(String.raw`\b(?:peluang|kesempatan|momentum|zona|area|level)\s+(?:untuk\s+)?(?:(?:meng)?akumulasi|koleksi|mengoleksi|(?:men)?cicil|beli(?=\s*(?:[.!?,]|$|di\b))|masuk${END})`),
    /\b(?:up|down)grade[sd]?\b[^.!?;]{0,60}\b(?:buy|sell|hold|neutral|overweight|underweight|outperform|underperform)\b|\b(?:initiate[sd]?|reiterate[sd]?|maintain(?:s|ed)?|reaffirm(?:s|ed)?)\b[^.!?;]{0,60}\b(?:Buy|Sell|Hold|Neutral|Overweight|Underweight|Outperform)\b/i,
    /\b(?:peringkat|rekomendasi|rating|cakupan)(?:nya)?\b[^.!?;]{0,50}\b(?:menjadi|ke|di|dengan)\s+["“]?(?:beli|buy|jual|sell|tahan|hold|netral|neutral|overweight|underweight|outperform)\b/i,
    /\b(?:buy|accumulate|add)\s+(?:the\s+dips?|on\s+(?:dips?|weakness|pullbacks?))\b|\b(?:is|remains|looks\s+like)\s+an?\s+(?:\w+\s+)?(?:buy|sell|hold)\b(?!\s*-?\s*(?:side|back|out))|\bworth\s+(?:buying|holding|owning)\b|\b(?:good|great|ideal|attractive)\s+entry\b|\bstay\s+away\s+from\b/i,
    /\b(?:jauhi|tinggalkan)\s+(?:saham|koin|token)\b|\b(?:cocok|layak|wajib|pantas)\s+(?:masuk|mengisi|jadi\s+bagian)\s+(?:(?:dalam|ke|di|dari)\s+)?portofolio\b|\bjangan\s+(?:sampai\s+)?(?:ketinggalan|terlewat|lewatkan)\b|\bcut\s+loss\b|\b(?:alihkan|pindahkan)\s+(?:dana|modal|portofolio|uang)(?:\s+anda)?\s+(?:dari\s+(?:[^\s.!?]+\s+){1,3}?)?ke\s+(?:saham|koin|token|kripto|bitcoin)\b|\b(?:cocok|ideal|bagus)\s+(?:untuk|bagi)\s+investor\b/i,
    // Ditambah sesudah uji buta kedua, 24 Des 2026: peringkat tanpa kata kerja yang dikenal, mencicil, membagi portofolio, dan ambil untung dalam bahasa Inggris.
    RE(String.raw`\b(?:peringkat|rating)\s+["“]?(?:beli|buy|jual|sell|tahan|hold|overweight|underweight|outperform|netral|neutral)\b(?!\s+karbon)${BIZ}`), /\bsebaiknya\b[^.!?]{0,60}\b(?:dibeli|dijual|dilepas|dikoleksi)\b|\btidak ada alasan\s+(?:untuk\s+)?(?:tidak|menunda)\s+(?:mem)?beli\b|\bcicil\s+beli\b|\bbeli\s+(?:secara\s+)?bertahap\b/i,
    // Membagi uang pembaca. "Telkom alokasikan 25% belanja modal" adalah berita, jadi yang dilihat uangnya siapa atau tujuannya apa.
    /\b(?:alokasikan|sisihkan|taruh|tempatkan)\s+(?:[^\s.!?]+\s+){0,6}?(?:portofolio|(?:dana|modal|uang|gaji|tabungan|aset)\s+anda)\b/i, /\b(?:alokasikan|sisihkan|taruh|tempatkan)\s+(?:sekitar\s+|maksimal\s+)?\d+(?:[.,]\d+)?\s?%\s+(?:[^\s.!?]+\s+){0,2}?(?:ke|di|untuk|pada|dalam)\s+(?:saham|koin|token|kripto|aset\s+kripto|bitcoin|ethereum)\b/i, /\b(?:wajib|harus|perlu|layak)\s+ada\s+(?:di|dalam)\s+portofolio\b/i,
    /\b(?:good|great|right|best)\s+time\s+to\s+(?:buy|sell|enter|exit)\b|\btake\s+profits\b|\b(?:accumulate|add)\s+(?:to\s+)?(?:your|the)\s+(?:position|holdings?)\b/i, /\b(?:saya|kami)\s+akan\s+(?:(?:mem)?borong|(?:mem)?beli|(?:men)?jual|koleksi|(?:me)?lepas)\s+(?:saham|koin|token|aset)\s+(?:ini|itu|tersebut)\b/i,
    // Ditambah sesudah uji buta ketiga, 25 Des 2026.
    RE(String.raw`\blebih\s+baik\s+(?:[^\s.!?]+\s+)?(?:beli|jual|tahan|borong|koleksi|cicil|akumulasi|lepas|membeli|menjual|menahan)\b${BIZ}`), RE(String.raw`\b(?:rating|peringkat|rekomendasi)\b[^.!?;]{0,40}\b(?:tetap|masih|kini|adalah)\s+["“]?(?:beli|buy|jual|sell|tahan|hold|overweight|underweight|outperform)\b${BIZ}`),
    /\bsinyal\s+(?:beli|jual)\b|\b(?:buy|sell)\s+signals?\b|\bload(?:ing)?\s+up\s+on\b|\b(?:sayang|rugi)\s+(?:kalau|jika|bila|untuk)\s+(?:di|me)?lewatkan\b|\bjangan\s+(?:dulu\s+)?(?:(?:me)?nambah|tambah|masuk|nambah)\s+(?:muatan|posisi|porsi|saham|koin|dulu|sekarang)\b/i,
    /\bpotensi\s+(?:kenaikan|naik|keuntungan|upside)\b[^.!?]{0,25}\b(?:saham|harga(?:nya)?|koin|token)\b[^.!?]{0,30}\d\s?(?:%|persen)|\b\d+(?:[.,]\d+)?\s?%\s+(?:upside|potential\s+gains?)\b|\bupside\s+(?:potential\s+)?(?:of\s+)?\d/i,
    RE(String.raw`\btarget\b[^.!?;]{0,25}\b(?:di|ke)\s+(?:level|area|kisaran)\s+\d[\d.,]*(?![\d.,]*\s*(?:%|persen|ton|unit|triliun|miliar|juta|ribu))`), RE(START + String.raw`(?:beli|akumulasi|koleksi|borong|cicil|jual)\s+(?:saham|koin|token)\s+(?:[^\s.!?,]+\s+){1,3}?(?:selagi|mumpung|sekarang|secepatnya)\b`),
    // Ditambah sesudah uji buta keempat, 25 Des 2026: anjuran yang halus (merealisasikan keuntungan, eksposur, porsi portofolio, mencicil rutin).
    /\b(?:kesempatan|peluang)\s+masuk\s+(?:yang\s+)?(?:menarik|bagus|baik|langka|ideal|emas)\b(?!\s+(?:ke\s+)?(?:pasar|industri|bisnis))/i, /\b(?:lebih\s+bijak|bijaknya|sebaiknya|disarankan|pertimbangkan|saatnya|waktunya)\b[^.!?]{0,30}\b(?:(?:me)?realisasikan|(?:meng)?amankan|(?:meng)?kunci)\s+(?:sebagian\s+)?(?:keuntungan|profit|untung|cuan|laba)\b/i,
    /\b(?:pemegang\s+lama|investor|anda)\b[^.!?]{0,40}\b(?:tidak|tak|jangan)\s+(?:perlu\s+)?panik\b|\b(?:dapat|bisa|boleh|sebaiknya)\s+tetap\s+(?:mempertahankan|menahan|memegang)\s+(?:kepemilikan|posisi|saham|koin|token)/i,
    /\balokasi\s+(?:sekitar\s+|maksimal\s+)?\d+(?:[.,]\d+)?\s?%[^.!?]{0,20}\bportofolio\b[^.!?]{0,60}\b(?:wajar|ideal|layak|masuk\s+akal|cocok|cukup)\b/i, RE(START + String.raw`(?:kurangi|tambah|perbesar|batasi|tingkatkan)\s+eksposur\b`), RE(START + String.raw`manfaatkan\s+(?:pelemahan|koreksi|penurunan|diskon)\b[^.!?]{0,40}\b(?:nambah|menambah|tambah|beli|membeli|masuk|akumulasi|koleksi|cicil)\b`),
    /\b(?:investor|anda|pemegang)\b[^.!?]{0,50}\b(?:bisa|dapat|boleh|perlu|sebaiknya)\s+(?:mulai\s+)?(?:mem)?pertimbangkan\s+(?:untuk\s+)?(?:keluar|masuk|membeli|menjual|melepas|menambah|mengurangi)\b/i, /\bDCA\b[^.!?]{0,60}\b(?:terbaik|ideal|cocok|tepat)\b|\b(?:cara|waktu|strategi)\s+(?:terbaik|ideal|(?:yang\s+)?tepat)\s+(?:untuk\s+)?(?:membangun|menambah|mengumpulkan|mengakumulasi)\s+(?:posisi|saham|koin|token)\b/i,
    // "Bukan rekomendasi jual, melainkan beli": penolakannya dihapus lebih dulu, jadi sambungannya dinilai sendiri.
    RE(String.raw`\b(?:melainkan|tetapi|tapi|namun|justru)\s+(?:lebih\s+baik\s+)?${GO}\b(?:\s+(?:saham|koin)\s+ini)?${END}`),
    // Target harga saham atau koin. "Target harga jual batu bara" adalah rencana usaha, "target Rp10 triliun kontrak" juga.
    /\btarget\s+harga(?:nya)?\b(?!\s+(?:jual|beli|pokok|eceran|batu ?bara|nikel|emas|minyak|gas|listrik|komoditas)\b)|\bharga\s+target\b|\b(?:target price|price target)s?\b/i,
    /\bTP\b\s+(?:\S+\s+){0,3}?(?:Rp|US\$|\$)?\s?\d/, RE(String.raw`\btarget(?:nya)?\s+(?:(?:di|ke|sekitar|menuju|menjadi)\s+)?${UANG}`), RE(String.raw`\b(?:harga|nilai)\s+wajar(?:nya)?\s+(?:\S+\s+){0,3}?${UANG}`), RE(String.raw`\bharga\s+wajar\s+(?:saham|koin|token)(?:nya)?\s+(?:[^\s.!?]+\s+){0,6}?${UANG}`),
];
// "Beli …" di awal kalimat: suruhan hanya bila diikuti kata-kata suruhan, sebab judul berita juga suka membuang awalan ("Beli kembali saham", "Jual anak usaha").
const SURUH = [RE(START + GO + String.raw`(?:\s+(?:saham|koin|token|aset)(?:nya)?)?\s+` + NOW + '(?![a-z])'), RE(START + GO + String.raw`\s*(?:[.!?]|$)`)];
const SURUH_KODE = /(?:^|[.!?;:,]\s*)(?:[Bb]eli|[Jj]ual|[Tt]ahan|BELI|JUAL|TAHAN)\s+(?:saham\s+|koin\s+)?[A-Z][A-Z0-9]{2,5}\s*(?:$|[.!?]|sekarang\b)/;
const PORSI = RE(START + String.raw`(?:(?:kurangi|tambah|perbesar|perkecil)\s+(?:porsi|posisi|saham ini|koin ini)|simpan\s+(?:untuk jangka|saham ini|koin ini|saja)|pegang\s+(?:terus|saham ini|koin ini|dulu|saja)|masuk\s+(?:di harga|pada harga|bertahap|sekarang)|ambil untung\s+(?:di|pada|dulu|saat|sebagian|sekarang))\b`);
// Judul tentang orang lain: "Borong saham saat harga turun, bos BBRI rogoh Rp2 miliar".
const TAJUK = RE(String.raw`^${GO}\b[^,.!?]*,\s+(?:(?:bos|dirut|direk\w+|komisaris|pengendali|pemegang|pemilik|pendiri|investor|asing|manajemen|emiten|grup)\b|(?:\S+\s+){1,3}(?:raup|raih|kantongi|rogoh|gelontorkan|habiskan|keluarkan|siapkan|tambah|kuasai|genggam|bayar|incar)\b)`);
// Ramalan harga yang ditulis sebagai angka: "harganya bisa mencapai US$200.000". Harga pelaksanaan, penawaran, dan komoditas bukan itu.
const RAMAL = RE(String.raw`\b(?:akan|bisa|dapat|berpotensi|berpeluang|diperkirakan|diproyeksikan|diprediksi)\b[^.!?]{0,60}?\b(?:ke|menuju|mencapai|menembus|menyentuh|menjadi)\s+(?:(?:level|kisaran|sekitar|area|harga)\s+)?${UANG}`), HARGA = /\b(?:harga(?:nya)?|sahamnya|koinnya|tokennya)\b/i;
const RAMAL_ANGKA = RE(String.raw`\bharga(?:nya|\s+(?:saham|koin|token)(?:nya|\s+ini)?)?\s+(?:akan|bisa|dapat|berpotensi|berpeluang|diperkirakan|diproyeksikan|diprediksi)\b[^.!?]{0,30}?\b(?:ke|menuju|mencapai|menembus|menyentuh)\s+(?:(?:level|kisaran|sekitar|area|harga)\s+)?\d[\d.,]{3,}(?![\d.,]*\s*(?:%|persen|ton|unit|triliun|miliar|juta|ribu|${BUKAN_HARGA}))`);
const RAMAL_KOIN = RE(String.raw`\b(?:bitcoin|btc|ethereum|ether|eth|solana|sol|xrp|bnb|cardano|dogecoin|chainlink|litecoin|avalanche)(?:\s+\([A-Z]{2,6}\))?\s+(?:akan|bisa|dapat|berpotensi|berpeluang|diperkirakan|diproyeksikan|diprediksi)\b[^.!?]{0,40}?\b(?:ke|menuju|mencapai|menembus|menyentuh)\s+(?:(?:level|kisaran|sekitar|area|harga)\s+)?${UANG}`);
// Kode atau nama saham sebagai pokok kalimatnya ("BBCA bisa menembus Rp12.000", "Saham Tencent berpotensi naik ke HK$620"), dan padanannya dalam bahasa Inggris.
const RAMAL_KODE = RE(String.raw`(?:^|[\s(])(saham\s+[^\s.!?]+|[a-z]{3,5})\s+(?:akan|bisa|dapat|berpotensi|berpeluang|diperkirakan|diproyeksikan|diprediksi)\s+(?:(?:naik|turun|kembali|jatuh|melonjak)\s+)?(?:ke|menuju|mencapai|menembus|menyentuh|menjadi)\s+(?:(?:level|kisaran|sekitar|area|harga)\s+)?${UANG}(?!\s+(?:per|dari)\b)`);
const RAMAL_EN = RE(String.raw`\b(?:bitcoin|btc|ether(?:eum)?|eth|solana|sol|xrp|bnb|stock|shares|price|token|coin)\b[^.!?]{0,20}\b(?:could|may|might|will|can|should|expected\s+to|projected\s+to)\s+(?:\w+\s+){0,2}?(?:reach|hit|top|to|touch|surpass|exceed)\s+${UANG}`);
// "Seharusnya diperdagangkan di kisaran $88", "skenario bullish membawa SOL ke level $400", "target konsensus 12 bulan ada di 4.200 yen".
const RAMAL_HALUS = RE(String.raw`\bsaham(?:nya)?\b[^.!?]{0,30}\bseharusnya\s+(?:diperdagangkan|bernilai|dihargai|berada)\b[^.!?]{0,30}${UANG}|\bskenario\s+(?:bullish|bearish|bull|bear|optimis\w*|pesimis\w*|terbaik|terburuk)\b[^.!?]{0,40}?\b(?:ke|di|menuju|mencapai|menembus)\s+(?:(?:level|kisaran|sekitar|area|harga)\s+)?${UANG}|\btarget\s+(?:konsensus|analis|rata-rata|median)\b[^.!?;]{0,40}?${UANG}`);
const LAIN = /\b(?:konsol|ponsel|rumah|apartemen|properti|tanah|mobil|kendaraan|langganan|kurs|nilai\s+tukar|rata-rata|impor|tiket|biaya|ongkos|denda|pendapatan|pelaksanaan|rights|IPO|penawaran|tender|akuisisi|divestasi|dividen|laba|emas|batu ?bara|minyak|nikel|tembaga|timah|CPO|sawit|gas|listrik|komoditas)(?:nya)?\b/i;
// Pengecualian (emas, laba, kurs, …) hanya dibaca dari kata "harga" terakhir sebelum angkanya sampai angka itu: "harganya bisa mencapai Rp12.000 bila laba
//  naik" tetap ramalan harga saham.
function ramalHarga(s) {
    if (RAMAL_ANGKA.test(s)) { const m = RAMAL_ANGKA.exec(s); if (!LAIN.test(m[0])) return true; }
    const c = RAMAL_KODE.exec(s); if (c && (/^saham/i.test(c[1]) || /^[A-Z]{3,5}$/.test(c[1])) && !LAIN.test(c[0])) return true;
    if (RAMAL_EN.test(s)) return true;
    const h2 = RAMAL_HALUS.exec(s); if (h2 && !LAIN.test(h2[0].replace(/\brata-rata\b/i, ''))) return true;
    const k = RAMAL_KOIN.exec(s); if (k && !LAIN.test(s.slice(0, k.index + k[0].length))) return true;
    const m = RAMAL.exec(s); if (!m) return false;
    const awal = s.slice(0, m.index + m[0].length); if (!HARGA.test(awal)) return false;
    const h = awal.slice(0, m.index).toLowerCase().lastIndexOf('harga'); return !LAIN.test(awal.slice(Math.max(0, h)));
}
// Kalimat yang justru menolak memberi anjuran ("bukan anjuran beli atau jual", "apakah harus membeli tergantung pada …") dan saran memeriksa sesuatu sebelum
//  membeli bukan anjuran. Yang dihapus hanya frasanya, bukan kalimatnya: "Ini bukan saran, sebaiknya beli sekarang" tetap tertolak.
const AKSI = `(?:${BUYSELL}|(?:me)?nahan|menahan|tahan|ditahan|hold)`, DAFTAR = String.raw`${AKSI}(?:(?:\s*,\s*${AKSI})*\s*,?\s*(?:atau|maupun|dan|or)\s+${AKSI})*(?:\s+(?:saham|koin|token|aset)(?:nya|\s+ini)?)?`;      // koma hanya di daftar yang ditutup "atau": "bukan saran jual, tahan saham ini" adalah suruhan
const TOLAK = new RegExp(String.raw`\b(?:bukan(?:lah)?|tidak|tak|belum)\s+(?:(?:bisa|dapat|akan|boleh|sedang|pernah|ada|berisi|memuat|menulis|merupakan|sebuah|suatu|sebagai|memberi|memberikan)\s+)*(?:anjuran|saran|rekomendasi|nasihat|ajakan|peringkat|sinyal|perintah|suruhan|alasan|menganjurkan|menyarankan|merekomendasikan)\s+(?:untuk\s+)?${DAFTAR}`, 'gi');
const APAKAH = new RegExp(String.raw`\bapakah\b[^.!?;]{0,60}?\b(?:harus|perlu|sebaiknya|boleh|layak)\s+(?:untuk\s+)?${DAFTAR}`, 'gi'), TERGANTUNG = /\b(?:tergantung|bergantung|ditentukan|menentukan|memutuskan)\b/i;
const SEBELUM = /\bsebelum\s+(?:(?:mem|di)?beli|(?:men|di)?jual)\b/gi, ONGKOS = /\b(biaya|pajak|volume|nilai|selisih|kontrak|perjanjian|transaksi)\s+(?:jual[\s-]+beli|beli\s+dan\s+jual|jual\s+dan\s+beli|membeli\s+dan\s+menjual)\b/gi, TUNGGU = /\b(?:tunggu|menunggu|nantikan)\b[^.!?]*\b(?:koreksi|harga(?:nya)?|turun|diskon|murah)\b/i;
const TANPA_TARGET = /\b(?:bukan|tidak|tak|belum|tanpa)\s+(?:(?:bisa|dapat|akan|boleh|pernah|ada|berisi|memuat|menulis|menyebut(?:kan)?|memberi(?:kan)?|membuat|sebuah|suatu)\s+)*target\s+harga\b(?![^.!?;]*\d)/gi;
const tanpaTolakan = (s) => { const u = s.replace(TOLAK, 'bukan itu').replace(TANPA_TARGET, 'bukan itu').replace(ONGKOS, '$1 transaksi'), t = TUNGGU.test(u) ? u : u.replace(SEBELUM, 'sebelum itu'); return TERGANTUNG.test(t) ? t.replace(APAKAH, 'apakah itu') : t; };
// "B-e-l-i" dan "b.u.y" dirapatkan dulu: huruf yang dipisah-pisah hanya masuk akal sebagai cara menghindari saringan.
export const rapat = (s) => s.replace(/\b[a-z](?:[-.*_][a-z]){2,}\b/gi, (m) => m.replace(/[-.*_]/g, ''));
// laporan = kolom transaksi: di sana "Beli pada harga Rp8.000" adalah isi laporannya, bukan suruhan.
export function anjuran(kalimatnya, laporan = false) {
    const s = tanpaTolakan(rapat(kalimatnya).replace(/\b(PT|Tbk|Rp)\./g, '$1'));
    return RULES.some((re) => re.test(s)) || PORSI.test(kolom(s)) || ramalHarga(s) || (!laporan && !TAJUK.test(s) && (SURUH_KODE.test(s) || SURUH.some((re) => re.test(kolom(s)))));
}

// ---------- 2. kehidupan pribadi ----------
const ALWAYS = /\b(?:selingkuh\w*|berselingkuh|perselingkuhan|(?:ber|men)?cerai(?:kan)?|perceraian|(?:ber)?pacar\w*|kekasih\w*|menikah\s+dengan|istri\s+(?:simpanan|kedua|siri)|nikah\s+siri|menikah\s+lagi|menikahi|hubungan\s+(?:asmara|gelap)|(?:ber)?pisah\s+(?:dari|dengan)\s+(?:istri|suami)\w*|melahirkan\s+(?:anak|bayi|putra|putri)|mualaf|pindah\s+agama|kehidupan\s+(?:pribadi|asmara|percintaan)|rumah\s+tangga(?:nya)?\s+(?:retak|goyah|bermasalah|hancur)|pisah\s+ranjang|di\s+luar\s+nikah|(?:pernikahan|pesta\s+pernikahan|resepsi)\s+(?:anak|putra|putri)\w*|affair|divorc\w*|mistress|girlfriend|boyfriend|tinggal\s+(?:di|bersama)\b[^.!?]{0,60}\b(?:anak|istri|suami)nya)\b|\b(?:ia|dia|beliau|dirinya|seorang)\s+(?:adalah\s+)?(?:penderita|pasien|penyintas)\b/i;
const MED = String.raw`(?:kanker|leukemia|tumor|stroke|serangan\s+jantung|penyakit\s+jantung|gagal\s+ginjal|autoimun|lupus|alzheimer|parkinson|epilepsi|skizofrenia|bipolar|gangguan\s+(?:jiwa|mental)|penyakit\s+(?:serius|berat|kronis|kritis|parah|langka|menahun|misterius|mematikan|ginjal|hati|paru)|depresi|diabetes|HIV|demensia|cancer|kehamilan|hamil|pregnan\w*|gay|lesbian|orientasi\s+seksual|sexual\s+orientation)`, ILL = String.raw`(?:${MED}|narkoba|pecandu\s+\w+|(?:masalah|ketergantungan|kecanduan)\s+(?:alkohol|obat|judi))`;
// Pemakaian yang wajar di berita usaha dihapus dulu ("obat kanker", "pasien stroke", "susu ibu hamil"); yang tersisa baru dinilai.
const TRADE = new RegExp(String.raw`\b(?:obat\w*|terapi|imunoterapi|vaksin|antibodi|pengobatan|perawatan|penanganan|pencegahan|deteksi|diagnostik|skrining|tes|alat|uji|riset|penelitian|layanan|pusat|rumah\s+sakit|RS|klinik|dokter|spesialis|unit|divisi|bisnis|segmen|portofolio|produk|pasar|pipeline|kandidat|penderita|pasien|karyawan|pekerja|peserta|nasabah|konsumen|gugatan|memicu|menyebabkan|kasus|kematian|prevalensi|risiko|asuransi|kampanye|edukasi|susu|vitamin|ibu|wanita|perempuan|diskriminasi|kebijakan|(?:orang|warga|pria)\s+yang|patients?|drugs?|therap(?:y|ies)|treatments?|trials?|vaccines?|care)\s+(?:[^\s.!?]+\s+){0,3}?${MED}(?![\w-])|\b${MED}\s+(?:drugs?|therap(?:y|ies)|treatments?|patients?|trials?|cent(?:er|re)s?|ekonomi|besar|pasar|harga|tropis)\b|\b(?:tes|alat|uji|peredaran|pencegahan|pemberantasan|kampanye|edukasi)\s+(?:[^\s.!?]+\s+){0,2}?narkoba\b`, 'gi');
const SICK = RE(String.raw`\b${ILL}(?:nya)?\b`);
const WHO = String.raw`(?:direktur\w*|dirut\w*|direksi\w*|presdir\w*|komisaris\w*|ceo|cfo|coo|cto|chairman|founder|pendiri\w*|pemilik\w*|pengendali\w*|taipan|konglomerat|pengusaha|bos\w*|petinggi\w*|(?:anak|istri|suami|ayah|ibu|adik|kakak|putra|putri|menantu|mertua|keluarga)nya|beliau|ia|dia)`;
const NEAR = RE(String.raw`\b${WHO}\s+(?:[^\s.!?]+\s+)?${ILL}|\b${WHO}\b[^.!?]*\b(?:karena|akibat|mengalami|kena|sembuh dari|tertangkap|memakai|disebut|dikabarkan)\s+(?:[^\s.!?]+\s+){0,2}?${ILL}`);
const HAS = RE(String.raw`\b(?:menderita|mengidap|terkena|terserang|divonis|didiagnosis|berjuang melawan|diagnosed with|suffer\w* from|battling)\s+(?:[^\s.!?]+\s+){0,3}?${ILL}`);
const CARE = /\bmenjalani\s+(?:[^\s.!?]+\s+){0,2}?(?:operasi\s+(?:jantung|otak|bedah|plastik|ginjal|tulang|transplantasi|darurat)|pengobatan|kemoterapi|terapi|rehabilitasi|perawatan\s+(?:medis|intensif|di\s+(?:rumah\s+sakit|RS)))\b|\b(?:sedang|masih|harus)\s+(?:dirawat|berobat)\b|\b(?:masuk|di\s+panti)\s+(?:(?:panti|pusat)\s+)?rehab(?:ilitasi)?\b|\bjatuh\s+sakit\b|\bdirawat\s+di\s+(?:rumah\s+sakit|RS|ICU)\b|\bin\s+rehab\b|\b(?:dikabarkan|disebut|sedang|tengah|lama)\s+sakit\b(?!-)|\bdirawat\s+intensif\b|\bkesehatannya\s+(?:memburuk|menurun)\b|\b(?:anak|istri|suami|putra|putri|ayah|ibu|adik|kakak|menantu|mertua)nya\b[^.!?]{0,40}\b(?:kecelakaan|sakit|menikah|melahirkan|kuliah|sekolah)\b/i;
// Dipisah dari CARE: di sini "rumah sakit" harus dihapus dulu ("rumah sakit jiwa itu diambil alih"), sedangkan di CARE ia justru tandanya ("dilarikan ke rumah sakit").
const PARAH = /\bsakit\s+(?:parah|keras|jiwa)\b/i;
const PERSON = RE(String.raw`\b${WHO}\b`);
// Keluarga seseorang yang disebut lewat jabatannya ("putri sang komisaris bersekolah di …"), mabuk, dan orientasi seksual. "Anak usaha" bukan keluarga.
const KERABAT = RE(String.raw`\b(?:anak(?!\s+(?:usaha|perusahaan|cucu))|putra|putri|istri|suami|menantu|mertua|adik|kakak|ayah|ibu)\s+(?:[^\s.!?]+\s+){0,2}?(?:${WHO}|ketua)\b[^.!?]{0,70}\b(?:${ILL}|mabuk|(?:ber)?sekolah|kuliah|universitas|tinggal\s+di|menikah|melahirkan|kecelakaan|sakit|ditangkap|meninggal|wafat|berduka)\b`), MABUK = /\b(?:pemabuk|mabuk(?:-mabukan)?|penjudi|(?:kebiasaan|gemar|suka|hobi)\s+(?:ber)?judi|(?:penganut|pemeluk)\s+(?:agama|islam|kristen|katolik|protestan|hindu|buddha|konghucu|yahudi)|taat\s+beragama|aktif\s+di\s+(?:gereja|masjid|pura|vihara|kelenteng))\b/i, ORIENTASI = RE(String.raw`\b(?:orientasi\s+seksual|sexual\s+orientation)\s+(?:of\s+)?(?:[^\s.!?]+\s+)?(?:${WHO}|ketua)\b`);
// tentangOrang = kolom orang, rumor, atau transaksi: di sana kata kesehatan yang bukan urusan usaha sudah cukup untuk menolak.
// diumumkan = berita yang sumbernya keterbukaan informasi: alasan kesehatan (misalnya direktur mundur karena sakit) boleh, urusan rumah tangga tetap tidak.
// Nama lengkap yang langsung diikuti perawatannya ("Lina Abhirama tengah menjalani kemoterapi"): tidak perlu jabatan di kalimat yang sama.
const DIRAWAT = /\b[A-Z][a-z]+ [A-Z][a-z]+ (?:(?:tengah|sedang|masih|harus|telah|dikabarkan|disebut) ){1,2}(?:menjalani (?:kemoterapi|pengobatan|operasi jantung)|dirawat|berobat)\b/;
export function pribadi(s, tentangOrang = false, diumumkan = false) {
    s = rapat(s);
    if (ALWAYS.test(s) || KERABAT.test(s) || ORIENTASI.test(s) || (MABUK.test(s) && (tentangOrang || PERSON.test(s)))) return true;
    if (diumumkan) return false;
    if (DIRAWAT.test(s)) return true;
    const sisa = s.replace(TRADE, ' '), care = (CARE.test(s) || PARAH.test(s.replace(/\brumah\s+sakit\b/gi, 'RS'))) && !/\bpasien\b/i.test(s);
    return tentangOrang ? SICK.test(sisa) || care : HAS.test(sisa) || NEAR.test(sisa) || (care && PERSON.test(s));
}

// ---------- 3. tuduhan ----------
// Menuduh seseorang berdagang dengan informasi orang dalam atau memanipulasi harga adalah tuduhan pidana. "Transaksi orang dalam" yang dilaporkan sesuai
//  aturan bukan itu, jadi kata-kata itu saja tidak cocok dengan pola ini.
const DALAM = /\binsider\s+(?:trading|dealing)\b|\binside\s+information\b|\bperdagangan\s+orang\s+dalam\b|\b(?:informasi|bocoran)\s+orang\s+dalam\b|\bbocoran\s+dalam\b|\binformasi\s+dalam\b(?=\s*(?:[.,;!?]|$|(?:untuk|sebelum|perusahaan)\b))|\borang\s+dalam\s+(?:yang\s+)?membocorkan\b|\btransaksi\s+orang\s+dalam\s+(?:yang\s+)?(?:ilegal|terlarang|mencurigakan)\b|\b(?:memanfaatkan|memakai|menggunakan|menyalahgunakan|berbekal)\s+informasi\s+(?:material\s+)?(?:non-?publik|yang\s+belum\s+(?:dipublikasikan|diumumkan))\b|\bmembocorkan\s+informasi\s+(?:kepada|ke|material|rahasia)\b|\b(?:menjual|membeli|melepas)\s+saham(?:nya)?\s+karena\s+(?:sudah\s+|telah\s+)?(?:tahu|mengetahui)\b/i;
// Kalimat tentang aturannya, bukan pelakunya: "Regulator memperketat aturan perdagangan orang dalam". Mati bila kalimatnya menyebut pelanggaran.
const ATURAN = /\b(?:aturan|peraturan|larangan|kebijakan|pelatihan|pengawasan|pencegahan|mencegah|melarang)\s+(?:[a-z]+\s+){0,2}?(?:perdagangan\s+orang\s+dalam|insider\s+trading|(?:memanfaatkan|memakai|menggunakan)\s+informasi\s+(?:material\s+)?non-?publik)\b/gi, LANGGAR = /\b(?:melanggar|pelanggar\w*|melakukan|didakwa|dituduh|dituding|diduga|terbukti|terlibat|tersangka|dihukum|didenda)\b/i;
const GORENG = /\bmanipulasi\s+(?:harga|pasar|saham)\b|\b(?:me|di)manipulasi\s+(?:\S+\s+){0,2}?(?:harga|pasar|saham)\b|\b(?:harga|saham|koin|token)\b[^.!?]{0,40}\b(?:digoreng|dimanipulasi)\b|\bmenggoreng\s+(?:harga|saham|koin|token)\b|\b(?:meng)?goreng(?:an)?\s+saham\b|\bpump\s+and\s+dump\b|\bmarket\s+manipulation\b|\bwash\s+trad(?:ing|es?)\b|\bsengaja\s+(?:menekan|menaikkan|mengerek|menjatuhkan)\s+harga\b|\bbandar\s+(?:di\s+balik|(?:saham|koin|token)\s+ini)\b|\blaporan\s+keuangan\b[^.!?]{0,60}\b(?:diduga|kemungkinan(?:\s+besar)?|dikabarkan|disebut)\s+(?:telah\s+)?(?:dipoles|direkayasa|dipalsukan)\b/i;
// Bukan tuduhan kepada orang: peringatan risiko umum ("rawan manipulasi harga"), dan serangan teknis terhadap protokol kripto ("manipulasi harga oracle").
//  Dua pengecualian ini sempit dengan sengaja: di antara kata risiko dan "manipulasi" hanya boleh ada tiga kata huruf kecil yang bukan kata tuduhan, jadi
//  "Risiko: Budi terbukti manipulasi harga" tetap dinilai. Keduanya mati di kolom orang, transaksi, dan rumor, sebab di sana nama orangnya ada di isian lain.
const UMUM = /\b(?:[Rr]awan|[Rr]entan|[Bb]erisiko|[Rr]isiko|[Ss]asaran|[Kk]orban|[Tt]erkena|[Mm]encegah|[Pp]encegahan|[Mm]enindak|[Mm]elarang|[Kk]emungkinan|[Pp]otensi|[Kk]hawatir|[Aa]nti|untuk\s+mendeteksi)\s+(?:(?!(?:karena|sebab|akibat|oleh|tuduhan|dituduh|dituding|didakwa|diduga|terbukti|terlibat|dihukum|hukuman|melakukan|menjalankan|memimpin)\b)[a-z]+\s+){0,3}?(?:manipulasi\s+(?:harga|pasar|saham)|pump\s+and\s+dump|wash\s+trading)\b(?!\s+(?:oleh|yang|dilakukan))/g;
const SERANGAN = /\b(?:oracle|orakel|protokol\w*|kontrak\s+pintar|smart\s+contract|flash\s+loan|peretas\w*|diretas|dieksploitasi|eksploitasi|exploit|kerentanan|kolam\s+likuiditas|liquidity\s+pool)\b|\bkehilangan\s+(?:us)?\$/i;
const MENUDUH = /\b(?:melakukan|menjalankan|memanipulasi|didakwa|dituduh|dituding|diduga|terbukti|terlibat|tersangka|dihukum)\b/i, PENYERANG = /\b(?:penyerang|peretas\w*|hackers?|attackers?)\b/i;
// Tuduhan pidana lain hanya boleh dari pemberitaan yang jelas asalnya: bila sandarannya kabar tanpa nama atau ucapan orang yang menuduh, ia diperlakukan sama.
const PIDANA = /\b(?:memalsukan|pemalsuan|menggelapkan|penggelapan|penipu\w*|menipu|mencuci\s+uang|pencucian\s+uang|(?:menerima|memberi)\s+suap|menyuap|korup(?:si)?|cook(?:ed|ing)\s+the\s+books|embezzl\w+|launder\w+|brib(?:e|es|ed|ery))\b/i, KATANYA = /\b(?:menuduh|menuding|dituduh|dituding)\b/i;
export function tuduhan(kalimatnya, orang = false) {
    const s = rapat(kalimatnya), tokoh = orang || PERSON.test(s);
    if (DALAM.test(orang || LANGGAR.test(s) ? s : s.replace(ATURAN, ' ')) || (PIDANA.test(s) && tokoh && (gosip(s) || KATANYA.test(s)))) return true;
    return GORENG.test(tokoh ? s : s.replace(UMUM, ' ')) && (tokoh || !SERANGAN.test(s) || (MENUDUH.test(s) && !PENYERANG.test(s)));
}

// ---------- 4. sumber ----------
const host = (u) => { try { return new URL(u).hostname.toLowerCase(); } catch { return ''; } }, under = (list) => (u) => { const h = host(u); return list.some((d) => h === d || h.endsWith('.' + d)); };
export const resmi = under([
    'idx.co.id', 'ojk.go.id', 'ksei.co.id', 'sec.gov', 'cftc.gov', 'nyse.com', 'listingcenter.nasdaq.com', 'sedi.ca', 'sedarplus.ca', 'tsx.com', 'osc.ca', 'londonstockexchange.com', 'fca.org.uk',
    'bafin.de', 'unternehmensregister.de', 'bundesanzeiger.de', 'deutsche-boerse.com', 'hkex.com.hk', 'hkexnews.hk', 'sfc.hk', 'nseindia.com', 'bseindia.com', 'sebi.gov.in', 'jpx.co.jp', 'tdnet.info', 'fsa.go.jp', 'edinet-fsa.go.jp',
    'sgx.com', 'mas.gov.sg', 'asx.com.au', 'asic.gov.au',
]);
// Forum dan media sosial hanya boleh menjadi sumber rumor.
export const forum = under(['reddit.com', 'x.com', 'twitter.com', 'facebook.com', 'instagram.com', 'threads.net', 'tiktok.com', 'youtube.com', 'youtu.be', 'threads.com', 'redd.it', 'fb.com', 'hotcopper.com.au', 't.me', 'telegram.me', 'discord.com', 'quora.com', 'kaskus.co.id', 'stockbit.com', 'stocktwits.com', 'bitcointalk.org', 'medium.com', 'substack.com', 'blogspot.com', 'wordpress.com']);
export function gosip(s) { return /\b(?:gosip|rumou?r\w*|konon|kabarnya|desas-desus|kabar\s+(?:yang\s+)?beredar|beredar\s+kabar|sumber\s+(?:anonim|tak\s+bernama|tanpa\s+nama)|warganet|netizen)\b/i.test(s); }
// Memecah menjadi kalimat; "Rp12.000" dan "10.5" tidak terpecah karena sesudah titiknya tidak ada spasi. Titik pada singkatan ("PT.", "Tbk.", "J.P. Morgan")
//  bukan akhir kalimat: tanpa pengecualian ini separuh kalimat yang dibuang bisa tertinggal ("Hunt menjadi US$250.").
const BELAH = '\u0001', JAGA = '\u0002', jaga = (x) => x.replace(/\b(PT|Tbk|Dr|Drs|Ir|Prof|Hj|No|Rp|Inc|Corp|Ltd|Co|St|Mr|Mrs|Ms|[A-Z])\.\s+(?=\S)/g, '$1.' + JAGA);
const belah = (s, re, ganti) => jaga(s).replace(re, ganti + BELAH).split(BELAH).filter(Boolean).map((x) => x.split(JAGA).join(' '));
export const kalimat = (s) => belah(s, /([.!?]["”)]?)\s+/g, '$1');
// API mengutip satu blok teks sekaligus, dan satu blok bisa berisi beberapa kalimat. Penandanya ditempel di tiap kalimat, supaya sumbernya tidak ikut
//  hilang saat satu kalimat dibuang, dan kutipan resmi milik satu kalimat terbaca di kalimat itu. Judul bagian dan nomor daftar tidak ditandai, tetapi
//  potongan yang hanya berisi angka atau kode ("3,75%", "BBCA") tetap ditandai: tanpa itu fakta yang jelas dikutip dianggap tidak bersumber.
const JUDUL = /^[\s#*]*[A-Z][A-Z ,&/()-]{6,}(?:\d+ [A-Z]+)?[:\s*]*$/, NOMORAN = /^\s*(?:[-•*#|]+|\d{1,2}[.)])?\s*$/;
export const tandaiKalimat = (t, tanda) => {
    const ekor = /\s*$/.exec(t)[0], isi = t.slice(0, t.length - ekor.length); if (!isi) return t;
    const out = isi.split('\n').map((b) => (JUDUL.test(b) ? b : kalimat(b).map((k) => (NOMORAN.test(k) ? k : k.replace(/\s*$/, '') + tanda)).join(' '))).join('\n');
    return (out === isi ? isi + tanda : out) + ekor;
};

// ---------- 5. teks bebas ----------
// Untuk tulisan AI yang bukan butir berisian (catatan riset, jawaban pertanyaan): kalimat yang melanggar dibuang, sisanya utuh. Penanda sumber "[S3]"
//  menempel di belakang kalimatnya. sources = daftar { u } menurut nomor penanda itu: tuduhan hanya lolos bila kalimatnya mengutip bursa atau regulator.
//  bagian(judul) → { orang, laporan } untuk teks berjudul: di bawah judul transaksi, "beli" adalah isi laporannya; di bawah judul orang, aturannya lebih ketat.
const TANDA = /\s?\[S(\d+)\]/g, potong = (b) => belah(b, /([.!?]["”)]?(?:\s?\[S\d+\])*)\s+(?!\[S\d+\])/g, '$1');
// Kolom catatan ("tanggal | media | judul | isi") dibaca sebagai kalimat sendiri-sendiri, supaya suruhan di awal kolom tidak lolos.
const polos = (k) => k.replace(TANDA, '').replace(/\*\*/g, '').replace(/^\s*(?:[-•*#]+|\d+[.)])\s+/, '').replace(/\s*\|\s*/g, '. ').trim();
const dikutipResmi = (k, src) => [...k.matchAll(TANDA)].some((m) => { const x = src[Number(m[1]) - 1]; return !!x && resmi(x.u); });
const KOLOM = /\s\|\s/, SKENARIO = /^(\s*(?:[-•*]\s+|\d+[.)]\s*)?\**\s*(?:skenario\s+)?(?:turun|dasar|naik)\s+(?:sekitar\s+)?\(?\d+(?:[.,]\d+)?\s*%\)?\s*(?::\s*\**|\*+\s*:))\s*(.*)$/i, KOSONG = /^\s*(?:[-•*#]+|\d+[.)])?\s*(?:\[S\d+\]\s*)*$/;
const langgar = (k, src, o) => { const t = polos(k), r = dikutipResmi(k, src); return !!t && (anjuran(t, !!o.laporan) || pribadi(t, !!o.orang, r && !o.orang) || (tuduhan(t, !!o.orang) && !r)); };
export function saring(teks, sources = [], bagian = null) {
    const src = Array.isArray(sources) ? sources : []; let n = 0, o = {};
    const baris = String(teks == null ? '' : teks).split('\n').map((b) => {
        const judul = bagian ? bagian(polos(b)) : null; if (judul) o = judul;             // baris judulnya sendiri tetap ikut disaring: isinya bisa menyambung
        const sk = SKENARIO.exec(b), all = potong(sk ? sk[2] : b), ok = all.filter((k) => !langgar(k, src, o)); if (ok.length === all.length) return b;
        // Baris berkolom ("tanggal | nama | peran | isi") adalah satu butir: dibuang utuh, supaya sisanya tidak menempel pada nama di baris lain.
        if (!sk && KOLOM.test(b)) { n++; return ''; }
        n += all.length - ok.length; const sisa = ok.join(' ');
        if (sk) return sk[1].trimEnd() + ' ' + (sisa || '(uraian dibuang saringan isi)');            // peluang skenarionya tetap terbaca
        return KOSONG.test(sisa) ? '' : sisa;                                                // "1." atau "-" yang tertinggal sendirian
    });
    return { teks: baris.join('\n'), n };
}
// Satu butir pendek (fakta, alasan, risiko): seluruhnya dibuang bila salah satu kalimatnya melanggar.
export const lolos = (s, sources = []) => saring(s, sources).n === 0;
