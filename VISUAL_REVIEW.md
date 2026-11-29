# Visual redesign review

The redesign applies the reference’s purple-and-gold art direction to the existing Three.js game. Room layouts, progression, scoring and the save format carry over. The environments, previews, giant and Glim are rendered from procedural geometry, textures and lighting. The reference image is a design guide.

## Before and after

| View                    | Before                                                                 | After                                                                       |
| ----------------------- | ---------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| Desktop gameplay        | [Previous HUD and temple](docs/visual-review/before-desktop.png)       | [Isometric temple and compact HUD](docs/visual-review/desktop-tutorial.png) |
| Phone portrait gameplay | [Previous touch layout](docs/visual-review/before-mobile-portrait.png) | [Redesigned tutorial HUD](docs/visual-review/mobile-portrait-tutorial.png)  |

## Desktop screen gallery

| Screens              | Browser captures                                                                                                                                                                                                                                                                                                                                                                                    |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Entry and navigation | [Loading](docs/visual-review/desktop-loading.png) · [Main menu](docs/visual-review/desktop-home.png) · [Adventure and missions](docs/visual-review/desktop-adventure.png) · [Locked world](docs/visual-review/desktop-locked-world.png)                                                                                                                                                             |
| Play                 | [Interactive tutorial](docs/visual-review/desktop-tutorial.png) · [Guardian warning](docs/visual-review/desktop-warning.png) · [Chase](docs/visual-review/desktop-chase.png) · [Pause](docs/visual-review/desktop-pause.png)                                                                                                                                                                        |
| Results              | [Victory](docs/visual-review/desktop-win.png) · [Failure and retry](docs/visual-review/desktop-fail.png) · [Endless results](docs/visual-review/desktop-endless.png) · [Campaign completion](docs/visual-review/desktop-final.png)                                                                                                                                                                  |
| Other screens        | [Settings](docs/visual-review/desktop-settings.png) · [3D skin shop](docs/visual-review/desktop-shop.png) · [Achievements](docs/visual-review/desktop-achievements.png) · [Game modes](docs/visual-review/desktop-modes.png) · [Daily challenge](docs/visual-review/desktop-daily.png) · [Credits](docs/visual-review/desktop-credits.png) · [WebGL recovery](docs/visual-review/desktop-error.png) |

## Phone and tablet gallery

| Emulated viewport           | Home                                                 | Adventure                                                      | Gameplay                                                     | Victory                                                    |
| --------------------------- | ---------------------------------------------------- | -------------------------------------------------------------- | ------------------------------------------------------------ | ---------------------------------------------------------- |
| 390 × 844 phone portrait    | [Home](docs/visual-review/mobile-portrait-home.png)  | [Adventure](docs/visual-review/mobile-portrait-adventure.png)  | [Gameplay](docs/visual-review/mobile-portrait-gameplay.png)  | [Victory](docs/visual-review/mobile-portrait-victory.png)  |
| 844 × 390 phone landscape   | [Home](docs/visual-review/mobile-landscape-home.png) | [Adventure](docs/visual-review/mobile-landscape-adventure.png) | [Gameplay](docs/visual-review/mobile-landscape-gameplay.png) | [Victory](docs/visual-review/mobile-landscape-victory.png) |
| 768 × 1024 tablet portrait  | [Home](docs/visual-review/tablet-portrait-home.png)  | [Adventure](docs/visual-review/tablet-portrait-adventure.png)  | [Gameplay](docs/visual-review/tablet-portrait-gameplay.png)  | [Victory](docs/visual-review/tablet-portrait-victory.png)  |
| 1080 × 607 tablet landscape | [Home](docs/visual-review/tablet-landscape-home.png) | [Adventure](docs/visual-review/tablet-landscape-adventure.png) | [Gameplay](docs/visual-review/tablet-landscape-gameplay.png) | [Victory](docs/visual-review/tablet-landscape-victory.png) |

These images came from Chromium with software WebGL. The screenshot runner uses a seeded local save to populate mission progress, drives real simulation steps to complete the victory chambers, and sets up controlled warning, chase, hazard, and WebGL failure scenarios. The seeded progress is for the capture session. The capture hook is compiled out of release builds. [Capture inventory](docs/visual-review/results.json)

The first visual pass exposed a clipped guardian forehead, a landscape HUD that covered the guardian’s face, and a status row that crowded longer level names. The follow-up widened the camera, moved the HUD status into the grid and added clearance for keyboard focus in the portrait menu.

## Responsive review

The regression matrix includes the ten documented CrazyGames reference frame sizes. It also covers 390 × 844, 360 × 800, 844 × 390, and 768 × 1024. The checks load the production build inside an iframe and inspect the HUD, canvas dimensions, and horizontal overflow. Touch emulation covers joystick movement and cancellation. [CrazyGames gameplay requirements](https://docs.crazygames.com/requirements/gameplay/)

## Reproduction

Run `npm run dev` and, in a second terminal from the project directory, run `node scripts/visual-review.mjs`. The targeted `--refresh-affected` option refreshes the gameplay HUD and celebration captures after the full pass. Run `npm run build` and `npm run release` to reproduce the tested builds.

## Gameplay and package results

- The unit and integration suite passed all 17 tests, including simulation completion of the 100 campaign chambers.
- Chromium passed all eight browser regressions. A keyboard run cleared First Light through the portal, saved its award, and restored the save on reload. The suite also checked pause and resume, retry and restart, all four game modes, settings persistence, skin previews and purchases, locked world navigation, and the official iframe sizes.
- WebKit passed both of its assigned browser checks. Six additional cases are assigned to Chromium in the suite. The Firefox startup or recovery smoke check passed.
- All three extracted runtime packages started successfully on the local test server. The CrazyGames Basic and Full packages passed entry point, file length and SHA-256 verification. The development visual-test hook was absent from the distributed code.

[Production browser results](docs/visual-review/regression.log) · [Firefox smoke result](docs/visual-review/firefox.log) · [Packaging log](docs/visual-review/release.log)

## Remaining known issues

Physical Android, iPhone, iPad, tablet and Chromebook hardware testing remains open. The Playwright window and touch checks used emulation. Official CrazyGames Preview and live SDK account and advertising checks remain open. The refreshed runtime ZIPs contain the redesign. Existing promotional videos and covers still show the previous visual version.
