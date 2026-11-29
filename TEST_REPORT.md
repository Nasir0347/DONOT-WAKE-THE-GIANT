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
