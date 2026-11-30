// Security checks: CSP, no third-party calls, script injection, uploads and
// storage hygiene.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { startServer, launch, openApp, atHash, onboard, tab } = require("./helpers");

let srv, browser;
test.before(async () => { srv = await startServer(); browser = await launch(); });
test.after(async () => { await browser.close(); srv.server.close(); });

test("the build ships a strict Content Security Policy", () => {
  const html = fs.readFileSync(path.join(__dirname, "../dist/index.html"), "utf8");
  const csp = (html.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/) || [])[1];
  assert.ok(csp, "CSP meta tag present");
  assert.match(csp, /default-src 'self'/);
  assert.match(csp, /script-src 'self'(;|$)/, "no inline or remote scripts");
  assert.match(csp, /img-src 'self' data: blob:(;|$)/, "images only from this site or the device");
  assert.match(csp, /object-src 'none'/);
  assert.match(csp, /base-uri 'none'/);
  assert.match(csp, /connect-src 'self'/, "no fetches to other hosts");
  assert.doesNotMatch(html, /<script(?![^>]*\bsrc=)[^>]*>/, "no inline scripts in the page");
});

test("a whole session talks to nobody but this site", async () => {
  const page = await openApp(browser, srv.base);
  await onboard(page, { join: ["Lady Bird Run Club"] });
  for (const t of ["Discover", "Post", "Tickets", "Profile", "Home"]) await tab(page, t);
  await page.goto(srv.base + "#/events/e-winter-gala");
  await page.getByRole("heading", { name: "The Winter Gala" }).waitFor();
  const hosts = new Set(page.requests.map(u => new URL(u).origin));
  hosts.delete(new URL(srv.base).origin);
  hosts.delete("null"); // data: and blob: URLs
  assert.deepEqual([...hosts].filter(h => h !== "data:" && h !== "blob:"), [], "no fonts, analytics or APIs from other origins");
  assert.deepEqual(page.errors, []);
  await page.context().close();
});

test("script in a post, comment, chat message or club name is shown as text, never run", async () => {
  const page = await openApp(browser, srv.base);
  await onboard(page);
  await page.evaluate(() => { window.__pwned = 0; });
  const payload = `<img src=x onerror="window.__pwned=1">"><script>window.__pwned=2</script>`;

  await tab(page, "Post");
  await page.getByLabel("What’s happening?").fill(`Hello ${payload}`);
  await page.getByRole("button", { name: "Share" }).click();
  await atHash(page, "posts/");
  await page.getByLabel("Add a comment").fill(payload);
  await page.getByRole("button", { name: "Post", exact: true }).click();
  await page.getByText(/img src=x/).first().waitFor();

  await page.goto(srv.base + "#/people/u-simone");
  await page.getByRole("button", { name: "Message" }).click();
  await atHash(page, "messages/");
  await page.getByLabel("Message").fill(payload);
  await page.getByRole("button", { name: "Send" }).click();

  await page.goto(srv.base + "#/clubs/new");
  await page.getByLabel("Club name").fill(`Club ${payload}`.slice(0, 60));
  await page.getByRole("button", { name: "Open the club" }).click();
  await atHash(page, "clubs/");
  await page.waitForTimeout(600);
  assert.equal(await page.evaluate(() => window.__pwned), 0);
  assert.equal(await page.locator("img[src='x'], script:has-text('__pwned')").count(), 0);
  await page.context().close();
});

test("only real images can be uploaded", async () => {
  const page = await openApp(browser, srv.base);
  await onboard(page);
  await tab(page, "Post");
  await page.locator("input[type=file]").setInputFiles({ name: "evil.svg", mimeType: "image/svg+xml", buffer: Buffer.from("<svg onload=alert(1)>") });
  await page.getByText(/JPEG, PNG, WebP or GIF image/).waitFor();
  assert.equal(await page.locator(".photo-drop img").count(), 0);
  await page.context().close();
});

test("passwords are never stored in plain text", async () => {
  const page = await openApp(browser, srv.base);
  await page.getByRole("button", { name: "Create an account" }).click();
  await page.getByLabel("Name").fill("Pat Doe");
  await page.getByLabel("Email").fill("pat@example.com");
  await page.getByLabel("Password").fill("Sup3r-secret!");
  await page.getByRole("button", { name: "Create account" }).click();
  await atHash(page, "welcome");
  const dump = await page.evaluate(() => JSON.stringify({ ...localStorage }) + JSON.stringify({ ...sessionStorage }));
  assert.doesNotMatch(dump, /Sup3r-secret!/);
  await page.context().close();
});

test("the service worker only handles this app's own folder", () => {
  const sw = fs.readFileSync(path.join(__dirname, "../dist/sw.js"), "utf8");
  assert.match(sw, /startsWith\(BASE\)/, "ignores requests outside the app folder");
  assert.match(sw, /url\.origin !== self\.location\.origin/, "ignores other origins");
  const src = fs.readFileSync(path.join(__dirname, "../src/lib/serviceWorker.ts"), "utf8");
  assert.match(src, /scope: import\.meta\.env\.BASE_URL/);
});
