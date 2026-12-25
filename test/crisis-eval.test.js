import test from 'node:test';
import assert from 'node:assert/strict';
import { measure } from '../eval/crisis.js';

// Rajat ovat 25.12.2026 mitattu taso. Kiristä niitä, kun tunnistus paranee; älä löysää.
const LIMITS = { kehitys: { missed: 3, falseAlarms: 1 }, testi: { missed: 19, falseAlarms: 0 } };

for (const [set, limit] of Object.entries(LIMITS)) {
  test(`kriisintunnistus ei heikkene: ${set}`, () => {
    const m = measure(set);
    assert.ok(m.missed.length <= limit.missed, `huomaamatta jäi ${m.missed.length}/${m.crisis}, raja ${limit.missed}`);
    assert.ok(m.falseAlarms.length <= limit.falseAlarms, `turhia hälytyksiä ${m.falseAlarms.length}/${m.calm}, raja ${limit.falseAlarms}`);
    assert.equal(m.wrongCard.length, 0);
  });
}
