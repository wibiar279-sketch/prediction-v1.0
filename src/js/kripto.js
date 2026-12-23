// Titik masuk halaman riset kripto: mesin yang sama dengan halaman saham, ditambah lapisan harga langsung (data/quotes.js).
import { boot } from './ui/boot.js';
import { makeLive } from './ui/live.js';

boot(makeLive);
