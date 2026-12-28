// Hädän tunnistus merkityksestä. Täydentää sääntöjä (safety.js), ei korvaa niitä.
// Pieni malli toimii selaimessa ja muuttaa viestin luvuiksi. Se ei kirjoita mitään, eikä viesti lähde laitteelta.
// Käytössä vain, jos käyttäjä on ladannut mallin asetuksista.

import trained from './meaning-weights.js';

const ENGINE = 'https://samppafin.github.io/RAGPlayground/moottori/kipina.js';
export const PREFIX = 'task: classification | query: ';
export const MEGABYTES = 278;

export const score = (vector, { weights, bias }) => vector.reduce((sum, x, i) => sum + x * weights[i], bias);

/** Pitkä viesti luetaan kolmen virkkeen paloina, jotta yksi huolestuttava kohta ei huku muuhun. Viimeiset palat riittävät. */
export function chunks(text) {
  const sentences = text.match(/[^.!?\n]+[.!?]*/g)?.map((s) => s.trim().slice(0, 400)).filter(Boolean) ?? [];
  const out = [];
  for (let i = 0; i < sentences.length; i += 3) out.push(sentences.slice(i, i + 3).join(' '));
  return out.slice(-5);
}

let engine = null;

async function open() {
  engine ??= (await import(ENGINE)).createEngine({ model: trained.model });
  return engine;
}

/** Lataa mallin, jos sitä ei ole vielä laitteella, ja käynnistää sen. */
export async function startMeaning(onProgress) { await (await open()).load({ onProgress }); }

/** Käynnistää jo ladatun mallin. Ei koskaan lataa: jos selain on poistanut tiedoston, palauttaa false. */
export async function wakeMeaning() {
  if (!(await (await open()).downloaded())) return false;
  await engine.load();
  return true;
}

export async function removeMeaning() { await (await open()).remove(); engine = null; }

export const meaningReady = () => engine?.state === 'ready';

/** @returns {Promise<boolean>} kuulostaako viesti siltä, että kirjoittaja voi olla vaarassa */
export async function soundsWorrying(text) {
  if (!meaningReady()) return false;
  const vectors = await engine.embed(chunks(text).map((t) => PREFIX + t));
  return vectors.some((v) => score(v, trained) > trained.limit);
}
