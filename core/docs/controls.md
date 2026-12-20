# Roblox controls

[All games](../../README.md) · [GunSystem](../README.md) · [Studio setup](setup.md)

[Keyboard and mouse](#keyboard-and-mouse) · [Xbox controller](#xbox-controller) · [Change bindings](../README.md#input-keyboard-mouse-xbox-controller)

## Keyboard and mouse

| Input | Action |
|---|---|
| 1–5 | Your kit, in order: primary, secondary, melee, two utility items (chosen in the menu's **LOADOUT**) |
| Left click | Fire / swing / throw (a quick tap on an automatic always fires one round). Pointing at a dropped gun within 10 studs: **pick it up** instead. Pointing at **loot** or the **briefcase** within 8 studs: take it |
| Right click (hold) | Aim down sights |
| **Left Shift** (while aiming) | Hold breath: almost no sway, for up to 6 s, then out of breath for 3 s |
| R | Reload. The shotgun loads **one shell at a time** until full; fire at any time to stop loading |
| **B** | Shotgun: choose which shell type R loads next (buck → slug → beanbag) |
| T | Change sniper zero |
| **N** | Take the **suppressor** off / put it back (1.6 s, can't fire meanwhile). Only if one is fitted in the LOADOUT |
| **Z** | **Takedown** from behind: chokehold (knocks them out for 90 s), or a silent kill if the knife is out |
| **J** | Grab / let go of a body (drag it out of sight). Your weapon is put away while you drag; drawing one lets go |
| **K** | **Bandage** (tap): stops your bleeding in 3 s, both hands busy (weapon put away). Won't hold if you're losing 12 HP/s or more. You start with 3 |
| **C** | Crouch (toggle): harder to spot and silent footsteps |
| **X** | Prone (toggle). The scope is always steady while prone |
| **Q / E** | Lean left / right: tap to toggle, tap again to straighten (not while prone). The lean is deep (30° at the waist plus a hip shift) so your head and gun really clear a corner |
| Space | Stand up from crouch or prone |
| **F (hold 3 s)** | Revive a downed player or dummy |
| **G** | Open / close a door. A locked door has to have its lock shot off first (one hit within ~1 stud of the lock does it). The shot knocks the door ajar; G then swings it fully **open** |
| **V** | Kick: breaks a door down (a locked door takes two kicks), smashes glass, hurts whoever is in front of you |
| **H** | Show / hide the controls list in-game |
| **M** | Open / close the main menu |
| **L** | Action wheel (the same wheel a controller uses; move the mouse toward an action, click to choose, L again to close) |

No key does two things (checked at startup by `GunSystem/Input`). Left Shift is only hold-breath, because Roblox's Shift-lock camera is turned off. Every binding is a named action in `Config.Input.Actions`, so a game can remap keys or buttons in its GameConfig.

## Xbox controller

| Button | Action |
|---|---|
| Left stick / right stick | Move / look |
| **RT** | Fire / swing / throw |
| **LT** (hold) | Aim down sights |
| **L3** (hold, while aiming) | Hold breath |
| **X** | Reload |
| **LB / RB** | Previous / next weapon (Roblox's hotbar) |
| **A** | Jump / stand up from crouch or prone |
| **B** | Crouch (toggle) |
| **D-pad down** | Prone (toggle) |
| **D-pad left / right** | Lean left / right (tap to toggle) |
| **D-pad up** | Open / close a door |
| **Y** | Pick up what's in the middle of the screen: a dropped gun, loot, the briefcase |
| **R3** | Takedown from behind |
| **View** | **Action wheel**: kick, bandage, drag a body, revive (holds the nearest downed player's prompt for you), suppressor, shell type, zero, controls list, menu. Point either stick at an action, **A** to do it, **B** or View to close |
| Menu | Roblox's own menu (reserved by Roblox) |

One button, one action here too: the rare actions are on the wheel instead of sharing buttons. While the wheel is open, the game ignores every other action. The main menu selects its first button when a controller is used (stick / d-pad to move, A to press). The H list and the menu's CONTROLS page show this layout when you're playing with a controller.
