import { CFG, DAY, YEAR } from '../config.js';
import { S } from '../core/state.js';
import { LS, lsSet } from '../core/storage.js';
import { fin, isObj } from '../core/util.js';
import { pxAt } from '../domain/scoring.js';

// ---------- rapor ramalan: dinilai sendiri oleh halaman setelah jatuh tempo ----------
export function fcGrade(now) {
    let ch = false;
    S.fc.forEach((f) => {
        if (!isObj(f) || !Array.isArray(f.res) || !Array.isArray(f.p)) return;
        const h = S.hist[f.sym], b = S.hist.BTC, due = f.ts + CFG.FC_DUE;
        if (now >= due && f.res[0] == null && h && h.ks && h.last >= due - 8 * DAY) {
            const p1 = pxAt(h, due), b1 = b && b.ks ? pxAt(b, due) : null;
            if (p1 && f.px) { f.res[0] = p1 > f.px ? 1 : 0; ch = true; if (b1 && f.btc) f.res[1] = p1 / f.px > b1 / f.btc ? 1 : 0; }
        }
        if (now >= f.ts + 3 * YEAR && f.res[2] == null && S.mk[f.sym] && S.mk[f.sym].rank) { f.res[2] = S.mk[f.sym].rank <= 100 ? 1 : 0; ch = true; }
    });
    if (ch) lsSet(LS.fc, S.fc);
}
export function fcStats() {
    return [0, 1, 2].map((q) => { let n = 0, s = 0; S.fc.forEach((f) => { if (f && Array.isArray(f.res) && f.res[q] != null && Array.isArray(f.p) && fin(f.p[q])) { n++; s += Math.pow(f.p[q] / 100 - f.res[q], 2); } }); return { n, brier: n ? s / n : null }; });
}
