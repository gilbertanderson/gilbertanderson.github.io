// Every story, in light and dark: it renders, throws nothing and passes WCAG 2.1 AA (axe).
const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const { startServer, stories, openStory, axe } = require("./helpers");

let srv, browser;
before(async () => { srv = await startServer(); browser = await chromium.launch(); });
after(async () => { await browser?.close(); srv?.server.close(); });

for (const story of stories()) {
  for (const mode of ["light", "dark"]) {
    test(`${story.title} / ${story.name} (${mode}): renders cleanly and passes WCAG 2.1 AA`, async () => {
      const page = await openStory(browser, srv.sb, story.id, mode);
      try {
        assert.deepEqual(await axe(page), [], "axe violations");
        assert.deepEqual(page.errors, [], "page errors");
      } finally { await page.context().close(); }
    });
  }
}
