# The Club (static demo)

Live at https://gilbertanderson.com/the-club/

Eventbrite meets Instagram, with memberships. Rebuilt from [Share Crops](../share-crops): the same React, React Query and in-browser database approach, turned into a club app.

- **Clubs and memberships:** wax-seal emblems in each club's colors, membership tiers with dues, perks and guest passes, open or by-application joining, officers, and numbered member cards in a wallet.
- **Events and tickets:** ticket types with member pricing, members-only events, capacity with an automatic waitlist, a 10-minute checkout hold (borrowed from BucketSeat), and scannable QR door codes.
- **Social:** a photo feed, likes, comments, follows, club posts and notices, direct messages and club chats. Simulated members answer within seconds.
- **Theming:** six themes (Black Tie, Invitation, Night Game, Riviera, Billiard Room, High Contrast), any accent color, three headline faces, corner styles and text sizes. Club pages take on each club's colors. Every color goes through `src/theme/color.ts`, so text stays at WCAG AA whatever is picked.

| Folder | What's in it |
| --- | --- |
| `src/theme/` | The theme engine: presets, derived tokens, contrast guards, club colors |
| `src/lib/api.ts` | The API, backed by the in-browser db, with the server-side rules |
| `src/lib/demo/` | Seed clubs, members and events; simulated members; ticket codes |
| `src/brand.ts` | The app's name, in one place |
| `tests/` | Playwright + axe-core feature, Section 508 and security tests against the production build |

```bash
npm install
npm run dev            # http://localhost:5173/the-club/
npm run build          # type-check + build to dist/
cd tests && npm install && npx playwright install chromium && npm test
```

The photos in `public/photos` are placeholders and should be replaced with images you have the rights to.
