// Primary action buttons turn the accent blue while the pointer is over them, with a label that keeps 4.5:1.
const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const { startServer, rgb, tokens, settle } = require("./helpers");

let srv, browser;
before(async () => { srv = await startServer(); browser = await chromium.launch(); });
after(async () => { await browser?.close(); srv?.server.close(); });

const lum = (s) => { const c = s.match(/[\d.]+/g).slice(0, 3).map(Number).map((v) => v / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

async function open(path, mode) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: "reduce", colorScheme: mode });
  await ctx.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.fulfill({ status: 200, contentType: "text/css", body: "" }));
  const page = await ctx.newPage();
  await page.goto(`${srv.base}${path}`);
  await page.locator("h1").first().waitFor();
  await settle(page);
  return page;
}

/** Hovers one button and checks its fill, label color and contrast. */
async function checkHover(page, loc, mode, name) {
  const t = tokens.color[mode];
  await loc.scrollIntoViewIfNeeded();
  await page.waitForTimeout(150);
  await page.mouse.move(0, 0);
  await settle(page);
  const rest = await loc.evaluate((el) => getComputedStyle(el).backgroundColor);
  await loc.hover();
  await settle(page);
  const h = await loc.evaluate((el) => { const s = getComputedStyle(el); return { bg: s.backgroundColor, fg: s.color, h: el.getBoundingClientRect().height }; });
  assert.equal(h.bg, rgb(t["primary-hover"].$value), `${name} (${mode}): hover fill is the accent; at rest it was ${rest}`);
  assert.equal(h.fg, rgb(t["primary-hover-ink"].$value), `${name} (${mode}): hover label color`);
  const ratio = contrast(h.fg, h.bg);
  assert.ok(ratio >= 4.5, `${name} (${mode}): hover contrast ${ratio.toFixed(2)}:1`);
  assert.ok(h.h >= tokens.size.touch.$value.value, `${name} (${mode}): height ${h.h}`);
  await page.mouse.move(0, 0);
  await settle(page);
  assert.equal(await loc.evaluate((el) => getComputedStyle(el).backgroundColor), rest, `${name} (${mode}): back to its rest fill when the pointer leaves`);
}

for (const mode of ["light", "dark"]) {
  // The home page has the header's Resume button. The 3D version at /3d/ also has the tour bar's buttons.
  for (const [label, path, min] of [["Home", "/", 1], ["3D home", "/3d/", 2]]) test(`${label} (${mode}): every primary button turns accent blue on hover`, async (t) => {
    if (!srv.siteBuilt) return t.skip("site not built");
    const page = await open(path, mode);
    try {
      const buttons = page.locator("button.MuiButton-contained, a.MuiButton-contained");
      const n = await buttons.count();
      assert.ok(n >= min, `found ${n} primary buttons`);
      let checked = 0;
      for (let i = 0; i < n; i++) {
        const b = buttons.nth(i);
        if (!(await b.isVisible()) || (await b.isDisabled())) continue;
        // The contact form's Send button sits on the dark band and is accent at rest; it is checked separately.
        if ((await b.getAttribute("type")) === "submit") continue;
        await checkHover(page, b, mode, (await b.innerText()).trim() || `button ${i}`);
        checked++;
      }
      assert.ok(checked >= min, `hovered ${checked} primary buttons`);
    } finally { await page.context().close(); }
  });

  test(`StrikeWorks (${mode}): the "Start a project" button turns accent blue on hover`, async (t) => {
    if (!srv.siteBuilt) return t.skip("site not built");
    const page = await open("/strikeworks/", mode);
    try {
      await checkHover(page, page.getByRole("link", { name: "Start a project" }), mode, "Start a project");
    } finally { await page.context().close(); }
  });

  test(`Case study (${mode}): the primary button turns accent blue on hover`, async (t) => {
    if (!srv.siteBuilt) return t.skip("site not built");
    const page = await open("/work/designsystem/", mode);
    try {
      const btn = page.locator("a.btn").first();
      if (!(await btn.count())) return t.skip("no primary button on this page");
      await checkHover(page, btn, mode, "case study button");
    } finally { await page.context().close(); }
  });
}

test("The design2code CSS carries the primary hover tokens", async (t) => {
  if (!srv.siteBuilt) return t.skip("site not built");
  const css = await (await fetch(`${srv.base}/design/theme.css`)).text();
  assert.ok(css.includes(`--color-primary-hover: ${tokens.color.light["primary-hover"].$value};`));
  assert.ok(css.includes(`--color-primary-hover: ${tokens.color.dark["primary-hover"].$value};`));
  assert.ok(css.includes("--color-primary-hover-contrast:"));
});
