// Section 508 / WCAG 2.2 A and AA checks with axe-core on every screen, on a
// phone and a desktop, plus what axe can't check: event colors in both gallery
// modes, keyboard use of tabs and the lightbox, field borders and reflow.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const { startServer, launch, openApp, photosReady, galleryHash } = require("./helpers");
const AXE = fs.readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");

let srv, browser;
test.before(async () => { srv = await startServer(); browser = await launch(); });
test.after(async () => { await browser.close(); srv.server.close(); });

const PHONE = { width: 390, height: 844 };
const DESKTOP = { width: 1280, height: 900 };

async function axe(page) {
  await page.waitForTimeout(300);
  if (!(await page.evaluate(() => !!window.axe))) await page.addScriptTag({ content: AXE });
  const { violations } = await page.evaluate(() => axe.run(document, {
    runOnly: { type: "tag", values: ["section508", "wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] },
  }));
  return violations.map(v => `${v.id}: ${v.help} → ${v.nodes.slice(0, 3).map(n => n.target.join(" ")).join(" | ")}`);
}

async function sweep(viewport, mode) {
  const problems = [];
  const page = await openApp(browser, srv.base, { viewport, bypassCSP: true });
  if (mode === "dark") {
    await page.goto(srv.base + "#/studio?tab=branding");
    await page.getByRole("radio", { name: "Dark" }).check();
    await page.getByRole("button", { name: "Save branding" }).click();
    await page.getByText("Branding saved").waitFor();
  }
  const check = async label => { await photosReady(page); for (const v of await axe(page)) problems.push(`${label}: ${v}`); };
  await page.goto(srv.base + "#/"); await page.getByRole("heading", { name: "Photos that find the people in them." }).waitFor(); await check("landing");
  for (const tab of ["", "?tab=guests", "?tab=branding"]) {
    await page.goto(srv.base + "#/studio" + tab); await page.getByRole("tablist").waitFor(); await check(`studio ${tab || "sheet"}`);
  }
  await page.goto(srv.base + "#/studio");
  await page.getByRole("button", { name: "Open frame 1", exact: true }).click(); await page.getByRole("dialog").waitFor(); await check("studio lightbox");
  await page.keyboard.press("Escape");
  const href = await galleryHash(page, srv.base, "Maya Reyes");
  await page.goto(srv.base + href); await page.getByRole("heading", { name: /here are your photos/ }).waitFor(); await check(`gallery ${mode}`);
  await page.locator(".g-grid button").first().click(); await page.getByRole("dialog").waitFor();
  await page.getByRole("button", { name: "Show where I am" }).click(); await check(`gallery lightbox ${mode}`);
  await page.keyboard.press("Escape");
  await page.goto(srv.base + "#/join/ev-moonlight"); await page.getByRole("heading", { name: /Get your photos from/ }).waitFor(); await check(`sign-up ${mode}`);
  await page.getByRole("button", { name: "Continue" }).click(); await page.getByText("Check the box to continue.", { exact: false }).waitFor(); await check(`sign-up error ${mode}`);
  await page.getByRole("checkbox").check(); await page.getByRole("button", { name: "Continue" }).click(); await page.getByRole("heading", { name: "Take a selfie." }).waitFor(); await check(`selfie step ${mode}`);
  await page.goto(srv.base + "#/g/ev-moonlight/nope"); await page.getByRole("heading", { name: "This gallery link doesn't work." }).waitFor(); await check("bad link");
  assert.deepEqual(page.errors, []);
  await page.context().close();
  return problems;
}

for (const [name, vp] of [["phone", PHONE], ["desktop", DESKTOP]]) {
  for (const mode of ["light", "dark"]) {
    test(`axe: no violations on any screen, ${name}, ${mode} galleries`, async () => {
      assert.deepEqual(await sweep(vp, mode), []);
    });
  }
}

const RATIO = `(() => {
  const lum = h => { const c = h.replace('#','').match(/../g).map(x => parseInt(x,16)/255).map(v => v <= .03928 ? v/12.92 : ((v+.055)/1.055)**2.4); return .2126*c[0]+.7152*c[1]+.0722*c[2]; };
  return (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + .05) / (y + .05); };
})()`;

test("any event color keeps gallery text at AA in light and dark galleries", async () => {
  const page = await openApp(browser, srv.base, { hash: "#/studio?tab=branding", bypassCSP: true });
  const accents = ["#2F6F63", "#C9A45C", "#E3C99A", "#8C1D25", "#FFFF00", "#00FFFF", "#808080", "#000000", "#FFFFFF", "#6A3E9B", "#FF6B00"];
  const failures = [];
  for (const mode of ["Light", "Dark"]) {
    await page.getByRole("radio", { name: mode }).check();
    for (const a of accents) {
      await page.getByLabel("Event color", { exact: true }).fill(a);
      await page.waitForTimeout(320);
      const bad = await page.evaluate(`(() => {
        const ratio = ${RATIO};
        const s = getComputedStyle(document.querySelector('.gallery-sample'));
        const v = n => s.getPropertyValue(n).trim();
        const checks = [['--g-accent','--g-ground'],['--g-accent','--g-surface'],['--g-on-fill','--g-fill'],['--g-ink','--g-ground'],['--g-muted','--g-ground'],['--g-muted','--g-surface']];
        return checks.filter(([x, y]) => ratio(v(x), v(y)) < 4.5).map(([x, y]) => x + ' on ' + y + ' ' + ratio(v(x), v(y)).toFixed(2));
      })()`);
      for (const b of bad) failures.push(`${mode} / ${a}: ${b}`);
    }
  }
  assert.deepEqual(failures, []);
  await page.context().close();
});

test("studio tabs work with the arrow keys", async () => {
  const page = await openApp(browser, srv.base, { hash: "#/studio" });
  await page.getByRole("tab", { name: "Contact sheet" }).focus();
  const selected = name => page.locator("[role=tab][aria-selected=true]", { hasText: name }).waitFor();
  await page.keyboard.press("ArrowRight");
  await selected("Guests");
  assert.equal(await page.evaluate(() => document.activeElement.textContent), "Guests");
  await page.keyboard.press("End");
  await selected("Branding");
  await page.keyboard.press("ArrowRight");
  await selected("Contact sheet");
  await page.getByRole("tabpanel", { name: "Contact sheet" }).waitFor();
  await page.context().close();
});

test("skip link, lightbox focus trap and Escape returning focus", async () => {
  const page = await openApp(browser, srv.base, { hash: "#/studio" });
  await page.keyboard.press("Tab");
  assert.equal(await page.evaluate(() => document.activeElement.textContent), "Skip to content");
  await page.keyboard.press("Enter");
  assert.equal(await page.evaluate(() => document.activeElement.id), "main");
  const opener = page.getByRole("button", { name: "Open frame 5", exact: true });
  await opener.focus();
  await page.keyboard.press("Enter");
  await page.getByRole("dialog", { name: "Frame 5" }).waitFor();
  for (let i = 0; i < 10; i++) {
    await page.keyboard.press("Tab");
    assert.ok(await page.evaluate(() => !!document.activeElement.closest("[role=dialog]")), "focus stays in the lightbox");
  }
  assert.equal(await page.evaluate(() => document.getElementById("root").hasAttribute("inert")), true, "the page behind is inert");
  await page.keyboard.press("Escape");
  await page.getByRole("dialog").waitFor({ state: "detached" });
  assert.equal(await page.evaluate(() => document.activeElement.getAttribute("aria-label")), "Open frame 5");
  await page.context().close();
});

test("form fields: borders reach 3:1 and keyboard focus shows a 2px ring", async () => {
  const page = await openApp(browser, srv.base, { hash: "#/studio?tab=branding", bypassCSP: true });
  const field = page.getByLabel("Event name", { exact: true });
  const r = await page.evaluate(`(() => {
    const ratio = ${RATIO};
    const hex = rgb => '#' + rgb.match(/\\d+/g).slice(0, 3).map(n => Number(n).toString(16).padStart(2, '0')).join('');
    const el = document.querySelector('#ev-name');
    return ratio(hex(getComputedStyle(el).borderTopColor), hex(getComputedStyle(el).backgroundColor));
  })()`);
  assert.ok(r >= 3, `border vs field ${r.toFixed(2)}`);
  await field.focus();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Shift+Tab");
  const ring = await page.evaluate(() => { const s = getComputedStyle(document.activeElement); return [document.activeElement.id, s.outlineStyle, parseFloat(s.outlineWidth)]; });
  assert.deepEqual(ring.slice(0, 2), ["ev-name", "solid"]);
  assert.ok(ring[2] >= 2);
  await page.context().close();
});

test("every screen reflows at 320px wide with no sideways scrolling", async () => {
  const page = await openApp(browser, srv.base, { viewport: { width: 320, height: 640 } });
  const href = await galleryHash(page, srv.base, "Theo Grant");
  const wide = [];
  for (const hash of ["#/", "#/studio", "#/studio?tab=guests", "#/studio?tab=branding", href, "#/join/ev-moonlight", "#/g/x/y"]) {
    await page.goto(srv.base + hash);
    await page.waitForTimeout(400);
    const w = await page.evaluate(() => document.documentElement.scrollWidth);
    if (w > 321) wide.push(`${hash}: ${w}px`);
  }
  assert.deepEqual(wide, []);
  await page.context().close();
});
