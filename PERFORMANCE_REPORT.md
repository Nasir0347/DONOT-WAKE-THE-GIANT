# Production performance

The renderer shares geometry and materials, instances the floor, batches static architecture, pools bounded effects and disposes replaced level assets. Auto quality can reduce resolution. High quality enables real-time directional shadows. Four mode thumbnails are loaded when the mode cards are shown.

## Render samples on the Windows test host

Chrome used SwiftShader and loopback HTTP while the media and visual review jobs were also running. These deliberately conservative measurements include shader startup and do not characterize physical device graphics performance.

| Measurement                            | Desktop 1366 × 768 | Phone emulation 390 × 844 |
| -------------------------------------- | -----------------: | ------------------------: |
| First contentful paint                 |             1.85 s |                    0.36 s |
| First rendered playable chamber        |             6.02 s |                    3.99 s |
| Initial HTTP transfer                  |      675,950 bytes |             675,950 bytes |
| Early observed FPS                     |               0.80 |                      3.23 |
| Frames in early sample                 |                  7 |                        24 |
| P95 frame time, including stalls       |         4,007.9 ms |                1,264.5 ms |
| Draw calls                             |                222 |                       219 |
| Triangles                              |             83,580 |                    83,418 |
| Restart cycles tested                  |                 50 |                         5 |
| Geometries / textures before and after |             21 / 5 |                    21 / 5 |

The desktop sample missed the 2–5 second playable target. Physical hardware is needed to measure the 60 FPS desktop and 30 FPS lower-end targets. Raw measurements are in `release/performance-samples.json`. The release manifest records ZIP sizes and file counts separately from HTTP transfer size.
