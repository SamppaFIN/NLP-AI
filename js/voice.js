// Puhe: suomenkielinen puheentunnistus ja kaksi lukijaa.
// Luonnollinen ääni tulee OpenRouterista, laitteen oma ääni on ilmainen vaihtoehto ja varalla.

import { cloudReady, speech } from './ai.js';
import { store } from './store.js';

const Recognition = globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition;
const synth = globalThis.speechSynthesis;
const AudioCtx = globalThis.AudioContext || globalThis.webkitAudioContext;

export const canListen = Boolean(Recognition);
export const canSpeak = Boolean(synth || AudioCtx);

/** Gemini-puhemallin äänet, jotka sopivat rauhalliseen keskusteluun. */
export const CLOUD_VOICES = [
  { id: 'Sulafat', label: 'Lämmin nainen' }, { id: 'Vindemiatrix', label: 'Lempeä nainen' }, { id: 'Achernar', label: 'Pehmeä nainen' }, { id: 'Gacrux', label: 'Kypsä nainen' }, { id: 'Erinome', label: 'Selkeä nainen' },
  { id: 'Achird', label: 'Ystävällinen mies' }, { id: 'Algieba', label: 'Tasainen mies' }, { id: 'Enceladus', label: 'Hiljainen mies' }, { id: 'Sadaltager', label: 'Harkitseva mies' }, { id: 'Algenib', label: 'Karhea mies' }, { id: 'Zubenelgenubi', label: 'Rento mies' },
];

// ── Laitteen äänet ──────────────────────────────────────────
const GOOD = /natural|neural|online|premium|enhanced|parannettu|laajennettu|siri/i;
export const isNatural = (v) => GOOD.test(v.name);
export const finnishVoices = () => (synth?.getVoices() ?? [])
  .filter((v) => /^fi([-_]|$)/i.test(v.lang)) // ei "fil"
  .sort((a, b) => isNatural(b) - isNatural(a)); // luonnollisimmat ensin
/** Epätosi vain, kun äänilista on ladattu eikä siinä ole suomea. */
const deviceFinnish = () => Boolean(synth) && (synth.getVoices().length === 0 || finnishVoices().length > 0);
export const onVoicesChanged = (fn) => synth?.addEventListener?.('voiceschanged', fn);

const FEMALE = /heidi|noora|selma|satu|aino|emilia|female|nainen/i;
const MALE = /marko|harri|onni|mikko|\bmale|mies/i;

/** Valittu ääni, muuten luonnollisin ja niiden joukosta kortille sopiva. Vieraskielinen ei kelpaa: se ei osaa lukea suomea. */
export function pickVoice(gender) {
  const voices = finnishVoices();
  const saved = voices.find((v) => v.name === store.voice.get());
  if (saved) return saved;
  const best = voices.filter((v) => isNatural(v) === isNatural(voices[0]));
  return best.find((v) => (gender === 'female' ? FEMALE : MALE).test(v.name)) ?? voices[0] ?? null;
}

// ── Valinta ─────────────────────────────────────────────────
/** 'cloud' | 'cloud:Nimi' | 'device' | laitteen äänen nimi. Valitsematta: luonnollinen, jos OpenRouter on yhdistetty. */
export function readerChoice() {
  const saved = store.voice.get();
  const unset = !saved || saved === 'auto'; // 'auto' on aiemman version oletus
  if (cloudReady() && AudioCtx && (unset || saved.startsWith('cloud'))) return unset ? 'cloud' : saved;
  return unset || saved.startsWith('cloud') || !finnishVoices().some((v) => v.name === saved) ? 'device' : saved;
}
const usesCloud = () => readerChoice().startsWith('cloud');
export const canReadAloud = () => usesCloud() || deviceFinnish();

// ── Verkkoäänen toisto: PCM-virta soi sitä mukaa kuin se saapuu ──
let ctx = null;
let primed = false;
/**
 * Selain sallii äänen vasta käyttäjän painalluksesta, joten tätä kutsutaan painallusten yhteydessä.
 * iPhone estää laitteen äänen, ellei ensimmäinen puhe ala suoraan painalluksesta. Vastaus tulee
 * vasta hetken päästä, joten lupa haetaan etukäteen äänettömällä puheella.
 */
export function unlockAudio() {
  if (!primed && synth) {
    primed = true;
    const silent = new SpeechSynthesisUtterance(' ');
    silent.volume = 0;
    synth.speak(silent);
  }
  if (!usesCloud()) return;
  ctx ??= new AudioCtx();
  if (ctx.state !== 'running') ctx.resume().catch(() => {});
}

/** iPhonen äänettömän kytkin mykistäisi muuten verkkoäänen. Palautetaan heti, jotta mikrofoni toimii. */
const audioSession = (type) => { try { if (navigator.audioSession) navigator.audioSession.type = type; } catch { /* ei tuettu */ } };

/** 16-bittinen little-endian → liukuluvut. Pala voi katketa keskeltä näytettä, joten pariton tavu siirtyy seuraavaan. */
export function pcmToFloat(bytes, carry = null) {
  const all = carry == null ? bytes : Uint8Array.from([carry, ...bytes]);
  const even = all.length - (all.length % 2);
  const view = new DataView(all.buffer, all.byteOffset, even);
  const samples = new Float32Array(even / 2);
  for (let i = 0; i < samples.length; i += 1) samples[i] = view.getInt16(i * 2, true) / 32768;
  return { samples, carry: all.length % 2 ? all[all.length - 1] : null };
}

const player = {
  sources: new Set(),
  next: 0,
  async play({ body, rate }, onStart) {
    unlockAudio();
    for (let i = 0; ctx.state !== 'running' && i < 30; i += 1) await new Promise((r) => setTimeout(r, 50));
    if (ctx.state !== 'running') throw new Error('Selain ei sallinut äänen toistoa');
    audioSession('playback');
    const reader = body.getReader();
    const minimum = rate * 0.25; // neljännessekunti puskuria, ettei alku nyi
    let carry = null;
    let held = [];
    let count = 0;
    let played = false;
    const flush = () => {
      if (!count) return;
      const buffer = ctx.createBuffer(1, count, rate);
      let at = 0;
      for (const part of held) { buffer.copyToChannel(part, 0, at); at += part.length; }
      held = [];
      count = 0;
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.connect(ctx.destination);
      this.next = Math.max(this.next, ctx.currentTime + 0.06);
      source.start(this.next);
      this.next += buffer.duration;
      this.sources.add(source);
      source.onended = () => this.sources.delete(source);
      if (!played) { played = true; onStart(); }
    };
    try {
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        const out = pcmToFloat(value, carry);
        carry = out.carry;
        held.push(out.samples);
        count += out.samples.length;
        if (count >= minimum) flush();
      }
      flush();
    } catch (err) {
      if (!played) throw err; // osa ehti jo kuulua: ei aloiteta samaa alusta toisella äänellä
    }
    if (!played) throw new Error('Tyhjä ääni');
  },
  /** Odottaa, kunnes kaikki jonossa oleva on soinut. */
  async drained() {
    while (this.sources.size) await new Promise((r) => setTimeout(r, 60));
    audioSession('auto');
  },
  stop() {
    for (const s of this.sources) { s.onended = null; try { s.stop(); } catch { /* ei ehtinyt alkaa */ } }
    this.sources.clear();
    this.next = 0;
    audioSession('auto');
  },
};

/** Syy, joka voidaan näyttää käyttäjälle sellaisenaan. */
export class SpeakError extends Error { name = 'SpeakError'; }
const NO_FINNISH = 'Laitteessasi ei ole suomenkielistä ääntä.';
const START_LIMIT = 5000; // jumiin jäänyt puhejono ei saa pysäyttää keskustelua

/**
 * Lukee kasvavaa tekstiä ääneen sitä mukaa kuin se valmistuu.
 * Laitteen ääni lukee lause kerrallaan (Chrome katkaisee pitkän puheen 15 sekuntiin).
 * Verkkoääni saa ensin yhden lauseen, jotta puhe alkaa nopeasti, ja loput kerralla, jotta poljento säilyy.
 */
export function createSpeaker({ onStart = () => {}, onEnd = () => {}, onError = () => {} } = {}) {
  let run = 0;
  let consumed = 0;
  let segments = 0;
  let closed = true;
  let cloud = false;
  let tone = {};
  let chain = Promise.resolve();
  let abort = new AbortController();
  let told = false; // syy kerrotaan kerran vastausta kohden
  const active = new Set(); // viite pitää puheen elossa: Chrome voi muuten hukata sen lopputapahtuman

  const tell = (err) => { if (!told) { told = true; onError(err); } };

  const deviceSay = (segment, id) => new Promise((resolve) => {
    if (!deviceFinnish()) { tell(new SpeakError(NO_FINNISH)); resolve(); return; }
    const u = new SpeechSynthesisUtterance(segment);
    const voice = pickVoice(tone.gender);
    if (voice) u.voice = voice;
    u.lang = 'fi-FI';
    u.rate = tone.rate ?? 1; // äänenkorkeuteen ei kosketa: se tekee puheesta metallista
    const finish = (problem) => {
      clearTimeout(limit);
      active.delete(u);
      if (problem && id === run) tell(new SpeakError(problem));
      resolve();
    };
    const limit = setTimeout(() => { synth.cancel(); finish('Laitteen ääni ei käynnistynyt. Yritä uudelleen tai vaihda lukija asetuksista.'); }, START_LIMIT);
    u.onstart = () => { clearTimeout(limit); if (id === run) onStart(); };
    u.onend = () => finish();
    u.onerror = (e) => finish({
      canceled: '', interrupted: '',
      'not-allowed': 'Selain esti puheen. Paina kaiutinta kahdesti, niin yritän uudelleen.',
      'language-unavailable': NO_FINNISH, 'voice-unavailable': NO_FINNISH,
    }[e?.error] ?? 'Laitteen ääni ei toimi juuri nyt. Voit vaihtaa lukijan asetuksista.');
    active.add(u);
    if (synth.paused) synth.resume();
    synth.speak(u);
  });

  const say = (segment) => {
    const id = run;
    segments += 1;
    const choice = readerChoice();
    // Pyyntö lähtee heti, vaikka edellinen pala vielä soisi.
    const audio = cloud ? speech(segment, { voice: choice.split(':')[1] ?? tone.cloud, signal: abort.signal }) : null;
    audio?.catch(() => {});
    chain = chain.then(async () => {
      if (id !== run) return;
      if (audio && cloud) {
        try { await player.play(await audio, () => { if (id === run) onStart(); }); return; } catch (err) {
          if (id !== run) return;
          cloud = false;
          const reason = err.name === 'AiError' ? err.message : 'Luonnollinen ääni katkesi.';
          tell(new SpeakError(`${reason} ${deviceFinnish() ? 'Luen laitteen omalla äänellä.' : `${NO_FINNISH} En siis voi lukea tätä ääneen.`}`, { cause: err }));
        }
      }
      await player.drained();
      if (id === run) await deviceSay(segment, id);
    });
  };

  return {
    begin(voiceTone) {
      this.stop();
      tone = voiceTone;
      closed = false;
      told = false;
      cloud = usesCloud();
      if (cloud) unlockAudio();
    },
    /** Syötä koko tähänastinen teksti. `done` lukee myös viimeisen keskeneräisen lauseen. */
    feed(text, done = false) {
      if (closed) return;
      const rest = text.slice(consumed);
      const base = consumed;
      let start = 0;
      for (const m of rest.matchAll(/[^.!?…\n]+[.!?…]+["”’)]*(?=\s)|[^\n]+(?=\n)/g)) {
        if (cloud && segments) break;
        const end = m.index + m[0].length;
        const segment = rest.slice(start, end).trim();
        if (!segment || (cloud && segment.length < 24)) continue; // "Hei." yksinään kuulostaa katkonaiselta
        say(segment);
        start = end;
        consumed = base + end;
      }
      if (!done) return;
      const tail = text.slice(consumed).trim();
      consumed = text.length;
      closed = true;
      if (tail) say(tail);
      const id = run;
      chain.then(() => player.drained()).then(() => { if (id === run) onEnd(); });
    },
    stop() {
      run += 1;
      consumed = 0;
      segments = 0;
      closed = true;
      abort.abort();
      abort = new AbortController();
      chain = Promise.resolve();
      player.stop();
      // Turhaa cancel-kutsua vältetään: osa selaimista hukkaa heti sen jälkeen alkavan puheen.
      if (active.size) { active.clear(); synth.cancel(); }
    },
  };
}

// ── Puheentunnistus ─────────────────────────────────────────
/**
 * Kuuntelija. `onText(teksti)` päivittyy puhuessa; `onDone(teksti)` tulee, kun puhe on
 * ollut hetken hiljaa (hands-free) tai kun kuuntelu lopetetaan.
 */
export function createListener({ onText, onDone, onError, onState, silence = 2200 }) {
  let rec = null;
  let timer;
  let heard = '';

  const stop = (cancel = false) => {
    clearTimeout(timer);
    const active = rec;
    rec = null;
    if (!active) return;
    active.onend = active.onresult = active.onerror = null;
    cancel ? active.abort() : active.stop();
    onState(false);
    if (!cancel) onDone(heard.trim());
  };

  return {
    get active() { return Boolean(rec); },
    start({ autoStop = false } = {}) {
      if (rec || !Recognition) return;
      heard = '';
      rec = new Recognition();
      rec.lang = 'fi-FI';
      // Androidin Chrome toistaa jatkuvassa tilassa samat sanat moneen kertaan.
      rec.continuous = !/Android/i.test(navigator.userAgent);
      rec.interimResults = true;
      rec.onresult = (e) => {
        heard = [...e.results].map((r) => r[0].transcript.trim()).filter(Boolean).join(' ');
        onText(heard);
        clearTimeout(timer);
        if (autoStop && heard) timer = setTimeout(() => stop(), silence);
      };
      rec.onerror = (e) => {
        if (e.error === 'no-speech' || e.error === 'aborted') return;
        stop(true);
        onError(e.error);
      };
      rec.onend = () => stop();
      try { rec.start(); onState(true); } catch { rec = null; onError('start'); }
    },
    stop,
  };
}
