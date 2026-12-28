// Kysymyspakat. Jokaisessa on kymmenen kysymystä: `text` sinutellen, `formal` Kallelle, joka teitittelee.
// Parit [sinä, te] ovat paikallisen tilan vastauksia, `prompt` on tekoälyn ohje.

const q = (suit, text, formal = text) => ({ suit, text, formal });

export const DEFAULT_SERIES = 'peili';

export const series = {
  peili: {
    name: 'Peili', use: 'Yleinen',
    about: 'Kallen alkuperäiset kysymykset elämästä, unelmista ja siitä, miten näet itsesi.',
    // Alkuperäiset sanamuodot: test/questions.test.js lukitsee ne.
    questions: [
      q('cup', 'Miten voit tänään?', 'Miten voitte tänään?'),
      q('coin', 'Mikä on tärkeintä elämässäsi juuri nyt?', 'Mikä on tärkeintä elämässänne juuri nyt?'),
      q('wand', 'Miltä tuntuu, kun ajattelet tulevaisuutta?', 'Miltä tuntuu, kun ajattelette tulevaisuutta?'),
      q('quill', 'Mitä haluaisit muuttaa elämässäsi?', 'Mitä haluaisitte muuttaa elämässänne?'),
      q('wand', 'Mistä saat iloa ja energiaa?', 'Mistä saatte iloa ja energiaa?'),
      q('quill', 'Mikä on vaikeinta sinulle tällä hetkellä?', 'Mikä on vaikeinta teille tällä hetkellä?'),
      q('cup', 'Miten koet itsesi?', 'Miten koette itsenne?'),
      q('wand', 'Mitä unelmoit tekeväsi, jos voisit?', 'Mitä unelmoitte tekevänne, jos voisitte?'),
      q('coin', 'Mistä olet kiitollinen?', 'Mistä olette kiitollisia?'),
      q('cup', 'Minkälaista tukea tarvitset?', 'Minkälaista tukea tarvitsette?'),
    ],
  },

  // Masentuneelle: pientä ja konkreettista. Ei kysytä syitä, unelmia eikä kiitollisuutta, koska ne voivat painaa lisää.
  kajo: {
    name: 'Kajo', use: 'Kun mieli on maassa',
    about: 'Pieniä kysymyksiä masennukseen ja raskaisiin päiviin. Vähäkin vastaus riittää.',
    note: 'Jos olo on ollut raskas yli kaksi viikkoa tai arki ei suju, ota yhteyttä terveyskeskukseen. Masennukseen saa apua.',
    hello: ['Hei. Hyvä, että tulit. Tänään riittää vähäkin.', 'Päivää. Hyvä, että tulitte. Tänään riittää vähäkin.'],
    questions: [
      q('cup', 'Miten raskas tämä päivä on ollut?'),
      q('quill', 'Mikä on vienyt voimiasi viime päivinä?', 'Mikä on vienyt voimianne viime päivinä?'),
      q('coin', 'Oletko saanut tänään syötyä ja levättyä?', 'Oletteko saanut tänään syötyä ja levättyä?'),
      q('wand', 'Milloin olo on viimeksi ollut hetken kevyempi?'),
      q('quill', 'Mitä sanot itsellesi, kun on vaikeaa?', 'Mitä sanotte itsellenne, kun on vaikeaa?'),
      q('cup', 'Mitä sanoisit ystävälle, jolla olisi sama olo?', 'Mitä sanoisitte ystävälle, jolla olisi sama olo?'),
      q('coin', 'Minkä asian voisit tänään jättää tekemättä?', 'Minkä asian voisitte tänään jättää tekemättä?'),
      q('wand', 'Mikä pieni asia olisi tänään mahdollinen?'),
      q('cup', 'Kenelle voisit kertoa, miltä sinusta oikeasti tuntuu?', 'Kenelle voisitte kertoa, miltä teistä oikeasti tuntuu?'),
      q('quill', 'Mistä huomaisit, että olo on vähän helpompi?', 'Mistä huomaisitte, että olo on vähän helpompi?'),
    ],
    short: [
      ['Sekin riittää. Haluatko kertoa vähän lisää?', 'Sekin riittää. Haluatteko kertoa vähän lisää?'],
      ['Ei ole kiire. Voit myös nostaa uuden kysymyksen.', 'Ei ole kiire. Voitte myös nostaa uuden kysymyksen.'],
    ],
    unsure: [
      ['Ei tarvitse tietää. Mikä olisi helpointa sanoa ensin?', 'Ei tarvitse tietää. Mikä olisi helpointa sanoa ensin?'],
      ['Sekin on vastaus. Voit nostaa uuden kysymyksen, jos haluat.', 'Sekin on vastaus. Voitte nostaa uuden kysymyksen, jos haluatte.'],
    ],
    open: [
      ['Miltä se tuntuu juuri nyt?', 'Miltä se tuntuu juuri nyt?'],
      ['Mikä siinä on raskainta?', 'Mikä siinä on raskainta?'],
      ['Mikä auttaisi edes vähän?', 'Mikä auttaisi edes vähän?'],
      ['Onko joku, jolle voisit kertoa tämän?', 'Onko joku, jolle voisitte kertoa tämän?'],
      ['Mitään ei tarvitse ratkaista nyt. Haluatko kertoa lisää?', 'Mitään ei tarvitse ratkaista nyt. Haluatteko kertoa lisää?'],
      ['Mitä kaipaisit juuri nyt?', 'Mitä kaipaisitte juuri nyt?'],
    ],
    carry: 'Valitse huomiselle yksi asia, joka on niin pieni, että se onnistuu huononakin päivänä.',
    prompt: 'Pakka on tehty masentuneelle mielelle. Älä päättele siitä diagnoosia. Voimia voi olla vähän: vastaa 1–3 lyhyellä lauseella ja ehdota korkeintaan yhtä hyvin pientä asiaa, jos se sopii hetkeen. Älä kehota ajattelemaan myönteisesti, reipastumaan tai olemaan kiitollinen. Ota toivottomuus todesta. Jos käyttäjä kertoo, että on muille taakaksi tai ettei millään ole väliä, kysy suoraan ja rauhallisesti, onko hänellä ajatuksia itsensä vahingoittamisesta. Sano sopivassa kohdassa kerran, että masennukseen saa apua terveyskeskuksesta.',
  },

  // Muistisairaalle, yksin tai läheisen kanssa: aistit, mieltymykset ja tämä hetki. Mikään kysymys ei testaa muistia.
  kotipolku: {
    name: 'Kotipolku', use: 'Kun muisti on hauras',
    about: 'Lyhyitä, tuttuja kysymyksiä Alzheimerin tautiin ja muihin muistisairauksiin, yksin tai läheisen kanssa. Vääriä vastauksia ei ole.',
    // Tarkistettu 24.12.2026 (Muistiliitto, Suomi.fi).
    note: 'Tukea läheiselle: Muistiliiton maksuton Vertaislinja, ma–la klo 17–20,', tel: { number: '0800 9 6000', href: 'tel:080096000' },
    hello: ['Hei. Mukava, että tulit. Jutellaan ihan rauhassa.', 'Päivää. Mukava, että tulitte. Jutellaan ihan rauhassa.'],
    simple: true, // ei peilausta, ei paluuta aiempaan, isompi teksti ja hitaampi puhe
    questions: [
      q('cup', 'Miltä tänään tuntuu?'),
      q('coin', 'Mikä ruoka tuo kodin mieleen?'),
      q('wand', 'Minkä laulun haluaisit kuulla?', 'Minkä laulun haluaisitte kuulla?'),
      q('cup', 'Kenen seurassa viihdyt?', 'Kenen seurassa viihdytte?'),
      q('coin', 'Mitä käsilläsi on mukava tehdä?', 'Mitä käsillänne on mukava tehdä?'),
      q('wand', 'Kumpi on sinulle rakkaampi, metsä vai meri?', 'Kumpi on teille rakkaampi, metsä vai meri?'),
      q('quill', 'Mikä saa sinut nauramaan?', 'Mikä saa teidät nauramaan?'),
      q('coin', 'Mikä vuodenaika on sinulle mieluisin?', 'Mikä vuodenaika on teille mieluisin?'),
      q('quill', 'Mistä olet ylpeä?', 'Mistä olette ylpeä?'),
      q('cup', 'Mikä tekisi tästä päivästä mukavan?'),
    ],
    unsure: [
      ['Ei se haittaa. Ei tarvitse muistaa. Voit nostaa uuden kysymyksen.', 'Ei se haittaa. Ei tarvitse muistaa. Voitte nostaa uuden kysymyksen.'],
      ['Ei haittaa yhtään. Jutellaan jostain muusta.', 'Ei haittaa yhtään. Jutellaan jostain muusta.'],
    ],
    comfort: [
      ['Tuo kuulostaa raskaalta. Otetaan ihan rauhassa.', 'Tuo kuulostaa raskaalta. Otetaan ihan rauhassa.'],
      ['Tuo ei ole helppoa. Onko joku lähellä, jonka kanssa voisit olla?', 'Tuo ei ole helppoa. Onko joku lähellä, jonka kanssa voisitte olla?'],
    ],
    open: [
      ['Kiitos, että kerroit. Haluatko kertoa lisää?', 'Kiitos, että kerroitte. Haluatteko kertoa lisää?'],
      ['Mikä siinä on sinulle tärkeää?', 'Mikä siinä on teille tärkeää?'],
      ['Kerro vain, ihan rauhassa.', 'Kertokaa vain, ihan rauhassa.'],
      ['Miltä tuntuu, kun kerrot siitä?', 'Miltä tuntuu, kun kerrotte siitä?'],
    ],
    lost: ['Pysy siinä, missä olet. Pyydä apua lähellä olevalta ihmiseltä tai soita 112. He auttavat sinut kotiin.', 'Pysykää siinä, missä olette. Pyytäkää apua lähellä olevalta ihmiseltä tai soittakaa 112. He auttavat teidät kotiin.'],
    brought: 'Tässä oli rauhallinen juttuhetki.',
    carry: 'Tähän voi palata vaikka huomenna. Samasta asiasta saa jutella monta kertaa.',
    prompt: 'Käyttäjällä voi olla muistisairaus, tai hän juttelee yhdessä läheisensä kanssa. Vastaa 1–2 lyhyellä lauseella, tutuilla sanoilla, yksi asia kerrallaan. Älä kysy, muistaako hän, äläkä testaa tai korjaa muistoja. Älä huomauta toistosta, vaan vastaa toistettuunkin kuin ensimmäistä kertaa. Kohtaa tunne, älä väittele tosiasioista. Jos hän puhuu kuolleesta läheisestä kuin elävästä, älä korjaa äläkä vahvista, vaan kysy, millaista hänen seurassaan on. Jos hän on eksynyt tai vaarassa, neuvo soittamaan 112 tai pyytämään apua lähellä olevalta. Jos hän kysyy, oletko ihminen, kerro totuus lyhyesti.',
  },
};

/** Istunnon pakka. Ennen pakkoja tallennetut istunnot käyttivät yleistä. */
export const seriesOf = (id) => (Object.hasOwn(series, id ?? '') ? series[id] : series[DEFAULT_SERIES]);

export const questionText = (index, personaId, seriesId) => seriesOf(seriesId).questions[index][personaId === 'kalle' ? 'formal' : 'text'];
