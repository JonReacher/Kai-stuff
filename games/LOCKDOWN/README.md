# LOCKDOWN

Choose a location under **Deploy**. Clear Westbridge Gym, rescue a hostage at Maple Lantern House, protect civilians at Westbridge Mall or locate a barricaded suspect at McDonald’s.

## Play

Download [Lockdown.html](Lockdown.html?raw=true) and open it in a current desktop browser. The HTML contains the models, textures, sounds, fonts, code and both renderers. You can play offline. No installation or asset import is needed.

### ThinkPad T450s and other integrated graphics

Start with **Settings → Video → Fast**, **Auto** and **Floor reflections off**. These are the new defaults. Auto aims for 30 FPS by adjusting the 3D resolution as you play. The menus, map and HUD stay at display resolution. The FPS counter shows the active renderer and the 3D buffer size. You can hide it without disabling Auto.

- **Fast** tries hardware WebGL 2 without multisampling and switches to the WebAssembly CPU renderer if accelerated graphics are unavailable. Fast and CPU use lighter player models that preserve sight geometry.
- **CPU** forces the software path and uses smaller textures to reduce memory use. Try this with Auto if WebGL still stutters after a few seconds of movement.
- **Original** requests WebGL 2 with multisample anti-aliasing and the full player models. Native, 85% and 70% are fixed scales based on the display pixel ratio and can cost more than Auto.

Change renderer before deployment or restart the mission to apply it. Render scale and reflections can change during a mission. On first opening this version, previous Fast + Native settings switch to Auto with reflections off. You can reselect Native and it will stay selected. If you saved a different preset previously, select Fast and Auto manually.

See the [session handoff](HANDOFF.md) for the release checksum, test results and rebuild instructions.

At Westbridge Mall, you start in the south parking lot. Walk straight ahead across the crosswalk and press **F** on the keyboard or **X** on the controller at the sliding doors. Entry is one-way. The game releases the parking scene, its collision data and its dedicated graphics resources. Restart to return outside.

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
| Bandage | Hold B for 2.2 s | Hold LB for 2.2 s |
| Tourniquet | Hold T for 0.4 s | Hold RB for 0.4 s |
| Medkit | Hold H for 3 s | Hold D-pad up for 3 s |
| Open doors, report a casualty, direct civilians or complete a handoff task | F | X |
| Request surrender within 15 m | Hold F | Hold X |
| Hand over after containing the scene | Hold F for 1.2 s | Hold X for 1.2 s |
| Tactical map | M | View |
| Pause / resume | Backtick (&#96;) | Menu |

**GameSir G7 Pro** · L5 and R5 are the extra buttons on top by the triggers. If your browser reports them as separate buttons, choose **Controls → Xbox**, select Lean left and press L5, then select Lean right and press R5. Standard Xbox input often hides these extra buttons. In GameSir Nexus, assign **L5 → D-pad left** and **R5 → D-pad right** to use the default bindings. Tap the same button again to stand straight. The physical D-pad also works. Xbox A is reserved for menus.

**Esc** exits fullscreen and can release mouse capture. Backtick is the default keyboard pause key. Resume requests mouse capture again. If prompted, click once to regain control without firing.

If the browser restricts mouse capture, drag to look and click to fire. On touchscreens use landscape orientation, the left stick to move, and swipes to turn. Tap OPEN at the entrance. Inside, tap CALL to direct civilians or hold it to demand surrender.

### Aim and sensitivity

Open **Settings → Gameplay** from the title screen or pause menu. During play, press **Backtick** (&#96;), the controller **Menu** button, or the pause icon. Changes save in this browser and apply when you resume.

There is no crosshair. Turn on **Tiny aiming dot** for an optional 3-pixel white dot that follows your aim. Fitted optics and lasers still show their own aiming points.

| Deadzone aim | How it feels |
| --- | --- |
| Off (default) | The view turns immediately and the sights stay centered. |
| Hip fire only | The gun follows your input with a slight delay. The view catches up and centers the sights on your target. Raising the gun centers them sooner. |
| Hip fire + sights | Weighted movement and automatic centering also apply while aiming down sights. Shots follow the sights. |

**Aim radius** controls how far the weapon can move, from 1° to 12°. Start at 6°. Drag in the test grid or move the right stick to try it. The grid is separate from your paused game.

Adjust **Mouse**, **Right stick** and **Touch** independently. **Aim down sights** scales turn speed while zoomed (53% by default). **Vertical scale** adjusts up and down movement. **Right stick deadzone** filters controller drift independently of weapon movement. Raise it if the view moves with the stick at rest. **Reset aiming** restores these controls and keeps your difficulty, video settings and career.

## Armory and saves

The free **Glock 17 Gen 5** is your starting sidearm. Open **Armory** to inspect equipment, spend mission pay and change your loadout. Prices are estimates in game USD. Every new gun starts with iron sights. A purchase equips the gun or fits the part shown in the preview. Switch between guns to recall their individual setups. **Each attachment purchase belongs to the equipped gun.** You can remove and refit that part for free on the same gun.

Under **Armory → Supplies**, select **Medkit** and choose **Buy medkit**. Each kit costs **$50**. You carry all purchased kits into missions, and unused kits stay in your career save. [First aid](#bleeding-and-first-aid) explains when to use them.

Older saves keep every compatible part already fitted. A loose part goes to the equipped gun or, if it cannot take that part, to the first compatible gun you own. The old sight and laser bundle still includes both pieces.

| Weapon | Price | Stock load / reserve | Caliber | Body damage (HP) |
| --- | ---: | ---: | --- | ---: |
| Glock 17 Gen 5 | Issued | 17 / 68 | 9×19 mm | 40 |
| .38 Special | $459 | 6 / 24 | .38 SPL | 75 |
| Glock 19 Gen 6 | $539 | 15 / 60 | 9×19 mm | 35 |
| FN 509 | $629 | 17 / 68 | 9×19 mm | 44 |
| Custom Glock | $749 | 17 / 68 | 9×19 mm | 38 |
| Colt 1911 | $899 | 7 / 28 | .45 ACP | 60 |
| Desert Eagle | $1,899 | 7 / 28 | .50 AE | 90 |
| MP7 A1 | $1,399 | 40 / 160 | 4.6×30 mm | 21 |
| AR-15 SLR | $1,599 | 30 / 120 | 5.56×45 mm | 57 |
| AK-74M | $1,799 | 30 / 120 | 5.45×39 mm | 63 |
| Benelli M4 | $2,049 | 7 / 28 | 12 ga | 20 × 8 pellets |

Hold fire with the **MP7 A1** to shoot automatically at **900 rounds per minute**. Each torso hit deals **21 HP**. Against body armor, each round has an independent **20% chance** to get through. Armor stops the other rounds without causing bleeding. Hits outside the torso use the usual damage multipliers.

Select a gun to see its loadout. The preview shows capacity, reserve, damage, maximum firing rate, reload time, time to reach 95% aim and recoil per shot. The Benelli shows time per shell. With any gun, firing interrupts a reload if you still have a round loaded.

Choose **Try at range** to test the displayed build for free. Equip the gun to buy or fit parts. The **.38 Special** takes only sights and barrel attachments. The other ten guns can use all five slots at once. Choosing a new part replaces only the part in that slot. **Remove** clears just that slot.

| Slot | Options | In-game effect |
| --- | --- | --- |
| Magazine | Magazine +5 ($49) | Adds five rounds without changing the reserve. |
| Sight | Dot sight ($299), SCAR reflex ($189), Micro dot ($219), Bridge dot ($249) | Adds an illuminated point when aiming. |
| Laser | Laser ($100) | Projects a red beam from the rail to the point of aim. It fades during sprints and switches off while reloading or treating a wound. |
| Flashlight | Spot light ($99), Flood light ($139) | A narrow or wide beam follows the sights. It fades while sprinting and switches off during a reload. |
| Barrel | Compensator ($109), Short ($269), Long ($379) or Rail suppressor ($449) | The compensator reduces muzzle rise by 20%. Suppressors shorten and quiet the report. On the Benelli they also tighten the pellet pattern by 5%. Flash, recoil, aim speed, damage and suspect awareness stay the same. |

**Armory → Career & saves** shows your record, the payout table and save controls. Your balance, purchases, loadouts, completed mission count and best grade save automatically in this browser profile at this address. Closing the tab ends the current mission. Anyone sharing that browser profile and address shares the same career. Use **Export save** to make a backup before moving the file, switching devices or clearing browser data. Use **Import save** to restore it. Private browsing can erase saves on exit. Export before leaving if the game indicates storage is temporary.

## Training and sound

In **Sandbox mode**, choose **Your weapon** and any compatible attachments before picking a scene. All eleven weapons are available for free. Your choices last until you refresh or close the tab. They leave your balance, inventory and mission loadout unchanged. On a controller, use up and down to move between fields and left and right to change a selection.

Open **Sandbox mode → Interactive tutorial** for six practical lessons. Enter the mall, use cover, reach the upper gallery and check the map, hit a target through glass and reload, direct a group to an exit, then complete a peaceful surrender. Use **Lessons** to retry or move on. The individual Sandbox scenes are still available.

**Sandbox mode → McDonald’s** opens the supplied restaurant as a free exploration map. Approach the doors and press **F**, **X** or **USE** to open or close them. The glazed windows block movement and allow sight and shots through. Use **M** for the floor plan. Sandbox exercises and replays award no money.

**Settings → Sound** has separate controls for voices and radio, effects and ambience. **Start with Effects low if you use headphones.** Try the same gun with and without a suppressor in the Sandbox firing range. You should still hear a sharp crack and the action cycling. The boom is shorter, with less echo. Reflections linger on the main court and in the mall. The smaller gym rooms, house and restaurant have shorter echoes. You can hear nearby suspects reload. Listen for the magazine seating, the slide or bolt closing on an empty reload, the revolver cylinder snapping shut or each shotgun shell clicking into place.

A one-frame muzzle flash lights the hands and sights. The weapon kicks back and rises, with less backward travel when aiming down sights. The Desert Eagle and .38 Special rise much farther and take longer to settle between shots.

Listen for the change from pavement to tile as you enter the restaurant. Boots sound different on the escalators and wooden floors. Sprinting adds a heavier footfall. Nearby footsteps shift left and right as you turn and sound muffled through walls. Listen for a sharp whiz on the side a bullet passes and a faint ring under sustained fire.

## Mission

### Westbridge Gym

Select **Deploy → Location → Westbridge Gym**. Start in reception. The whole sports centre is on one level. Each deployment places 36–107 suspects across 34 areas, with up to four in each. Their positions, weapons and armor vary. You carry extra reserve ammunition for the sweep.

- Press **F** on a keyboard or **X** on a controller to open or close the double doors. Both panels slide into the walls. The tactical map shows the gap between them as they move. Green rooms on the tactical map are clear.
- Look for the red vest on the main court. A hit anywhere on the wearer detonates it. He can also rush you and detonate at close range. Keep your distance. Solid cover blocks the blast.
- Find the **five deceased civilians** marked in amber on the map. Approach each one and tap **F** or **X** to report the death to dispatch. These casualties predate your arrival and do not count against civilian safety.
- Stop every threat and file every report. Move clear of the doors and hold **F** or **X** for 1.2 seconds to hand over. The gym awards full time points through eight minutes. **Redeploy** rolls a fresh encounter.

### McDonald’s

Select **Deploy → Location → McDonald’s** to search the evacuated restaurant. One armed suspect patrols one of four rooms. Listen for footsteps. The suspect watches the door when you force it and moves between firing positions and cover. Boards block sight, shots and surrender orders through both drive-through windows. Use **F**, **X** or **USE** to open doors. At the barricade, force the door and release the button. Aim at the suspect within 15 m and hold it again to order surrender. Use the same button for handoff. The next deployment picks a different room.

### Bleeding and first aid

On missions, gunshot wounds drain health until you stop the bleeding or finish the handoff. Get behind cover and hold the indicated control, or press and hold the treatment on the touchscreen. You lower your weapon during treatment. Releasing early cancels it without using supplies.

- **Two bandages** stop bleeding in 2.2 seconds each.
- **One tourniquet** stops bleeding in 0.4 seconds. You can still sprint. Movement speed drops by **15%** for the rest of the mission.
- **Medkits** from the Armory stop bleeding and restore up to **50 HP** in 3 seconds, capped at 100 HP. You can also use one after bleeding stops. Hold **H** or **D-pad up** while injured.

**If you’re bleeding at 27 HP or below, you go down.** You can crawl to cover and fire, but you can’t sprint or lean. Finish any treatment to get back up. Only medkits restore health. You can go down again after another hit. At zero HP the mission ends. Sandbox keeps its automatic player health recovery and leaves your medkits untouched.

### Damage and downed suspects

Unarmored suspects start at **100 HP**. Gym suspects wearing body armor start at **120 HP**. At **1–27 HP** they fall, drop their weapon and stay down until handoff. In the gym, each incapacitated suspect counts toward the sweep. In single-suspect missions, secure the weapon and request medical assistance.

Open **Settings → Gameplay → Damage map** from the title or pause menu to see the [hit locations](tools/release/incident/damage-map.svg). The same damage ranges apply to officers, suspects and civilians. Hitting a civilian still ends the mission for friendly fire.

| Hit location | Multiplier on base damage |
| --- | --- |
| Head | Instantly lethal, even with armor |
| Neck | 1.65–1.85× |
| Torso | 0.95–1.05× |
| Upper arm or thigh | 0.70–0.80× |
| Forearm or lower leg | 0.55–0.65× |
| Hand or foot | 0.35–0.45× |

The [Armory table](#armory-and-saves) lists base damage. Each hit rolls within its range, except for the fixed torso damage of the MP7 A1. For example, a 40 HP shot to the torso deals 38–42 HP, while a hit to the hand deals 14–18 HP. Bleeding can bring a wounded suspect down later. Try **Sandbox mode → Hit reactions** to see how much health remains after a hit.

In **Settings → Gameplay → Blood**, choose **Full** (default), **Half**, **1/4** or **None**. The quarter setting gives 25% of Full and 50% of Half. Blood settings affect the visuals only. Each character can leave a limited number of sprays and drips and at most one spreading pool after falling. Shooting a body again cannot restart the pool.

Both shotguns fire eight pellets in a pattern about 30 cm across at 10 m. Only pellets that connect count. The Benelli has 20 base damage per pellet. With a suppressor its pattern measures about 28.5 cm across at 10 m. Each M1897 pellet has 7 base damage on Tactical. The game adds the damage of all connecting pellets before rounding. Assisted difficulty reduces incoming damage. Reloads use the reserve you deploy with. There are no refills.

### Westbridge Mall

The mall is 120 m long. You and the NPCs can use the central escalators to travel between the ground floor and upper gallery. The steps are stationary. Press **M** to check the map for the floor and position of the last gunshot you heard.

The suspect starts at a reachable random position on either floor. Redeploying in the same session changes the location, character model and firearm. The suspect can roam, change floors and run to cover. After spotting you, the suspect turns gradually and takes at least 0.45 seconds to line up the first shot. Distance, sprinting and sustained fire reduce accuracy. Automatic weapons fire short bursts. Breaking the line of sight interrupts a burst. Civilians look for solid cover, abandon exposed hiding places, and choose escape routes that take them away from danger. They will evacuate on their own.

Shots can pass through glass storefronts and balcony panes in either direction. Glass still blocks movement. Solid walls and metal handrails still stop shots.

An evacuee who recently saw the suspect may call out a location in passing. Keep moving. There are at most three short reports per incident and the suspect may have moved since the sighting.

Hold **F**, **X** or **CALL** while facing the suspect within 15 m. Watch the weapon and wait for confirmation from Control. In missions and Free Play the suspect may lower the weapon to the floor, then raise it and fire. This can happen once per incident, with a 20% chance on Tactical or 10% on Assisted. Release the button before trying another order. The Surrender exercise and tutorial always use a genuine surrender.

A civilian hit by the player, three civilian casualties, or losing all your health ends the mission in failure. The debrief counts everyone who reached an exit before the handoff to the evacuation team.

### Handoff and score

For the gym, follow the [sweep and dispatch objectives](#westbridge-gym) above. In the other missions, you can still fire and reload after containment until you finish the handoff. Release the interaction button after containment. Approach the suspect and tap **F**, **X** or **CALL** when prompted to confirm custody or secure the weapon. Tap again to report all clear or request medical assistance. You can also request medical assistance before approaching. Hold the same button for 1.2 seconds to hand over at any time. The evacuation team takes responsibility for civilians still inside.

Containment earns 20 points. Civilian safety is worth up to 40, with 15 deducted per casualty. A confirmed surrender or stopping a suspect who raised their weapon in a false surrender earns 10 restraint points. Shooting a suspect after a genuine surrender forfeits those points. Earlier wounds do not. The two handoff tasks add 5 each.

For the mall and restaurant, the debrief shows response time from entry or deployment to containment. Parking, pauses and handoff time are excluded. You keep all 20 response points through 00:30. At 00:31 you lose one point, then one more every three seconds until the time bonus reaches zero at 01:28. Each successful mission pays once at debrief.

S pays $300. For each grade below S, divide by 1.3 and round the final payout to the nearest dollar. Failed missions pay nothing.

| Grade | Score | Pay |
| --- | --- | ---: |
| S | 100 | $300 |
| A | 90–99 | $231 |
| B | 75–89 | $178 |
| C | 60–74 | $137 |
| D | Below 60 on success | $105 |
| F | Mission failed | $0 |

### Debrief and replay

Select **Replay · 5×** after success or failure to watch the last mission on the restaurant plan or the parking lot and mall floor plans. Select an event or drag the timeline to seek. Space pauses or resumes, left and right skip two seconds, and Esc returns to the debrief. The replay stays in memory until the next deployment or page reload.

**Redeploy** returns to the briefing with the same location selected. Start a new incident there or choose the other location.

## Edit and build

The project includes ready-to-use game data in **public/mall.bin**, **tools/release/armory/** and **tools/release/restaurant/**. You can build it without Blender, the original ZIP files or a Google Drive connection.

The [release build](HANDOFF.md#source-history-and-rebuild) combines this repository's asset pack with the newer uploaded game module and the rendering and gameplay updates under **tools/release/**. From the project directory, use Node.js 22.12 or later, npm and Python 3.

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
- **src/session.js** contains the original encounter simulation. The release adds [gunplay and injuries](tools/release/incident/), [weapon builds](tools/release/armory/), [laser projection](tools/release/aim/laser.mjs) and [restaurant patrols](tools/release/restaurant/mission.mjs).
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

Textures load in pairs for the active scene. The game releases decoded source images after upload and keeps compressed data for restarts. The gym loads the suspect weapons used in the sweep. Single-suspect missions load only the current suspect weapon and its ammunition alongside the player's equipment. On replay, the parking lot has its own scene and buffers. A short transition at the doors lets the browser release exterior resources before uploading indoor textures.

The 2048 × 3072 skylight depth map is stored at full precision in twelve bands in **public/mall.bin**. Changing static architecture requires updating this baked lighting to match. When enabled, WebGL floor reflections use a 400 × 225 render target on Fast or 640 × 360 on Original and reuse their last projection for up to 85 ms when the view is close. The latest 128 impact marks and eight suspect casings use fixed-size pools.

A temporary WebGL context loss pauses the game. If the browser restores the context, the game reloads the graphics from the embedded assets and displays Resume. A browser tab that closes completely loses its in-memory mission state.

## Assets and credits

Westbridge Gym uses the supplied **16RA Gym.glb** from **gym-with-boxing-ring.zip**. The game rebuilds the walls on the source layout, retains the basketball court artwork and adds ceilings, working doors, lighting and furnishings. The ring and stair meshes are omitted.

The supplied **AI_Game Assets.zip** provided the 31 non-police character models from Characters_psx_1.2, GGBot's cars 01, 02, 03, 04, 07 and 08, fixtures and surfaces from Gas_station, a 9 mm box texture from Bullets and Boxes, and 19 recordings from the Stone, Stairs, Metal and Wood footstep sets.

The English officer, suspect, witness and PA voices and the effects bank were generated with OpenAI Sound. The release mixes new gunshots and mechanical sounds with earlier weapon recordings. It uses new footsteps, bullet passes, impacts, door and radio sounds, and indoor and outdoor ambience.

The view uses the gloved hands from **psx-first-person-arms-free-game-assets.zip**. The player rig has new sleeves, wrist and finger poses, recoil, sight alignment and reload animations. The supplied models were adapted for the game with stock configurations, moving parts, optimized geometry and textures. The restaurant gained clear glazing, swing doors, collision and a floor plan.

- [Glock 17 Gen 5](https://sketchfab.com/3d-models/glock-17-gen-5-51edcfacee184a92a9a89674cdb33e18) by AisuruArmy, [Sketchfab Standard](https://sketchfab.com/licenses).
- [H&K MP7 A1](https://sketchfab.com/3d-models/hk-mp7-a1-27cd4b48fb14451c86adad4c559082d6) by Steve Henry, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The game uses optimized geometry and textures, aligned sights, animated parts and interchangeable accessories.
- [Colt 1911](https://sketchfab.com/3d-models/colt-1911-e9c4fa703b6f4b388d84068c417da642) by Hung Do, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The game uses optimized textures and separates the slide, trigger and magazine for animation.
- [Pistol 9mm Custom](https://sketchfab.com/3d-models/pistol-9mm-custom-7bb44ec1d8e14925aeebbfa8374b87cf) by \~D-Try\~, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The source assemblies were separated into a stock pistol and seven optional fittings, with new animation pivots, sight glass, lighting, optimized meshes and baked textures.
- [.38 Special Revolver](https://sketchfab.com/3d-models/38-special-revolver-3246c31648204534a2c6d671fe38452e) by David Boese and [AR-15 SLR](https://sketchfab.com/3d-models/ar-15-slr-6f06a4c596094f5ea2e7edb7735005c8) by JaumWF, [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/).
- [FN-509 with tactical kit](https://sketchfab.com/3d-models/fn-509-with-tactical-kit-cc72e04581874a2e930fbec019c82d61) by rwroclav and [Shotgun Benelli M4](https://sketchfab.com/3d-models/shotgun-benelli-m4-e0d23db5a8b64ff2980875834b425c4b) by drollShark, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
- [Dot Sight](https://sketchfab.com/3d-models/dot-sight-8d530751bcfb41ce994cb42673ddfff7) by KwintenH and [FIXED JTH Scar Reflex Sight Attachment](https://sketchfab.com/3d-models/fixed-jth-scar-reflex-sight-attachment-8100b54fcd7e4314b21e6e6e45cd1a31) by Barcelo, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
- [Gm_mcdonalds](https://sketchfab.com/3d-models/gm-mcdonalds-fd96c0f20e994e7da4b5a44d62a9ef92) by CHANO, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Static lighting and ground shadows are baked from the adapted map.
- The Glock 19 Gen 6, AK-74M and Desert Eagle came from the supplied ZIP archives. Their embedded model metadata did not identify an author or license.

The **PSX gun pack** is by [Radint](https://radint.itch.io/). It provided the suspect's AKM, M1897, M4A1, MAC-10, AUG, SCAR, USP, USP V2 and XM8 models, plus casing meshes. Please retain Radint's profile credit.

Joint trajectories sampled from Microsoft Rocketbox's run, walk, idle and crouch animations drive the supplied character skeletons. The game layers hand positioning, head movement, surrender and other reactions onto these poses. The title artwork and retail display texture sheet were generated for this game.

The project includes Three.js, fflate, Rocketbox and font notices in public and embeds them in the standalone file. Bundled third-party art retains its original ownership and terms. Check those terms before redistributing the game.
