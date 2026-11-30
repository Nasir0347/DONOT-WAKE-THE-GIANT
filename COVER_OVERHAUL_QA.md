# Cover-inspired runtime overhaul

The live Three.js scene uses the three approved cover images as art direction. Those images remain the submission covers. The guardian, Glim and the temple are generated from geometry and materials in the playable build.

- Guardian. Deformed rounded stone meshes form the head, jaw, chest, shoulders, forearms and hands. The segmented gold headband has engraved insets and an animated cyan rune. Purple eyes open in sequence under separate eyelids, brows track alertness, and forearm and finger joints move with the existing gameplay states.
- Materials and arena. A shared 256 × 256 sandstone set contains branched fissures, diffuse color, roughness, bump height and tangent-space normals. Amber braziers, hanging vines and perimeter vegetation frame the cyan collectibles. Architecture batching, bounded particles and the quality controls remain in use.
- Glim. Amber irises, reflections, curved brows, golden hands and brown boots with buckles are made from real meshes. The expression and step cycle react to movement, awareness, collection, hiding, jumping, victory and failure. The visual size can differ from the existing collision radius. Skin identities and save format are unchanged.
- Gameplay and sound. The existing noise, decoy and directional line-of-sight states still drive pursuit. A guardian investigates a blocked cue from the nearest reachable neighboring tile, holds position there, and rechecks its route when blocked. Close catches check line of sight and a crate cannot be pushed into a guardian. The waking HUD hint and synthesized snoring follow the actual state.

## Reference and release evidence

The three supplied covers were inspected alongside the existing desktop and phone screenshot sets and the previously sampled Screenity and WhatsApp recordings. The separately named `111(1).png` and `113(1).png` were unavailable in the searched screenshot and Downloads locations. The available `111.png` and `113.png` were used as desktop references. The attachment ended at the Section 9 heading.

The Git checkpoint is `codex/pre-cover-overhaul` at `bbf0fb4`. Before-and-after gameplay, mobile, tablet and alert-state screenshots are in `release/cover-overhaul-review/`. The videos were recaptured from the current simulator and renderer at 1920 × 1080 and 720 × 1080. Both are 17-second, silent, 24 FPS MP4s with their unchanged cover as the opening frame.

TypeScript, lint and 23 tests passed, including simulation of all 100 levels and both routes. Actual physical-device performance and the account-bound CrazyGames Preview remain to be verified on the platform.

Chromium and WebKit passed 13 browser cases. The local input audit passed keyboard, contextual touch inputs and all four phone/tablet portrait and landscape profiles on its isolated rerun. The combined capture session used software WebGL and measured roughly 10–18 seconds to the first rendered frame while other rendering jobs were active. Physical-device load time remains unmeasured.

[Browser results](docs/cover-overhaul-browser.log) · [Input audit](docs/cover-overhaul-controls.log)
