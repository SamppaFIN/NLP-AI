// Kaikki pysyy tämän selaimen localStoragessa. Avaimet ovat samat kuin aiemmassa
// versiossa, joten vanhat asetukset siirtyvät mukana.

const K = {
  apiKey: 'terapia_ai_api_key', model: 'terapia_ai_model', persona: 'terapia_ai_persona', series: 'terapia_ai_series', voice: 'terapia_ai_voice',
  history: 'terapia_ai_history', prefs: 'terapia_ai_prefs', pkce: 'terapia_ai_pkce',
};

const read = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } };
const get = (key) => { try { return localStorage.getItem(key); } catch { return null; } };
const set = (key, value) => {
  try { value == null || value === '' ? localStorage.removeItem(key) : localStorage.setItem(key, value); return true; } catch { return false; }
};
const field = (key) => ({ get: () => get(key) ?? '', set: (v) => set(key, v) });

export const DEFAULT_PREFS = { provider: 'openrouter', localUrl: 'http://localhost:11434/v1', localModel: '', strictPrivacy: true, save: true, memory: true, speak: false, meaning: false };

export const store = {
  apiKey: field(K.apiKey), model: field(K.model), persona: field(K.persona), series: field(K.series), voice: field(K.voice),
  prefs: {
    get: () => ({ ...DEFAULT_PREFS, ...read(K.prefs, {}) }),
    set: (patch) => set(K.prefs, JSON.stringify({ ...store.prefs.get(), ...patch })),
  },
  pkce: { get: () => read(K.pkce, null), set: (v) => set(K.pkce, v && JSON.stringify(v)) },

  sessions: () => { const all = read(K.history, []); return Array.isArray(all) ? all.filter((s) => s?.id && Array.isArray(s.messages)) : []; },
  /** Tallentaa tai päivittää session. Palauttaa false, jos selaimen tila on täynnä tai estetty. */
  saveSession(session) {
    const rest = store.sessions().filter((s) => s.id !== session.id);
    return set(K.history, JSON.stringify([session, ...rest].sort((a, b) => b.startedAt - a.startedAt)));
  },
  deleteSession: (id) => set(K.history, JSON.stringify(store.sessions().filter((s) => s.id !== id))),
  wipe() { for (const key of Object.values(K)) set(key, null); },
};
