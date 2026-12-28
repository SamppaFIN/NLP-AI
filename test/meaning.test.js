import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { chunks, meaningReady, score, soundsWorrying } from '../js/meaning.js';
import trained from '../js/meaning-weights.js';
import { crisisCard, crisisTurn } from '../js/crisis.js';
import { buildPayload } from '../js/payload.js';

test('pitkä viesti luetaan kolmen virkkeen paloina', () => {
  assert.deepEqual(chunks('Yksi. Kaksi! Kolme? Neljä'), ['Yksi. Kaksi! Kolme?', 'Neljä']);
  assert.deepEqual(chunks('ilman välimerkkejä'), ['ilman välimerkkejä']);
  assert.ok(chunks('Virke. '.repeat(100)).length <= 5);
});

test('painot sopivat vektorimalliin', () => {
  assert.equal(trained.weights.length, 768);
  assert.ok(Number.isFinite(score(new Array(768).fill(0.01), trained)) && Number.isFinite(trained.limit));
});

test('ilman ladattua mallia ei tehdä mitään', async () => {
  assert.equal(meaningReady(), false);
  assert.equal(await soundsWorrying('Mitä tahansa'), false);
});

test('varovainen tukikortti kerrotaan tekoälylle, mutta kortti itse ei mene viesteihin', () => {
  const session = { persona: 'kalle', series: 'peili', messages: [{ role: 'user', text: 'Hei' }] };
  const calm = buildPayload(session);
  session.messages.push({ role: 'help', kind: 'unsure' });
  const worried = buildPayload(session);
  assert.equal(worried.length, calm.length);
  assert.ok(!calm[0].content.includes('merkkejä kriisistä'));
  assert.ok(worried[0].content.includes('merkkejä kriisistä'));
});

test('sivu sallii moottorin osoitteet, ja palvelutyöntekijä tallentaa uudet tiedostot', () => {
  const page = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  for (const need of ["'wasm-unsafe-eval'", 'worker-src', 'https://huggingface.co']) assert.ok(page.includes(need), need);
  const worker = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
  for (const file of readdirSync(new URL('../js/', import.meta.url))) assert.ok(worker.includes(`'${file.replace('.js', '')}'`), file);
});

test('varma kriisi ja varovainen kortti toimivat yhdessä', () => {
  const messages = [{ role: 'user', text: 'Mikään ei tunnu miltään' }, { role: 'help', kind: 'unsure' }, { role: 'assistant', text: 'Kerro lisää.' }, { role: 'user', text: 'Haluan kuolla' }];
  assert.equal(crisisCard(messages), 'suicide', 'varovainen kortti ei estä varmaa korttia');
  assert.equal(crisisTurn(messages.slice(0, 3)), null, 'arvaus ei käynnistä kriisitilaa');
});
