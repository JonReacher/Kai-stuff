# LOCKDOWN · Westbridge Mall

You are the only police officer in a two-level shopping mall. Your job is to stop the armed suspect and protect 37 civilians.

## Play

Download [Lockdown.html](Lockdown.html?raw=true) and open it in a current desktop browser. The HTML contains the models, textures, sounds, fonts, code and both renderers. You can play offline. No installation or asset import is needed.

### ThinkPad T450s and other integrated graphics

Start with **Settings → Video → Fast**, **Auto** and **Floor reflections off**. These are the new defaults. Auto aims for 30 FPS by adjusting the 3D resolution as you play. The menus, crosshair, map and HUD stay at display resolution. The FPS counter shows the active renderer and the 3D buffer size. You can hide it without disabling Auto.

- **Fast** tries hardware WebGL 2 without multisampling and switches to the WebAssembly CPU renderer if accelerated graphics are unavailable.
- **CPU** forces the software path. Try this with Auto if WEBGL still stutters after a few seconds of movement. Switch back to Fast if CPU is slower.
- **Original** requests WebGL 2 with multisample anti-aliasing. Native, 85% and 70% are fixed scales based on the display pixel ratio and can cost more than Auto.

Change renderer before deployment or restart the mission to apply it. Render scale and reflections can change during a mission. On first opening this version, previous Fast + Native settings switch to Auto with reflections off. You can reselect Native and it will stay selected. If you saved a different preset previously, select Fast and Auto manually.

See the [session handoff](HANDOFF.md) for the release checksum, test results and rebuild instructions.

You start in the south parking lot. Walk straight ahead across the crosswalk and press **F** on the keyboard or **X** on the controller at the sliding doors. Entry is one-way. The game releases the parking scene, its collision data and its dedicated graphics resources. Restart to return outside.

## Controls

Use **Enter** or **Space** to select an item with the keyboard. Keyboard **A** only moves left during play. Open **Controls** in the title or pause menu. Choose **Keyboard & mouse** or **Xbox**, then select an action and press the new input. Assigning a button already in use swaps its two actions. The game saves changes in browser storage when available. Restore defaults resets the selected device. Settings contains Video, Sound, Language and Gameplay.

For a standard browser gamepad, press a button to let the browser detect it. Use the D-pad or left stick to navigate, **A** to select, **B** to go back and left or right to adjust settings. The A badge and controller instructions appear while using a detected controller. Switching to a keyboard, mouse or touchscreen hides them. Disconnecting the active controller pauses play.

| Action | Keyboard and mouse | Controller |
| --- | --- | --- |
| Move | W A S D | Left stick |
| Sprint | Hold Shift while moving | Click the left stick while moving |
| Look | Mouse or arrows | Right stick |
| Aim / fire | Right click / left click | LT / RT |
| Crouch | C toggles, Ctrl holds | B toggles |
| Lean | Hold Q / E | Toggle L5 / R5 (see GameSir setup) |
| Reload | R | X when no interaction is available |
| Open doors, direct civilians or refill reserve | F | X |
| Request surrender within 15 m | Hold F | Hold X |
| Tactical map | M | View |
| Pause / resume | Backtick (&#96;) | Menu |

**GameSir G7 Pro** · L5 and R5 are the extra buttons on top by the triggers. If your browser reports them as separate buttons, choose **Controls → Xbox**, select Lean left and press L5, then select Lean right and press R5. Standard Xbox input often hides these extra buttons. In GameSir Nexus, assign **L5 → D-pad left** and **R5 → D-pad right** to use the default bindings. Tap the same button again to stand straight. The physical D-pad also works. Xbox A is reserved for menus.

**Esc** exits fullscreen and can release mouse capture. Backtick is the default keyboard pause key. Resume requests mouse capture again. If prompted, click once to regain control without firing.

If the browser restricts mouse capture, drag to look and click to fire. On touchscreens use landscape orientation, the left stick to move, and swipes to turn. Tap OPEN at the entrance. Inside, tap CALL to direct civilians or hold it to demand surrender.

## Mission

The mall is 120 m long. You and the NPCs can use the central escalators to travel between the ground floor and upper gallery. The steps are stationary. The orange compass marker points toward recent gunfire for a few seconds. The map keeps a marker on the floor where the last shot was heard.

The suspect starts at a reachable random position on either floor. Redeploying in the same session changes the location, character model and firearm. The suspect can roam, change floors and run to cover. After spotting the player, the suspect takes about 230 ms to react and must turn to face the target before firing. Automatic weapons fire short bursts. Breaking the line of sight interrupts a burst. Civilians look for solid cover, abandon exposed hiding places, and choose escape routes that take them away from danger. They will evacuate on their own.

Shots can pass through glass storefronts and balcony panes in either direction. Glass still blocks movement. Solid walls and metal handrails still stop shots.

Your Glock starts with 17 rounds and 68 in reserve. A confirmed head or neck hit stops the suspect in one shot. Two other hits stop the suspect. The player uses a health meter. Assisted difficulty reduces incoming damage. The suspect can also surrender without a shot being fired.

A civilian hit by the player, three civilian casualties, or losing all your health ends the mission in failure. The debrief counts everyone who reached an exit before the handoff to the evacuation team.

## Edit and build

The project includes ready-to-use game data in **public/mall.bin**. You can build it without Blender, the original ZIP files or a Google Drive connection.

The [release build](HANDOFF.md#source-history-and-rebuild) combines this repository's asset pack with the newer uploaded game module and the optimization and lighting changes under **tools/release/**. From the project directory, use Node.js 22.12 or later, npm and Python 3.

```sh
npm ci
npm run build
npm test
```

A successful build writes **Lockdown.html** and the hosted version in **dist/**. Use `npm run preview` to try that hosted version locally.

### Earlier modular sources

The **src/** tree and `npm run dev` predate the fixes and optimizations described in the handoff. To inspect a build of just those sources, use `npm run build:source`. This writes **.release/source.html** and replaces **dist/** with the development version. The release step checks its inputs before replacing the playable file.

The older source tree includes **src/fast.wasm**. To rebuild it after editing **src/fast.c**, use Zig 0.14.1 and `sh tools/compile.sh`. You can set the ZIG environment variable to the Zig executable. The current release rebuilds its WebAssembly from the uploaded module using WABT instead.

- **src/parking.js** builds and disposes of the parking lot and doors.
- **src/mall.js** builds the mall, shops, lighting and reflections.
- **src/fast.js** stages the active scene and passes transforms and animated skeletons to the CPU renderer.
- **src/fast.c** handles projection, clipping, visibility, depth, lighting and textured triangles in Fast mode.
- **src/visibility.js** culls individual objects outside the direct and reflected WebGL views.
- **src/assets.js** manages packed geometry, texture uploads and the baked skylight.
- **src/crowd.js** draws visible NPCs together in WebGL while retaining their individual poses and hit detection.
- **src/space.js** and **src/routes.js** handle collisions, sightlines and navigation across floors.
- **src/actors.js** retargets movement and controls character poses.
- **src/ragdoll.js** takes the current skeletal pose into a 23-point physics simulation.
- **src/session.js** manages the encounter, crowd behavior, hit detection and mission results.
- **src/equipment.js** and **src/weapon.js** handle the nine suspect weapons, Glock 17 and first-person arms.
- **src/encounter.js** defines reaction timing, turn speed and firing patterns.
- **src/bindings.js** handles key and button assignments and the Controls editor.
- **src/gamepad.js** reads analog sticks, triggers, button presses and menu repeats.
- **src/menu.js** manages the title and pause menus.
- **src/main.js** manages controls, game states, map and HUD.
- **tools/simulation.test.mjs** exercises the shipped meshes, animation and game rules without a graphics device.
- **tools/renderer.test.mjs** tests the shipped WebAssembly module offline, including clipping and reuse of static geometry.

## Rendering and recovery

Both renderers use the same 3D models, 512 × 512 character textures, movement, hit testing and crowd simulation. The four exits share shortest-path trees for navigation. Floor reflections are optional. The new floor lighting remains visible with them off.

The CPU fallback uses filtered textures, precomputed static lighting and a smaller reflection updated less frequently. In Auto it distributes rows across the main thread and a helper on a four-thread laptop when workers and sufficient memory are available. It keeps the scene resident as render resolution changes. Stationary views reuse opaque color and depth while characters and the weapon continue to animate. The HUD and menus stay at display resolution.

WebGL filters skylight shadows, adds a view-dependent sheen to the tiles, and shades the glass in a single pass. Both paths reuse lighting computed from the mall layout and a sky texture generated on arrival. The crowd shares a skinned mesh and a texture array. The renderer reuses the index buffer as people enter and leave the view.

Textures load in pairs for the active scene. The game releases decoded source images after upload and keeps compressed data for restarts. Only the current suspect weapon and its ammunition enter graphics memory alongside the player's equipment. On replay, the parking lot has its own scene and buffers. A short transition at the doors lets the browser release exterior resources before uploading indoor textures.

The 2048 × 3072 skylight depth map is stored at full precision in twelve bands in **public/mall.bin**. Changing static architecture requires updating this baked lighting to match. When enabled, WebGL floor reflections use a 400 × 225 render target on Fast or 640 × 360 on Original and reuse their last projection for up to 85 ms when the view is close. The latest 128 impact marks and eight suspect casings use fixed-size pools.

A temporary WebGL context loss pauses the game. If the browser restores the context, the game reloads the graphics from the embedded assets and displays Resume. A browser tab that closes completely loses its in-memory mission state.

## Assets and credits

The supplied **AI_Game Assets.zip** provided the 31 non-police character models from Characters_psx_1.2, GGBot's cars 01, 02, 03, 04, 07 and 08, fixtures and surfaces from Gas_station, a 9 mm box texture from Bullets and Boxes, and 20 recordings from the Stone, Stairs, Metal and Wood footstep sets.

The first-person view uses the supplied **glock-17.zip** and the gloved rig from **psx-first-person-arms-free-game-assets.zip**. The two copies of the arms archive were identical.

The **PSX gun pack** is by [Radint](https://radint.itch.io/). It provided the suspect's AKM, M1897, M4A1, MAC-10, AUG, SCAR, USP, USP V2 and XM8 models, plus casing meshes. Please retain Radint's profile credit.

Joint trajectories sampled from Microsoft Rocketbox's run, walk, idle and crouch animations drive the supplied character skeletons. The game layers hand positioning, head movement, surrender and other reactions onto these poses. The title artwork and retail display texture sheet were generated for this game.

The project includes Three.js, fflate, Rocketbox and font notices in public and embeds them in the standalone file. Bundled third-party art retains its original ownership and terms. Check those terms before redistributing the game.
