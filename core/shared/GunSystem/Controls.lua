--[[
	GunSystem / Controls
	The one list of keybinds, shown by the H overlay and the menu's CONTROLS page.
	Keep it in sync when you change a key (Config.Input). The gamepad list is ControlsGamepad.
]]

return {
	{ "W A S D", "Move" },
	{ "Space", "Jump / stand up from crouch or prone" },
	{ "1 - 5", "Your kit: primary, secondary, melee, 2 utility (choose it and fit attachments in the menu's LOADOUT)" },
	{ "Left click", "Fire / swing / throw (on a dropped gun, loot or the briefcase: take it)" },
	{ "Right click (hold)", "Aim down sights" },
	{ "Left Shift (aiming)", "Hold breath (steady scope, up to 6 s)" },
	{ "R", "Reload (shotgun: loads one shell at a time, fire to stop)" },
	{ "B", "Shotgun: shell type to load next (buck / slug / beanbag)" },
	{ "T", "Change sniper zero" },
	{ "N", "Take the suppressor off / put it back (only if one is fitted in the LOADOUT)" },
	{ "Z", "Takedown from behind (chokehold; with the knife out: silent kill)" },
	{ "J", "Grab / let go of a body (drag it out of sight)" },
	{ "K", "Bandage: stops your bleeding (3 s, not at 12+ HP/s). You start with 3" },
	{ "C", "Crouch (toggle) - harder to spot, quieter" },
	{ "X", "Prone (toggle)" },
	{ "Q / E", "Lean left / right (tap to toggle)" },
	{ "F (hold)", "Revive a downed player" },
	{ "G", "Open / close a door (shoot the lock off a locked one)" },
	{ "V", "Kick (break a door down: locked doors take two)" },
	{ "H", "Show / hide the controls list" },
	{ "M", "Open / close the menu" },
	{ "L", "Action wheel (the same actions as on a controller's wheel)" },
}
