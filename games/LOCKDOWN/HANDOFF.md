# LOCKDOWN session handoff

## Current release

The main and pause menus share [one cover](public/cover.webp) and [one stylesheet](src/menu.css). A blue outline marks the officer aiming a Glock and a red outline marks the suspect holding an AK. Both figures are faceless. The buttons sit between them in landscape and above them in portrait. A single black strip marks the selection.

The player uses the downloaded, self-contained HTML offline on a Lenovo Yoga C740 with 12 GB of RAM and a 1.60 GHz Core i5. They reported stutter with **Fast**, **Native** and **floor reflections off**. The performance pass kept graphics settings, resolution, gameplay and controls intact. Further performance on the laptop is unverified.

- [Lockdown.html](Lockdown.html?raw=true) is the playable file in [JonReacher/Kai-stuff](https://github.com/JonReacher/Kai-stuff/tree/main/games/LOCKDOWN).
- Size is **19,091,091 bytes**. SHA-256 is `1b3b464e9f376b0b82a86d630daf7c8c6808902e60a2254b606c555fcadbef53`.
- Only the menu CSS and embedded cover changed from the performance release (`22bc90d`). The game module, packed assets and notices are byte-identical to that build. The player needs only the HTML.
- Fast prefers hardware WebGL 2 and falls back to WebAssembly SIMD. The counter shows **WEBGL** or **FAST** respectively. The player's actual renderer is unknown. **Original** requests WebGL 2. Native remains the default scale. Reflections are enabled by default and can be turned off. A different local filename may have separate browser settings.

## Source history and rebuild

The performance release was based on `45c5c24370e48e4f70d2b381b55fd945c1735f9f`. The prior handoff attributed four newer fixes to local commit `053c0f88f3f343058bae758809dca470680c406e`. The player supplied its verified HTML. The separate source checkout and its 49-test suite were unavailable. The release incorporates the fixes through the uploaded module.

**The JavaScript under `src/` predates those four fixes.** Running `npm run dev` opens that older development version. To play or compare the current game, use the checked-in HTML or `npm run preview` after a successful release build. For future work in the modular sources, reconcile them with the uploaded module and the two optimization passes before making a new release.

From `games/LOCKDOWN`, use Node.js 22.12 or later, npm and Python 3. The verified environment used Node 24 and Python 3.12. WABT 1.0.39 is pinned in the npm lockfile.

```sh
npm ci
npm run build
npm test
sha256sum Lockdown.html
```

1. Vite and `tools/offline.mjs` package the menu, assets and notices in `.release/source.html`. The package step checks that input before using the newer module. The source-only command `npm run build:source` stops here and also writes the older build to `dist/`.
2. [tools/release/build.py](tools/release/build.py) inserts the compressed JavaScript module from `053c0f8.js.gz`. This pairs the updated menu with the uploaded module and its embedded WebAssembly in `.release/uploaded.html`.
3. `band.py` and `first.mjs` rebuild the first optimization pass as `.release/before.html`. It added scanline workers, WebGL visibility checks, and lighting and HUD optimizations.
4. `smooth/raster.py` and `smooth/build.py` apply the stutter fixes. The build checks the final digest before replacing `Lockdown.html` and installs the same JavaScript in the hosted `dist/` output. Generated intermediates are disposable. No earlier workspace, ZIP or Git history is needed.

| Build stage | Bytes | SHA-256 |
| --- | ---: | --- |
| Uploaded module with new menu | 19,129,545 | `5479f293c38e196779b1987ed56e2feba3100d895a4d638fef0ecded0c5deacf` |
| First optimization | 19,079,922 | `1bc082b3f6dff01b0054db6ddc12def23231c6a939b97c5247b12ca7c3e69bff` |

The transformations depend on specific bundle identifiers and WebAssembly layouts. A digest failure signals a changed input or output. Inspect the differences before updating the transformations, release checksum and tests. Recompiling the older `src/fast.c` alone cannot reproduce the released renderer.

## Performance improvements carried forward

- **WebGL** keeps the crowd index buffer resident, submits consecutive ranges of visible characters and skips obscured characters using conservative bounds. It uses ordinary indexed draws when multi-draw is unavailable. It also skips groups of scenery outside the view and compiles materials during loading.
- **CPU renderer** distributes full-resolution rows among the main thread and up to three workers, balances row ranges by measured work and keeps each worker's stationary color and depth cache. Packed commands reduce per-frame allocations. Bounds tests reject static geometry outside a worker's rows. If workers fail, rendering continues on the main thread. Each extra worker reserved about 165 MiB of WebAssembly memory in the 1080p mall test.
- **Simulation** groups collision boxes for ray tests and stores navigation links contiguously. The original intersection rules and path traversal order are preserved.

## Verification

All 49 repository tests passed, including five release checks for the file digest, embedded menu art, asset pack, WebAssembly exports and scanline rendering. Offline Chromium checks covered the main and pause menus at 14 viewport sizes, mission launch, pause, settings, resume, return to the main menu, Spanish labels and switching between an emulated gamepad and keyboard.

The performance release comparison used Fast, Native, reflections off and 1920 × 1080 in cloud Chromium. Both versions followed the same input sequence in Free Play, South Entrance and Hit Reactions. Times are milliseconds per frame. Lower is faster.

| CPU fallback measurement | First optimization | Current release |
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
python3 tools/release/checks/gl.py
python3 tools/release/checks/sim.py
python3 tools/release/checks/stops.py
python3 tools/release/checks/summary.py
```

## Behavior carried forward

- The AUG pivots at the stock in front of the suspect's shoulder. Hand placement and muzzle flash follow the pose. One confirmed head or neck hit stops the suspect. Shoulder and torso hits retain the two-hit rule.
- Menus filter duplicate pointer clicks. Fullscreen activation is guarded during the transition and for 300 ms afterward. Deploy, restarts and redeployments show the briefing. Back cancels. Both menus retain the bracketed title and separate Controls entry.
- The mission starts outside the south entrance. The mall has two floors, escalators, 37 independently evacuating civilians and a randomized suspect and weapon. An aware, aligned suspect reacts in about 230 ms. Bursts, surrender and ragdolls are preserved. Glass permits sight and shots while blocking movement. The 15 m surrender distance is independent of rendering distance. Clarity beyond 15 m matters to the player.
- Sandbox includes Free Play, South Entrance, Movement, Glock 17, Glass, Two Floors, Evacuation, Surrender, Suspect Behavior and Hit Reactions. The suspect weapon may be chosen or randomized. Tab, unassigned Y or the Sandbox pause menu opens the picker. Health recovery, targets and persistent results stay in Sandbox.
- Backtick pauses. Esc exits fullscreen and may release capture. A recapture click must never shoot. Xbox A selects in menus only. GameSir G7 Pro L5 and R5 toggle lean directly if exposed, or through D-pad left and right in GameSir Nexus. The [README](README.md) lists keyboard, controller and touch controls, asset credits and license notices.
