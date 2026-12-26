# Earthshift playtest report

**Result** — Both the Glasshouse and Observatory routes reached **Shift complete**. I returned through the hatches and resumed completed shifts. I found no progression blocker on the tested routes. The Windows program was cross-compiled and inspected on Linux. Native Windows hardware and driver checks remain open.

## Fine on integrated graphics

The target is **30 FPS on Fine** for a 15.6-inch Yoga C740 with Intel integrated graphics. The screen assumption is 1920 × 1080. The test host had no integrated GPU. It used Mesa software rendering with a four-CPU quota, so the hardware target remains unverified.

![Cool service dock at Fine](screenshots/dock.jpg)

- The station uses slate, blue enamel, cool fluorescent lighting and reflected lunar light. The console lettering, case, tools, control grips and menu share that palette. Small amber lamps and fault readouts distinguish equipment needing attention. The before-and-after images below show the change in lighting.
- Fine now starts at an internal height of 720 pixels on a Full HD display. It uses actual intervals between presentations to adjust resolution. It leaves resolution unchanged at a steady 30 FPS, reduces it on sustained misses and waits for headroom before raising it. F3 shows the measured rate and current render height during play.
- The GPU can render directly into textures, which removes up to five framebuffer copies per frame. Index buffers reuse vertices and a smaller depth pass hides surfaces behind panels and pressure doors. The shader uses fewer texture samples for motion and chromatic bleed. The full analog pass follows the internal resolution, leaving a single upscale at the end.
- I ran both endings again on Fine, inspected captures of the rooms and tools, checked the new frame meter with timed inputs and tested the fallback for graphics drivers without direct render targets. The tests also cover stable 30 Hz, sudden overload, recovery and the maximum scale at 1080p.

## Before changing the game

I started with `1c1d59f` on `demo/earthshift`, the branch containing Earthshift. I launched the original SDL/OpenGL host, ran the existing routes, and drove a separate shift from the main menu to the Glasshouse, then back through the station. I inspected the original Observatory captures as well. The existing shift could be finished.

| Area | What I found | What changed |
|---|---|---|
| Service dock | In the dim blue lighting, dust blended into the deck. The door opened automatically and nearby keycaps were scenery. | Sunlight crosses the working aisle. Breaker labels, a crew tag and a live load display explain the 24 A supply. The repaired terminal and hatch button work by hand. |
| Air plant | Brushing from across the aisle repeated the vacuum task. Missing the pressure band discarded progress. | Intake B has a captive screw and shutter. The drawer exposes a pleated filter. The fitting, valve, router and plug have separate mechanical and electrical states. Pressure persists between strokes. |
| Operations | The isolator and module choice gave little reason to revisit a restored room. | The repaired network carries a reference frequency back to the dock. The carrier selector and antenna have to agree before the module bus is available. |
| Expansion | A single switch ended either route. Progress was lost on exit. | The Glasshouse needs water and the Observatory needs an RF connection. The equipment, lighting and reply from Earth depend on the selected module. Continue restores completed work. |
| Suit and instruments | The brush could appear to clean beyond its physical reach. Snow obscured instrument text and the repair device relied on targeting cues. | Shorter work distance, extending tool heads, shared glove and grip positions, a PH2 driver, a ring wrench, and a waveform and fault code on the ARC-9. Focus reduces interference. |
| Atmosphere | Very similar hues and repeated fittings made rooms hard to distinguish. Badge warnings and unexplained knocks suggested a threat. | Each room has working hardware, equipment plates and personal details. Restored bus, ventilation, pump and radio sounds follow system state. The crew history concerns work and everyday life. |

| Original service dock | Revised service dock |
|---|---|
| ![Original dock](screenshots/orig-dock.jpg) | ![Restored design with sunlight across the deck](screenshots/dock.jpg) |

## How the shift played

The interactive runs used the native Linux host with commands translated into movement, mouse deltas, clicks and tool selections. Steering to a position used movement inputs. I inspected rendered frames at stops along the route. The host advances simulation and stereo audio between captures, so elapsed playthrough time does not measure rendering speed.

1. Started from the title, vacuumed the three patches, connected the 10 and 14 A feeds, acquired E40 and pulsed the terminal. The hatch released from its local button.
2. Removed the screw, cleaned B, A and C, pulled the cassette and sealed P2. Dragged and released the wheel at roughly 65 kPa. Reseated LAN before clearing E42 and confirmed that both were required.
3. Walked back through the open hatch. The dock reported a good link, the outstanding antenna fault and 143.6 MHz. Returned to Operations, pulled the lever, repaired E43 and tuned the selector to LOCK.
4. Selected the Glasshouse, released the last hatch, engaged the water feed and started the grow lights. The central console reported all bays online. Back in Operations, LOG showed “SEND SEED LIST”. Save and end shift followed by Continue returned to the restored station.
5. The Observatory run used the RF coupler instead. The final regression suite repeated both choices, including return traversal and completed checkpoint recovery.

| Release and clean intake B | Seal the P2 return | Set pressure |
|---|---|---|
| ![Driver on the captive screw](screenshots/driver.jpg) | ![Ring wrench on P2](screenshots/wrench.jpg) | ![Hand on the wheel](screenshots/wheel.jpg) |
| **Read the network reference** | **Tune the receiver** | **Commission the RF coupler** |
| ![Reference from the dock](screenshots/network.jpg) | ![Carrier locked](screenshots/carrier.jpg) | ![Operating the coupler](screenshots/commission.jpg) |

| Glasshouse before power | Grow lights on |
|---|---|
| ![Water feed pending](screenshots/aftergarden.jpg) | ![Glasshouse online](screenshots/greenon.jpg) |
| **Observatory online** | **Earth reply after the Glasshouse shift** |
| ![Radio equipment](screenshots/radio-on.jpg) | ![Message from Earth](screenshots/earthrx.jpg) |

[More captures](screenshots/) include the tool case, breaker, ARC-9, intake brush and final console. These are game frames converted to JPEG.

## Regression checks

- Both routes passed with the same game, renderer, mixer and controls used by the Windows host. Simulated XInput shifts completed at 15, 30 and 60 input updates per second. Those rates measure input handling only.
- Checked blocked hatches, load overshoot and recovery, wrong tools, interrupted driver work, ARC-9 misses and successful repairs, moving away during contact, partial pressure, changing case order, crouch, focus, stow and backtracking. The suite exercises profile round-tripping and rejects an invalid checkpoint.
- Verified menu hit areas, pause and resume, display choices and adaptive resolution. Compared each sound event’s PCM output to a reference mix and checked muted startup for silence.
- During iteration I corrected an obscured feed lever, key selection on the wall terminal, shutter timing, excessive visual persistence, the order of the air plant readouts and camera culling with adjustable field of view.
- The build created a Windows x86-64 GUI executable. The ZIP integrity test passed, including a byte comparison of the archived and standalone program. The package also includes the guide and three font notices.

## Fine benchmark

Run `sh check.sh` followed by `SDL_VIDEODRIVER=offscreen ./build/check bench-fine`. The same harness was compiled against the previous build (`87aa53a`) and the updated sources. Both ran at 1920 × 1080 output on Mesa llvmpipe (LLVM 19.1.7). Each view warmed up for eight frames before 30 timed frames including game updates, stereo mixing, drawing, upscaling and a synchronizing pixel read. The open corridor is a synthetic fully powered line of sight through all hatches. The camera faces the pressure manifold in the air plant. The internal height was held steady in each test so scaling could not inflate the comparison.

| Fine scene | Internal height | Prior FPS | Current FPS | Prior ms/frame | Current ms/frame | Frame time reduction |
|---|---:|---:|---:|---:|---:|---:|
| Sealed dock | 720p | 3.60 | 5.82 | 278.03 | 171.86 | 38.2% |
| Open corridor | 720p | 4.25 | 6.20 | 235.30 | 161.35 | 31.4% |
| Air plant | 720p | 7.85 | 15.09 | 127.46 | 66.26 | 48.0% |
| Sealed dock | 480p | 5.72 | 10.43 | 174.68 | 95.91 | 45.1% |
| Open corridor | 480p | 5.99 | 10.81 | 166.82 | 92.53 | 44.5% |
| Air plant | 480p | 11.79 | 24.50 | 84.81 | 40.82 | 51.9% |

The updated renderer used less time in all six comparisons. The largest cost remains the view down the station and across its many pieces of machinery. None of these software-rendered averages met the 33.3 ms budget for 30 FPS. The measurements are single runs on a shared CPU host. They do not predict an Intel GPU frame rate.

## Remaining limits

- The software renderer did not reach a steady 30 fps. These numbers cannot establish integrated-GPU performance. A Windows laptop test should include low-resolution Eco, Fine with an open corridor, fullscreen switching, Alt-Tab, save and relaunch, controller disconnect, vibration and real speaker output.
- The projection and materials aim for convincing industrial detail within the original engine. The structure is still four connected bays with a choice of two fit-outs. The lunar landscape is a mapped exterior. The gloves use procedural poses, and extreme angles or rapid transitions may still intersect nearby geometry. The inspected samples cannot rule out all clipping or softlocks.
- The terminal is a three-key page interface. The filter exchange is one drawer action. It does not simulate carrying a loose cartridge, and the game has no free-form terminal shell. Checkpoints restore the aisle in the last bay and completed tasks. Unfinished tool strokes may need repeating.
