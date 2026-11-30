# Don’t Wake the Giant

[Play the game online](https://nasir0347.github.io/DONOT-WAKE-THE-GIANT/)

**One Wrong Move. It’s Awake.**

Guide Glim through 100 treasure chambers. Walk quietly, watch the guardian react to sound, and reach the portal after collecting the glowing crystals. The first chamber starts on a fresh save.

Run `npm ci` and `npm run dev`, then open [the development game](http://127.0.0.1:5173/). Run `npm run build` and `npm run preview` for [the production game](http://127.0.0.1:4173/).

| Action              | Keyboard       | Touch                     |
| ------------------- | -------------- | ------------------------- |
| Move                | WASD or arrows | Joystick                  |
| Sprint              | Shift          | Hold Run                  |
| Sneak               | C              | Drag the joystick partway |
| Hide or push crate  | E              | Use                       |
| Jump                | Space          | Jump                      |
| Activate echo stone | Q              | Echo                      |
| Pause               | P              | Pause button              |
| Controls guide      | H              | Pause → How to play       |
| Restart             | R during play  | Pause menu or Retry       |

Escape also pauses in the standalone build outside fullscreen. Click the game once if an embedding page has keyboard focus. On a phone or tablet, the touch layout uses the joystick, Run and contextual action buttons. Story starts immediately. Endless Escape opens after Chamber 2, the UTC-seeded Daily Chamber after Chamber 3, and checkpoint-based Giant Rush after Chamber 4.

See [build instructions](BUILD.md), [game design](GAME_DESIGN.md), [test results](TEST_REPORT.md), [performance](PERFORMANCE_REPORT.md) and [CrazyGames submission](CRAZYGAMES_SUBMISSION.md).

Open [the controls and media QA report](CONTROL_AND_MEDIA_QA.md) for the latest checks. The flat upload folder is `release/CrazyGames-Upload`. The Basic upload kit includes the web-game ZIP, covers, previews and portal metadata.

See the [visual redesign review](VISUAL_REVIEW.md) for before-and-after screenshots, responsive checks, and package verification.
