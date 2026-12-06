// A static server that mounts the built Storybook at /storybook/ and, when it is built, the
// site at / (as GitHub Pages does), plus helpers to open a story in light or dark.
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");

const SB = path.resolve(process.env.STORYBOOK_DIST || path.join(__dirname, "../dist/storybook"));
const SITE = path.resolve(process.env.SITE_DIST || path.join(__dirname, "../dist"));
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json",
  ".svg": "image/svg+xml", ".png": "image/png", ".webp": "image/webp", ".jpg": "image/jpeg", ".woff2": "font/woff2", ".ico": "image/x-icon",
  ".pdf": "application/pdf" };

function serve(root, rel, res) {
  let file = path.join(root, rel);
  if (!file.startsWith(root)) { res.writeHead(404); return res.end(); }
  if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, "index.html");
  if (!fs.existsSync(file)) { res.writeHead(404); return res.end("Not found"); }
  res.writeHead(200, { "Content-Type": TYPES[path.extname(file)] || "application/octet-stream" });
  fs.createReadStream(file).pipe(res);
}

function startServer() {
  if (!fs.existsSync(path.join(SB, "index.json"))) throw new Error(`No Storybook build at ${SB}. Run "npm run build-storybook" in frontend/ first.`);
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const url = decodeURIComponent(new URL(req.url, "http://x").pathname);
      if (url.startsWith("/storybook/")) return serve(SB, url.slice("/storybook/".length), res);
      return serve(SITE, url.slice(1), res);
    });
    server.listen(0, "localhost", () => {
      const base = `http://localhost:${server.address().port}`;
      resolve({ server, base, sb: `${base}/storybook/`, siteBuilt: fs.existsSync(path.join(SITE, "index.html")) && SITE !== SB });
    });
  });
}

function stories() {
  const index = JSON.parse(fs.readFileSync(path.join(SB, "index.json"), "utf8"));
  return Object.values(index.entries).filter((e) => e.type === "story");
}

/** Opens one story alone, in the given color scheme, and waits for it to render. Collects page errors. */
async function openStory(browser, sb, id, mode = "light", viewport = { width: 1024, height: 768 }) {
  const ctx = await browser.newContext({ viewport, reducedMotion: "reduce" });
  // Fonts come from Google; tests must not depend on the network.
  await ctx.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.fulfill({ status: 200, contentType: "text/css", body: "" }));
  const page = await ctx.newPage();
  page.errors = [];
  page.on("pageerror", (e) => page.errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error") page.errors.push(m.text()); });
  await page.goto(`${sb}iframe.html?id=${id}&viewMode=story&globals=theme:${mode}`);
  await page.locator("#storybook-root > *").first().waitFor();
  await page.waitForFunction((m) => document.documentElement.getAttribute("data-mui-color-scheme") === m, mode);
  await settle(page);
  return page;
}

/** MUI fades colors over 250ms when the scheme or a hover state changes; read styles after that. */
const settle = (page) => page.waitForTimeout(400);

const AXE = fs.readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");
async function axe(page, selector = "#storybook-root") {
  await page.addScriptTag({ content: AXE });
  return page.evaluate(async (sel) => {
    const r = await window.axe.run(sel, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] } });
    return r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`);
  }, selector);
}

/** "#0B63CE" -> "rgb(11, 99, 206)", the way getComputedStyle reports colors. */
function rgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return `rgb(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255})`;
}

const tokens = require("../src/design/tokens.json");
module.exports = { startServer, stories, openStory, axe, rgb, tokens, settle };
