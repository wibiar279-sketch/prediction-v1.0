// ---------- penyimpanan di browser (selalu dibaca dengan hati-hati: isi bisa rusak atau diubah) ----------
export function lsGet(key, fb) { try { const v = JSON.parse(localStorage.getItem(key) || 'null'); return v == null ? fb : v; } catch (e) { return fb; } }
export function lsSet(key, v) { try { localStorage.setItem(key, JSON.stringify(v)); return true; } catch (e) { return false; } }

// ---------- keadaan halaman ----------
export const LS = { man: 'i1_manual_v1', th: 'i1_thesis_v1', ai: 'i1_ai_v1', fc: 'i1_forecast_v1', cfg: 'i1_cfg_v1', key: 'i1_ai_key', keyDel: 'i1_ai_key_hapus', cgk: 'i1_cg_key', cache: 'i2_cache_v1', custom: 'i1_custom_v1', bud: 'i1_ai_budget_v1', bkt: 'i1_basket_v1', tre: 'i1_treasury_v1', makro: 'i2_makro_v1', klik: 'i2_klik_v1', klog: 'i2_klik_ramalan_v1', hist: 'i2_hist_v1' };      // catatan pengguna (isian, tesis, keranjang, kunci) sengaja memakai nama yang sama dengan i1 supaya terbawa
