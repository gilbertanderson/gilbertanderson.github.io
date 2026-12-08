# Design system

**Storybook is the source of truth.** It shows the tokens and the real components the site ships, and it's published at [gilbertanderson.com/storybook/](https://gilbertanderson.com/storybook/).

- `tokens.json` holds every color (light and dark together), font, radius and size, in the W3C Design Tokens format. `tokens.ts` reads it, and `../theme.ts` builds the MUI theme from it. No color or font is typed anywhere else.
- `tokens.json` also holds the **inverse band** (the dark contact and footer band, dark in both schemes), the **hues** (chapter and chart colors, decorative only), the status colors (`ok-*`, `bad-*`) and **motion** (one easing, a few durations).
- `../../public/design/tokens.css` is generated from it (`npm run tokens:css`; a test fails if it is stale) and served at gilbertanderson.com/design/tokens.css as `--ga-*` custom properties, for sites that are not React.
- `sites.ts` lists the sites on this system: gilbertanderson.com and the StrikeWorks page import the tokens directly; reignpropertyholdings.com mirrors them under its own CSS names, and the **Foundations/Sites** story shows that mapping. Reign's tests check its CSS against it.
- Stories sit next to their components (`*.stories.tsx`), and the token pages are in `../stories/`.
- `../../storybook-tests/` runs Playwright against the built Storybook and the built site. It checks every story in light and dark for WCAG 2.1 AA and page errors, checks the components from a visitor's side (the Resume button is ink at rest and accent blue on hover, highlighted headline words take the accent, links are 44px tall), and checks that the live site's Resume button matches its story.

Change a token in `tokens.json`, and the site, Storybook and the tests all follow. Mirrors such as the Claude Design system and the design2code outputs are copies, so where they differ, this folder wins.

```bash
npm run storybook          # work on stories at localhost:6006
npx vite build && npm run build-storybook
cd storybook-tests && npm install && npm test
```
