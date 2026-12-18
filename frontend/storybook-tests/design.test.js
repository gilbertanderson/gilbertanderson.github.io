// The design, checked from a visitor's side: what they see and what happens when they use it.
const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const { startServer, openStory, rgb, tokens, settle } = require("./helpers");

let srv, browser;
before(async () => { srv = await startServer(); browser = await chromium.launch(); });
after(async () => { await browser?.close(); srv?.server.close(); });

const bg = (loc) => loc.evaluate((el) => getComputedStyle(el).backgroundColor);
const color = (loc) => loc.evaluate((el) => getComputedStyle(el).color);

for (const mode of ["light", "dark"]) {
  const t = tokens.color[mode];

  test(`Tokens (${mode}): every swatch shows the value in tokens.json`, async () => {
    const page = await openStory(browser, srv.sb, "foundations-tokens--colors", mode);
    try {
      for (const [name, tok] of Object.entries(t)) {
        const swatch = page.locator(`[data-token="${name}"] [data-swatch]`);
        assert.equal(await bg(swatch), rgb(tok.$value), `${name} swatch`);
        assert.ok((await page.locator(`[data-token="${name}"]`).innerText()).includes(tok.$value), `${name} label`);
      }
    } finally { await page.context().close(); }
  });

  test(`Resume button (${mode}): is solid ink at rest, turns accent blue on hover, and returns to ink when the pointer leaves (including while focused or the menu is open)`, async () => {
    const page = await openStory(browser, srv.sb, "components-resumemenu--button", mode);
    try {
      // includeHidden: while the menu is open, MUI marks the rest of the page aria-hidden (correct modal behavior).
      const button = page.getByRole("button", { name: "Resume", includeHidden: true });
      const ink = rgb(t.ink.$value);
      const accent = rgb(t.accent.$value);
      assert.equal(await bg(button), ink, "at rest");
      assert.equal(await color(button), rgb(t.bg.$value), "label color");
      const box = await button.boundingBox();
      assert.ok(box.height >= tokens.size.cta.$value.value, `height ${box.height}`);

      await button.hover();
      await settle(page);
      assert.equal(await bg(button), accent, "accent blue on hover");

      await button.click();
      const menu = page.getByRole("menu");
      await menu.waitFor();
      await settle(page);
      assert.equal(await button.getAttribute("aria-expanded"), "true");
      assert.deepEqual(await page.getByRole("menuitem").allInnerTexts().then((x) => x.map((s) => s.split("\n")[0])), ["PDF", "Word (.docx)"]);
      // Pointer is still over the button after click, so hover blue is expected while open.
      assert.equal(await bg(button), accent, "still blue while hovered with the menu open");

      await page.mouse.move(0, 0);
      await settle(page);
      assert.equal(await bg(button), ink, "back to ink when the pointer leaves, even with the menu open");

      await page.keyboard.press("Escape");
      await menu.waitFor({ state: "hidden" });
      await settle(page);
      assert.equal(await page.evaluate(() => document.activeElement?.textContent?.trim()), "Resume", "focus returns to the button");
      assert.equal(await bg(button), ink, "ink while focused after the menu closes");
    } finally { await page.context().close(); }
  });

  test(`Headline (${mode}): highlighted words take the accent, warm words take the yellow-orange`, async () => {
    const page = await openStory(browser, srv.sb, "components-headline--site", mode);
    try {
      const word = (w) => page.locator("#storybook-root span span", { hasText: new RegExp(`^${w}$`) }).first();
      await page.waitForTimeout(1200); // the words rise in; reduced motion skips most of it
      for (const w of ["design", "software"]) assert.equal(await color(word(w)), rgb(t.accent.$value), `"${w}"`);
      for (const w of ["build", "interfaces"]) assert.equal(await color(word(w)), rgb(t.warm.$value), `"${w}"`);
      for (const w of ["the", "behind"]) assert.equal(await color(word(w)), rgb(t.ink.$value), `"${w}"`);
      assert.equal(await page.getByRole("heading", { level: 1 }).innerText().then((s) => s.replace(/\s+/g, " ").trim()), "I design interfaces and build the software behind them.");
    } finally { await page.context().close(); }
  });

  test(`TextLink (${mode}): a 44px touch target, and external links open safely in a new tab`, async () => {
    const page = await openStory(browser, srv.sb, "components-textlink--external", mode);
    try {
      const link = page.getByRole("link", { name: /GitHub/ });
      assert.ok((await link.boundingBox()).height >= tokens.size.touch.$value.value);
      assert.equal(await link.getAttribute("target"), "_blank");
      assert.match(await link.getAttribute("rel"), /noreferrer/);
    } finally { await page.context().close(); }
  });
}

// Design rule (src/design/README.md, "Header and intro"): the theme toggle sits in the sticky header
// at every width, never only in the chapter menu, and there is no Skip intro button over the tunnel.
// PR 188 changed both; Gilbert reverted them. Motion is left on, since the old button only showed with it.
for (const width of [320, 375, 768, 1280]) {
  test(`Live site at ${width}px: theme toggle in the header, no Skip intro button`, async (t) => {
    if (!srv.siteBuilt) return t.skip("site not built");
    const ctx = await browser.newContext({ viewport: { width, height: 800 }, colorScheme: "light" });
    await ctx.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.fulfill({ status: 200, contentType: "text/css", body: "" }));
    const page = await ctx.newPage();
    try {
      await page.goto(`${srv.base}/`);
      const nav = page.getByRole("navigation", { name: "Main" });
      const toggle = nav.getByRole("button", { name: /Switch to (light|dark) mode/ });
      await toggle.waitFor({ state: "visible" });
      const box = await toggle.boundingBox();
      assert.ok(box.x >= 0 && box.x + box.width <= width, `toggle fits in the ${width}px bar`);
      assert.ok(box.width >= tokens.size.touch.$value.value, `toggle is ${box.width}px wide`);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, "no sideways scroll");
      await page.waitForTimeout(800);
      assert.equal(await page.getByText(/skip intro/i).count(), 0, "no Skip intro control");
      await page.getByRole("button", { name: /open the chapter menu/i }).click();
      const menu = page.locator('[aria-label="Chapters"]');
      await menu.getByRole("button", { name: /close the chapter menu/i }).waitFor();
      assert.equal(await menu.getByRole("button", { name: /Switch to (light|dark) mode/ }).count(), 0, "theme toggle is not moved into the menu");
    } finally { await ctx.close(); }
  });
}

// Fixed rule (AGENTS.md): the home page is the 3D site. PR 207 replaced it with the recruiter view
// without Gilbert asking and was reverted. The built home page must open on the tunnel intro hero.
test("The live site's home page opens on the 3D tunnel intro", async (t) => {
  if (!srv.siteBuilt) return t.skip("site not built");
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, colorScheme: "dark" });
  await ctx.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.fulfill({ status: 200, contentType: "text/css", body: "" }));
  const page = await ctx.newPage();
  try {
    await page.goto(`${srv.base}/`);
    const intro = page.locator("section#intro");
    await intro.waitFor({ state: "attached" });
    const box = await intro.boundingBox();
    assert.ok(box && box.y < 200 && box.height >= 900, `tunnel intro fills the top of the page (${JSON.stringify(box)})`);
    const first = await page.evaluate(() => {
      const intro = document.querySelector("section#intro"), top = document.querySelector("#top");
      return !!(intro && top && intro.compareDocumentPosition(top) & Node.DOCUMENT_POSITION_FOLLOWING);
    });
    assert.ok(first, "tunnel intro comes before the profile (#top)");
    assert.match(await intro.innerText(), /scroll to fly through|projects/i);
    assert.equal(await page.getByText("One-page summary").count(), 0, "recruiter view is not the home page");
  } finally { await ctx.close(); }
});

test("The 3D hero advances to Featured work after 10 seconds and keeps the header visible", async (t) => {
  if (!srv.siteBuilt) return t.skip("site not built");
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: "reduce", colorScheme: "dark" });
  await ctx.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.fulfill({ status: 200, contentType: "text/css", body: "" }));
  const page = await ctx.newPage();
  try {
    await page.goto(`${srv.base}/`);
    const nav = page.getByRole("navigation", { name: "Main" });
    const heading = page.locator("#featured h3");
    await heading.waitFor({ state: "attached" });
    assert.equal(await page.evaluate(() => window.scrollY), 0, "starts at the hero");

    await page.waitForTimeout(9_000);
    assert.equal(await page.evaluate(() => window.scrollY), 0, "does not advance before 10 seconds");
    await page.waitForFunction(() => window.scrollY > 0, null, { timeout: 2_500 });
    await page.waitForFunction(() => {
      const nav = document.querySelector('header nav[aria-label="Main"]');
      const heading = document.querySelector("#featured h3");
      if (!nav || !heading) return false;
      const navBox = nav.getBoundingClientRect();
      const headingBox = heading.getBoundingClientRect();
      return navBox.top >= 0 && navBox.bottom <= headingBox.top && headingBox.top < window.innerHeight;
    }, null, { timeout: 2_500 });
    assert.equal(await nav.isVisible(), true, "header navigation remains visible");
  } finally { await ctx.close(); }
});

test("The 3D hero does not auto-advance after the visitor starts scrolling", async (t) => {
  if (!srv.siteBuilt) return t.skip("site not built");
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: "reduce", colorScheme: "dark" });
  await ctx.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.fulfill({ status: 200, contentType: "text/css", body: "" }));
  const page = await ctx.newPage();
  try {
    await page.clock.install();
    await page.goto(`${srv.base}/`);
    await page.locator("#featured h3").waitFor({ state: "attached" });
    await page.clock.fastForward(9_000);
    await page.mouse.wheel(0, 250);
    await page.waitForFunction(() => window.scrollY > 0);
    await page.clock.fastForward(2_000);
    assert.ok(
      await page.locator("#featured h3").evaluate((el) => el.getBoundingClientRect().top > window.innerHeight),
      "manual scroll cancels the pending auto-advance",
    );
    assert.equal(await page.getByRole("navigation", { name: "Main" }).isVisible(), true, "header navigation remains visible");
  } finally { await ctx.close(); }
});

test("The live site's hero Resume control matches its link story", async (t) => {
  if (!srv.siteBuilt) return t.skip("site not built");
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: "reduce", colorScheme: "light" });
  await ctx.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.fulfill({ status: 200, contentType: "text/css", body: "" }));
  const page = await ctx.newPage();
  try {
    await page.goto(`${srv.base}/`);
    // Sticky nav owns the solid Resume CTA; the hero keeps a demoted link-style download among the outbound links.
    // Exact name: the sticky nav also has a Resume control ("Download resume") that would substring-match "Resume".
    const control = page.locator("#top").getByRole("button", { name: /^Resume$/ });
    await control.waitFor();
    const site = await control.evaluate((el) => { const s = getComputedStyle(el); return { bg: s.backgroundColor, fg: s.color, h: el.getBoundingClientRect().height, radius: s.borderRadius }; });
    const story = await openStory(browser, srv.sb, "components-resumemenu--link", "light");
    const sb = await story.getByRole("button", { name: "Resume" }).evaluate((el) => { const s = getComputedStyle(el); return { bg: s.backgroundColor, fg: s.color, h: el.getBoundingClientRect().height, radius: s.borderRadius }; });
    await story.context().close();
    assert.deepEqual(site, sb);
  } finally { await ctx.close(); }
});

for (const mode of ["light", "dark"]) {
  const tokensForMode = tokens.color[mode];
  test(`StrikeWorks Studio page (${mode}): renders, passes WCAG 2.1 AA and keeps its claims honest`, async (tt) => {
    if (!srv.siteBuilt) return tt.skip("site not built");
    const { axe } = require("./helpers");
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: "reduce", colorScheme: mode });
    await ctx.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.fulfill({ status: 200, contentType: "text/css", body: "" }));
    const page = await ctx.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    try {
      await page.goto(`${srv.base}/strikeworks/`);
      await page.getByRole("heading", { level: 1 }).waitFor();
      await settle(page);
      assert.equal(await page.evaluate(() => document.documentElement.getAttribute("data-mui-color-scheme")), mode);
      assert.deepEqual(await axe(page, "body"), [], "axe violations");
      assert.deepEqual(errors, [], "page errors");
      const cta = page.getByRole("link", { name: "Start a project" });
      assert.equal(await cta.getAttribute("href"), "https://gilbertanderson.com/#contact");
      assert.equal(await bg(cta), rgb(tokensForMode.ink.$value), "main call to action is solid ink");
      for (const id of ["capabilities", "how", "work", "contracting", "join", "faq", "about"]) assert.ok(await page.locator(`section#${id}`).count(), `section ${id}`);
      const text = (await page.locator("body").innerText()).toLowerCase();
      // A small shop must not overstate its size or its clearance.
      for (const phrase of ["team of experts", "our engineers are cleared", "facility clearance", "active ts/sci"]) assert.ok(!text.includes(phrase), `must not say "${phrase}"`);
      assert.ok(text.includes("ts/sci eligible"), "clearance worded as eligibility");
    } finally { await ctx.close(); }
  });
}

test("Inverse band and hues: every swatch shows the value in tokens.json", async () => {
  for (const [id, group, prefix] of [["foundations-tokens--inverse", tokens.color.inverse, "inverse."], ["foundations-tokens--hues", tokens.color.hue, "hue."]]) {
    const page = await openStory(browser, srv.sb, id, "light");
    try {
      for (const [name, tok] of Object.entries(group)) {
        const swatch = page.locator(`[data-token="${prefix}${name}"] [data-swatch]`);
        assert.equal(await bg(swatch), rgb(tok.$value), `${prefix}${name}`);
      }
    } finally { await page.context().close(); }
  }
});

for (const mode of ["light", "dark"]) {
  test(`ThemeToggle (${mode}): a 44px button that names the scheme it switches to, and switches`, async () => {
    const page = await openStory(browser, srv.sb, "components-themetoggle--toggle", mode);
    try {
      const other = mode === "light" ? "dark" : "light";
      const button = page.getByRole("button", { name: `Switch to ${other} mode` });
      const box = await button.boundingBox();
      assert.ok(box.width >= tokens.size.touch.$value.value && box.height >= tokens.size.touch.$value.value, `${box.width}x${box.height}`);
      await button.click();
      await page.waitForFunction((m) => document.documentElement.getAttribute("data-mui-color-scheme") === m, other);
      await page.getByRole("button", { name: `Switch to ${mode} mode` }).waitFor();
    } finally { await page.context().close(); }
  });

  // axe cannot see the canvas that paints the dark bands' solid color under their half see-through
  // fill, so it reads the band as grey. With the bands left solid (as they are before the canvas
  // paints), what axe measures is what a visitor sees.
  test(`Home page (${mode}): passes WCAG 2.1 AA with the dark bands solid`, async (tt) => {
    if (!srv.siteBuilt) return tt.skip("site not built");
    const { axe } = require("./helpers");
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: "reduce", colorScheme: mode });
    await ctx.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.fulfill({ status: 200, contentType: "text/css", body: "" }));
    const page = await ctx.newPage();
    try {
      await page.goto(`${srv.base}/`);
      await page.getByRole("heading", { level: 1 }).waitFor();
      await page.waitForTimeout(1500);
      await page.evaluate(() => document.documentElement.removeAttribute("data-blocks-bands"));
      await settle(page);
      assert.deepEqual(await axe(page, "body"), [], "axe violations");
    } finally { await ctx.close(); }
  });
}
