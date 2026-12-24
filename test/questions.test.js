import test from 'node:test';
import assert from 'node:assert/strict';
import { localReply, localSummary } from '../js/kalle.js';
import { buildPayload } from '../js/payload.js';
import { personas, suits } from '../js/personas.js';
import { questionText, series } from '../js/series.js';

// Sanamuodot ovat Kalle Kotipsykiatrin alkuperäiset. Älä muuta niitä muun työn ohessa.
const ORIGINAL = [
  'Miten voitte tänään?',
  'Mikä on tärkeintä elämässänne juuri nyt?',
  'Miltä tuntuu, kun ajattelette tulevaisuutta?',
  'Mitä haluaisitte muuttaa elämässänne?',
  'Mistä saatte iloa ja energiaa?',
  'Mikä on vaikeinta teille tällä hetkellä?',
  'Miten koette itsenne?',
  'Mitä unelmoitte tekevänne, jos voisitte?',
  'Mistä olette kiitollisia?',
  'Minkälaista tukea tarvitsette?',
];
const ids = Object.keys(series);
const user = (text) => ({ role: 'user', text });
const everyText = (s, i) => [...(s.hello ? [s.hello] : []), ...(s.open ?? []), ...(s.short ?? []), ...(s.unsure ?? []), ...(s.comfort ?? [])].map((pair) => pair[i]);
const TE = /tte\b|nne\b|\bteille|\bteidä|\bteistä|\bkertokaa/i;
const SINA = /\bsinu|\bsinä|\bkerro\b|(at|et|it|ut)ko\b/i;

test('yleinen pakka: Kalle kysyy alkuperäiset kysymykset sanasta sanaan', () => {
  assert.deepEqual(series.peili.questions.map((_, i) => questionText(i, 'kalle', 'peili')), ORIGINAL);
  assert.equal(questionText(0, 'kalle'), ORIGINAL[0], 'vanha istunto ilman pakkaa käyttää yleistä');
});

test('jokaisessa pakassa on kymmenen eri kysymystä ja puhuttelu pysyy samana', () => {
  for (const id of ids) {
    const { questions } = series[id];
    assert.equal(new Set(questions.map((x) => x.text)).size, 10, id);
    for (const x of questions) assert.ok(Object.hasOwn(suits, x.suit) && x.text.endsWith('?') && x.formal.endsWith('?'), x.text);
    for (const text of [...questions.map((x) => x.text), ...everyText(series[id], 0)]) assert.doesNotMatch(text, TE, `${id}: ${text}`);
    for (const text of [...questions.map((x) => x.formal), ...everyText(series[id], 1)]) assert.doesNotMatch(text, SINA, `${id}: ${text}`);
  }
});

test('Kotipolku ei testaa muistia, peilaa eikä palaa aiempaan', () => {
  assert.ok(series.kotipolku.questions.every((x) => !/muista|milloin|monta|kuka on/i.test(x.text)));
  const messages = [];
  for (const text of ['En muista', 'Äiti teki pullaa', 'Minua itkettää, on ikävä äitiä', 'Metsä', 'Töissä oli mukavaa', 'Äiti teki pullaa']) {
    messages.push(user(text));
    const reply = localReply(messages, 'carl_rogers', 'kotipolku');
    assert.doesNotMatch(reply, /muistatko|aiemmin|sanoit|puhut |kerroit, että/i, reply);
    assert.ok(reply.length < 90, reply);
    messages.push({ role: 'assistant', text: reply });
  }
  assert.match(messages[1].text, /Ei tarvitse muistaa/);
  assert.match(messages[5].text, /raskaalta/);
  assert.doesNotMatch(messages[3].text, /raskaalta|helppoa/);
});

test('Kajo ei vaadi pitkää vastausta eikä kysy kiitollisuudesta tai unelmista', () => {
  assert.ok(series.kajo.questions.every((x) => !/kiitolli|unelm|miksi/i.test(x.text)));
  assert.match(localReply([user('Huonosti')], 'freud', 'kajo'), /Sekin riittää/);
  assert.match(localReply([user('En tiedä')], 'kalle', 'kajo'), /Ei tarvitse tietää/);
  assert.match(series.kajo.note, /terveyskeskukseen/);
});

test('kriisi tunnistetaan joka pakassa ennen kaikkea muuta', () => {
  for (const id of ids) for (const p of Object.keys(personas)) assert.match(localReply([user('En halua enää elää')], p, id), /09 2525 0111/);
});

test('tekoäly saa pakan ohjeen, yleinen pakka ei lisää mitään', () => {
  const system = (id) => buildPayload({ persona: 'jung', series: id, messages: [{ role: 'card', index: 0 }, user('Hei')] })[0].content;
  assert.ok(system('kajo').includes(series.kajo.prompt));
  assert.ok(system('kotipolku').includes(series.kotipolku.questions[0].text));
  assert.doesNotMatch(system('peili'), /kysymyspakan/);
});

test('yhteenvedon mukaan otettava asia sopii pakkaan', () => {
  assert.equal(localSummary([user('Töissä oli mukavaa')], 'kotipolku').carry, series.kotipolku.carry);
  assert.equal(localSummary([user('En muista'), user('Ihan mukavalta')], 'kotipolku').brought, series.kotipolku.brought);
  assert.equal(localSummary([user('Ihan sama')], 'kajo').carry, series.kajo.carry);
});
