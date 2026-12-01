# Phase 2 owner playtest

## Physical timing on Windows, Android and iOS

1. On the Windows computer, open PowerShell in this development worktree and run `node node_modules/vite/bin/vite.js preview --host 0.0.0.0 --port 4173`. Keep it open. Use a trusted local Wi-Fi network and allow the port on the private network if Windows prompts.
2. For the desktop, open `http://127.0.0.1:4173/?metrics&diagnostic`. On the phone or tablet, run `ipconfig` on the desktop and find the Wi-Fi adapter's IPv4 address. Replace 127.0.0.1 with that address and use the same port and query. Use Chrome on Android and Safari on iOS.
3. Start three fresh browser contexts per device. Keep Auto quality, zoom 100%, the device unplugged or plugged in consistently, and background apps closed. Use the same orientation for three trials, then repeat in the other orientation. Start each trial with browser data in a fresh private context. Record device, OS, browser, orientation, power setting and refresh rate.
4. In each trial, capture the on-screen startup value and take a second screenshot after 30 seconds of active gameplay. Record FPS, p95 frame interval and effective DPR. Desktop Chrome DevTools Console can additionally run `JSON.stringify(window.gameMetrics(), null, 2)`. Close the server with Ctrl+C when finished. The standalone diagnostic URL and package use local progress.

## First five story levels

| Action                                                                                                                                                  | Expected                                                                                                                                                                    |
| ------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Open a fresh session and leave the initial help open long enough to read it. Try WASD or arrows, Shift and C. On touch, drag the joystick and hold Run. | Level 1 is immediately playable; the objective, player, noise meter and controls remain easy to identify. Write down anything you needed to guess.                          |
| Level 1 — take a quiet path to gather every required blue crystal and enter the exit. Replay and cross glass walking and then sneaking.                 | The count updates with a clear pickup sound. The portal activates only after the required crystals. Glass is louder when you move carelessly, and completing opens Level 2. |
| Level 2 — explore the quiet route and try a gold shortcut; compare walking and sprint noise.                                                            | Cover and optional crystals are legible; the risky route pays off without becoming mandatory.                                                                               |
| Level 3 — test a louder action, watch guardian cues and duck behind cover.                                                                              | Awareness rises in response to nearby noise. The search cue helps you anticipate movement; the giant does not catch you through a solid wall.                               |
| Level 4 — approach an alcove and use Hide/Leave when offered; in a separate attempt deliberately get caught, then select Retry.                         | Hide is contextual and resets when you leave. Retry restores crystals and starts immediately. Clear the level and select Next.                                              |
| Level 5 — look for the movable crate and try the contextual Push where offered. Navigate with both orientations on touch.                               | The crate pushes only into free space. Camera remains readable and the camera/HUD never obscure an essential tile.                                                          |
| Pause and resume, check sliders, mute, restore and interrupt audio by switching apps.                                                                   | Audio respects mute and recovers after returning and tapping. Input does not remain held, and the page does not scroll.                                                     |
| From Modes, complete a Daily Chamber, start Endless Escape and advance Giant Rush. Refresh and revisit Modes and Story.                                 | Daily record and unlocked Story progress persist. Endless and Giant Rush show their own records or checkpoint.                                                              |
| For each level, record an enjoyment and difficulty rating out of five plus your first confusing moment.                                                 | Ratings and observations capture human experience independently of automated completion.                                                                                    |

## Official CrazyGames QA Tool

Use an authorized Full-candidate Preview in the Developer Portal after approval to upload a **private test build**. Choose Data Module in Progress Save. Use test ads only. Use two test accounts and record starting progress per account.

- Play as guest, complete Level 1, close and reopen and verify Level 2 is available. Sign in to an account with existing progress. Follow the reload prompt and verify the account progress is authoritative. Repeat with a fresh test account and verify CrazyGames transfers guest progress as specified.
- Sign out, sign in as a different account, and read back its distinct progress. Verify the original account stayed unchanged. Reopen on another device using the same account. Test rapid wins and reload after the SDK has had time to sync.
- Throttle SDK loading past 2.2 seconds. The game should enter fallback and offer a reload once the SDK arrives. Verify fallback progress and account progress independently. In authenticated Preview, go offline, finish a chamber, reconnect and verify the same account receives the correct progress.
- Start a chamber, pause, resume, complete it and select Next. Confirm lifecycle events correspond to actual play and pause. Toggle the CrazyGames mute control and verify music and effects are muted.
- On an eligible story reward screen, record shards and use the official test ad. Success grants 15 shards once. Failure, cancellation and no-fill grant zero. Music and progression remain usable after each case. Repeat with AdBlock and verify optional ads have no effect on ordinary progression.

Mark each result PASS, FAIL or NOT TESTED with device/build, reproduction steps, expected and observed result, and screenshot or video.
