# Startup performance

The loading screen renders HTML with a lightweight Glim icon and an indeterminate progress element. Fresh gameplay needs no loading confirmation or mandatory controls screen. The game emits an SDK start event when the simulation is playable and stops it while in menus, help, results or a hidden tab.

Check `release/manifest.json` for the exact archive and file sizes. The build retains one main game module and a small stylesheet. Vite reports its standard chunk-size warning because the minified module includes Three.js. Compare the measured initial file size with the 20 MB mobile-homepage and 50 MB general initial-download limits.

Numerical startup and WebGL samples are attached to the performance report when captured. Software WebGL and loopback measurements do not predict physical Android, Chromebook or Safari performance.
