# Damage and recovery

[All games](../../README.md) · [GunSystem](../README.md) · [Studio setup](setup.md) · [Controls](controls.md)

[Injuries](#damage-and-injuries) · [Movement](#injuries-that-stop-movement) · [Reviving](#down-revive-death) · [Bandages and loot](#bandages-and-loot)

## Damage and injuries

Every hit goes through `CombatServer/Damage`:

> base damage × zone multiplier (per damage type) × range falloff × wall penetration → armor → injuries

Where the hit lands on the body part matters:

| Body part | Injury | Effect |
|---|---|---|
| Head (upper) | **Brain** | Instant death, unless a helmet stops it |
| Head (lower) | Face | Bleed 2/s, sway ×1.4 for 20 s |
| Chest, left-centre | **Heart** | Downed immediately, bleeds out in **5 s** |
| Chest, rest | **Lung** | Bleed 3/s, **can't hold breath**, sway ×1.6 |
| Back, centre (chest or pelvis) | **Spine** | Downed immediately |
| Stomach, right side | Liver | Bleed 4/s |
| Stomach, rest | Gut | Bleed 1.5/s |
| Upper arm | Brachial artery (15% chance) | Bleed 4/s |
| Upper leg | **Femoral artery** (20% chance) | Bleed 7/s |
| Arm, centre line | **Broken arm** | Spread ×2.5, sway ×2.5, recoil ×1.5, reload ×1.6, slower melee, weaker throws |
| Thigh, centre line | **Broken femur** | Speed ×0.35, no jumping |
| Shin or foot, centre line | Broken shin | Speed ×0.6, no jumping |

- **Damage types:**
  - **Bullet:** organs; bones break based on where the bullet lands.
  - **Sharp** (knife, glass): organs, 2× artery chance, almost always bleeds, and vests are good against it.
  - **Blunt** (bat, rock, bottle): no organ damage, but a 35% chance to break bones, and a **head hit has a 50% chance to knock you out** (8 s ragdoll, then a concussion). Vests only half-protect.
  - **Explosive:** grenade fragments that can hit organs and break bones.
- **Armor:** a vest or helmet absorbs damage. Whether the round or blade gets through to the organs is a roll against the weapon's `ArmorPenetration`.
- **Bleeds** stack and run out over time. The HUD shows HP lost per second.

## Injuries that stop movement

Both legs out (both limp or broken, e.g. a femur or tibia fracture on each side) means the character **can't stand**: they're forced prone and can only crawl at about 1 stud/s, and can't jump. This applies to players and enemies. An enemy with both legs out won't try to move to cover; half the time it surrenders, otherwise it keeps shooting from the ground. An enemy with both arms limp can't draw a sidearm.

## Down, revive, death

- Reaching 0 HP **downs** you instead of killing you. You fall into a ragdoll, drop your weapon and bleed out in 10 s.
- Another player holding **F for 3 s** revives you with 30 HP, and the bleeding is stopped. Broken bones remain.
- A brain hit, overkill damage (80 or more past 0 HP), or any hit of 5 or more on a downed body kills outright.
- On death, the body ragdolls.

## Bandages and loot

`CombatServer/Supplies` (core), settings in `Config.Bandage` and `Config.Loot`; the loot tables (Medical / Kitchen / Armory / General) are the Test Range's, in its GameConfig.

- **Bandages:** in [Test Range](../../games/testrange/), you start every life with **3** (up to 8 in the pouch). **K** puts one on: 3 s with both hands on the wound, so your weapon is put away. Drawing a weapon, going down or being knocked out stops it, and the bandage isn't used.
  - When it finishes, **all your bleeding stops**.
  - If you're losing **12 HP/s or more** (`MaxBleedRate`: a femoral artery plus anything, or several big wounds), a bandage won't hold. It isn't used, and the HUD says TOO FAST TO BANDAGE.
  - Broken bones and other injuries stay.
  - The wound readout (bottom left) shows **BANDAGES n**, **[K] BANDAGE** while you bleed, and a countdown while you work.
- **Loot:** 30 spots on furniture in the compound's and Old Town's buildings (parts tagged `LootSpot` with attribute `Table`, placed by MapBuilder). Each rolls an item from its kind of place, and 20 % are empty:
  - **Medical** (clinic, apartment bed, HQ bunk): mostly bandages.
  - **Kitchen** (cafe, apartments, barracks table, HQ kitchen, market): bottles, bandages, rocks, the odd molotov.
  - **Armory** (command-post armory, guard booth, storage, HQ guard room and office safe): 5.56, 9mm, buckshot, 7.62, the odd grenade.
  - **General** (everywhere else): a bit of everything.
- **Taking it:** point at it within 8 studs and click (a small label shows up close, never through walls).
  - **Ammo** (an olive can, or a red box of shells) goes into the reserve of the matching gun you carry. If you don't carry that gun, you're told so and it stays.
  - **Bandages** go in your pouch (not past 8).
  - **Throwables** add one to the one you carry, or give you one in a new slot. Found items are never stripped by the loadout.
- Everything is rolled again when you respawn (with the garrison and the briefcase).
