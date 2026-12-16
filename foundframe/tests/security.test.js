// Security and privacy checks: CSP, no third-party calls, script injection,
// uploads, metadata stripping, gallery secrets and what a guest can see.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { startServer, launch, openApp, photosReady, galleryHash } = require("./helpers");

let srv, browser;
test.before(async () => { srv = await startServer(); browser = await launch(); });
test.after(async () => { await browser.close(); srv.server.close(); });

const SEED = path.join(__dirname, "../public/seed");

test("the build ships a strict Content Security Policy", () => {
  const html = fs.readFileSync(path.join(__dirname, "../dist/index.html"), "utf8");
  const csp = (html.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/) || [])[1];
  assert.ok(csp, "CSP meta tag present");
  assert.match(csp, /default-src 'self'/);
  assert.match(csp, /script-src 'self' 'wasm-unsafe-eval'(;|$)/, "no inline or remote scripts and no eval; WebAssembly only, for the on-device upscaler");
  assert.match(csp, /worker-src 'self'/, "the image worker comes from this site");
  assert.match(csp, /img-src 'self' data: blob:(;|$)/);
  assert.match(csp, /connect-src 'self'(;|$)/, "no fetches to other hosts");
  assert.match(csp, /object-src 'none'/);
  assert.match(csp, /base-uri 'none'/);
  assert.match(csp, /form-action 'none'/);
  assert.doesNotMatch(html, /<script(?![^>]*\bsrc=)[^>]*>/, "no inline scripts in the page");
});

test("a whole session talks to nobody but this site", async () => {
  const page = await openApp(browser, srv.base);
  await photosReady(page);
  for (const tab of ["", "?tab=guests", "?tab=branding"]) {
    await page.goto(srv.base + "#/studio" + tab);
    await page.getByRole("tablist").waitFor();
    await photosReady(page);
  }
  const href = await galleryHash(page, srv.base, "Marcus Bell");
  await page.goto(srv.base + href);
  await page.locator(".g-grid button").first().click();
  await photosReady(page);
  const hosts = new Set(page.requests.map(u => new URL(u).origin));
  hosts.delete(new URL(srv.base).origin);
  assert.deepEqual([...hosts].filter(h => h !== "null"), [], "no fonts, analytics or APIs from other origins");
  assert.deepEqual(page.errors, []);
  await page.context().close();
});

test("script in an event name or venue is shown as text, never run", async () => {
  const page = await openApp(browser, srv.base, { hash: "#/studio?tab=branding" });
  await page.evaluate(() => { window.__pwned = 0; });
  const payload = `<img src=x onerror="window.__pwned=1"><script>window.__pwned=2</script>`;
  await page.getByLabel("Event name", { exact: true }).fill(payload.slice(0, 60));
  await page.getByLabel("Where").fill(payload.slice(0, 60));
  await page.getByRole("button", { name: "Save branding" }).click();
  await page.getByText("Branding saved").waitFor();
  const href = await galleryHash(page, srv.base, "Maya Reyes");
  await page.goto(srv.base + href);
  await page.locator(".g-head strong").waitFor();
  assert.match(await page.locator(".g-head strong").innerText(), /<img src=x/);
  await photosReady(page);
  assert.equal(await page.evaluate(() => window.__pwned), 0);
  assert.equal(await page.locator("img[src='x'], script:has-text('__pwned')").count(), 0);
  await page.context().close();
});

test("only real JPEG, PNG or WebP photos can be added", async () => {
  const page = await openApp(browser, srv.base, { hash: "#/studio" });
  await page.locator("input[type=file]").setInputFiles([
    { name: "evil.svg", mimeType: "image/svg+xml", buffer: Buffer.from("<svg xmlns='http://www.w3.org/2000/svg' onload='alert(1)'/>") },
    { name: "fake.png", mimeType: "image/png", buffer: Buffer.from("<html><script>alert(1)</script></html>") },
  ]);
  await page.getByText("evil.svg isn't a JPEG, PNG or WebP photo.").waitFor();
  await page.getByText("fake.png isn't a JPEG, PNG or WebP photo.").waitFor();
  await page.getByRole("radio", { name: "All frames (44)" }).waitFor();
  await page.context().close();
});

test("added photos are re-encoded, so location and other metadata never get stored", async () => {
  const page = await openApp(browser, srv.base, { hash: "#/studio" });
  const jpeg = fs.readFileSync(path.join(SEED, "frame-02.jpg"));
  const secret = "GPS 30.2672N 97.7431W SECRET-PLACE";
  const app1 = Buffer.concat([Buffer.from([0xff, 0xe1]), Buffer.alloc(2), Buffer.from(`Exif\0\0${secret}`)]);
  app1.writeUInt16BE(app1.length - 2, 2);
  const tagged = Buffer.concat([jpeg.subarray(0, 2), app1, jpeg.subarray(2)]);
  await page.locator("input[type=file]").setInputFiles({ name: "tagged.jpg", mimeType: "image/jpeg", buffer: tagged });
  await page.getByText("Added 1 photo.", { exact: false }).waitFor();
  const stored = await page.evaluate(() => new Promise((resolve, reject) => {
    const open = indexedDB.open("foundframe");
    open.onsuccess = () => {
      const tx = open.result.transaction("kv");
      tx.objectStore("kv").get("db").onsuccess = async e => {
        const added = e.target.result.photos.find(p => p.source === "upload");
        const t2 = open.result.transaction("blobs");
        t2.objectStore("blobs").get(added.key).onsuccess = async e2 => resolve(new TextDecoder("latin1").decode(await e2.target.result.arrayBuffer()));
      };
    };
    open.onerror = reject;
  }));
  assert.ok(stored.length > 1000, "a photo was stored");
  assert.ok(!stored.includes("SECRET-PLACE"), "metadata stripped");
  await page.context().close();
});

test("gallery links carry a 160-bit secret, different for every guest", async () => {
  const page = await openApp(browser, srv.base, { hash: "#/studio?tab=guests" });
  const hrefs = await page.locator(".guest-actions a").evaluateAll(as => as.map(a => a.getAttribute("href")));
  assert.equal(hrefs.length, 7);
  const tokens = hrefs.map(h => h.split("/").pop());
  for (const t of tokens) assert.match(t, /^[0-9a-f]{40}$/);
  assert.equal(new Set(tokens).size, tokens.length);
  await page.context().close();
});

test("a guest's gallery page doesn't carry other guests' links, names or contact details", async () => {
  const page = await openApp(browser, srv.base);
  const others = [];
  for (const name of ["Jordan Ellis", "Priya Shah"]) others.push((await galleryHash(page, srv.base, name)).split("/").pop());
  const href = await galleryHash(page, srv.base, "Maya Reyes");
  await page.goto(srv.base + href);
  await page.locator(".g-grid").first().waitFor();
  const html = await page.content();
  for (const t of others) assert.ok(!html.includes(t), "another guest's token is in the page");
  for (const s of ["Jordan", "Priya", "555 0142", "priya@example.com", "maya.reyes@example.com"]) assert.ok(!html.includes(s), `page contains ${s}`);
  await page.context().close();
});
