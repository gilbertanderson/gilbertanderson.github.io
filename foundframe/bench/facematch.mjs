// Benchmarks face matching before and after the Rust/WebAssembly module.
//   node bench/facematch.mjs [guests] [photos]
// Times one full re-match of an event (what rematchAll does per pass when a
// guest signs up): every photo's faces against every guest's selfie and
// learned views. Runs in Node, which uses Chrome's JavaScript and WebAssembly
// engine (V8). Reports the median of several runs.

import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { makeEvent, matchPeopleBefore } from './synthetic.mjs';
import * as math from '../src/lib/faceMath.ts';
import { matchPeople } from '../src/lib/faceMatch.ts';

const guests = Number(process.argv[2] || 200);
const photos = Number(process.argv[3] || 500);
const RUNS = 7;
const ev = makeEvent({ guests, photos, refs: 6, facesPerPhoto: 3 });
const wasm = fs.readFileSync(fileURLToPath(new URL('../src/wasm/facematch.wasm', import.meta.url)));

function time(fn) {
  fn(); // warm up
  const t = [];
  for (let i = 0; i < RUNS; i++) {
    const s = performance.now();
    fn();
    t.push(performance.now() - s);
  }
  return t.sort((a, b) => a - b)[RUNS >> 1];
}
// Each run sees fresh guest objects, as each IndexedDB read in the app does, so the guest index is rebuilt every time.
const fresh = () => ev.guests.map((g) => ({ ...g, refs: g.refs.map((r) => ({ ...r })) }));
const rematch = (match) => () => {
  const gs = fresh();
  for (const p of ev.photos) match(p, gs);
};

const rows = guests * 7;
const faces = photos * 3;
console.log(`${guests} guests × 7 reference faces (${rows} rows), ${photos} photos × 3 faces (${faces} faces), 1024 numbers each`);
console.log(`${((rows * faces * 1024) / 1e9).toFixed(2)} billion multiply-adds per full re-match\n`);

const before = time(rematch(matchPeopleBefore));
math.useJs();
const js = time(rematch(matchPeople));
if (!(await math.useWasm(wasm))) throw new Error('WebAssembly module did not load');
const rs = time(rematch(matchPeople));

const fmt = (ms) => `${ms.toFixed(0).padStart(6)} ms`;
console.log(`Before (one pair at a time, JS doubles) ${fmt(before)}`);
console.log(`After, JavaScript fallback (batched)    ${fmt(js)}   ${(before / js).toFixed(1)}x`);
console.log(`After, Rust/WebAssembly SIMD (batched)  ${fmt(rs)}   ${(before / rs).toFixed(1)}x  (${(js / rs).toFixed(1)}x the fallback)`);
