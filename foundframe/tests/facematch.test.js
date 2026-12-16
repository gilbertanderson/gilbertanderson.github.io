// Unit tests for the face-matching math: the Rust/WebAssembly module
// (src/wasm/facematch.wasm, built from rust/facematch) and its JavaScript
// fallback must both pick the same people as the matcher did before them.
// Runs in Node straight from the TypeScript sources (no build needed).
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const SRC = path.join(__dirname, "../src");
const load = async () => ({
  math: await import(path.join(SRC, "lib/faceMath.ts")),
  match: await import(path.join(SRC, "lib/faceMatch.ts")),
  ev: await import(path.join(__dirname, "../bench/synthetic.mjs")),
});
const WASM = fs.readFileSync(path.join(SRC, "wasm/facematch.wasm"));

const close = (a, b, eps = 1e-5) => Math.abs(a - b) <= eps;

test("the WebAssembly module loads, with SIMD, and needs no imports", async () => {
  const mod = new WebAssembly.Module(WASM);
  assert.deepEqual(WebAssembly.Module.imports(mod), []);
  const names = WebAssembly.Module.exports(mod).map((e) => e.name).sort();
  assert.deepEqual(names, ["alloc_f32", "mark", "memory", "release", "score_matrix"]);
  const { math } = await load();
  assert.equal(await math.useWasm(WASM), true);
  assert.equal(math.backend(), "wasm");
  math.useJs();
  assert.equal(math.backend(), "js");
});

test("a module that can't load leaves matching on JavaScript", async () => {
  const { math } = await load();
  assert.equal(await math.useWasm(new Uint8Array([0, 97, 115, 109, 9, 9, 9, 9])), false);
  assert.equal(math.backend(), "js");
});

test("scores are cosine similarities, the same from Rust and JavaScript", async () => {
  const { math, ev } = await load();
  const g = ev.rng(3);
  for (const [na, nb, dim] of [[7, 9, 1024], [1, 1, 3], [5, 4, 13], [3, 6, 8], [2, 5, 1024]]) {
    const A = Array.from({ length: na }, () => Array.from({ length: dim }, g));
    const B = Array.from({ length: nb }, () => Array.from({ length: dim }, g));
    A[0] = A[0].map(() => 0); // an empty description scores 0, as before
    const a = math.normalizedMatrix(A, dim);
    const b = math.normalizedMatrix(B, dim);
    math.useJs();
    const js = math.scores(a, b);
    await math.useWasm(WASM);
    const rs = math.scores(a, b);
    for (let i = 0; i < na; i++)
      for (let j = 0; j < nb; j++) {
        const want = ev.similarity(A[i], B[j]);
        assert.ok(close(js[i * nb + j], want), `js ${na}x${nb}x${dim} at ${i},${j}`);
        assert.ok(close(rs[i * nb + j], want), `wasm ${na}x${nb}x${dim} at ${i},${j}: ${rs[i * nb + j]} vs ${want}`);
      }
  }
  math.useJs();
});

test("the WebAssembly side keeps the guests' matrix and frees scratch memory between photos", async () => {
  const { math, ev } = await load();
  await math.useWasm(WASM);
  const g = ev.rng(5);
  const a = math.normalizedMatrix(Array.from({ length: 300 }, () => Array.from({ length: 1024 }, g)), 1024);
  const b = math.normalizedMatrix(Array.from({ length: 3 }, () => Array.from({ length: 1024 }, g)), 1024);
  const first = math.scores(a, b);
  for (let i = 0; i < 200; i++) math.scores(a, b);
  assert.deepEqual(math.scores(a, b), first);
  math.useJs();
  assert.ok(math.scores(a, b).every((v, i) => close(v, first[i])));
});

for (const which of ["wasm", "js"]) {
  test(`matchPeople (${which}) finds the same people with the same scores as the matcher before it`, async () => {
    const { math, match, ev } = await load();
    if (which === "wasm") assert.equal(await math.useWasm(WASM), true);
    else math.useJs();
    const { guests, photos } = ev.makeEvent({ guests: 60, photos: 120 });
    let found = 0;
    for (const p of photos) {
      const want = ev.matchPeopleBefore(p, guests);
      assert.deepEqual(match.matchPeople(p, guests), want, `photo ${p.id}`);
      found += want.filter((x) => x.source === "match").length;
    }
    assert.ok(found > 50, `the synthetic event should have matches (${found})`);
    math.useJs();
  });
}

test("a learned view from the same photo is never counted, and hand-tagged guests aren't matched again", async () => {
  const { math, match, ev } = await load();
  await math.useWasm(WASM);
  const g = ev.rng(11);
  const face = Array.from({ length: 1024 }, g);
  const other = Array.from({ length: 1024 }, g);
  const guest = { id: "a", embedding: other, refs: [{ embedding: face, photoId: "p1" }] };
  const photo = (id, people = []) => ({ id, people, faces: [{ box: [0, 0, 5, 5], embedding: face }] });
  assert.deepEqual(match.matchPeople(photo("p1"), [guest]), []);
  assert.equal(match.matchPeople(photo("p2"), [guest])[0].score, 1);
  const tag = { guestId: "a", face: [9, 9, 1, 1], source: "tag" };
  assert.deepEqual(match.matchPeople(photo("p2", [tag]), [guest]), [tag]);
  math.useJs();
});

test("descriptions of a different length fall back to one pair at a time", async () => {
  const { math, match, ev } = await load();
  await math.useWasm(WASM);
  const { guests, photos } = ev.makeEvent({ guests: 10, photos: 12 });
  const p = { ...photos[1], faces: [...photos[1].faces, { box: [1, 2, 3, 4], embedding: [1, 2, 3] }] };
  assert.deepEqual(match.matchPeople(p, guests), ev.matchPeopleBefore(p, guests));
  math.useJs();
});
