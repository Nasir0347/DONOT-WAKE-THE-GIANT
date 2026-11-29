# Test report

Vite builds, TypeScript, ESLint and Prettier, Vitest and the release builder passed. Vitest passed 17 tests. The five level-specific tests validate all 100 story levels and 360 seeded challenge layouts and complete every story level through fixed-step movement on a quiet route.

## Production browser checks

- Chromium passed the nested URL, responsive iframe and seven requested viewport sizes, keyboard movement, pause and restart, render resource bounds, touch movement and cancellation, persisted settings and skin preview/purchase, and entry into all four modes.
- A targeted Chromium rerun cleared First Light using standard keyboard inputs, entered the live portal, showed the First Escape award and restored progression after reload. The revised route crosses the breakable glass and passes each collectible.
- Each extracted release ZIP ran under its own nested HTTP URL. The smoke test verified unavailable SDK fallback in Basic and lifecycle dispatch with a mocked SDK in Full. Unit tests cover ad callback errors, timeout recovery, duplicate completion and confirmed reward handling.
- WebKit passed production rendering and the keyboard, collection, pause, restart and resource checks.
- Playwright Firefox failed creating a page with `browserContext.newPage: Cannot read properties of undefined (reading '_page')`. The installed engine was retried in isolation. No Firefox gameplay result was produced.

See `docs/browser-chromium-release.log`, `docs/browser-route.log`, `docs/browser-webkit-release.log` and `docs/browser-firefox.log`. Physical devices and account-bound CrazyGames Preview remain pending.

## Submission assets

The four ZIPs were extracted in memory and entries were hash-checked. The primary covers have the specified 1920 × 1080, 800 × 1200 and 800 × 800 dimensions. FFmpeg decoded the four silent H.264 exports, including both 17-second platform previews at 1920 × 1080 and 720 × 1080.

## Purple-and-gold redesign

The redesign passed the 17-test simulation and integration suite, eight Chromium browser checks, two WebKit browser checks, and the Firefox startup or recovery smoke check. The responsive matrix covers all ten documented CrazyGames reference sizes and four additional phone and tablet sizes. See the [visual redesign review](VISUAL_REVIEW.md) for the before-and-after gallery, package verification and outstanding device checks.

## Adaptive touch controls

The joystick scales from 104 to 180 CSS pixels and scales its drag response with the control size. Chromium verified joystick and action-button clearance across eight phone and tablet viewport sizes in portrait and landscape, including the right-side joystick layout. The Chromium and WebKit regression run passed 11 cases, and Vitest passed all 17 cases. [Browser test log](docs/visual-review/touch-controls.log)

## Campaign routes and mobile settings

- TypeScript, ESLint, Prettier and all 22 Vitest checks passed. The simulation completed all 100 campaign levels, traversed both fork routes in every level, and verified bonus crystal counts. The level validator passed 360 seeded challenge layouts.
- Chromium passed all 10 browser cases, including the fixed and floating joystick, saved size and sensitivity, phone and tablet layouts, and the extracted release ZIPs. WebKit passed both applicable browser cases. Eight Chromium-specific cases were skipped in WebKit.
- The standalone release rendered a chamber from each of the 10 worlds in Chromium. The development browser verified that a second failure on the same lava hazard offers a hint and that the player can choose to open it.

Phone and tablet layouts were tested with emulation. [Browser test log](docs/campaign-upgrade-browser.log)
