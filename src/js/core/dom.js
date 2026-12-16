
// ---------- pembantu umum ----------
export const $ = (id) => document.getElementById(id);
export const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export function setHtml(id, html) { const el = $(id); if (el && el.__h !== html) { el.innerHTML = html; el.__h = html; } }
export function setText(id, t) { const el = $(id); if (el && el.textContent !== t) el.textContent = t; }
export const safeUrl = (u) => /^https?:\/\/[^\s"'<>]+$/i.test(String(u || '')) ? String(u) : '';
export const hostOf = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (e) { return ''; } };
export const cssVar = (name) => { try { return getComputedStyle(document.body).getPropertyValue(name).trim() || '#6B4EE6'; } catch (e) { return '#6B4EE6'; } };
