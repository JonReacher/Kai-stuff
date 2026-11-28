--[[
	GunSystem / ControlsGamepad
	The gamepad (Xbox) layout, shown by the controls list (H / wheel) and the menu's CONTROLS
	page when you're playing with a controller. Keep in sync with Config.Input.
]]

return {
	{ "Left stick", "Move" },
	{ "Right stick", "Look" },
	{ "RT", "Fire / swing / throw" },
	{ "LT (hold)", "Aim down sights" },
	{ "L3 (hold, aiming)", "Hold breath (steady scope, up to 6 s)" },
	{ "X", "Reload (shotgun: one shell at a time, fire to stop)" },
	{ "LB / RB", "Previous / next weapon" },
	{ "A", "Jump / stand up from crouch or prone" },
	{ "B", "Crouch (toggle)" },
	{ "D-pad down", "Prone (toggle)" },
	{ "D-pad left / right", "Lean left / right (tap to toggle)" },
	{ "D-pad up", "Open / close a door" },
	{ "Y", "Pick up what you're looking at (dropped gun, loot, briefcase)" },
	{ "R3", "Takedown from behind (knife out: silent kill)" },
	{ "View", "Action wheel: kick, bandage, drag a body, revive, suppressor, shell type, zero, controls, menu" },
	{ "In the wheel", "Point a stick, A to choose, B to close" },
}
