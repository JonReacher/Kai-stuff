# LOCKDOWN session handoff

## Current release

[Lockdown.html](Lockdown.html?raw=true) contains the playable offline game. It is **104,095,688 bytes**. Its SHA-256 is `293af8a30459d61e79d45f886dcbbb90d19c889bc03e2591c1042ada7b197968`.

Choose **Armory → MP7 A1 → Try at range**. Hold fire for 900 rpm. The [firing timer](tools/release/armory/ammo.mjs) carries the fractional interval into the next frame. [Ballistics](tools/release/incident/ballistics.mjs) rolls armor penetration separately for each armored torso hit. The [player guide](README.md#armory-and-saves) lists the damage rules.

To reimport the supplied `hk_mp7_a1.glb`, run `python3 tools/release/armory/models.py /path/to/weapon-files mp7` and then `ONLY=mp7 python3 tools/release/armory/thumbnails.py`. To keep the standalone game under 100 MiB, the build stores the sound bank as compressed differences between samples. The [release test](tools/release.test.mjs) verifies byte-for-byte recovery of the original WAV.

The [first aid update](README.md#bleeding-and-first-aid) lets players sprint after using a tourniquet and reduces movement speed by 15%. The [Armory catalog](tools/release/armory/catalog.mjs) defines the medkit price, healing and hold time. The [career save](tools/release/armory/career.mjs) treats a missing `medkits` count as zero. A completed treatment consumes one kit immediately, so restarting a mission preserves only the unused kits.

Choose **Deploy → Location → Westbridge Gym**. The [gym pack](tools/release/gym/gym.bin) holds the source wall coordinates, court footprint and floor texture. [Layout](tools/release/gym/layout.mjs) supplies geometry and collision from the same plan. [Space](tools/release/gym/space.mjs) handles doors, the map and spawn selection. Each opening has two sliding leaves. The first half of the door array records one leaf per opening for replay. [Scene](tools/release/gym/scene.mjs) draws the maple finish, wired glass and steel kick plates on a shared texture. [Mission](tools/release/gym/mission.mjs) manages the sweep, casualty reports, armor, vest and handoff. See the [player guide](README.md#westbridge-gym).

The [sound mixer](tools/release/incident/audio.mjs) uses 71 edited clips generated with OpenAI Sound, including a new blast. The suppressed takes use short, filtered versions of the corresponding stock transients and a mechanical action layer. The [bank](tools/release/incident/weapons.wav) uses a 44-byte WAV header and mono 44.1 kHz PCM16 samples. The [clip map](tools/release/incident/weapons.json) stores offsets and durations in seconds. Keep the WAV header format and clip keys when editing the bank. The mixer reads PCM directly, so remove extra metadata chunks before replacing the file.

Each weapon family has three stock reports and two suppressed reports. The short, long and rail suppressors retain about 61%, 49% and 54% of the direct gain respectively, with different frequency cutoffs. The room adds short reflections and a diffuse tail. Reloads follow the simulation clock, so firing and first aid can interrupt later cues. The three Sound sliders feed a shared output limiter. Footsteps use distance after collision resolution, with per-actor sample variation and a separate running layer. Indoor and outdoor ambience crossfade at the listener.

The **Colt 1911** is available in the Armory and Sandbox. It uses the supplied `colt_1911.glb` with a separate slide, trigger and magazine. The [importer](tools/release/armory/sidearms.py) aligns the sights and identifies parts by connected geometry. To regenerate only this pistol, run `python3 tools/release/armory/models.py /path/to/weapon-files m1911` followed by `ONLY=m1911 python3 tools/release/armory/thumbnails.py`.

**Settings → Gameplay → Blood** is available from the title and pause menus. The slider maps four positions to saved `bloodLevel` values of 0 for None, 0.5 for 1/4, 1 for Half and 2 for Full (default). Existing preferences keep their values. The renderer divides by two to get the fraction for spray density, wall runs, mist area, drip frequency and pool area. None hides existing marks and skips new effects. The wound simulation is independent of this setting.

The [blood effects](tools/release/incident/blood.mjs) trace up to 10 m from the hit along the connecting shot. The mall uses the original instance transforms before WebGL visibility culling. The restaurant uses the current door transforms. Spray follows the shot across the surface and drips run down the face. Each character has up to four impact sprays and eight follow-up drips per deployment. The first hit can leave a small mark. Each fall can produce smears and one pool at the wounded joint. Later hits cannot replenish the supply or reset the pool. Both renderers reuse the same generated artwork. The [projection tests](tools/blood.test.mjs) cover impact height, angle, cover, moving doors, floors and pool growth.

The [wound simulation](tools/release/incident/wounds.mjs) applies one wound per shot after all pellet hits are counted. [Weapon damage](tools/release/armory/catalog.mjs) uses a 100 HP baseline or 120 HP with armor. The [damage map](tools/release/incident/damage.mjs) uses the animated skin for player shots and a height and lateral offset test for incoming shots. A single head hit is lethal. Neck hits deal 1.65–1.85× base damage. The [SVG](tools/release/incident/damage-map.svg) appears in Gameplay settings. The [downed state](README.md#damage-and-downed-suspects) starts at 27 HP for suspects and bleeding officers. The [first aid controls](README.md#bleeding-and-first-aid) work during combat and handoff. The [muzzle flashes](tools/release/incident/flash.mjs) use a brief bloom on CPU and WebGL. The [laser](tools/release/aim/laser.mjs) joins the projected rail emitter to the sight ray. [Recoil](tools/release/armory/view.mjs) moves the gun and hands back together.

[Aim and sensitivity](README.md#aim-and-sensitivity) covers the shared title and pause menu, separate input rates, stick filtering and optional weighted aim that returns to center. The [aim code](tools/release/aim/) uses one projected point for the sights, targeting ray and HUD. The [graphics pass](tools/release/graphics/) adds the fitted lights, CPU row culling and mall finishes. Fast and CPU use alternative triangle indices generated with meshoptimizer at build time. Original retains all of the packaged geometry.

Choose **Armory → Custom Glock → Try at range** to test a displayed build for free. The [Sandbox picker](tools/release/armory/sandbox.mjs) allows all eleven weapons and compatible parts without a purchase. The .38 Special takes only sights and barrels. Version 3 careers store ownership per gun. Existing compatible fits carry forward, and unmounted parts go to the equipped gun or the first compatible gun. The armory uses the active weapon configuration for its stats and layered preview. Version 1 careers keep both parts of the former sight and laser bundle. See [Armory and saves](README.md#armory-and-saves).

Choose **Deploy → Location → McDonald’s** for the barricaded suspect mission. The suspect patrols one of four rooms, reacts to a breach and can move to cover. Both drive-through windows are boarded in missions. **Redeploy** picks a different room. Sandbox still has an empty restaurant for practice. See [Handoff and score](README.md#handoff-and-score) for the timing rules.

The production build uses [the armory](tools/release/armory/), [the restaurant](tools/release/restaurant/), [the mission logic](tools/release/incident/mission.mjs), [ballistics](tools/release/incident/ballistics.mjs) and [sound](tools/release/incident/audio.mjs). The standalone page embeds the new binary packs as text blocks outside the JavaScript module. The hosted build loads the corresponding content-hashed files in `dist/assets/` on demand. Copy the entire `dist/` directory when hosting. Both builds use the same player code. Careers use the `lockdownCareer.v1` local storage key. Export before changing the site's origin or the offline file's path.

### Checking this release

The Node tests cover stock and fully fitted weapons in both detail levels, controller settings, free aim, light rendering, grade boundaries, preservation of earlier earnings, save restoration, replay payouts, stock purchases, sight alignment, ammunition, all four barricade locations, restaurant collision and pack integrity. Gunplay checks cover suspect tracking, pellet impacts, near misses, suppression and the sound of gunfire indoors and outdoors. After the normal build and tests below, run these checks with Python Playwright and Chromium. They use temporary browser profiles and loopback servers.

```sh
ALL_LOADOUTS=1 node --test tools/view.test.mjs  # Optional full check of 3,025 builds at both detail levels
MODE="CPU Original" python3 tools/release/checks/gym.py
python3 tools/release/checks/audio.py
MODE="CPU Original" python3 tools/release/checks/combat.py
MODE="CPU Original" python3 tools/release/checks/aim.py
python3 tools/release/checks/armory.py
MODE=CPU python3 tools/release/checks/restaurant.py
MODE=Original python3 tools/release/checks/restaurant.py
python3 tools/release/checks/hosted.py
```

### CPU measurements

The comparison used the issued Glock in Chromium at 960 × 540, Auto, four reported hardware threads and 4 GB of reported memory. Three repetitions used 84 moving frames per scene after warmup, reversing the run order once. Each scene produced identical frame hashes across the three runs of its own build. The median across 1,260 moving frames per build fell from 43.2 ms to 27.8 ms. Timings include simulation and rendering and exclude animation frame pacing. Actual hardware performance varies.

| Scene | Armory median | Updated median |
| --- | ---: | ---: |
| Free exploration | 45.1 ms | 28.6 ms |
| South entrance | 38.3 ms | 23.8 ms |
| Firing range | 36.9 ms | 24.9 ms |
| Restaurant | 54.4 ms | 43.0 ms |
| Physics | 38.1 ms | 24.4 ms |

The WebAssembly memory per renderer instance was 179 MiB throughout the run, previously 214 MiB at the start and 224 MiB after loading the restaurant. To compare with the earlier Armory release from this project directory, save the earlier HTML in the ignored build directory and run the timing check after a build.

```sh
git show 671fa7c:games/LOCKDOWN/Lockdown.html > .release/armory-baseline.html
BASELINE=.release/armory-baseline.html LAPTOP=1 WIDTH=960 SAMPLE=84 python3 tools/release/checks/stops.py free entry range restaurant physics
```

### Reimporting artwork

The checked-in model packs and inspection images are sufficient for ordinary builds. Only reimport when changing assets. The optional scripts use NumPy, SciPy, Pillow, meshoptimizer 0.2.30a0 and Playwright with Chromium. The restaurant lighting bake also uses embreex 4.4.0.post1. Supply the original files in place of the example paths. The optional custom pistol importer checks the hash of `pistol_9mm_custom.glb` before selecting parts.

```sh
python3 tools/release/armory/models.py /path/to/weapon-files
python3 tools/release/armory/pack.py /path/to/optics-and-revolver
python3 tools/release/restaurant/pack.py /path/to/gm_mcdonalds.glb
python3 tools/release/gym/pack.py "/path/to/16RA Gym.glb"
python3 tools/release/restaurant/lighting.py
python3 tools/release/armory/thumbnails.py
```

The weapon importer removes accessories and enclosed components, aligns the sights, and packs vertex attributes and textures for the game. Some meshes use constrained simplification. The restaurant retains its original surfaces with separate interactive door meshes and a new glass material. The [asset notes](README.md#assets-and-credits) list attribution and licensing information.

## Previous incident release

[Lockdown.html](Lockdown.html?raw=true) includes the incident update and runs offline. It is **19,454,690 bytes**. Its SHA-256 is `d9628a4fc2f6df7435391fe3698ba4ed5f691e031703035e44f266ce1bbdf470`.

See the [player guide](README.md#mission) for witness reports, staged surrender, limited ammunition, the handoff, scoring and 5× replay. The [tutorial](README.md#training-and-sound) links six Sandbox exercises. The new [release scripts](tools/release/incident/) use the verified laptop module as their input. The English voices are stored together in `dialogue.mp3`, with clip offsets and lengths in seconds in `dialogue.json`. Both are embedded during the build.

All 74 Node tests passed at that stage. The checks cover witness conditions, genuine and false surrender, handoff inputs, scoring, replay, lesson progression, footstep direction and timing, the finite reserve and the embedded audio.

## Previous laptop release

The main and pause menus share [the new cover](public/cover.webp) and [menu styles](src/menu.css). The HUD, tactical map, panel controls and tab icon use blue accents. All other bytes in the HTML match release `9996d97`.

On a **ThinkPad T450s**, use Fast, Auto and reflections off. Auto targets 30 FPS. The scale controller samples about once a second. It drops quality on sustained slow frames, reacts faster below 26 FPS and only steps up after four good samples in motion. At 16∶9 the starting buffer is 1152 × 648 on WebGL and 1024 × 576 on CPU. Auto ranges from 704 × 396 to 1280 × 720, capped at the viewport size. Other aspect ratios use the same pixel budgets. Selecting a fixed scale restores the original device-pixel-ratio behavior. A one-time migration switches previously saved Fast + Native to the laptop defaults. Other manual presets remain in place.

Fast skips multisampling and renders glass fronts once. A contact shadow and downlight texture uses the existing collision footprints. The CPU path bakes these lights into the ground floor tiles before mipmapping. WebGL shades both floors, filters skylight shadows and adds a view-dependent sheen. The parking sky is computed once per arrival and sampled on the original sphere. The CPU path can keep worker scenes across Auto scale changes and transfers reusable command buffers. Auto limits a four-thread machine to one helper instead of two. Each helper holds its own copy of the scene.

### Checking the laptop release

Run the build and Node tests below first. The Chromium scripts use Python Playwright, NumPy and Pillow. Set `CHROMIUM` if the executable differs from `/usr/bin/chromium`. Run timing checks separately from other browser jobs.

```sh
AUTO=1 EMULATE=4 MODE=Fast python3 tools/release/checks/play.py
AUTO=1 EMULATE=4 QUICK=1 MODE=forcegpu python3 tools/release/checks/play.py
WIDTH=768 python3 tools/release/checks/gl.py
python3 tools/release/checks/sim.py
LAPTOP=1 WIDTH=1600 SAMPLE=72 python3 tools/release/checks/stops.py
python3 tools/release/checks/summary.py
```

All 55 Node tests passed with the new menu. Offline Chromium checks covered both menus at 14 viewport sizes, mission launch, video defaults, scale changes, resume and return to the main menu.

For the original laptop release, offline Chromium ran all ten Sandbox scenarios on CPU, plus the shooting range and Free Play on forced software WebGL. In 21 fixed views at 768 × 432, rendering with and without WebGL multi-draw matched pixel for pixel. The WebGL checks used SwiftShader to verify correctness. Fast normally avoids this software backend. The browser blocked direct file navigation, so the offline checks supplied only the HTML response.

A separate 1600 × 900 CPU-only mission test reached the south doors, entered the mall, switched render scales while paused and resumed. The counter showed 28 FPS outside and 16–18 FPS inside at sampled moments. The CPU fallback did not sustain the 30 FPS target in the busy entrance.

The CPU timing comparison replays the same camera moves and simulation steps using each build’s starting defaults. It bypasses animation-frame scheduling, so automatic scale changes and display refresh are outside this measurement. Chromium reports four hardware threads and 4 GB of memory for this check. This is a software benchmark on a cloud CPU. The physical T450s, its graphics driver and controller have not been tested.

The [recorded CPU run](tools/release/checks/laptop.csv) compared Smooth at 1600 × 900 with reflections on and the laptop release at its 1024 × 576 CPU starting scale with reflections off. Each ran 72 moving frames per scene. The new lighting changes the rendered pixels. The separate simulation comparison matched navigation, ray tests and sampled game state in five scenarios.

| CPU measurement, in milliseconds | Smooth | Laptop |
| --- | ---: | ---: |
| Free Play, mean moving frame | 100.97 | 66.43 |
| South Entrance, mean moving frame | 69.92 | 45.34 |
| Hit Reactions, mean moving frame | 50.93 | 28.37 |
| All 216 moving frames, mean | 73.94 | 46.72 |
| All 312 moving and stationary frames, 95th percentile | 137.60 | 92.56 |

## Source history and rebuild

The base for the earlier Smooth handoff was `45c5c24370e48e4f70d2b381b55fd945c1735f9f`. The prior handoff attributed four newer fixes to local commit `053c0f88f3f343058bae758809dca470680c406e`. The player supplied its verified HTML. The separate source checkout and its 49-test suite were unavailable. The release incorporates the fixes through the uploaded module.

**The files under `src/` predate those four fixes.** Running `npm run dev` opens that older development version. To play or compare the current game, use the checked-in HTML or `npm run preview` after a successful release build. For future work in the modular sources, reconcile them with the uploaded module and the release passes before making a new release.

From `games/LOCKDOWN`, use Node.js 22.12 or later, npm and Python 3. The verified environment used Node 24 and Python 3.12. WABT 1.0.39 is pinned in the npm lockfile.

```sh
npm ci
npm run build
npm test
sha256sum Lockdown.html
```

1. Vite and `tools/offline.mjs` package the current menu, assets and notices in `.release/source.html`. The package step checks that input before using the newer module. The source-only command `npm run build:source` stops here and also writes the older build to `dist/`.
2. [tools/release/build.py](tools/release/build.py) inserts the compressed JavaScript module from `053c0f8.js.gz`. This pairs the uploaded game module and its embedded WebAssembly with the current menu in `.release/uploaded.html`.
3. `band.py` and `first.mjs` rebuild the first optimization pass as `.release/before.html`. This step adds scanline workers, WebGL visibility checks, lighting and HUD optimizations, and the tactical map colors from [support.js](tools/release/support.js).
4. `smooth/raster.py` and `smooth/build.py` apply the stutter fixes. The Smooth module with the current menu is saved in `.release/smooth.html` for comparisons.
5. [laptop/build.mjs](tools/release/laptop/build.mjs) applies the video settings, CPU worker, lighting and sky changes to the verified Smooth module. It leaves the shell, assets and license notices alone.
6. [incident/build.mjs](tools/release/incident/build.mjs) applies the gameplay, audio, armory, restaurant, aim and graphics changes to the verified `.release/laptop.html`. The build removes the compass, location and stance displays and replaces the crosshair with the optional aiming dot in both HTML shells. It checks the final digest before replacing `Lockdown.html` and installs the same JavaScript in the hosted `dist/` output. Generated intermediates are disposable. No earlier workspace, ZIP or Git history is needed.

| Recreated file | Bytes | SHA-256 |
| --- | ---: | --- |
| Uploaded module with current menu | 19,131,116 | `6b00021688a82241278280ebb68e8baca4f7bb4fd5b3c07bd107f181c7fbb940` |
| First optimization | 19,081,499 | `699960becbca1e98c0923e93bec070dcf4c86e304822cadffc3e84091689f301` |
| Smooth | 19,092,668 | `4566ddbd5109f9debd67372d084470ef3c7a703ebb82eacc31c37d762fc78dde` |
| Laptop | 19,104,043 | `6a7bb12c7f68f90a4e027bc1fe8a1e62a30e3964274307e315420c197c8ad7fb` |
| Armory update | 81,561,158 | `17b7634937af8a175247da8ad79e5762921a70b5043c15438147f529031e5fce` |
| Aim and graphics | 86,718,940 | `65aa7c2474ee77eb3afcb013f7bb0d5cd451a37f7bed6e14a2a83bc8af768ef7` |
| Loadouts and barricade mission | 87,451,206 | `a4fd28e2346b852df746e1f375b24c6208d59a27ad36d23cba5c7e63d2b5921d` |
| Sandbox and gunplay | 87,408,506 | `e7302e08602f9ab69138c56ba10bcb887fcf3a53df8d09a8c865b25efab4ec2b` |
| Gunfire and first aid | 87,420,031 | `2fc1452c38af3bea3ce80459a71256b6ed0ac1cc3cc82c796121af1bf91d85ff` |
| Display collisions, blood and gunfire | 87,424,256 | `499f86da07ad3c37f9013dfa97b4c51a8735026417f1a9f148b5f969652379eb` |
| Gunplay, containment and barricade | 87,435,840 | `413c94d6fba616c32702fbea811de126a7fae2d58c2f257b81d758bbbb858501` |
| Handoff, bleeding and recoil | 87,436,780 | `aad7baa3cb3657984070828d16262441bfca267a8a8bf1e0c2b72fe97f2dc742` |
| Directional blood effects | 87,447,890 | `c3636e09ee48e1a1f1ba5eaa218c8da90ba14fe864e040ad6e27593258711a5e` |
| Blood level slider | 87,449,522 | `69f92cb6db13dadb3e4d6664a8578521be347931dc133e9c15a58ab2760a509c` |
| Colt 1911 | 88,601,052 | `8e1cba6f55dcb2969d9d861aca9132d2ccebb3e52c73f13346b7f099903081c7` |
| Weapon audio | 100,291,267 | `6e209869e599743dd1e7484a7676fb7c5423ae5b0b88aabaf16f45d97ce84dc7` |
| Sound mix | 104,323,837 | `9a48fdfab6e1924874753b895a307faca3d00425c4e591eadd744191a000b440` |
| Westbridge Gym | 104,701,372 | `15caf827118b342c50ed0878d3de0b90c35424fe7bb3cd1988f697426dbe81d5` |
| Medkits and tourniquet movement | 104,716,666 | `8c49a6873059953df96b232ccdd2725eef1a4a8ace15e100182a4301a0d3cb92` |
| MP7 A1 | 104,095,688 | `293af8a30459d61e79d45f886dcbbb90d19c889bc03e2591c1042ada7b197968` |

The transformations depend on specific bundle identifiers and WebAssembly layouts. A digest failure signals a changed input or output. Inspect the differences before updating the transformations, release checksum and tests. Recompiling the older `src/fast.c` alone cannot reproduce the released renderer.

## Previous Smooth release

The Smooth version used Fast, Native and reflections on by default. The previous laptop report described stutter on a Yoga C740 even with reflections off.

### What changed in Smooth

- **WebGL** keeps the crowd index buffer resident, submits consecutive ranges of visible characters and skips obscured characters using conservative bounds. It uses ordinary indexed draws when multi-draw is unavailable. It also skips groups of scenery outside the view and compiles materials during loading.
- **CPU renderer** distributes full-resolution rows among the main thread and up to three workers, balances row ranges by measured work and keeps each worker's stationary color and depth cache. Packed commands reduce per-frame allocations. Bounds tests reject static geometry outside a worker's rows. If workers fail, rendering continues on the main thread. Each extra worker reserved about 165 MiB of WebAssembly memory in the 1080p mall test.
- **Simulation** groups collision boxes for ray tests and stores navigation links contiguously. The original intersection rules and path traversal order are preserved.

### Historical verification

The 48 tests at that revision included 44 tests of the existing source tree and four release checks covering the file digest, embedded assets, WebAssembly exports and scanline rendering. The previous handoff's 49-test result applies to the earlier local source revision.

The final comparison used Fast, Native, reflections off and 1920 × 1080 in cloud Chromium. Both versions followed the same input sequence in Free Play, South Entrance and Hit Reactions. Times are milliseconds per frame. Lower is faster.

| CPU fallback measurement | First optimization | Smooth release |
| --- | ---: | ---: |
| Mean across 432 moving frames | 29.08 | 25.15 |
| Mean first frame after 48 stops | 50.35 | 28.12 |
| Mean across 144 subsequent still frames | 12.95 | 9.90 |
| 95th percentile across all 624 frames | 48.87 | 36.30 |

All 21 sampled CPU frame hashes matched. Across 21 fixed WebGL views, all 43,545,600 pixels matched. WebGL buffer updates fell from 4,909,678 to 1,442,596 bytes. The comparison used software WebGL with the Fast hardware selection path simulated. These figures measure the cloud runs and do not predict laptop FPS. Results are recorded in [frames.csv](tools/release/checks/frames.csv) and [webgl.csv](tools/release/checks/webgl.csv).

Offline Chromium passed all ten Sandbox scenarios on both renderer paths, including shooting and reloading. The checks also covered the entrance transition, resizing, pause, quit, blocked or failed workers and missing multi-draw support. Browser policy blocked direct file navigation, so the offline test supplied the HTML as the only page response. Separate deterministic comparisons matched navigation trees, ray tests and sampled simulation state in five scenarios. The physical controller, the player's browser and the laptop GPU remain unverified.

Optional browser checks use Python Playwright, NumPy, Pillow and Chromium. Set `CHROMIUM` if the executable differs from `/usr/bin/chromium`. Run these after the release build, one at a time for comparable timing. The comparison scripts serve the files on loopback and write temporary results under `.release/`.

```sh
python3 tools/release/checks/play.py
HISTORIC=1 python3 tools/release/checks/gl.py
python3 tools/release/checks/sim.py
python3 tools/release/checks/stops.py
python3 tools/release/checks/summary.py
```

## Behavior carried forward

- The AUG pivots at the stock in front of the suspect's shoulder. Hand placement and muzzle flash follow the pose. Pistols and rifles stop the suspect with one head or neck hit or two body hits. Shotgun pellets deal fractional damage.
- Menus filter duplicate pointer clicks. Fullscreen activation is guarded during the transition and for 300 ms afterward. Deploy, restarts and redeployments show the briefing. Back cancels. Both menus use a bracketed title, a black selection strip and a separate Controls entry.
- The mall mission starts outside the south entrance. The mall has two floors, escalators, 37 independently evacuating civilians and a randomized suspect and weapon. An aware, aligned suspect needs at least 450 ms before firing on a new target. Bursts, surrender and ragdolls are preserved. Glass permits sight and shots while blocking movement. The 15 m surrender distance is independent of rendering distance. Clarity beyond 15 m matters to the player.
- Sandbox includes Free Play, South Entrance, Movement, Firing range, Glass, Two Floors, Evacuation, Surrender, Suspect Behavior, Hit Reactions and McDonald’s. The suspect weapon may be chosen or randomized. Tab, unassigned Y or the Sandbox pause menu opens the picker. Health recovery, targets and persistent results stay in Sandbox.
- Backtick pauses. Esc exits fullscreen and may release capture. A recapture click must never shoot. Xbox A selects in menus only. GameSir G7 Pro L5 and R5 toggle lean directly if exposed, or through D-pad left and right in GameSir Nexus. The [README](README.md) lists keyboard, controller and touch controls, asset credits and license notices.
