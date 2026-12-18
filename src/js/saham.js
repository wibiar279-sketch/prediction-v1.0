// Titik masuk halaman saham. Data pasar tertanam di berkas sebagai JSON (bukan skrip), jadi halaman ini tidak butuh jaringan sama sekali.
import { $, esc } from './core/dom.js';
import { boot } from './ui/equity.js';

try {
    const data = JSON.parse($('data').textContent);
    if (!data || data.v !== 1 || !data.bench || !Array.isArray(data.stocks)) throw new Error('bentuk data tidak dikenal');
    boot(data);
} catch (e) {
    $('isi').innerHTML = '<section class="wrap flag g mt12"><b>Data pasar di berkas ini tidak terbaca.</b> ' + esc(e && e.message) + '. Unduh ulang berkasnya.</section>';
}
