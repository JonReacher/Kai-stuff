--[[
	Treadstone / Map / Garrison  (ModuleScript)
	The island's enemies, as core GuardSpawn markers (the boat's crew is in Boat). Each site is
	its own squad (they share what they see by radio) and has an EnemyArea its men never leave,
	so a fight at the prison doesn't pull the mansion's guards across the island; they come only
	if they hear it. Post holders (DefendRadius) stay near their post.
]]

local Build = require(script.Parent.Build)

local Garrison = {}

local LAND = Build.LAND
local function at(x: number, z: number, y: number?): Vector3
	return Vector3.new(x, (y or LAND) + 3, z)
end

local UP = LAND + 10.5 -- the mansion's upper floor (Sites)
local TOWER = LAND + 8 -- the prison watchtower deck
local PIER = 6

-- name -> { x0, z0, x1, z1 }
local AREAS = {
	Docks = { -60, 180, 80, 372 },
	Roads = { -168, -150, 182, 182 },
	Prison = { -249, 6, -171, 74 },
	Airfield = { 182, -122, 292, 84 },
	Mansion = { -98, -328, 98, -182 },
	MansionGate = { -45, -186, 45, -140 },
	JungleWest = { -215, -250, -100, 10 },
	JungleEast = { 100, -300, 200, -60 },
}

Garrison.DEFS = {
	-------------------------------------------------- DOCKS
	{ Name = "Pier Watch", Weapon = "M4", Role = "Flanker", Squad = "Docks", Area = "Docks",
		Position = at(0, 264, PIER), Patrol = { at(0, 264, PIER), at(0, 340, PIER), at(-24, 356, PIER), at(24, 356, PIER), at(0, 340, PIER) } },
	{ Name = "Dock Post", Weapon = "M4", Vest = 100, Role = "Anchor", DefendRadius = 10, Squad = "Docks", Area = "Docks",
		Position = at(14, 236), Watch = at(0, 330, PIER) },
	{ Name = "Boathouse", Weapon = "Glock", Role = "Rifleman", Squad = "Docks", Area = "Docks",
		Position = at(36, 197), Patrol = { at(36, 197), at(29, 207), at(18, 202), at(18, 225), at(18, 202) } },

	-------------------------------------------------- CHECKPOINT, ROADS, BARRACKS, MOTOR POOL
	{ Name = "Checkpoint", Weapon = "M4", Vest = 100, Role = "Anchor", DefendRadius = 8, Squad = "Roads", Area = "Roads",
		Position = at(-14.5, 140), Watch = at(0, 210) },
	{ Name = "Booth", Weapon = "Glock", Role = "Anchor", DefendRadius = 8, Squad = "Roads", Area = "Roads",
		Position = at(8, 135), Watch = at(4, 200) },
	{ Name = "Road West", Weapon = "Glock", Role = "Flanker", Squad = "Roads", Area = "Roads",
		Position = at(-25, 40), Patrol = { at(-25, 40), at(-160, 40) } },
	{ Name = "Road East", Weapon = "M4", Role = "Rifleman", Squad = "Roads", Area = "Roads",
		Position = at(25, 40), Patrol = { at(25, 40), at(175, 40) } },
	{ Name = "Off Duty", Weapon = "Glock", Role = "Rifleman", Squad = "Roads", Area = "Roads",
		Position = at(40, 74), Patrol = { at(40, 74), at(60, 74), at(50, 81.5) } },
	{ Name = "Mechanic", Weapon = "Glock", Role = "Rifleman", Squad = "Roads", Area = "Roads",
		Position = at(-58, 7), Patrol = { at(-58, 7), at(-46, 21), at(-68, 19) } },

	-------------------------------------------------- PRISON CAMP
	{ Name = "Prison Gate", Weapon = "M4", Vest = 100, Role = "Anchor", DefendRadius = 8, Squad = "Prison", Area = "Prison",
		Position = at(-176, 44), Watch = at(-120, 40) },
	{ Name = "Tower", Weapon = "M4", Role = "Anchor", DefendRadius = 3, Squad = "Prison", Area = "Prison",
		Position = at(-182, 15, TOWER), Watch = at(-130, 45) },
	{ Name = "Yard", Weapon = "M4", Role = "Rifleman", Squad = "Prison", Area = "Prison",
		Position = at(-205, 42), Patrol = { at(-205, 42), at(-228, 50), at(-240, 68), at(-186, 68), at(-185, 30) } },
	{ Name = "Cell Guard", Weapon = "Glock", Role = "Rifleman", Squad = "Prison", Area = "Prison",
		Position = at(-241, 24), Patrol = { at(-241, 24), at(-219, 24) } },
	{ Name = "Warden", Weapon = "Glock", Vest = 100, Role = "Anchor", DefendRadius = 6, Squad = "Prison", Area = "Prison",
		Position = at(-237, 31), Watch = at(-237, 24) },

	-------------------------------------------------- AIRFIELD
	{ Name = "Hangar Door", Weapon = "M4", Vest = 100, Role = "Anchor", DefendRadius = 10, Squad = "Airfield", Area = "Airfield",
		Position = at(244, -40), Watch = at(262, 10) },
	{ Name = "Hangar Mechanic", Weapon = "Glock", Role = "Rifleman", Squad = "Airfield", Area = "Airfield",
		Position = at(213, -55.5), Patrol = { at(213, -55.5), at(236, -55.5), at(236, -24), at(213, -24) } },
	{ Name = "Case Guard", Weapon = "M4", Vest = 100, Role = "Anchor", DefendRadius = 5, Squad = "Airfield", Area = "Airfield",
		Position = at(202, -50), Watch = at(207, -48) },
	{ Name = "Runway", Weapon = "M4", Role = "Flanker", Squad = "Airfield", Area = "Airfield",
		Position = at(249, -100), Patrol = { at(249, -100), at(249, 68) } },
	{ Name = "Radio Shack", Weapon = "Glock", Role = "Rifleman", Squad = "Airfield", Area = "Airfield",
		Position = at(244, 24), Patrol = { at(244, 24), at(232, 24), at(232, 2) } },

	-------------------------------------------------- MANSION COMPOUND
	{ Name = "Gate Captain", Weapon = "M4", Vest = 100, Role = "Anchor", DefendRadius = 10, Squad = "Mansion", Area = "MansionGate",
		Position = at(-10, -172), Watch = at(0, -120) },
	{ Name = "Gate Booth", Weapon = "Glock", Role = "Anchor", DefendRadius = 6, Squad = "Mansion", Area = "MansionGate",
		Position = at(9, -174), Watch = at(2, -120) },
	{ Name = "Grounds West", Weapon = "M4", Role = "Flanker", Squad = "Mansion", Area = "Mansion",
		Position = at(-15, -202), Patrol = { at(-15, -202), at(-91, -202), at(-91, -290), at(-50, -290), at(-91, -250) } },
	{ Name = "Grounds East", Weapon = "M4", Role = "Rifleman", Squad = "Mansion", Area = "Mansion",
		Position = at(15, -202), Patrol = { at(15, -202), at(90, -201), at(90, -250), at(45, -250), at(45, -292), at(45, -250) } },
	{ Name = "Pool", Weapon = "M4", Role = "Anchor", DefendRadius = 8, Squad = "Mansion", Area = "Mansion",
		Position = at(16, -206), Watch = at(0, -182) },
	{ Name = "Garage", Weapon = "Glock", Role = "Rifleman", Squad = "Mansion", Area = "Mansion",
		Position = at(57, -303), Patrol = { at(57, -303), at(88, -303), at(72, -296) } },
	{ Name = "Guardhouse", Weapon = "Glock", Role = "Rifleman", Squad = "Mansion", Area = "Mansion",
		Position = at(-84, -312), Patrol = { at(-84, -312), at(-65, -314), at(-80, -298) } },
	{ Name = "Front Door", Weapon = "M4", Vest = 100, Role = "Anchor", DefendRadius = 6, Squad = "Mansion", Area = "Mansion",
		Position = at(7, -247), Watch = at(0, -200) },
	{ Name = "Hall", Weapon = "Glock", Role = "Rifleman", Squad = "Mansion", Area = "Mansion",
		Position = at(0, -270), Patrol = { at(0, -270), at(-20, -264), at(-31, -270), at(-20, -264), at(20, -288), at(31, -282), at(20, -288) } },
	{ Name = "Bodyguard", Weapon = "M4", Vest = 100, Helmet = 100, Role = "Anchor", DefendRadius = 5, Squad = "Mansion", Area = "Mansion",
		Position = at(-8, -278, UP), Watch = at(-2, -291, UP) },
	{ Name = "Bodyguard Two", Weapon = "M4", Vest = 100, Helmet = 100, Role = "Rifleman", Squad = "Mansion", Area = "Mansion",
		Position = at(0, -262, UP), Patrol = { at(0, -262, UP), at(0, -286, UP), at(0, -248, UP), at(22, -248, UP), at(-22, -248, UP), at(0, -248, UP) } },
	{ Name = "Rafael Ortega", Weapon = "Glock", Vest = 100, Role = "Anchor", DefendRadius = 7, Squad = "Mansion", Area = "Mansion",
		Position = at(-30, -292, UP), Watch = at(-12, -278, UP) },

	-------------------------------------------------- JUNGLE PATROLS (alone)
	{ Name = "Jungle West", Weapon = "Glock", Role = "Flanker", Squad = "JungleWest", Area = "JungleWest",
		Position = at(-192, -12), Patrol = { at(-192, -12), at(-165, -90), at(-136, -170), at(-116, -232), at(-136, -170), at(-165, -90) } },
	{ Name = "Jungle East", Weapon = "M4", Role = "Rifleman", Squad = "JungleEast", Area = "JungleEast",
		Position = at(172, -78), Patrol = { at(172, -78), at(155, -140), at(130, -225), at(114, -284), at(130, -225), at(155, -140) } },
}

Garrison.LeaderName = "Rafael Ortega"

function Garrison.Build(root: Instance)
	local f = Build.Folder("Garrison", root)
	for name, b in AREAS do
		Build.Area(f, name, b[1], b[2], b[3], b[4])
	end
	for _, def in Garrison.DEFS do
		Build.Guard(f, def)
	end
	return #Garrison.DEFS
end

return Garrison
