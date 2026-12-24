import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';

const memory = new Map();
const spoken = [];
let voices = [];
let device = 'ok'; // 'ok' | 'blocked' | 'stuck'
globalThis.localStorage = { getItem: (k) => memory.get(k) ?? null, setItem: (k, v) => memory.set(k, String(v)), removeItem: (k) => memory.delete(k) };
globalThis.speechSynthesis = { getVoices: () => [...voices], cancel() {}, resume() {}, speak(u) {
  if (u.volume === 0) return;
  spoken.push(u);
  if (device === 'blocked') setTimeout(() => u.onerror?.({ error: 'not-allowed' }), 1);
  if (device === 'ok') setTimeout(() => { u.onstart?.(); u.onend?.(); }, 1);
} };
globalThis.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; } };
const played = [];
globalThis.AudioContext = class {
  state = 'running'; currentTime = 0; destination = {};
  createBuffer(_, length, rate) { return { duration: length / rate, copyToChannel() {} }; }
  createBufferSource() { return { connect() {}, stop() {}, start(at) { played.push({ at, duration: this.buffer.duration }); setTimeout(() => this.onended?.(), 2); } }; }
};
const { createSpeaker, pcmToFloat, pickVoice, readerChoice } = await import('../js/voice.js');
const { store } = await import('../js/store.js');

const v = (name, lang = 'fi-FI') => ({ name, lang });
const pcm = (samples) => new Response(new Uint8Array(samples * 2), { headers: { 'content-type': 'audio/pcm;rate=24000' } });
const read = (text, parts = [text]) => new Promise((resolve) => {
  const errors = [];
  const speaker = createSpeaker({ onEnd: () => resolve(errors), onError: (e) => errors.push(e.message) });
  speaker.begin({ gender: 'female', rate: 1, cloud: 'Sulafat' });
  parts.forEach((p, i) => speaker.feed(p, i === parts.length - 1));
});
const connect = () => store.apiKey.set('sk-or-v1-testiavain');
beforeEach(() => { device = 'ok'; memory.clear(); spoken.length = 0; played.length = 0; voices = [v('Microsoft Heidi'), v('Google suomi')]; });

test('PCM kestää keskeltä näytettä katkeavan palan', () => {
  const a = pcmToFloat(Uint8Array.from([0x00, 0x40, 0xff]));
  assert.deepEqual([...a.samples], [0.5]);
  const b = pcmToFloat(Uint8Array.from([0x7f]), a.carry);
  assert.ok(Math.abs(b.samples[0] - 1) < 0.001);
  assert.equal(b.carry, null);
});

test('lukija: luonnollinen vain OpenRouterin kanssa, oma valinta voittaa', () => {
  assert.equal(readerChoice(), 'device');
  connect();
  assert.equal(readerChoice(), 'cloud');
  store.voice.set('auto'); // vanhan version oletus
  assert.equal(readerChoice(), 'cloud');
  store.voice.set('device');
  assert.equal(readerChoice(), 'device');
  store.voice.set('cloud:Achernar');
  assert.equal(readerChoice(), 'cloud:Achernar');
  store.prefs.set({ provider: 'local' });
  assert.equal(readerChoice(), 'device');
});

test('laitteen äänistä valitaan luonnollisin, ei vieraskielistä', () => {
  voices = [v('Microsoft Heidi'), v('Filipino', 'fil-PH'), v('Microsoft Harri Online (Natural)'), v('Microsoft Noora Online (Natural)')];
  assert.match(pickVoice('female').name, /Noora/);
  assert.match(pickVoice('male').name, /Harri/);
  voices = [v('Filipino', 'fil-PH')];
  assert.equal(pickVoice('female'), null);
});

test('laitteen ääni lukee lauseittain eikä muuta äänenkorkeutta', async () => {
  await read('Hei. Mitä kuuluu? Hyvää', ['Hei. Mi', 'Hei. Mitä kuuluu? Hy', 'Hei. Mitä kuuluu? Hyvää']);
  assert.deepEqual(spoken.map((u) => u.text), ['Hei.', 'Mitä kuuluu?', 'Hyvää']);
  assert.ok(spoken.every((u) => u.pitch === undefined));
});

test('luonnollinen ääni: ensin yksi lause, sitten loput, oikealla äänellä', async () => {
  connect();
  const sent = [];
  globalThis.fetch = async (url, init) => { sent.push({ url, ...JSON.parse(init.body) }); return pcm(12000); };
  const text = 'Hei. Tuo kuulostaa todella raskaalta. Mitä tarvitsisit nyt? Kerro vain.';
  assert.deepEqual(await read(text, ['Hei. Tuo', 'Hei. Tuo kuulostaa todella raskaalta. Mitä', text]), []);
  assert.deepEqual(sent.map((s) => s.input), ['Hei. Tuo kuulostaa todella raskaalta.', 'Mitä tarvitsisit nyt? Kerro vain.']);
  assert.equal(sent[0].url, 'https://openrouter.ai/api/v1/audio/speech');
  assert.equal(sent[0].voice, 'Sulafat');
  assert.deepEqual(sent[0].provider, { data_collection: 'deny' });
  assert.equal(spoken.length, 0);
  assert.ok(played[1].at >= played[0].at + played[0].duration, 'palat eivät soi päällekkäin');
});

test('kun verkkoääni pettää, laite lukee kaiken ja virhe kerrotaan kerran', async () => {
  connect();
  globalThis.fetch = async () => Response.json({ error: { message: 'x' } }, { status: 402 });
  const errors = await read('Tuo kuulostaa todella raskaalta. Mitä tarvitsisit nyt?', ['Tuo kuulostaa todella raskaalta. ', 'Tuo kuulostaa todella raskaalta. Mitä tarvitsisit nyt?']);
  assert.equal(errors.length, 1);
  assert.match(errors[0], /saldo/);
  assert.deepEqual(spoken.map((u) => u.text), ['Tuo kuulostaa todella raskaalta.', 'Mitä tarvitsisit nyt?']);
});

test('puhe ei jää pois hiljaa: esto, puuttuva ääni ja jumiutunut jono kerrotaan', async (t) => {
  device = 'blocked';
  const blocked = await read('Hei. Mitä kuuluu?');
  assert.equal(blocked.length, 1);
  assert.match(blocked[0], /Selain esti/);

  voices = [v('Samantha', 'en-US')];
  assert.deepEqual(await read('Hei.'), ['Laitteessasi ei ole suomenkielistä ääntä.']);
  connect();
  globalThis.fetch = async () => Response.json({ error: { message: 'No endpoints found matching your data policy' } }, { status: 404 });
  const refused = await read('Tuo kuulostaa todella raskaalta.');
  assert.equal(refused.length, 1);
  assert.match(refused[0], /yksityisyysehtoasi.*En siis voi lukea/);
  assert.doesNotMatch(refused[0], /Luen laitteen/);

  store.apiKey.set('');
  voices = [v('Satu')];
  device = 'stuck';
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const waiting = read('Hei.');
  for (let i = 0; i < 20; i += 1) await Promise.resolve();
  t.mock.timers.tick(5000);
  assert.match((await waiting)[0], /ei käynnistynyt/);
});
