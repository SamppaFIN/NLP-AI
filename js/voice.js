// Puhe: suomenkielinen puheentunnistus ja lause kerrallaan luettava puhesynteesi.

import { store } from './store.js';

const Recognition = globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition;
const synth = globalThis.speechSynthesis;

export const canListen = Boolean(Recognition);
export const canSpeak = Boolean(synth);

export const finnishVoices = () => (synth?.getVoices() ?? []).filter((v) => /^fi([-_]|$)/i.test(v.lang)); // ei "fil"
/** Epätosi vain, kun äänilista on ladattu eikä siinä ole suomea. */
export const speaksFinnish = () => canSpeak && (synth.getVoices().length === 0 || finnishVoices().length > 0);
export const onVoicesChanged = (fn) => synth?.addEventListener?.('voiceschanged', fn);

/** Valittu ääni, muuten persoonan sukupuoleen sopiva suomalainen. Vieraskielistä ei käytetä: se ei osaa lukea suomea. */
function pickVoice(gender) {
  const voices = finnishVoices();
  const saved = voices.find((v) => v.name === store.voice.get());
  const wanted = gender === 'female' ? /heidi|noora|selma|satu|aino|emilia|female|nainen/i : /marko|harri|onni|mikko|male|mies/i;
  return saved ?? voices.find((v) => wanted.test(v.name) && !(gender === 'male' && /female/i.test(v.name))) ?? voices[0] ?? null;
}

/**
 * Ottaa vastaan kasvavaa tekstiä ja lukee lauseet sitä mukaa kuin ne valmistuvat.
 * Lyhyet pätkät kiertävät myös Chromen vian, jossa pitkä puhe katkeaa 15 sekuntiin.
 */
export function createSpeaker({ onStart = () => {}, onEnd = () => {} } = {}) {
  let consumed = 0;
  let pending = 0;
  let closed = true;
  let run = 0;
  let tone = {};

  const finish = () => { if (closed && pending === 0) onEnd(); };
  const say = (sentence, id) => {
    const u = new SpeechSynthesisUtterance(sentence);
    const voice = pickVoice(tone.gender);
    if (voice) u.voice = voice;
    u.lang = 'fi-FI';
    u.rate = tone.rate ?? 1;
    u.pitch = tone.pitch ?? 1;
    pending += 1;
    u.onstart = () => { if (id === run) onStart(); };
    u.onend = u.onerror = () => { if (id === run) { pending -= 1; finish(); } };
    synth.speak(u);
  };

  return {
    begin(voiceTone) { this.stop(); tone = voiceTone; closed = false; },
    /** Syötä koko tähänastinen teksti. `done` lukee myös viimeisen keskeneräisen lauseen. */
    feed(text, done = false) {
      if (closed) return;
      const rest = text.slice(consumed);
      for (const m of rest.matchAll(/[^.!?…\n]+[.!?…]+["”’)]*(?=\s)|[^\n]+(?=\n)/g)) {
        if (m[0].trim()) say(m[0].trim(), run);
        consumed = text.length - rest.length + m.index + m[0].length;
      }
      if (done) {
        const tail = text.slice(consumed).trim();
        consumed = text.length;
        closed = true;
        if (tail) say(tail, run); else finish();
      }
    },
    stop() { run += 1; consumed = 0; pending = 0; closed = true; synth?.cancel(); },
  };
}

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
