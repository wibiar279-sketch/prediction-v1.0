import test from 'node:test';
import assert from 'node:assert/strict';
import { echoContent, sseFeed, sseNew, sseResult, sseSplit } from '../src/js/ai/sse.js';
import { aiCostOf } from '../src/js/ai/budget.js';
import { costOf } from '../tools/agent/lib.mjs';

const ev = (o) => `event: ${o.type}\ndata: ${JSON.stringify(o)}\n\n`;
const STREAM = [
    { type: 'message_start', message: { id: 'msg_1', type: 'message', role: 'assistant', model: 'claude-sonnet-5-5', content: [], stop_reason: null, usage: { input_tokens: 1200, output_tokens: 1 } } },
    { type: 'content_block_start', index: 0, content_block: { type: 'thinking', thinking: '' } },
    { type: 'content_block_delta', index: 0, delta: { type: 'signature_delta', signature: 'sig==' } },
    { type: 'content_block_stop', index: 0 },
    { type: 'content_block_start', index: 1, content_block: { type: 'server_tool_use', id: 'srvtoolu_1', name: 'web_search', input: {} } },
    { type: 'content_block_delta', index: 1, delta: { type: 'input_json_delta', partial_json: '{"query":"sol' } },
    { type: 'content_block_delta', index: 1, delta: { type: 'input_json_delta', partial_json: 'ana etf"}' } },
    { type: 'content_block_stop', index: 1 },
    { type: 'content_block_start', index: 2, content_block: { type: 'web_search_tool_result', tool_use_id: 'srvtoolu_1', content: [{ type: 'web_search_result', url: 'https://contoh.org/a', title: 'A' }] } },
    { type: 'content_block_stop', index: 2 },
    { type: 'ping' },
    { type: 'content_block_start', index: 3, content_block: { type: 'text', text: '' } },
    { type: 'content_block_delta', index: 3, delta: { type: 'citations_delta', citation: { type: 'web_search_result_location', url: 'https://contoh.org/a', title: 'A', cited_text: 'x' } } },
    { type: 'content_block_delta', index: 3, delta: { type: 'text_delta', text: 'Halo ' } },
    { type: 'content_block_delta', index: 3, delta: { type: 'text_delta', text: 'dunia — “kutipan”.' } },
    { type: 'content_block_stop', index: 3 },
    { type: 'message_delta', delta: { stop_reason: 'end_turn', stop_sequence: null }, usage: { output_tokens: 345, server_tool_use: { web_search_requests: 1 } } },
    { type: 'message_stop' },
];

test('aliran SSE dirakit menjadi jawaban utuh, walau terpotong di sembarang tempat', () => {
    const raw = STREAM.map(ev).join('');
    for (const size of [1, 7, 64, 100000]) {
        const st = sseNew(); let buf = '';
        // potongan per BYTE (bukan per huruf) supaya huruf multibita seperti “ ikut teruji
        const bytes = new TextEncoder().encode(raw), dec = new TextDecoder();
        for (let i = 0; i < bytes.length; i += size) { buf += dec.decode(bytes.slice(i, i + size), { stream: true }); const p = sseSplit(buf); buf = p.rest; p.events.forEach((e) => sseFeed(st, e)); }
        assert.ok(st.done && !st.err, 'selesai pada potongan ' + size);
        const m = sseResult(st);
        assert.equal(m.stop_reason, 'end_turn');
        assert.equal(m.model, 'claude-sonnet-5-5');
        assert.deepEqual(m.usage, { input_tokens: 1200, output_tokens: 345, server_tool_use: { web_search_requests: 1 } });
        assert.equal(m.content.length, 4);
        assert.equal(m.content[0].signature, 'sig==');
        assert.deepEqual(m.content[1].input, { query: 'solana etf' });
        assert.equal(m.content[2].content[0].url, 'https://contoh.org/a');
        assert.equal(m.content[3].text, 'Halo dunia — “kutipan”.');
        assert.equal(m.content[3].citations[0].url, 'https://contoh.org/a');
        assert.equal(st.searches, 1);
        assert.equal(st.chars, 'Halo dunia — “kutipan”.'.length);
    }
});

test('aliran yang putus atau membawa galat tidak dianggap selesai', () => {
    const st = sseNew();
    sseSplit(STREAM.slice(0, 5).map(ev).join('')).events.forEach((e) => sseFeed(st, e));
    assert.equal(st.done, false);
    sseFeed(st, { type: 'error', error: { type: 'overloaded_error', message: 'Overloaded' } });
    assert.equal(st.err.type, 'overloaded_error');
    assert.equal(sseResult(sseNew()), null);
    assert.deepEqual(sseSplit('data: {rusak\n\ndata: {"type":"ping"}\n\ndata: {"ty').events, [{ type: 'ping' }]);
});

test('echoContent: setelah model cadangan mengambil alih, blok berpikir dan alat tak berpasangan sebelum batas dibuang', () => {
    const c = [{ type: 'thinking', thinking: '' }, { type: 'server_tool_use', id: 'a' }, { type: 'web_search_tool_result', tool_use_id: 'a' }, { type: 'server_tool_use', id: 'b' }, { type: 'text', text: 'x' },
        { type: 'fallback' }, { type: 'thinking', thinking: '' }, { type: 'text', text: 'y' }];
    assert.deepEqual(echoContent(c).map((b) => b.type + (b.id || '')), ['server_tool_usea', 'web_search_tool_result', 'text', 'fallback', 'thinking', 'text']);
    const plain = [{ type: 'thinking' }, { type: 'text', text: 'z' }];
    assert.equal(echoContent(plain), plain);
});

test('aiCostOf: tarif per model, pencarian, dan token simpanan', () => {
    const u = { input_tokens: 1e6, output_tokens: 1e5, server_tool_use: { web_search_requests: 3 } };
    assert.ok(Math.abs(aiCostOf('claude-sonnet-5-5', u) - (2 + 1 + 0.03)) < 1e-9);
    assert.ok(Math.abs(aiCostOf('claude-haiku-5-5', u) - (0.5 + 0.25 + 0.03)) < 1e-9);      // sejuta token masuk melewati batas 100 ribu
    assert.ok(Math.abs(aiCostOf('claude-sonnet-5-5', { cache_read_input_tokens: 1e6, cache_creation_input_tokens: 1e6 }) - (0.2 + 2.5)) < 1e-9);
    assert.equal(aiCostOf('model-entah', u), null);
});

test('aiCostOf: Haiku di atas 100 ribu token masuk memakai tarif jenjang yang sama dengan agen riset', () => {
    const u = (i, x) => Object.assign({ input_tokens: i, output_tokens: 5000, server_tool_use: { web_search_requests: 3 } }, x), dekat = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, a + ' ≠ ' + b);
    for (const n of [9e4, 1e5, 100001, 1.5e5]) dekat(aiCostOf('claude-haiku-5-5', u(n)), costOf({ in: n, out: 5000, search: 3, big: n > 1e5 ? { in: n, out: 5000 } : null }, 'claude-haiku-5-5'));
    dekat(aiCostOf('claude-haiku-5-5', u(1.5e5)), 0.1175); dekat(aiCostOf('claude-haiku-5-5', u(9e4)), 0.0415);
    // token simpanan ikut menentukan jenjang, walau tarifnya sendiri berbeda
    dekat(aiCostOf('claude-haiku-5-5', u(2e4, { cache_read_input_tokens: 9e4 })), (2e4 + 9e3) * 0.5 / 1e6 + 5000 * 2.5 / 1e6 + 0.03);
    dekat(aiCostOf('claude-haiku-5-5', u(2e4, { cache_creation_input_tokens: 9e4 })), (2e4 + 1.25 * 9e4) * 0.5 / 1e6 + 5000 * 2.5 / 1e6 + 0.03);
    dekat(aiCostOf('claude-sonnet-5-5', u(1.5e5)), 0.3 + 0.05 + 0.03);
});
