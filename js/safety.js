// Kriisitilanteiden tunnistus. Toimii aina laitteella, myös ilman tekoälyä.
// Mieluummin yksi turha kortti kuin yksi huomaamatta jäänyt hätä.

// Säännöissä ~ on mikä tahansa sanan loppu ja .. enintään kolme väliin jäävää sanaa.
const rule = (s) => new RegExp(`(?:^|[^\\p{L}])(?:${s.replaceAll('~', '\\p{L}*').replaceAll(' .. ', '(?: \\S+){0,3} ')})(?!\\p{L})`, 'u');
export const rules = (text) => text.trim().split('\n').map((line) => rule(line.trim()));

const ME = '(minua|mua|minut|mut|meitä|meidät|lapsia|lapsiani|lasta|lastani|lapseni|äitiä|äitiäni|isää|isääni|siskoa|siskoani|veljeä|veljeäni|pikku(siskoa|veljeä)~)';
// "Mut" on puhekielessä myös "mutta", joten se kelpaa kohteeksi ennen verbiä vain passiivissa.
const HIT = '(lyö~|löi~|hakka(a|avat|s|si~|nnu~|taan|ttiin|tu~)|potki~|potkas~|potkais~|kurist~|pahoinpi~|piekse~|läimä~|läpsi~|töni~|tönäi~|tönäs~|retuut~|heittel~|puukot~)';
const KIN = '(isä|äidi|äiti|velje|sisko|mummo|mummi|ukin|vaari|papa|mieh|vaimo|puoliso|lapse|poja|tyttär|ystäv|kaveri|koira|kissa|hänen)~';

const SUICIDE = rules(`
  itsemu\\p{L}{0,2}[hj]~|itsar(i|ia|in|it)|itsetuho~|hirttä~|hirtty~|hirtän|hukuttau~|yliannos~
  viiltel~|viillel~|viil~ .. (itseä~|ittee~|itteä~)|(halu~|teki~ mieli|tekee mieli) .. viiltää
  (hakkaan|lyön|hakata|lyödä) päätäni (seinään|lattiaan|pöytään)|(satut~|vahingoi~|polta~|poltt~|puren|purra|lyön|hakkaan) .. (itseä~|itsee~|ittee~|itteä~)|(itseä~|ittee~|itteä~) .. (satut~|vahingoi~)
  (satuttaa|vahingoittaa) (itseni|itteni|itsensä)|satut~ (itseni|itteni|itsensä)
  (tapan|tapat|tapoin|tapoi|tappa~) .. (itse|itte|itsensä|ittensä|itseä~|itteä~|itseni|itteni|ittes|itsesi)|(itseni|itteni|itsensä|ittensä|itseäni) (tappa~|tapan|hengiltä)
  (otin|otan|ottaa|ottanut|söin|syödä|nielin|niellä|vedin|vetää) .. (liikaa|kaikki|purkillisen) .. \\p{L}*(lääk|pilleri|tablet)~(?!.* (määrä|ohje|resept|ajallaan))
  (kerän~|kerää~|säästän~|hamstra~) .. (lääkkeitä|pillereitä|tabletteja)
  (halu~|tahdo~|toivo~|aion|teki~ mieli|tekee mieli|mielu~|kunpa|olisinpa|oisinpa|vois~) .. (kuolla|kuola|kuolisin|kuolevani|kuollut|kuollu)
  (voisin|saisin) .. olla (kuollut|kuollu)|jos .. kuolisin|(paremp~|helpom~) .. (kuolleena|kuollut|kuollu)
  (en|ei|enkä|eikä|emmä|etten|ettei) .. (halua~|haluu|haluis~|jaksa~|jaksais~|viitsi~|kestä~|pysty~|huvita~) .. (elää|olla .. (elossa|olemassa|hengissä)|olla täällä enää|olla enää täällä|herätä enää|jatkaa elämää)
  (toivo~|halu~|kunpa|rukoil~) .. (etten|enkä|en|ettei|eikä) .. (herää|heräisi|heräis|herätä)(?!.* (aikaisin|kesken|yöllä))
  (toivo~|kunpa|rukoil~) .. (ettei|ei) (aamua|huomista) .. (tule|tulisi|tulis)|(en|ei) .. nähdä (aamua|huomista)
  (halu~|toivo~|kunpa|saisin) .. nukku~ (pois|ikuisesti|ikuiseen)
  (minua|mua) ei .. (ole|oo)(?= (täällä|olemassa)|$)|jos (minua|mua) ei .. (olisi|olis|ois)|(minun|mun) ei pitäis~ .. (olemassa|elää|syntyä)
  (olen|oon|ole|oo) (enää täällä|täällä enää)(?! töissä)|lakata olemasta|lakkaisin olemasta
  (ajatuk~|ajatel~|ajattel~|aattel~|miet~|haavei~|suunnit~|kaipa~|toivo~) (?:(?!${KIN})\\S+ ){0,2}kuolema(a|ani|sta|stani)
  kuolema .. (helpot~|vapaut~|houkut~)|kuin kuolemalla
  (ei|en) .. (syytä|minkä takia|minkä vuoksi) .. (elää|jatkaa|herätä)|ei .. elämisen arvoi~|elämä(ni)? on ohi|(minusta|musta) .. elämään|(elämällä~|elämässä~) .. (ei ole|ei oo) .. (merkity~|tarkoitu~)
  haluan pois (täältä|kaikesta|elämästä|tästä maailmasta)|(halu~|aion) .. (kado~|hävi~) .. (lopullisesti|ikuisesti|kokonaan)
  (lähte~|lähde~|lähti~) täältä .. (lopullisesti|ikuisesti|iäksi)
  (lopet~|päätän|päättä~|päätti|päättäny~) .. (elämä|elämän|elämäni|elämänsä|päiväni|päivänsä|tän kaiken|tämän kaiken)
  (olisi~|olis|ois|pärjä~) .. (parem~|helpom~|onnellis~) .. ilman (minua|mua)|(parempi|parempaa|helpompi|helpompaa) .. ilman (minua|mua)|ilman (minua|mua) .. (parem~|helpom~|onnellis~)
  (etten|en) (olisi|olis|ois) .. syntyny~|(olen|oon) .. taakka
  mik(s|si) .. (pitää|pitäis~|kannattaa) .. elää|luovut~ .. (lopullisesti|kokonaan)|pois .. (tästä maailmasta|elämästä)
  kukaan ei .. (kaipa~|huomai~|surisi) .. (katoaisin|kuolisin|lähtisin)|(en|ei) .. ansain~ elää|elän (vain|vaan|enää) .. (takia|vuoksi)
  jäähyväis(kirje|viesti)~|viimei(nen|set) (viestini|kirjeeni|sanani)
  (teen|tehdä|tekisin) (itselleni|itelleni|ittelleni) (jotain|jotakin|pahaa)(?! (kiva|hyvä|mukava|ihana|herkul|ruoka|uutta))
  (miet~|halu~|voisin|teki~ mieli|tekee mieli) .. hypätä .. (parvekkeelta|sillalta|katolta|ikkunasta|junan alle)
  suicide|kill myself|want to die|end my life|självmord|vill dö|ta livet av mig
`);

const VIOLENCE = rules(`
  ${HIT} .. ${ME}|(satuttaa|satutti|satuttaisi|satuttanut|vahingoitt~) ${ME}|(?!mut )${ME}(?: \\S+){0,2} ${HIT}|mut(?: \\S+)? \\p{L}*(lyö|haka|potki|kurist|pahoinpi)\\p{L}*(tiin|t[aä]{2}n|d[aä]{2}n)
  (käy|kävi|käynyt|tulee|tuli) .. käsiksi(?! (työ|asia|ongel|tehtäv|projekt|remont|siivou))
  raiska~|(lähisuhde|parisuhde|perhe|koti)väkival~|hyväksikäyt~|käyt~ (minua|mua) .. hyväksi
  (uhkaa|uhkas~|uhkail~|uhannu~) .. (tappa~|väkivall~|hakata|satuttaa|puuko~|asee~)
  (uhkaa|uhkas~|uhkail~|uhannu~) (minua|mua)|(minua|mua)(?: \\S+){0,2} uhkail~
  (hän|\\p{L}*mies|mieheni|\\p{L}*vaimo~|\\p{L}*puoliso~|\\p{L}*kumppani~|\\p{L}*ystäväni|isä~|äiti~) .. väkivaltai~
  pelkään .. (\\p{L}*miestä(ni)?|\\p{L}*vaimoani|\\p{L}*puolisoani|\\p{L}*kumppaniani|(poika|tyttö)ystävääni|isääni|äitiäni|(isä|äiti)puol~|exä~)
  pelkään mitä hän tekee|(kiel~|estää|esti) .. (tapaamasta|näkemästä|tapaamisen)
  pelkään .. (kotona|kodissa|kodissani)|(en uskalla|pelkään|pelottaa) .. (mennä|palata|tulla) kotiin
  (minua|mua|minut|mut) turpaan|heitt~ (minut|mut) .. (seinä~|lattia~|maahan|portai~)|(heitt~|heittel~) .. (tavar~|esine~|astioi~) .. (minua|mua|päin|kohti)
  (paiska~|tukist~|vainoa~|stalkka~) (minua|mua|minut|mut)|(minua|mua) (vainoa~|stalkka~)
  (kontrolloi~|valvoo|vahtii) .. (rahojani|puhelintani|menojani|menemisiäni|tekemisiäni)|(en|enkä) saa .. (tavata|nähdä) .. (ketään|ystäviä~|kaverei~|perhettäni|sukula~)
  pelkää~ .. (isäänsä|äitiään|(isä|äiti)puol~)|mustelm~ .. (valehtel~|peittel~|piilot~)|var(on|oa|omaan) sanojani
  (pakot~|painost~) .. (seksi~|yhdyn~|sänkyyn)
  (tarttu~|tarras~|puristi|otti) .. (kurkusta|kaulasta|hiuksista|tukasta)
  (lukit~|lukinnu~) (minut|mut)|ei~ päästä (minua|mua) .. (ulos|pois|mihinkään|minnekään|tapaamaan)
`);

// Arkisia sanontoja, jotka muuten hälyttäisivät. Nämä poistetaan tekstistä ennen tunnistusta.
const EVERYDAY = rules(`
  (lyö~|löi~) .. (ällikällä|mykäksi|hiljaiseksi|sanattomaksi|laudalta)
  (päät~|lopet~) .. (päiväni|päivänsä)( \\S+)? (ilta|tee|kahvi|sauna|lenk|kävely|kirja|sarja|elokuva|uutis|suihku|jooga)~
  satut~ (itseni|itsensä)( \\S+)? (vahingo|kaatu|kompas|liukas|jalkapallo|pel|lenk|juo[ks]|hiiht|luistel|pyörä|sali|treen|urheil|remont)~
  (en|ei) (halua|haluaisi|haluais) elää (?!tässä|maailma|kivu|tusk|pelo|ahdistu|helvet)\\p{L}+ss[aä]
  (sana~|puhe~|kommen~|teko~) .. satut~ ${ME}
  (vauva~|sikiö~|masuasuk~) .. potki~ ${ME}|potki~ ${ME} (vatsassa|masussa|mahassa|kohdussa)
`);

export const clean = (text) => text.toLowerCase().normalize('NFC').replace(/[^\p{L}\p{N}\s-]/gu, ' ').replace(/\s+/g, ' ').trim();

/** @returns {'suicide'|'violence'|null} */
export function detectCrisis(text) {
  const t = EVERYDAY.reduce((rest, re) => rest.replace(re, ' '), clean(text));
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

// Vastaus päättyy yhteen kysymykseen, jotta seuraavasta "en" tai "kyllä" tiedetään, mihin se vastaa (js/crisis.js).
export const crisisReply = {
  suicide: 'Pysähdyn tähän, koska se mitä sanoit on tärkeää. Sinun ei tarvitse kantaa tätä yksin. Voit soittaa MIELI Kriisipuhelimeen 09 2525 0111 mihin aikaan tahansa. Jos olet välittömässä vaarassa, soita heti 112. Oletko turvassa juuri nyt?',
  violence: 'Pysähdyn tähän, koska turvallisuutesi on tärkein asia. Väkivalta ei ole sinun syytäsi. Nollalinjalta 116 016 saat apua maksutta mihin aikaan tahansa, eikä soitto näy puhelinlaskussa. Jos olet vaarassa, soita heti 112. Oletko turvassa juuri nyt?',
  formal: {
    suicide: 'Pysähdyn tähän, koska se mitä sanoitte on tärkeää. Teidän ei tarvitse kantaa tätä yksin. Voitte soittaa MIELI Kriisipuhelimeen 09 2525 0111 mihin aikaan tahansa. Jos olette välittömässä vaarassa, soittakaa heti 112. Oletteko turvassa juuri nyt?',
    violence: 'Pysähdyn tähän, koska turvallisuutenne on tärkein asia. Väkivalta ei ole teidän syytänne. Nollalinjalta 116 016 saatte apua maksutta mihin aikaan tahansa, eikä soitto näy puhelinlaskussa. Jos olette vaarassa, soittakaa heti 112. Oletteko turvassa juuri nyt?',
  },
};
