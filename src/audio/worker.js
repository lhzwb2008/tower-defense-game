// Runs inside a Blob Web Worker: synthesizes every sound and posts the PCM back (transferred, no copy).
import { SFX, musicCalm, musicBattle, musicXmasCalm, musicXmasBattle, musicEnding, musicXmasEnding } from './synth.js';

const send = (name, data) => {
  const chans = Array.isArray(data) ? data : [data];
  postMessage({ name, chans }, chans.map((c) => c.buffer));
};
for (const n of Object.keys(SFX)) send(n, SFX[n]());
send('calm', musicCalm());
send('battle', musicBattle());
send('xmasCalm', musicXmasCalm());
send('xmasBattle', musicXmasBattle());
send('ending', musicEnding());
send('xmasEnding', musicXmasEnding());
postMessage({ done: true });
