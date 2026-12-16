// ====================================================================
// LAB KUANTUM — SIMULASI algoritma kuantum di prosesor biasa. Bukan komputer kuantum, dan tidak lebih cepat dari hitungan biasa.
//
//  Browser tidak punya qubit. Yang dijalankan di sini adalah tiruan matematisnya (vektor keadaan): tiap gerbang kuantum dihitung
//  sebagai perkalian angka biasa. Untuk n qubit dibutuhkan 2^n angka, jadi tiruan ini makin lambat, bukan makin cepat.
//
//  Isi lab (semua ditetapkan SEBELUM melihat hasil; tidak ada angka yang disetel supaya tampak bagus):
//   1. MODEL     : peluang sebuah koin mengalahkan Bitcoin dalam 52 minggu. Dibuat dari selisih imbal hasil log mingguan
//                  koin − Bitcoin pada 156 minggu terakhir (minimal 104), diacak ulang per blok 4 minggu, 4.096 kali.
//   2. KUANTUM   : sebaran itu dimuat ke 6 qubit (64 kotak) + 1 qubit penanda; peluangnya ditaksir dengan estimasi amplitudo
//                  (Suzuki dkk. 2020, tanpa estimasi fase). Jawaban eksaknya sudah diketahui: tinggal menjumlah kotak.
//   3. PEMBANDING: "angka dasar" = seberapa sering koin mana pun mengalahkan Bitcoin pada ramalan yang sudah jatuh tempo.
//   4. UJI MAJU  : tiap 13 minggu, ramalan dibuat hanya dari data sebelum tanggal itu, lalu dinilai 52 minggu kemudian (skor Brier).
//   5. PUTUSAN   : lab "menang" hanya bila skor Brier-nya lebih baik ≥ 0,01 dari angka dasar DAN lebih baik di kedua paruh masa uji.
//   6. KERANJANG : QAOA memilih 4 dari paling banyak 10 koin (skor i2 tinggi, tidak saling mengikuti), diadu dengan hitung-semua.
//                  Ini soal memilih, bukan meramal: jawabannya bisa diperiksa saat itu juga.
//   7. VaR       : rugi sebulan terburuk 1-dari-20 atas seluruh rencana beli, dicari dengan estimasi amplitudo + bagi dua,
//                  diadu dengan hitungan pasti dan undian biasa berjumlah panggilan sama; lalu skala galatnya diukur.
//  Tidak ada angka lab yang masuk ke saringan, dua skor, putusan aturan, atau lembar yang dikirim ke AI.
// ====================================================================
export const LAB = { H: 52, LOOK: 156, MIN: 104, BLOCK: 4, NS: 4096, QB: 6, STEP: 13, SHOTS: 24, MS: [0, 1, 2, 4, 8, 16], MARGIN: 0.01, MIN_FC: 60, BASE_MIN: 20, K: 4, NQ: 10, P: 3, LAMBDA: 1, QSHOTS: 256, CW: 104 };
// VaR kuantum: horizon (minggu), jumlah contoh, tingkat ekor, tembakan per putaran, ulangan untuk mengukur galat
export const QVAR = { H: 4, NS: 8192, ALPHA: 0.05, SHOTS: 32, SC_SHOTS: 100, REPS: 64 };
