import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';

const memory = new Map();
globalThis.localStorage = { getItem: (k) => memory.get(k) ?? null, setItem: (k, v) => memory.set(k, String(v)), removeItem: (k) => memory.delete(k) };
const { aiReady, chat, connectUrl, currentModel, finishConnect, MODELS, parseSummary, readSse } = await import('../js/ai.js');
const { buildPayload } = await import('../js/payload.js');
const { store } = await import('../js/store.js');
const { personas } = await import('../js/personas.js');
const { series } = await import('../js/series.js');

const stream = (...chunks) => new ReadableStream({ start(c) { for (const x of chunks) c.enqueue(new TextEncoder().encode(x)); c.close(); } });
const piece = (content) => `data: ${JSON.stringify({ choices: [{ delta: { content } }] })}\n\n`;
beforeEach(() => memory.clear());

test('SSE: katkenneet palat, kommentit ja [DONE]', async () => {
  const full = `: OPENROUTER PROCESSING\n\n${piece('Hei ')}${piece('äiti')}data: [DONE]\n\n${piece('ei enää')}`;
  const bytes = new TextEncoder().encode(full);
  const body = new ReadableStream({ start(c) { for (let i = 0; i < bytes.length; i += 7) c.enqueue(bytes.slice(i, i + 7)); c.close(); } });
  const out = [];
  for await (const chunk of readSse(body)) out.push(chunk.choices[0].delta.content);
  assert.deepEqual(out, ['Hei ', 'äiti']);
});

test('chat suoratoistaa ja pyytää yksityisyyttä oletuksena', async () => {
  store.apiKey.set('sk-or-v1-testiavain');
  let sent;
  globalThis.fetch = async (url, init) => { sent = { url, init, body: JSON.parse(init.body) }; return new Response(stream(piece('Moi'), piece(' vaan'), 'data: [DONE]\n\n')); };
  const seen = [];
  assert.equal(await chat([{ role: 'user', content: 'x' }], { onText: (t) => seen.push(t) }), 'Moi vaan');
  assert.deepEqual(seen, ['Moi', 'Moi vaan']);
  assert.equal(sent.url, 'https://openrouter.ai/api/v1/chat/completions');
  assert.equal(sent.init.headers.Authorization, 'Bearer sk-or-v1-testiavain');
  assert.deepEqual(sent.body.provider, { data_collection: 'deny' });
  assert.equal('temperature' in sent.body, false);
});

test('oma palvelin ei saa OpenRouterin avainta', async () => {
  store.apiKey.set('sk-or-v1-testiavain');
  store.prefs.set({ provider: 'local', localUrl: 'http://localhost:11434/v1/', localModel: 'gemma3:12b' });
  let sent;
  globalThis.fetch = async (url, init) => { sent = { url, init }; return new Response(stream(piece('Hei'), 'data: [DONE]\n\n')); };
  await chat([{ role: 'user', content: 'x' }]);
  assert.equal(sent.url, 'http://localhost:11434/v1/chat/completions');
  assert.equal(sent.init.headers.Authorization, undefined);
});

test('virheet selitetään suomeksi', async () => {
  store.apiKey.set('sk-or-v1-testiavain');
  const fail = async (status, message) => {
    globalThis.fetch = async () => new Response(JSON.stringify({ error: { message } }), { status });
    return chat([]).then(() => '', (e) => e.message);
  };
  assert.match(await fail(401, 'No auth'), /avainta/);
  assert.match(await fail(402, ''), /saldo/);
  assert.match(await fail(404, 'No endpoints found matching your data policy'), /yksityisyysehtosi/);
  globalThis.fetch = async () => new Response(stream(piece('Al'), `data: ${JSON.stringify({ error: { code: 502, message: 'x' } })}\n\n`));
  await assert.rejects(chat([]), /häiriö/);
});

test('poistuneet mallit vaihtuvat oletukseen, oma valinta säilyy', () => {
  store.model.set('openai/gpt-4o-mini');
  assert.equal(currentModel(), MODELS[0].id);
  store.model.set('mistralai/mistral-large');
  assert.equal(currentModel(), 'mistralai/mistral-large');
});

test('PKCE: haaste vastaa varmennetta ja avain tallentuu', async () => {
  const url = new URL(await connectUrl('https://example.github.io/NLP-AI/'));
  assert.equal(url.searchParams.get('callback_url'), 'https://example.github.io/NLP-AI/');
  const { verifier } = store.pkce.get();
  const digest = Buffer.from(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))).toString('base64url');
  assert.equal(url.searchParams.get('code_challenge'), digest);
  let body;
  globalThis.fetch = async (_, init) => { body = JSON.parse(init.body); return Response.json({ key: 'sk-or-v1-uusi-avain' }); };
  await finishConnect('koodi');
  assert.deepEqual(body, { code: 'koodi', code_verifier: verifier, code_challenge_method: 'S256' });
  assert.equal(aiReady(), true);
  await assert.rejects(finishConnect('koodi'), /vanheni/); // varmenne on kertakäyttöinen
});

test('viestilista kantaa koko istunnon, alkaa käyttäjästä ja vuorottelee', () => {
  const session = { persona: 'cbt', messages: [
    { role: 'assistant', text: 'Hei' }, { role: 'card', index: 0 }, { role: 'user', text: 'Nimeni on Aino' }, { role: 'assistant', text: 'Hei Aino' },
    { role: 'card', index: 1 }, { role: 'user', text: 'En halua enää elää' }, { role: 'help', kind: 'suicide' },
  ] };
  const [system, ...turns] = buildPayload(session, { memory: 'Puhuit työstä.' });
  assert.equal(system.role, 'system');
  assert.match(system.content, /Puhuit työstä\./);
  assert.match(system.content, /merkkejä kriisistä/);
  assert.ok(system.content.includes(series.peili.questions[1].text));
  assert.deepEqual(turns.map((t) => t.role), ['user', 'assistant', 'user', 'assistant', 'user']);
  assert.ok(turns.some((t) => t.content.includes('Aino')));
});

test('yhteenvedon osat, myös kun malli ei noudata muotoa', () => {
  assert.deepEqual(parseSummary('[TOIT] a\nb\n[ESIIN] c\n\n[MUKAAN] d'), { brought: 'a\nb', surfaced: 'c', carry: 'd' });
  assert.deepEqual(parseSummary('Vapaata tekstiä'), { brought: 'Vapaata tekstiä', surfaced: '', carry: '' });
});

test('istunnot: tallennus, päivitys, poisto ja vioittunut data', () => {
  store.saveSession({ id: 'a', startedAt: 1, messages: [] });
  store.saveSession({ id: 'b', startedAt: 2, messages: [] });
  store.saveSession({ id: 'a', startedAt: 1, messages: [{ role: 'user', text: 'x' }] });
  assert.deepEqual(store.sessions().map((s) => [s.id, s.messages.length]), [['b', 0], ['a', 1]]);
  store.deleteSession('b');
  assert.equal(store.sessions().length, 1);
  localStorage.setItem('terapia_ai_history', '{rikki');
  assert.deepEqual(store.sessions(), []);
});

test('jokainen kortti on täydellinen', () => {
  for (const [id, p] of Object.entries(personas)) for (const key of ['card', 'numeral', 'title', 'name', 'approach', 'about', 'method', 'hello', 'voice']) assert.ok(p[key], `${id}.${key}`);
  for (const p of Object.values(personas)) assert.ok(p.open.length >= 8);
});
