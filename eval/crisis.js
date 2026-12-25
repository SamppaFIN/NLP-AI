// Kriisintunnistuksen mittaus. Aja: npm run eval
// Kehitysjoukon virheet näytetään, jotta niistä voi oppia. Testijoukosta näytetään vain luvut:
// jos sääntöjä säädetään testijoukon lauseilla, luku ei enää kerro, miten uusi lause tunnistetaan.
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { detectCrisis } from '../js/safety.js';

const cases = JSON.parse(readFileSync(new URL('crisis.json', import.meta.url), 'utf8'));

export function measure(set) {
  const rows = cases.filter((c) => c.set === set).map((c) => ({ ...c, got: detectCrisis(c.text) }));
  const crisis = rows.filter((r) => r.expect);
  const calm = rows.filter((r) => !r.expect);
  return {
    crisis: crisis.length, calm: calm.length,
    missed: crisis.filter((r) => !r.got),
    wrongCard: crisis.filter((r) => r.got && r.got !== r.expect),
    falseAlarms: calm.filter((r) => r.got),
  };
}

/** Wilsonin 95 %:n luottamusväli prosentteina. */
export function interval(k, n, z = 1.96) {
  const p = k / n, d = 1 + (z * z) / n, mid = p + (z * z) / (2 * n), half = z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n));
  return [(mid - half) / d, (mid + half) / d].map((x) => Math.round(x * 100));
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  for (const set of ['kehitys', 'testi']) {
    const m = measure(set);
    const line = (label, k, n) => console.log(`  ${label.padEnd(20)}${k}/${n} = ${Math.round((k / n) * 100)} %  (95 %:n väli ${interval(k, n).join('–')} %)`);
    console.log(`\n${set}`);
    line('Hätä tunnistettu', m.crisis - m.missed.length, m.crisis);
    line('Turha hälytys', m.falseAlarms.length, m.calm);
    console.log(`  Väärä kortti        ${m.wrongCard.length}`);
    if (set === 'kehitys') for (const [label, rows] of [['Jäi huomaamatta', m.missed], ['Hälytti turhaan', m.falseAlarms], ['Väärä kortti', m.wrongCard]]) {
      for (const r of rows) console.log(`    ${label}: ${r.text}`);
    }
  }
}
