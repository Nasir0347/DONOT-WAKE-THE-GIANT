# Build and verification

Use Node.js 24 and npm. From the project root run these commands.

```sh
npm ci
npm run dev
npm run typecheck
npm run lint
npm run test
npm run validate:levels
npm run build
npm run preview
npm run test:e2e
npm run release
```

Production preview serves `dist/index.html` at http://127.0.0.1:4173/. Playwright starts a separate HTTP server at port 4180 that serves the nested game, iframe and extracted builds. Run `npm run release` before testing extracted packages.

Chromium uses installed Chrome. Install Firefox and WebKit on Windows using PowerShell.

```powershell
$env:PLAYWRIGHT_BROWSERS_PATH = Join-Path $PWD '.pw-browsers'
npx playwright install firefox webkit
```

Run `npm run capture` while preview is serving to generate assets. Set `GIANT_FFMPEG` to an FFmpeg executable outside Windows. Pass `-- --stills` for images only. The release process emits four ZIPs, SHA-256 hashes and a JSON manifest. Game ZIPs contain a root index and relative assets. The source project remains in the workspace.
