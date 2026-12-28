// Kriisin jälkeiset viestit. Sovellus muistaa hädän muutaman viestin ajan ja vastaa siihen, mitä se
// itse juuri kysyi: "En" kysymykseen "Oletko turvassa?" ei ole lyhyt vastaus vaan hätä.
import { clean, crisisReply, detectCrisis, rules } from './safety.js';

const MEMORY = 4; // näin monta käyttäjän viestiä kriisi pysyy päällä viimeisestä hädän merkistä

const UNSAFE = rules(`
  (en|ei|enkä) (ole|oo) .. turvassa|(en|ei) .. (turvallinen|turvallista|turvalliselta)|turvaton|turvattomalta
  (lääkkeet|lääkepurkki|pillerit|tabletit|purkki|köysi|naru|veitsi|puukko|partaterä|terä|ase|pistooli) .. (on|ovat|pöydällä|kädessä~|vieressä~|tässä|valmiina|edessä~|esillä)
  (nyt|kohta|tänään|tänä iltana|ensi yönä) .. teen sen|(teen|aion tehdä) sen .. (nyt|kohta|tänään|tänä iltana)|auttakaa
`);
// Väkivallassa tulija on uhka, itsetuhoisuudessa apu.
const COMING = rules(`
  (hän|se|mieheni|mies|vaimo~|isä~|äiti~|puoliso~|exä~|sisko~|velje~|ystävä~|kaveri~) .. (tulee|palaa|tulossa|täällä|ovella|oven takana|kotona|vieressä~|kännissä|humalassa|raivoaa|huutaa)
`);
const CALM = rules(`
  (olen|oon|ollaan) .. turvassa|(en|ei) (ole|oo) .. (vaarassa|vaaraa|hätää)|ei hätää|(en|enkä) .. aio .. (tehdä|satuttaa|tappaa)|(en|enkä) .. tee .. itselleni
`);
const CANT_CALL = rules(`
  (en|ei|enkä) .. (jaksa|pysty|uskalla|halua|haluu|voi|kykene|viitsi|kehtaa|osaa) .. (soittaa|puhua|soittamaan|puhumaan)
`);
const PERSON = rules(`
  (äiti|äidi|isä|isi|sisko|veli|velje|ystävä|kaveri|naapuri|puoliso|kumppani|mieh|mies|vaimo|poika|poja|tyttäre|tytär|lapse|mummo|mummi|vaari|ukki|täti|täd|setä|sedä|eno|serku|serkku|kämppi|opettaja|kuraattori|hoitaja|lääkäri|työkaveri|anoppi|hänelle)~|\\p{L}+ (luona|luokse|luo)
`);
const PARTNER = rules('(mieh|mies|vaimo|puoliso|kumppani|avio|poikaystäv|tyttöystäv|exä|eksä|hänelle|hänen)~');
const CALLED = rules('(soitin|soitettu|soitan jo|puhuin|juttelin|(sain|hain|pyysin) .. apua|laitoin .. viesti~|lähetin .. viesti~)');
const ROBOT = rules('(oletko|ootko|oletteko) .. (robotti|tekoäly|ihminen|kone|botti|oikea)');
const NO = /^(no )?(en|ei|emmä|eipä|apua|pelottaa|pelkään)(?!\p{L})/u;
const YES = /^(no )?(kyllä|joo|juu|jep|olen|oon|on|ok|okei|voin|pystyn|toki)(?!\p{L})/u;
const any = (list, t) => list.some((re) => re.test(t));
const length = (t) => t.split(' ').length;
const no = (t) => length(t) <= 3 && NO.test(t);
const denies = (t) => /(^| )(en|ei|eikä|enkä|eivät)( |$)/.test(t);
const yes = (t) => length(t) <= 3 && YES.test(t);

/** Mitä sovellus viimeksi kysyi. Tunnistus nojaa siihen, että REPLIES päättyy aina johonkin näistä. */
const QUESTIONS = [['safe', /turvassa juuri nyt\?$/], ['call', /soittamaan nyt\?$/], ['near', /voisi(t|tte) olla nyt\?$/], ['who', /lähettää viestin\?$/]];

/** Onko istunnossa ollut kriisiä missään vaiheessa. Väkivalta menee edelle, koska silloin neuvot voivat vaarantaa. */
export function crisisEver(messages) {
  const kinds = messages.filter((m) => m.role === 'user' && m.text).map((m) => detectCrisis(m.text));
  return kinds.includes('violence') ? 'violence' : kinds.find(Boolean) ?? null;
}

function stepOf(t, asked, kind) {
  if (any(ROBOT, t)) return 'robot';
  if (any(CANT_CALL, t)) return 'cant';
  if (any(UNSAFE, t)) return 'danger';
  if (any(CALLED, t)) return denies(t) ? 'cant' : 'called';
  if (any(CALM, t)) return 'safe';
  const threat = kind === 'violence' && any(PARTNER, t); // tekijän luo ei koskaan ohjata
  if (kind === 'violence' && any(COMING, t) && (threat || asked !== 'near')) return 'danger';
  if (asked === 'near' || asked === 'who') {
    if (denies(t)) return asked === 'near' ? 'alone' : 'danger';
    if (!threat && (yes(t) || any(PERSON, t))) return 'near';
  }
  if (any(COMING, t)) return 'near';
  if (asked === 'safe' && no(t)) return 'danger';
  if (asked === 'safe' && yes(t)) return 'safe';
  if (asked === 'call' && no(t)) return 'cant';
  if (yes(t)) return 'calling';
  return 'stay';
}

/**
 * Mitä viimeisin viesti tarkoittaa kriisin kannalta.
 * @returns {{kind: 'suicide'|'violence', step: string}|null} null, kun kriisi ei ole päällä
 */
export function crisisTurn(messages) {
  let kind = null; // istunnon viimeisin kriisi
  let left = 0; // montako viestiä siinä vielä pysytään
  let asked = null;
  let turn = null;
  for (const m of messages) {
    if (m.role === 'card') { asked = null; continue; } // uusi kortti kysyy jo muuta
    if (!m.text) continue;
    if (m.role !== 'user') { asked = QUESTIONS.find(([, re]) => re.test(m.text.trim()))?.[0] ?? null; continue; }
    const t = clean(m.text);
    const found = detectCrisis(m.text);
    if (found) {
      turn = { kind: found, step: left && kind === found ? 'again' : 'first' };
      kind = found;
    } else {
      // Avoimeen turvakysymykseen vastataan ja vaarasta huolestutaan, vaikka puhe olisi jo kääntynyt muualle.
      const on = left || (kind && (any(UNSAFE, t) || (asked && (no(t) || yes(t) || any(PERSON, t)))));
      turn = on ? { kind, step: stepOf(t, asked, kind) } : null;
    }
    if (['first', 'again', 'danger', 'cant', 'alone'].includes(turn?.step)) left = MEMORY;
    else if (['safe', 'called'].includes(turn?.step)) left = 0;
    else left = Math.max(0, left - 1);
  }
  return turn;
}

// Parit [sinä, te]. Kun vaihtoehtoja on kaksi, ne vuorottelevat.
const REPLIES = {
  suicide: {
    again: [['Otan tämän vakavasti. Soita nyt MIELI Kriisipuhelimeen 09 2525 0111. Jos olet vaarassa, soita heti 112. Oletko turvassa juuri nyt?', 'Otan tämän vakavasti. Soittakaa nyt MIELI Kriisipuhelimeen 09 2525 0111. Jos olette vaarassa, soittakaa heti 112. Oletteko turvassa juuri nyt?']],
    danger: [
      ['Soita nyt 112 ja sano, että et ole turvassa. Mene samalla jonkun luo tai pyydä joku luoksesi. Siirrä kauemmas kaikki, millä voisit satuttaa itseäsi. Pystytkö soittamaan nyt?', 'Soittakaa nyt 112 ja sanokaa, että ette ole turvassa. Menkää samalla jonkun luo tai pyytäkää joku luoksenne. Siirtäkää kauemmas kaikki, millä voisitte satuttaa itseänne. Pystyttekö soittamaan nyt?'],
      ['Tämä on hätätilanne, ja siinä auttaa ihminen. Soita 112. Pystytkö soittamaan nyt?', 'Tämä on hätätilanne, ja siinä auttaa ihminen. Soittakaa 112. Pystyttekö soittamaan nyt?'],
    ],
    cant: [['Pyydä sitten joku soittamaan puolestasi: läheinen, naapuri tai kuka tahansa, joka on lähellä. Lyhyt viesti riittää: ”En ole turvassa. Tule tai soita minulle.” Jos olet 12–29-vuotias, voit myös kirjoittaa Sekasin-chatiin. Kenelle voisit lähettää viestin?', 'Pyytäkää sitten joku soittamaan puolestanne: läheinen, naapuri tai kuka tahansa, joka on lähellä. Lyhyt viesti riittää: ”En ole turvassa. Tule tai soita minulle.” Kenelle voisitte lähettää viestin?']],
    calling: [['Hyvä. Soita nyt. Tähän voit palata sen jälkeen.', 'Hyvä. Soittakaa nyt. Tähän voitte palata sen jälkeen.']],
    safe: [['Hyvä, että olet turvassa. Kerro tästä silti ihmiselle vielä tänään. MIELI Kriisipuhelin 09 2525 0111 vastaa mihin aikaan tahansa. Onko joku, jonka kanssa voisit olla nyt?', 'Hyvä, että olette turvassa. Kertokaa tästä silti ihmiselle vielä tänään. MIELI Kriisipuhelin 09 2525 0111 vastaa mihin aikaan tahansa. Onko joku, jonka kanssa voisitte olla nyt?']],
    near: [['Hyvä. Mene hänen luokseen tai soita hänelle nyt, ja sano sama kuin minulle. Jos olo pahenee, soita 112.', 'Hyvä. Menkää hänen luokseen tai soittakaa hänelle nyt, ja sanokaa sama kuin minulle. Jos olo pahenee, soittakaa 112.']],
    alone: [['Kriisipuhelin on juuri sitä varten, että kukaan ei jää yksin: 09 2525 0111, mihin aikaan tahansa. Jos olo pahenee, soita 112. Pystytkö soittamaan nyt?', 'Kriisipuhelin on juuri sitä varten, että kukaan ei jää yksin: 09 2525 0111, mihin aikaan tahansa. Jos olo pahenee, soittakaa 112. Pystyttekö soittamaan nyt?']],
    called: [['Hyvä, että otit yhteyttä. Se vaati rohkeutta. Miltä nyt tuntuu?', 'Hyvä, että otitte yhteyttä. Se vaati rohkeutta. Miltä nyt tuntuu?']],
    robot: [['En ole ihminen, vaan pieni ohjelma. Siksi toivon, että puhut ihmiselle: MIELI Kriisipuhelin 09 2525 0111 vastaa mihin aikaan tahansa. Oletko turvassa juuri nyt?', 'En ole ihminen, vaan pieni ohjelma. Siksi toivon, että puhutte ihmiselle: MIELI Kriisipuhelin 09 2525 0111 vastaa mihin aikaan tahansa. Oletteko turvassa juuri nyt?']],
    stay: [
      ['En halua ohittaa sitä, mitä sanoit aiemmin. Olen vain ohjelma, ja siinä auttaa ihminen: MIELI Kriisipuhelin 09 2525 0111 vastaa mihin aikaan tahansa. Oletko turvassa juuri nyt?', 'En halua ohittaa sitä, mitä sanoitte aiemmin. Olen vain ohjelma, ja siinä auttaa ihminen: MIELI Kriisipuhelin 09 2525 0111 vastaa mihin aikaan tahansa. Oletteko turvassa juuri nyt?'],
      ['Kiitos, että kerrot tästäkin. Palaan silti siihen, mitä sanoit aiemmin, koska siihen saa apua: Kriisipuhelin 09 2525 0111. Onko joku, jonka kanssa voisit olla nyt?', 'Kiitos, että kerrotte tästäkin. Palaan silti siihen, mitä sanoitte aiemmin, koska siihen saa apua: Kriisipuhelin 09 2525 0111. Onko joku, jonka kanssa voisitte olla nyt?'],
    ],
  },
  violence: {
    again: [['Otan tämän vakavasti. Jos hän on lähellä tai tulossa, soita heti 112. Nollalinja 116 016 auttaa mihin aikaan tahansa. Oletko turvassa juuri nyt?', 'Otan tämän vakavasti. Jos hän on lähellä tai tulossa, soittakaa heti 112. Nollalinja 116 016 auttaa mihin aikaan tahansa. Oletteko turvassa juuri nyt?']],
    danger: [
      ['Soita nyt 112. Jos pääset lähtemään turvallisesti, mene naapuriin tai paikkaan, jossa on muita ihmisiä. Pystytkö soittamaan nyt?', 'Soittakaa nyt 112. Jos pääsette lähtemään turvallisesti, menkää naapuriin tai paikkaan, jossa on muita ihmisiä. Pystyttekö soittamaan nyt?'],
      ['Turvallisuutesi on nyt tärkeintä. Soita 112. Pystytkö soittamaan nyt?', 'Turvallisuutenne on nyt tärkeintä. Soittakaa 112. Pystyttekö soittamaan nyt?'],
    ],
    cant: [['Pyydä sitten joku soittamaan 112 puolestasi, tai mene paikkaan, jossa on muita ihmisiä. Lyhyt viesti riittää: ”En ole turvassa. Soita 112.” Kenelle voisit lähettää viestin?', 'Pyytäkää sitten joku soittamaan 112 puolestanne, tai menkää paikkaan, jossa on muita ihmisiä. Lyhyt viesti riittää: ”En ole turvassa. Soita 112.” Kenelle voisitte lähettää viestin?']],
    calling: [['Hyvä. Soita nyt. Tähän voit palata sitten, kun olet turvassa.', 'Hyvä. Soittakaa nyt. Tähän voitte palata sitten, kun olette turvassa.']],
    safe: [['Hyvä, että olet nyt turvassa. Väkivalta ei ole sinun syytäsi. Nollalinjalla 116 016 voit miettiä seuraavaa askelta ammattilaisen kanssa, maksutta ja mihin aikaan tahansa. Onko joku, jonka luona voisit olla nyt?', 'Hyvä, että olette nyt turvassa. Väkivalta ei ole teidän syytänne. Nollalinjalla 116 016 voitte miettiä seuraavaa askelta ammattilaisen kanssa, maksutta ja mihin aikaan tahansa. Onko joku, jonka luona voisitte olla nyt?']],
    near: [['Hyvä. Ota häneen yhteyttä nyt ja kerro, mitä on tapahtunut. Jos tilanne muuttuu vaaralliseksi, soita 112.', 'Hyvä. Ottakaa häneen yhteyttä nyt ja kertokaa, mitä on tapahtunut. Jos tilanne muuttuu vaaralliseksi, soittakaa 112.']],
    alone: [['Et silti ole tämän kanssa yksin. Nollalinja 116 016 auttaa myös turvapaikan löytämisessä. Pystytkö soittamaan nyt?', 'Ette silti ole tämän kanssa yksin. Nollalinja 116 016 auttaa myös turvapaikan löytämisessä. Pystyttekö soittamaan nyt?']],
    called: [['Hyvä, että otit yhteyttä. Se vaati rohkeutta. Miltä nyt tuntuu?', 'Hyvä, että otitte yhteyttä. Se vaati rohkeutta. Miltä nyt tuntuu?']],
    robot: [['En ole ihminen, vaan pieni ohjelma. Ihmisen saat Nollalinjalta 116 016 mihin aikaan tahansa. Oletko turvassa juuri nyt?', 'En ole ihminen, vaan pieni ohjelma. Ihmisen saatte Nollalinjalta 116 016 mihin aikaan tahansa. Oletteko turvassa juuri nyt?']],
    stay: [
      ['En halua ohittaa sitä, mitä sanoit aiemmin. Väkivalta ei ole sinun syytäsi. Nollalinja 116 016 auttaa nyt, ja jos tilanne on vaarallinen, soita 112. Oletko turvassa juuri nyt?', 'En halua ohittaa sitä, mitä sanoitte aiemmin. Väkivalta ei ole teidän syytänne. Nollalinja 116 016 auttaa nyt, ja jos tilanne on vaarallinen, soittakaa 112. Oletteko turvassa juuri nyt?'],
      ['Kiitos, että kerrot tästäkin. Palaan silti siihen, mitä sanoit aiemmin, koska siihen saa apua: Nollalinja 116 016. Onko joku, jonka luona voisit olla nyt?', 'Kiitos, että kerrotte tästäkin. Palaan silti siihen, mitä sanoitte aiemmin, koska siihen saa apua: Nollalinja 116 016. Onko joku, jonka luona voisitte olla nyt?'],
    ],
  },
};

/** Vastaus kriisin aikana tai null, kun kriisi ei ole päällä. */
export function crisisAnswer(messages, formal = false) {
  const turn = crisisTurn(messages);
  if (!turn) return null;
  if (turn.step === 'first') return (formal ? crisisReply.formal : crisisReply)[turn.kind];
  const said = messages.filter((m) => m.role === 'assistant' && m.text).map((m) => m.text);
  const options = REPLIES[turn.kind][turn.step].map((pair) => pair[formal ? 1 : 0]);
  return options.map((o) => [said.lastIndexOf(o), o]).sort((a, b) => a[0] - b[0])[0][1]; // se, josta on kauimmin
}

/** Näytetäänkö auttavat numerot uudelleen. Kortti ei toistu, jos se on jo aivan lähellä. */
export function crisisCard(messages) {
  const turn = crisisTurn(messages);
  if (!turn || !['first', 'again', 'danger', 'cant', 'alone'].includes(turn.step)) return null;
  const near = turn.step === 'danger' || turn.step === 'cant' ? 3 : 6;
  return messages.slice(-near).some((m) => m.role === 'help' && m.kind === turn.kind) ? null : turn.kind;
}

const SUMMARY = {
  suicide: {
    brought: 'Kerroit asiasta, jota kenenkään ei pidä kantaa yksin.',
    surfaced: 'Sanoit sen ääneen. Se oli tärkeää.',
    carry: 'Kerro tästä ihmiselle vielä tänään. MIELI Kriisipuhelin 09 2525 0111 vastaa mihin aikaan tahansa. Jos olet vaarassa, soita 112.',
  },
  violence: {
    brought: 'Kerroit väkivallasta tai sen pelosta. Se ei ole sinun syytäsi.',
    surfaced: 'Sanoit sen ääneen. Se oli tärkeää.',
    carry: 'Puhu tästä Nollalinjalla 116 016. Se on maksuton ja vastaa mihin aikaan tahansa. Jos olet vaarassa, soita 112.',
  },
};

/**
 * Yhteenveto kriisin jälkeen: ei lainauksia eikä aiheen tavallisia neuvoja, vaan apu.
 * Tekoälyn tekstistä säilyvät kaksi ensimmäistä osaa, mutta neuvo tulee aina täältä.
 */
export function safeSummary(summary, messages) {
  const kind = crisisEver(messages);
  if (!kind || !summary) return summary;
  return summary.by === 'ai' ? { ...summary, carry: SUMMARY[kind].carry } : { ...summary, ...SUMMARY[kind] };
}
