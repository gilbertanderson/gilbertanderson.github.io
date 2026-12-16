// Shared test helpers: a static server that mounts the built app at
// /foundframe/ (as GitHub Pages does), and page setup.
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright");

const ROOT = path.resolve(process.env.FF_DIST || path.join(__dirname, "../dist"));
const MOUNT = "/foundframe/";
// The real upscaler model is added at deploy time. Tests serve a tiny stand-in with the same
// inputs and output (FF_MODEL_DIR can point at the real parts instead).
const MODEL_PATH = "models/resshift/";
const MODEL_DIR = path.resolve(process.env.FF_MODEL_DIR || path.join(__dirname, "fixtures/upscaler"));
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json",
  ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".woff": "font/woff", ".wasm": "application/wasm" };

function startServer() {
  if (!fs.existsSync(path.join(ROOT, "index.html"))) throw new Error(`No build at ${ROOT}. Run "npm run build" in foundframe/ first.`);
  return new Promise(resolve => {
    const server = http.createServer((req, res) => {
      const url = decodeURIComponent(new URL(req.url, "http://x").pathname);
      if (!url.startsWith(MOUNT)) { res.writeHead(404); return res.end("Not found"); }
      const rel = url.slice(MOUNT.length);
      const [dir, sub] = rel.startsWith(MODEL_PATH) ? [MODEL_DIR, rel.slice(MODEL_PATH.length)] : [ROOT, rel];
      const file = path.join(dir, sub === "" ? "index.html" : sub);
      if (!file.startsWith(dir) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); return res.end("Not found"); }
      res.writeHead(200, { "Content-Type": TYPES[path.extname(file)] || "application/octet-stream" });
      fs.createReadStream(file).pipe(res);
    });
    server.listen(0, "localhost", () => resolve({ server, base: `http://localhost:${server.address().port}${MOUNT}` }));
  });
}

// CI installs Playwright's Chromium; locally CHROME_PATH can point at an installed Chrome.
async function launch() { return chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}); }

/** Open the app in a fresh, isolated browser context. Records every request and page error. */
async function openApp(browser, base, { viewport = { width: 390, height: 844 }, bypassCSP = false, hash = "", ctx } = {}) {
  const context = ctx || await browser.newContext({ viewport, bypassCSP, reducedMotion: "reduce", acceptDownloads: true });
  const page = await context.newPage();
  page.errors = [];
  page.requests = [];
  page.on("pageerror", e => page.errors.push(e.message));
  page.on("console", m => { if (m.type() === "error") page.errors.push(m.text()); });
  page.on("request", r => page.requests.push(r.url()));
  await page.goto(base + hash);
  await page.locator("main#main").waitFor({ timeout: 30000 });
  return page;
}

/** Wait for a client-side route (HashRouter changes don't fire a load event). */
function atHash(page, fragment) {
  return page.waitForFunction(f => location.hash.includes(f), fragment);
}

/** Wait until every photo on screen has been drawn. */
async function photosReady(page) {
  await page.waitForFunction(() => document.querySelectorAll(".photo-wait").length === 0, null, { timeout: 30000 });
}

/** A guest's private gallery path, read from the studio's guest list. */
async function galleryHash(page, base, name) {
  await page.goto(base + "#/studio?tab=guests");
  await page.locator("[role=tab][aria-selected=true]", { hasText: "Guests" }).waitFor();
  const href = await page.getByRole("link", { name: `Open ${name}'s gallery` }).getAttribute("href");
  return href; // "#/g/<event>/<token>"
}

module.exports = { startServer, launch, openApp, atHash, photosReady, galleryHash };
