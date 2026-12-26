# Earthshift

The last crew left Lunar Relay 09 on standby. As its maintenance engineer, bring the station back into service and commission a Glasshouse or an Observatory. Take your time. There are no enemies, timed failures or survival meters.

[Download the browser game](Earthshift.html?raw=true) · [Field card](Earthshift-Field-Card.pdf?raw=true) · [Windows edition](#play-on-windows) · [Build and test](#build-and-test)

[![Earthshift at the service dock window, with Begin shift selected](screenshots/web/title.jpg)](Earthshift.html?raw=true)

## Play in a browser

Save **[Earthshift.html](Earthshift.html?raw=true)** and double-click it. If GitHub shows the source or a preview, choose **Download raw file**. All the code, art, type, voices and music are in this file. You can play offline. Use a current browser with WebGL 2, WebAssembly and hardware acceleration enabled.

Choose **Begin shift**. Look down and a little to the left. Aim at the first gray patch on the deck, press **2** for the vacuum, then click once. Keep the nozzle on it until it stops. Listen for Lin on the suit radio. If you miss a message, open **J → Radio** to read it or play it again.

The [two-sided field card](Earthshift-Field-Card.pdf?raw=true) has a fillable checklist and a map drawn from the game terrain. Print it on A5 or keep it beside the game. Save side B for after your first shift.

The hardware works by touch. Get close enough for your glove to reach. A tap starts the cleaning tools and the mechanical tools. Look away to stop. The ARC-9 works at a distance. Wait for a fault code on its screen and pulse once. The small buttons below each terminal switch between **STAT**, **NET** and **LOG**. A lit **GO** releases a hatch.

| Service dock | Air plant |
|---|---|
| ![Gloved hands, dust on the deck and an unpowered hatch](screenshots/web/dock.jpg) | ![Turning the return wheel and watching the gauge](screenshots/web/manifold.jpg) |

### Browser controls

| Action | Mouse and keyboard | Standard gamepad |
|---|---|---|
| Walk and look around | WASD and mouse or arrow keys | Left and right sticks |
| Move faster or crouch | Hold Shift or toggle C | Click left stick while moving forward or click right stick |
| Use the equipped tool or touch a control | Left click | RT |
| Select the tool needed at the crosshair, then use it | E or Space, then again | Choose from the case, then RT |
| Turn a valve or pull an isolator | Hold left mouse and drag across or down | Hold RT and move right stick |
| Focus on a reading | Hold right mouse or Z | Hold LT |
| Open the case, equip or move a tool | Tab, left click, right click | View, A, X |
| Select a slot or cycle | 1–6 or wheel | LB and RB |
| Scanner, stow or suit lamp | Q, R, F | X, B, Y |
| Work order or map | J | D-pad up |
| Show a bearing to the next job | H or raise scanner | Raise scanner |
| Field camera, zoom, shutter | P, wheel or −/+, click or Enter | D-pad down, bumpers, RT |
| Pause, menu tabs | Esc or K, Q and E in menus | Menu, bumpers |
| Manual, mute, graphics, frame meter | F1, M, F2, F3 | Pause for manual or settings |

If the browser leaves your cursor visible, drag to turn and click to use a tool. You can choose **Settings → Suit → Drag to look**. Touchscreens have a left stick, drag to look, and a hand button that selects the right tool on the first tap. See **Field manual → Touch** for the symbols.

### Keeping your shift

The game saves locally while you work, on pause and when you leave. It keeps one active shift. **Continue** puts you in the last bay or back on the surface. The rover resumes at rest. Unfinished strokes may need repeating. You can keep exploring after **Shift complete**.

- **Settings → Saves → Save a copy** downloads your shift and the photograph on your locker. Back up before moving or renaming the HTML, changing browsers, clearing site data or starting another shift. File storage rules differ by browser. The game warns you if progress will last only for this session.
- **Load file** accepts the browser backup or the original Windows `%LOCALAPPDATA%\Earthshift\relay09.dat`. Check the bay before confirming. Display and audio preferences stay on the current device.
- **P** puts away your tools for a photograph. Write a line on its border, save a PNG or pin one print on locker **B / 16** near the dock window. The print stays there for the next shift.

![An in-game photograph of Earth over the dock window, signed “Save me a seat by the window. — Lin”](screenshots/web/window-seat.png)

### Laptop settings

Start on **Adaptive**. It aims for 30 FPS, changing the 3D resolution and lighting as needed. Visor text and menus stay at display resolution. **F3** shows the actual preset, scene height and frame rate. For a quiet fan, try **Frame limit → 30 FPS**. For a slower GPU try **Eco** and a 480p or 360p render limit. **Fine** preserves the full material and lighting effects as it adjusts resolution.

Turn **VHS / CRT** and **Head bob** down to reduce visual motion. Select **Guided** under **Suit** for a continuous direction marker, or turn guidance off to work by the equipment alone. Captions, voices, music and overall volume have separate controls.

<details>
<summary>After the fourth bay opens · Browser edition spoilers</summary>

Raise the scanner and transmit a reading from each growing bed or constellation display. Watch for the little status light or TX mark. Lin has a different reply for each module.

| Glasshouse | Observatory |
|---|---|
| ![Scanning a strawberry cultivar under grow lights](screenshots/web/tristar.jpg) | ![Checking Orion on an observatory display](screenshots/web/orion.jpg) |

Once the station is online, head back through the dock. Cycle the transfer lock on the far wall. Follow the cable out to the approach panel. Use the driver on the cover, the wrench on the ground lug and your hand on TX. Look up.

After touchdown, board the orange rover, **Pip**. Use WASD or the left stick to drive. Tap E or RT to brake, then again at a stop to step out. C centers the view. Q or X changes the bearing. Pick a numbered site on the map to set a course. A blue line records your recent drive. **Return to base with Pip** brings both of you back to the lock.

| Pip on the survey range | Bright Rim |
|---|---|
| ![The view from the driver’s seat](screenshots/web/cockpit.jpg) | ![Two-axis tape receiver on Bright Rim](screenshots/web/bright-rim.jpg) |

Walk to each receiver and operate its scope. Use WASD, the stick or a drag to move the amber cross into the white ring. Hold Z or LT for fine adjustments. The three stations use different axes. The tapes stay in your radio log. When you have all three, pay the new arrival a visit.

</details>

## Play on Windows

[Download Earthshift-Windows.zip](Earthshift-Windows.zip?raw=true), extract it and run [Earthshift-Remake-Windows.exe](Earthshift-Remake-Windows.exe?raw=true). The unsigned executable runs offline on 64-bit Windows 10 or 11 with an OpenGL 2.1 compatibility driver. All art and audio are embedded.

Choose **Begin shift**. Walk over to the equipment and look directly at it. Your glove reaches for controls within arm’s reach. Click once or tap RT to use them. You can keep a tool equipped while operating an ordinary control. Use **Q** or **X** for the scanner if you need a reading. Hold focus to steady the view for small print.

Open the case with **Tab** or **View**. The starting slots hold the scanner, vacuum, brush, ARC-9, PH2 driver and 19 mm wrench, in that order. With a cleaning or mechanical tool, tap once and keep the work in view. Tap again or turn away to stop. For electronic faults, aim the ARC-9 until its waveform shows a fault code and distance, then pulse once. Watch for the equipment to restart.

Use the physical **STAT**, **NET** and **LOG** keys below a wall screen for live readings, link diagnostics and crew records. Clicking the screen within reach cycles the pages. An illuminated **GO** on the hatch control means the seal is ready for release.

**Continue** returns you to the aisle in the last saved bay. Windows checks for changes every two seconds and on exit. It stores completed work, case order, pressure, carrier selection and settings in `%LOCALAPPDATA%\Earthshift\relay09.dat`. A partially completed cleaning or tool stroke may need repeating. **Save and end shift** returns to the title. Choose **New shift** and confirm to replace your checkpoint.

## Windows controls

| Action | Mouse and keyboard | Xbox or GameSir G7 Pro on Windows |
|---|---|---|
| Walk and look | WASD and mouse | Left and right sticks |
| Move faster | Hold Shift | Click left stick while moving forward |
| Toggle crouch | C or Ctrl | Click right stick |
| Focus and steady the view | Hold right mouse | Hold LT |
| Use a tool, pulse or operate a control | Left click | RT |
| Turn the valve or pull the isolator | Hold and drag horizontally or down | Hold RT and move the right stick |
| Open or close the case | Tab or I | View |
| Highlight a slot in the case | Move mouse, arrows, WASD or 1–6 | D-pad or left stick |
| Equip highlighted tool | Left click | A or RT |
| Move or swap tools in the case | Right click, select destination, click | X, select destination, A |
| Cycle tools with the case shut | Mouse wheel or 1–6 for a slot | LB and RB or D-pad left and right |
| Raise or lower scanner | Q | X or D-pad up |
| Stow tool | R | B or D-pad down |
| Suit lamp | F | Y |
| Back out of the case | Esc | B |
| Pause or resume | Esc outside the case | Menu |
| Choose menu item | Mouse or arrows and Enter | D-pad or left stick, then A |
| Change graphics or display | F2 or F11, or use menu | Use menu |
| Toggle frame rate and render height | F3 during play | Keyboard only |

For the standard G7 Pro, connect by USB or its 2.4 GHz receiver on Windows. The game reads standard Xbox controls through XInput, including analog triggers and two vibration channels. The controller can be connected after launch. Disconnecting the active controller pauses play. For extra buttons, assign standard Xbox actions in GameSir Nexus. The game has no separate gyro, paddle or trigger-motor bindings.

## Windows display and comfort

New profiles start on **Fine** with **Auto** rendering. Existing profiles retain saved settings. Fine targets 30 FPS on integrated graphics. It starts with a 720p scene when the display allows, then adapts between 480p and 1080p. A 1920 × 1080 fullscreen display keeps its full output size. Internal resolution can change while lighting, surface detail, bloom and VHS effects stay enabled.

Press **F3** during play to check the preset, current internal height and average frames presented per second. The readout updates once a second and is hidden by default. The actual rate depends on the GPU, driver and power budget.

Open **Settings** at the title or while paused. Use left and right to adjust the selected row. F11 toggles fullscreen and F2 cycles graphics presets. Resize the window in windowed mode. **Render limit** sets the maximum internal 3D height from 360p to 1080p within the display size. Menus stay at display resolution.

| Graphics | Auto render limit | Rendering |
|---|---|---|
| Eco | 480p | Simplified lighting and tape effects, skips haze, bloom and phosphor history |
| Balanced | 720p | Surface lighting, glass reflections, bloom and analog persistence |
| Fine | 1080p | Adjusts scene resolution in response to frame times |

Adjust **Look speed**, vertical field of view (54–88 degrees), head bob, volume and vibration separately. VHS / CRT defaults to 100%. Set it to 0% to remove the tape noise or up to 150% to intensify it. For less motion, set head bob below 30% to suppress turning blur and reduce lighting dips.

<details>
<summary>Shift walkthrough and puzzle solutions</summary>

1. **Service dock.** Vacuum all three patches on the deck. Set the left distribution cabinet to 24 A with the 10 A and 14 A breakers on and the 6 A breaker off. Repair the E40 terminal on the right with the ARC-9. Press GO beside the hatch.
2. **Air plant.** Use the PH2 driver on the screw in the center of intake B. When the shutter retracts, brush all three grilles at close range. Pull the CHANGE / B drawer by hand. Tighten the leaking P2 return union with the wrench. Set the wheel to 55–79 kPa. Tap for a small step, or hold and release in the green band. Drag horizontally for finer control. Partial settings persist and a high reading reverses the next automatic stroke.
3. **Network.** Repair the E42 router to the left of the Operations hatch. Seat the LAN plug below it. Verify the link on NET. The service dock’s NET page now carries the reference frequency. Return to the air plant and release the Operations hatch.
4. **Operations.** Repair the E43 antenna above the isolator. Pull the lever with a tap or drag it down. Turn the carrier selector beside the window until it locks at 143.6 MHz. Press the button under the desired module on the opposite wall. This selects the module for the rest of the shift. Release the hatch.
5. **Expansion bay.** On the left as you enter, engage the H2O feed for the Glasshouse or the RF coupler for the Observatory. Press the round switch below the central display. When it reads SHIFT COMPLETE you can keep exploring. Check LOG in an earlier bay for the reply from Earth.

</details>

## Build and test

### Browser build

Run these commands from `games/earthshift`. The build uses Python 3 and the same Zig package as Windows. Only the tests and benchmarks need Node.js and Playwright.

```sh
python3 -m pip install ziglang==0.14.1
python3 web/build.py
```

The result is `Earthshift.html`. Use `python3 web/build.py --bundle-only` for JS, HTML, CSS and audio edits after an initial build. Rebuild fully after C++ or shader changes.

```sh
cd web
npm ci
npx playwright install chromium
npm test
npm run bench -- --headed
```

The tests use a separate `build/test.html` harness for complete shifts and the shipped file for browser input, menus, sound, storage and downloads. The benchmark opens isolated profiles. See [the browser playtest report](WEB_PLAYTEST.md) for measurements, capture commands and hardware limits.

### Windows build and Linux host

Run these commands from `games/earthshift` on Linux. The Windows build requires Python 3 and the `ziglang==0.14.1` Python package. The offscreen host requires g++, Pillow, the SDL2 runtime and an OpenGL driver such as Mesa.

```sh
sh check.sh
SDL_VIDEODRIVER=offscreen ./build/check bench-fine
SDL_VIDEODRIVER=offscreen ./build/check bench
sh build.sh
```

The checks write PPM captures to `build/`, exercise both endings and simulate an Xbox controller at three input rates. The Fine benchmark uses a 1080p output with fixed 720p and 480p scenes for repeatability. The second benchmark covers Eco and Balanced at 540p output. The build writes `build/Earthshift-Remake-Windows.exe` and `build/Earthshift-Windows.zip`, then verifies the archived executable. With FFmpeg installed, `sh record.sh` after the checks records a scripted Glasshouse shift at 960 × 540 using the simulation clock.

See [the playtest report](PLAYTEST.md) in the repository for measurements, captures and hardware testing limits.

## Source guide

- `web/browser.cpp` hosts the shared station simulation as WebAssembly. `web/engine.js` maps the renderer to WebGL 2. `web/quality.js` controls graphics and frame pacing. `web/mixer.cpp`, `web/worklet.js` and `web/audio.js` mix tools, machinery and radio.
- `web/main.js` runs the browser loop. `input.js`, `menu.js`, `mission.js`, `visor.js`, `map.js`, `photograph.js` and `profiles.js` handle controls, station records, the camera and persistence.
- `web/survey.h` and `botany.h` build the two commissions. `expedition.h`, `terrain.h`, `surface.h`, `drive.h`, `receivers.h` and `arrival.h` handle the surface, vehicle, instruments and handover.

- `game.h` handles first-person input, reach, physical controls, collision and system interlocks. `checkpoint.h` defines saved progress.
- `station.h`, `outfit.h` and `maintenance.h` build the rooms, fixtures and machinery. `engine.h`, `targets.h` and `light.h` handle geometry, offscreen rendering, lighting and the analog image.
- `gloves.h`, `handtools.h`, `arc.h` and `equipment.h` pose the arms, grip tools and render the case and instruments.
- `panels.h` draws equipment readouts and terminals. `interface.h` handles the title and pause screens.
- `audio.h` mixes the station and the suit. `pad.h` handles XInput. `windows.cpp` hosts the Windows game and writes the profile. `test.cpp` hosts the Linux tests, benchmark and recorder. All are under `src/`.

The menu artwork, hardware texture atlas, lunar exterior and machinery ambience were generated for this project. The lettering uses rasterized Inter, DM Mono and Barlow Condensed under the SIL Open Font License. Notices are in `assets/`. The included type atlas is ready to use. See `glyphs.py` for the font paths used to regenerate it.

The browser edition adds original recordings of Lin and the landing score, generated with OpenAI Sound. Photographs use Caveat for handwritten notes. Its SIL Open Font License is in `web/assets/`. The offline HTML includes all four font notices.
