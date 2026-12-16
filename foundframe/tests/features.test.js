// End-to-end feature tests against the production build: private galleries,
// the lightbox, saving branded photos, highlights, branding, uploads, live
// updates across tabs and the image request format.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { startServer, launch, openApp, atHash, photosReady, galleryHash } = require("./helpers");

let srv, browser;
test.before(async () => { srv = await startServer(); browser = await launch(); });
test.after(async () => { await browser.close(); srv.server.close(); });

const SEED = path.join(__dirname, "../public/seed");
const manifest = JSON.parse(fs.readFileSync(path.join(SEED, "manifest.json"), "utf8"));
const countFor = id => manifest.photos.filter(p => p.people.some(x => x.guestId === id)).length;
const highlightCount = manifest.photos.filter(p => p.highlight).length;

/** Width and height from a JPEG's start-of-frame marker. */
function jpegSize(buf) {
  let i = 2;
  while (i < buf.length) {
    if (buf[i] !== 0xff) { i++; continue; }
    const marker = buf[i + 1];
    const len = buf.readUInt16BE(i + 2);
    if (marker >= 0xc0 && marker <= 0xc3) return { h: buf.readUInt16BE(i + 5), w: buf.readUInt16BE(i + 7) };
    i += 2 + len;
  }
  return null;
}

async function openGallery(page, name) {
  const href = await galleryHash(page, srv.base, name);
  await page.goto(srv.base + href);
  await page.getByRole("heading", { name: `${name.split(" ")[0]}, here are your photos.` }).waitFor();
}

test("each guest's gallery holds exactly their photos plus the highlights, and no one else's name", async () => {
  const page = await openApp(browser, srv.base);
  for (const g of manifest.guests.filter(g => !g.selfie)) {
    await openGallery(page, g.name);
    const first = g.name.split(" ")[0];
    await page.getByRole("heading", { name: `${first}, here are your photos.` }).waitFor();
    const mine = await page.locator("section[aria-labelledby=mine-title] .g-grid li").count();
    const shared = await page.locator("section[aria-labelledby=shared-title] .g-grid li").count();
    assert.equal(mine, countFor(g.id), `${g.name}: own photos`);
    assert.equal(shared, highlightCount, `${g.name}: highlights`);
    await page.getByText(`You're in ${countFor(g.id)} photos.`).waitFor();
    const text = await page.locator("body").innerText();
    for (const other of manifest.guests.filter(o => o.id !== g.id)) assert.doesNotMatch(text, new RegExp(other.name), `${g.name}'s page mentions ${other.name}`);
  }
  assert.deepEqual(page.errors, []);
  await page.context().close();
});

test("the lightbox moves with the arrow keys, closes with Escape and shows where the guest is", async () => {
  const page = await openApp(browser, srv.base);
  await openGallery(page, "Maya Reyes");
  const firstTile = page.locator(".g-grid button").first();
  await firstTile.focus();
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog");
  await dialog.waitFor();
  assert.match(await dialog.getAttribute("aria-label"), /^Your photo 1 of 7/);
  await page.keyboard.press("ArrowRight");
  assert.match(await dialog.getAttribute("aria-label"), /^Your photo 2 of 7/);
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowLeft");
  assert.match(await dialog.getAttribute("aria-label"), new RegExp(`^Highlight ${highlightCount} of ${highlightCount}`));
  await page.keyboard.press("ArrowRight");
  const finder = page.getByRole("button", { name: "Show where I am" });
  assert.equal(await finder.getAttribute("aria-pressed"), "false");
  await finder.click();
  assert.equal(await finder.getAttribute("aria-pressed"), "true");
  assert.equal(await page.locator(".finder").count(), 1);
  // The brackets sit on Maya's face box from the seed tags.
  const box = await page.locator(".finder").evaluate(el => ({ l: parseFloat(el.style.left), t: parseFloat(el.style.top) }));
  const face = manifest.photos[0].people.find(p => p.guestId === "g-maya").face;
  assert.ok(Math.abs(box.l - ((face[0] - face[2] * 0.35) / 1200) * 100) < 0.5);
  await page.keyboard.press("Escape");
  await dialog.waitFor({ state: "detached" });
  assert.equal(await page.evaluate(() => document.activeElement.closest(".g-grid") !== null), true, "focus returns to the photo");
  await page.context().close();
});

test("Save photo downloads the full-size photo with the event's band printed on it", async () => {
  const page = await openApp(browser, srv.base);
  await openGallery(page, "Jordan Ellis");
  await page.locator(".g-grid button").first().click();
  await photosReady(page);
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Save photo" }).click()]);
  assert.match(download.suggestedFilename(), /^moonlight-market-\d+\.jpg$/);
  const buf = fs.readFileSync(await download.path());
  assert.equal(buf[0], 0xff); assert.equal(buf[1], 0xd8);
  const frame = manifest.photos.find(p => p.people.some(x => x.guestId === "g-jordan"));
  assert.deepEqual(jpegSize(buf), { w: frame.w, h: frame.h }, "full size, never upscaled");
  // Sample the band along the bottom: it should be the event color, #2F6F63.
  const px = await page.evaluate(async b64 => {
    const img = new Image();
    img.src = "data:image/jpeg;base64," + b64; // data: images are allowed by the CSP; data: fetches aren't
    await img.decode();
    const c = new OffscreenCanvas(img.naturalWidth, img.naturalHeight);
    const ctx = c.getContext("2d");
    ctx.drawImage(img, 0, 0);
    return [...ctx.getImageData(Math.round(img.naturalWidth * 0.5), img.naturalHeight - 6, 1, 1).data].slice(0, 3);
  }, buf.toString("base64"));
  const want = [0x2f, 0x6f, 0x63];
  assert.ok(px.every((v, i) => Math.abs(v - want[i]) < 14), `band color ${px}`);
  await page.context().close();
});

test("circling a frame in the studio sends it to every guest, and uncircling takes it back", async () => {
  const page = await openApp(browser, srv.base, { hash: "#/studio" });
  await page.getByRole("button", { name: "Highlight frame 34", exact: true }).click();
  await page.getByText("Frame 34 will go to every guest").waitFor();
  assert.equal(await page.getByRole("button", { name: "Highlight frame 34", exact: true }).getAttribute("aria-pressed"), "true");
  await page.getByText(`${highlightCount + 1} highlights going to everyone`).waitFor();
  await openGallery(page, "Theo Grant");
  assert.equal(await page.locator("section[aria-labelledby=shared-title] .g-grid li").count(), highlightCount + 1);
  await page.goto(srv.base + "#/studio");
  await page.getByRole("radio", { name: /^Highlights/ }).check();
  assert.equal(await page.locator(".sheet .frame").count(), highlightCount + 1);
  await page.getByRole("button", { name: "Highlight frame 34", exact: true }).click();
  await page.getByText("Frame 34 is no longer a highlight").waitFor();
  assert.equal(await page.locator(".sheet .frame").count(), highlightCount);
  await page.context().close();
});

test("the studio lightbox labels everyone found in a frame", async () => {
  const page = await openApp(browser, srv.base, { hash: "#/studio" });
  await page.getByRole("button", { name: "Open frame 8", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Frame 8" });
  await dialog.waitFor();
  const names = await dialog.locator(".face-box span").allInnerTexts();
  assert.deepEqual(names.sort(), ["Jordan Ellis", "Marcus Bell", "Theo Grant"]);
  await dialog.getByText("In it: ").waitFor();
  await page.keyboard.press("Escape");
  await page.context().close();
});

test("new branding shows in the preview, on guests' galleries and on delivered photos", async () => {
  const page = await openApp(browser, srv.base, { hash: "#/studio?tab=branding" });
  const preview = page.locator(".preview .photo img");
  await preview.waitFor();
  const before = await preview.getAttribute("src");
  await page.getByLabel("Event name", { exact: true }).fill("Night Market");
  await page.getByLabel("Event color", { exact: true }).fill("#8C1D25");
  await page.getByRole("radio", { name: "Dark" }).check();
  await page.getByRole("radio", { name: "A round mark" }).check();
  await page.getByLabel("Mark letters").fill("nm");
  await page.waitForFunction(b => { const i = document.querySelector(".preview .photo img"); return i && i.getAttribute("src") !== b; }, before);
  assert.equal(await page.locator(".gallery-sample strong").innerText(), "Night Market");
  await page.getByRole("button", { name: "Save branding" }).click();
  await page.getByText("Branding saved").waitFor();
  await page.getByRole("heading", { name: "Night Market", level: 1 }).waitFor();

  await openGallery(page, "Priya Shah");
  assert.equal(await page.locator(".gallery").getAttribute("data-mode"), "dark");
  assert.equal(await page.locator(".g-head strong").innerText(), "Night Market");
  assert.equal(await page.locator(".g-mark").innerText(), "NM");
  await page.context().close();
});

test("branding problems are explained and nothing is saved", async () => {
  const page = await openApp(browser, srv.base, { hash: "#/studio?tab=branding" });
  await page.getByLabel("Event name", { exact: true }).fill("   ");
  await page.getByLabel("Event color", { exact: true }).fill("green");
  await page.getByLabel("Mark letters").fill("");
  await page.getByRole("button", { name: "Save branding" }).click();
  await page.getByText("Give the event a name.").waitFor();
  await page.getByText("Use a hex color like #2F6F63.").waitFor();
  await page.getByText("Use one to three letters or numbers.").waitFor();
  assert.equal(await page.getByLabel("Event name", { exact: true }).getAttribute("aria-invalid"), "true");
  await page.getByRole("heading", { name: "Moonlight Market", level: 1 }).waitFor();
  await page.getByRole("button", { name: "Undo changes" }).click();
  assert.equal(await page.getByLabel("Event name", { exact: true }).inputValue(), "Moonlight Market");
  await page.context().close();
});

test("adding photos: real ones join the contact sheet, other files are turned away", async () => {
  const page = await openApp(browser, srv.base, { hash: "#/studio" });
  await page.locator("input[type=file]").setInputFiles([
    { name: "dance.jpg", mimeType: "image/jpeg", buffer: fs.readFileSync(path.join(SEED, "frame-05.jpg")) },
    { name: "notes.jpg", mimeType: "image/jpeg", buffer: Buffer.from("just some text, not a photo") },
  ]);
  await page.getByText("Added 1 photo.", { exact: false }).waitFor();
  await page.getByText("notes.jpg isn't a JPEG, PNG or WebP photo.").waitFor();
  await page.getByRole("radio", { name: `All frames (${manifest.photos.length + 1})` }).waitFor();
  await page.getByRole("button", { name: `Open frame ${manifest.photos.length + 1}` }).waitFor();
  await page.getByRole("radio", { name: /^No one found/ }).check();
  await page.getByRole("button", { name: `Open frame ${manifest.photos.length + 1}` }).waitFor();
  await photosReady(page);
  assert.deepEqual(page.errors, []);
  await page.context().close();
});

/** The uploaded photo's record, read straight from the demo's database. */
const uploaded = page => page.evaluate(() => new Promise(resolve => {
  const open = indexedDB.open("foundframe");
  open.onsuccess = () => open.result.transaction("kv").objectStore("kv").get("db").onsuccess = e => resolve(e.target.result.photos.find(p => p.source === "upload"));
}));

test("small added photos are upscaled 4x with diffusion, and the original is kept", async () => {
  // Tests serve a stand-in model with the real one's inputs and output (nearest-neighbour 4x).
  const page = await openApp(browser, srv.base, { hash: "#/studio" });
  await page.locator("input[type=file]").setInputFiles(path.join(__dirname, "fixtures/small-192x128.jpg"));
  await page.getByText("Added 1 photo. Upscaling it with diffusion first", { exact: false }).waitFor();
  const n = manifest.photos.length + 1;
  await page.locator(".sheet .frame", { hasText: "Upscaled 4×" }).waitFor({ timeout: 120000 });
  await page.waitForFunction(() => !document.querySelector(".upscale-bar"));
  const stored = await uploaded(page);
  assert.equal(stored.upscale.state, "done");
  assert.deepEqual(stored.upscale.from, [192, 128]);
  assert.deepEqual([stored.w, stored.h], [768, 512]);
  assert.match(stored.key, /\/photos\/upscaled\//);
  assert.match(stored.upscale.originalKey, /\/photos\/original\//);
  await page.getByRole("button", { name: `Open frame ${n}` }).click();
  await page.getByText(/Upscaled with diffusion from 192 × 128 to 768 × 512, on your (GPU|CPU)/).waitFor();
  await page.getByRole("button", { name: "Show the photo as added" }).click();
  await page.getByText("Showing the photo as added, 192 × 128.").waitFor();
  await photosReady(page);
  assert.deepEqual(page.errors, []);
  await page.context().close();
});

test("photos too big to gain from upscaling on this device are kept as added", async () => {
  const page = await openApp(browser, srv.base, { hash: "#/studio" });
  await page.locator("input[type=file]").setInputFiles({ name: "big.jpg", mimeType: "image/jpeg", buffer: fs.readFileSync(path.join(SEED, "frame-01.jpg")) });
  await page.locator(".sheet .frame", { hasText: /Upscaled|Not upscaled/ }).last().waitFor({ timeout: 120000 });
  const stored = await uploaded(page);
  const gpu = await page.evaluate(async () => !!(navigator.gpu && await navigator.gpu.requestAdapter()));
  if (gpu) {
    assert.equal(stored.upscale.state, "done");
    assert.deepEqual([stored.w, stored.h], [2400, 1600]);
  } else {
    // Without WebGPU the model works on a 192 px copy, which can't improve a 1200 px photo.
    assert.equal(stored.upscale.state, "skipped");
    assert.equal(stored.upscale.skipped, "no-webgpu");
    assert.deepEqual([stored.w, stored.h], [1200, 800]);
    assert.ok(!page.requests.some(u => u.includes("/models/resshift/")), "no model download when it wouldn't be used");
  }
  assert.deepEqual(page.errors, []);
  await page.context().close();
});

test("a gallery open in one tab updates when the studio changes something in another", async () => {
  const studio = await openApp(browser, srv.base, { hash: "#/studio" });
  const href = await galleryHash(studio, srv.base, "Lena Park");
  const guest = await openApp(browser, srv.base, { hash: href, ctx: studio.context() });
  await guest.getByRole("heading", { name: "Lena, here are your photos." }).waitFor();
  assert.equal(await guest.locator("section[aria-labelledby=shared-title] .g-grid li").count(), highlightCount);
  await studio.goto(srv.base + "#/studio");
  await studio.getByRole("button", { name: "Highlight frame 34", exact: true }).click();
  await guest.waitForFunction(n => document.querySelectorAll("section[aria-labelledby=shared-title] .g-grid li").length === n, highlightCount + 1);
  await studio.context().close();
});

/** Waits for matching to finish in the studio, then checks who was found (shared by the WebAssembly and JavaScript runs). */
async function expectGilbertMatched(page) {
  await page.locator(".match-bar", { hasText: "Real photos are checked" }).waitFor({ timeout: 180000 });
  const real = manifest.photos.map((p, i) => ({ ...p, n: i + 1 })).filter(p => p.checkFaces);
  const names = await page.locator(".sheet .frame").evaluateAll(els => els.map(e => e.querySelector(".frame-open img")?.alt || ""));
  // Straight-on, three-quarter and mirror shots match from the selfie alone; what's learned from
  // the strongest matches can add a side profile. The sharpest profile stays unmatched.
  const found = real.filter(p => /Gilbert Anderson/.test(names[p.n - 1]));
  const files = found.map(p => p.file);
  for (const f of ["real-01.jpg", "real-02.jpg", "real-04.jpg", "real-05.jpg", "real-06.jpg"]) assert.ok(files.includes(f), `${f} should match`);
  assert.ok(!files.includes("real-03.jpg"), "the sharpest side profile shouldn't match");
  // Illustrations are never sent to the matcher, so he can't turn up in them.
  for (let i = 0; i < 36; i++) assert.doesNotMatch(names[i], /Gilbert/);
  await page.getByRole("button", { name: `Open frame ${found[0].n}`, exact: true }).click();
  await page.getByRole("dialog").locator(".face-box", { hasText: /Gilbert Anderson, \d+% match/ }).waitFor();
  await page.getByText("Found by face matching.").waitFor();
  await page.keyboard.press("Escape");
  await openGallery(page, "Gilbert Anderson");
  await page.getByText(`You're in ${found.length} photos.`).waitFor();
  await page.locator(".g-grid button").first().click();
  await page.getByRole("button", { name: "Show where I am" }).click();
  assert.equal(await page.locator(".finder").count(), 1);
}

test("face matching finds Gilbert in his real photos by comparing them with his selfie", async () => {
  const page = await openApp(browser, srv.base, { hash: "#/studio" });
  await expectGilbertMatched(page);
  // The similarity math ran in the Rust/WebAssembly module.
  assert.ok(page.requests.some(u => /\/assets\/facematch-[\w-]+\.wasm$/.test(u)), "the face-matching module should load");
  assert.deepEqual(page.errors, []);
  await page.context().close();
});

test("face matching gives the same result in JavaScript when the WebAssembly module can't load", async () => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
  await ctx.route(/\/assets\/facematch-[\w-]+\.wasm$/, r => r.abort());
  const page = await openApp(browser, srv.base, { hash: "#/studio", ctx });
  await expectGilbertMatched(page);
  // The blocked request is the only error allowed.
  assert.deepEqual(page.errors.filter(e => !/ERR_FAILED|Failed to load resource/.test(e)), []);
  await ctx.close();
});

test("a broken or guessed gallery link explains what to do", async () => {
  const page = await openApp(browser, srv.base, { hash: "#/g/ev-moonlight/0123456789abcdef0123456789abcdef01234567" });
  await page.getByRole("heading", { name: "This gallery link doesn't work." }).waitFor();
  await page.getByRole("link", { name: "Go to FoundFrame" }).click();
  await page.getByRole("heading", { name: "Photos that find the people in them." }).waitFor();
  await page.context().close();
});

test("images are requested in the image handler's format: base64 JSON with a bucket, key and edits", async () => {
  const page = await openApp(browser, srv.base, { hash: "#/studio" });
  await photosReady(page);
  const keys = await page.evaluate(async () => (await (await caches.open("foundframe-img-v1")).keys()).map(r => r.url));
  assert.ok(keys.length >= manifest.photos.length, "every frame was drawn and cached");
  const encoded = keys[0].split("/__foundframe/img/")[1];
  assert.match(encoded, /^[A-Za-z0-9_-]+$/, "URL-safe base64");
  const req = JSON.parse(Buffer.from(encoded.replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf8"));
  assert.equal(req.bucket, "foundframe-demo");
  assert.match(req.key, /^events\/ev-moonlight\/photos\/original\/frame-\d{2}\.jpg$/);
  assert.deepEqual(Object.keys(req.edits.resize).sort(), ["background", "fit", "height", "width"]);
  await page.context().close();
});

test("resetting the demo brings back the original event", async () => {
  const page = await openApp(browser, srv.base, { hash: "#/studio?tab=branding" });
  await page.getByLabel("Event name", { exact: true }).fill("Renamed");
  await page.getByRole("button", { name: "Save branding" }).click();
  await page.getByText("Branding saved").waitFor();
  await page.getByRole("button", { name: "Reset the demo" }).click();
  await page.getByRole("button", { name: "Reset", exact: true }).click();
  await page.getByRole("heading", { name: "Photos that find the people in them." }).waitFor({ timeout: 30000 });
  await page.goto(srv.base + "#/studio");
  await page.getByRole("heading", { name: "Moonlight Market", level: 1 }).waitFor();
  await page.context().close();
});
