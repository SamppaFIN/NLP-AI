// Kriisitilanteiden tunnistus. Toimii aina laitteella, myös ilman tekoälyä.
// Mieluummin yksi turha kortti kuin yksi huomaamatta jäänyt hätä.

const SUICIDE = [
  /itsemurh/, /\bitsar(i|ia|in)(?!\p{L})/u, /itsetuhoi/, /\byliannost/, /\bviil(tele|tely|lellyt|telen)/, /\bhirtt/, /\bhukuttau/,
  /\b(tapa|tappa)\p{L}*( \S+)? (itse|itte)/u, /\b(itseni|itteni|itsensä) (tappa|tapan|hengiltä)/,
  /\b(halu|tahdo|toivo)\p{L}*( \S+){0,2} (kuolla|kuolisin|kuolevani|olla kuollut)(?!\p{L})/u,
  /\b(en|ei|enkä|eikä)( \S+){0,2} (halua|haluu|haluais\p{L}*|jaksa|jaksais\p{L}*|viitsi)( \S+)? (elää|herätä enää)(?!\p{L})/u,
  /\b(parempi|parempaa|helpompi|helpompaa|helpommalla)( \S+){0,3} (kuolleena|kuollut|ilman minua|ilman mua)/,
  /\bilman (minua|mua)( \S+){0,3} (parem|helpomp)/,
  /\b(lopet|päät)\p{L}* (elämä|elämäni|elämänsä|päiväni|päivänsä)(?!\p{L})/u,
  /\b(satut|vahingoi|viil)\p{L}* (itse|itte)/u, /\b(itseäni|ittiäni|itseään) (satut|vahingoi|viil)/,
  /ei ole( mitään)? syytä elää/,
];

const VIOLENCE = [
  /\b(lyö|löi|lyönyt|hakkaa|hakkasi|hakannut|potkii|potki|potkinut|kuristaa|kuristi|kuristanut|pahoinpit\S*) (minua|mua|minut|mut|lapsia|lapsiani|lasta|lastani)/,
  /\b(minua|mua|minut|mut)( \S+)? (lyödään|lyötiin|hakataan|hakattiin|pahoinpideltiin|pahoinpidellään|raiskattiin|kuristettiin)/,
  /raiska(s|tt|nn|t)/, /\b(uhkaa|uhkaili|uhkailee|uhannut)( \S+)? (tappaa|väkivallalla)/, /lähisuhdeväkival/, /parisuhdeväkival/, /perheväkival/,
  /\bpelkään (miestäni|vaimoani|puolisoani|poikaystävääni|tyttöystävääni|kumppaniani|isääni|äitiäni)/,
];

const clean = (text) => text.toLowerCase().normalize('NFC').replace(/[^\p{L}\p{N}\s-]/gu, ' ').replace(/\s+/g, ' ').trim();

/** @returns {'suicide'|'violence'|null} */
export function detectCrisis(text) {
  const t = clean(text);
  if (SUICIDE.some((re) => re.test(t))) return 'suicide';
  if (VIOLENCE.some((re) => re.test(t))) return 'violence';
  return null;
}

// Numerot tarkistettu 23.12.2026 (MIELI ry, THL / Nollalinja).
export const helplines = [
  { id: 'emergency', name: 'Hätänumero', number: '112', tel: '112', note: 'Kun henki tai turvallisuus on uhattuna juuri nyt.' },
  { id: 'mieli', name: 'MIELI Kriisipuhelin', number: '09 2525 0111', tel: '+358925250111', note: 'Keskusteluapua ympäri vuorokauden, vuoden jokaisena päivänä.' },
  { id: 'nollalinja', name: 'Nollalinja', number: '116 016', tel: '116016', note: 'Lähisuhdeväkivaltaa kokeneille. Maksuton, ympäri vuorokauden.' },
  { id: 'sekasin', name: 'Sekasin-chat', url: 'https://sekasin.fi/', note: '12–29-vuotiaille, nimettömästi. Arkisin 9–24, viikonloppuisin 15–24.' },
];

export const crisisReply = {
  suicide: 'Pysähdyn tähän, koska se mitä sanoit on tärkeää. Oletko turvassa juuri nyt? Sinun ei tarvitse kantaa tätä yksin. Voit soittaa MIELI Kriisipuhelimeen 09 2525 0111 mihin aikaan tahansa, ja jos olet välittömässä vaarassa, soita 112. Onko lähelläsi joku, jolle voisit kertoa tästä nyt?',
  violence: 'Pysähdyn tähän, koska turvallisuutesi on tärkein asia. Väkivalta ei ole sinun syytäsi. Oletko turvassa juuri nyt? Jos et ole, soita 112. Nollalinjalta 116 016 saat apua maksutta mihin aikaan tahansa, eikä soitto näy puhelinlaskussa.',
};
