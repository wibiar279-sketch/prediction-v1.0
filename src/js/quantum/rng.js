
// Pengacak berbenih (mulberry32): data yang sama selalu memberi angka yang sama, jadi hasil lab bisa diulang dan diperiksa.
export function rngOf(seed) { let a = seed >>> 0; const imul = Math.imul; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = imul(t ^ (t >>> 15), t | 1); t ^= t + imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export function hashStr(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
