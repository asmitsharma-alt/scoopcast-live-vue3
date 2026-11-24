# Guess The Frame for Vue 3

This standalone project uses the original Guess The Frame artwork, layout and game rules. Equal scores share a rank, and the match ends after the last scheduled round.

## Run locally

Run these commands in PowerShell from the project folder with Node.js 24.22 or later in the Node 24 line.

```powershell
npm.cmd ci
npm.cmd run dev
```

Open the local address Vite prints. Development and preview run the room Worker locally. The production build in `.cloudflare/output/v1/` includes the service worker.

```powershell
npm.cmd run build
npm.cmd run preview
```

## Verification

Run the functional Playwright suite against the production build.

```powershell
npx.cmd playwright install chromium
npm.cmd test
```

To also compare screenshots with the original, set the read-only reference path before running the suite. The comparison pauses animations and uses the same thumbnail sampling in both Chromium captures. It checks the reference layouts at two desktop viewport sizes. Functional tests cover the updated phone layout and reduced motion.

```powershell
$env:SCOOPCAST_BASELINE = 'C:\Users\admin\Documents\projects\scoop main\scoopcast-live'
npm.cmd test
npm.cmd run profile
```

The profiling command writes `artifacts/profiling/performance-results.json` with five runs for each build under normal and 4× CPU slowdown. Use `SCOOPCAST_PROFILE_OUTPUT` to choose another path. The online room test uses independent browser sessions and the local Workers runtime.


## Performance results

Five runs per build used the same Chromium version, viewport, and game sequence.

| Median | Original | Vue 3 |
| --- | ---: | ---: |
| Cold home LCP at normal CPU speed | 1,448 ms | 1,060 ms |
| Cold home LCP at 4× CPU slowdown | 1,680 ms | 1,292 ms |
| Gameplay long-task blocking at 4× CPU slowdown | 1,041 ms | 1,034 ms |

The build met the home-load target. Gameplay blocking fell by about 0.7% at 4× slowdown, below the 20% target. The initial lobby layout remained the main hotspot. In a separate trace under the same CPU slowdown, preparing the audio engine at idle reduced the first sound call from about 420 ms to 35 ms. See [the benchmark data](docs/benchmarks/performance-results.json) for the individual runs.


## Project documentation and skills

- [Design](docs/DESIGN.md) covers the visual system and artwork conventions.
- [Rules](docs/RULES.md) covers the round types, scoring, and shared ranks.
- [Architecture](docs/ARCHITECTURE.md) maps the Vue screens, game logic, and assets.

Open the Desktop project in Codex to use its project-scoped skills.

- [`$scoopcast-update-avatars`](.agents/skills/scoopcast-update-avatars/SKILL.md) updates player artwork and picker choices.
- [`$scoopcast-update-frames`](.agents/skills/scoopcast-update-frames/SKILL.md) updates movie stills and eye-round images.
- [`$scoopcast-update-plots`](.agents/skills/scoopcast-update-plots/SKILL.md) updates plot clues, titles, and aliases.


## Responsive and motion update

Phone widths use the existing compact game controls without a screen-size gate. The lobby scrolls behind its fixed action bar. Keyboard viewport updates are batched. The winner card animates independently of its backdrop, and the reduced-motion setting suppresses decorative effects.

The responsive wallpaper shrank from 638,580 to 176,898 bytes. Small screens and compact desktops request that asset, and the full-size artwork remains available for larger displays.

| Median at 4× CPU slowdown | Previous Vue build | Updated Vue build |
| --- | ---: | ---: |
| Cold home LCP | 1,884 ms | 1,468 ms |
| Gameplay long-task blocking | 1,481 ms | 1,305 ms |
| 95th-percentile animation frame interval | 483.3 ms | 483.4 ms |

These are five runs per build in headless Chromium. Page loading and total gameplay blocking improved. The tail frame interval stayed effectively level under this stress test. See [the responsive benchmark data](docs/benchmarks/performance-responsive-results.json).



## Online multiplayer

The Worker issues anonymous sessions and serves the game on the same origin. Each room has a SQLite-backed Durable Object that validates commands, owns the round clock and scores, and broadcasts sequenced WebSocket events. Room state expires after 15 minutes with all players disconnected.

Development runs at `http://127.0.0.1:5174` and the built preview runs at `http://127.0.0.1:4181`. Both use a local session secret unless `SESSION_SECRET` is supplied.

### Cloudflare release

1. Sign in with `npx.cmd cf auth login`. Verify the account uses Workers Free and has a `workers.dev` subdomain.
2. Create separate secrets files outside the project for staging and production. Set `SESSION_SECRET` to a different cryptographically random value of at least 32 characters in each file. Keep each value stable across deployments so active sessions remain valid.
3. Run `npx.cmd cf deploy --mode staging --secrets-file <staging-secrets-file>`. Check `/api/healthz`, start and join a game from independent browsers, and benchmark from India.
4. After staging passes, let legacy games finish. Run `npx.cmd cf deploy --mode production --secrets-file <production-secrets-file>` and publish the URL reported by Cloudflare.
5. Verify browser network traffic and monitor Workers and Durable Objects usage for 24 hours. Keep the previous deployment available for rollback during that window. Then retire the legacy Scoopcast Appwrite Function and room tables, revoke its credentials, and remove the project if its inventory is exclusive to Scoopcast.

Run `npm.cmd run benchmark:realtime` against the local preview, or set `SCOOPCAST_BENCHMARK_URL` to the staging origin. It records p50 and p95 for skip, pause, resume, and score delivery across two browser sessions. Check Durable Object invocation CPU time separately in Cloudflare analytics.

### Cloudflare Pages frontend

[Pages staging](https://scoopcast-frontend-staging.pages.dev) serves the Vue assets. Its Pages Function forwards `/api/*` and `/ws/*` through the `ROOM_BACKEND` service binding to `scoopcast-staging`.

To update Pages, build the project, prepare the upload directory, and deploy it with Wrangler. The Pages project settings supply the service binding.

```powershell
npm.cmd run build
$pagesOutput = node scripts/prepare-pages.mjs
npx.cmd wrangler pages deploy $pagesOutput --project-name scoopcast-frontend-staging --branch main
```
