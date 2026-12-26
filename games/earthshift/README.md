# Earthshift

You're the only technician on Lunar Relay 09. Check the badge count when the lights dim. Bring three bays back online and choose what to install in the fourth. Nothing can chase, injure or kill you. Take as long as you like.

## Play on Windows

[Download Earthshift.exe](Earthshift.exe?raw=true) for 64-bit Windows 10 or 11 with an OpenGL 2.1 compatibility driver. If you have the ZIP, extract it first. All artwork and sound are embedded. There is no installer or network requirement. This demo is unsigned. Progress lasts for one session.

Select **Begin shift**. Raise the scanner with **Q** or **X**. Read the instrument values, then open the case with **Tab** or **View**. Choose the vacuum. Center the first dust patch in your view and get close enough for the tool lights to turn blue. **Left click or tap RT once** and keep the patch in view. A second tap cancels work.

There is no crosshair or floating task list. The scanner identifies what you're looking at. Read the terminals beside the doors to check progress. Each door opens when its bay is ready. Choose a tool yourself when you need it. Dust requires the vacuum and clogged intakes require the brush. The breakers, pressure wheel, isolator lever and pushbuttons work by hand, even when you have a tool equipped. Walk within arm’s reach and look at the control. Your right glove will settle near it while your left hand supports any tool you’re carrying. Click or tap RT to operate the control. You can keep looking and moving. Step out of reach or turn away to let go.

Each of the first three bays has one corrupted device. Equip the **ARC-9** from the case (initially **slot 4**, or **LB** from empty hands). Its screen shows the device, direction and range. Follow the amber signal on the hardware until the corners turn blue and the pistol reads **LOCK**. Left click or tap **RT** once. A successful pulse stops the interference and the pistol reads **RESTORED**. You can repair a device before or after the other jobs in its bay. The ARC-9 has no damage mode.

## Controls

| Action | Mouse and keyboard | Xbox or GameSir G7 Pro on Windows |
|---|---|---|
| Walk and look | WASD and mouse | Left and right sticks |
| Move faster | Hold Shift | Click left stick while moving forward |
| Toggle crouch | C or Ctrl | Click right stick |
| Focus and steady the view | Hold right mouse | Hold LT |
| Clean, fire a repair pulse or operate a control | Left click | RT |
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

For the standard G7 Pro, connect by USB or its 2.4 GHz receiver on Windows. The game reads standard Xbox controls through XInput, including analog triggers and two vibration channels. The controller can be connected after launch. Disconnecting the active controller pauses play. For extra buttons, assign standard Xbox actions in GameSir Nexus. The game has no separate gyro, paddle or trigger-motor bindings.

**Camera motion** defaults to Full. Reduced cuts head movement, removes turning blur and softens the lighting dips. The helmet feed has heavy snow, horizontal tracking errors, color fringing and rolling scan lines. Hold focus to steady your aim and reduce the interference while you read a panel. **Eco** caps the 3D scene at 480p and skips bloom, haze and strip reflections. Balanced caps the scene at 720p. **Fine** starts at up to 1080p, then adjusts internal resolution to the frame time. It keeps the lighting, textured surfaces, reflections and CRT effects active as the resolution changes. The menu always renders at window resolution. Vibration, look speed and sound are adjustable from the title and pause menus.

## Shift notes

- **Service dock** — Vacuum three dust patches. Switch the breakers until the bus reads 24 A. You can switch them back off. Repair the terminal on the right of the air plant door.
- **Air plant** — Brush all three intake screens. Tap the wheel to start. Watch the dial in the center of the wheel or the gauge below it. Tap again when the indicator reaches the green section. You can also hold and release in green. A miss resets the wheel. Repair the router to the left of the Operations door.
- **Operations** — Repair the antenna monitor above the bus isolator. Pull the lever on the pedestal. Press the illuminated button under one of the two monitors to install that module.
- **Expansion bay** — Press the round switch below the display to power the grow lamps in the Glasshouse or the receiver in the Observatory. When the console reads **Shift complete**, you can keep exploring. Pause and choose **End shift** to return to the title.

## Build and test

On Linux, install Python 3 and the ziglang 0.14.1 package. From this directory run `sh build.sh` to produce `build/Earthshift.exe` with Zig's bundled Windows toolchain.

For the offscreen checks, install g++, Python with Pillow, the SDL2 runtime and a Mesa OpenGL driver. Run `sh check.sh`. The harness exercises both modules, wrong tools, swapping case slots, closed doors, overloading the bus, resetting the valve, backtracking menu selection, adaptive rendering and a complete shift driven by simulated XInput packets at 15, 30 and 60 frames per second. The tests check ARC-9 hits and misses, door interlocks, case swaps, out-of-reach controls, walking and looking during contact, releasing the wheel by moving away, the valve setting on release and the separate requirements for cleaning and manual controls. It writes frames to `build/`. These checks run on Linux. Windows device polling, audio drivers and physical controller vibration require hardware testing.

After testing, run `sh record.sh` with FFmpeg installed to record a scripted Glasshouse shift at 960 by 540 and 20 fps. The recording uses the simulation clock.

## Source guide

- `src/game.h` handles movement, tasks, manual equipment and station events.
- `src/station.h`, `src/engine.h` and `src/light.h` contain geometry, rendering, lighting and CRT effects.
- `src/gloves.h` builds the white pressure gloves and solves the elbow, wrist and finger positions from the current view, stride, tool grips and physical controls. `src/arc.h` renders the ARC-9, its signal display and the discharge.
- `src/equipment.h` and `src/panels.h` draw tools, the field case, the ECHO scanner and bay instruments in 3D.
- `src/interface.h` draws the title and pause menus.
- `src/audio.h` mixes station ambience, reactive machinery, tool sounds, glove movement, repair pulses, footsteps and distant knocks.
- `src/pad.h` handles Xbox inputs and vibration. `src/windows.cpp` hosts the game. `src/test.cpp` hosts the offscreen checks and recorder.

The menu artwork, hardware texture atlas, lunar exterior and machinery ambience were generated for this project. The lettering uses rasterized Inter, DM Mono and Barlow Condensed under the SIL Open Font License. Notices are in `assets/`. The included type atlas is ready to use. See `glyphs.py` for the font paths used to regenerate it.
