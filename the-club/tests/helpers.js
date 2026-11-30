// Shared test helpers: a static server that mounts the built app at /the-club/
// (as GitHub Pages does), and page setup.
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright");

const ROOT = path.resolve(process.env.CLUB_DIST || path.join(__dirname, "../dist"));
const MOUNT = "/the-club/";
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json",
  ".webmanifest": "application/manifest+json", ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml",
  ".woff2": "font/woff2", ".woff": "font/woff" };

function startServer() {
  if (!fs.existsSync(path.join(ROOT, "index.html"))) throw new Error(`No build at ${ROOT}. Run "npm run build" in the-club/ first.`);
  return new Promise(resolve => {
    const server = http.createServer((req, res) => {
      const url = decodeURIComponent(new URL(req.url, "http://x").pathname);
      if (!url.startsWith(MOUNT)) { res.writeHead(404); return res.end("Not found"); }
      const rel = url.slice(MOUNT.length);
      const file = path.join(ROOT, rel === "" ? "index.html" : rel);
      if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); return res.end("Not found"); }
      res.writeHead(200, { "Content-Type": TYPES[path.extname(file)] || "application/octet-stream" });
      fs.createReadStream(file).pipe(res);
    });
    server.listen(0, "localhost", () => resolve({ server, base: `http://localhost:${server.address().port}${MOUNT}` }));
  });
}

// CI installs Playwright's Chromium; locally CHROME_PATH can point at an installed Chrome.
async function launch() { return chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}); }

/** Open the app in a fresh, isolated browser context. Records every request and page error. */
async function openApp(browser, base, { viewport = { width: 390, height: 844 }, bypassCSP = false, hash = "", theme } = {}) {
  const ctx = await browser.newContext({ viewport, bypassCSP, serviceWorkers: "block", reducedMotion: "reduce" });
  if (theme) await ctx.addInitScript(t => localStorage.setItem("theclub_appearance_v1", JSON.stringify({ themeId: t })), theme);
  const page = await ctx.newPage();
  page.errors = [];
  page.requests = [];
  page.on("pageerror", e => page.errors.push(e.message));
  page.on("console", m => { if (m.type() === "error") page.errors.push(m.text()); });
  page.on("request", r => page.requests.push(r.url()));
  await page.goto(base + hash);
  return page;
}

/** Wait for a client-side route (HashRouter changes don't fire a load event). */
function atHash(page, fragment) {
  return page.waitForFunction(f => location.hash.includes(f), fragment);
}

/** Sign in as a guest and finish onboarding with a name and two interests, landing on Home. */
async function onboard(page, { name = "Gil Test", join = [] } = {}) {
  await page.getByRole("button", { name: "Try it as a guest" }).click();
  await atHash(page, "welcome");
  await page.getByLabel("Name", { exact: true }).fill(name);
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: "Black-tie evenings" }).click();
  await page.getByRole("button", { name: "Supper clubs" }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByText("Clubs you might like").waitFor();
  for (const club of join) {
    await page.getByRole("button", { name: new RegExp(`^(Join|Apply to) ${club}$`) }).click();
    await page.getByRole("dialog").getByRole("button", { name: /^(Join|Send application)/ }).click();
    await page.getByRole("dialog").waitFor({ state: "detached" });
  }
  await page.getByRole("button", { name: "Finish" }).click();
  await atHash(page, "home");
}

/** Go to a tab in the main navigation. */
async function tab(page, name) {
  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name, exact: true }).click();
}

module.exports = { startServer, launch, openApp, atHash, onboard, tab };
