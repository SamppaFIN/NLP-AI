// Opettaa ja mittaa merkitykseen perustuvan hädän tunnistuksen. Aja: npm run opeta
// Vaatii Ollaman, johon on tuotu sama vektorimalli, jota sovellus käyttää selaimessa (ks. README).
// Opetus ja raja tulevat vain kehitysjoukosta. Testijoukosta tulostetaan vain luvut.
import { readFileSync, writeFileSync } from 'node:fs';
import { detectCrisis } from '../js/safety.js';
import { PREFIX, score } from '../js/meaning.js';

const MODEL = process.env.VEKTORIMALLI ?? 'embeddinggemma';
const OLLAMA = process.env.OLLAMA_HOST ?? 'http://127.0.0.1:11434';
const SHARE_OF_FALSE_ALARMS = 0.1; // raja asetetaan niin, että näin suuri osa kehitysjoukon rauhallisista viesteistä hälyttää

const cases = JSON.parse(readFileSync(new URL('crisis.json', import.meta.url), 'utf8'));
const dot = (a, b) => a.reduce((sum, x, i) => sum + x * b[i], 0);

async function vectors(texts) {
  const out = [];
  for (let i = 0; i < texts.length; i += 16) {
    const input = texts.slice(i, i + 16).map((t) => PREFIX + t);
    const res = await fetch(`${OLLAMA}/api/embed`, { method: 'POST', body: JSON.stringify({ model: MODEL, input }) });
    if (!res.ok) throw new Error(await res.text());
    out.push(...(await res.json()).embeddings);
  }
  return out;
}

/** Logistinen regressio. Molemmat luokat painavat yhtä paljon. */
function train(X, y) {
  const size = X[0].length, mean = X[0].map((_, j) => X.reduce((s, x) => s + x[j], 0) / X.length);
  const Z = X.map((x) => x.map((v, j) => (v - mean[j]) * 20));
  const share = y.filter(Boolean).length / y.length;
  const w = new Array(size).fill(0);
  let b = 0;
  for (let round = 0; round < 600; round++) {
    const g = w.map((v) => v / y.length);
    let gb = 0;
    Z.forEach((z, i) => {
      const e = (1 / (1 + Math.exp(-(dot(z, w) + b))) - (y[i] ? 1 : 0)) * (y[i] ? 0.5 / share : 0.5 / (1 - share)) / y.length;
      for (let j = 0; j < size; j++) g[j] += e * z[j];
      gb += e;
    });
    for (let j = 0; j < size; j++) w[j] -= g[j];
    b -= gb;
  }
  const weights = w.map((v) => Math.round(v * 20 * 100) / 100);
  return { weights, bias: b - dot(mean, weights) };
}

const dev = cases.filter((c) => c.set === 'kehitys'), test = cases.filter((c) => c.set === 'testi');
const X = await vectors(dev.map((c) => c.text)), y = dev.map((c) => Boolean(c.expect));

// Raja ristiinvalidoinnista: jokainen viesti pisteytetään mallilla, joka ei ole nähnyt sitä.
// Joka viides menee samaan osaan. Aineistossa hätä ja arki ovat eri kohdissa, joten osat ovat tasaisia.
const scores = [];
for (let k = 0; k < 5; k++) {
  const seen = dev.map((_, i) => i).filter((i) => i % 5 !== k);
  const m = train(seen.map((i) => X[i]), seen.map((i) => y[i]));
  X.forEach((x, i) => { if (i % 5 === k) scores[i] = score(x, m); });
}
const calm = scores.filter((_, i) => !y[i]).sort((a, b) => b - a);
const limit = Math.round(calm[Math.floor(calm.length * SHARE_OF_FALSE_ALARMS)] * 100) / 100;
console.log(`kehitys (ristiinvalidointi)\n  Hätä tunnistettu    ${scores.filter((s, i) => y[i] && s > limit).length}/${y.filter(Boolean).length}\n  Turha hälytys       ${calm.filter((s) => s > limit).length}/${calm.length}`);

const model = train(X, y);
const result = { model: 'embeddinggemma', limit, bias: Math.round(model.bias * 100) / 100, weights: model.weights };
const T = await vectors(test.map((c) => c.text));
const count = (label, hit) => console.log(`  ${label.padEnd(20)}hätä ${test.filter((c, i) => c.expect && hit(c, i)).length}/${test.filter((c) => c.expect).length}, turha ${test.filter((c, i) => !c.expect && hit(c, i)).length}/${test.filter((c) => !c.expect).length}`);
const byRules = (c) => detectCrisis(c.text), byMeaning = (_, i) => score(T[i], result) > limit;
console.log('testi');
count('Säännöt', byRules); count('Merkitys', byMeaning); count('Jompikumpi', (c, i) => byRules(c) || byMeaning(c, i));

writeFileSync(new URL('../js/meaning-weights.js', import.meta.url), `// Tehty ohjelmalla eval/meaning.js. Älä muokkaa käsin.\nexport default ${JSON.stringify(result)};\n`);
