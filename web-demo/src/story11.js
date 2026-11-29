// v11.0: the new mission list (names, briefs, plan / job / getaway steps, one WOW moment each).
// Missions keep their ids (1-76), chapters, money and save data. Each chapter file returns { id: mission }.
//   mission: { title, brief, next, atmo, target (seconds for 2-3 stars), A (act 1 + act 3 setup), build?(g, m),
//              steps(m) (the job, act 2), watch / onBossHit / onKill / onAlert / onEvent, clean?(g, m) }
//   keepCore: true = the job stays as it was (only the plan, the getaway and the texts are new).
import { chapter1 } from './story11a.js';
import { chapter2 } from './story11b.js';
import { chapter34 } from './story11c.js';
import { chapter5 } from './story11d.js';
import { chapter6 } from './story11e.js';
import { chapter7 } from './story11f.js';
import { chapter8 } from './story11g.js';

export function storyV11(H) {
  return { ...chapter1(H), ...chapter2(H), ...chapter34(H), ...chapter5(H), ...chapter6(H), ...chapter7(H), ...chapter8(H) };
}
