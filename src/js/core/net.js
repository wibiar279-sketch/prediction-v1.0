
// ---------- jaringan ----------
export async function getJson(url, ms, opt) {
    const ac = new AbortController(), t = setTimeout(() => ac.abort(), ms || 15000);
    try {
        const r = await fetch(url, Object.assign({ signal: ac.signal }, opt || {}));
        if (!r.ok) { const e = new Error('HTTP ' + r.status); e.status = r.status; throw e; }
        return await r.json();
    } finally { clearTimeout(t); }
}
export function errTxt(e) {
    if (!e) return 'gagal';
    if (e.name === 'AbortError') return 'terlalu lama, dibatalkan';
    if (e.status === 429) return 'ditolak karena terlalu sering meminta (coba lagi beberapa menit)';
    if (e.status === 401 || e.status === 403) return 'ditolak (' + e.status + ')';
    if (e.status) return 'galat ' + e.status;
    return 'tidak terjangkau dari jaringan ini';
}
