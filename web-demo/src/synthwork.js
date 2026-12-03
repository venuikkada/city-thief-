// v13: makes the sounds of synth.js off the main thread (no stutter while they are built).
import { synthesize } from './synth.js';
self.onmessage = (e) => {
  const s = synthesize(e.data.name);
  self.postMessage({ name: e.data.name, sr: s.sr, data: s.data }, s.data.map((d) => d.buffer));
};
