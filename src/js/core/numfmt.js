// Penulis angka yang tidak bergantung pada keadaan halaman (dipakai halaman kripto dan halaman saham).
import { fin } from './util.js';

export const nf = (v, d = 0) => fin(v) ? v.toLocaleString('id-ID', { minimumFractionDigits: d, maximumFractionDigits: d }) : '–';
export function pct(x, d = 1) {                                    // persen bertanda; yang membulat ke nol ditulis tanpa tanda
    if (!fin(x)) return '–';
    const s = nf(Math.abs(x * 100), d);
    return (Math.abs(x * 100) < 0.5 * Math.pow(10, -d) ? '' : x > 0 ? '+' : '−') + s + '%';
}
export const BLN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
