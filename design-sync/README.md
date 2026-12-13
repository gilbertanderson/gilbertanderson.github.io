# design-sync: design2code sync for the apps

Every app that uses Gilbert Anderson's design system regenerates its theme from the shared tokens with
design2code (https://github.com/gilbertanderson/design2code).

- `tokens.json`: the shared design tokens in the W3C Design Tokens format, the same file as
  `frontend/src/design/tokens.json` (a test fails if they differ). This is the design2code input today. It
  keeps the design2code/Figma token shape, so when the Figma design system file becomes the source, the
  tokens exported from Figma replace this file and every app re-syncs from it.
- `sync.mjs`: runs design2code's generators (`frontend/scripts/design2code/skill.mjs`).

| App | Kind | Generated output | Storybook |
| --- | --- | --- | --- |
| The Club (`theclub/`) | React | `src/design/generated/theme.mui.ts`, `theme.mui.json`, `src/design/theme.css` | `theclub/.storybook` |
| FoundFrame (`foundframe/`) | React | same | `foundframe/.storybook` |
| Share Crops (`sharecrops/`) | React | same | `sharecrops/.storybook` |
| Nutrition Scanner | static | `frontend/public/nutritionscanner/design/theme.css` | `nutritionscanner/storybook` (html-vite) |
| StrikeWorks, gilbertanderson.com | React (frontend) | `frontend/src/design/generated/*`, `frontend/public/design/theme.css` | `frontend/.storybook`, served at /storybook/ |
| Reign (reignpropertyholdings) | static | `public/v2/css/theme.css` | Reign's own `design-sync/` and `storybook/` |

Commands, in each app: `npm run design2code` regenerates, `npm run design2code:check` fails if the output
is stale (CI runs it), `npm run build-storybook` builds the app's Storybook (CI builds it too).
