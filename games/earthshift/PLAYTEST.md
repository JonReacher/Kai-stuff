# Earthshift playtest report

**Result** — Both the Glasshouse and Observatory routes reached **Shift complete**. I returned through the hatches and resumed completed shifts. I found no progression blocker on the tested routes. The Windows program was cross-compiled and inspected on Linux. Native Windows hardware and driver checks remain open.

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

## How the final shift played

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
| **Observatory** | **Earth reply after the Glasshouse shift** |
| ![Radio equipment](screenshots/radio.jpg) | ![Message from Earth](screenshots/earthrx.jpg) |

[More captures](screenshots/) include the tool case, breaker, ARC-9, intake brush and final console. These are game frames converted to JPEG.

## Regression checks

- Both routes passed with the same game, renderer, mixer and controls used by the Windows host. Simulated XInput shifts completed at 15, 30 and 60 input updates per second. Those rates measure input handling only.
- Checked blocked hatches, load overshoot and recovery, wrong tools, interrupted driver work, ARC-9 misses and successful repairs, moving away during contact, partial pressure, changing case order, crouch, focus, stow and backtracking. The suite exercises profile round-tripping and rejects an invalid checkpoint.
- Verified menu hit areas, pause and resume, display choices and adaptive resolution. Compared each sound event’s PCM output to a reference mix and checked muted startup for silence.
- During iteration I corrected an obscured feed lever, key selection on the wall terminal, shutter timing, excessive visual persistence, the order of the air plant readouts and camera culling with adjustable field of view.
- The build created a Windows x86-64 GUI executable. The ZIP integrity test passed, including a byte comparison of the archived and standalone program. The package also includes the guide and three font notices.

## Rendering performance

Run `sh check.sh` then `SDL_VIDEODRIVER=offscreen ./build/check bench`. The control used a separate checkout of the original code with the equivalent frame loop. Both tests used Mesa llvmpipe (LLVM 19.1.7, 256 bits), a four-CPU quota, a 960 × 540 output and the starting dock view. “Open” is a synthetic fully powered line of sight through all hatches. The harness warms up five frames, then times 30 updates, mixes, renders and synchronized single-pixel readbacks per scene. The table gives the median of three runs per scene using each version’s default camera.

| Preset and scene | Original fps | Revised fps | Revised ms/frame |
|---|---:|---:|---:|
| Eco 360p, sealed | — | 14.12 | 70.80 |
| Eco 360p, open | — | 16.01 | 62.45 |
| Eco 480p, sealed | 7.51 | 11.25 | 88.86 |
| Eco 480p, open | 10.36 | 12.45 | 80.32 |
| Balanced 540p, sealed | 7.24 | 7.10 | 140.88 |
| Balanced 540p, open | 8.56 | 7.99 | 125.22 |

Eco improved in both 480p scenes. Balanced cost about 2% more frame time in the sealed dock and 7% more looking down the open station. The 360p limit is new. Results fluctuated on this shared host. For example, the original sealed Eco result ranged from 6.80 to 9.57 fps, and the revised result ranged from 10.48 to 11.95 fps.

The renderer reuses static bay buffers, skips sealed and off-camera rooms and omits distant moving details. Opaque surfaces and cutout text use separate passes to allow early depth rejection. Eco has a simpler material and lighting shader. Balanced and Fine use reduced-resolution bloom and one prior image for phosphor decay. Fine changes its render height in response to sustained frame times.

## Remaining limits

- The software renderer did not reach a steady 30 fps. These numbers cannot establish integrated-GPU performance. A Windows laptop test should include low-resolution Eco, a long open corridor, fullscreen switching, Alt-Tab, save and relaunch, controller disconnect, vibration and real speaker output.
- The projection and materials aim for convincing industrial detail within the original engine. The structure is still four connected bays with a choice of two fit-outs. The lunar landscape is a mapped exterior. The gloves use procedural poses, and extreme angles or rapid transitions may still intersect nearby geometry. The inspected samples cannot rule out all clipping or softlocks.
- The terminal is a three-key page interface. The filter exchange is one drawer action. It does not simulate carrying a loose cartridge, and the game has no free-form terminal shell. Checkpoints restore the aisle in the last bay and completed tasks. Unfinished tool strokes may need repeating.
