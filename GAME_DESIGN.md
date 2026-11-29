# Game design

Glim gathers gold crystals and escapes through an energized portal. Sprinting, landing, breaking glass, pushing crates and activating echo stones create positional sound. Expanding rings mark loud events and the HUD reports the room’s noise and guardian state. Echo memories send investigating guardians to the last sound. Pursuing guardians track visible Glim, lose sight behind walls and search the last seen position. E hides Glim in a lit alcove or moves a nearby crate.

Ten worlds add resonance, low-friction ice, muffling snow, timed lava and platforms, clockwork, limited sight with lanterns, wind, slippery moss, jungle hazards and multiple guardians. Stage layouts draw from alternating corridor patterns, seeded obstacles and theme-specific tiles. The validator preserves connected quiet routes. Timed hazards repeat every four seconds.

Escape merits one star. Spend at least 65 percent of play under 30 noise for a second. Keep peak noise under 55 and finish under 90 seconds for a third. Better runs can earn the difference in shard payout. Shards buy cosmetic skins. Special awards reflect collection, decoys and pursuit events.

`levels.ts` owns stage data and validation. `simulation.ts` owns fixed-step movement, collision, sound, guardian states and scoring. `scene.ts` builds geometry, runtime textures and pooled effects. `audio.ts` synthesizes sound and music. `ui.ts` and `main.ts` handle screens, input and run orchestration. `save.ts` stores versioned progression, currencies, achievements, equipped skins, settings and mode records. `platform.ts` handles the SDK and ad lifecycle.

## Route choices and guidance

Teal floor markers direct Glim along the covered fork and its hiding alcove. Gold floor markers lead through the shorter noisy or timed fork. Gold bonus crystals add points and shards, and the portal still needs the regular cyan crystals. On glass, use a light touch on the joystick or hold C on a keyboard.

A brief fan shows the guardian’s heading and is clipped by cover. A floor ring marks the sound location it is checking. Hall of Echoes creates two delayed signals at different locations when a resonance tile is triggered. Each world introduces a different hazard or sound cue. A repeated failure from the same cause in a chamber unlocks an optional hint in the retry panel.

The mobile settings include a size slider, a sensitivity slider, and a floating pad option. Touch inside or just above the movement area to start a floating pad. Earlier saves use default values for the new settings.
