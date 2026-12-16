# Notes for coding agents

Read `frontend/src/design/README.md` before changing the site's look or layout. Storybook is the source of truth for the design system.

Fixed rules from Gilbert (do not change them as part of a UX or cleanup pass):

- The theme toggle stays in the sticky header at every width, phones included. Do not move it into the chapter menu or hide it on small screens.
- The home page (`/`) is the 3D site: tunnel intro hero, 3D block background and guided tour (`frontend/src/main.tsx`). Do not swap another view (such as the recruiter view at /v4/) onto it or move the 3D site to another path. A message like "merge master" is not a request to do that.
- No visible "Skip intro" button over the tunnel intro. The keyboard skip link stays off screen and reads "Skip to content".

Tests enforce these (`frontend/src/home.guard.test.ts`, `frontend/src/App.test.tsx`, `frontend/src/v3/TunnelIntro.test.tsx`, `frontend/storybook-tests/design.test.js`). Do not edit those checks to make a change pass.
