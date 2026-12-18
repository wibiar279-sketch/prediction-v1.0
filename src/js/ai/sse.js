// ---------- Jawaban beraliran (SSE) dirakit menjadi bentuk yang sama dengan jawaban biasa ----------
//  Mengapa beraliran: riset dengan pencarian web bisa berjalan beberapa menit. Sambungan yang diam selama itu sering diputus
//  jaringan atau browser; dengan aliran, data terus mengalir dan halaman bisa menunjukkan kemajuan.
//  Fungsi di berkas ini murni (tanpa jaringan, tanpa DOM) supaya bisa diuji di Node.
// Memecah penyangga teks menjadi peristiwa yang sudah lengkap; sisanya (peristiwa yang belum selesai) dikembalikan untuk disambung.
export function sseSplit(buf) {
    const events = [], parts = buf.replace(/\r\n/g, '\n').split('\n\n'), rest = parts.pop();
    for (const part of parts) {
        const data = part.split('\n').filter((l) => l.startsWith('data:')).map((l) => l.slice(5).trimStart()).join('\n');
        if (!data) continue;
        try { const o = JSON.parse(data); if (o && typeof o === 'object') events.push(o); } catch (e) { /* baris yang rusak dilewati; pemeriksaan "selesai" di bawah yang menangkapnya */ }
    }
    return { events, rest };
}
export const sseNew = () => ({ msg: null, blocks: [], json: {}, done: false, err: null, chars: 0, searches: 0 });
export function sseFeed(st, ev) {
    const b = st.blocks[ev.index], d = ev.delta || {};
    switch (ev.type) {
    case 'message_start':
        st.msg = Object.assign({}, ev.message, { content: [], usage: Object.assign({}, ev.message && ev.message.usage) });
        break;
    case 'content_block_start':
        st.blocks[ev.index] = Object.assign({}, ev.content_block);
        if (ev.content_block && /tool_use$/.test(ev.content_block.type)) { st.json[ev.index] = ''; if (ev.content_block.type === 'server_tool_use') st.searches++; }
        break;
    case 'content_block_delta':
        if (!b) break;
        if (d.type === 'text_delta') { b.text = (b.text || '') + d.text; st.chars += d.text.length; }
        else if (d.type === 'citations_delta') (b.citations = b.citations || []).push(d.citation);
        else if (d.type === 'input_json_delta') st.json[ev.index] = (st.json[ev.index] || '') + (d.partial_json || '');
        else if (d.type === 'thinking_delta') b.thinking = (b.thinking || '') + (d.thinking || '');
        else if (d.type === 'signature_delta') b.signature = d.signature;
        break;
    case 'content_block_stop':
        if (b && typeof st.json[ev.index] === 'string' && st.json[ev.index]) { try { b.input = JSON.parse(st.json[ev.index]); } catch (e) { /* masukan alat tidak dipakai halaman ini */ } }
        break;
    case 'message_delta':
        if (st.msg) { Object.assign(st.msg, d); st.msg.usage = Object.assign(st.msg.usage || {}, ev.usage); }
        break;
    case 'message_stop': st.done = true; break;
    case 'error': st.err = ev.error || { type: 'error', message: 'galat aliran' }; break;
    default: break;                                         // "ping" dan jenis peristiwa baru diabaikan
    }
}
export const sseResult = (st) => (st.msg ? Object.assign({}, st.msg, { content: st.blocks.filter(Boolean) }) : null);

// Isi giliran asisten yang dikirim balik saat pencarian dilanjutkan ("pause_turn").
//  Aturan API setelah model cadangan mengambil alih (blok "fallback"): blok berpikir dan pemanggilan alat yang belum berpasangan
//  SEBELUM blok itu tidak boleh dikirim balik; blok "fallback" sendiri harus tetap di tempatnya.
export function echoContent(content) {
    const c = Array.isArray(content) ? content : [], at = c.map((b) => b && b.type).lastIndexOf('fallback');
    if (at < 0) return c;
    const paired = new Set(c.filter((b) => b && /_tool_result$/.test(b.type || '')).map((b) => b.tool_use_id));
    return c.filter((b, i) => {
        if (i >= at || !b) return !!b;
        if (b.type === 'thinking' || b.type === 'redacted_thinking' || b.type === 'tool_use') return false;
        if (b.type === 'server_tool_use') return paired.has(b.id);
        return b.type === 'text' || /_tool_result$/.test(b.type || '');
    });
}
