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
