# Performance report

The standalone package contains 643,924 uncompressed bytes and compresses to 174,690 bytes as a ZIP. Its JavaScript is 626 kB raw and 164 kB gzip. Exact package sizes and hashes are in the release manifest.

The renderer shares geometry and materials, instances the floor, batches static architecture by material, pools bounded particles and disposes replaced assets. Same-chamber restarts reuse their scene. Auto quality lowers resolution based on render cost and High enables real-time directional shadows.

## Chromium software-rendered observations

The following are short first-chamber samples on this host using forced SwiftShader. They include startup stalls and do not establish physical GPU performance.

| Measurement                                                   | 1366 × 768 | 390 × 844 touch emulation |
| ------------------------------------------------------------- | ---------: | ------------------------: |
| First paint                                                   |     3.68 s |                    2.95 s |
| Frames sampled                                                |          9 |                        30 |
| Average FPS                                                   |       1.16 |                      4.29 |
| Median frame time                                             |   299.7 ms |                  116.6 ms |
| P95 frame time                                                |  3585.2 ms |                 1065.0 ms |
| Draw calls                                                    |        186 |                       174 |
| Triangles                                                     |     66,102 |                    65,142 |
| Long tasks before restarts                                    |          1 |                         2 |
| Renderer geometries / textures before and after five restarts |     16 / 3 |                    16 / 3 |

Reproduce this sample with `node scripts/profile.mjs` while the production preview server is running. Raw values are in `docs/render-current.json`. Earlier capture-session measurements are in `docs/render-desktop.json` and `docs/render-portrait.json`. The 60 FPS desktop and 30 FPS mobile targets require testing on physical hardware.
