# Earthshift

The last crew left Lunar Relay 09 on standby. As its maintenance engineer, bring the station back into service and commission a Glasshouse or an Observatory. Take your time. There are no enemies, timed failures or survival meters.

## Play on Windows

[Download Earthshift-Windows.zip](Earthshift-Windows.zip?raw=true), extract it and run [Earthshift-Remake-Windows.exe](Earthshift-Remake-Windows.exe?raw=true). The unsigned executable runs offline on 64-bit Windows 10 or 11 with an OpenGL 2.1 compatibility driver. All art and audio are embedded.

Choose **Begin shift**. Walk over to the equipment and look directly at it. Your glove reaches for controls within arm’s reach. Click once or tap RT to use them. You can keep a tool equipped while operating an ordinary control. Use **Q** or **X** for the scanner if you need a reading. Hold focus to steady the view for small print.

Open the case with **Tab** or **View**. The starting slots hold the scanner, vacuum, brush, ARC-9, PH2 driver and 19 mm wrench, in that order. With a cleaning or mechanical tool, tap once and keep the work in view. Tap again or turn away to stop. For electronic faults, aim the ARC-9 until its waveform shows a fault code and distance, then pulse once. Watch for the equipment to restart.

Use the physical **STAT**, **NET** and **LOG** keys below a wall screen for live readings, link diagnostics and crew records. Clicking the screen within reach cycles the pages. An illuminated **GO** on the hatch control means the seal is ready for release.

**Continue** returns you to the aisle in the last saved bay. Windows checks for changes every two seconds and on exit. It stores completed work, case order, pressure, carrier selection and settings in `%LOCALAPPDATA%\Earthshift\relay09.dat`. A partially completed cleaning or tool stroke may need repeating. **Save and end shift** returns to the title. Choose **New shift** and confirm to replace your checkpoint.

## Controls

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

## Display and comfort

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

- `game.h` handles first-person input, reach, physical controls, collision and system interlocks. `checkpoint.h` defines saved progress.
- `station.h`, `outfit.h` and `maintenance.h` build the rooms, fixtures and machinery. `engine.h`, `targets.h` and `light.h` handle geometry, offscreen rendering, lighting and the analog image.
- `gloves.h`, `handtools.h`, `arc.h` and `equipment.h` pose the arms, grip tools and render the case and instruments.
- `panels.h` draws equipment readouts and terminals. `interface.h` handles the title and pause screens.
- `audio.h` mixes the station and the suit. `pad.h` handles XInput. `windows.cpp` hosts the Windows game and writes the profile. `test.cpp` hosts the Linux tests, benchmark and recorder. All are under `src/`.

The menu artwork, hardware texture atlas, lunar exterior and machinery ambience were generated for this project. The lettering uses rasterized Inter, DM Mono and Barlow Condensed under the SIL Open Font License. Notices are in `assets/`. The included type atlas is ready to use. See `glyphs.py` for the font paths used to regenerate it.
