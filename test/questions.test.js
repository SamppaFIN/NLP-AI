import test from 'node:test';
import assert from 'node:assert/strict';
import { personas, questions, questionText } from '../js/personas.js';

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

test('Kalle kysyy alkuperäiset kysymykset sanasta sanaan', () => {
  assert.deepEqual(questions.map((_, i) => questionText(i, 'kalle')), ORIGINAL);
});

test('muut kortit kysyvät samat kysymykset sinutellen', () => {
  for (const id of Object.keys(personas).filter((k) => k !== 'kalle')) {
    questions.forEach((_, i) => {
      const text = questionText(i, id);
      assert.doesNotMatch(text, /tte\b|nne\b|teille/, `${id}: ${text}`);
      assert.equal(text.split(' ')[0], ORIGINAL[i].split(' ')[0]);
    });
  }
});
