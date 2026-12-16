# Design system

**Storybook is the source of truth.** It shows the tokens and the real components the site ships, and it's published at [gilbertanderson.com/storybook/](https://gilbertanderson.com/storybook/).

- `tokens.json` holds every color (light and dark together), font, radius and size, in the W3C Design Tokens format. `tokens.ts` reads it, and `../theme.ts` builds the MUI theme from it. No color or font is typed anywhere else.
- `tokens.json` also holds the **inverse band** (the dark contact and footer band, dark in both schemes), the **hues** (chapter and chart colors, decorative only), the status colors (`ok-*`, `bad-*`) and **motion** (one easing, a few durations).
- **Primary action buttons** are solid ink at rest and turn the accent blue while the pointer is over them, on every site. The hover fill and its label are the tokens `primary-hover` and `primary-hover-ink` (light and dark); design2code writes them into the MUI palette (`primary.hover`, `primary.hoverContrast`) and into `public/design/theme.css` as `--color-primary-hover` and `--color-primary-hover-contrast`. The label on the hover fill is at least 4.5:1 in both schemes. See the **Foundations/Buttons** story.
- **Header and intro (fixed rules, set by Gilbert).** The theme toggle sits in the sticky header at every width, phones included, next to Resume and the menu button. It is never moved into the chapter menu or any other menu. There is no visible Skip intro button over the tunnel intro; the only skip control is the off-screen keyboard link, labelled "Skip to content". PR 188 changed both and was reverted in PR 195. If the phone header gets crowded, make room some other way. Tests enforce this: `src/App.test.tsx`, `src/v3/TunnelIntro.test.tsx` and the "Live site at …px" checks in `../../storybook-tests/design.test.js`.
- **Home page (fixed rule, set by Gilbert).** gilbertanderson.com/ is the 3D site: tunnel intro hero, 3D block background and guided tour (`src/main.tsx`). Other views, such as the recruiter view at /v4/, get their own path and never replace it. PR 207 did that without his asking and was reverted. Tests enforce this: `src/home.guard.test.ts` and "The live site's home page opens on the 3D tunnel intro" in `../../storybook-tests/design.test.js`.
- `../../public/design/tokens.css` is generated from it (`npm run tokens:css`; a test fails if it is stale) and served at gilbertanderson.com/design/tokens.css as `--ga-*` custom properties, for sites that are not React.
- `sites.ts` lists the sites on this system: gilbertanderson.com and the StrikeWorks page import the tokens directly; reignpropertyholdings.com mirrors them under its own CSS names, and the **Foundations/Sites** story shows that mapping. Reign's tests check its CSS against it.
- Stories sit next to their components (`*.stories.tsx`), and the token pages are in `../stories/`.
- `../../storybook-tests/` runs Playwright against the built Storybook and the built site. It checks every story in light and dark for WCAG 2.1 AA and page errors, checks the components from a visitor's side (the solid Resume button is ink at rest and accent blue on hover, highlighted headline words take the accent, links are 44px tall), and checks that the live site's hero Resume control matches its link story (sticky nav owns the solid download).

Change a token in `tokens.json`, and the site, Storybook and the tests all follow. Mirrors such as the Claude Design system and the design2code outputs are copies, so where they differ, this folder wins.

```bash
npm run storybook          # work on stories at localhost:6006
npx vite build && npm run build-storybook
cd storybook-tests && npm install && npm test
```
