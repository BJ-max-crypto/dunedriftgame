# Dune Drift

Run `npm ci` and `python3 build.py` to rebuild game.js and Dune-Drift.html. The standalone HTML contains all textures and scripts. To run the unbundled assets locally, use `python3 -m http.server 5173` and visit http://localhost:5173/.

## CC0 materials from Poly Haven

- https://polyhaven.com/a/red_sand
- https://polyhaven.com/a/rock_face_03
- https://polyhaven.com/a/denim_fabric
- https://polyhaven.com/a/belfast_sunset_puresky

- https://polyhaven.com/a/gravelly_sand

## Surface rendering

The current build uses shared MeshStandardMaterial shaders in pbr.js. World-space triplanar projection includes the instance transform. Elevation, slope, noise and sampled height blend fine sand with gravel. Height changes only the lighting normal. The terrain and boulder textures pack AO, roughness and height into RGB. Fabric uses a weave normal and packed AO and roughness. A seeded 256 px wear map controls dust, scratches and exposed metal on equipment. Painted surfaces and tires remain dielectric.

Gravel, straw and distant adobe use rough diffuse finishes with no extra texture fetches. The sky supplies prefiltered environment lighting. Dust sprites and trail overlays stay unlit. The game uses mipmaps and 2x anisotropy for albedo and wear. Only WebP material assets ship in the standalone game. Older JPG maps support the archived benchmark.

Rendering.md covers the earlier instancing pass. The following measurements compare that pass with the current build. Chromium SwiftShader, 480 by 300, three views with four timed frames each, including synchronous readback.

| Version | FPS | Mean draw calls | Mean objects submitted |
|---|---:|---:|---:|
| Previous | 1.09 | 154.3 | 3308 |
| PBR | 1.27 | 154.3 | 3311 |

Software rendering cannot establish hardware GPU performance. Run node benchmark.cjs review with the local server running and Chromium at /usr/bin/chromium to repeat.

## Board progression and course update

Use the arrows above Start Run to select a board. Sirocco improves carving, Mirage reduces drag and Eclipse increases manual jump speed. Each board levels up automatically at 500 and 1500 landed points. Progress is local to the browser. Run node check-boards.cjs to verify level thresholds and saves.

The course starts with 96 boulder clusters, including paired outcrops. The small gravel batches have been removed. The benchmark data above predates these changes.

## Live races

Run `npm ci` then `npm start`. Open http://localhost:5194/ in two browser sessions. The older static server instructions support solo play only. On Vercel, use the included vercel.json, Node functions and the dist output. The launch screen plays intro.mp4 from the repository root. The intro is muted and skippable.

Choose a vehicle, select Multiplayer, and enter a nickname. Choose a preset or custom board color before joining. The browser remembers the color across races. Solo board finishes and upgrades stay independent. Public queues are separated by vehicle. Friends use the host's vehicle type and a six-character code. Rooms support four racers. The second join starts an eight-second countdown. In races, a crash resets speed and puts you past the rock. Finish order uses the first server update across the flags. The race continues while you pause. Return Home to leave.

The race API uses temporary Vercel Runtime Cache records in one region, with per-player updates and an in-memory fallback for local development. This is casual multiplayer. Cache eviction can end sessions and simultaneous joins across instances can conflict. The server accepts client motion and is not designed for competitive anti-cheat. Only use nicknames you want visible to the other racers.
