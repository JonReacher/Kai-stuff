--[[
	Treadstone / Map / Sites  (ModuleScript)
	Everything built on the island: roads, the DOCKS and pier, the CHECKPOINT, the BARRACKS and
	MOTOR POOL by the crossroads, the PRISON CAMP (west, the prisoner), the AIRFIELD and hangar
	(east, the stolen CIA case) and the MANSION COMPOUND (north, the cartel leader).
	Sites.Build(root) returns where the mission needs things (the hostage's cell, ...).
	Coordinates: see Layout.
]]

local CollectionService = game:GetService("CollectionService")

local Build = require(script.Parent.Build)
local Layout = require(script.Parent.Layout)

local L = Build.Look
local LAND = Build.LAND
local V = Vector3.new
local Part, Box, Wall, Room, Roof, Lamp = Build.Part, Build.Box, Build.Wall, Build.Room, Build.Roof, Build.Lamp
local Win, Door, Gap, CellDoor = Build.Win, Build.Door, Build.Gap, Build.CellDoor

local Sites = {}

local FLOOR = LAND + 0.05 -- interior floors sit a hair above the terrain

local function floor(parent: Instance, x0: number, z0: number, x1: number, z1: number, look, top: number?)
	return Build.Slab(parent, "Floor", x0, z0, x1, z1, top or FLOOR, look or L.CONCRETE, 1)
end

local function lightPole(parent: Instance, x: number, z: number, height: number?, base: number?)
	local h = height or 14
	local y0 = base or LAND
	Part(parent, "LightPole", V(0.5, h, 0.5), CFrame.new(x, y0 + h / 2, z), L.METAL)
	Lamp(parent, V(x, y0 + h - 0.3, z), 40, 1.4)
end

local function drums(parent: Instance, x: number, z: number, n: number, y0: number?)
	for i = 1, n do
		local a = i * 2.1
		Part(parent, "OilDrum", V(3, 2.2, 2.2), CFrame.new(x + math.cos(a) * 1.4 * (i > 1 and 1 or 0), (y0 or LAND) + 1.5, z + math.sin(a) * 1.4 * (i > 1 and 1 or 0))
			* CFrame.Angles(0, 0, math.pi / 2), if i % 2 == 0 then L.RUST else { Color3.fromRGB(40, 70, 120), Enum.Material.Metal }, Enum.PartType.Cylinder)
	end
end

local function container(parent: Instance, x: number, z: number, yaw: number, color: Color3, y0: number?)
	local look = { color, Enum.Material.CorrodedMetal }
	Box(parent, "Container", V(8, 8.5, 20), x, z, look, yaw, y0)
end

---------------------------------------------------------------------
-- ROADS (asphalt strips, palms along the main road, low walls for cover)
---------------------------------------------------------------------
local function roads(root: Instance, rng: Random)
	local f = Build.Folder("Roads", root)
	for i, r in Layout.Roads do
		local x0, z0, x1, z1 = r[1], r[2], r[3], r[4]
		Build.Slab(f, "Road", x0, z0, x1, z1, LAND + 0.2, L.ASPHALT, 0.6)
		-- dashed centre line
		local alongZ = (z1 - z0) > (x1 - x0)
		local len = if alongZ then z1 - z0 else x1 - x0
		for d = 4, len - 4, 12 do
			local cf = if alongZ then CFrame.new((x0 + x1) / 2, LAND + 0.22, z0 + d) else CFrame.new(x0 + d, LAND + 0.22, (z0 + z1) / 2)
			Build.Ghost(Part(f, "RoadLine", if alongZ then V(0.4, 0.05, 5) else V(5, 0.05, 0.4), cf, L.WHITE))
		end
		local _ = i
	end
	-- palms along the main road (both sides), clear of the junctions and sites
	for z = -150, 225, 26 do
		if math.abs(z - 40) > 20 and math.abs(z - 140) > 26 then
			Build.Palm(f, V(-13 - rng:NextNumber() * 3, LAND, z + rng:NextNumber() * 6), rng)
			Build.Palm(f, V(13 + rng:NextNumber() * 3, LAND, z + 13 + rng:NextNumber() * 6), rng)
		end
	end
	-- low stone walls and wrecks at the roadside: somewhere to drop behind on the open road
	for _, w in { { -11, 95, 90 }, { 11, 72, 90 }, { -11, -20, 90 }, { 11, -60, 90 }, { -11, -110, 90 }, { 11, -140, 90 },
		{ -80, 52, 0 }, { -130, 28, 0 }, { 70, 28, 0 }, { 120, 52, 0 }, { 160, 28, 0 } } do
		Box(f, "LowStoneWall", V(12, 3.4, 1.6), w[1], w[2], L.STONE, w[3])
	end
	Build.Car(f, -12, -75, 8, Color3.fromRGB(150, 60, 40))
	Build.Car(f, 100, 52, 92, Color3.fromRGB(200, 200, 190))
	Build.Car(f, -110, 27, -85, Color3.fromRGB(60, 80, 60))
	-- telephone poles along the cross road
	for x = -180, 180, 45 do
		if math.abs(x) > 20 then
			Part(f, "Pole", V(0.8, 16, 0.8), CFrame.new(x, LAND + 8, 52), L.DARK_WOOD)
			Part(f, "PoleArm", V(4, 0.4, 0.4), CFrame.new(x, LAND + 15, 52), L.DARK_WOOD)
		end
	end
end

---------------------------------------------------------------------
-- DOCKS: a ramp down from the road onto the pier (deck at 6), a T-head, the boathouse,
-- fuel tanks and containers on the spit
---------------------------------------------------------------------
local function docks(root: Instance, rng: Random)
	local f = Build.Folder("Docks", root)
	local top = Layout.PierTop
	Build.Ramp(f, "PierRampDeck", V(0, top, 258), V(0, LAND, 244), 14, L.DOCK_WOOD)
	Build.Slab(f, "Pier", -7, 257.5, 7, 345, top, L.DOCK_WOOD, 1)
	Build.Slab(f, "PierHead", -32, 345, 32, 366, top, L.DOCK_WOOD, 1)
	for z = 262, 345, 12 do
		for _, x in { -6.5, 6.5 } do
			Part(f, "Piling", V(18, 1.2, 1.2), CFrame.new(x, top - 9, z) * CFrame.Angles(0, 0, math.pi / 2), L.DARK_WOOD, Enum.PartType.Cylinder)
		end
	end
	for x = -30, 30, 10 do
		for _, z in { 346, 365 } do
			Part(f, "Piling", V(18, 1.2, 1.2), CFrame.new(x, top - 9, z) * CFrame.Angles(0, 0, math.pi / 2), L.DARK_WOOD, Enum.PartType.Cylinder)
		end
	end
	-- bollards and kit on the T-head; a dock office (open booth)
	for _, x in { -28, -14, 14, 28 } do
		Part(f, "Bollard", V(1.4, 1.4, 1.4), CFrame.new(x, top + 0.7, 364.5) * CFrame.Angles(0, 0, math.pi / 2), L.METAL, Enum.PartType.Cylinder)
	end
	do
		local x0, z0, x1, z1 = 16, 347, 28, 357
		Room(f, "DockOffice", x0, z0, x1, z1, 8, { N = { Win(4) }, S = { Gap(4, 4) }, W = { Win(3) }, E = { Win(3) } }, L.SHEET, top)
		Roof(f, x0, z0, x1, z1, top + 8, L.SHEET)
		Box(f, "Desk", V(4, 2.6, 2), 22, 349.5, L.DARK_WOOD, 0, top)
		Build.Loot(f, V(22, top + 2.7, 349.5), "General")
	end
	Build.Crate(f, -20, 352, 3.5, 10, top)
	Build.Crate(f, -16.5, 352.5, 3, -6, top)
	Build.Crate(f, -18, 352, 3, 30, top + 3.5)
	drums(f, -26, 360, 3, top)
	Build.Crate(f, 4, 300, 3, 15, top)
	Build.Crate(f, -4.5, 320, 3, -20, top)
	drums(f, 4.5, 280, 2, top)
	lightPole(f, 6.5, 300, 10, top)
	lightPole(f, -30, 350, 10, top)

	-- sandbagged post at the foot of the pier
	Build.Sandbags(f, V(10, 0, 232), V(18, 0, 232))
	Build.Sandbags(f, V(18.9, 0, 233), V(18.9, 0, 240))
	-- fuel tanks and containers west of the road
	for i, z in { 200, 212 } do
		Part(f, "FuelTank", V(16, 7, 7), CFrame.new(-34, LAND + 3.8, z) * CFrame.Angles(0, math.pi / 2, 0), L.WHITE_METAL, Enum.PartType.Cylinder)
		Box(f, "TankCradle", V(1, 1.6, 7), -34, z - 5, L.METAL)
		Box(f, "TankCradle", V(1, 1.6, 7), -34, z + 5, L.METAL)
		local _ = i
	end
	container(f, -22, 230, 90, Color3.fromRGB(150, 50, 40))
	container(f, -40, 228, 80, Color3.fromRGB(40, 80, 130))
	container(f, -31, 229, 84, Color3.fromRGB(70, 110, 70), LAND + 8.5)
	Build.Crate(f, 20, 222, 3.5, 25)
	Build.Crate(f, 23.5, 223, 3, 0)

	-- the boathouse: open to the water on the south, a door to the road on the west
	do
		local x0, z0, x1, z1 = 24, 190, 50, 214
		floor(f, x0, z0, x1, z1, L.DOCK_WOOD)
		Room(f, "Boathouse", x0, z0, x1, z1, 10, { N = { Win(8), Win(17) }, S = { Gap(6, 14, 9) }, W = { Door(10) }, E = { Win(10, 5) } }, L.WOOD)
		Roof(f, x0, z0, x1, z1, LAND + 10, L.SHEET, 1)
		-- a speedboat on its trailer
		Box(f, "Trailer", V(6, 1, 16), 37, 202, L.METAL, 0, LAND + 0.6)
		Box(f, "Speedboat", V(5.5, 3, 15), 37, 202, L.WHITE, 0, LAND + 1.6)
		Box(f, "Workbench", V(8, 3, 2.4), 30, 192, L.DARK_WOOD)
		Build.Loot(f, V(29, LAND + 3.1, 192), "General")
		Build.Loot(f, V(46, LAND + 0.1, 194), "Kitchen")
		Lamp(f, V(37, LAND + 9.5, 202), 22)
	end
	local _ = rng
end

---------------------------------------------------------------------
-- CHECKPOINT on the main road (z 140): booth, barrier, sandbag nest, chicane
---------------------------------------------------------------------
local function checkpoint(root: Instance)
	local f = Build.Folder("Checkpoint", root)
	local x0, z0, x1, z1 = 10, 131, 17, 139
	floor(f, x0, z0, x1, z1)
	Room(f, "Booth", x0, z0, x1, z1, 8, { N = { Win(1.5, 4) }, S = { Win(1.5, 4) }, W = { Gap(2, 3.5), }, E = { Win(2) } }, L.CONCRETE)
	Roof(f, x0, z0, x1, z1, LAND + 8, L.DARK_CONCRETE, 1)
	Box(f, "BoothDesk", V(2, 2.6, 4), 15.5, 135, L.DARK_WOOD)
	Build.Loot(f, V(15.5, LAND + 2.7, 135), "Armory")
	-- the boom barrier (down)
	Box(f, "BarrierPost", V(1, 3.6, 1), 8.5, 140.5, L.YELLOW)
	Build.Ghost(Part(f, "Boom", V(15, 0.5, 0.5), CFrame.new(1, LAND + 3.3, 140.5), L.RED))
	-- chicane
	Build.Barrier(f, -2.5, 162, 0)
	Build.Barrier(f, 2.5, 172, 0)
	Build.Barrier(f, -2.5, 120, 0)
	-- sandbag nest west of the road
	Build.Sandbags(f, V(-18, 0, 135), V(-11, 0, 135))
	Build.Sandbags(f, V(-18.9, 0, 135), V(-18.9, 0, 145))
	Build.Sandbags(f, V(-11, 0, 145), V(-18, 0, 145))
	lightPole(f, 12, 145)
	lightPole(f, -14, 128)
end

---------------------------------------------------------------------
-- BARRACKS (east of the crossroads) and MOTOR POOL (west)
---------------------------------------------------------------------
local function barracks(root: Instance)
	local f = Build.Folder("Barracks", root)
	local x0, z0, x1, z1 = 30, 62, 70, 84
	floor(f, x0, z0, x1, z1, L.WOOD)
	Room(f, "Barracks", x0, z0, x1, z1, 9, {
		N = { Win(8), Win(20), Win(32) },
		S = { Win(8), Win(28) },
		W = { Door(9) },
		E = { Door(9, true) },
	}, L.BLOCK)
	Roof(f, x0, z0, x1, z1, LAND + 9, L.SHEET, 1)
	for _, x in { 36, 44, 52, 60 } do
		Box(f, "Bunk", V(2.8, 1.6, 6), x, 66.5, L.FABRIC)
		Box(f, "BunkFrame", V(3, 0.4, 6.2), x, 66.5, L.METAL, 0, LAND + 1.6)
		Box(f, "Footlocker", V(2.4, 1.4, 1.6), x, 70.5, L.GREEN_METAL)
	end
	Box(f, "Table", V(6, 2.6, 3), 50, 78, L.DARK_WOOD)
	Box(f, "Locker", V(2, 6, 1.4), 67, 81.5, L.METAL)
	Box(f, "Locker", V(2, 6, 1.4), 64.8, 81.5, L.METAL)
	Build.Loot(f, V(50, LAND + 2.7, 78), "Kitchen")
	Build.Loot(f, V(66, LAND + 0.1, 80), "Armory")
	Build.Loot(f, V(44, LAND + 1.5, 70.5), "Medical")
	Lamp(f, V(42, LAND + 8.6, 73), 18)
	Lamp(f, V(58, LAND + 8.6, 73), 18)
end

local function motorPool(root: Instance)
	local f = Build.Folder("MotorPool", root)
	-- a carport on posts
	floor(f, -72, 0, -34, 26)
	for _, x in { -72, -53, -34 } do
		for _, z in { 0.5, 25.5 } do
			Part(f, "Post", V(1, 9, 1), CFrame.new(x, LAND + 4.5, z), L.METAL)
		end
	end
	Roof(f, -72, 0, -34, 26, LAND + 9, L.SHEET, 1)
	Build.Car(f, -62, 12, 90, Color3.fromRGB(70, 80, 60))
	Box(f, "TruckBed", V(7, 4, 14), -44, 12, L.GREEN_METAL, 90, LAND + 1)
	Box(f, "TruckCab", V(7, 5, 5), -36, 12, L.GREEN_METAL, 90, LAND + 1)
	Box(f, "Workbench", V(8, 3, 2.4), -58, 2.5, L.DARK_WOOD)
	Build.Loot(f, V(-58, LAND + 3.1, 2.5), "General")
	drums(f, -70, 22, 3)
	Lamp(f, V(-53, LAND + 8.5, 13), 26)
end

---------------------------------------------------------------------
-- PRISON CAMP (west): walls x -250..-170, z 5..75. Gate east (the road), a back door west,
-- a rubble hole in the north wall (from the jungle). Cell block, guard hut, watchtower.
-- The prisoner is in the middle cell (locked: pick it, shoot the lock or kick it).
---------------------------------------------------------------------
local function prison(root: Instance)
	local f = Build.Folder("PrisonCamp", root)
	local H = 9
	Build.Slab(f, "Yard", -250, 5, -170, 75, LAND + 0.08, L.DIRT, 0.4)
	Wall(f, "PrisonWall", V(-250, 0, 5), V(-170, 0, 5), H, { Gap(20, 4, 6) }, L.CONCRETE, 1.4) -- north, the hole
	Wall(f, "PrisonWall", V(-250, 0, 75), V(-170, 0, 75), H, {}, L.CONCRETE, 1.4) -- south
	Wall(f, "PrisonWall", V(-250, 0, 5), V(-250, 0, 75), H, { Door(18, true) }, L.CONCRETE, 1.4) -- west
	Wall(f, "PrisonWall", V(-170, 0, 5), V(-170, 0, 75), H, { Gap(29, 12, H) }, L.CONCRETE, 1.4) -- east, the gate
	for _, c in { { -250, 5 }, { -170, 5 }, { -250, 75 }, { -170, 75 } } do
		Box(f, "CornerPost", V(2.2, H + 0.6, 2.2), c[1], c[2], L.DARK_CONCRETE)
	end
	Box(f, "GatePost", V(2, H + 1, 2), -170, 33, L.DARK_CONCRETE)
	Box(f, "GatePost", V(2, H + 1, 2), -170, 47, L.DARK_CONCRETE)
	-- razor wire along the wall tops
	for _, w in { { -210, 5, 80, 0 }, { -210, 75, 80, 0 }, { -250, 40, 70, 90 }, { -170, 19, 28, 90 }, { -170, 61, 28, 90 } } do
		Build.Ghost(Part(f, "RazorWire", V(w[3], 0.8, 0.8), CFrame.new(w[1], LAND + H + 0.4, w[2]) * CFrame.Angles(0, math.rad(w[4]), 0) * CFrame.Angles(math.pi / 2, 0, 0), L.METAL, Enum.PartType.Cylinder))
	end
	-- rubble at the north hole
	Box(f, "Rubble", V(2.5, 1.2, 2), -233, 7.5, L.DARK_CONCRETE, 25)
	Box(f, "Rubble", V(1.8, 0.8, 1.6), -224.5, 2.5, L.DARK_CONCRETE, -40)

	-- CELL BLOCK x -244..-216, z 12..38: cells z 12..20 (fronts at z 20), corridor 20..28, office + interrogation 28..38
	local bx0, bz0, bx1, bz1 = -244, 12, -216, 38
	floor(f, bx0, bz0, bx1, bz1)
	Room(f, "CellBlock", bx0, bz0, bx1, bz1, H, {
		N = { Win(4, 2, 6, 1.5), Win(13, 2, 6, 1.5), Win(22, 2, 6, 1.5) }, -- high slits in the cells
		S = { Win(5), Win(20) },
		W = { Door(10, true) },
		E = { Door(10) },
	}, L.BLOCK)
	Wall(f, "CellFront", V(bx0, 0, 20), V(bx1, 0, 20), H, { CellDoor(2.5), CellDoor(11.5, true), CellDoor(21) }, L.BLOCK)
	Wall(f, "CellWall", V(-235, 0, 12), V(-235, 0, 20), H, {}, L.BLOCK)
	Wall(f, "CellWall", V(-226, 0, 12), V(-226, 0, 20), H, {}, L.BLOCK)
	Wall(f, "RoomWall", V(bx0, 0, 28), V(bx1, 0, 28), H, { Gap(5, 4), Gap(19, 4) }, L.PLASTER)
	Wall(f, "RoomWall", V(-230, 0, 28), V(-230, 0, 38), H, {}, L.PLASTER)
	Roof(f, bx0, bz0, bx1, bz1, LAND + H, L.ROOF, 0.6)
	for _, x in { -239.5, -230.5, -221 } do
		Box(f, "Cot", V(6, 1.4, 2.4), x, 13.4, L.FABRIC) -- along the back wall, clear of the door
	end
	Box(f, "OfficeDesk", V(5, 2.6, 2.6), -238, 34, L.DARK_WOOD)
	Box(f, "FileCabinet", V(1.8, 4.5, 1.6), -243, 29.5, L.METAL)
	Box(f, "InterrogationTable", V(4, 2.6, 3), -222, 33, L.METAL)
	Box(f, "Chair", V(1.6, 3, 1.6), -222, 36, L.METAL)
	Build.Loot(f, V(-238, LAND + 2.7, 34), "Armory")
	Build.Loot(f, V(-243, LAND + 4.6, 29.5), "Medical")
	Build.Loot(f, V(-221, LAND + 1.5, 13.4), "General")
	Lamp(f, V(-230, LAND + H - 0.4, 24), 22, 0.7)
	Lamp(f, V(-237, LAND + H - 0.4, 33), 14, 0.6)
	Lamp(f, V(-223, LAND + H - 0.4, 33), 14, 0.6)

	-- GUARD HUT x -205..-190, z 52..66 (door on the north side, to the yard)
	floor(f, -205, 52, -190, 66, L.WOOD)
	Room(f, "GuardHut", -205, 52, -190, 66, 8, { N = { Door(5) }, S = { Win(5) }, W = { Win(5) }, E = { Win(5) } }, L.WOOD)
	Roof(f, -205, 52, -190, 66, LAND + 8, L.SHEET, 0.8)
	Box(f, "Cot", V(6, 1.4, 2.4), -198, 63.5, L.FABRIC)
	Box(f, "Table", V(3, 2.6, 3), -201, 57, L.DARK_WOOD)
	Build.Loot(f, V(-201, LAND + 2.7, 57), "Kitchen")
	Lamp(f, V(-197.5, LAND + 7.6, 59), 14, 0.6)

	-- WATCHTOWER (by the gate): platform x -186..-178, z 11..19 at 16, stairs from the yard
	local ptop = LAND + 8
	for _, x in { -185.5, -178.5 } do
		for _, z in { 11.5, 18.5 } do
			Part(f, "TowerLeg", V(0.8, 8, 0.8), CFrame.new(x, LAND + 4, z), L.DARK_WOOD)
		end
	end
	Build.Slab(f, "TowerDeck", -186.5, 10.5, -177.5, 19.5, ptop, L.WOOD, 0.6)
	Part(f, "TowerRail", V(9, 3.5, 0.4), CFrame.new(-182, ptop + 1.75, 10.6), L.WOOD)
	Part(f, "TowerRail", V(0.4, 3.5, 9), CFrame.new(-177.6, ptop + 1.75, 15), L.WOOD)
	Part(f, "TowerRail", V(0.4, 3.5, 9), CFrame.new(-186.4, ptop + 1.75, 15), L.WOOD)
	Part(f, "TowerRail", V(5, 3.5, 0.4), CFrame.new(-184, ptop + 1.75, 19.4), L.WOOD)
	for _, x in { -185.5, -178.5 } do
		for _, z in { 11.5, 18.5 } do
			Part(f, "TowerPost", V(0.4, 7, 0.4), CFrame.new(x, ptop + 3.5, z), L.DARK_WOOD)
		end
	end
	Build.Slab(f, "TowerRoof", -187, 10, -177, 20, ptop + 7.6, L.SHEET, 0.4)
	Build.Ramp(f, "TowerStairs", V(-179.5, LAND, 35), V(-179.5, ptop, 19.5), 3, L.WOOD)
	lightPole(f, -205, 40, 12)

	-- yard: a truck, crates, sandbags inside the gate
	Box(f, "TruckBed", V(7, 4, 14), -195, 28, L.GREEN_METAL, 0, LAND + 1)
	Box(f, "TruckCab", V(7, 5, 5), -195, 18.5, L.GREEN_METAL, 0, LAND + 1)
	Build.Crate(f, -212, 48, 3.5, 12)
	Build.Crate(f, -208.5, 49, 3, -8)
	Build.Crate(f, -232, 60, 3.5, 30)
	Build.Crate(f, -236, 62, 3, 0)
	Build.Sandbags(f, V(-178, 0, 52), V(-178, 0, 59))
	Box(f, "Flagpole", V(0.4, 18, 0.4), -215, 52, L.WHITE_METAL)

	-- where Webb is held (move it in Studio; the nearest door within 7 studs is his cell door)
	Build.EditMarker(f, "HostageSpawn", V(-227.6, LAND + 3, 15.6), V(2, 5, 1.2), Build.MarkerColors.Objective, "WEBB (prisoner)", "HostageSpawn")
	return {
		HostageCell = V(-227.6, LAND, 15.6),
	}
end

---------------------------------------------------------------------
-- AIRFIELD (east): runway x 252..282, apron, hangar x 195..240, z -60..-20 with a plane and
-- offices along its west wall. The stolen CIA case is on the desk in the locked office.
---------------------------------------------------------------------
local function airfield(root: Instance)
	local f = Build.Folder("Airfield", root)
	Build.Slab(f, "Runway", 252, -115, 282, 75, LAND + 0.2, L.ASPHALT, 0.6)
	for z = -105, 65, 14 do
		Build.Ghost(Part(f, "RunwayLine", V(0.8, 0.05, 7), CFrame.new(267, LAND + 0.22, z), L.WHITE))
	end
	for x = 255, 279, 3 do
		Build.Ghost(Part(f, "Threshold", V(1.4, 0.05, 6), CFrame.new(x, LAND + 0.22, -110), L.WHITE))
		Build.Ghost(Part(f, "Threshold", V(1.4, 0.05, 6), CFrame.new(x, LAND + 0.22, 70), L.WHITE))
	end
	Build.Slab(f, "Apron", 185, -75, 252, 8, LAND + 0.15, L.CONCRETE, 0.5)

	-- HANGAR
	local hx0, hz0, hx1, hz1, HH = 195, -60, 240, -20, 16
	Room(f, "Hangar", hx0, hz0, hx1, hz1, HH, {
		N = { Door(30, true) },
		S = { Door(17), Win(30, 6, 4) },
		W = { Win(28, 4, 4) },
		E = { Gap(7, 26, 13) }, -- the big opening onto the runway
	}, L.SHEET)
	Roof(f, hx0, hz0, hx1, hz1, LAND + HH, L.SHEET, 1)
	-- offices along the west wall (x 195..207): the case office (locked) and a store room
	Wall(f, "Office", V(207, 0, -60), V(207, 0, -32), 9, { Win(2, 4), Door(10, true), Win(17, 3), Door(22) }, L.PLASTER)
	Wall(f, "Office", V(195, 0, -46), V(207, 0, -46), 9, {}, L.PLASTER)
	Wall(f, "Office", V(195, 0, -32), V(207, 0, -32), 9, {}, L.PLASTER)
	Build.Slab(f, "OfficeCeiling", 195, -60, 207, -32, LAND + 9.6, L.PLASTER, 0.6)
	Box(f, "CaseDesk", V(5, 2.6, 2.6), 200, -54, L.DARK_WOOD)
	Box(f, "Safe", V(2.2, 3, 2.2), 196.5, -58.5, L.METAL)
	Box(f, "FileCabinet", V(1.8, 4.5, 1.6), 205.5, -58.5, L.METAL)
	Build.Loot(f, V(196.5, LAND + 3.1, -58.5), "Armory")
	Box(f, "Shelf", V(2, 7, 8), 196.5, -39, L.METAL)
	Build.Loot(f, V(196.5, LAND + 3.6, -39), "Armory")
	Build.Loot(f, V(204, LAND + 0.1, -36), "Medical")
	Lamp(f, V(201, LAND + 8.8, -53), 14, 0.7)
	Lamp(f, V(201, LAND + 8.8, -39), 14, 0.7)
	-- the plane (twin-prop, nose to the opening): solid cover in the middle of the hangar
	local fus = CFrame.new(224, LAND + 4.2, -40)
	Part(f, "Fuselage", V(22, 4, 4), fus * CFrame.Angles(0, 0, 0), L.WHITE, Enum.PartType.Cylinder)
	Part(f, "Nose", V(3, 3, 3), fus * CFrame.new(11, 0, 0), L.WHITE, Enum.PartType.Ball)
	Part(f, "Wing", V(5, 0.5, 24), fus * CFrame.new(1, 0.6, 0), L.WHITE)
	Part(f, "TailFin", V(4, 5, 0.4), fus * CFrame.new(-10, 3, 0), L.WHITE)
	Part(f, "Stabilizer", V(3, 0.4, 10), fus * CFrame.new(-10, 1, 0), L.WHITE)
	for _, z in { -8, 8 } do
		Part(f, "Engine", V(5, 2, 2), fus * CFrame.new(2, 0, z), L.METAL, Enum.PartType.Cylinder)
		Build.Ghost(Part(f, "Prop", V(0.2, 6, 0.4), fus * CFrame.new(4.6, 0, z), L.BLACK))
	end
	for _, p in { { 8, 0 }, { -1, -3 }, { -1, 3 } } do
		Part(f, "Gear", V(0.4, 2.4, 0.4), fus * CFrame.new(p[1], -2.6, p[2]), L.METAL)
	end
	-- (lanes round the plane are kept clear for the mechanic's rounds: z -55.5, z -24, x 213, x 236)
	Build.Crate(f, 210, -24.5, 3.5, 0)
	drums(f, 199, -24, 3)
	Box(f, "ToolChest", V(4, 3.5, 2), 201, -29, { Color3.fromRGB(170, 40, 40), Enum.Material.Metal })
	Build.Loot(f, V(201, LAND + 3.6, -29), "General")
	for _, x in { 210, 226 } do
		for _, z in { -50, -30 } do
			Lamp(f, V(x, LAND + HH - 0.5, z), 30, 0.9)
		end
	end

	-- on the apron: a fuel truck, a jeep, crates; light poles
	Box(f, "FuelTruckCab", V(7, 5, 5), 215, -4, L.WHITE_METAL, 90, LAND + 1)
	Part(f, "FuelTruckTank", V(14, 6, 6), CFrame.new(205, LAND + 4.5, -4), L.WHITE_METAL, Enum.PartType.Cylinder)
	Build.Car(f, 236, 2, 0, Color3.fromRGB(80, 90, 60))
	Build.Crate(f, 245, -66, 3.5, 20)
	Build.Crate(f, 247, -62.5, 3, 0)
	lightPole(f, 190, -70)
	lightPole(f, 249, 5)

	-- CONTROL SHACK by the runway (x 238..250, z 18..30) and a windsock
	floor(f, 238, 18, 250, 30, L.WOOD)
	Room(f, "ControlShack", 238, 18, 250, 30, 8, { N = { Win(4) }, S = { Win(4) }, W = { Door(4) }, E = { Win(2, 8) } }, L.WOOD)
	Roof(f, 238, 18, 250, 30, LAND + 8, L.SHEET, 0.8)
	Box(f, "RadioDesk", V(2.4, 2.6, 6), 248, 24, L.DARK_WOOD)
	Build.Loot(f, V(248, LAND + 2.7, 24), "General")
	Part(f, "WindsockPole", V(0.4, 12, 0.4), CFrame.new(287, LAND + 6, 20), L.WHITE_METAL)
	Build.Ghost(Part(f, "Windsock", V(4, 1.2, 1.2), CFrame.new(289, LAND + 11.5, 20), { Color3.fromRGB(240, 120, 40), Enum.Material.Fabric }, Enum.PartType.Cylinder))

	-- the objective marker: the case lies on the desk (core Extraction)
	local spot = Build.Marker(f, "CaseSpot", V(200, LAND + 2.6 + 0.1, -54), V(1, 0.2, 1))
	Build.ShowMarker(spot, Build.MarkerColors.Objective, "CIA case")
	CollectionService:AddTag(spot, "ObjectiveSpot")
end

---------------------------------------------------------------------
-- MANSION COMPOUND (north): walls x -100..100, z -330..-180. The main gate (south) on the road,
-- a breach in the west wall (jungle path from the prison), a locked side door in the east wall
-- (jungle path from the airfield) and a locked service door in the north wall.
-- Inside: the two-storey mansion (the leader's office upstairs, west), pool, fountain, gardens,
-- garage, guard house, helipad.
---------------------------------------------------------------------
local UP = LAND + 10.5 -- the mansion's upper floor

local function mansion(root: Instance, rng: Random)
	local f = Build.Folder("MansionCompound", root)
	local H = 12
	Wall(f, "CompoundWall", V(-100, 0, -330), V(100, 0, -330), H, { Door(140, true) }, L.STUCCO, 1.5) -- north
	Wall(f, "CompoundWall", V(-100, 0, -180), V(100, 0, -180), H, { Gap(92, 16, H) }, L.STUCCO, 1.5) -- south, the gate
	Wall(f, "CompoundWall", V(-100, 0, -330), V(-100, 0, -180), H, { Gap(86, 6, 8) }, L.STUCCO, 1.5) -- west, the breach
	Wall(f, "CompoundWall", V(100, 0, -330), V(100, 0, -180), H, { Door(38, true) }, L.STUCCO, 1.5) -- east
	for _, c in { { -100, -330 }, { 100, -330 }, { -100, -180 }, { 100, -180 } } do
		Box(f, "CornerPost", V(2.6, H + 0.8, 2.6), c[1], c[2], L.TERRACOTTA)
	end
	for _, x in { -9, 9 } do
		Box(f, "GatePillar", V(2.6, H + 2, 2.6), x, -180, L.TERRACOTTA)
		Lamp(f, V(x, LAND + H + 2.3, -180), 24)
	end
	-- the west breach: the wall's top half fell in under a tree
	Box(f, "Rubble", V(3, 1.4, 2.5), -97.5, -246, L.STUCCO, 20)
	Box(f, "Rubble", V(2, 1, 2), -102.5, -240, L.STUCCO, -30)
	Part(f, "FallenTree", V(22, 2.4, 2.4), CFrame.new(-104, LAND + 4.5, -241) * CFrame.Angles(0, math.rad(70), math.rad(-14)), L.BARK, Enum.PartType.Cylinder)

	-- grounds
	Build.Slab(f, "Drive", -6, -244, 6, -180, LAND + 0.15, L.TILE, 0.5)
	Build.Slab(f, "Forecourt", -18, -222, 18, -188, LAND + 0.15, L.TILE, 0.5)
	-- fountain
	Part(f, "FountainRim", V(2.2, 14, 14), CFrame.new(0, LAND + 1.1, -205) * CFrame.Angles(0, 0, math.pi / 2), L.STUCCO, Enum.PartType.Cylinder)
	Build.Ghost(Part(f, "FountainWater", V(0.2, 12.6, 12.6), CFrame.new(0, LAND + 2.1, -205) * CFrame.Angles(0, 0, math.pi / 2), L.WATER, Enum.PartType.Cylinder)).Transparency = 0.3
	Part(f, "FountainColumn", V(6, 1.6, 1.6), CFrame.new(0, LAND + 3, -205) * CFrame.Angles(0, 0, math.pi / 2), L.STUCCO, Enum.PartType.Cylinder)
	-- the pool (raised rim: crouch cover) and its deck
	Build.Slab(f, "PoolDeck", 19, -242, 62, -210, LAND + 0.15, L.TILE, 0.5)
	Box(f, "PoolRim", V(40, 2.6, 1.2), 38, -237.4, L.TILE)
	Box(f, "PoolRim", V(40, 2.6, 1.2), 38, -214.6, L.TILE)
	Box(f, "PoolRim", V(1.2, 2.6, 22), 18.6, -226, L.TILE)
	Box(f, "PoolRim", V(1.2, 2.6, 22), 57.4, -226, L.TILE)
	local water = Build.Ghost(Part(f, "PoolWater", V(37.6, 0.2, 21.6), CFrame.new(38, LAND + 2.2, -226), L.WATER))
	water.Transparency = 0.25
	for _, x in { 24, 32, 44, 52 } do
		Box(f, "Lounger", V(2.4, 1.2, 3.6), x, -240, L.WHITE, 0, LAND + 0.15)
	end
	-- gardens west: rows of hedges (cover), palms
	for i, h in { { -30, -196, 18 }, { -56, -196, 18 }, { -78, -196, 12 }, { -40, -212, 16 }, { -70, -212, 18 },
		{ -28, -228, 14 }, { -56, -228, 18 }, { -80, -228, 10 }, { -64, -244, 16 } } do
		Build.Hedge(f, h[1], h[2], h[3], 0, 5.5)
		local _ = i
	end
	for _, p in { { -14, -190 }, { 14, -190 }, { -14, -236 }, { 14, -236 }, { -95, -188 }, { 95, -188 }, { 66, -205 }, { -95, -320 }, { 95, -240 } } do
		Build.Palm(f, V(p[1], LAND, p[2]), rng)
	end

	-- GARAGE x 52..92, z -326..-300 (open south side)
	floor(f, 52, -326, 92, -300)
	Room(f, "Garage", 52, -326, 92, -300, 10, { S = { Gap(3, 34, 9) }, W = { Win(10) } }, L.STUCCO)
	Roof(f, 52, -326, 92, -300, LAND + 10, L.TERRACOTTA, 1)
	Build.Car(f, 62, -312, 0, Color3.fromRGB(20, 20, 22))
	Build.Car(f, 74, -312, 0, Color3.fromRGB(20, 20, 22))
	Box(f, "Workbench", V(8, 3, 2.4), 86, -323.5, L.DARK_WOOD)
	Build.Loot(f, V(86, LAND + 3.1, -323.5), "General")
	Lamp(f, V(72, LAND + 9.5, -313), 26)

	-- GUARD HOUSE x -92..-60, z -326..-302
	floor(f, -92, -326, -60, -302, L.WOOD)
	Room(f, "GuardHouse", -92, -326, -60, -302, 9, { N = { Win(8), Win(22) }, S = { Door(10), Win(22) }, W = { Win(10) }, E = { Win(10) } }, L.STUCCO)
	Roof(f, -92, -326, -60, -302, LAND + 9, L.TERRACOTTA, 1)
	for _, x in { -88, -82, -76, -70 } do
		Box(f, "Bunk", V(2.8, 1.6, 6), x, -321, L.FABRIC)
	end
	Box(f, "Table", V(5, 2.6, 3), -70, -309, L.DARK_WOOD)
	Box(f, "GunRack", V(4, 6, 1), -63, -324.5, L.METAL)
	Build.Loot(f, V(-63, LAND + 3, -324), "Armory")
	Build.Loot(f, V(-70, LAND + 2.7, -309), "Kitchen")
	Lamp(f, V(-76, LAND + 8.6, -314), 20)

	-- GENERATOR SHED and HELIPAD
	Box(f, "Generator", V(6, 4, 3.5), -84, -264, L.GREEN_METAL)
	Box(f, "FuelTank", V(3, 3, 6), -80, -257, L.RUST)
	Part(f, "Helipad", V(0.4, 28, 28), CFrame.new(72, LAND + 0.3, -272) * CFrame.Angles(0, 0, math.pi / 2), L.CONCRETE, Enum.PartType.Cylinder)
	Build.Ghost(Part(f, "HelipadH", V(2, 0.05, 10), CFrame.new(68, LAND + 0.52, -272), L.WHITE))
	Build.Ghost(Part(f, "HelipadH", V(2, 0.05, 10), CFrame.new(76, LAND + 0.52, -272), L.WHITE))
	Build.Ghost(Part(f, "HelipadH", V(6, 0.05, 2), CFrame.new(72, LAND + 0.52, -272), L.WHITE))
	do
		local heli = CFrame.new(72, LAND + 0.5, -272) * CFrame.Angles(0, math.rad(30), 0)
		Part(f, "HeliBody", V(5, 5, 10), heli * CFrame.new(0, 3.2, 0), L.BLACK)
		Part(f, "HeliCanopy", V(4.6, 3.4, 3), heli * CFrame.new(0, 3.6, -6), L.GLASS).Transparency = 0.3
		Part(f, "HeliTail", V(1.2, 1.2, 12), heli * CFrame.new(0, 4.4, 11), L.BLACK)
		Build.Ghost(Part(f, "HeliRotor", V(30, 0.2, 1), heli * CFrame.new(0, 6.2, 0), L.BLACK))
		for _, x in { -2.4, 2.4 } do
			Part(f, "Skid", V(0.4, 0.4, 10), heli * CFrame.new(x, 0.4, 0), L.METAL)
		end
	end

	-- THE MANSION: x -40..40, z -300..-252, two storeys (ground 8..18.5, upper 18.5..28.5)
	local mx0, mz0, mx1, mz1 = -40, -300, 40, -252
	local GH = UP - LAND -- 10.5
	floor(f, mx0, mz0, mx1, mz1, L.TILE)
	-- ground floor shell
	Room(f, "Mansion", mx0, mz0, mx1, mz1, GH, {
		N = { Win(6), Win(16), Win(56), Door(68) }, -- kitchen back door
		S = { Win(5, 5, 2.5, 5), Win(18, 5, 2.5, 5), Gap(36, 8, 9), Win(57, 5, 2.5, 5), Win(70, 5, 2.5, 5) },
		W = { Win(10), Win(34) },
		E = { Win(10), Win(34) },
	}, L.STUCCO)
	-- foyer walls (x -12 and 12) with doorways; wings split at z -276
	Wall(f, "MansionInner", V(-12, 0, mz0), V(-12, 0, mz1), GH, { Gap(10, 4), Gap(34, 4) }, L.PLASTER)
	Wall(f, "MansionInner", V(12, 0, mz0), V(12, 0, mz1), GH, { Gap(10, 4), Door(34) }, L.PLASTER)
	Wall(f, "MansionInner", V(mx0, 0, -276), V(-12, 0, -276), GH, { Gap(12, 4) }, L.PLASTER)
	Wall(f, "MansionInner", V(12, 0, -276), V(mx1, 0, -276), GH, { Gap(12, 4) }, L.PLASTER)
	-- stairs: up the north side of the foyer, from x 10 (bottom) to x -6 (top)
	Build.Ramp(f, "Stairs", V(10, LAND, -296.5), V(-6, UP, -296.5), 5, L.TILE)
	for i = 0, 9 do
		local x = 9.2 - i * 1.6
		local y = LAND + (i + 1) * GH / 10.6
		Build.Ghost(Part(f, "Step", V(1.6, 0.25, 5), CFrame.new(x, y, -296.5), L.DARK_WOOD))
	end
	Part(f, "Banister", V(16, 0.3, 0.3), CFrame.new(2, LAND + GH / 2 + 3, -293.9) * CFrame.Angles(0, 0, -math.atan2(GH, 16)), L.DARK_WOOD)
	-- upper floor slab, with the stairwell (x -6..11, z -300..-293) open
	Build.Slab(f, "UpperFloor", mx0, mz0, -6, mz1, UP, L.TILE, 0.8)
	Build.Slab(f, "UpperFloor", -6, -293, 11, mz1, UP, L.TILE, 0.8)
	Build.Slab(f, "UpperFloor", 11, mz0, mx1, mz1, UP, L.TILE, 0.8)
	Part(f, "StairRail", V(17, 3.2, 0.3), CFrame.new(2.5, UP + 1.6, -292.9), L.DARK_WOOD)
	-- upper shell and rooms
	local UH = 10
	Room(f, "MansionUpper", mx0, mz0, mx1, mz1, UH, {
		N = { Win(6), Win(16), Win(56), Win(70) },
		S = { Win(5, 4), Gap(10, 4, 8), Gap(34, 12, 8.5), Gap(60, 4, 8), Win(70, 4) }, -- onto the balcony
		W = { Win(10), Win(34) },
		E = { Win(10), Win(34) },
	}, L.STUCCO, UP)
	Wall(f, "UpperInner", V(-12, 0, mz0), V(-12, 0, mz1), UH, { Door(20), Gap(32, 4) }, L.PLASTER, nil, UP) -- office door, bedroom
	Wall(f, "UpperInner", V(12, 0, mz0), V(12, 0, mz1), UH, { Gap(10, 4), Gap(32, 4) }, L.PLASTER, nil, UP)
	Wall(f, "UpperInner", V(mx0, 0, -272), V(-12, 0, -272), UH, {}, L.PLASTER, nil, UP)
	Wall(f, "UpperInner", V(12, 0, -276), V(mx1, 0, -276), UH, {}, L.PLASTER, nil, UP)
	Roof(f, mx0, mz0, mx1, mz1, UP + UH, L.TERRACOTTA, 1.5)
	-- balcony over the porch, on columns
	Build.Slab(f, "Balcony", mx0, mz1, mx1, -243, UP, L.TILE, 0.8)
	Part(f, "BalconyRail", V(80, 3.2, 0.4), CFrame.new(0, UP + 1.6, -243.2), L.WHITE)
	Part(f, "BalconyRail", V(0.4, 3.2, 9), CFrame.new(mx0 + 0.2, UP + 1.6, -247.5), L.WHITE)
	Part(f, "BalconyRail", V(0.4, 3.2, 9), CFrame.new(mx1 - 0.2, UP + 1.6, -247.5), L.WHITE)
	for x = -36, 36, 12 do
		Part(f, "Column", V(GH, 1.6, 1.6), CFrame.new(x, LAND + GH / 2, -244) * CFrame.Angles(0, 0, math.pi / 2), L.WHITE, Enum.PartType.Cylinder)
	end
	-- furniture (cover inside)
	Box(f, "Sofa", V(10, 2.6, 3), -26, -258, L.CANVAS) -- living room
	Box(f, "Sofa", V(3, 2.6, 8), -36, -266, L.CANVAS)
	Box(f, "CoffeeTable", V(5, 1.4, 3), -26, -264, L.DARK_WOOD)
	Box(f, "DiningTable", V(12, 2.8, 4.5), -26, -288, L.DARK_WOOD)
	Box(f, "Counter", V(24, 3.2, 2.6), 26, -298, L.TILE) -- kitchen
	Box(f, "Island", V(8, 3.2, 3.5), 26, -287, L.TILE)
	Build.Loot(f, V(26, LAND + 3.3, -287), "Kitchen")
	Build.Loot(f, V(-26, LAND + 2.9, -288), "Kitchen")
	Box(f, "SecurityDesk", V(10, 2.8, 3), 26, -262, L.METAL) -- security room
	Box(f, "Monitors", V(10, 3, 0.6), 26, -260.5, L.BLACK, 0, LAND + 2.8)
	Build.Loot(f, V(22, LAND + 2.9, -262), "Armory")
	Box(f, "LeaderDesk", V(8, 2.8, 3.5), -28, -286, L.DARK_WOOD, 0, UP) -- office
	Box(f, "Safe", V(2.4, 3.4, 2.4), -37.5, -297.5, L.METAL, 0, UP)
	Box(f, "Bookcase", V(10, 8, 1.4), -26, -299, L.DARK_WOOD, 0, UP)
	Build.Loot(f, V(-37.5, UP + 3.5, -297.5), "Armory")
	Box(f, "Bed", V(7, 2.2, 8), -30, -262, L.WHITE, 0, UP) -- bedroom
	Build.Loot(f, V(-20, UP + 0.1, -256), "Medical")
	for _, x in { 18, 24, 30, 36 } do -- bodyguards' room
		Box(f, "Cot", V(2.6, 1.6, 6), x, -295, L.FABRIC, 0, UP)
	end
	Build.Loot(f, V(36, UP + 1.7, -295), "Armory")
	Box(f, "Sofa", V(8, 2.6, 3), 26, -256, L.CANVAS, 0, UP) -- guest suite
	-- lights
	for _, p in { { 0, -276 }, { -26, -264 }, { -26, -288 }, { 26, -288 }, { 26, -264 } } do
		Lamp(f, V(p[1], UP - 1.1, p[2]), 22, 0.8)
		Lamp(f, V(p[1], UP + UH - 0.5, p[2]), 22, 0.8)
	end
	lightPole(f, -40, -205, 12)
	lightPole(f, 40, -200, 12)
	lightPole(f, 60, -290, 12)
	lightPole(f, -60, -280, 12)

	-- GATE BOOTH outside the gate (x 12..18, z -178..-170), barrier
	floor(f, 12, -178, 18, -170)
	Room(f, "GateBooth", 12, -178, 18, -170, 8, { N = { Win(1, 4) }, S = { Win(1, 4) }, W = { Gap(2, 3.5) }, E = { Win(2) } }, L.STUCCO)
	Roof(f, 12, -178, 18, -170, LAND + 8, L.TERRACOTTA, 1)
	Build.Loot(f, V(16.5, LAND + 0.1, -174), "Armory")
	Box(f, "BarrierPost", V(1, 3.6, 1), 9.5, -168, L.YELLOW)
	Build.Ghost(Part(f, "Boom", V(15, 0.5, 0.5), CFrame.new(2, LAND + 3.3, -168), L.RED))
	Build.Sandbags(f, V(-20, 0, -168), V(-12, 0, -168))
	Build.Sandbags(f, V(-20.9, 0, -168.5), V(-20.9, 0, -175))
end

function Sites.Build(root: Instance, rng: Random)
	roads(root, rng)
	docks(root, rng)
	checkpoint(root)
	barracks(root)
	motorPool(root)
	local info = prison(root)
	airfield(root)
	mansion(root, rng)
	info.UpperFloor = UP
	return info
end

return Sites
