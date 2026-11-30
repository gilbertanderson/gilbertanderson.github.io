// End-to-end feature tests against the production build: profiles, clubs and
// memberships, ticketing, the photo feed, follows, messages and theming.
const test = require("node:test");
const assert = require("node:assert/strict");
const { startServer, launch, openApp, atHash, onboard, tab } = require("./helpers");

let srv, browser;
test.before(async () => { srv = await startServer(); browser = await launch(); });
test.after(async () => { await browser.close(); srv.server.close(); });

const go = async (page, hash) => { await page.goto(srv.base + "#" + hash); await page.waitForLoadState("domcontentloaded"); };

test("a guest makes a profile and it shows on their profile page", async () => {
  const page = await openApp(browser, srv.base);
  await onboard(page, { name: "Ada Lovelace" });
  await tab(page, "Profile");
  await page.getByRole("heading", { name: "Ada Lovelace" }).waitFor();
  await page.getByText("@adalovelace").waitFor();
  await page.getByRole("list", { name: "Interests" }).getByText("Supper clubs").waitFor();
  assert.deepEqual(page.errors, []);
  await page.context().close();
});

test("joining an open club issues a numbered member card", async () => {
  const page = await openApp(browser, srv.base);
  await onboard(page, { join: ["Lady Bird Run Club"] });
  await tab(page, "Profile");
  const card = page.getByRole("group", { name: /Lady Bird Run Club member card, No\. 0006/ });
  await card.waitFor();
  await page.context().close();
});

test("an application waits for the founder, then a welcome message arrives", async () => {
  const page = await openApp(browser, srv.base);
  await onboard(page);
  await go(page, "/clubs/club-gilded-lift");
  await page.getByRole("button", { name: "Apply to join" }).click();
  await page.getByLabel(/best evening/).fill("A rooftop New Year's Eve in a borrowed tux.");
  await page.getByRole("button", { name: "Send application" }).click();
  await page.getByText("Application under review").waitFor();
  await page.getByRole("button", { name: "Your member card" }).waitFor({ timeout: 15000 });
  await go(page, "/messages");
  await page.getByText(/Welcome to The Gilded Lift/).waitFor({ timeout: 10000 });
  await page.context().close();
});

test("buying general admission tickets goes through checkout to a QR ticket", async () => {
  const page = await openApp(browser, srv.base);
  await onboard(page);
  await go(page, "/events/e-champagne-jazz");
  // Not a member, so the member ticket is unavailable.
  assert.equal(await page.getByRole("radio", { name: /^Member/ }).isDisabled(), true);
  await page.locator("label.ticket-type", { hasText: "General admission" }).click();
  await page.getByRole("button", { name: "One more ticket" }).click();
  await page.getByRole("button", { name: "Get tickets, $70" }).click();
  const dialog = page.getByRole("dialog", { name: "Checkout" });
  await dialog.getByText(/holding 2 tickets/).waitFor();
  await dialog.getByRole("button", { name: "Pay $70" }).click();
  await atHash(page, "tickets/e-champagne-jazz");
  const qr = page.getByRole("img", { name: /^Door code / });
  await qr.waitFor();
  const code = (await qr.getAttribute("aria-label")).replace("Door code ", "");
  assert.match(code, /^GL-[2-9A-HJKMNP-Z]{4}-[2-9A-HJKMNP-Z]{4}$/);
  await page.getByText(code, { exact: true }).waitFor();
  await page.getByText("General admission × 2").waitFor();
  await tab(page, "Tickets");
  await page.getByRole("link", { name: /Champagne & Jazz/ }).waitFor();
  await page.context().close();
});

test("members-only events turn non-members away", async () => {
  const page = await openApp(browser, srv.base);
  await onboard(page);
  await go(page, "/events/e-supper-14");
  await page.getByText(/Tickets are for members of Oxblood Supper Society/).waitFor();
  assert.equal(await page.getByRole("button", { name: /Get tickets|Reserve/ }).count(), 0);
  await page.context().close();
});

test("a sold-out party goes to the waitlist, a single seat gets the last place", async () => {
  const page = await openApp(browser, srv.base);
  await onboard(page);
  await go(page, "/clubs/club-oxblood-supper");
  await page.getByRole("button", { name: "Apply to join" }).click();
  await page.locator("label.tier-option", { hasText: "Seat holder" }).click();
  await page.getByLabel(/table of twelve/).fill("A tarte tatin and a bottle of cider.");
  await page.getByRole("button", { name: "Send application" }).click();
  await page.getByRole("button", { name: "Your member card" }).waitFor({ timeout: 15000 });
  await go(page, "/events/e-supper-14");
  await page.getByText("11 of 12 places taken").waitFor();
  await page.getByRole("button", { name: "One more ticket" }).click();
  await page.getByRole("button", { name: "Join the waitlist" }).click();
  await page.getByText(/You’re No\. 1 on the waitlist/).waitFor();
  // Release, then take the single seat.
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Release tickets" }).click();
  await page.getByRole("button", { name: "Get tickets, $120" }).waitFor();
  await page.getByRole("button", { name: "Get tickets, $120" }).click();
  await page.getByRole("dialog", { name: "Checkout" }).getByRole("button", { name: "Pay $120" }).click();
  await atHash(page, "tickets/e-supper-14");
  await page.getByRole("img", { name: /^Door code OS-/ }).waitFor();
  await go(page, "/events/e-supper-14");
  await page.getByText("12 of 12 places taken").waitFor();
  await page.context().close();
});

test("a text post goes to your profile and home feed, and can be liked", async () => {
  const page = await openApp(browser, srv.base);
  await onboard(page);
  await tab(page, "Post");
  await page.getByLabel("What’s happening?").fill("Pressed my tux for Friday.");
  await page.getByRole("button", { name: "Share" }).click();
  await atHash(page, "posts/");
  await page.getByText("Pressed my tux for Friday.").first().waitFor();
  await page.getByRole("button", { name: "Like" }).click();
  await page.getByText("1 like").waitFor();
  await tab(page, "Profile");
  await page.getByRole("link", { name: /Post: Pressed my tux/ }).waitFor();
  await tab(page, "Home");
  await page.getByText("Pressed my tux for Friday.").first().waitFor();
  await page.context().close();
});

test("commenting on a member's photo gets a reply from them", async () => {
  const page = await openApp(browser, srv.base);
  await onboard(page);
  await go(page, "/posts/p-me-1");
  await page.getByLabel("Add a comment").fill("This is the most elegant elevator in Texas.");
  await page.getByRole("button", { name: "Post", exact: true }).click();
  await page.getByText("This is the most elegant elevator in Texas.").waitFor();
  await page.locator(".comment", { hasText: "Simone Okafor" }).last().waitFor();
  await page.waitForFunction(() => document.querySelectorAll(".comment").length >= 4, null, { timeout: 10000 });
  await page.context().close();
});

test("following a member updates counts and they follow back", async () => {
  const page = await openApp(browser, srv.base);
  await onboard(page);
  await go(page, "/people/u-elena");
  const followers = page.getByRole("button", { name: /Followers/ });
  const before = Number((await followers.innerText()).match(/\d+/)[0]);
  await page.getByRole("button", { name: "Follow", exact: true }).click();
  await page.getByRole("button", { name: "Following" }).waitFor();
  await page.waitForFunction((n) => /\d+/.test(document.body.innerText) && [...document.querySelectorAll(".ig-stats button b")][0]?.textContent === String(n), before + 1);
  await page.getByText("Follows you").waitFor({ timeout: 10000 });
  await page.context().close();
});

test("messages to a member get an answer", async () => {
  const page = await openApp(browser, srv.base);
  await onboard(page);
  await go(page, "/people/u-theo");
  await page.getByRole("button", { name: "Message" }).click();
  await atHash(page, "messages/");
  await page.getByLabel("Message").fill("What should I wear to Supper No. 14?");
  await page.getByRole("button", { name: "Send" }).click();
  await page.locator(".bubble.theirs").first().waitFor({ timeout: 10000 });
  await page.context().close();
});

test("founding a club with custom colors, then hosting a ticketed event", async () => {
  const page = await openApp(browser, srv.base);
  await onboard(page);
  await go(page, "/clubs/new");
  await page.getByLabel("Club name").fill("Velvet Rope Society");
  await page.locator("label.swatch", { has: page.getByRole("radio", { name: "#4B2A6B" }) }).first().click();
  await page.getByLabel("Tagline").fill("Cocktails, coats and a long guest list.");
  await page.getByRole("button", { name: "Open the club" }).click();
  await atHash(page, "clubs/");
  await page.getByRole("heading", { name: "Velvet Rope Society" }).waitFor();
  await page.getByRole("img", { name: "Velvet Rope Society seal" }).waitFor();
  await page.getByRole("tab", { name: "Events" }).click();
  await page.getByRole("link", { name: "Host an event" }).click();
  await page.getByLabel("Title").fill("Opening Night");
  await page.getByLabel("Venue").fill("The Roosevelt Room");
  await page.getByRole("button", { name: "Send invitations" }).click();
  await atHash(page, "events/");
  await page.getByRole("heading", { name: "Opening Night" }).waitFor();
  await page.getByText("You have 1 ticket.", { exact: false }).waitFor();
  await go(page, "/discover");
  // As founder you're a member, so the card offers the member price.
  await page.getByRole("link", { name: /Opening Night.*Free with your membership/s }).waitFor();
  await page.context().close();
});

test("the chosen theme and accent repaint the app and survive a reload", async () => {
  const page = await openApp(browser, srv.base);
  await onboard(page);
  await go(page, "/settings/appearance");
  await page.locator("label.theme-option", { hasText: "Invitation" }).click();
  await page.locator("label.swatch", { has: page.getByRole("radio", { name: "Accent #1F6B4F" }) }).click();
  await page.getByRole("radio", { name: "Larger" }).click();
  await page.waitForFunction(() => getComputedStyle(document.documentElement).fontSize === "20px");
  const read = () => page.evaluate(() => ({ theme: document.documentElement.dataset.theme, ground: getComputedStyle(document.documentElement).getPropertyValue("--ground").trim(), fs: getComputedStyle(document.documentElement).fontSize }));
  const a = await read();
  assert.equal(a.theme, "invitation");
  assert.equal(a.ground, "#F4EFE5");
  assert.equal(a.fs, "20px");
  await page.reload();
  // The theme attribute is set by script, which can run before the stylesheet applies; wait for both.
  await page.waitForFunction(() => document.documentElement.dataset.theme === "invitation" && getComputedStyle(document.documentElement).fontSize === "20px");
  assert.deepEqual(await read(), a);
  await page.context().close();
});
