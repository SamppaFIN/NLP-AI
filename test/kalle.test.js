import test from 'node:test';
import assert from 'node:assert/strict';
import { findFeelings, findTopics, localReply, localSummary, reflect } from '../js/kalle.js';
import { personas } from '../js/personas.js';

const talk = (persona, lines) => {
  const messages = [];
  for (const text of lines) {
    messages.push({ role: 'user', text });
    messages.push({ role: 'assistant', text: localReply(messages, persona) });
  }
  return messages;
};

test('peilaa minä-muodon sinä- ja te-muotoon', () => {
  assert.equal(reflect('Minä en jaksa sanoa vastaan'), 'et jaksa sanoa vastaan');
  assert.equal(reflect('Olen huolissani äidistäni'), 'olet huolissasi äidistäsi');
  assert.equal(reflect('Haluaisin olla enemmän lasteni kanssa', true), 'haluaisitte olla enemmän lastenne kanssa');
});

test('jättää peilaamatta, kun ei osaa taivuttaa', () => {
  assert.equal(reflect('Harrastan joka päivä musiikkia'), null);
  assert.equal(reflect('Vaimoni sanoo niin'), null);
  assert.equal(reflect('Ihan sama'), null);
});

test('ankara itsearvio ei koskaan palaa toteamuksena', () => {
  for (const id of Object.keys(personas)) {
    const messages = talk(id, ['Olen täysin arvoton ihminen', 'Olen ihan tyhmä ja ruma', 'Minä olen huono ihminen aina']);
    for (const m of messages.filter((x) => x.role === 'assistant')) assert.doesNotMatch(m.text, /(^|[.!?] )(Olet|Olette|Sinä olet) /, `${id}: ${m.text}`);
  }
});

test('tunnistaa aiheet ja tunteet, mutta ei kielteistä iloa', () => {
  assert.deepEqual(findTopics('Pomo huusi töissä').map((t) => t.id), ['työ']);
  assert.deepEqual(findFeelings('Minua ahdistaa').map((f) => f.word), ['ahdistusta']);
  assert.deepEqual(findFeelings('En ole pitkään aikaan ollut onnellinen'), []);
  assert.deepEqual(findTopics('Se on yksinkertaista'), []);
});

test('kriisi ohittaa kaikki tyylit', () => {
  for (const id of Object.keys(personas)) assert.match(localReply([{ role: 'user', text: 'En halua enää elää' }], id), /09 2525 0111/);
});

test('ei toista samaa kysymystä peräkkäisissä vastauksissa', () => {
  for (const id of Object.keys(personas)) {
    const replies = talk(id, Array.from({ length: 8 }, (_, i) => `Tänään satoi vettä ja kävin kaupassa numero ${i}`)).filter((m) => m.role === 'assistant').map((m) => m.text);
    assert.equal(new Set(replies).size, replies.length, id);
  }
});

test('Kalle teitittelee', () => {
  const text = talk('kalle', ['Olen väsynyt töistä', 'En tiedä mitä tehdä', 'Minä en jaksa sanoa vastaan', 'niin', 'Äitini soittaa joka päivä']).filter((m) => m.role === 'assistant').map((m) => m.text).join(' ');
  assert.doesNotMatch(text, /\b(sinä|sinun|sinulla|sinulle|haluat|voisit|olet)\b/i);
});

test('yhteenveto perustuu käyttäjän omiin sanoihin', () => {
  const s = localSummary([{ role: 'user', text: 'Töissä on kiire.' }, { role: 'assistant', text: 'x' }, { role: 'user', text: 'Pelkään, että pomo irtisanoo minut ensi kuussa.' }]);
  assert.match(s.brought, /työstä/);
  assert.match(s.brought, /pelkoa/);
  assert.match(s.surfaced, /Pelkään, että pomo irtisanoo minut ensi kuussa\./);
  assert.ok(s.carry);
  assert.equal(localSummary([]), null);
});
