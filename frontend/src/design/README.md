# Design system

**Storybook is the source of truth.** It shows the tokens and the real components the site ships, and it's published at [gilbertanderson.com/storybook/](https://gilbertanderson.com/storybook/).

- `tokens.json` holds every color (light and dark together), font, radius and size, in the W3C Design Tokens format. `tokens.ts` reads it, and `../theme.ts` builds the MUI theme from it. No color or font is typed anywhere else.
- Stories sit next to their components (`*.stories.tsx`), and the token pages are in `../stories/`.
- `../../storybook-tests/` runs Playwright against the built Storybook and the built site. It checks every story in light and dark for WCAG 2.1 AA and page errors, checks the components from a visitor's side (the Resume button stays ink, highlighted headline words take the accent, links are 44px tall), and checks that the live site's Resume button matches its story.

Change a token in `tokens.json`, and the site, Storybook and the tests all follow. Mirrors such as the Claude Design system and the design2code outputs are copies, so where they differ, this folder wins.

```bash
npm run storybook          # work on stories at localhost:6006
npx vite build && npm run build-storybook
cd storybook-tests && npm install && npm test
```
