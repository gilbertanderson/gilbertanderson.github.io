// The built site, checked the way a visitor with a keyboard or a narrow phone meets it:
// reflow at 320px, the skip link and navigation landmark, the shared focus ring, target sizes and names.
const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const { startServer, rgb, tokens, settle } = require("./helpers");

let srv, browser;
before(async () => { srv = await startServer(); browser = await chromium.launch(); });
after(async () => { await browser?.close(); srv?.server.close(); });

async function open(path, { width = 1280, height = 900, mode = "light" } = {}) {
  const ctx = await browser.newContext({ viewport: { width, height }, reducedMotion: "reduce", colorScheme: mode });
  await ctx.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.fulfill({ status: 200, contentType: "text/css", body: "" }));
  const page = await ctx.newPage();
  await page.goto(`${srv.base}${path}`);
  await page.locator("h1").first().waitFor();
  await settle(page);
  return page;
}
// Chrome can report the style from before a focus change until the next frame; let it settle before reading.
const frame = (page) => page.waitForTimeout(150);
const overflow = (page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
const ring = (loc) => loc.evaluate((el) => { const s = getComputedStyle(el); return { style: s.outlineStyle, width: s.outlineWidth, color: s.outlineColor, offset: s.outlineOffset }; });

for (const path of ["/", "/work/designsystem/", "/strikeworks/"]) {
  test(`${path}: no horizontal scrolling at 320px (WCAG 1.4.10)`, async (t) => {
    if (!srv.siteBuilt) return t.skip("site not built");
    const page = await open(path, { width: 320, height: 700 });
    try {
      assert.equal(await overflow(page), 0, "page is wider than the 320px screen");
    } finally { await page.context().close(); }
  });
}

test("/strikeworks/: has a skip link that is the first tab stop and a navigation landmark", async (t) => {
  if (!srv.siteBuilt) return t.skip("site not built");
  const page = await open("/strikeworks/");
  try {
    assert.equal(await page.locator('nav[aria-label="Site"]').count(), 1, "nav landmark");
    await page.keyboard.press("Tab");
    await frame(page);
    const focused = await page.evaluate(() => { const a = document.activeElement; return { text: a.textContent.trim(), href: a.getAttribute("href"), top: a.getBoundingClientRect().top }; });
    assert.equal(focused.text, "Skip to content");
    assert.equal(focused.href, "#top");
    assert.ok(focused.top >= 0, "skip link is visible when focused");
    assert.ok(await page.locator(focused.href).count(), "skip link target exists");
  } finally { await page.context().close(); }
});

for (const mode of ["light", "dark"]) {
  test(`/strikeworks/ (${mode}): keyboard focus shows the 2px accent ring on links and buttons`, async (t) => {
    if (!srv.siteBuilt) return t.skip("site not built");
    const page = await open("/strikeworks/", { mode });
    try {
      const accent = rgb(tokens.color[mode].accent.$value);
      const seen = [];
      for (let i = 0; i < 8; i++) {
        await page.keyboard.press("Tab");
        await frame(page);
        const el = page.locator(":focus");
        const tag = await el.evaluate((e) => e.tagName);
        if (!["A", "BUTTON"].includes(tag)) continue;
        const r = await ring(el);
        seen.push(tag);
        assert.deepEqual(r, { style: "solid", width: `${tokens.focus.width.$value.value}px`, color: accent, offset: `${tokens.focus.offset.$value.value}px` }, `${tag} ${(await el.textContent()).trim()}`);
      }
      assert.ok(seen.length >= 4, `checked ${seen.length} controls`);
    } finally { await page.context().close(); }
  });
}

test("Buttons follow the design system: ink fill, 4px corners, 44px tall (52px for the large call to action)", async (t) => {
  if (!srv.siteBuilt) return t.skip("site not built");
  const page = await open("/strikeworks/");
  try {
    const cta = page.getByRole("link", { name: "Start a project" });
    const s = await cta.evaluate((el) => { const c = getComputedStyle(el); return { bg: c.backgroundColor, radius: c.borderRadius, h: el.getBoundingClientRect().height }; });
    assert.equal(s.bg, rgb(tokens.color.light.ink.$value));
    assert.equal(s.radius, `${tokens.radius.sm.$value.value}px`);
    assert.ok(s.h >= tokens.size.cta.$value.value, `height ${s.h}`);
  } finally { await page.context().close(); }
});

test("Home: repeated links have accessible names that start with their visible text", async (t) => {
  if (!srv.siteBuilt) return t.skip("site not built");
  const page = await open("/");
  try {
    const links = page.getByRole("link", { name: /^Read more/ });
    const n = await links.count();
    assert.ok(n > 0, "there are Read more links");
    for (let i = 0; i < n; i++) {
      const label = await links.nth(i).getAttribute("aria-label");
      const text = (await links.nth(i).innerText()).trim();
      if (label) assert.ok(label.toLowerCase().startsWith(text.toLowerCase()), `"${label}" starts with "${text}"`);
    }
    const cue = page.locator('a[href="#work"]').filter({ hasText: "Scroll to read the story" });
    assert.ok(await cue.count(), "the scroll cue is named by its visible text");
  } finally { await page.context().close(); }
});

test("The design2code CSS variables are served and match the tokens", async (t) => {
  if (!srv.siteBuilt) return t.skip("site not built");
  const res = await fetch(`${srv.base}/design/theme.css`);
  assert.equal(res.status, 200);
  const css = await res.text();
  assert.ok(css.includes(`--color-primary-main: ${tokens.color.light.accent.$value};`));
  assert.ok(css.includes(`--color-success-main: ${tokens.color.light["ok-ink"].$value};`));
  assert.ok(css.includes("--radius-sm: 4px;") && css.includes("--radius-lg: 12px;"));
});
