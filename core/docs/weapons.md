# Loadouts and weapons

[All games](../../README.md) · [GunSystem](../README.md) · [Studio setup](setup.md) · [Controls](controls.md)

[Attachments](#loadout-and-attachments) · [Sights](#sights-and-first-person-view) · [Weapons](#weapons) · [Model pack](#imported-gun-models-model-pack) · [Shotgun](#shotgun) · [Taser](#taser-x26-style)

These examples use [Test Range](../../games/testrange/) settings. [Treadstone](../../games/treadstone/) starts without a kit.

## Loadout and attachments

Open the menu (**M**, or before you deploy) → **LOADOUT**. Every pick is saved straight away and you get the kit the next time you spawn (DEPLOY, or your next respawn). Server: `CombatServer/Loadout`; settings: `Config.Loadout` and `Config.Attachments`.

- **Kit:** one **primary** (M4A1, Remington 870 or M24), one **secondary** (Glock 17 or Taser), one **melee** (knife or bat) and **two utility** items (grenade, rock, bottle, molotov). Only these are in your hotbar, in that order (1–5). Guns you pick up from enemies are extra and always kept.
- **Nothing is free.** A gun only has the sight, muzzle device or grip you fitted. Each slot shows what the option does, and the gun's line shows the combined effect (recoil, sway, aim speed, flash, noise).

| Gun | Slot | Options |
|---|---|---|
| M4A1 | Optic | **Iron sights** (flip-up rear aperture + front post; fastest to aim), **Red dot** (aim speed −8 %), **Holographic** (EOTech-style window, dot in a ring; aim speed −12 %) |
| M4A1 | Muzzle | **Flash hider** (flash −20 %), **Compensator** (recoil −22 %, flash +50 %, enemies hear it 20 % further), **Suppressor** (screwed on when you spawn) |
| M4A1 | Underbarrel | **None**, **Vertical grip** (recoil −15 %, sway −12 %, aim speed −10 %), **Angled grip** (recoil −6 %, aim speed +15 %) |
| Glock 17 | Muzzle | **None**, **Suppressor** |
| M24 | Muzzle | **None**, **Suppressor** |

- Each option is a real model on the gun (first and third person): the sights you look through change, and the support hand moves to the grip. Enemy guns carry iron sights and a flash hider.
- **Suppressor:** only with one fitted. It starts screwed on; **N** takes it off or puts it back.
- **Dev mode (testing):** the top of the LOADOUT page has **DEV MODE Off / On**. On: you get **every weapon** (all 11) right away, and the page shows only the attachment slots for M4, Glock and M24. Any change is fitted to the gun **immediately, even while it's in your hands**: the model, the first-person view, the stats and the suppressor state update on the spot. Turn it off for the real kit on your next spawn. Dev mode is off in the core defaults; the Test Range turns it on (`Loadout.DevModeAllowed = true` in its GameConfig). A real game leaves it off: the switch disappears and the server ignores dev mode.
- **Saving:** the loadout is saved between sessions with DataStores when the place allows it (Studio: Game Settings → Security → *Enable Studio Access to API Services*). Otherwise it lasts for the session.

## Sights and first-person view

- **Your own arms:** with an R15 avatar, first person shows **your avatar's own arms, hands and kicking leg, wearing your shirt and pants** (the limbs are cloned with your clothing and posed by the same IK). Non-R15 avatars fall back to the stock olive sleeves and black gloves. Toggle with `Config.Viewmodel.UseAvatarLimbs`.
- **Viewmodel** (`GunSystem/Viewmodel`): you see your hands holding whatever you have out: guns, bat, knife, rock, bottle, grenade or molotov. The arms are solved with IK onto each item's grip points, so the hands stay on the weapon through every animation:
  - equipping
  - walking bob, and lag behind fast mouse movement
  - recoil kick, and the muzzle flash from the gun you see
  - reload: the support hand pulls the mag out and puts a new one in
  - working the sniper's bolt
  - melee swings: a stab or slash with the knife, a big swing with the bat
  - throws: the arm goes back and the item leaves the hand
  - pulling the gun back when you're up against a wall
- **Aiming uses the real sights.** Each gun's recipe in `GunModels` has an `Aim` point: your eye behind the red dot (M4), behind the rear sight (Glock), or behind the scope (M24). Right-click brings that point to your eye, so the red dot or the front post sits exactly on the centre of the screen, which is where the bullet goes. The crosshair is hidden while aiming.
  - **Sights (rebuilt in round 8 to look like the real ones):**
    - **Iron sights:** a Matech-style flip-up rear with a perfectly round ghost-ring aperture (48 segments), protective wings and a windage drum, onto an A2 front sight post standing between its two protective ears. The front sight tower is on every M4 (as on the real gun), so with an optic you see it through the glass.
    - **Red dot (Aimpoint T-2 style):** a smooth round tube on a riser mount with front and rear hoods, elevation/windage caps, a knurled brightness dial, flip-up lens caps, amber-tinted front glass, and a small crisp red dot with a faint glow, drawn on a glass plane so it stays sharp at any distance.
    - **Holographic (EOTech EXPS3 style):** a boxy body with an arched hood over a rectangular window, a QD lever, battery cap and control buttons kept below your line of sight. The reticle is a thin red 68 MOA-style ring with a centre dot and four ticks, crisp and glowing.
  - The Glock (the imported kit model) has a white two-dot rear sight and a white-dot front post (three-dot picture): put the front dot between the two rear dots, tops level.
  - **Pistol slide and magazine (imported Glock):** the slide cycles on every shot and locks back on the last round; on a reload the magazine drops out and a fresh one goes up into the grip (see **Imported gun models**).
- **Kick (V):** your leg comes up into view and the camera dips so you can see your boot. Everyone else sees the leg kick too.
- Melee and throw hits land when the swing or throw reaches the front, not on the click.
- Colours and positions are in `Config.Viewmodel`: sleeve and glove colours, where each weapon sits at the hip, arm lengths, and the kick.

## Weapons

**Guns:** detailed part-built models (`GunModels`), plus bullet drop, drag, per-gun penetration and cylinder tracers. The models are:
- **M4A1:** rails, a front sight post, and a magazine that curves forward toward the barrel like the real one. Sights, muzzle device and grip come from the LOADOUT (iron sights + flash hider if you fit nothing).
- **Glock 17:** the real mesh model from the imported gun kit (threaded barrel), with white three-dot sights. See **Imported gun models** below.
- **M24:** scope with turrets, bolt handle, olive stock.

Each model has a `Muzzle` attachment at the barrel tip. Also new:

- **Muzzle flash:** built in layers, like a real flash: a white-hot core, a forward plume and tongue, 3–4 random side petals from the flash hider, an orange glow, a short bright light, and a puff of smoke that drifts and fades. It's randomized every shot and lasts about two frames. Its size is set per gun with `FlashSize`.
- **Sway while aiming:** set per gun with `Sway` in degrees (sniper 0.55°, M4 0.12°). It's multiplied by stance (crouch ×0.5, prone ×0), injuries, moving ×2 and breath.

**Melee:**

| | Type | Damage | Reach | Cooldown |
|---|---|---|---|---|
| Baseball Bat | Blunt | 32 | 6.5 | 0.85 s |
| Combat Knife | Sharp | 28 | 4.5 | 0.45 s |

**Throwables:**

| | Behaviour |
|---|---|
| Rock (×3) | Bounces. Blunt damage scaled by how fast it's moving when it hits |
| Glass Bottle (×2) | Shatters on first contact. A direct hit does blunt 8 plus sharp 14 (cuts that bleed) |
| M67 Grenade (×2) | 3.5 s fuse. 5 fragments spread over the body parts the blast can **see**, so cover blocks them. Certain death within 4 studs, falloff out to 24, knocks people down within 10 |
| Molotov (×2) | Shatters on first contact into a pool of fire (radius 9, lasts 14 s, 10 HP/s, and you stay on fire for 3 s after leaving) |

**How the molotov is kept honest:**

- The projectile raycasts every frame, so it can't pass through thin walls.
- The fire's centre is pulled back off the surface it hit.
- Each patch of fire is placed only if there's a clear line from the centre to that spot and to the floor below it. A wall therefore always blocks the fire.
- Wood, planks and fabric the flames can reach catch fire. They burn for 25 s, can spread to touching wood, hurt anyone next to them, and end up charred.
- To make any part flammable, give it the attribute `Flammable = true`.

## Imported gun models (model pack)

The place holds a model pack, **"the comprehensive gun kit"**, in **`ReplicatedStorage.GunAssets`** (moved out of Workspace, so it isn't in the map; it has no scripts). It lives in the place file, not in this folder: Rojo doesn't manage it (`ReplicatedStorage` ignores unknown children), so **save the place** after changing it. Inside: `WEAPONS` (assault rifles, battle rifles, DMRs, bullpups, SMGs, shotguns, sidearms, sniper rifles) and `ATTACHMENTS` (optics, grips/lights/rails, suppressors).

- **Which guns use it:** `GunModels.IMPORTS` maps a tool to a kit model (`Path`), how it's scaled to our hands (`Scale`), where our grip point is in the kit model (`Origin`), and which meshes it keeps (`Parts`, by mesh id, since the kit's parts are all called "Part"). Parts flagged in `Moving` are animated. The recipe then gives the aim point, muzzle and hand points measured on the model. If the pack is missing, or `Config.Models.UseImported = false`, the old part-built model is used.
- **Glock 17** (kit `WEAPONS/SIDEARMS/GLOCK 17`): slide, frame, trigger, threaded barrel and magazine; the kit's weapon light is left off. Scale 0.752 (slide 0.72 studs, as before). The kit's black sights get our white three dots (they ride on the slide). Aim point at the sight tops (0.39), muzzle at the end of the threaded barrel, so the suppressor screws onto the threads.
- **Animations (first person, `Viewmodel`):** the **slide** snaps back 0.2 studs and returns on every shot; after the **last round it stays locked back** (barrel showing) until the reload, and snaps forward when the reload finishes (slide release). On a reload the **magazine drops out** of the grip along the grip angle and disappears, the support hand fetches a new one, and it rides up in the hand into the well. Third person shows the same model (players and enemies), without the moving parts.
- **Adding another gun:** pick the kit model, find its part meshes and measure the sights (that's how the Glock was done: a preview copy against a grid in a test), add an `IMPORTS` entry and branch its recipe like `glock()`.

## Shotgun

The game models a Remington 870-style pump.

- Detailed model built from rounded parts: a round grooved walnut pump, a round-topped blued receiver with ejection and loading ports, a curved trigger guard, a pistol-grip stock that tapers down to a rubber recoil pad (with a white spacer), a domed magazine cap and a brass bead. **Aiming lines the bead up with the top of the receiver.**
- **Pump action:** after every shot your support hand racks the pump (you see it slide back and forward). Loading from empty racks a shell into the chamber at the end.
- **Shell-by-shell loading:** R starts loading. The gun rolls over and your hand brings each shell (coloured by type) up to the loading port. It keeps going until the tube is full, you run out of that shell type, or you fire.
- **Tube order is realistic (last in, first out).** The shell in the chamber fires first, then the last one you pushed in. The HUD shows **NEXT** (what fires next) and **LOAD** (what R will put in) as `Remington 870   NEXT: BUCK   LOAD: SLUG [B]`. The ammo counter shows shells in the gun / spare shells of the LOAD type.
- 4 in the tube + 1 in the chamber. Spare: 24 buck, 10 slug, 10 beanbag.

| Shell | What it does |
|---|---|
| **Buckshot** (red) | 9 pellets × 13 damage in a 2.4° cone. Each pellet is its own validated bullet with its own hit roll (organs, arteries, bones). Brutal up close, falls off fast after 25 studs. A vest stops almost all of it (about 4 damage per pellet gets through as blunt force). |
| **Slug** (green) | One 80-damage projectile, good out to ~100 studs, 0.3 armor penetration and some wall penetration. |
| **Beanbag** (orange) | Less-lethal. Slow (you can see it drop), 22 damage, **never penetrates**, **no bleeding**. Torso hits bruise (BRUISED) and have a 50% chance (25% through a vest) to put the target on the ground for 3 s, WINDED (no holding breath for 12 s). A head hit is dangerous: 2.5× damage and a 60% knockout with concussion. Limbs can rarely break. |

## Taser (X26-style)

- Two probes on wires, 15-stud range. The bottom probe angles 8° down, so the spread grows with distance (like the real thing). The wires are visible (copper Beams from the gun to each probe) for the 5 s cycle, and snap if you back off too far.
- **Both probes have to land on the same person** to close the circuit. Then they lock up: ragdoll for 5 s (reuses the knockout), twitching, sparks and a crackle at the probes, **no damage**. The target drops whatever they hold.
- **Armor (decided for realism):** the barbs are only ~9 mm long and can't reach skin through soft body armor. A probe that lands on a vest- or helmet-covered zone (with armor left) sticks in the armor and doesn't count. Against an armored target, aim for the arms, hips or legs. The hit log tells you: `TASED`, `PROBE STOPPED BY ARMOR` or `ONE PROBE - NO CIRCUIT`.
- One cartridge, then R to put in a new one (3 spare). The battery needs the full 5 s cycle between shots.

## Third-person two-handed hold

Every character holding a gun (players and enemies) holds it with both hands in third person: rifles held close at the chest with elbows bent and the body turned side-on (muzzle down at low-ready while patrolling, pitched up to the target in a fight), pistols pushed out in a two-handed grip. The arm IK uses the rig's real joint points (avatar bodies often have the elbow offset from straight below the shoulder, which earlier threw the hands up by the face). The gun pitches to where the character is aiming (players send their aim pitch to the server about 10 times a second; enemies set it themselves). The right hand is on the grip and the left on the forend. Roblox arms are short for these guns, so the left hand slides back along the gun until it can reach. This is done by the animator on every client (`ProceduralAnimator`), positions are in `Config.Animation.Hold`. Prone keeps the existing prone pose. Checked on enemies in Studio; seeing another *player's* hold needs a 2-player test.
