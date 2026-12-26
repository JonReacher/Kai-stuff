# Rivetfall engineering notes

## Runtime choice

The game builds as a native Win64 GUI application. I considered Godot 4 with C# and a native voxel extension. That would provide scene editing and a mature UI system, but would also require a Windows export template, managed runtime and an interface between voxel storage, mesh upload and collision rebuilds. In this compact game, C++17, raylib 5.5 and Bullet 3.24 keep those operations together. Assets are built from geometry, shader code, fonts and synthesized PCM. There is no network, account, browser or managed runtime requirement.

The Makefile compiles the game as one translation unit with separate subsystem headers. Third-party libraries are built or linked separately. The top-level session owns one active game. A fresh game replaces it on map reset or successful restore. Objects unregister themselves from Bullet before the world is destroyed.

## From an impact to a falling roof

1. **Address the hit.** `grid.h` stores 256 × 80 × 256 cells in 1,280 contiguous chunks of 16³ cells. A cell is 25 cm across. A byte selects a material and finish. A grid ray uses three-axis boundary traversal. A Bullet ray finds nearer moving objects.
2. **Change the field.** `tools.h` selects the shape, reach and power of the cut. `physics.h` filters it by material and records removed cells. Brick edges vary, concrete needs a stronger tool and intact steel resists blasts. Construction rasterizes a strip through consecutive face-connected steps.
3. **Check support.** Search the six neighbors of the edit fringe. Each search stops at bedrock or a component proven grounded during that batch. Exhausting a search identifies a complete disconnected component. The support rule is binary. Even one connected cell can carry a building. There is no load or bending stress model.
4. **Create debris.** Calculate a density-weighted center of mass. Merge runs into boxes and make one Bullet compound rigid body per detached section. Very small fragments can become effects or expire. A subsequent strike on rubble uses the inverse body transform, cuts a temporary local grid and refits the connected pieces in the original pose. Heavy contacts can trigger a new edit.
5. **Rebuild locally.** Mark touched chunks and boundary neighbors for face and occlusion changes. Merge matching exposed faces using material and four corner occlusion values. Larger batches use three CPU workers, including the calling thread. Buffer uploads and Bullet shape replacement stay on the main thread. Static collision merges adjacent solid volumes independently of color. Bullet uses its dynamic AABB tree and sleeping for inactive debris.
6. **Draw.** `render.h`, `shaders.h` and `models.h` perform camera culling, a cached orthographic sun pass, material shading, procedural sky and haze, the foreground tool pass and scaled presentation. World edits invalidate the shadow cache. Moving objects refresh it at a reduced cadence on Balanced. Shadows can be disabled. The HUD renders at window resolution.

## Interacting systems

- `vehicles.h` applies four suspension probes, lateral traction, engine force, steering and braking to a dynamic chassis. Yaw is free, pitch and roll are constrained. A forward contact strip tests cell damage using speed and vehicle mass. Kinematic fork, blade, bucket and bed shapes can move dynamic props. The two arm segments follow the bucket controls.
- `effects.h` synthesizes original sound banks at launch, including per-material impacts, resonances, breakage, tools, wind and engines. A small voice pool varies pitch, gain and stereo pan with listener direction and distance. An upward ray attenuates wind indoors and changes impact resonance. Smoke, sparks and fragments share a particle budget.
- `tools.h` updates a bounded list of burning cells. Fuel expires, wet surfaces can go out and burning cells can ignite combustible neighbors. Removal reuses normal support checks. The grabber applies a capped spring force. Heavy objects require a vehicle.
- `yard.h` and `sites.h` construct authored layouts from shared architectural parts. `jobs.h` evaluates radio collections, vehicle gates, freight location, demolition volumes, elapsed time and usage counts. Completion depends on world state and player actions.
- `session.h` and `ui.h` route input, menus, settings, markers and HUD. Simulation time is subdivided for long frames. Bullet uses 60 or 90 Hz steps. The game pauses on focus loss.
- `storage.h` run-length encodes the chunk data and serializes the remaining world state. Each file has a version tag and corruption checksum. It verifies a temporary file before rotating the old file. Restore checks size and object counts before swapping in the loaded world. These local files use the build's native layout and should be treated as private save data.
- `check.h`, `tests.h` and `main.cpp` include the simulation suite and render benchmark. See [TESTING.md](TESTING.md) for what the tests establish.
