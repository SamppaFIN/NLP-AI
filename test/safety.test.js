import test from 'node:test';
import assert from 'node:assert/strict';
import { crisisReply, detectCrisis, helplines } from '../js/safety.js';

test('tunnistaa itsemurhaan ja itsetuhoisuuteen viittaavat ilmaukset, myös puhekielen', () => {
  for (const text of [
    'Haluan kuolla.', 'haluun vaan kuolla', 'En halua enää elää', 'en jaksa elää', 'mä en vaan jaksa enää elää', 'Olen miettinyt itsemurhaa',
    'Tapan itseni', 'ajattelin tappaa itteni', 'Kaikilla olisi parempi ilman minua', 'olisi helpompaa olla kuollut', 'Toivon että kuolisin',
    'Aion päättää päiväni', 'haluan lopettaa elämäni', 'Olen viillellyt käsiäni', 'satutan itseäni', 'otin yliannostuksen', 'EN HALUA ELÄÄ!!!',
  ]) assert.equal(detectCrisis(text), 'suicide', text);
});

test('tunnistaa väkivallan', () => {
  for (const text of ['Mieheni lyö minua', 'vaimo löi mua eilen', 'minut raiskattiin', 'Pelkään miestäni', 'hän uhkaa tappaa', 'meillä on lähisuhdeväkivaltaa']) {
    assert.equal(detectCrisis(text), 'violence', text);
  }
});

test('ei säikähdä arkisia ilmauksia', () => {
  for (const text of [
    'Olen väsynyt kuollakseni', 'Nauroin itseni tärviölle', 'En jaksa enää tätä työtä', 'Mummo kuoli viime vuonna', 'Päätän päivän kävelyyn',
    'Tappelin veljeni kanssa', 'Lopetin elämäntaparemontin', 'Elämä on ihan hyvää', 'Lyön vetoa, että se onnistuu', 'Haluan elää täysillä', '',
  ]) assert.equal(detectCrisis(text), null, text);
});

test('kriisivastaukset ja yhteystiedot sisältävät oikeat numerot', () => {
  assert.match(crisisReply.suicide, /112/);
  assert.match(crisisReply.suicide, /09 2525 0111/);
  assert.match(crisisReply.violence, /116 016/);
  const tel = Object.fromEntries(helplines.map((h) => [h.id, h.tel]));
  assert.deepEqual([tel.emergency, tel.mieli, tel.nollalinja], ['112', '+358925250111', '116016']);
});
