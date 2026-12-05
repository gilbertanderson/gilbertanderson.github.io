// Section 508 / WCAG 2.2 A and AA checks with axe-core on every screen, in
// every theme, plus contrast checks axe can't do: every theme × accent color,
// club colors, form-field borders and keyboard behavior.
const test = require("node:test");
const { describe } = test;
const assert = require("node:assert/strict");
const fs = require("node:fs");
const { startServer, launch, openApp, atHash, onboard } = require("./helpers");
const AXE = fs.readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");

let srv, browser;
test.before(async () => { srv = await startServer(); browser = await launch(); });
test.after(async () => { await browser.close(); srv.server.close(); });

const THEMES = ["black-tie", "invitation", "night-game", "riviera", "billiard-room", "high-contrast"];
const PHONE = { width: 390, height: 844 };
const DESKTOP = { width: 1280, height: 900 };

async function axe(page) {
  await page.waitForTimeout(350); // let toasts and transitions settle
  if (!(await page.evaluate(() => !!window.axe))) await page.addScriptTag({ content: AXE });
  const { violations } = await page.evaluate(() => axe.run(document, {
    runOnly: { type: "tag", values: ["section508", "wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] },
  }));
  return violations.map(v => `${v.id}: ${v.help} → ${v.nodes.slice(0, 3).map(n => n.target.join(" ")).join(" | ")}`);
}

const SCREENS = [
  "/home", "/discover", "/discover?tab=clubs", "/discover?tab=photos", "/tickets", "/create", "/profile", "/profile/edit",
  "/settings/appearance", "/messages", "/events/e-winter-gala", "/events/e-champagne-jazz", "/clubs/club-gilded-lift",
  "/clubs/club-lady-bird-run?tab=members", "/clubs/club-lady-bird-run?tab=about", "/clubs/club-lady-bird-run?tab=events",
  "/posts/p-me-1", "/people/u-simone", "/clubs/new",
];

async function sweep(theme, viewport) {
  const problems = [];
  const page = await openApp(browser, srv.base, { viewport, theme, bypassCSP: true });
  for (const v of await axe(page)) problems.push(`sign in: ${v}`);
  await page.getByRole("button", { name: "Try it as a guest" }).click();
  await atHash(page, "welcome");
  for (const v of await axe(page)) problems.push(`onboarding: ${v}`);
  await page.context().close();

  const app = await openApp(browser, srv.base, { viewport, theme, bypassCSP: true });
  await onboard(app, { join: ["Lady Bird Run Club"] });
  for (const hash of SCREENS) {
    await app.goto(srv.base + "#" + hash);
    await app.waitForTimeout(500);
    for (const v of await axe(app)) problems.push(`${hash}: ${v}`);
  }
  // Sheets and the ticket
  await app.goto(srv.base + "#/clubs/club-oxblood-supper");
  await app.getByRole("button", { name: "Apply to join" }).click();
  for (const v of await axe(app)) problems.push(`join sheet: ${v}`);
  await app.keyboard.press("Escape");
  await app.goto(srv.base + "#/events/e-long-run");
  await app.getByRole("button", { name: /Reserve a free ticket/ }).click();
  await atHash(app, "tickets/");
  for (const v of await axe(app)) problems.push(`ticket: ${v}`);
  await app.goto(srv.base + "#/events/e-champagne-jazz");
  await app.getByRole("button", { name: /Get tickets/ }).click();
  for (const v of await axe(app)) problems.push(`checkout sheet: ${v}`);
  await app.keyboard.press("Escape");
  await app.goto(srv.base + "#/messages");
  await app.locator(".thread-row").first().click();
  await atHash(app, "messages/");
  for (const v of await axe(app)) problems.push(`chat: ${v}`);
  assert.deepEqual(app.errors, [], `${theme} page errors`);
  await app.context().close();
  return problems;
}

// Each sweep takes about 20 seconds and has its own browser contexts, so several run at once.
describe("axe sweeps", { concurrency: 3 }, () => {
  for (const theme of THEMES) {
    test(`axe: no violations on any screen, ${theme}, phone`, async () => {
      assert.deepEqual(await sweep(theme, PHONE), []);
    });
  }
  for (const theme of ["black-tie", "invitation"]) {
    test(`axe: no violations on any screen, ${theme}, desktop`, async () => {
      assert.deepEqual(await sweep(theme, DESKTOP), []);
    });
  }
});

// Contrast math in the page, same formula as WCAG.
const RATIO = `(() => {
  const lum = h => { const c = h.replace('#','').match(/../g).map(x => parseInt(x,16)/255).map(v => v <= .03928 ? v/12.92 : ((v+.055)/1.055)**2.4); return .2126*c[0]+.7152*c[1]+.0722*c[2]; };
  return (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + .05) / (y + .05); };
})()`;

test("every theme × accent color keeps text at AA and field borders at 3:1", async () => {
  const page = await openApp(browser, srv.base, { bypassCSP: true });
  await page.getByRole("button", { name: "Try it as a guest" }).waitFor();
  const accents = [null, "#C9A45C", "#E3C99A", "#8C1D25", "#C23A3F", "#1F6B4F", "#2D4E9B", "#6A3E9B", "#C26A7A", "#FFFF00", "#00FFFF", "#808080", "#000000", "#FFFFFF"];
  const failures = [];
  for (const themeId of THEMES) {
    for (const accent of accents) {
      await page.evaluate(([t, a]) => localStorage.setItem("theclub_appearance_v1", JSON.stringify({ themeId: t, accent: a })), [themeId, accent]);
      await page.reload();
      await page.waitForFunction(t => document.documentElement.dataset.theme === t, themeId);
      const bad = await page.evaluate(`(() => {
        const ratio = ${RATIO};
        const v = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
        const bgs = ['--ground', '--surface', '--surface-2'];
        const checks = [
          ...bgs.map(b => ['--ink', b, 4.5]), ...bgs.map(b => ['--ink-muted', b, 4.5]),
          ['--primary', '--ground', 4.5], ['--primary', '--surface', 4.5], ['--on-primary', '--primary-fill', 4.5],
          ['--accent-text', '--ground', 4.5], ['--danger', '--surface', 4.5], ['--success', '--surface', 4.5], ['--warning', '--surface', 4.5],
          ['--field-line', '--field', 3], ['--paper-ink', '--paper', 4.5], ['--paper-muted', '--paper', 4.5],
        ];
        return checks.filter(([a, b, min]) => ratio(v(a), v(b)) < min).map(([a, b, min]) => a + ' on ' + b + ' ' + ratio(v(a), v(b)).toFixed(2));
      })()`);
      for (const b of bad) failures.push(`${themeId} / ${accent ?? "auto"}: ${b}`);
    }
  }
  assert.deepEqual(failures, []);
  await page.context().close();
});

test("every club's own colors stay readable in every theme", async () => {
  const failures = [];
  for (const theme of THEMES) {
    const page = await openApp(browser, srv.base, { theme, bypassCSP: true });
    await onboard(page);
    for (const club of ["club-gilded-lift", "club-oxblood-supper", "club-lady-bird-run", "club-second-chapter", "club-rook-pawn", "club-velvet-room", "club-front-end-atx", "club-barton-swim"]) {
      await page.goto(srv.base + "#/clubs/" + club);
      await page.getByRole("tab", { name: "About" }).waitFor();
      const bad = await page.evaluate(`(() => {
        const ratio = ${RATIO};
        const root = document.querySelector('.club-hero').parentElement;
        const v = n => getComputedStyle(root).getPropertyValue(n).trim();
        const out = [];
        if (ratio(v('--primary'), v('--ground')) < 4.5) out.push('primary ' + ratio(v('--primary'), v('--ground')).toFixed(2));
        if (ratio(v('--on-primary'), v('--primary-fill')) < 4.5) out.push('button text ' + ratio(v('--on-primary'), v('--primary-fill')).toFixed(2));
        return out;
      })()`);
      for (const b of bad) failures.push(`${theme} / ${club}: ${b}`);
    }
    await page.context().close();
  }
  assert.deepEqual(failures, []);
});

test("skip link, sheet focus trap and Escape return focus where it was", async () => {
  const page = await openApp(browser, srv.base);
  await onboard(page);
  await page.keyboard.press("Tab");
  assert.equal(await page.evaluate(() => document.activeElement.textContent), "Skip to content");
  await page.keyboard.press("Enter");
  assert.equal(await page.evaluate(() => document.activeElement.id), "main");

  await page.goto(srv.base + "#/clubs/club-velvet-room");
  const opener = page.getByRole("button", { name: "Apply to join" });
  await opener.focus();
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog", { name: "Apply to The Velvet Room" });
  await dialog.waitFor();
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press("Tab");
    assert.ok(await page.evaluate(() => !!document.activeElement.closest("[role=dialog]")), "focus stays in the sheet");
  }
  await page.keyboard.press("Escape");
  await dialog.waitFor({ state: "detached" });
  assert.equal(await page.evaluate(() => document.activeElement.textContent), "Apply to join");
  await page.context().close();
});

test("form fields: borders reach 3:1 and keyboard focus shows a 2px ring", async () => {
  const page = await openApp(browser, srv.base, { bypassCSP: true });
  const field = page.locator("input.input").first();
  await field.waitFor();
  const r = await page.evaluate(`(() => {
    const ratio = ${RATIO};
    const hex = rgb => '#' + rgb.match(/\\d+/g).slice(0, 3).map(n => Number(n).toString(16).padStart(2, '0')).join('');
    const el = document.querySelector('input.input');
    return ratio(hex(getComputedStyle(el).borderTopColor), hex(getComputedStyle(el).backgroundColor));
  })()`);
  assert.ok(r >= 3, `border vs field ${r.toFixed(2)}`);
  await field.focus();
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Tab");
  const ring = await page.evaluate(() => { const s = getComputedStyle(document.activeElement); return [document.activeElement.tagName, s.outlineStyle, parseFloat(s.outlineWidth)]; });
  assert.deepEqual(ring.slice(0, 2), ["INPUT", "solid"]);
  assert.ok(ring[2] >= 2);
  await page.context().close();
});

test("larger text keeps every screen free of sideways scrolling on a phone", async () => {
  const page = await openApp(browser, srv.base);
  await page.addInitScript(() => localStorage.setItem("theclub_appearance_v1", JSON.stringify({ themeId: "black-tie", textSize: "larger" })));
  await page.reload();
  await onboard(page);
  const wide = [];
  for (const hash of SCREENS) {
    await page.goto(srv.base + "#" + hash);
    await page.waitForTimeout(400);
    const w = await page.evaluate(() => document.documentElement.scrollWidth);
    if (w > 392) wide.push(`${hash}: ${w}px`);
  }
  assert.deepEqual(wide, []);
  await page.context().close();
});
