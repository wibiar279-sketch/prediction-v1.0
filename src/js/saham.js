// Titik masuk halaman saham (semua pasar dalam satu berkas). Saat dibuka halaman ini tidak menghubungi siapa pun: kode harga langsung sengaja tidak ikut,
//  dan satu-satunya alamat yang diizinkan CSP adalah api.anthropic.com, yang hanya dihubungi sesudah tombol AI klik ditekan.
import { boot } from './ui/boot.js';

boot();
