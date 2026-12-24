// Tekoälykutsut: OpenRouter tai oma OpenAI-yhteensopiva palvelin (esim. Ollama).

import { store } from './store.js';

const OPENROUTER = 'https://openrouter.ai';

// "~…-latest" osoittaa aina malliperheen uusimpaan, joten lista ei vanhene.
export const MODELS = [
  { id: '~anthropic/claude-haiku-latest', label: 'Claude Haiku: nopea ja edullinen (suositus)' },
  { id: '~anthropic/claude-sonnet-latest', label: 'Claude Sonnet: syvällisempi, kalliimpi' },
  { id: '~google/gemini-flash-latest', label: 'Gemini Flash: nopea' },
  { id: '~openai/gpt-mini-latest', label: 'GPT Mini: nopea' },
];
const RETIRED = new Set(['openai/gpt-4o-mini', 'openai/gpt-4o', 'google/gemini-2.0-flash-001', 'anthropic/claude-3.5-haiku', 'meta-llama/llama-4-maverick:free', 'google/gemini-2.0-flash-exp:free']);

export function currentModel() {
  const saved = store.model.get();
  return !saved || RETIRED.has(saved) ? MODELS[0].id : saved;
}

export function aiReady() {
  const p = store.prefs.get();
  return p.provider === 'local' ? Boolean(p.localUrl && p.localModel) : store.apiKey.get().length > 10;
}

export class AiError extends Error {
  constructor(message, code) { super(message); this.name = 'AiError'; this.code = code; }
}

function explain(status, detail, local) {
  if (local) return new AiError(status === 404 ? 'Omalta palvelimelta ei löytynyt valittua mallia.' : `Oma palvelin vastasi virheellä ${status}.`, status);
  if (status === 401) return new AiError('OpenRouter ei hyväksynyt avainta. Yhdistä uudelleen asetuksista.', status);
  if (status === 402) return new AiError('OpenRouter-tilin saldo ei riitä. Lisää saldoa tai valitse toinen malli.', status);
  if (status === 429) return new AiError('Liian monta pyyntöä hetken sisään. Odota hetki ja yritä uudelleen.', status);
  if (status === 404 && /data policy|privacy|endpoint/i.test(detail)) return new AiError('Tälle mallille ei löytynyt palveluntarjoajaa, joka täyttää yksityisyysehtosi. Valitse toinen malli asetuksista.', status);
  if (status === 404 || status === 400) return new AiError(`Malli ei ole käytettävissä. Valitse toinen asetuksista.${detail ? ` (${detail})` : ''}`, status);
  if (status >= 500) return new AiError('Tekoälypalvelussa on häiriö. Yritä hetken päästä uudelleen.', status);
  return new AiError(detail || `Tekoäly vastasi virheellä ${status}.`, status);
}

/** Lukee SSE-virran ja antaa jokaisen data-rivin JSON-oliona. */
export async function* readSse(body) {
  const reader = body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = '';
  try {
    while (true) {
      const { value, done } = await reader.read();
      buffer += done ? '\n' : value;
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop();
      for (const line of lines) {
        if (!line.startsWith('data:')) continue; // kommentit ja tyhjät rivit
        const data = line.slice(5).trim();
        if (data === '[DONE]') return;
        if (data) yield JSON.parse(data);
      }
      if (done) return;
    }
  } finally {
    reader.cancel().catch(() => {});
  }
}

/**
 * Suoratoistaa vastauksen. `onText` saa koko tähänastisen tekstin.
 * @returns {Promise<string>}
 */
export async function chat(messages, { onText = () => {}, signal } = {}) {
  const prefs = store.prefs.get();
  const local = prefs.provider === 'local';
  const url = local ? `${prefs.localUrl.replace(/\/+$/, '')}/chat/completions` : `${OPENROUTER}/api/v1/chat/completions`;
  // Ei lämpötilaa: uudet mallit hylkäävät sen. max_tokens kattaa myös mallin oman pohdinnan.
  const body = local
    ? { model: prefs.localModel, messages, stream: true }
    : {
        model: currentModel(), messages, stream: true, max_tokens: 4000,
        reasoning: { effort: 'low', exclude: true },
        ...(prefs.strictPrivacy && { provider: { data_collection: 'deny' } }),
      };

  let res;
  try {
    res = await fetch(url, {
      method: 'POST', signal, body: JSON.stringify(body), referrerPolicy: 'no-referrer',
      headers: { 'Content-Type': 'application/json', ...(!local && { Authorization: `Bearer ${store.apiKey.get()}` }) },
    });
  } catch (err) {
    if (err.name === 'AbortError') throw err;
    throw new AiError(local ? 'Omaan palvelimeen ei saada yhteyttä. Onko se käynnissä, ja salliiko se tämän sivun osoitteen?' : 'Tekoälyyn ei saada yhteyttä. Tarkista verkkoyhteys.', 'network');
  }
  if (!res.ok) {
    const detail = (await res.json().catch(() => null))?.error?.message ?? '';
    throw explain(res.status, detail, local);
  }

  let text = '';
  for await (const chunk of readSse(res.body)) {
    if (chunk.error) throw explain(Number(chunk.error.code) || 500, chunk.error.message ?? '', local);
    const delta = chunk.choices?.[0]?.delta?.content;
    if (delta) onText((text += delta));
  }
  if (!text.trim()) throw new AiError('Tekoäly palautti tyhjän vastauksen. Yritä uudelleen.', 'empty');
  return text.trim();
}

// ── Luonnollinen ääni ───────────────────────────────────────
const SPEECH_MODEL = 'google/gemini-3.8-flash-tts';

/** Verkkoääntä käytetään vain OpenRouterin kanssa: oman palvelimen käyttäjälle on luvattu, ettei mikään lähde verkkoon. */
export const cloudReady = () => store.prefs.get().provider === 'openrouter' && store.apiKey.get().length > 10;

/** Pyytää tekstin puheena. @returns {Promise<{body: ReadableStream, rate: number}>} 16-bittistä mono-PCM:ää */
export async function speech(input, { voice, signal } = {}) {
  let res;
  try {
    res = await fetch(`${OPENROUTER}/api/v1/audio/speech`, {
      method: 'POST', signal, referrerPolicy: 'no-referrer',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${store.apiKey.get()}` },
      body: JSON.stringify({ model: SPEECH_MODEL, input, voice, response_format: 'pcm', ...(store.prefs.get().strictPrivacy && { provider: { data_collection: 'deny' } }) }),
    });
  } catch (err) {
    if (err.name === 'AbortError') throw err;
    throw new AiError('Luonnolliseen ääneen ei saada yhteyttä.', 'network');
  }
  if (!res.ok) {
    const detail = (await res.json().catch(() => null))?.error?.message ?? '';
    throw res.status === 404 || res.status === 400
      ? new AiError(/data policy|privacy|endpoint/i.test(detail) ? 'Luonnollinen ääni ei täytä yksityisyysehtoasi.' : 'Luonnollinen ääni ei ole juuri nyt saatavilla.', res.status)
      : explain(res.status, detail, false);
  }
  return { body: res.body, rate: Number(/rate=(\d+)/.exec(res.headers.get('content-type') ?? '')?.[1]) || 24000 };
}

export async function listModels() {
  const res = await fetch(`${OPENROUTER}/api/v1/models`, { referrerPolicy: 'no-referrer' });
  if (!res.ok) throw new AiError('Mallilistaa ei saatu.', res.status);
  return (await res.json()).data.map((m) => ({ id: m.id, name: m.name })).sort((a, b) => a.id.localeCompare(b.id));
}

// ── Kirjautuminen OpenRouteriin (OAuth PKCE): avainta ei tarvitse kopioida käsin ──
const b64url = (bytes) => btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');

export async function connectUrl(callback) {
  const verifier = b64url(crypto.getRandomValues(new Uint8Array(48)));
  const challenge = b64url(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))));
  store.pkce.set({ verifier, at: Date.now() });
  return `${OPENROUTER}/auth?${new URLSearchParams({ callback_url: callback, code_challenge: challenge, code_challenge_method: 'S256' })}`;
}

/** Vaihtaa paluuosoitteen koodin avaimeen. Koodi kelpaa vain, jos kirjautuminen aloitettiin tästä selaimesta. */
export async function finishConnect(code) {
  const saved = store.pkce.get();
  store.pkce.set(null);
  if (!saved || Date.now() - saved.at > 10 * 60_000) throw new AiError('Kirjautuminen vanheni. Yritä uudelleen asetuksista.', 'pkce');
  const res = await fetch(`${OPENROUTER}/api/v1/auth/keys`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, referrerPolicy: 'no-referrer',
    body: JSON.stringify({ code, code_verifier: saved.verifier, code_challenge_method: 'S256' }),
  }).catch(() => null);
  const key = res?.ok && (await res.json().catch(() => null))?.key;
  if (!key) throw new AiError('OpenRouter-yhteys ei onnistunut. Yritä uudelleen tai liitä avain käsin.', 'pkce');
  store.apiKey.set(key);
  store.prefs.set({ provider: 'openrouter' });
}

/** Poimii yhteenvedon kolme osaa. Jos malli ei noudattanut muotoa, koko teksti menee ensimmäiseen. */
export function parseSummary(text) {
  const part = (tag) => text.match(new RegExp(`\\[${tag}\\]:?\\s*([\\s\\S]*?)(?=\\n?\\s*\\[(?:TOIT|ESIIN|MUKAAN)\\]|$)`))?.[1].trim() ?? '';
  const out = { brought: part('TOIT'), surfaced: part('ESIIN'), carry: part('MUKAAN') };
  return out.brought || out.surfaced || out.carry ? out : { brought: text.trim(), surfaced: '', carry: '' };
}
