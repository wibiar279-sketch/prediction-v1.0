// Bus peristiwa kecil: lapisan data, AI, dan kuantum mengumumkan "ada yang berubah"; lapisan tampilan yang memutuskan apa yang digambar ulang.
// Dengan begini modul data tidak perlu mengimpor modul tampilan (arah ketergantungan selalu ke bawah: ui → ai → data → domain → core).
const subs = new Map();
export const on = (evt, fn) => { if (!subs.has(evt)) subs.set(evt, []); subs.get(evt).push(fn); };
export const emit = (evt, ...args) => { (subs.get(evt) || []).forEach((fn) => fn(...args)); };
