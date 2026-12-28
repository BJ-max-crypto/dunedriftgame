# Dune Drift rendering comparison

The original Three.js scene instanced the town, buggy tire lugs and 19,200 pebbles in 60 full-width strips. The rock pool still had 435 separate meshes, the finish had 125, and the track and dust pools held 192 individual renderables. The revised scene uses two shared boulder LOD batches, two finish batches, and one batch each for the track and particle pools.

## Matched capture

| Mean per frame unless noted | Original | Updated |
|---|---:|---:|
| Draw calls including shadows and post-processing | 314.50 | 154.33 |
| Objects submitted to the main view, counting each instance | 2,008.50 | 3,307.75 |
| Mesh and sprite nodes in scene, including inactive nodes | 975 | 174 |
| Triangles across passes | 315,320 | 198,204 |
| Throughput in frames per second | 1.045 | 1.089 |
| Median frame time, ms | 798.8 | 761.2 |

Chromium, WebGL 2, SwiftShader software rendering, two shared CPU cores, 480 × 300 pixels at full render scale. The harness replays Hill 1 at 20 m on the board, 335 m in the buggy and 1,778 m near the flags on the board. Each position has two warmup frames followed by four timed frames. The simulation steps at 1/60 s to match positions, independently of elapsed wall time. A one-pixel readback forces the GPU queue to finish before timing stops. FPS is total timed frames divided by elapsed render time. Object counts include submitted instances even when partly occluded, and exclude shadow duplicates and post effects. These are short synchronous tests. Timing noise, compilation and software rendering make the small FPS change inconclusive. The finish view alone averaged 695 ms versus 680 ms originally. A hardware GPU test is needed to establish 60 FPS performance.

- [Original data](scratch/before.json) and [updated data](scratch/final.json)
- [Original dune](scratch/before20.png) and [updated dune](scratch/final20.png)
- [Original buggy](scratch/before335.png) and [updated buggy](scratch/final335.png)
- [Original finish](scratch/before1778.png) and [updated finish](scratch/final1778.png)

## Distribution and runtime behavior

The renderer pools 20 m square tiles around the camera. Seeded, layered noise and wind-aligned bands place gravel, stone fragments and dry grass. Small tufts only appear outside the central 14 m. Taller plants stay beyond 39 m on either side. Decorative details have no collision or scoring hooks. Placement interpolates actual near-grid triangles and aligns each base to its triangle normal. Distant coarser terrain can hide tiny objects.

Frustum and range rejection precede compaction. The renderer draws only a deterministic prefix of each tile, dropping density with distance, and switches among three stone meshes and two grass meshes. Frames over budget reduce the density multiplier in steps down to 42%, in addition to the existing resolution controller. The repeatability test returned 2,764 detail instances at full density and 1,149 under simulated 40 ms frames. Density recovery does not reroll positions.

## Reproduction

Run npm ci and python3 build.py, then serve the project on localhost port 5173. With Chromium installed at /usr/bin/chromium, run the following from the project directory.

    node benchmark.cjs before scratch/base
    node benchmark.cjs final
    node check-environment.cjs

The first two commands overwrite the corresponding measurement files. The last test sweeps the full route, checks tile reuse and terrain refresh, and simulates slower rendering. The benchmark injects instrumentation in memory only.
