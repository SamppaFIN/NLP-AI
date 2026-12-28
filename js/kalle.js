// Paikallinen keskustelumoottori ELIZAn hengessä. Toimii ilman verkkoa ja avainta:
// tunnistaa suomen sanavartaloista aiheen ja tunteen, peilaa käyttäjän lauseen
// sinä-muotoon ja muistaa, mistä on jo puhuttu. Ei tekoälyä, eikä väitä olevansa.

import { seriesOf } from './series.js';
import { personas, DEFAULT_PERSONA } from './personas.js';
import { crisisAnswer, crisisEver, safeSummary } from './crisis.js';

/** Aiheet: sanavartalot, taivutettu mainintamuoto ja kysymykset [sinä, te]. */
export const topics = [
  { id: 'yksinäisyys', carry: 'Lähetä yksi viesti jollekulle, josta et ole kuullut hetkeen. Lyhyt riittää.', ref: 'yksinäisyydestä', stems: ['yksinäi', 'yksin ', 'ulkopuol', 'ei ole ketään', 'ei oo ketään', 'erakoitu'], ask: [['Milloin yksinäisyys tuntuu voimakkaimmin?', 'Milloin yksinäisyys tuntuu voimakkaimmin?'], ['Kenen kanssa olet viimeksi tuntenut olosi nähdyksi?', 'Kenen kanssa olette viimeksi tuntenut olonne nähdyksi?']] },
  { id: 'uni', carry: 'Kirjoita tänä iltana mielessä pyörivät asiat paperille ennen kuin sammutat valon.', ref: 'nukkumisesta', stems: ['nuku', 'nukk', 'unet', 'unettom', 'valvo', 'heräile', 'painajai', 'yöllä', 'öisin'], ask: [['Mitä mielessäsi pyörii silloin, kun uni ei tule?', 'Mitä mielessänne pyörii silloin, kun uni ei tule?'], ['Milloin nukuit viimeksi hyvin, ja mikä silloin oli toisin?', 'Milloin nukuitte viimeksi hyvin, ja mikä silloin oli toisin?']] },
  { id: 'jaksaminen', carry: 'Etsi viikostasi yksi asia, jonka voit jättää tekemättä, ja jätä se.', ref: 'väsymyksestä', stems: ['väsy', 'uupu', 'burnout', 'loppuun', 'jaksa', 'voimat', 'poikki', 'stress', 'kiire', 'kuormi'], ask: [['Mikä vie voimiasi eniten juuri nyt?', 'Mikä vie voimianne eniten juuri nyt?'], ['Mistä voisit luopua edes viikoksi?', 'Mistä voisitte luopua edes viikoksi?']] },
  { id: 'parisuhde', carry: 'Kerro hänelle yksi asia, jota kaipaat, ilman että se on moite.', ref: 'parisuhteesta', stems: ['parisuh', 'puoliso', 'vaimo', 'miehen', 'mieheni', 'aviomie', 'avioliit', 'tyttöystäv', 'poikaystäv', 'kumppan', 'eron', 'erosi', 'erota', 'avioero', 'rakast', 'seurustel'], ask: [['Mitä kaipaat häneltä eniten?', 'Mitä kaipaatte häneltä eniten?'], ['Mitä teidän väliltänne jää sanomatta?', 'Mitä teidän väliltänne jää sanomatta?']] },
  { id: 'perhe', carry: 'Huomaa seuraavan kerran perheesi kanssa, milloin sinun on helpoin olla oma itsesi.', ref: 'perheestä', stems: ['perhe', 'äiti', 'äidi', 'isä', 'vanhemp', 'lapse', 'lapsi', 'lasten', 'tyttäre', 'poika', 'poikani', 'sisko', 'velje', 'veli', 'mummo', 'suku'], ask: [['Millainen paikka sinulla on perheessäsi?', 'Millainen paikka teillä on perheessänne?'], ['Mitä toivoisit, että he ymmärtäisivät sinusta?', 'Mitä toivoisitte, että he ymmärtäisivät teistä?']] },
  { id: 'ystävät', carry: 'Ehdota yhdelle ystävälle jotain pientä, vaikka puolen tunnin kävelyä.', ref: 'ystävistä', stems: ['ystäv', 'kaver', 'frend'], ask: [['Mitä ystävyys sinulle merkitsee juuri nyt?', 'Mitä ystävyys teille merkitsee juuri nyt?'], ['Kenelle heistä voisit kertoa tämän?', 'Kenelle heistä voisitte kertoa tämän?']] },
  { id: 'työ', carry: 'Kirjoita kolmen työpäivän jälkeen yksi lause: mikä tänään vei voimia, mikä antoi.', ref: 'työstä', stems: ['työ', 'duuni', 'töi', 'pomo', 'esimie', 'työttö', 'irtisan', 'ura ', 'urani', 'uralla', 'projekti', 'palaver'], ask: [['Mikä työssä painaa eniten: määrä, ihmiset vai merkitys?', 'Mikä työssä painaa eniten: määrä, ihmiset vai merkitys?'], ['Millainen olisi riittävän hyvä työpäivä?', 'Millainen olisi riittävän hyvä työpäivä?']] },
  { id: 'opiskelu', carry: 'Valitse yksi puolen tunnin pala ja lopeta, kun aika on täynnä.', ref: 'opinnoista', stems: ['opisk', 'koulu', 'tent', 'yliopist', 'opinto', 'opinno', 'gradu', 'lukio', 'kurssi'], ask: [['Kenen tavoitteita opinnoissa seuraat?', 'Kenen tavoitteita opinnoissa seuraatte?'], ['Mikä opinnoissa tuntuu juuri nyt raskaimmalta?', 'Mikä opinnoissa tuntuu juuri nyt raskaimmalta?']] },
  { id: 'raha', carry: 'Kirjoita huoli numeroiksi paperille. Epämääräinen summa painaa usein enemmän kuin tarkka.', ref: 'raha-asioista', stems: ['raha', 'laina', 'velka', 'velko', 'vuokra', 'toimeentul', 'talou', 'palkka'], ask: [['Miten rahahuoli näkyy tavallisessa päivässäsi?', 'Miten rahahuoli näkyy tavallisessa päivässänne?'], ['Onko joku, jonka kanssa olet voinut puhua tästä?', 'Onko joku, jonka kanssa olette voinut puhua tästä?']] },
  { id: 'terveys', carry: 'Kirjoita ylös kysymykset, jotka haluat esittää seuraavalla vastaanotolla.', ref: 'terveydestä', stems: ['sairau', 'sairas', 'kipu', 'kipe', 'särky', 'lääkär', 'lääki', 'terveyt', 'diagnoo', 'syöpä'], ask: [['Miten tämä on muuttanut arkeasi?', 'Miten tämä on muuttanut arkeanne?'], ['Mitä toivoisit, että muut tietäisivät siitä, millaista tämä on?', 'Mitä toivoisitte, että muut tietäisivät siitä, millaista tämä on?']] },
  { id: 'itsetunto', carry: 'Kun arvostelet itseäsi, kokeile sanoa sama ystävälle. Muuttuuko sävy?', ref: 'siitä, miten näet itsesi', refFormal: 'siitä, miten näette itsenne', stems: ['huono ihminen', 'arvoton', 'epäonnistu', 'en riitä', 'en kelpaa', 'häpe', 'itsetun', 'itseluot', 'tyhmä', 'ruma', 'syyllisy', 'riittämät'], ask: [['Kenen mittapuulla arvioit itseäsi?', 'Kenen mittapuulla arvioitte itseänne?'], ['Mitä sanoisit ystävälle, joka puhuisi itsestään noin?', 'Mitä sanoisitte ystävälle, joka puhuisi itsestään noin?']] },
  { id: 'tulevaisuus', carry: 'Valitse unelmastasi pala, jonka ehtii tehdä viidessätoista minuutissa.', ref: 'tulevaisuudesta', stems: ['tulevais', 'unelm', 'haave', 'suunnitel', 'tavoit', 'muutos', 'muutta'], ask: [['Mikä olisi ensimmäinen merkki siitä, että olet menossa oikeaan suuntaan?', 'Mikä olisi ensimmäinen merkki siitä, että olette menossa oikeaan suuntaan?'], ['Mikä siinä houkuttaa, ja mikä pelottaa?', 'Mikä siinä houkuttaa, ja mikä pelottaa?']] },
  { id: 'menneisyys', carry: 'Kirjoita pari riviä itsellesi siihen aikaan, josta puhuit.', ref: 'menneestä', stems: ['lapsuu', 'mennei', 'muisto', 'muistan', 'muistele', 'silloin kun olin', 'nuorena', 'pienenä'], ask: [['Miten se vaikuttaa sinuun tänään?', 'Miten se vaikuttaa teihin tänään?'], ['Mitä olisit silloin tarvinnut?', 'Mitä olisitte silloin tarvinnut?']] },
];

/** Tunteet: `word` sopii muotoon "Tässä kuuluu …". */
export const feelings = [
  { word: 'ahdistusta', stems: ['ahdist', 'panik', 'paniik', 'hermostu', 'levoton', 'jännit'] },
  { word: 'surua', stems: ['suru', 'surettaa', 'surull', 'itke', 'itku', 'kaipaa', 'kaipuu', 'ikävä', 'menety', 'menetin'] },
  { word: 'vihaa', stems: ['viha', 'suutu', 'raivo', 'ärsyt', 'vitut', 'kiukku', 'kiukut', 'katker'] },
  { word: 'pelkoa', stems: ['pelko', 'pelkä', 'pelot', 'kauhu', 'huolest', 'huoli', 'huole'] },
  { word: 'väsymystä', stems: ['väsy', 'uupu', 'poikki', 'voimaton'] },
  { word: 'alakuloa', stems: ['masen', 'alakul', 'toivoton', 'tyhjä', 'lamaan', 'synk'] },
  { word: 'iloa', light: true, stems: ['ilo', 'onnelli', 'innostu', 'nauti', 'hauska', 'rakastan', 'ihana', 'mahtava'] },
  { word: 'kiitollisuutta', light: true, stems: ['kiitolli', 'onnekas', 'arvostan'] },
  { word: 'helpotusta', light: true, stems: ['helpott', 'helpotu', 'rauhalli', 'levollis'] },
];

const lower = (t) => t.toLowerCase().normalize('NFC');
const words = (t) => lower(t).match(/[\p{L}\p{N}’'-]+/gu) ?? [];

const BREAK = new Set(['ja', 'mutta', 'koska', 'kun', 'että', 'jos', 'sillä', 'vaikka', 'vaan', 'joten', 'niin', 'sitten', 'eli', 'tai']);
const FILLER = new Set(['no', 'joo', 'juu', 'siis', 'öö', 'öh', 'tota', 'tuota', 'kai', 'ehkä']);
const NEGATION = new Set(['en', 'ei', 'et', 'enkä', 'eikä', 'etkä', 'emme', 'eivät', 'ilman']);

/** Pilkkoo tekstin lauseiksi (sanalistoiksi) välimerkkien ja sidesanojen kohdalta. */
const clausesOf = (text) => lower(text).split(/[.!?,;:\n–—]+|\s-\s/).flatMap((c) => {
  const parts = [[]];
  for (const w of words(c)) BREAK.has(w) ? parts.push([]) : parts.at(-1).push(w);
  return parts.filter((p) => p.length);
});

const has = (list, stems) => { const t = ` ${list.join(' ')} `; return stems.some((stem) => t.includes(` ${stem}`)); };

export const findTopics = (text) => topics.filter((t) => has(words(text), t.stems));
/** "En ole iloinen" ei ole iloa: kielteiset lauseet jätetään tulkitsematta. */
export const findFeelings = (text) => {
  const affirmed = clausesOf(text).filter((c) => !c.some((w) => NEGATION.has(w)));
  return feelings.filter((f) => affirmed.some((c) => has(c, f.stems)));
};

// ── Peilaus: minä → sinä / te ───────────────────────────────
const PRONOUNS = {
  minä: ['sinä', 'te'], mä: ['sinä', 'te'], minun: ['sinun', 'teidän'], mun: ['sinun', 'teidän'], minua: ['sinua', 'teitä'], mua: ['sinua', 'teitä'],
  minulla: ['sinulla', 'teillä'], mulla: ['sinulla', 'teillä'], minulle: ['sinulle', 'teille'], mulle: ['sinulle', 'teille'], minusta: ['sinusta', 'teistä'], musta: ['sinusta', 'teistä'],
  minulta: ['sinulta', 'teiltä'], multa: ['sinulta', 'teiltä'], minuun: ['sinuun', 'teihin'], muhun: ['sinuun', 'teihin'], minussa: ['sinussa', 'teissä'], minut: ['sinut', 'teidät'], mut: ['sinut', 'teidät'],
  itseni: ['itsesi', 'itsenne'], itseäni: ['itseäsi', 'itseänne'], itselleni: ['itsellesi', 'itsellenne'],
};
const VERBS = {
  olen: 'olet', oon: 'olet', olin: 'olit', olisin: 'olisit', en: 'et', enkä: 'etkä', haluan: 'haluat', haluun: 'haluat', haluaisin: 'haluaisit', tunnen: 'tunnet', koen: 'koet', pelkään: 'pelkäät',
  ajattelen: 'ajattelet', mietin: 'mietit', luulen: 'luulet', tiedän: 'tiedät', osaan: 'osaat', voin: 'voit', voisin: 'voisit', jaksan: 'jaksat', yritän: 'yrität', toivon: 'toivot', kaipaan: 'kaipaat',
  vihaan: 'vihaat', rakastan: 'rakastat', teen: 'teet', saan: 'saat', nukun: 'nukut', itken: 'itket', tarvitsen: 'tarvitset', stressaan: 'stressaat', murehdin: 'murehdit', unelmoin: 'unelmoit', häpeän: 'häpeät', suren: 'suret', käyn: 'käyt', menen: 'menet', joudun: 'joudut', pidän: 'pidät', tykkään: 'tykkäät', menetin: 'menetit', sain: 'sait', aion: 'aiot', elän: 'elät', asun: 'asut',
};
const teForm = (form) => (form === 'etkä' ? 'ettekä' : `${form}te`);
const NOT_POSSESSIVE = new Set(['pieni', 'tyyni', 'viini', 'lumeni', 'alueni', 'tuoni']);

/**
 * Peilaa ensimmäisen sopivan lauseen. Palauttaa null, jos lauseessa on muoto, jota ei osata
 * kääntää varmasti: silloin on parempi olla peilaamatta kuin puhua rikkinäistä suomea.
 */
export function reflect(text, formal = false) {
  const pick = formal ? 1 : 0;
  for (const raw of clausesOf(text)) {
    let clause = raw.slice(raw.findIndex((w) => !FILLER.has(w)));
    // "Minä en jaksa" → "en jaksa": pronomini ei kanna lisää.
    if (['minä', 'mä'].includes(clause[0]) && Object.hasOwn(VERBS, clause[1] ?? '')) clause = clause.slice(1);
    if (clause.length < 3 || clause.length > 9) continue;
    let changed = false; // pelkkä omistusliite ("vaimoni sanoo") ei riitä peilattavaksi
    let ok = true;
    const out = clause.map((w, i) => {
      if (Object.hasOwn(PRONOUNS, w)) { changed = true; return PRONOUNS[w][pick]; }
      if (Object.hasOwn(VERBS, w)) { changed = true; return formal ? teForm(VERBS[w]) : VERBS[w]; }
      if (/[aeiouyäö]ni$/.test(w) && w.length > 4 && !NOT_POSSESSIVE.has(w)) return w.replace(/ni$/, formal ? 'nne' : 'si');
      // Tuntematon n-loppuinen sana heti alussa tai minän jälkeen on luultavasti verbi 1. persoonassa.
      if (/n$/.test(w) && (i === 0 || ['minä', 'mä'].includes(clause[i - 1]))) ok = false;
      return w;
    });
    if (changed && ok) return out.join(' ');
  }
  return null;
}

// Kotipolku: eksynyt tarvitsee apua, ei jatkokysymystä.
const LOST = /(?:^|[^\p{L}])(eksyksissä|eksynyt|eksyin|en (?:löydä|osaa) (?:\p{L}+ )?kotiin|en tiedä,? missä (?:minä |mä )?(?:olen|oon))(?!\p{L})/u;

// ── Vastaus ─────────────────────────────────────────────────
/** Ensimmäinen vaihtoehto, jota ei ole vielä käytetty; kierroksen jälkeen pisimpään levänneestä. */
function fresh(options, said) {
  return options.find((o) => !said.some((s) => s.includes(o)))
    ?? options.map((o) => [said.findLastIndex((s) => s.includes(o)), o]).sort((a, b) => a[0] - b[0])[0][1];
}

/**
 * @param {{role: 'user'|'assistant', text: string}[]} messages viimeisin on käyttäjän
 */
export function localReply(messages, personaId = DEFAULT_PERSONA, seriesId) {
  const persona = personas[personaId] ?? personas[DEFAULT_PERSONA];
  const formal = personaId === 'kalle';
  const f = formal ? 1 : 0;
  const mine = messages.filter((m) => m.role === 'user').map((m) => m.text);
  const said = messages.filter((m) => m.role === 'assistant').map((m) => m.text);
  const text = mine.at(-1) ?? '';
  const turn = mine.length;
  const deck = seriesOf(seriesId);
  const pick = (pairs) => fresh(pairs.map((pair) => pair[f]), said);

  const crisis = crisisAnswer(messages, formal);
  if (crisis) return crisis;
  if (deck.lost && LOST.test(lower(text))) return deck.lost[f];

  if (/\b(oletko|ootko|oletteko)\b.*\b(robotti|tekoäly|ihminen|kone|botti|oikea)/.test(lower(text))) {
    return formal
      ? 'En ole ihminen enkä edes tekoäly. Olen pieni ohjelma, joka poimii sananne ja kysyy niistä lisää. Vaivaako se teitä?'
      : 'En ole ihminen. Tässä tilassa en ole edes tekoäly, vaan pieni ohjelma, joka poimii sanojasi ja kysyy niistä lisää. Miltä se tuntuu?';
  }
  if (deck.unsure && words(text).length <= 5 && /\b(en|ei) (\S+ )?(tiedä|tiiä|muista|osaa sanoa)(?!a)/.test(lower(text))) return pick(deck.unsure);
  if (deck.simple) return pick(findFeelings(text).some((x) => !x.light) ? deck.comfort : deck.open);
  if (words(text).length <= 1 && !findTopics(text).length && !findFeelings(text).length) {
    return deck.short ? pick(deck.short) : fresh(formal
      ? ['Sanoitte sen kovin lyhyesti. Mitä sen takana on?', 'Yksi sana kertoo jo jotain. Entä seuraava?', 'Voitte ottaa aikaa. Minulla ei ole kiire.']
      : ['Lyhyt vastaus on ihan hyvä vastaus. Mitä sen takana on?', 'Voit ottaa aikaa. Mikä tulee mieleen seuraavaksi?', 'Ei tarvitse löytää oikeita sanoja. Mistä voisit aloittaa?'], said);
  }

  // Väkivallasta kertoneelta ei kysytä, mitä hän tekijältä kaipaa.
  const open = crisisEver(messages) === 'violence' ? (t) => !['parisuhde', 'perhe'].includes(t.id) : () => true;
  const topic = findTopics(text).filter(open)[0];
  const feeling = findFeelings(text)[0];
  const mirrored = reflect(text, formal);
  const earlier = topic ? null : mine.slice(0, -1).flatMap(findTopics).filter(open)[0];

  const lead = [];
  // Peilaus on aina "Sanoit, että …", ei koskaan pelkkä toteamus: "olen arvoton" ei saa palata muodossa "Olet arvoton."
  if (topic?.id === 'itsetunto') lead.push(formal ? 'Puhutte itsestänne ankarasti.' : 'Puhut itsestäsi ankarasti.');
  else if (feeling && turn % 3 !== 0) lead.push(`Tässä kuuluu ${feeling.word}.`);
  else if (mirrored) lead.push(`${turn % 2 ? 'Kerro' : 'Sano'}${formal ? 'itte' : 'it'}, että ${mirrored}.`);
  else if (topic) lead.push(`Puhu${formal ? 'tte' : 't'} ${(formal && topic.refFormal) || topic.ref}.`);

  // Tuoreesta aiheesta kysytään kerran tai kahdesti, sitten jatketaan kortin omalla tyylillä.
  const topicAsk = topic?.ask.map((a) => a[f]).find((q) => !said.some((s) => s.includes(q)));
  if (topicAsk && turn % 3 !== 0) return [...lead, topicAsk].join(' ');
  if (earlier && turn % 4 === 0) {
    const back = `Aiemmin puhu${formal ? 'itte' : 'it'} ${(formal && earlier.refFormal) || earlier.ref}. Liittyykö tämä siihen?`;
    if (!said.some((s) => s.includes(back))) return [...lead, back].join(' ');
  }
  return [...lead, deck.open ? pick(deck.open) : fresh(persona.open, said)].join(' ');
}

// ── Yhteenveto käyttäjän omista sanoista ────────────────────
const list = (items) => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} ja ${items.at(-1)}`);

/** Kolmen kortin yhteenveto. Kertoo vain sen, mitä sanoista voi laskea. */
export function localSummary(messages, seriesId) {
  const deck = seriesOf(seriesId);
  const mine = messages.filter((m) => m.role === 'user' && !m.skipped).map((m) => m.text);
  if (!mine.length) return null;
  const count = (finder, key) => {
    const n = new Map();
    for (const t of mine) for (const x of finder(t)) n.set(x[key], (n.get(x[key]) ?? 0) + 1);
    return [...n].sort((a, b) => b[1] - a[1]).map(([k]) => k);
  };
  const found = count(findTopics, 'ref').slice(0, 3);
  const felt = count(findFeelings, 'word').slice(0, 3);
  const longest = [...mine].sort((a, b) => b.length - a.length)[0].trim();
  const quote = longest.length > 220 ? `${longest.slice(0, 217).replace(/\s+\S*$/, '')}…` : longest;
  const lastTopic = [...mine].reverse().flatMap(findTopics)[0];

  return safeSummary({
    brought: [
      found.length ? `Puhuit ${list(found)}.` : deck.brought ?? 'Toit mukanasi ajatuksia, jotka eivät mahtuneet yhteen aiheeseen.',
      felt.length ? `Sanoissasi oli ${list(felt)}.` : '',
    ].filter(Boolean).join(' '),
    surfaced: `Pisimmin pysähdyit tähän: ”${quote}”`,
    carry: (!deck.simple && lastTopic?.carry) || deck.carry || 'Valitse yksi lause, jonka sanoit tänään, ja katso sitä uudelleen huomenna. Pitääkö se yhä paikkansa?',
  }, messages);
}
