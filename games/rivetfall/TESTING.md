# Rivetfall verification

The distributed `Rivetfall.exe` is an x86-64 PE32+ graphical application. Its SHA-256 is `f475e119f33440d5ae841eb2f7f7f827c365c4f8e0590546a70359c719aab897`.

## Environment and coverage

The Windows program ran under Wine 10 on Debian 13 with a virtual X display, four CPU cores of execution quota, Mesa llvmpipe (LLVM 19.1.7, 256 bits) and no hardware GPU. The packaged game uses the system DLLs GDI32, KERNEL32, msvcrt, SHELL32, USER32 and WINMM. The runtime has no web client, network service, login or online asset loader. Network isolation was not enforced during testing.

- **Executable and controls.** The Windows application launched, displayed its animated menu and entered North Quay through mouse input. Keyboard and mouse tests switched to the launcher, opened the warehouse wall, moved forward, saved a sandbox, reset the map and loaded the slot. The opening was present on reload. A virtual stereo output captured 44.1 kHz audio during play, with a peak of −13.5 dBFS over a five-second sample. This does not verify speaker balance on physical hardware. Launch without an audio device was also checked.
- **Simulation.** The Windows suite produced 67 passing checks. It exercised material resistance, individual cut locations, collision rebuilds, all eight tools, falling and re-cutting debris, vehicle entry, driving and impact damage, fire spread, suppression, excavation, freezing and save recovery. A test corrupted the primary save and successfully loaded the previous copy. Each site passed a connectivity scan and a spawn check.
- **Jobs.** Completion conditions passed for five campaign contracts and six challenges. The harness places the player, cargo or vehicle at selected objectives for several checks. It also cuts the lookout supports and verifies a protected-zone failure. A separate run used throttle, brakes and lift commands to drive the forklift under the pallet, raise it and deliver the case. There was no complete human playthrough of every route.
- **Build.** A fresh copy of the game source downloaded the pinned build inputs with `dependencies.sh`, compiled from scratch and passed the Windows simulation checks. See [the recorded check output](evidence/checks.txt).

## Measured rendering performance

These figures are a short software-rendering benchmark of the Windows binary. They do not predict integrated GPU frame rates. The camera faces the industrial warehouse. Each row uses 30 frames with a fixed 1/60 second simulation advance per frame, frame limiting off and VSync off. The run includes scene rendering, UI, simulation and presentation. The same scene continues to evolve across rows. The percentile is the 29th sorted frame time.

| Internal render size | Shadows | Scene | Average FPS | Mean frame | 95th percentile |
| --- | --- | --- | ---: | ---: | ---: |
| 1280 × 720 | 1024 | Fresh site | 27.8 | 36.00 ms | 107.04 ms |
| 1280 × 720 | 1024 | After destruction | 20.8 | 48.12 ms | 118.19 ms |
| 832 × 468 in 1280 × 720 | Off | After destruction | 41.4 | 24.16 ms | 40.10 ms |
| 1920 × 1080 | 1024 | After destruction | 14.5 | 69.07 ms | 139.92 ms |

The destruction step cuts four supports and applies 15 overlapping blasts before one mesh and collision refresh. It measured 10.42 ms including mesh upload submission. The first damaged sample ended with 4,706 removed cells, another 4,584 detached and 29 loose bodies. A separate CPU-only test took 41.33 ms for 100 excavations, collision updates and surface generation, excluding rendering. Frame time spikes are visible with shadows enabled. Smooth full-resolution play on low-end Windows hardware remains unverified.

## Repeat on Windows

From the extracted folder, run the following in PowerShell. The test modes write beside the executable and use a separate test save folder. Run them somewhere writable.

```powershell
Start-Process -FilePath .\Rivetfall.exe -ArgumentList '--test' -Wait
Get-Content .\tests.log
Start-Process -FilePath .\Rivetfall.exe -ArgumentList '--verify' -Wait
Select-String -Path .\verify.log -Pattern 'BENCH|Burst|Renderer'
```

The render test creates menu, gameplay, sandbox and damage screenshots. The window manager may reduce the requested 1920 × 1080 client size on smaller screens. Check the actual sizes in the log.

## Known limits

- Physical Windows 10/11 devices, manufacturer GPU drivers, integrated GPUs, long sessions, high-DPI displays, multi-monitor fullscreen switching and SmartScreen behavior were not tested. The executable is unsigned.
- Each site is compact. Architecture shares modular components. Moored boats are part of the scenery. Distant hills, sky and the water surface are visual effects. Glass uses opaque reflective shading. There is no fluid simulation, hardware ray tracing or full volumetric lighting.
- Structural support uses face connectivity to bedrock. A narrow remaining connection can hold a large load. Tiny debris may be removed. Dynamic sections use compound box collisions and lose fine surface shading. Large or repeated collapses can stall a frame. Unrestricted spawning can overload physics.
- The four suspension probes approximate vehicle handling. Chassis pitch and roll are locked. Equipment moves by controlled joints and kinematic attachments. Wheels and panels do not all detach. Impact damage reduces power and changes bumper and lamp appearance. The cab view is a forward driving camera. Use R to recover from a jam.
- Fire burns cells in the fixed world. Smoke is particle based. Sound uses procedural stereo positioning, pitch and attenuation with a simple indoor treatment. Both acoustics and fire lighting are approximations.
- Campaign saves retain progression between contracts. Only sandbox slots capture complete site damage. Transient particles, the current grab, tool animation and unfinished plank anchors are omitted. The checksum and backup defend against accidental corruption. Save compatibility with other builds is not guaranteed.
