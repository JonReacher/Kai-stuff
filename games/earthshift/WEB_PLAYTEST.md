# Earthshift browser playtest

**Both commissions and the optional surface expedition passed.** The three full runs traversed the station from a new shift, checked the return journey and ended back inside. The release is a single offline HTML file with its own WebAssembly, WebGL 2 renderer, audio, type and artwork. Tests run separately from the game.

## What to expect on a laptop

The default **Adaptive** setting aims for 30 frames per second. Start with hardware acceleration enabled. Press **F3** to see the current lighting preset, actual 3D height and measured frame rate. The visor and menus use the display resolution. The 30 and 60 FPS limits pace draws while controls, simulation and sound keep running between them.

The test computer had a quota of four CPU cores and no hardware GPU. Rendering ran in software on Linux. The original Yoga C740 target and sustained frame rates on a physical integrated GPU remain **unverified**. Controller tests use standard gamepad packets and virtual devices. They cannot verify physical rumble, dead zones or wireless latency. The touch tests used browser emulation.

## Browser and gameplay checks

| Run | Commission | Instrument readings | Drive | Field tapes |
|---|---|---:|---:|---:|
| Keyboard and mouse, 30 Hz | Glasshouse | 6 of 6 | 453 m | 3 of 3 |
| Standard pad, 15 Hz | Observatory | 5 of 5 | 459 m | 3 of 3 |
| Standard pad, 60 Hz | Observatory | 5 of 5 | 457 m | 3 of 3 |

The rates in this table are simulated input clocks. The route driver sends walking, looking, tool, valve and vehicle inputs to the same WebAssembly game as the release. It advances the clock and mixer between 37 rendered checkpoints, checks the frames for content and fails on WebGL errors. Screenshots in `screenshots/web` are in-engine captures.

- Inside **Relay 09**, the tests covered the power interlock, manual hatches, moving intake cover, filter, return fitting, pressure band, network repairs and carrier lock. Both module choices survived a checkpoint restore. The two surveys reject repeat readings.
- On the **surface**, the tests covered the pressure cycle and pause, suit and rover collisions, beacon repair, approach and landing. Each drive exercised the three receiver controls, the return to base and saves on foot and in the seat. Reopening a drive keeps its position and bearing and brings Pip to rest.
- The **browser controls** ran on an isolated origin that blocked unexpected requests. Tests covered drag and captured mouse, gamepad handoff and disconnect, touch controls, portrait layout, the manual, display and audio settings, chart selection, route history and the radio archive. The camera test saves a signed photograph, pins a print in the dock and checks persistence.
- The **save tests** restored a JSON backup and an 84-byte Windows-format save written by the native test host. Previewing a save or loading a damaged one leaves the original slot intact. A separate test disabled browser storage and verified that the session could continue.
- The **recovery tests** interrupted the graphics context during a shift. The game paused, saved, reloaded when the context returned and resumed the same checkpoint. With storage, parallel shader linking, AudioWorklet and gamepad access all disabled, the game still played stereo sound and exported a shift backup.
- The **WebAssembly audio mixer** produced stereo samples at 32, 44.1 and 48 kHz through AudioWorklet. Message checks verified that each update sends 92 bytes. Firefox worklet output and WebKit master output were also sampled through a virtual audio device while starting, pausing and resuming.
- The **standalone HTML** opened from disk in Chromium 151, Firefox 153 and WebKit 26.5 on Linux. All three started a shift and offered Continue after saving and reopening. Firefox and WebKit also opened a surface checkpoint. The full suite ran on Chromium 156. These Linux browser builds do not establish compatibility with a particular Safari or Windows driver.
- The **native tests** in `sh check.sh` passed both endings, sound and the simulated 15, 30 and 60 Hz controller runs on Mesa llvmpipe. `sh build.sh` produced and verified the Windows archive. The existing downloadable Windows binaries were left untouched.

<details>
<summary>Surface capture · late-game spoiler</summary>

![Landing lights in the foreground as the crew approaches Pad 07](screenshots/web/descent.jpg)

</details>

## Rendering measurements

The production benchmark runs on a 1366 × 768 viewport with Adaptive selected, frame limit set to Display and the frame meter enabled. Each scene uses a fresh local profile, a 2.5-second warmup and 12 seconds of browser animation frames. It includes the visor, audio graph and autosave. Pip drives forward from its parking spot. The other cameras stay still.

| View | Frames | Average FPS | Median interval | 95th percentile |
|---|---:|---:|---:|---:|
| Service dock | 231 | 19.2 | 50.0 ms | 83.3 ms |
| Landing pad | 146 | 12.1 | 83.3 ms | 116.7 ms |
| Driving Pip | 121 | 10.1 | 100.0 ms | 183.3 ms |

The renderer was Chromium 156 with ANGLE SwiftShader. Adaptive recognized software rendering and selected Eco at 360p. These results describe the fallback on this host. A browser with WebGL 2 unavailable shows a setup message.

### Where the work goes

- Inside, immutable meshes stay on the GPU. Frustum and hatch visibility tests trim index lists as the camera moves. A 56 × 32 × 256 light volume records soft occlusion and reflected light. Text, dust cutouts and opaque hardware use separate passes.
- Outside, the 241 × 241 elevation grid drives the visible soil, traction, footprints and survey map. Distance changes the detail of terrain tiles and loose rocks. The environment has cached shadow maps. Lander, rover and articulated crew update their silhouettes independently.
- A separate mesh for the driver's view removes 1,360 triangles behind the dashboard. Compared with the full body, 74 paired views matched across 26,369,280 pixels. The exterior and shadow passes keep the full vehicle.
- Eco and Balanced compute the gold visor reflection only for the crew. The change preserved all pixels across 24 comparison frames, including the close-up, descent and the view from the driver's seat.
- The lock now prepares the terrain and shadows in stages while the doors are sealed. Across two cold starts per version, going from the dock to the surface, the largest browser frame gap fell from 550–600 ms to 250–284 ms. The game continues running the pressure gauge, audio and simulation during the transfer.
- The frame controller was tested at simulated refresh rates from 15 to 240 Hz, including fractional refresh, long pauses, resolution ceilings, transitions down and recovery. The still camera temporarily raises the rendering detail for a single exposure. The [signed print in the guide](screenshots/web/window-seat.png) is the PNG downloaded directly from the release file.

The isolated station benchmark at 1280 × 720 output recorded 12–19 draw calls per frame on Eco at 480p, and 15–22 on Fine at 720p. Across the dock, open corridor and air plant, the renderer submitted about 17,000–35,000 triangles per frame. The benchmark forces a pixel readback to time the work. Ordinary gameplay avoids that synchronization.

## Reproduce

Follow the [build instructions](README.md#build-and-test) first. From `games/earthshift`, run the native checks before the browser suite to include the Windows import fixture.

```sh
sh check.sh
sh build.sh
cd web
npm ci
npx playwright install chromium
npm test
node test/routes.cjs --capture
npm run bench -- --software --seconds=12
npm run bench:renderer -- --software --eco --frames=18
npm run bench:renderer -- --software --frames=7
```

The captured frames go under `build/web-frames`. Set `CHROMIUM_PATH` to select an installed Chromium executable. To measure a laptop, leave the benchmark tab in the foreground, confirm the output names the intended GPU and run on both AC and battery power.

```sh
npm run bench -- --headed --size=1920x1080 --seconds=30
npm run bench -- --headed --size=1920x1080 --preset=fine --seconds=30
```

For longer runs, check F3 again after walking the open corridor, looking into the grow lights, observing touchdown and driving through the hills. Those views exercise different parts of the renderer. The benchmark uses temporary profiles and sends no measurements off the machine.
