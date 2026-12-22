// Pembantu tampilan yang dipakai bersama oleh halaman saham (ui/equity.js) dan blok riset (ui/research.js).
import { esc } from '../core/dom.js';
import { BLN, nf, pct } from '../core/numfmt.js';
import { fin } from '../core/util.js';
import { weekMonday } from '../domain/equity.js';

export const TONE = { up: 'ok', warn: 'wrn', dn: 'no', acc: 'acc', mute: 'wait' };
export const VTONE = { up: 'v-up', warn: 'v-warn', dn: 'v-dn', acc: 'v-acc', mute: '' };
export const dayStr = (day) => { const d = new Date(day * 864e5); return d.getUTCDate() + ' ' + BLN[d.getUTCMonth()] + ' ' + d.getUTCFullYear(); };
export const wkStr = (w) => { const d = new Date(weekMonday(w) * 864e5); return BLN[d.getUTCMonth()] + ' ' + d.getUTCFullYear(); };
export const p0 = (x) => pct(x, 0), p1 = (x) => pct(x, 1);
export const share = (p) => (fin(p) ? nf(p * 100, p > 0 && p < 0.095 ? 1 : 0) + '%' : '–');
export const cls = (x) => (!fin(x) || Math.abs(x) < 0.005 ? '' : x > 0 ? 'up' : 'dn');
export const chip = (c, t, title) => `<span class="chip ${c}"${title ? ` title="${esc(title)}"` : ''}>${esc(t)}</span>`;
export const tile = (k, v, s) => `<div class="tile"><div class="k">${k}</div><div class="v num">${v}</div><div class="s">${s}</div></div>`;
export const verdict = (tone, title, text, raw = false) => `<div class="verdict ${VTONE[tone] || ''} mt8"><div class="vi" aria-hidden="true">${tone === 'up' ? '✓' : tone === 'dn' || tone === 'warn' ? '!' : 'i'}</div><div><div class="vt">${esc(title)}</div><div class="ink2 mt4"${raw ? ' data-raw' : ''}>${esc(text)}</div></div></div>`;
