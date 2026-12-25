export const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export const fin = (x) => typeof x === 'number' && Number.isFinite(x);
export const numOr = (x) => { const n = typeof x === 'string' && x.trim() === '' ? NaN : Number(x); return Number.isFinite(n) ? n : null; };
export const low = (s) => String(s == null ? '' : s).toLowerCase().trim();
export const cap1 = (s) => { s = String(s == null ? '' : s); return s.charAt(0).toUpperCase() + s.slice(1); };
export const isObj = (o) => !!o && typeof o === 'object' && !Array.isArray(o);
// Salin hanya kunci yang dikenal ke objek tanpa prototipe: kunci aneh seperti "__proto__" tidak ikut.
export function pickKeys(o, keys) { const out = Object.create(null); if (isObj(o)) keys.forEach((k) => { if (Object.prototype.hasOwnProperty.call(o, k)) out[k] = o[k]; }); return out; }
export const str = (s, n) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, n);
// Jalankan tugas dengan paling banyak `n` berjalan bersamaan (supaya tidak membanjiri sumber data)
export async function pool(items, n, fn) {
    let i = 0;
    const run = async () => { while (i < items.length) { const it = items[i++]; try { await fn(it); } catch (e) { /* tiap tugas mencatat galatnya sendiri */ } } };
    await Promise.all(Array.from({ length: Math.min(n, items.length) }, run));
}
// Kunci Claude yang salah tempel ke isian lain dikenali di mana pun letaknya (berkutip, atau sesudah "ANTHROPIC_API_KEY=").
export const miripKunciClaude = (s) => /sk-ant-/i.test(String(s || '')) || /^["'\s]*sk-/i.test(String(s || ''));
// Yang lebih panjang dari batas dipotong di batas kata dan diberi "…": tanpa tanda itu "…membantah kabar" bisa terbaca terbalik.
export function potong(t, max) {
    const s = String(t == null ? '' : t).replace(/\s+/g, ' ').trim(); if (s.length <= max) return s;
    const p = s.slice(0, max - 1), i = p.lastIndexOf(' '); return (i > max * 0.6 ? p.slice(0, i) : p).trimEnd() + '…';
}
