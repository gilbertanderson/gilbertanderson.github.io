// The guest sign-up: consent before the camera, a selfie from a (fake) camera
// checked for exactly one clear face, matching against the event's photos,
// the message that would be sent, and deleting your data.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright");
const { startServer, openApp, galleryHash } = require("./helpers");

let srv, browser;
const SEED = path.join(__dirname, "../public/seed");
// Chromium plays this file as the webcam: Gilbert's opt-in selfie, resized to even dimensions.
const fakeCam = path.join(__dirname, "fixtures/selfie-540x960.mjpeg");

test.before(async () => {
  srv = await startServer();
  browser = await chromium.launch({
    ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}),
    args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", `--use-file-for-fake-video-capture=${fakeCam}`],
  });
});
test.after(async () => { await browser.close(); srv.server.close(); });

async function joinPage() {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce", permissions: ["camera"] });
  await ctx.addInitScript(() => {
    window.__cameraAsks = 0;
    const md = navigator.mediaDevices;
    if (md) { const orig = md.getUserMedia.bind(md); md.getUserMedia = c => { window.__cameraAsks++; return orig(c); }; }
  });
  return openApp(browser, srv.base, { ctx, hash: "#/join/ev-moonlight" });
}

test("signing up: consent first, then a camera selfie, then a private gallery of the photos you're in", async () => {
  const page = await joinPage();
  await page.getByRole("heading", { name: "Get your photos from Moonlight Market." }).waitFor();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByText("Check the box to continue. Nothing is matched without your OK.").waitFor();
  assert.equal(await page.evaluate(() => window.__cameraAsks), 0, "no camera before consent");
  await page.getByLabel("I agree to have my face matched in this event's photos.").check();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("heading", { name: "Take a selfie." }).waitFor();
  assert.equal(await page.evaluate(() => window.__cameraAsks), 0, "camera only when asked");
  await page.getByRole("button", { name: "Turn on camera" }).click();
  await page.waitForFunction(() => document.querySelector("video")?.videoWidth > 0);
  assert.equal(await page.evaluate(() => window.__cameraAsks), 1);
  await page.getByRole("button", { name: "Take selfie" }).click();
  await page.getByRole("heading", { name: "Where should your link go?" }).waitFor({ timeout: 120000 });
  assert.equal(await page.evaluate(() => document.querySelector("video")), null, "camera turned off after the selfie");

  await page.getByRole("button", { name: "Get my gallery" }).click();
  await page.getByText("Add your name, so the photographer knows who the gallery is for.").waitFor();
  await page.getByText("Add an email address or a phone number.").waitFor();
  await page.getByLabel("Your name").fill("Ana Test");
  await page.getByLabel("Email or phone").fill("ana@example.com");
  await page.getByRole("button", { name: "Get my gallery" }).click();
  await page.getByRole("heading", { name: "You're in, Ana." }).waitFor();
  const msg = await page.locator(".outbox-msg").innerText();
  assert.match(msg, /Your photos from Moonlight Market are ready/);
  assert.match(msg, /#\/g\/ev-moonlight\/[0-9a-f]{40}/);
  await page.getByText("The email we'd send to ana@example.com").waitFor();

  // The camera saw Gilbert's face, so Ana's gallery holds the photos he matches in.
  await page.getByRole("link", { name: "Open my gallery" }).click();
  await page.getByRole("heading", { name: "Ana, here are your photos." }).waitFor();
  // The camera shows Gilbert's face, and so does the demo's Gilbert guest. A face goes to only one
  // guest, the closer one, so Ana gets some of his photos and he keeps the rest. Hers must all be real photos.
  await page.waitForFunction(() => /You're in \d+ photos?\./.test(document.querySelector(".g-lede")?.textContent || ""), null, { timeout: 180000 });
  const alts = await page.locator("section[aria-labelledby=mine-title] .g-grid button").evaluateAll(b => b.length);
  assert.ok(alts >= 1, "at least one photo matched from the camera selfie");

  const href = await page.evaluate(() => location.hash);
  await page.getByRole("button", { name: "Delete my selfie and gallery" }).click();
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await page.getByRole("heading", { name: "Photos that find the people in them." }).waitFor();
  await page.goto(srv.base + href);
  await page.getByRole("heading", { name: "This gallery link doesn't work." }).waitFor();
  assert.deepEqual(page.errors, []);
  await page.context().close();
});

test("a photo with no face is turned away with advice", async () => {
  const page = await joinPage();
  await page.getByLabel("I agree to have my face matched in this event's photos.").check();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.locator("input[type=file]").setInputFiles({ name: "night.jpg", mimeType: "image/jpeg", buffer: fs.readFileSync(path.join(SEED, "highlight-night.jpg")) });
  await page.getByText("No face found. Face the camera in good light, with nothing covering your face.").waitFor({ timeout: 120000 });
  await page.getByRole("heading", { name: "Take a selfie." }).waitFor();
  await page.context().close();
});

test("the studio shows a scannable sign-up QR code that opens the sign-up page", async () => {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await openApp(browser, srv.base, { ctx, hash: "#/studio?tab=guests" });
  await page.getByRole("img", { name: "QR code that opens the sign-up page for Moonlight Market" }).waitFor();
  await page.getByRole("link", { name: "Open the sign-up page" }).click();
  await page.getByRole("heading", { name: "Get your photos from Moonlight Market." }).waitFor();
  await ctx.close();
});

// The preview <video> only exists once React has re-rendered, so attaching the camera must not
// depend on a frame happening to come after that render. This fires that frame at once.
test("the camera preview starts even when a frame fires before the page redraws", async () => {
  const page = await joinPage();
  await page.evaluate(() => {
    const md = navigator.mediaDevices, open = md.getUserMedia.bind(md);
    md.getUserMedia = async (c) => {
      const stream = await open(c);
      const frame = window.requestAnimationFrame;
      window.requestAnimationFrame = (cb) => { window.requestAnimationFrame = frame; cb(performance.now()); return 0; };
      return stream;
    };
  });
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByLabel("I agree to have my face matched in this event's photos.").check();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: "Turn on camera" }).click();
  await page.waitForFunction(() => document.querySelector("video")?.videoWidth > 0, null, { timeout: 10000, polling: 100 });
  await page.context().close();
});
