// Angka dasar dari riset 3 Des 2026. Ditampilkan apa adanya beserta sumbernya; halaman ini tidak menghitungnya sendiri.
export const BASE = [
    'Dari 1.539 koin yang pernah masuk 100 besar, 71,9% sudah mati; separuhnya mati dalam ±2 tahun 4 bulan (CryptoRank, Agu 2026).',
    'Dari 100 besar Desember 2016, hanya 9 yang masih di 100 besar pada 2024 (Grobys dkk., Finance Research Letters, 2026).',
    'Dari 100 besar Juli 2021, 46 sudah dihapus dari bursa; 65% di antaranya jaringan yang dulu dijual sebagai "pembunuh Ethereum" (CryptoRank).',
    'Sekitar 90% pelepasan token terkunci (unlock) menekan harga; yang terburuk unlock milik tim, sekitar −25% (Keyrock, 16.000+ kejadian).',
    'Besar dana yang terkunci (TVL) tidak terbukti meramal hasil (Brigida, 2025). Dukungan pemodal besar dan cerita yang menarik sama seringnya ada di koin yang mati.'
];
export const ETF_ASOF = 'Sep 2026', CFX_ASOF = 'Agu 2026';
// Arus dana ETF spot Bitcoin di AS. Tidak ada sumber gratis yang bisa dibaca browser, jadi ini CATATAN BERTANGGAL dari berita, bukan data hidup.
// The Fed: CADANGAN bila data NY Fed tidak terjangkau. Catatan bertanggal, diperiksa 17 Des 2026 dari beberapa sumber berita.
//  next = saat hasil rapat berikutnya keluar (27 Jan 2027 pukul 14.00 waktu New York). Sesudah itu halaman menandai catatan ini usang.
export const FED_NOTE = { asof: '17 Des 2026', lo: 4.00, hi: 4.25, next: Date.UTC(2027, 0, 27, 19), nextTxt: '26–27 Jan 2027',
    txt: 'Target 4,00–4,25% sejak dinaikkan 0,25 poin pada 9 Des 2026 (berlaku 10 Des, suara 12–0). Itu kenaikan kedua tahun 2026 sesudah 16 Sep; sepanjang Jan–Jul 2026 target ditahan di 3,50–3,75%. Ketua: Kevin Warsh sejak 22 Mei 2026. Rapat berikutnya 26–27 Jan 2027.',
    src: [['Advisor Perspectives, keputusan 9 Des 2026', 'https://www.advisorperspectives.com/dshort/updates/2026/12/09/feds-interest-rate-decision-december-9-2026'], ['The Fed, kalender rapat FOMC', 'https://www.federalreserve.gov/monetarypolicy/fomccalendars.htm']] };
// Catatan yang dibuat sebelum sebuah rapat tidak boleh diam-diam dibaca sebagai keadaan sesudah rapat itu
export const fedNoteLate = (now) => (now > FED_NOTE.next ? 'Catatan ini dibuat sebelum rapat ' + FED_NOTE.nextTxt + ': hasil rapat itu belum tercatat di sini.' : '');
export const ETF_FLOW = { asof: '1 Des 2026', rows: [['2024', 35.2], ['2025', 21.4], ['Jun 2026', -4.51], ['Nov 2026', -6.2]],
    note: 'November 2026 adalah arus keluar bulanan terbesar sejak ETF ini terbit (Januari 2024); rekor sebelumnya Juni 2026. Angka dari SoSoValue lewat The Block dan Cointelegraph.',
    src: [['The Block, 1 Des 2026', 'https://theblock.co/news/markets/2026-12-01-spot-bitcoin-etfs-report-worst-month-on-record-november-447656'], ['Cointelegraph, 1 Des 2026', 'https://cointelegraph.com/markets/btc-etf-november-worst-month-6-2-billion-outflow']] };
// Daftar pantau awal. BUKAN anjuran beli: ini koin yang cukup besar atau cukup sering disebut untuk layak DIPERIKSA.
//  sym   : simbol di Binance (pasangan USDT).      cg: id di CoinGecko.
//  bn    : simbol pasangan di Binance bila sudah berbeda dari sym (TON berganti nama jadi GRAM pada 29 Jun 2026). sym tidak diubah supaya isian tersimpan tetap terbaca.
//  bnOld : simbol pasangan LAMA di Binance bila pasangannya pernah berganti nama 1:1; riwayat mingguan sebelum pergantian disambung dari sana (histStitch).
//  type  : 'uang' (alat bayar / penyimpan nilai), 'rantai' (jaringan), 'aplikasi' (berjalan di atas jaringan).
//  ll    : nama di daftar fee DefiLlama.           chain: nama jaringan di data stablecoin DefiLlama.
//  etf   : punya ETF spot di AS per Sep 2026 (riset).   cfx: masuk indeks CFX10 Indonesia per Agu 2026 (riset).
//  accr  : 0–3, seberapa nyata pendapatan mengalir ke pemegang token. CATATAN AWAL PENYUSUN dari pengetahuan umum, belum diverifikasi ulang.
//  since : tahun koin mulai diperdagangkan (pengetahuan umum; boleh berpecahan, 2024.9 = sekitar Nov 2024), dipakai bila riwayat harga di Binance lebih pendek.
export const COINS = [
    { sym: 'BTC', name: 'Bitcoin', cg: 'bitcoin', type: 'uang', sek: 'penyimpan nilai', ll: ['bitcoin'], etf: true, cfx: true, since: 2010, gh: 'bitcoin/bitcoin' },
    { sym: 'ETH', name: 'Ethereum', cg: 'ethereum', type: 'rantai', sek: 'jaringan', ll: ['ethereum'], chain: 'Ethereum', etf: true, cfx: true, accr: 2, since: 2015, gh: 'ethereum/go-ethereum' },
    { sym: 'SOL', name: 'Solana', cg: 'solana', type: 'rantai', sek: 'jaringan', ll: ['solana'], chain: 'Solana', etf: true, cfx: true, accr: 1, since: 2020, gh: 'anza-xyz/agave' },
    { sym: 'BNB', name: 'BNB', cg: 'binancecoin', type: 'rantai', sek: 'jaringan', ll: ['bsc', 'bnb chain', 'binance'], chain: 'BSC', etf: true, cfx: true, accr: 2, since: 2017, gh: 'bnb-chain/bsc' },
    { sym: 'XRP', name: 'XRP', cg: 'ripple', type: 'uang', sek: 'pembayaran', ll: ['xrpl', 'ripple'], etf: true, cfx: true, since: 2013, gh: 'XRPLF/rippled' },
    { sym: 'HYPE', name: 'Hyperliquid', cg: 'hyperliquid', type: 'aplikasi', sek: 'bursa kontrak berjangka', ll: ['hyperliquid', 'hyperliquid perps', 'hyperliquid spot', 'hyperliquid l1', 'hyperevm'], chain: 'Hyperliquid L1', etf: true, cfx: true, accr: 3, since: 2024.9 },
    { sym: 'TRX', name: 'TRON', cg: 'tron', type: 'rantai', sek: 'jaringan', ll: ['tron'], chain: 'Tron', etf: false, cfx: true, accr: 2, since: 2017, gh: 'tronprotocol/java-tron' },
    { sym: 'DOGE', name: 'Dogecoin', cg: 'dogecoin', type: 'uang', sek: 'koin meme', ll: ['dogecoin', 'doge'], etf: true, cfx: true, since: 2013, gh: 'dogecoin/dogecoin' },
    { sym: 'ADA', name: 'Cardano', cg: 'cardano', type: 'rantai', sek: 'jaringan', ll: ['cardano'], chain: 'Cardano', etf: false, cfx: true, accr: 1, since: 2017, gh: 'IntersectMBO/cardano-node' },
    { sym: 'BCH', name: 'Bitcoin Cash', cg: 'bitcoin-cash', type: 'uang', sek: 'pembayaran', ll: ['bitcoin cash'], etf: false, cfx: true, since: 2017 },
    { sym: 'LINK', name: 'Chainlink', cg: 'chainlink', type: 'aplikasi', sek: 'penyedia data (oracle)', ll: ['chainlink'], etf: true, accr: 1, since: 2017, gh: 'smartcontractkit/chainlink' },
    { sym: 'AVAX', name: 'Avalanche', cg: 'avalanche-2', type: 'rantai', sek: 'jaringan', ll: ['avalanche'], chain: 'Avalanche', etf: true, accr: 2, since: 2020, gh: 'ava-labs/avalanchego' },
    { sym: 'SUI', name: 'Sui', cg: 'sui', type: 'rantai', sek: 'jaringan', ll: ['sui'], chain: 'Sui', etf: true, accr: 1, since: 2023.33, gh: 'MystenLabs/sui' },
    { sym: 'HBAR', name: 'Hedera', cg: 'hedera-hashgraph', type: 'rantai', sek: 'jaringan', ll: ['hedera'], chain: 'Hedera', etf: true, accr: 1, since: 2019 },
    { sym: 'LTC', name: 'Litecoin', cg: 'litecoin', type: 'uang', sek: 'pembayaran', ll: ['litecoin'], etf: true, since: 2012, gh: 'litecoin-project/litecoin' },
    { sym: 'DOT', name: 'Polkadot', cg: 'polkadot', type: 'rantai', sek: 'jaringan', ll: ['polkadot'], chain: 'Polkadot', etf: true, accr: 1, since: 2020, gh: 'paritytech/polkadot-sdk' },
    { sym: 'TON', bn: 'GRAM', bnOld: 'TON', name: 'Gram (dulu Toncoin)', cg: 'the-open-network', type: 'rantai', sek: 'jaringan', ll: ['ton'], chain: 'TON', etf: false, accr: 1, since: 2021, gh: 'ton-blockchain/ton' },
    { sym: 'NEAR', name: 'NEAR', cg: 'near', type: 'rantai', sek: 'jaringan', ll: ['near'], chain: 'Near', etf: false, accr: 1, since: 2020, gh: 'near/nearcore' },
    { sym: 'AAVE', name: 'Aave', cg: 'aave', type: 'aplikasi', sek: 'pinjam-meminjam', ll: ['aave'], etf: false, accr: 2, since: 2020, gh: 'aave-dao/aave-v3-origin' },
    { sym: 'UNI', name: 'Uniswap', cg: 'uniswap', type: 'aplikasi', sek: 'bursa tanpa perantara', ll: ['uniswap'], etf: false, accr: 2, since: 2020, gh: 'Uniswap/v4-core' },
    { sym: 'ONDO', name: 'Ondo', cg: 'ondo-finance', type: 'aplikasi', sek: 'aset nyata ditokenkan', ll: ['ondo finance', 'ondo'], etf: false, accr: 0, since: 2024.04 },
    { sym: 'TAO', name: 'Bittensor', cg: 'bittensor', type: 'rantai', sek: 'AI', ll: ['bittensor'], etf: false, accr: 1, since: 2023.2, gh: 'opentensor/bittensor' },
    { sym: 'RENDER', bnOld: 'RNDR', name: 'Render', cg: 'render-token', type: 'aplikasi', sek: 'sewa komputer (DePIN)', ll: ['render', 'render network', 'render network bme'], etf: false, accr: 1, since: 2020 },
    { sym: 'ARB', name: 'Arbitrum', cg: 'arbitrum', type: 'rantai', sek: 'jaringan lapis dua', ll: ['arbitrum'], chain: 'Arbitrum', etf: false, accr: 0, since: 2023.2, gh: 'OffchainLabs/nitro' },
    { sym: 'OP', name: 'Optimism', cg: 'optimism', type: 'rantai', sek: 'jaringan lapis dua', ll: ['op mainnet', 'optimism'], chain: 'OP Mainnet', etf: false, accr: 0, since: 2022.42, gh: 'ethereum-optimism/optimism' },
    { sym: 'ENA', name: 'Ethena', cg: 'ethena', type: 'aplikasi', sek: 'dolar sintetis', ll: ['ethena'], etf: false, accr: 1, since: 2024.25 },
    { sym: 'JUP', name: 'Jupiter', cg: 'jupiter-exchange-solana', type: 'aplikasi', sek: 'bursa tanpa perantara', ll: ['jupiter'], etf: false, accr: 2, since: 2024.08 },
    { sym: 'PENDLE', name: 'Pendle', cg: 'pendle', type: 'aplikasi', sek: 'pasar imbal hasil', ll: ['pendle'], etf: false, accr: 2, since: 2021 },
    { sym: 'SKY', name: 'Sky (dulu Maker)', cg: 'sky', type: 'aplikasi', sek: 'penerbit stablecoin', ll: ['sky', 'maker', 'makerdao', 'sky lending'], etf: false, accr: 2, since: 2017 },
    { sym: 'TIA', name: 'Celestia', cg: 'celestia', type: 'rantai', sek: 'jaringan', ll: ['celestia'], etf: false, accr: 1, since: 2023.83, gh: 'celestiaorg/celestia-app' },
    { sym: 'KAS', name: 'Kaspa', cg: 'kaspa', type: 'uang', sek: 'pembayaran', ll: ['kaspa'], etf: false, since: 2022.4, gh: 'kaspanet/rusty-kaspa' }
];
export const ACCR_TXT = ['tidak ada: token hanya hak suara atau belum ada pembagian', 'lemah: dipakai untuk biaya atau staking, tetapi pendapatan nyata ke pemegang kecil', 'sedang: sebagian pendapatan dibakar, dibeli kembali, atau dibagi ke pemegang', 'kuat: sebagian besar pendapatan dipakai membeli kembali atau membakar token'];
// Tesis awal dari riset 3 Des 2026 (bisa diubah pengguna). Koin lain sengaja kosong: tulis sendiri atau minta AI.
export const THESIS0 = {
    BTC: { bull: 'Aset inti yang dipegang lembaga besar; anjuran porsi 1–4% dari BlackRock dan Morgan Stanley.', bear: 'Ancaman komputer kuantum terhadap tanda tangan digital; usulan perbaikannya (BIP-360) masih draf.', kill: 'Tidak ada rencana perpindahan ke kriptografi tahan-kuantum yang disepakati menjelang 2030.' },
    ETH: { bull: 'Jaringan terbesar untuk stablecoin dan keuangan tanpa perantara.', bear: 'Harga turun 44% setahun; nilai bocor ke jaringan lapis dua.', kill: 'Pangsa stablecoin dan keuangan tanpa perantara turun terus selama 4 kuartal.' },
    SOL: { bull: 'Unggul di perdagangan saham yang ditokenkan; pembaruan Alpenglow sudah aktif (Okt 2026).', bear: 'Pendapatan jaringan semester I 2026 turun 87% karena spekulasi koin meme surut; suplai terus bertambah.', kill: 'Pendapatan tidak pulih 4 kuartal berturut-turut, atau jaringan mati lama lagi.' },
    HYPE: { bull: 'Hampir semua biaya dipakai membeli kembali token; menguasai lebih dari separuh posisi kontrak berjangka di blockchain.', bear: 'Pendapatan kuartal III 2026 turun 36,5%; token baru yang terbit lebih banyak dari yang dibeli kembali; lima validator yayasan memegang hampir separuh suara.', kill: 'Pangsa posisi terbuka turun di bawah 35%, atau pembelian kembali lebih kecil dari token baru selama 4 kuartal.' },
    XRP: { bull: 'Bertahan di sepuluh besar sejak 2018; punya ETF spot.', bear: 'Belum jelas pendapatan apa yang mengalir ke pemegang token.', kill: 'Pemakaian untuk pembayaran lintas negara dan adopsi lembaga tidak bertambah.' }
};
