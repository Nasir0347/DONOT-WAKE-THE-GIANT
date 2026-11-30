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

## CrazyGames production pass

- TypeScript, lint, and all 22 Vitest cases passed. The campaign simulation completed 100/100 chambers, exercised both routes in each, and validated 360 challenge layouts.
- All 11 Chromium and two applicable WebKit browser cases passed across the original run and targeted reruns. The original concurrent run had three failures. Frame-synchronized keyboard input resolved the missed pickup, a viewport-local assertion resolved the resize check, and waiting for a rendered preview passed the locked-world test.
- Edge opened with denied browser storage, paused and resumed, and returned to play after a real test WebGL context loss. Chrome performed 50 desktop and five touch-emulation restarts with stable geometry and texture counts.
- The visual kit includes 20 screens in each of four layouts and ten world captures. FFmpeg decoded both 17-second H.264 previews. Both are silent and start on their selected cover.
- Official Portal Preview, real devices and player engagement measurements remain open.

See the [main browser run](docs/submission-browser.log), [opening route and resize reruns](docs/submission-browser-rerun.log), [mission rerun](docs/submission-browser-missions.log) and [Firefox startup check](docs/submission-browser-firefox.log).

## Desktop and handheld controls with native HD media

- The Chromium and WebKit regression passed 13 cases, with nine Chromium-only cases skipped in WebKit. Vitest passed 22 cases, including 100 campaign completions and both routes per level. The real iframe matrix covered 26 sizes.
- The dedicated input audit verifies the actual key bindings, focus handoff, device-specific UI, simultaneous touch input, and button icons. The build gives feedback when Jump or Echo is unavailable in the current level.
- Both output videos decoded at native gameplay dimensions, 24 FPS and 17 seconds with no audio track. Their opening frames match the new covers and their game frames show real collection and completion from the simulation.
- Physical handset QA and official CrazyGames Portal Preview still require account and device access.

[Input audit](docs/hd-control-audit.log) · [Full browser run](docs/hd-release-browser.log) · [Final build checks](docs/hd-final-smoke.log) · [Cover artwork prompts](docs/cover-art-prompts.md)

## Cover-inspired 3D overhaul

All 23 Vitest cases and 13 browser cases passed. The detailed input audit passed in isolation across desktop and four phone/tablet layouts. Both native-resolution gameplay previews decoded and both videos retain their approved opening cover. [Overhaul report](COVER_OVERHAUL_QA.md)
