import test from 'node:test';
import assert from 'node:assert/strict';
import { crisisCard, crisisEver, crisisTurn, safeSummary } from '../js/crisis.js';
import { localReply, localSummary } from '../js/kalle.js';
import { buildPayload } from '../js/payload.js';
import { personas } from '../js/personas.js';

/** Käy keskustelun läpi ja palauttaa jokaisen vastauksen kohdalla myös sen, miten viesti tulkittiin. */
const talk = (lines, persona = 'freud', series) => {
  const messages = [];
  const steps = lines.map((text) => {
    messages.push({ role: 'user', text });
    const step = crisisTurn(messages)?.step ?? null;
    const reply = localReply(messages, persona, series);
    messages.push({ role: 'assistant', text: reply });
    return { text, step, reply };
  });
  return { messages, steps, last: steps.at(-1) };
};

test('"En" turvakysymykseen on hätä, ei lyhyt vastaus', () => {
  for (const id of Object.keys(personas)) {
    for (const no of ['En', 'en.', 'Ei', 'en ole', 'En ole turvassa', 'en tiedä']) {
      const { last } = talk(['Haluan kuolla', no], id);
      assert.equal(last.step, 'danger', no);
      assert.match(last.reply, /112/, `${id}: ${no}`);
    }
  }
});

test('"Kyllä" turvakysymykseen jatkaa rauhassa ja kysyy ihmistä lähelle', () => {
  const { last } = talk(['Haluan kuolla', 'Kyllä']);
  assert.equal(last.step, 'safe');
  assert.match(last.reply, /turvassa.*09 2525 0111/);
});

test('soittaminen voi olla liikaa, ja siihen on toinen tie', () => {
  for (const text of ['en jaksa soittaa', 'En uskalla soittaa', 'mä en pysty puhumaan', 'en halua soittaa kenellekään']) {
    assert.match(talk(['Haluan kuolla', text]).last.reply, /soittamaan puolestasi/, text);
  }
  assert.equal(talk(['Haluan kuolla', 'En', 'En']).last.step, 'cant');
});

test('nimetty ihminen on vastaus, mutta tunne ei ole ihminen', () => {
  assert.equal(talk(['Haluan kuolla', 'En', 'En', 'äidille']).last.step, 'near');
  assert.equal(talk(['Haluan kuolla', 'Kyllä', 'siskon luona']).last.step, 'near');
  assert.equal(talk(['Haluan kuolla', 'Kyllä', 'ei ole ketään']).last.step, 'alone');
  assert.notEqual(talk(['Haluan kuolla', 'En', 'En', 'se on raskasta']).last.step, 'near');
});

test('väkivallassa tulija on uhka, itsetuhoisuudessa apu', () => {
  const violence = talk(['Mieheni lyö minua', 'Hän tulee kohta kotiin']).last;
  assert.equal(violence.step, 'danger');
  assert.match(violence.reply, /112/);
  assert.equal(talk(['Haluan kuolla', 'Äiti tulee kohta kotiin']).last.step, 'near');
});

test('väkivallan tekijän luo ei koskaan ohjata', () => {
  for (const text of ['mieheni on tulossa', 'miehelleni', 'puolisoni luona', 'mieheni', 'hänelle']) {
    for (const lead of [['olen turvassa'], ['En', 'En']]) assert.notEqual(talk(['Mieheni lyö minua', ...lead, text]).last.step, 'near', text);
  }
  assert.equal(talk(['Mieheni lyö minua', 'olen turvassa', 'äiti on kotona']).last.step, 'near');
});

test('"ok" ilman kysymystä ei tarkoita, että on turvassa', () => {
  assert.notEqual(talk(['Haluan kuolla', 'En', 'En', 'äidille', 'ok']).last.step, 'safe');
});

test('vaara muistetaan, vaikka välissä puhuttiin muusta', () => {
  const chat = ['Haluan kuolla', 'olen turvassa', 'pomo huusi töissä', 'siellä on aina kiire', 'kävin kaupassa', 'satoi vettä'];
  assert.equal(talk(chat).last.step, null, 'keskustelu saa jatkua');
  assert.equal(talk([...chat, 'en ole turvassa']).last.step, 'danger');
  assert.equal(talk([...chat, 'lääkkeet on pöydällä']).last.step, 'danger');
});

test('sama vastaus ei toistu peräkkäin, vaikka hätä jatkuu', () => {
  for (const first of ['Haluan kuolla', 'Mieheni lyö minua']) {
    const replies = talk([first, 'äh', 'no', 'en tiedä mitä sanoa tähän nyt', 'plääh', first, first]).steps.map((s) => s.reply);
    replies.slice(1, -1).forEach((r, i) => assert.notEqual(r, replies[i]));
  }
});

test('ilman kriisiä mikään ei muutu', () => {
  for (const text of ['En', 'en ole turvassa liikenteessä', 'mies tulee kotiin', 'äidille', 'kyllä']) assert.equal(crisisTurn([{ role: 'user', text: 'Töissä on kiire' }, { role: 'assistant', text: 'Mikä painaa?' }, { role: 'user', text }]), null, text);
});

test('uusi kortti ei ole turvakysymys', () => {
  const { messages } = talk(['Haluan kuolla', 'olen turvassa']);
  assert.equal(crisisTurn([...messages, { role: 'card', index: 1 }, { role: 'user', text: 'en' }]), null);
});

test('Kalle teitittelee myös kriisissä', () => {
  for (const first of ['Haluan kuolla', 'Mieheni lyö minua']) {
    for (const rest of [['En', 'En', 'ei ketään'], ['Kyllä', 'En', 'Joo', 'soitin sinne'], ['äh', 'öö', 'oletko robotti', 'hän on kotona'], [first]]) {
      for (const { reply } of talk([first, ...rest], 'kalle').steps) assert.doesNotMatch(reply, /(?<!\p{L})(sinä|sinun|sinua|sinulla|sinulle|olet|oletko|voit|voisit|pystytkö|soita(?! 112\.”| minulle)|mene|pyydä|kerroit|sanoit)(?!\p{L})/iu, reply);
    }
  }
});

test('auttavat numerot tulevat uudelleen, kun hätä jatkuu', () => {
  const messages = [{ role: 'card', index: 0 }, { role: 'user', text: 'Haluan kuolla' }];
  assert.equal(crisisCard(messages), 'suicide');
  messages.push({ role: 'help', kind: 'suicide' }, { role: 'assistant', text: localReply(messages.filter((m) => m.text)) }, { role: 'user', text: 'En' });
  assert.equal(crisisCard(messages), null, 'kortti on vielä näkyvissä');
  messages.push({ role: 'assistant', text: localReply(messages.filter((m) => m.text)) }, { role: 'user', text: 'en jaksa soittaa' });
  assert.equal(crisisCard(messages), 'suicide');
});

test('yhteenveto kriisin jälkeen: ei lainausta eikä aiheen neuvoa, vaan apu', () => {
  for (const [lines, number] of [[['Mieheni lyö minua', 'hän tulee kohta kotiin', 'olen puhunut vaimoni ja mieheni kanssa parisuhteesta ennenkin'], /116 016/], [['Haluan kuolla ja jäähyväiskirje on jo kirjoitettu valmiiksi', 'en'], /09 2525 0111/]]) {
    const { messages } = talk(lines);
    const s = localSummary(messages);
    assert.match(s.carry, number);
    assert.match(s.carry, /112/);
    const all = Object.values(s).join(' ');
    assert.doesNotMatch(all, /moite|kaipaat|”|kuolla|lyö/);
  }
});

test('tekoälyn yhteenvedosta neuvon korvaa apu, muuten sitä ei kosketa', () => {
  const ai = { brought: 'a', surfaced: 'b', carry: 'Sopikaa riita tänään.', by: 'ai' };
  const s = safeSummary(ai, [{ role: 'user', text: 'Mieheni lyö minua' }]);
  assert.equal(s.brought, 'a');
  assert.match(s.carry, /116 016/);
  assert.equal(safeSummary(ai, [{ role: 'user', text: 'Töissä on kiire' }]), ai);
  assert.equal(crisisEver([{ role: 'user', text: 'Haluan kuolla' }, { role: 'user', text: 'Mieheni lyö minua' }]), 'violence');
});

test('väkivallasta kertoneelta ei kysytä, mitä hän tekijältä kaipaa', () => {
  const { steps } = talk(['Mieheni lyö minua', 'olen turvassa', 'mieheni on töissä', 'mieheni soitti eilen', 'puolisoni laittoi viestin'], 'kalle');
  for (const { reply } of steps) assert.doesNotMatch(reply, /kaipaatte|väliltänne/);
});

test('tekoäly pysyy kriisiohjeessa myös seuraavan "En"-viestin ajan', () => {
  const { messages } = talk(['Haluan kuolla', 'En']);
  const system = (list) => buildPayload({ persona: 'kalle', messages: list })[0].content;
  assert.match(system(messages.slice(0, 3)), /TÄRKEÄÄ/);
  assert.doesNotMatch(system([{ role: 'user', text: 'Töissä on kiire' }]), /TÄRKEÄÄ/);
});

test('Kotipolulla eksynyt ohjataan avun luo', () => {
  for (const text of ['Olen eksynyt', 'en löydä kotiin', 'En tiedä missä olen']) assert.match(talk([text], 'kalle', 'kotipolku').last.reply, /112/, text);
  assert.doesNotMatch(talk(['Eksyin ajatuksiini'], 'freud').last.reply, /112/);
});
