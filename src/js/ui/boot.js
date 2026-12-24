// Membaca blok data yang tertanam lalu menghidupkan halaman. Dipakai dua titik masuk: saham.js (tanpa harga langsung) dan kripto.js (dengan harga langsung).
//  Data tiap pasar tertanam sebagai blok JSON tersendiri (bukan skrip) dan baru diurai saat pasarnya dipilih.
import { $, esc } from '../core/dom.js';
import { init } from './equity.js';

export function boot(makeLive = null) {
    try {
        const blocks = [...document.querySelectorAll('script[type="application/json"][data-market]')], cache = new Map();
        if (!blocks.length) throw new Error('tidak ada blok data pasar');
        const get = (id) => {
            if (cache.has(id)) return cache.get(id);
            const el = blocks.find((b) => b.getAttribute('data-market') === id);
            if (!el) throw new Error('pasar ' + id + ' tidak ada di berkas ini');
            const data = JSON.parse(el.textContent);
            if (!data || data.v !== 1 || !data.bench || !Array.isArray(data.stocks)) throw new Error('bentuk data ' + id + ' tidak dikenal');
            cache.set(id, data); return data;
        };
        init(blocks.map((b) => ({ market: b.getAttribute('data-market'), short: b.getAttribute('data-short') || b.getAttribute('data-market'), name: b.getAttribute('data-name') || '', fetched: b.getAttribute('data-fetched') || '', last: +b.getAttribute('data-last') || 0 })), get, makeLive);
    } catch (e) {
        $('isi').innerHTML = '<section class="wrap flag g mt12"><b>Data pasar di berkas ini tidak terbaca.</b> ' + esc(e && e.message) + '. Unduh ulang berkasnya.</section>';
    }
}
