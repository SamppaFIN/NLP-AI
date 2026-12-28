import { DEFAULT_PERSONA, personas, roman, suits, SUMMARY_CRISIS, SUMMARY_PROMPT } from './personas.js';
import { DEFAULT_SERIES, questionText, series, seriesOf } from './series.js';
import { backSvg, cardSvg, moodSvg, questionSvg } from './cards.js';
import { aiReady, chat, cloudReady, connectUrl, currentModel, finishConnect, listModels, MODELS, parseSummary } from './ai.js';
import { canListen, canReadAloud, canSpeak, CLOUD_VOICES, createListener, createSpeaker, finnishVoices, isNatural, onVoicesChanged, readerChoice, unlockAudio } from './voice.js';
import { helplines } from './safety.js';
import { crisisCard, crisisEver, crisisTurn, safeSummary } from './crisis.js';
import { MEGABYTES, meaningReady, removeMeaning, soundsWorrying, startMeaning, wakeMeaning } from './meaning.js';
import { localReply, localSummary } from './kalle.js';
import { buildPayload } from './payload.js';
import { store } from './store.js';

const $ = (id) => document.getElementById(id);

/** Luo elementin. Teksti menee aina textContentiin, joten käyttäjän ja tekoälyn sisältö ei voi olla koodia. */
function el(tag, props = {}, ...children) {
  const { dataset, svg, ...rest } = props;
  const node = Object.assign(document.createElement(tag), rest);
  Object.assign(node.dataset, dataset);
  if (svg) node.innerHTML = svg; // vain cards.js:n kiinteä kuvitus
  node.append(...children.filter((c) => c != null));
  return node;
}

const ids = Object.keys(personas);
const FACE_Y = { fool: 172, hermit: 172, wheel: 174, justice: 154, temperance: 153, star: 141, moon: 124, sun: 128, world: 184 };
const MOODS = ['Raskas', 'Vaisu', 'Siltä väliltä', 'Ihan hyvä', 'Valoisa'];

let persona = Object.hasOwn(personas, store.persona.get()) ? store.persona.get() : DEFAULT_PERSONA;
let deck = Object.hasOwn(series, store.series.get()) ? store.series.get() : DEFAULT_SERIES;
let session = null;
let abort = null; // käynnissä oleva vastaus
let handsFree = false; // muutokset setHandsFreen kautta, jotta nappi pysyy tilassa mukana

// ── Ilmoitukset ─────────────────────────────────────────────
let toastTimer;
function toast(text, action) {
  const node = $('toast');
  node.replaceChildren(text);
  if (action) node.append(el('button', { type: 'button', textContent: action.label, onclick: () => { node.classList.remove('on'); action.run(); } }));
  // Modaali-ikkuna peittäisi ilmoituksen, joten se siirretään auki olevan sisään.
  (document.querySelector('dialog[open]') ?? document.body).append(node);
  requestAnimationFrame(() => node.classList.add('on'));
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => node.classList.remove('on'), action ? 7000 : 4500);
}

// ── Näkymät ─────────────────────────────────────────────────
let view = 'start'; // päivittyy heti, vaikka animoitu siirtymä vaihtaa DOMin vasta hetken päästä
function show(next, { push = true, after = () => {} } = {}) {
  if (view === next) return;
  view = next;
  const swap = () => {
    for (const id of ['start', 'session', 'summary']) $(id).hidden = id !== view;
    $(view).scrollTop = 0;
    if (view === 'start') renderStart();
    if (view === 'session') $('log').scrollTop = $('log').scrollHeight;
    after();
  };
  if (document.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const t = document.startViewTransition(swap);
    for (const promise of [t.ready, t.finished]) promise.catch(() => {}); // esim. ruudun kääntö keskeyttää siirtymän
  } else swap();
  if (push) history[view === 'start' || history.state?.view ? 'replaceState' : 'pushState']({ view: view === 'start' ? null : view }, '');
}

function leaveSession() {
  abort?.abort();
  listener.stop(true);
  speaker.stop();
  setHandsFree(false);
  setState('idle');
  if (view === 'session') save();
}

function goHome(opts) {
  if (session) leaveSession();
  session = null;
  show('start', opts);
}

addEventListener('popstate', () => goHome({ push: false }));

// ── Etusivu ─────────────────────────────────────────────────
const fan = $('fan');
ids.forEach((id) => {
  const p = personas[id];
  const button = el('button', { type: 'button', svg: cardSvg(p.card, p), onclick: () => choose(id) });
  button.setAttribute('role', 'radio');
  button.setAttribute('aria-label', `${p.title}: ${p.name}. ${p.approach}`);
  fan.append(button);
});

function choose(id, focus = false) {
  persona = id;
  store.persona.set(id);
  renderFan();
  if (focus) fan.children[ids.indexOf(id)].focus({ preventScroll: true });
}

const step = (n, focus) => choose(ids[(ids.indexOf(persona) + n + ids.length) % ids.length], focus);

function renderFan() {
  const at = ids.indexOf(persona);
  const half = Math.floor(ids.length / 2);
  [...fan.children].forEach((node, i) => {
    const d = ((i - at + half + ids.length) % ids.length) - half;
    const before = Number(node.dataset.d ?? d);
    node.classList.toggle('jump', Math.abs(d - before) > half); // kiertää reunalta toiselle
    node.dataset.d = d;
    node.classList.toggle('far', Math.abs(d) > 3);
    node.style.setProperty('--d', d);
    node.setAttribute('aria-checked', String(d === 0));
    node.tabIndex = d === 0 ? 0 : -1;
  });
  const p = personas[persona];
  $('chosenName').textContent = p.name;
  $('chosenApproach').textContent = p.approach;
  $('chosenAbout').textContent = p.about;
}

fan.addEventListener('keydown', (e) => {
  const n = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
  if (n) { e.preventDefault(); step(n, true); }
});
let swipeX = null;
let swiped = false;
fan.addEventListener('pointerdown', (e) => { swipeX = e.clientX; swiped = false; });
fan.addEventListener('pointerup', (e) => {
  const dx = swipeX == null ? 0 : e.clientX - swipeX;
  swipeX = null;
  if (Math.abs(dx) > 36) { swiped = true; step(dx < 0 ? 1 : -1); }
});
fan.addEventListener('click', (e) => { if (swiped) { e.stopPropagation(); swiped = false; } }, true);
$('prevCard').onclick = () => step(-1);
$('nextCard').onclick = () => step(1);

const unfinished = () => store.sessions().find((s) => !s.summary && s.messages.some((m) => m.role === 'user'));

const modelLabel = () => {
  const p = store.prefs.get();
  if (p.provider === 'local') return `${p.localModel}, oma palvelin`;
  const id = currentModel();
  return `${MODELS.find((m) => m.id === id)?.label.split(':')[0] ?? id}, OpenRouter`;
};

// Kysymyspakan valinta
const deckNote = ({ note, tel }) => (note ? [note, ...(tel ? [' ', el('a', { href: tel.href, className: 'tel', textContent: tel.number })] : [])] : []);
function renderDeckPick() {
  $('deckPick').replaceChildren(
    el('span', { className: 'mini-back', svg: backSvg(deck) }),
    el('span', {}, el('b', { textContent: series[deck].name }), series[deck].use),
    el('span', { className: 'change', textContent: 'Vaihda' }));
  $('deckPick').setAttribute('aria-label', `Kysymyspakka: ${series[deck].name}, ${series[deck].use.toLowerCase()}. Vaihda`);
}
$('deckPick').onclick = () => {
  $('deckList').replaceChildren(...Object.entries(series).map(([id, s]) => {
    const choice = el('button', { type: 'button', onclick: () => {
      deck = id;
      // Pakka voi kertoa terveydestä, joten sitä ei muisteta, jos tallennus on pois päältä.
      if (store.prefs.get().save) store.series.set(id);
      renderDeckPick();
      $('deckDialog').close();
    } }, el('span', { className: 'back', svg: backSvg(id) }), el('span', {}, el('strong', { textContent: s.name }), el('b', { textContent: s.use }), el('span', { textContent: s.about })));
    choice.setAttribute('aria-pressed', String(id === deck));
    return el('div', { className: 'deck-choice' }, choice, s.note ? el('p', { className: 'hint' }, ...deckNote(s)) : null);
  }));
  $('deckDialog').showModal();
};

function renderStart() {
  renderFan();
  renderDeckPick();
  $('resumeBtn').hidden = !unfinished();
  $('modeLine').replaceChildren(
    aiReady() ? `Tekoäly: ${modelLabel()}. ` : 'Vastaa laitteellasi, ilman tekoälyä. ',
    el('button', { type: 'button', className: 'link', textContent: aiReady() ? 'Vaihda' : 'Ota käyttöön', onclick: openSettings }),
  );
}

$('writeBtn').onclick = () => startSession(false);
$('speakBtn').hidden = !canListen;
$('speakBtn').onclick = () => { unlockAudio(); startSession(true); };
$('resumeBtn').onclick = () => { const s = unfinished(); if (s) openSession(s); };
$('homeBtn').onclick = () => goHome();

// ── Istunto ─────────────────────────────────────────────────
function startSession(voice) {
  session = { id: crypto.randomUUID(), persona, series: deck, startedAt: Date.now(), messages: [], moodBefore: null, moodAfter: null, summary: null };
  handsFree = voice;
  // Kosketusnäytöllä kohdistus nostaisi näppäimistön kortin päälle.
  enterSession(() => { if (!voice && matchMedia('(hover: hover)').matches) $('input').focus(); });
  const hello = series[deck].hello?.[persona === 'kalle' ? 1 : 0] ?? personas[persona].hello;
  push({ role: 'assistant', text: hello });
  const question = draw();
  if (voice || store.prefs.get().speak) speakWhole(`${hello} ${question}`);
}

function openSession(saved) {
  session = structuredClone(saved);
  setHandsFree(false);
  if (Object.hasOwn(personas, session.persona)) persona = session.persona;
  enterSession();
  session.messages.forEach((m, i) => renderMessage(m, i));
  $('log').scrollTop = $('log').scrollHeight;
}

function enterSession(after) {
  pinned = null;
  const p = personas[session.persona] ?? personas[DEFAULT_PERSONA];
  $('stageCard').innerHTML = cardSvg(p.card, p);
  $('stage').style.setProperty('--fy', FACE_Y[p.card]);
  $('stageName').textContent = p.name;
  $('session').classList.toggle('simple', Boolean(seriesOf(session.series).simple));
  $('deckPile').innerHTML = backSvg(session.series);
  $('log').replaceChildren();
  $('input').value = '';
  setState('idle');
  renderDeck();
  renderSpeak();
  show('session', { after });
  if (store.prefs.get().meaning && !meaningReady()) {
    wakeMeaning().then((found) => found || store.prefs.set({ meaning: false })).catch((err) => console.error(err)); // säännöt toimivat joka tapauksessa
  }
}

const STATUS = { idle: '', listening: 'kuuntelee', thinking: 'miettii', talking: 'puhuu' };
function setState(state) {
  $('stage').dataset.state = state;
  $('stageStatus').textContent = STATUS[state];
}

function save() {
  if (!session || !store.prefs.get().save || !session.messages.some((m) => m.role === 'user')) return;
  session.updatedAt = Date.now();
  if (!store.saveSession(session)) toast('Istuntoa ei voitu tallentaa. Selaimen tallennustila on täynnä tai estetty.');
}

function push(message) {
  message.at = Date.now();
  session.messages.push(message);
  const node = renderMessage(message, session.messages.length - 1);
  save();
  return node;
}

function renderMessage(m, index) {
  let node;
  if (m.role === 'card') node = drawnCard(m, index);
  else if (m.role === 'help') node = helpCard(m.kind);
  else node = el('p', { className: `msg ${m.role}`, textContent: m.text });
  $('log').append(node);
  scrollDown();
  return node;
}

let pinned = null; // kriisikortti, joka pidetään näkyvissä vastauksen ajan
const nearEnd = () => { const log = $('log'); return log.scrollHeight - log.scrollTop - log.clientHeight < 120; };
function scrollDown() {
  if (pinned) pinned.scrollIntoView({ block: 'start' });
  else $('log').scrollTop = $('log').scrollHeight;
}

// Kysymyspakka
const drawnCount = () => session.messages.filter((m) => m.role === 'card').length;

function draw() {
  const index = drawnCount();
  pinned = null;
  if (index >= seriesOf(session.series).questions.length) return '';
  push({ role: 'card', index });
  renderDeck();
  return questionText(index, session.persona, session.series);
}

function drawnCard(m, position) {
  const q = seriesOf(session.series).questions[m.index];
  const suit = suits[q.suit];
  const node = el('div', { className: 'drawn', dataset: { suit: q.suit } },
    el('div', { className: 'flip', title: `${suit.name}, ${suit.theme}`, svg: questionSvg(q.suit, roman(m.index + 1)) }),
    el('h2', { textContent: questionText(m.index, session.persona, session.series) }));
  if (position > 1 || m.index > 0) return node;
  // Ensimmäiseen kysymykseen voi vastata myös kuvalla.
  const row = moodRow(session.persona === 'kalle' ? 'Voitte myös näyttää olonne auringolla.' : 'Voit myös näyttää olosi auringolla.', session.moodBefore, (level) => { session.moodBefore = level; save(); });
  return el('div', { className: 'mood-row' }, node, row);
}

function moodRow(label, selected, onPick) {
  const caption = el('p', { textContent: selected ? MOODS[selected - 1] : label });
  const buttons = MOODS.map((name, i) => {
    const b = el('button', { type: 'button', title: name, svg: moodSvg(i + 1), onclick: () => { buttons.forEach((x) => x.setAttribute('aria-pressed', String(x === b))); caption.textContent = name; onPick(i + 1); } });
    b.setAttribute('aria-label', name);
    b.setAttribute('aria-pressed', String(selected === i + 1));
    return b;
  });
  const group = el('div', { className: 'moods' }, ...buttons);
  group.setAttribute('role', 'group');
  group.setAttribute('aria-label', label);
  return el('div', { className: 'mood-pick' }, group, caption);
}

function renderDeck() {
  const left = seriesOf(session.series).questions.length - drawnCount();
  $('drawBtn').disabled = left === 0;
  $('drawLabel').replaceChildren(left ? 'Nosta kysymys' : 'Pakka on nostettu', el('small', { textContent: left ? `${left} jäljellä` : 'Voit jatkaa vapaasti' }));
}
$('drawBtn').onclick = () => {
  if (abort) return;
  listener.stop(true);
  const text = draw();
  if (text && (handsFree || store.prefs.get().speak)) speakWhole(text);
  else $('input').focus({ preventScroll: true });
};

// Kriisiapu
function helplineList(onlyIds) {
  return el('ul', { className: 'lines' }, ...helplines.filter((h) => !onlyIds || onlyIds.includes(h.id)).map((h) =>
    el('li', {}, el('a', { href: h.tel ? `tel:${h.tel}` : h.url, ...(h.url && { target: '_blank', rel: 'noopener noreferrer' }) },
      el('b', { textContent: h.name }), el('strong', { textContent: h.number ?? 'Avaa chat' }), el('span', { textContent: h.note })))));
}
const HELP = {
  suicide: ['Et ole tämän kanssa yksin. Näistä saat ihmisen langan päähän nyt.', ['emergency', 'mieli', 'sekasin']],
  violence: ['Turvallisuutesi on tärkeintä. Näistä saat apua ihmiseltä nyt.', ['emergency', 'nollalinja']],
  // Merkityksen perusteella ei tiedetä, mistä hätä johtuu, eikä sitä väitetä varmaksi.
  unsure: ['Jos sinulla on nyt hätä tai turvaton olo, näistä saat ihmisen langan päähän.', undefined],
};
const helpCard = (kind) => el('div', { className: 'help' }, el('p', { textContent: (HELP[kind] ?? HELP.suicide)[0] }), helplineList((HELP[kind] ?? HELP.suicide)[1]));
$('crisisList').append(helplineList());

function showHelp(kind) {
  pinned = push({ role: 'help', kind });
  scrollDown();
}

/** Säännöt eivät osuneet. Kortti tulee hetken päästä, jos viestin merkitys huolestuttaa. Vastaus ei odota tätä. */
async function checkMeaning(text, current) {
  try {
    if (await soundsWorrying(text) && session === current && !session.messages.slice(-6).some((m) => m.role === 'help')) showHelp('unsure');
  } catch (err) { console.error(err); }
}

// Viestin lähetys ja vastaus
async function send(text) {
  text = text.trim();
  if (!text || abort || !session) return;
  listener.stop(true);
  speaker.stop();
  $('input').value = '';
  fitInput();
  session.summary = null; // jatkettu istunto saa uuden yhteenvedon
  pinned = null;
  push({ role: 'user', text });
  const crisis = crisisCard(session.messages);
  if (crisis) showHelp(crisis);
  else if (meaningReady() && !crisisTurn(session.messages)) checkMeaning(text, session); // kriisin aikana säännöt riittävät
  await respond();
}

async function respond({ local = !aiReady() } = {}) {
  const current = session;
  const controller = new AbortController();
  abort = controller;
  document.body.classList.add('busy');
  $('sendBtn').setAttribute('aria-label', 'Keskeytä vastaus');
  setState('thinking');
  const node = el('p', { className: 'msg assistant thinking', textContent: '…' });
  $('log').append(node);
  scrollDown();

  const aloud = handsFree || store.prefs.get().speak;
  if (aloud) speaker.begin(voiceFor(current.persona, current.series));
  let text = '';
  const onText = (t) => {
    text = t;
    const follow = nearEnd(); // jos käyttäjä on selannut ylös, häntä ei vedetä takaisin
    node.classList.remove('thinking');
    node.textContent = t;
    if (!aloud) setState('talking');
    if (follow) scrollDown();
    if (aloud) speaker.feed(t);
  };

  try {
    if (local) {
      await new Promise((resolve, reject) => {
        const timer = setTimeout(resolve, 700);
        controller.signal.addEventListener('abort', () => { clearTimeout(timer); reject(new DOMException('', 'AbortError')); });
      });
      onText(localReply(current.messages.filter((m) => m.text), current.persona, current.series));
    } else {
      onText(await chat(buildPayload(current, { memory: memoryFor(current) }), { onText, signal: controller.signal }));
    }
  } catch (err) {
    if (err.name !== 'AbortError') {
      console.error(err);
      speaker.stop();
      node.replaceWith(errorNote(err.name === 'AiError' ? err.message : 'Vastaus katkesi. Yritä uudelleen.'));
      scrollDown();
      text = '';
      setHandsFree(false);
    }
  }

  abort = null;
  document.body.classList.remove('busy');
  $('sendBtn').setAttribute('aria-label', 'Lähetä');
  if (text) {
    const message = { role: 'assistant', text, at: Date.now() };
    current.messages.push(message);
    if (current === session) save();
  } else if (node.isConnected) node.remove();

  if (controller.signal.aborted || !text) { speaker.stop(); setState('idle'); return; }
  if (aloud) speaker.feed(text, true);
  else if (local) setTimeout(() => { if (!abort && $('stage').dataset.state === 'talking') setState('idle'); }, Math.min(3500, text.length * 28));
  else setState('idle');
}

function errorNote(message) {
  const note = el('div', { className: 'note' }, el('p', { textContent: message }));
  const retry = (opts) => () => { if (abort) return; note.remove(); respond(opts); };
  note.append(el('div', { className: 'actions' },
    el('button', { type: 'button', className: 'btn primary', textContent: 'Yritä uudelleen', onclick: retry() }),
    el('button', { type: 'button', className: 'btn', textContent: 'Vastaa ilman tekoälyä', onclick: retry({ local: true }) }),
    el('button', { type: 'button', className: 'btn', textContent: 'Asetukset', onclick: openSettings })));
  note.setAttribute('role', 'alert');
  return note;
}

function memoryFor(current) {
  // Muistisairaalle ei palata viime kertaan, ja pakat pidetään erillään: samaa laitetta voi käyttää myös läheinen.
  if (!store.prefs.get().memory || seriesOf(current.series).simple) return '';
  const last = store.sessions().find((s) => s.id !== current.id && s.summary && seriesOf(s.series) === seriesOf(current.series) && s.startedAt < current.startedAt);
  return last ? [last.summary.brought, last.summary.surfaced, last.summary.carry].filter(Boolean).join('\n') : '';
}

$('form').addEventListener('submit', (e) => {
  e.preventDefault();
  if (abort) { abort.abort(); return; }
  if (listener.active) { listener.stop(); if (handsFree) return; }
  send($('input').value);
});
$('input').addEventListener('keydown', (e) => {
  // Kosketusnäytöllä rivinvaihto on rivinvaihto, näppäimistöllä Enter lähettää.
  if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && matchMedia('(hover: hover)').matches) { e.preventDefault(); $('form').requestSubmit(); }
});
function fitInput() {
  if (CSS.supports('field-sizing', 'content')) return;
  const t = $('input');
  t.style.height = 'auto';
  t.style.height = `${t.scrollHeight}px`;
}
$('input').addEventListener('input', () => {
  fitInput();
  if (listener.active) { setHandsFree(false); listener.stop(true); } // näppäily keskeyttää sanelun
});

// ── Ääni ────────────────────────────────────────────────────
const speaker = createSpeaker({
  onStart: () => setState('talking'),
  onEnd: () => {
    if (view !== 'session') return;
    setState('idle');
    if (handsFree && !abort) listener.start({ autoStop: true });
  },
  onError: (err) => {
    console.warn(err.message, err.cause ?? '');
    toast(err.message, { label: 'Asetukset', run: openSettings });
  },
});
for (const type of ['click', 'keydown']) document.addEventListener(type, () => { if (handsFree || store.prefs.get().speak) unlockAudio(); }, true);

const listener = createListener({
  onText: (text) => { $('input').value = text; fitInput(); $('input').scrollTop = $('input').scrollHeight; },
  onDone: (text) => {
    if (handsFree && text) send(text);
    else if (handsFree) { setHandsFree(false); toast('En kuullut mitään. Paina mikrofonia, kun haluat jatkaa.'); }
    else $('input').focus({ preventScroll: true });
  },
  onState: (on) => {
    $('micBtn').classList.toggle('live', on);
    $('micBtn').setAttribute('aria-label', on ? 'Lopeta kuuntelu' : 'Puhu');
    if (on) setState('listening');
    else if ($('stage').dataset.state === 'listening') setState('idle');
  },
  onError: (code) => {
    setHandsFree(false);
    toast({
      'not-allowed': 'Mikrofonin käyttö on estetty. Salli se selaimen asetuksista.',
      'audio-capture': 'Mikrofonia ei löytynyt.',
      network: 'Puheentunnistus tarvitsee verkkoyhteyden.',
      'language-not-supported': 'Selain ei tunnista suomenkielistä puhetta.',
    }[code] ?? 'Puheentunnistus ei käynnistynyt. Voit jatkaa kirjoittamalla.');
  },
});

/** Kotipolussa laitteen ääni lukee hitaammin. */
const voiceFor = (personaId, seriesId) => { const { voice } = personas[personaId]; return seriesOf(seriesId).simple ? { ...voice, rate: voice.rate * 0.88 } : voice; };

function speakWhole(text) {
  if (!canReadAloud()) {
    toast('Laitteessasi ei ole suomenkielistä ääntä, joten en voi lukea ääneen.', { label: 'Näytä ohje', run: openSettings });
    if (handsFree) listener.start({ autoStop: true });
    return;
  }
  speaker.begin(voiceFor(session?.persona ?? persona, session?.series));
  speaker.feed(text, true);
}

$('micBtn').hidden = !canListen;
$('micBtn').onclick = () => {
  if (listener.active) { listener.stop(); return; }
  if (abort) return;
  speaker.stop();
  setHandsFree(store.prefs.get().speak || handsFree);
  listener.start({ autoStop: handsFree });
};

function setHandsFree(on) { handsFree = on; renderSpeak(); }

function renderSpeak() {
  $('speakToggle').hidden = !canSpeak;
  const on = handsFree || store.prefs.get().speak;
  $('speakToggle').setAttribute('aria-pressed', String(on));
  $('speakToggle').setAttribute('aria-label', 'Lue vastaukset ääneen');
}
$('speakToggle').onclick = () => {
  const on = !(handsFree || store.prefs.get().speak);
  if (on && !canReadAloud()) { toast('Laitteellasi ei ole suomenkielistä ääntä.', { label: 'Näytä ohje', run: openSettings }); return; }
  store.prefs.set({ speak: on });
  if (!on) { setHandsFree(false); speaker.stop(); if (!abort) setState('idle'); }
  renderSpeak();
  if (!on) { toast('Vastauksia ei enää lueta ääneen.'); return; }
  // Luetaan viimeisin heti: ääni kuuluu saman tien, ja iPhone sallii puheen tästä painalluksesta.
  unlockAudio();
  const last = session.messages.findLast((m) => m.role === 'assistant' || m.role === 'card');
  if (last && !abort) speakWhole(last.role === 'card' ? questionText(last.index, session.persona, session.series) : last.text);
};

// ── Yhteenveto ──────────────────────────────────────────────
$('endBtn').onclick = async () => {
  if (!session.messages.some((m) => m.role === 'user')) { goHome(); return; }
  leaveSession();
  const current = session;
  show('summary');
  if (!current.summary) {
    $('summaryBy').textContent = 'Kootaan istuntoa…';
    $('summaryNote').textContent = '';
    $('spread').replaceChildren();
    $('moodAfter').replaceChildren();
    let summary = null;
    let by = 'local';
    if (aiReady()) {
      try {
        const transcript = current.messages.filter((m) => m.text).map((m) => `${m.role === 'user' ? 'Käyttäjä' : 'Keskustelukumppani'}: ${m.text}`).join('\n');
        summary = parseSummary(await chat([{ role: 'system', content: [SUMMARY_PROMPT, seriesOf(current.series).prompt, crisisEver(current.messages) && SUMMARY_CRISIS].filter(Boolean).join('\n\n') }, { role: 'user', content: transcript }]));
        by = 'ai';
      } catch (err) { console.error(err); toast(`${err.message} Yhteenveto koottiin ilman tekoälyä.`); }
    }
    if (session !== current) return; // käyttäjä ehti poistua
    current.summary = safeSummary({ ...(summary ?? localSummary(current.messages, current.series)), by }, current.messages);
    if (store.prefs.get().save) store.saveSession(current);
  }
  renderSummary();
};

function openSummary(saved) {
  session = structuredClone(saved);
  session.summary = safeSummary(session.summary, session.messages); // ennen korjausta tallennetut yhteenvedot
  if (Object.hasOwn(personas, session.persona)) persona = session.persona;
  show('summary');
  renderSummary();
}

const PARTS = [['brought', 'cup', 'Mitä toit'], ['surfaced', 'quill', 'Mitä nousi esiin'], ['carry', 'wand', 'Mitä viet mukanasi']];

function renderSummary() {
  const s = session.summary;
  const day = new Date(session.startedAt).toLocaleDateString('fi-FI', { weekday: 'long', day: 'numeric', month: 'long' });
  const crisis = crisisEver(session.messages);
  $('summaryBy').textContent = `${day[0].toUpperCase()}${day.slice(1)}. ${s.by === 'ai' ? 'Tekoälyn kirjoittama yhteenveto. Se voi erehtyä, joten luota omaan muistiisi.' : crisis ? 'Koottu laitteellasi.' : 'Koottu laitteellasi suoraan omista sanoistasi.'}`;
  $('summaryNote').replaceChildren(...(crisis ? [helpCard(crisis)] : deckNote(seriesOf(session.series))));
  $('spread').replaceChildren(...PARTS.filter(([key]) => s[key]).map(([key, suit, title], i) =>
    el('article', { dataset: { suit } }, el('div', {}, el('div', { className: 'emblem', svg: questionSvg(suit, roman(i + 1)) }), el('h2', { textContent: title }), el('p', { textContent: s[key] })))));
  $('moodAfter').replaceChildren(moodRow(session.moodBefore ? `Alussa olosi oli: ${MOODS[session.moodBefore - 1].toLowerCase()}. Entä nyt?` : 'Miltä olosi tuntuu nyt?', session.moodAfter, (level) => {
    session.moodAfter = level;
    if (store.prefs.get().save) store.saveSession(session);
  }));
}

$('newBtn').onclick = () => goHome();
$('reopenBtn').onclick = () => openSession(session);
$('downloadBtn').onclick = () => download(sessionText(session), `terapiaai-${localDate(session.startedAt)}.txt`, 'text/plain');

const localDate = (at) => { const d = new Date(at); return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, '0')).join('-'); };

function sessionText(s) {
  const p = personas[s.persona] ?? personas[DEFAULT_PERSONA];
  const mood = (v) => (v ? MOODS[v - 1] : '');
  return [
    `TerapiaAI, ${new Date(s.startedAt).toLocaleString('fi-FI')}`, `${p.title}: ${p.name}, ${p.approach}`, `Kysymyspakka: ${seriesOf(s.series).name}`,
    s.moodBefore && `Olo alussa: ${mood(s.moodBefore)}`, s.moodAfter && `Olo lopussa: ${mood(s.moodAfter)}`, '',
    ...(s.summary ? PARTS.filter(([k]) => s.summary[k]).map(([k, , title]) => `${title.toUpperCase()}\n${s.summary[k]}\n`) : []),
    'KESKUSTELU',
    ...s.messages.filter((m) => m.role !== 'help').map((m) => (m.role === 'card' ? `\n[${roman(m.index + 1)}] ${questionText(m.index, s.persona, s.series)}` : `${m.role === 'user' ? 'Sinä' : p.name}: ${m.text}`)),
  ].filter((line) => line != null && line !== false).join('\n');
}

function download(text, name, type) {
  const url = URL.createObjectURL(new Blob([text], { type: `${type};charset=utf-8` }));
  el('a', { href: url, download: name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// ── Ikkunat ─────────────────────────────────────────────────
document.addEventListener('click', (e) => {
  const open = e.target.closest?.('[data-open]');
  if (open) $(open.dataset.open).showModal();
  if (e.target.closest?.('[data-close]') || e.target.matches?.('dialog')) e.target.closest('dialog').close();
});

$('historyBtn').onclick = () => { renderHistory(); $('historyDialog').showModal(); };

function renderHistory() {
  const all = store.sessions();
  if (!all.length) {
    $('historyList').replaceChildren(el('p', { textContent: store.prefs.get().save ? 'Täällä ei ole vielä mitään. Istunnot ilmestyvät tähän, kun olet kirjoittanut ensimmäisen viestin.' : 'Istuntojen tallennus on pois päältä. Voit ottaa sen käyttöön asetuksista.' }));
    return;
  }
  $('historyList').replaceChildren(...all.map((s) => {
    const p = personas[s.persona] ?? personas[DEFAULT_PERSONA];
    const mood = s.moodBefore && s.moodAfter ? `olo ${MOODS[s.moodBefore - 1].toLowerCase()} → ${MOODS[s.moodAfter - 1].toLowerCase()}` : '';
    const gist = s.summary?.brought || s.messages.find((m) => m.role === 'user')?.text || '';
    const when = new Date(s.startedAt).toLocaleString('fi-FI', { day: 'numeric', month: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' });
    const open = el('button', { type: 'button', className: 'open', onclick: () => { $('historyDialog').close(); if (session && s.id !== session.id) leaveSession(); s.summary ? openSummary(s) : openSession(s); } },
      el('div', { svg: cardSvg(p.card, p) }),
      el('div', {}, el('b', { textContent: when }), [p.name, seriesOf(s.series).name, s.summary ? mood : 'kesken'].filter(Boolean).join(', '), el('span', { className: 'gist', textContent: gist })));
    const remove = el('button', { type: 'button', className: 'icon-btn', title: 'Poista', svg: '<svg viewBox="0 0 24 24"><path d="M5 7h14M10 7V4.5h4V7M7 7l1 12.5h8L17 7M10.5 11v5M13.5 11v5"/></svg>', onclick: () => {
      if (session?.id === s.id) { leaveSession(); session = null; show('start'); }
      store.deleteSession(s.id);
      renderHistory();
      toast('Istunto poistettu.', { label: 'Kumoa', run: () => { store.saveSession(s); renderHistory(); } });
    } });
    remove.setAttribute('aria-label', `Poista istunto ${when}`);
    return el('div', { className: 'past' }, open, remove);
  }));
}
$('historyDialog').addEventListener('close', () => { if (view === 'start') renderStart(); });

// ── Asetukset ───────────────────────────────────────────────
function openSettings() {
  renderSettings();
  if (!$('settingsDialog').open) $('settingsDialog').showModal();
}
$('settingsBtn').onclick = openSettings;
$('settingsDialog').addEventListener('close', () => { if (view === 'start') renderStart(); });

function renderSettings() {
  const p = store.prefs.get();
  const connected = store.apiKey.get().length > 10;
  $('aiStatus').textContent = aiReady() ? `Käytössä: ${modelLabel()}.` : 'Tekoäly ei ole käytössä. Vastaukset tulevat laitteellasi toimivasta ohjelmasta.';
  for (const radio of document.querySelectorAll('[name="provider"]')) radio.checked = radio.value === p.provider;
  $('openrouterBox').hidden = p.provider !== 'openrouter';
  $('localBox').hidden = p.provider !== 'local';
  $('connectBtn').hidden = connected;
  $('disconnectBtn').hidden = !connected;
  $('manualKey').hidden = connected;

  const model = currentModel();
  const known = MODELS.some((m) => m.id === model);
  $('modelSelect').replaceChildren(...MODELS.map((m) => new Option(m.label, m.id)), new Option('Muu malli…', 'custom'));
  $('modelSelect').value = known ? model : 'custom';
  $('customModelBox').hidden = known;
  if (!known) { $('customModel').value = model; loadModels(); }
  $('strictPrivacy').checked = p.strictPrivacy;
  $('localUrl').value = p.localUrl;
  $('localModel').value = p.localModel;
  $('originHint').textContent = `OLLAMA_ORIGINS=${location.origin}`;
  $('savePref').checked = p.save;
  $('memoryPref').checked = p.memory;
  renderVoices();
  renderMeaning();
}

let meaningBusy = null; // tilateksti latauksen ajan
function renderMeaning() {
  const on = store.prefs.get().meaning;
  $('meaningBtn').textContent = on ? 'Poista malli laitteelta' : `Lataa malli (${MEGABYTES} Mt)`;
  $('meaningBtn').disabled = Boolean(meaningBusy);
  $('meaningStatus').textContent = meaningBusy ?? (on ? 'Käytössä tässä selaimessa.' : '');
}
$('meaningBtn').onclick = async () => {
  const on = store.prefs.get().meaning;
  const tell = (text) => { meaningBusy = text; renderMeaning(); };
  tell(on ? 'Poistetaan…' : 'Ladataan…');
  try {
    if (on) await removeMeaning();
    else await startMeaning((share) => tell(share < 1 ? `Ladataan ${Math.round(share * 100)} %` : 'Käynnistetään…'));
    store.prefs.set({ meaning: !on });
  } catch (err) {
    console.error(err);
    toast(err.code === 'device' ? 'Tämä laite ei jaksanut käynnistää mallia. Säännöt tunnistavat hätää edelleen.' : 'Mallia ei saatu. Tarkista verkkoyhteys ja yritä uudelleen.');
  }
  tell(null);
};

function renderVoices() {
  const voices = finnishVoices();
  const group = (label, ...options) => { const g = el('optgroup', { label }); g.append(...options); return g; };
  const cloud = cloudReady();
  $('voiceSelect').replaceChildren(
    ...(cloud ? [group('Luonnollinen ääni', new Option('Kortin oma ääni', 'cloud'), ...CLOUD_VOICES.map((v) => new Option(v.label, `cloud:${v.id}`)))] : []),
    ...(voices.length ? [group('Laitteen ääni, ilmainen', new Option('Paras saatavilla oleva', 'device'), ...voices.map((v) => new Option(isNatural(v) ? `${v.name}, luonnollinen` : v.name, v.name)))] : []),
  );
  const choice = readerChoice();
  if (cloud || voices.length) $('voiceSelect').value = choice;
  else $('voiceSelect').append(new Option('Ei suomenkielistä ääntä', ''));
  $('voiceSelect').disabled = $('testVoiceBtn').disabled = !cloud && !voices.length;
  $('voiceHint').textContent = choice.startsWith('cloud')
    ? 'Luettava teksti lähetetään OpenRouterin kautta Googlen puhemallille. Arviolta 1–3 senttiä puhutulta minuutilta OpenRouter-saldostasi.'
    : cloud ? 'Laitteen ääni on ilmainen, mutta voi kuulostaa koneelliselta.'
      : `${voices.length ? '' : 'Laitteeltasi ei löytynyt suomenkielistä ääntä. '}Luonnollisemman äänen saat yhdistämällä OpenRouterin yllä tai lisäämällä laitteeseen paremman äänen.`;
}
onVoicesChanged(renderVoices);

let modelsLoaded = false;
async function loadModels() {
  if (modelsLoaded) return;
  try { $('modelList').replaceChildren(...(await listModels()).map((m) => new Option(m.name, m.id))); modelsLoaded = true; } catch { /* tunnuksen voi kirjoittaa käsinkin */ }
}

for (const radio of document.querySelectorAll('[name="provider"]')) radio.onchange = () => { store.prefs.set({ provider: radio.value }); renderSettings(); };
$('connectBtn').onclick = async () => { save(); location.assign(await connectUrl(location.origin + location.pathname)); };
$('disconnectBtn').onclick = () => { store.apiKey.set(''); renderSettings(); toast('Yhteys katkaistu. Voit poistaa avaimen myös OpenRouterin asetuksista.'); };
$('saveKeyBtn').onclick = () => {
  const key = $('keyInput').value.trim();
  if (key.length <= 10) { toast('Avain näyttää liian lyhyeltä.'); return; }
  store.apiKey.set(key);
  $('keyInput').value = '';
  renderSettings();
  toast('Avain tallennettu tähän selaimeen.');
};
$('modelSelect').onchange = (e) => {
  const custom = e.target.value === 'custom';
  $('customModelBox').hidden = !custom;
  if (custom) { $('customModel').value = ''; $('customModel').focus(); loadModels(); } else { store.model.set(e.target.value); renderSettings(); }
};
$('customModel').onchange = (e) => { store.model.set(e.target.value.trim()); renderSettings(); };
$('localUrl').onchange = (e) => { store.prefs.set({ localUrl: e.target.value.trim() }); renderSettings(); };
$('localModel').onchange = (e) => { store.prefs.set({ localModel: e.target.value.trim() }); renderSettings(); };
$('strictPrivacy').onchange = (e) => store.prefs.set({ strictPrivacy: e.target.checked });
$('memoryPref').onchange = (e) => store.prefs.set({ memory: e.target.checked });
$('savePref').onchange = (e) => {
  store.prefs.set({ save: e.target.checked });
  toast(e.target.checked ? 'Istunnot tallennetaan tähän selaimeen.' : 'Uusia istuntoja ei tallenneta. Aiemmat säilyvät, kunnes poistat ne.');
};
$('voiceSelect').onchange = (e) => { store.voice.set(e.target.value); renderVoices(); };
$('testVoiceBtn').onclick = () => {
  unlockAudio();
  const choice = readerChoice();
  toast(`Lukijana ${choice.startsWith('cloud') ? 'luonnollinen ääni' : 'laitteen oma ääni'}. Jos et kuule mitään, tarkista äänenvoimakkuus ja se, ettei puhelin ole äänettömällä.`);
  speaker.begin(personas[persona].voice); speaker.feed('Hei, tältä kuulostan, kun luen sinulle. Voit rauhassa kokeilla, mikä ääni tuntuu hyvältä.', true);
};
$('exportBtn').onclick = () => {
  const all = store.sessions();
  if (!all.length) { toast('Tallennettuja istuntoja ei ole.'); return; }
  download(JSON.stringify(all, null, 2), `terapiaai-istunnot-${localDate(Date.now())}.json`, 'application/json');
};
let wipeArmed;
$('wipeBtn').onclick = () => {
  if (!wipeArmed) {
    $('wipeBtn').textContent = 'Paina uudelleen: poista pysyvästi';
    wipeArmed = setTimeout(() => { wipeArmed = null; $('wipeBtn').textContent = 'Poista kaikki tiedot'; }, 5000);
    return;
  }
  clearTimeout(wipeArmed);
  wipeArmed = null;
  $('wipeBtn').textContent = 'Poista kaikki tiedot';
  if (session) leaveSession();
  session = null;
  store.wipe();
  $('settingsDialog').close();
  show('start');
  renderStart();
  toast('Kaikki tiedot poistettu tästä selaimesta.');
};

// ── Käynnistys ──────────────────────────────────────────────
addEventListener('pagehide', () => { speaker.stop(); save(); });
history.replaceState({ view: null }, '');
renderStart();

const code = new URLSearchParams(location.search).get('code');
if (code) {
  history.replaceState({ view: null }, '', location.pathname);
  finishConnect(code).then(() => { renderStart(); toast('Tekoäly on käytössä.'); }, (err) => toast(err.message));
}

if ('serviceWorker' in navigator && isSecureContext) navigator.serviceWorker.register('sw.js').catch(() => {});
