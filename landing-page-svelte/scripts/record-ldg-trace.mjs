// Records the ten landing scenarios flown by the reference pilot, for check-jet.mjs. Run it only when the A320 model is
// changed on purpose.  node scripts/record-ldg-trace.mjs
import { writeFileSync } from 'node:fs';
import { flyTrace, SCENARIO_IDS } from './lib/ldg-trace.mjs';

const out = Object.fromEntries(SCENARIO_IDS.map((id) => [id, flyTrace(id)]));
writeFileSync(new URL('./fixtures/ldg-trace.json', import.meta.url), `{\n${Object.entries(out).map(([k, v]) => `${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(',\n')}\n}\n`);
for (const [id, r] of Object.entries(out)) console.log(id, r.length, r.at(-1).at(-1));
