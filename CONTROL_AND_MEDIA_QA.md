# Controls and media QA

The previous public release did not advertise or implement H. This release publishes the desktop controls guide and focuses the game surface on entering play and after pointer-activated HUD buttons. Space remains available to keyboard users who intentionally tab to a menu button. CrazyGames uses P to pause so Escape stays available to the host fullscreen control.

The button and input audit tested H and P inside a real iframe. It exercised W, A, S, D, each arrow key, Shift, C, Space after clicking sound, Q, R, and E for hiding and leaving. It also checked that keyboard-only help is absent on touch layouts and joystick settings are absent on desktop. Chromium emulation passed portrait phone, landscape phone and tablet cases for Jump, Echo, Hide, Leave, Push, simultaneous joystick and Run, cancellation, and touch settings. Icons were checked across the visible game buttons on the audited screens.

Both original gameplay clips were replaced. The local-only capture page advances the same gameplay simulation while the Three.js drawing buffer and encoder run at native output size. The files are 1920 × 1080 and 720 × 1080, 24 FPS, silent H.264 and 17 seconds. They start on their corresponding covers and show actual crystal collection and an escape. The capture HUD shows real simulation values. The capture page and QA fixture are excluded from the production game packages.

The three new covers are separate layouts of the same original artwork direction. Both media files fully decoded and sampled frames matched their opening artwork. See [cover art prompts](docs/cover-art-prompts.md) and the [control audit log](docs/hd-control-audit.log). Physical-device testing and the CrazyGames account Preview remain open.

Final input audit passed in all four phone/tablet portrait and landscape viewports. The targeted production rerun also passed first-run guide, floating joystick and extracted package checks.
