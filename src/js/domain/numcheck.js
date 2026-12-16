import { fin, isObj } from '../core/util.js';

// ---------- pemeriksa angka (v2.2): angka di kalimat AI yang TIDAK ditemukan di data yang dikirim ----------
//  Kasar dan hanya memberi tanda, tidak menolak: angka bisa saja hasil hitungan AI sendiri (selisih, kelipatan).
//  "42,9" dan "42.9" dibaca dua cara (koma atau titik sebagai desimal). Angka besar dicocokkan juga dalam ribu, juta, miliar, triliun.
const NUM_SKIP = { 0: 1, 1: 1, 2: 1, 3: 1, 4: 1, 5: 1, 6: 1, 7: 1, 8: 1, 9: 1, 10: 1, 12: 1, 14: 1, 20: 1, 25: 1, 30: 1, 50: 1, 52: 1, 70: 1, 100: 1 };   // tahun, bulan, minggu, ambang RSI, garis tengah: bukan klaim data
function numForms(raw) {
    const t = String(raw).replace(/[.,]+$/, ''), out = [];
    if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(t) || /^\d+(,\d+)?$/.test(t)) { const x = t.replace(/\./g, '').replace(',', '.'); out.push({ v: Number(x), d: (x.split('.')[1] || '').length }); }
    if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(t) || /^\d+\.\d+$/.test(t)) { const x = t.replace(/,/g, ''); out.push({ v: Number(x), d: (x.split('.')[1] || '').length }); }
    return out.filter((f) => fin(f.v));
}
const numTokens = (text) => String(text == null ? '' : text).match(/\d[\d.,]*\d|\d/g) || [];
export function numsInSheet(sheet) {
    const set = [], add = (v) => { if (fin(v)) set.push(Math.abs(v)); };
    (function walk(o) {
        if (typeof o === 'number') add(o);
        else if (typeof o === 'string') numTokens(o).forEach((tk) => numForms(tk).forEach((f) => add(f.v)));
        else if (Array.isArray(o)) o.forEach(walk);
        else if (isObj(o)) Object.keys(o).forEach((k) => walk(o[k]));
    })(sheet);
    return set;
}
export function numsMissing(text, set) {
    const miss = [];
    numTokens(text).forEach((tk) => {
        const forms = numForms(tk);
        if (!forms.length) return;
        const ok = forms.some((f) => {
            if (f.d === 0 && (NUM_SKIP[f.v] || (f.v >= 2009 && f.v <= 2045))) return true;
            const p10 = Math.pow(10, f.d);
            return set.some((sv) => [1, 1e3, 1e6, 1e9, 1e12].some((k) => { const q = sv / k; return (k === 1 || q >= 1) && (Math.round(q * p10) / p10 === f.v || Math.abs(q - f.v) <= 0.01 * Math.abs(q)); }));
        });
        if (!ok && miss.indexOf(tk) < 0) miss.push(tk);
    });
    return miss.slice(0, 6);
}
