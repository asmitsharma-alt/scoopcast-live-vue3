# Guess The Frame architecture

This is the Vue 3 and Cloudflare Workers project. Run `npm.cmd run dev` for local development, `npm.cmd run build` to build the Worker and static assets, and `npm.cmd test` for the production-build Playwright checks.

## Startup and screens

1. `index.html` provides metadata, global CSS links, shared SVG icons, and the app mount point.
2. `src/main.js` mounts `src/ui/App.vue`, loads the other screen components through `src/ui/views.js`, and initializes `src/game/runtime.js` after Vue mounts them.
3. `src/ui/state.js` exposes the current screen and timer display as Vue refs. The runtime still updates parts of the existing DOM directly, so preserve element IDs and call order when editing markup.

## Where to edit

| Change | Source |
| --- | --- |
| Screen layouts and room dialogs | `src/ui/*.vue` |
| Global look, responsive rules, and animation | `public/css/game.css` |
| Round entries and local settings | `src/game/catalog.js` and `src/game/state.js` |
| Avatar artwork | `public/avvtar/` |
| Avatar keys, aliases, room logic, and results rendering | `src/game/runtime.js` |
| Frame and eye artwork | `public/GUESSTHEFRAME/` and `public/GUESSTHEEYES/` |
| Local progression, phase timers, judge rotation, and scoring | `src/game/roundController.js`, `timer.js`, `judges.js`, and `scoring.js` |
| Answer matching and shared placement | `src/game/answerMatching.js` and `src/game/rankings.js` |
| Image loading, clue display, and reveals | `src/game/frameDisplay.js` |

Section IDs 1, 2, and 3 identify Frame, Plot, and Eye in the shared catalog. The Durable Object selects the online playlist and authoritatively validates guesses, scores, hints, and round timing. The online room and offline controller have distinct scoring rules. See [RULES.md](RULES.md).

The Worker verifies the anonymous session cookie and origin before forwarding a WebSocket upgrade. Each room Durable Object applies commands sequentially, saves the room to its SQLite-backed storage, and broadcasts sequenced events. On reconnect or a gap, the client reads a current snapshot over the socket. Hibernating sockets keep participants connected while the object sleeps. Alarms handle round deadlines, host transfer, and room expiration.

## Static assets and offline cache

Vite copies `public/` into the build root. A catalog value such as `GUESSTHEFRAME/Example.webp` points to `public/GUESSTHEFRAME/Example.webp`. Keep the case, spaces, and Unicode spelling exact. For replacements of media cached on demand, a new filename and updated reference ensure the new art uses a fresh URL.

`vite.config.mjs` generates the production service worker from `src/service-worker.js`. The service worker precaches the app shell and caches eligible media as it is loaded. Development mode avoids registering it. Make edits in source or `public/` and rebuild.

## Verification

- `tests/game.spec.js` covers room creation, joining across independent browser sessions, QR rendering, all three round types, shared ranks, offline reload, phone-width hosting and guessing, and reduced motion.
- `tests/visual.spec.js` compares the screens with the legacy reference when `SCOOPCAST_BASELINE` is set. For a deliberate art or wording update, review the affected screenshot differences against the new content.
- `npm.cmd run profile` records comparable load and interaction metrics when the baseline path is supplied.

