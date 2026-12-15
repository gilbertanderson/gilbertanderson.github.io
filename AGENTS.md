# Notes for coding agents

Read `frontend/src/design/README.md` before changing the site's look or layout. Storybook is the source of truth for the design system.

Fixed rules from Gilbert (do not change them as part of a UX or cleanup pass):

- The theme toggle stays in the sticky header at every width, phones included. Do not move it into the chapter menu or hide it on small screens.
- No visible "Skip intro" button over the tunnel intro. The keyboard skip link stays off screen and reads "Skip to content".

Tests enforce both (`frontend/src/App.test.tsx`, `frontend/src/v3/TunnelIntro.test.tsx`, `frontend/storybook-tests/design.test.js`). Do not edit those checks to make a change pass.
