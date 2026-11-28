--[[
	TestRange / MapBuilder (server Script)
	Builds the test range's level by code: the TRAINING COMPOUND (left of the firing lanes),
	OLD TOWN behind it, the EXFIL lot and the cover on the approaches. It only builds and TAGS;
	the core does the rest from the tags (see core/README.md, "Map markers"):
	  "Door"          every door model (WorldInteract: G / shoot the lock / kick; reset with the world)
	  "LootSpot"      furniture spots with attribute Table (Supplies)
	  "ObjectiveSpot" the briefcase desk in the HQ office, "ExfilZone" the lot (Extraction)
	  "GuardSpawn"    one marker per enemy, with Patrol1.. / Watch children (Encounters)
	  "EnemyArea"     the boxes squads never leave: Inside, Outside, Town

	Compound: 150 x 120 studs inside a 10-stud concrete wall (no seeing in or out).
	  Ways in: the MAIN GATE (south, facing spawn) with a guard booth, a WEST SIDE DOOR, and a
	  BREACH HOLE in the north wall (rubble; a quiet way in behind the buildings).
	  Buildings: BARRACKS (west), COMMAND POST (north), WAREHOUSE (east), GUARD BOOTH.
	  Courtyard: shipping containers, a truck, a sandbagged post, crates and low walls.
	Old Town: main street, two rows of buildings, alleys; the HQ office has the briefcase.
	A new level for another game would be built in Studio and tagged the same way instead.
]]

local CollectionService = game:GetService("CollectionService")

local CENTER = Vector3.new(-120, 0, -215)
local PERIMETER_HEIGHT = 10
local BUILDING_HEIGHT = 9
local THICK = 0.8

local compound = Instance.new("Model")
compound.Name = "EnemyCompound"

-- the range floor stops at x = -150: extend the ground west so the whole compound (and the
-- path round the outside) stands on something. Same look as the range floor, top at its top.
do
	local range = workspace:FindFirstChild("TestRange")
	local floor = range and range:FindFirstChild("Floor") :: BasePart?
	local top = if floor then floor.Position.Y + floor.Size.Y / 2 else 0
	local west = if floor then floor.Position.X - floor.Size.X / 2 else -150
	local x0, x1 = CENTER.X - 125, west -- from past the exfil lot to where the floor starts
	-- only where there's no ground already (the place's own floor may reach out here: two
	-- floors at the same height flicker)
	local existing = workspace:Raycast(Vector3.new((x0 + x1) / 2, top + 20, CENTER.Z - 30), Vector3.new(0, -60, 0))
	if existing then
		x1 = x0 -- covered: skip
	end
	if x1 > x0 then
		local g = Instance.new("Part")
		g.Name = "CompoundGround"
		g.Anchored = true
		-- z: from past the town's north wall (local -160) to well south of the gate (local +100)
		g.Size = Vector3.new(x1 - x0, 4, 260)
		g.CFrame = CFrame.new((x0 + x1) / 2, top - 2, CENTER.Z - 30)
		g.Color = if floor then floor.Color else Color3.fromRGB(90, 90, 90)
		g.Material = if floor then floor.Material else Enum.Material.Concrete
		g.TopSurface = Enum.SurfaceType.Smooth
		g.BottomSurface = Enum.SurfaceType.Smooth
		g.Parent = compound
	end
end
compound.Parent = workspace -- so the ground check below can hit it

-- ground height under the compound
local groundY = 0
do
	local result = workspace:Raycast(CENTER + Vector3.new(0, 50, 0), Vector3.new(0, -200, 0))
	if result then
		groundY = result.Position.Y
	end
end

-- compound-local (x east, z toward spawn) to world
local function W(x: number, y: number, z: number): Vector3
	return Vector3.new(CENTER.X + x, groundY + y, CENTER.Z + z)
end

local CONCRETE = { Color3.fromRGB(150, 146, 138), Enum.Material.Concrete }
local DARK_CONCRETE = { Color3.fromRGB(110, 108, 104), Enum.Material.Concrete }
local BLOCK = { Color3.fromRGB(168, 160, 146), Enum.Material.Brick }
local PLASTER = { Color3.fromRGB(205, 198, 182), Enum.Material.SmoothPlastic }
local SHEET = { Color3.fromRGB(110, 120, 118), Enum.Material.CorrodedMetal }
local WOOD = { Color3.fromRGB(150, 112, 70), Enum.Material.WoodPlanks }
local DARK_WOOD = { Color3.fromRGB(90, 62, 40), Enum.Material.Wood }
local METAL = { Color3.fromRGB(70, 74, 78), Enum.Material.Metal }
local GREEN_METAL = { Color3.fromRGB(70, 90, 80), Enum.Material.CorrodedMetal }
local RUST = { Color3.fromRGB(130, 76, 50), Enum.Material.CorrodedMetal }
local SAND = { Color3.fromRGB(176, 158, 120), Enum.Material.Sand }
local GLASS = { Color3.fromRGB(175, 205, 225), Enum.Material.Glass }
local FABRIC = { Color3.fromRGB(80, 86, 64), Enum.Material.Fabric }
local ROOF = { Color3.fromRGB(96, 96, 98), Enum.Material.Concrete }

local function part(name: string, size: Vector3, cf: CFrame, look, parent: Instance?, shape: Enum.PartType?): Part
	local p = Instance.new("Part")
	p.Name = name
	p.Size = size
	p.CFrame = cf
	p.Color = look[1]
	p.Material = look[2]
	p.Anchored = true
	p.TopSurface = Enum.SurfaceType.Smooth
	p.BottomSurface = Enum.SurfaceType.Smooth
	if shape then
		p.Shape = shape
	end
	p.Parent = parent or compound
	return p
end

-- a box standing on the ground at compound-local (x, z)
local function box(name: string, size: Vector3, x: number, z: number, look, yaw: number?, y: number?): Part
	return part(name, size, CFrame.new(W(x, (y or 0) + size.Y / 2, z)) * CFrame.Angles(0, math.rad(yaw or 0), 0), look)
end

---------------------------------------------------------------------
-- walls with openings (doors, doorways, windows)
---------------------------------------------------------------------
type Opening = { X: number, W: number, Y: number?, H: number, Window: boolean?, Door: string? }

local doorsToRegister: { Model } = {}

local function makeDoor(name: string, frame: CFrame, o: Opening)
	local door = Instance.new("Model")
	door.Name = name
	door:SetAttribute("IsDoor", true)
	local locked = o.Door == "Locked"
	door:SetAttribute("Locked", locked)
	local hinge = frame * CFrame.new(o.X + 0.05, 0, 0)
	door:SetAttribute("HingeCFrame", hinge)
	local size = Vector3.new(o.W - 0.1, o.H - 0.05, 0.35)
	local cf = hinge * CFrame.new(size.X / 2, size.Y / 2, 0)
	part("Panel", size, cf, if locked then DARK_WOOD else WOOD, door)
	for i = -1, 1, 2 do
		local knob = part("Knob", Vector3.new(0.2, 0.25, 0.25), cf * CFrame.new(size.X / 2 - 0.45, -0.15, i * 0.3) * CFrame.Angles(0, math.pi / 2, 0), METAL, door, Enum.PartType.Cylinder)
		knob.CanQuery = false
	end
	if locked then
		local lock = part("Lock", Vector3.new(0.4, 0.45, 0.75), cf * CFrame.new(size.X / 2 - 0.45, 0.55, 0), METAL, door)
		lock:SetAttribute("DoorLock", true)
		part("LockFace", Vector3.new(0.3, 0.3, 0.05), cf * CFrame.new(size.X / 2 - 0.45, 0.55, 0.39), { Color3.fromRGB(190, 160, 80), Enum.Material.Metal }, door).CanQuery = false
	end
	door.Parent = compound
	table.insert(doorsToRegister, door)
end

--[[
	A wall from local point a to b (on the ground), `height` tall. Openings are measured
	along the wall from a. Windows get breakable glass; Door = "Locked" / "Unlocked" hangs a
	door in the opening; otherwise the opening is just a gap.
]]
local function wall(name: string, a: Vector3, b: Vector3, height: number, openings: { Opening }, look, thick: number?)
	local t = thick or THICK
	local dir = b - a
	local length = dir.Magnitude
	local frame = CFrame.new(W(a.X, 0, a.Z)) * CFrame.Angles(0, math.atan2(-dir.Z, dir.X), 0)
	table.sort(openings, function(p, q)
		return p.X < q.X
	end)
	local function block(x0: number, x1: number, y0: number, y1: number)
		if x1 - x0 < 0.01 or y1 - y0 < 0.01 then
			return
		end
		part(name, Vector3.new(x1 - x0, y1 - y0, t), frame * CFrame.new((x0 + x1) / 2, (y0 + y1) / 2, 0), look)
	end
	local cursor = 0
	for _, o in openings do
		local y = o.Y or 0
		block(cursor, o.X, 0, height)
		block(o.X, o.X + o.W, 0, y)
		block(o.X, o.X + o.W, y + o.H, height)
		cursor = o.X + o.W
		if o.Window then
			local glass = part("WindowGlass", Vector3.new(o.W, o.H, 0.15), frame * CFrame.new(o.X + o.W / 2, y + o.H / 2, 0), GLASS)
			glass.Transparency = 0.55
			glass:SetAttribute("Breakable", true)
			part("WindowSill", Vector3.new(o.W + 0.4, 0.2, t + 0.3), frame * CFrame.new(o.X + o.W / 2, y - 0.1, 0), DARK_WOOD)
			local bar = part("WindowFrame", Vector3.new(0.08, o.H, 0.2), frame * CFrame.new(o.X + o.W / 2, y + o.H / 2, 0), DARK_WOOD)
			bar:SetAttribute("BulletPassThrough", true)
		elseif o.Door then
			makeDoor(name .. "Door", frame, o)
		end
	end
	block(cursor, length, 0, height)
end

local function win(x: number, w: number?, y: number?): Opening
	return { X = x, W = w or 4, Y = y or 3, H = 3.2, Window = true }
end
local function door(x: number, locked: boolean?): Opening
	return { X = x, W = 4, H = 7.5, Door = if locked then "Locked" else "Unlocked" }
end
local function gap(x: number, w: number, h: number?): Opening
	return { X = x, W = w, H = h or 7.5 }
end

local function roof(x0: number, z0: number, x1: number, z1: number, height: number)
	part("Roof", Vector3.new(x1 - x0 + 1, 0.6, z1 - z0 + 1), CFrame.new(W((x0 + x1) / 2, height + 0.3, (z0 + z1) / 2)), ROOF)
end

local function lamp(x: number, z: number, height: number, range: number?)
	local fixture = part("Lamp", Vector3.new(1.2, 0.2, 1.2), CFrame.new(W(x, height - 0.1, z)), { Color3.fromRGB(240, 230, 200), Enum.Material.Neon })
	fixture.CanQuery = false
	fixture.CanCollide = false
	local light = Instance.new("PointLight")
	light.Range = range or 16
	light.Brightness = 0.7
	light.Color = Color3.fromRGB(255, 236, 200)
	light.Shadows = true
	light.Parent = fixture
end

---------------------------------------------------------------------
-- perimeter: x -75..75, z -60..60
---------------------------------------------------------------------
local PH = PERIMETER_HEIGHT
wall("PerimeterSouth", Vector3.new(-75, 0, 60), Vector3.new(75, 0, 60), PH, { gap(69, 12, PH) }, CONCRETE, 1.5)
wall("PerimeterNorth", Vector3.new(-75, 0, -60), Vector3.new(75, 0, -60), PH, { gap(99, 4, 6) }, CONCRETE, 1.5)
wall("PerimeterWest", Vector3.new(-75, 0, 60), Vector3.new(-75, 0, -60), PH, { door(38) }, CONCRETE, 1.5)
wall("PerimeterEast", Vector3.new(75, 0, 60), Vector3.new(75, 0, -60), PH, {}, CONCRETE, 1.5)
for _, c in { { -75, -60 }, { 75, -60 }, { -75, 60 }, { 75, 60 } } do
	box("CornerPost", Vector3.new(2.2, PH + 0.6, 2.2), c[1], c[2], DARK_CONCRETE)
end
-- gate posts
box("GatePost", Vector3.new(2, PH + 1, 2), -7, 60, DARK_CONCRETE)
box("GatePost", Vector3.new(2, PH + 1, 2), 7, 60, DARK_CONCRETE)
-- the breach hole in the north wall (x 24..28): rubble either side
box("Rubble", Vector3.new(2.5, 1.2, 2), 21, -57.5, DARK_CONCRETE, 25)
box("Rubble", Vector3.new(1.8, 0.8, 1.6), 31, -62, DARK_CONCRETE, -40)
box("Rubble", Vector3.new(1.4, 0.7, 1.4), 21, -63, DARK_CONCRETE, 10)

---------------------------------------------------------------------
-- BARRACKS: x -68..-42, z -20..14, inner wall at z = -3
---------------------------------------------------------------------
do
	local H = BUILDING_HEIGHT
	wall("Barracks", Vector3.new(-42, 0, 14), Vector3.new(-42, 0, -20), H, { door(6), win(12), gap(26, 4) }, BLOCK)
	wall("Barracks", Vector3.new(-68, 0, 14), Vector3.new(-68, 0, -20), H, { win(8), win(24) }, BLOCK)
	wall("Barracks", Vector3.new(-68, 0, 14), Vector3.new(-42, 0, 14), H, { win(11) }, BLOCK)
	wall("Barracks", Vector3.new(-68, 0, -20), Vector3.new(-42, 0, -20), H, { door(11, true) }, BLOCK)
	wall("BarracksInner", Vector3.new(-68, 0, -3), Vector3.new(-42, 0, -3), H, { gap(18, 3.5) }, PLASTER)
	roof(-68, -20, -42, 14, H)
	lamp(-55, 5, H, 18)
	lamp(-55, -12, H, 18)
	-- bunks along the west wall, footlockers at their ends
	for _, z in { 10, 4, -8, -15 } do
		box("Bunk", Vector3.new(6, 1.6, 2.6), -64, z, FABRIC)
		box("BunkFrame", Vector3.new(6.2, 0.4, 2.8), -64, z, METAL, 0, 1.6)
		box("Footlocker", Vector3.new(1.6, 1.4, 2.4), -60, z, GREEN_METAL)
	end
	box("Table", Vector3.new(4, 2.6, 2.6), -50, 4, DARK_WOOD)
	box("Locker", Vector3.new(2, 6, 1.4), -44, -18, METAL)
	box("Locker", Vector3.new(2, 6, 1.4), -46.2, -18, METAL)
end

---------------------------------------------------------------------
-- COMMAND POST: x -22..18, z -52..-28; corridor z -36..-28; rooms (office, comms, armory)
---------------------------------------------------------------------
do
	local H = BUILDING_HEIGHT
	wall("Command", Vector3.new(-22, 0, -28), Vector3.new(18, 0, -28), H, { win(6), door(18), win(32) }, BLOCK)
	wall("Command", Vector3.new(-22, 0, -52), Vector3.new(18, 0, -52), H, { win(5), win(19) }, BLOCK)
	wall("Command", Vector3.new(-22, 0, -28), Vector3.new(-22, 0, -52), H, { door(2, true), win(14) }, BLOCK)
	wall("Command", Vector3.new(18, 0, -28), Vector3.new(18, 0, -52), H, { win(2) }, BLOCK)
	wall("CommandCorridor", Vector3.new(-22, 0, -36), Vector3.new(18, 0, -36), H, { door(6), gap(20, 4), door(30, true) }, PLASTER)
	wall("CommandRooms", Vector3.new(-8, 0, -36), Vector3.new(-8, 0, -52), H, {}, PLASTER)
	wall("CommandRooms", Vector3.new(6, 0, -36), Vector3.new(6, 0, -52), H, {}, PLASTER)
	roof(-22, -52, 18, -28, H)
	lamp(-12, -32, H, 14)
	lamp(8, -32, H, 14)
	lamp(-15, -44, H, 14)
	lamp(-1, -44, H, 14)
	-- office
	box("Desk", Vector3.new(5, 2.6, 2.4), -15, -48, DARK_WOOD)
	box("FilingCabinet", Vector3.new(1.6, 4.4, 2), -20.5, -40, METAL)
	box("FilingCabinet", Vector3.new(1.6, 4.4, 2), -20.5, -42.2, METAL)
	-- comms
	box("RadioTable", Vector3.new(6, 2.6, 2.2), -1, -50, METAL)
	box("RadioSet", Vector3.new(2, 1.4, 1.2), -2, -50, GREEN_METAL, 0, 2.6)
	box("RadioSet", Vector3.new(1.4, 1, 1.2), 0.6, -50, GREEN_METAL, 0, 2.6)
	-- armory (locked)
	box("GunRack", Vector3.new(8, 5, 1), 12, -51, DARK_WOOD)
	box("AmmoCrate", Vector3.new(3, 2, 2), 10, -42, GREEN_METAL)
	box("AmmoCrate", Vector3.new(3, 2, 2), 14, -44, GREEN_METAL, 20)
	-- corridor clutter
	box("Bench", Vector3.new(5, 1.8, 1.4), 10, -29.6, DARK_WOOD)
end

---------------------------------------------------------------------
-- WAREHOUSE: x 34..70, z -30..20, tall; shelving rows at x 44, 52, 60
---------------------------------------------------------------------
do
	local H = 12
	wall("Warehouse", Vector3.new(34, 0, 20), Vector3.new(34, 0, -30), H, { gap(14, 10, 9) }, SHEET)
	wall("Warehouse", Vector3.new(34, 0, 20), Vector3.new(70, 0, 20), H, { win(8), door(26) }, SHEET)
	wall("Warehouse", Vector3.new(34, 0, -30), Vector3.new(70, 0, -30), H, { door(4) }, SHEET)
	wall("Warehouse", Vector3.new(70, 0, 20), Vector3.new(70, 0, -30), H, { win(10, 5, 7), win(34, 5, 7) }, SHEET)
	roof(34, -30, 70, 20, H)
	box("RollUpDoor", Vector3.new(0.4, 2.8, 10.2), 34, 1, RUST, 0, 9.1) -- rolled-up door above the opening
	lamp(42, -10, H, 22)
	lamp(56, -10, H, 22)
	lamp(56, 10, H, 22)
	for _, x in { 44, 52, 60 } do
		for _, seg in { { -15, 14 }, { 5, 14 } } do -- two runs per row, a gap at z -8..-2 to cross
			box("Shelving", Vector3.new(2, 7, seg[2]), x, seg[1], METAL)
			for k = -1, 1 do
				box("ShelfBox", Vector3.new(1.8, 1.6, 3), x, seg[1] + k * 4, WOOD, 0, 7)
			end
		end
	end
	box("Pallet", Vector3.new(4, 0.5, 4), 39, -26, WOOD)
	box("PalletCrates", Vector3.new(3.6, 3.6, 3.6), 39, -26, WOOD, 8, 0.5)
	box("Forklift", Vector3.new(3, 4, 6), 66, 14, { Color3.fromRGB(200, 160, 40), Enum.Material.Metal }, 90)
	box("Drums", Vector3.new(3, 3.2, 3), 66, -24, RUST)
end

---------------------------------------------------------------------
-- GUARD BOOTH outside the gate: x 9..14, z 63..68, doorway facing the gate
---------------------------------------------------------------------
do
	local H = 8
	wall("Booth", Vector3.new(9, 0, 68), Vector3.new(9, 0, 63), H, { gap(0.8, 3, 7) }, CONCRETE)
	wall("Booth", Vector3.new(9, 0, 68), Vector3.new(14, 0, 68), H, { win(0.8, 3.4) }, CONCRETE)
	wall("Booth", Vector3.new(14, 0, 68), Vector3.new(14, 0, 63), H, { win(0.8, 3.4) }, CONCRETE)
	wall("Booth", Vector3.new(9, 0, 63), Vector3.new(14, 0, 63), H, { win(0.8, 3.4) }, CONCRETE)
	roof(9, 63, 14, 68, H)
	box("BoomBarrier", Vector3.new(11, 0.4, 0.4), 0, 64, { Color3.fromRGB(200, 40, 40), Enum.Material.SmoothPlastic }, 0, 3)
end

---------------------------------------------------------------------
-- courtyard and outside cover
---------------------------------------------------------------------
box("Container", Vector3.new(14, 8, 6), -25, 32, GREEN_METAL)
box("Container", Vector3.new(6, 8, 14), 14, 40, RUST, 20)
box("Container", Vector3.new(14, 8, 6), 52, 44, { Color3.fromRGB(40, 70, 120), Enum.Material.CorrodedMetal })
-- truck
box("TruckBed", Vector3.new(7, 4.5, 14), -52, 40, GREEN_METAL, 0, 1)
box("TruckCab", Vector3.new(7, 6, 5), -52, 49.5, GREEN_METAL, 0, 0.5)
box("TruckWheels", Vector3.new(7.6, 2, 12), -52, 42, METAL)
-- sandbagged post in the middle, open to the north
box("Sandbags", Vector3.new(8, 3, 2), 0, -8, SAND)
box("Sandbags", Vector3.new(2, 3, 7), -4, -11.5, SAND)
box("Sandbags", Vector3.new(2, 3, 7), 4, -11.5, SAND)
-- crates and low walls (crouch cover)
box("Crate", Vector3.new(4, 4, 4), 22, -10, WOOD, 12)
box("Crate", Vector3.new(4, 4, 4), 25, -6, WOOD, -8)
box("CrateStack", Vector3.new(4, 8, 4), 28, 28, WOOD)
box("Crate", Vector3.new(4, 4, 4), -32, -26, WOOD)
box("Crate", Vector3.new(4, 4, 4), -6, 20, WOOD, 30)
box("LowWall", Vector3.new(10, 3.5, 1.5), -14, 8, CONCRETE)
box("LowWall", Vector3.new(10, 3.5, 1.5), 26, 8, CONCRETE, 90)
box("LowWall", Vector3.new(8, 3.5, 1.5), -34, -40, CONCRETE, 90)
box("Generator", Vector3.new(4, 3.5, 6), -36, -48, GREEN_METAL)
part("FuelTank", Vector3.new(10, 4, 4), CFrame.new(W(-52, 2.2, -45)), { Color3.fromRGB(180, 180, 170), Enum.Material.Metal }, nil, Enum.PartType.Cylinder)
box("Jersey", Vector3.new(8, 3.5, 1.5), -10, 54, CONCRETE)
box("Jersey", Vector3.new(8, 3.5, 1.5), 12, 52, CONCRETE, 15)
-- outside: cover on the approach
box("Jersey", Vector3.new(8, 3.5, 1.5), -12, 80, CONCRETE, 10)
box("Jersey", Vector3.new(8, 3.5, 1.5), 14, 84, CONCRETE, -15)
box("Sandbags", Vector3.new(10, 3, 2), -32, 76, SAND)
box("Jersey", Vector3.new(8, 3.5, 1.5), -86, 20, CONCRETE, 90)
box("Crate", Vector3.new(4, 4, 4), -84, -40, WOOD)
box("Crate", Vector3.new(4, 4, 4), 30, -68, WOOD, 20)
-- yard lights
lamp(-30, 0, 14, 40)
lamp(30, 30, 14, 40)
for _, p in { { -30, 0 }, { 30, 30 } } do
	box("LightPole", Vector3.new(0.6, 14, 0.6), p[1], p[2], METAL)
end

---------------------------------------------------------------------
-- OLD TOWN: a walled town block north of the compound (z -66..-132), reached through the
-- breach hole, the back alley, or its west / east gates. Two rows of buildings either side of
-- a MAIN STREET (z -88..-100), alleys between the buildings, the BACK ALLEY along the
-- compound wall (z -60..-66) and the NORTH ALLEY behind everything (z -124..-132).
--
--   north row (z -100..-124): CLINIC | MARKET HALL | STORAGE | HQ (briefcase in its office)
--   south row (z  -66.. -88): WORKSHOP | APARTMENTS | CAFE | GARAGE
--
-- Loud: the main street is open and lit, with a checkpoint and the HQ door guard watching it.
-- Quiet: the back and north alleys are dark and cluttered, buildings have back doors, and the
-- north alley runs from the HQ's back door to the alley mouth by the EXFIL lot.
-- EXFIL: the lot outside the west wall (green flare by a van).
---------------------------------------------------------------------
local TOWN_PLASTER = { Color3.fromRGB(196, 184, 160), Enum.Material.Plaster }
local APART = { Color3.fromRGB(170, 132, 104), Enum.Material.Brick }
local CLINIC = { Color3.fromRGB(214, 214, 206), Enum.Material.SmoothPlastic }
local HQ_BRICK = { Color3.fromRGB(116, 104, 92), Enum.Material.Brick }
local ASPHALT = { Color3.fromRGB(58, 58, 60), Enum.Material.Asphalt }
local LEATHER = { Color3.fromRGB(90, 30, 28), Enum.Material.Fabric }
local DUMPSTER = { Color3.fromRGB(46, 84, 60), Enum.Material.Metal }
local RUBBER_LOOK = { Color3.fromRGB(22, 22, 22), Enum.Material.Rubber }
local BAGS = { Color3.fromRGB(30, 30, 32), Enum.Material.Plastic }

--[[
	A building with four walls and a roof. zN < zS (north is -z). Openings:
	  S / N walls: measured from the west end (x0)
	  W / E walls: measured from the south end (zS) going north
]]
local function building(name: string, x0: number, x1: number, zN: number, zS: number, H: number, look,
	o: { S: { Opening }?, N: { Opening }?, W: { Opening }?, E: { Opening }? })
	wall(name, Vector3.new(x0, 0, zS), Vector3.new(x1, 0, zS), H, o.S or {}, look)
	wall(name, Vector3.new(x0, 0, zN), Vector3.new(x1, 0, zN), H, o.N or {}, look)
	wall(name, Vector3.new(x0, 0, zS), Vector3.new(x0, 0, zN), H, o.W or {}, look)
	wall(name, Vector3.new(x1, 0, zS), Vector3.new(x1, 0, zN), H, o.E or {}, look)
	roof(x0, zN, x1, zS, H)
end

do
	local H = BUILDING_HEIGHT
	-- the street surface (slightly raised asphalt strip, purely visual)
	local street = part("Street", Vector3.new(150, 0.1, 12), CFrame.new(W(0, 0.05, -94)), ASPHALT)
	street.CanQuery = false
	street.CanCollide = false

	-- town walls (the back alley stays open at both ends)
	wall("TownWallWest", Vector3.new(-75, 0, -66), Vector3.new(-75, 0, -132), PH, { gap(22, 12, PH), gap(58, 5, 8) }, CONCRETE, 1.5)
	wall("TownWallEast", Vector3.new(75, 0, -66), Vector3.new(75, 0, -132), PH, { gap(22, 12, PH) }, CONCRETE, 1.5)
	wall("TownWallNorth", Vector3.new(-75, 0, -132), Vector3.new(75, 0, -132), PH, {}, CONCRETE, 1.5)
	for _, c in { { -75, -132 }, { 75, -132 }, { -75, -66 }, { 75, -66 } } do
		box("CornerPost", Vector3.new(2.2, PH + 0.6, 2.2), c[1], c[2], DARK_CONCRETE)
	end
	for _, c in { { -75, -88 }, { -75, -100 }, { 75, -88 }, { 75, -100 } } do
		box("GatePost", Vector3.new(2, PH + 1, 2), c[1], c[2], DARK_CONCRETE)
	end

	-------------------------------------------------- south row
	-- WORKSHOP x -70..-42
	building("Workshop", -70, -42, -88, -66, H, BLOCK, {
		N = { door(6), win(14, 5), win(21) }, S = { door(20) }, W = { win(8) }, E = { door(14), win(4) },
	})
	lamp(-56, -77, H, 18)
	box("Workbench", Vector3.new(8, 3, 2.4), -62, -68, DARK_WOOD)
	box("Workbench", Vector3.new(2.4, 3, 8), -68, -78, DARK_WOOD)
	box("Lathe", Vector3.new(3, 4, 5), -48, -70, METAL)
	box("CarLift", Vector3.new(6, 0.6, 11), -55, -79, METAL, 0, 2.6)
	box("CarBody", Vector3.new(5.6, 3, 10), -55, -79, { Color3.fromRGB(150, 40, 36), Enum.Material.Metal }, 0, 3.2)
	box("Toolbox", Vector3.new(2, 4, 1.6), -44, -84, RUST)

	-- APARTMENTS x -37..-10, split at x -23
	building("Apartments", -37, -10, -88, -66, H, APART, {
		N = { door(4), win(12), win(20) }, S = { win(6), door(18, true) }, W = { win(8) }, E = { win(10) },
	})
	wall("ApartmentsInner", Vector3.new(-23, 0, -66), Vector3.new(-23, 0, -88), H, { gap(9, 4.5) }, TOWN_PLASTER)
	lamp(-30, -77, H, 14)
	lamp(-16, -77, H, 14)
	box("Bed", Vector3.new(4, 1.6, 6.5), -33, -70, FABRIC)
	box("Wardrobe", Vector3.new(4, 7, 1.6), -27, -67.5, DARK_WOOD)
	box("Sofa", Vector3.new(6, 2.4, 2.6), -30, -84, { Color3.fromRGB(90, 70, 60), Enum.Material.Fabric })
	box("Kitchen", Vector3.new(8, 3, 2.4), -15, -67.5, TOWN_PLASTER)
	box("DiningTable", Vector3.new(4, 2.6, 3), -16, -78, DARK_WOOD)
	box("Bed", Vector3.new(4, 1.6, 6.5), -12.5, -84, FABRIC)

	-- CAFE x -5..21 (big street windows, side door onto the breach alley)
	building("Cafe", -5, 21, -88, -66, H, TOWN_PLASTER, {
		N = { door(3), win(9, 6), win(17, 6) }, S = { win(10) }, W = { win(8) }, E = { door(6) },
	})
	lamp(8, -77, H, 18)
	box("Counter", Vector3.new(12, 3.4, 2.4), 6, -70, DARK_WOOD)
	for _, p in { { 0, -82 }, { 8, -82 }, { 15, -80 }, { 3, -76 } } do
		box("CafeTable", Vector3.new(2.6, 2.6, 2.6), p[1], p[2], DARK_WOOD)
	end
	box("Fridge", Vector3.new(2.6, 6, 2), 18, -67.5, CLINIC)

	-- GARAGE x 27..70 (vehicle bay on the street)
	building("Garage", 27, 70, -88, -66, 10, SHEET, {
		N = { gap(8, 10, 8), win(30) }, S = { door(30) }, W = { door(10) }, E = { win(10) },
	})
	box("GarageDoor", Vector3.new(10.2, 2, 0.4), 40, -88.6, RUST, 0, 8) -- rolled-up door above the bay
	lamp(40, -77, 10, 20)
	lamp(58, -77, 10, 20)
	box("Van", Vector3.new(6, 6, 12), 40, -77, { Color3.fromRGB(200, 200, 196), Enum.Material.Metal }, 0, 0.6)
	box("Drums", Vector3.new(3, 3.2, 3), 66, -69, RUST)
	box("Drums", Vector3.new(3, 3.2, 3), 63, -69, RUST)
	box("ToolRack", Vector3.new(10, 6, 1.2), 56, -67, METAL)
	box("Tyres", Vector3.new(3, 3, 3), 66, -84, RUBBER_LOOK)

	-------------------------------------------------- north row
	-- CLINIC x -70..-45
	building("Clinic", -70, -45, -124, -100, H, CLINIC, {
		S = { win(3), door(10), win(17) }, N = { door(18) }, W = { win(8) }, E = { win(12) },
	})
	lamp(-58, -112, H, 18)
	for _, x in { -67, -61, -55 } do
		box("ClinicBed", Vector3.new(3, 2.4, 6.5), x, -119, CLINIC)
	end
	box("MedCabinet", Vector3.new(1.6, 6, 6), -46.5, -113, CLINIC)
	box("Reception", Vector3.new(7, 3.4, 2), -55, -104, DARK_WOOD)

	-- MARKET HALL x -40..-8 (open arcade to the street, rows of stalls)
	building("Market", -40, -8, -124, -100, 10, BLOCK, {
		S = { gap(4, 6, 7.5), gap(13, 6, 7.5), gap(22, 6, 7.5) }, N = { door(14) }, W = { win(12) }, E = { win(12) },
	})
	lamp(-30, -112, 10, 20)
	lamp(-16, -112, 10, 20)
	for _, x in { -34, -24, -14 } do
		box("Stall", Vector3.new(6, 3, 2.2), x, -108, WOOD)
		box("Stall", Vector3.new(6, 3, 2.2), x, -116, WOOD)
		box("StallCanopy", Vector3.new(6.4, 0.3, 3), x, -116, { Color3.fromRGB(160, 60, 40), Enum.Material.Fabric }, 0, 6)
	end

	-- STORAGE x -3..22 (locked front, open back door; a maze of crates)
	building("Storage", -3, 22, -124, -100, H, SHEET, {
		S = { door(10, true) }, N = { door(6) }, E = { win(12) },
	})
	lamp(9, -112, H, 16)
	for _, c in { { 2, -104, 0 }, { 2, -112, 0 }, { 9, -108, 15 }, { 16, -104, 0 }, { 16, -114, -10 }, { 9, -119, 0 }, { 18, -121, 0 } } do
		box("CrateStack", Vector3.new(4, 6, 4), c[1], c[2], WOOD, c[3])
	end

	-- HQ x 27..70: lobby (front), guard room and kitchen (back), the OFFICE (east wing) with
	-- the briefcase. Front door on the street, back door from the north alley into the kitchen.
	building("HQ", 27, 70, -124, -100, H, HQ_BRICK, {
		S = { win(4), door(18), win(32) }, N = { door(22) }, W = { win(10) }, E = { win(8) },
	})
	wall("HQInner", Vector3.new(27, 0, -110), Vector3.new(57, 0, -110), H, { door(8), gap(19.5, 4.5) }, TOWN_PLASTER)
	wall("HQInner", Vector3.new(44, 0, -110), Vector3.new(44, 0, -124), H, {}, TOWN_PLASTER)
	wall("HQOffice", Vector3.new(57, 0, -100), Vector3.new(57, 0, -124), H, { door(4) }, TOWN_PLASTER)
	lamp(36, -105, H, 14)
	lamp(50, -105, H, 14)
	lamp(36, -117, H, 14)
	lamp(51, -117, H, 14)
	lamp(64, -112, H, 16)
	-- lobby
	box("ReceptionDesk", Vector3.new(6, 3.4, 2), 34, -104, DARK_WOOD)
	box("Sandbags", Vector3.new(5, 3, 1.6), 40, -106, SAND) -- behind the reception, covering the door
	-- guard room
	box("Bunk", Vector3.new(6, 1.6, 2.6), 31, -121, FABRIC)
	box("BunkFrame", Vector3.new(6.2, 0.4, 2.8), 31, -121, METAL, 0, 1.6)
	box("CardTable", Vector3.new(3.4, 2.6, 3.4), 38, -116, DARK_WOOD)
	box("GunRack", Vector3.new(1, 5, 6), 42.8, -118, DARK_WOOD)
	-- kitchen
	box("KitchenCounter", Vector3.new(2.4, 3, 10), 55.5, -117, TOWN_PLASTER)
	box("Fridge", Vector3.new(2.6, 6, 2), 46, -122.5, CLINIC)
	-- office: desk with the briefcase, safe, filing cabinets, couch
	box("OfficeDesk", Vector3.new(6, 2.6, 3), 63.5, -118, DARK_WOOD)
	box("Safe", Vector3.new(2.6, 3.4, 2.4), 68.3, -122.3, METAL)
	box("FilingCabinet", Vector3.new(1.6, 4.4, 2), 68.6, -104, METAL)
	box("FilingCabinet", Vector3.new(1.6, 4.4, 2), 68.6, -106.2, METAL)
	box("Couch", Vector3.new(2.6, 2.4, 6), 59, -114, LEATHER)

	-------------------------------------------------- the street
	-- checkpoint in the middle of the street (sandbags facing both ways), a barrier
	box("Sandbags", Vector3.new(2, 3, 4), -4, -97.6, SAND)
	box("Sandbags", Vector3.new(2, 3, 4), 4, -97.6, SAND)
	box("Sandbags", Vector3.new(10, 3, 1.6), 0, -94.8, SAND)
	local barrier = box("BoomBarrier", Vector3.new(0.4, 0.4, 7), -6, -91.5, { Color3.fromRGB(200, 40, 40), Enum.Material.SmoothPlastic }, 0, 5.6)
	barrier.CanCollide = false -- raised
	-- wrecks and parked vehicles (big cover on the street)
	box("BurntCar", Vector3.new(5.6, 3.4, 10), -50, -91.5, { Color3.fromRGB(46, 40, 36), Enum.Material.CorrodedMetal }, 88, 0.4)
	box("Pickup", Vector3.new(6, 5, 11), -20, -91.6, { Color3.fromRGB(120, 110, 80), Enum.Material.Metal }, 90, 0.4)
	box("Crate", Vector3.new(4, 4, 4), 56, -91, WOOD, -10)
	box("Crate", Vector3.new(4, 4, 4), 22, -91, WOOD, 12)
	-- street lights
	for _, x in { -50, 0, 50 } do
		box("LightPole", Vector3.new(0.6, 14, 0.6), x, -88.6, METAL)
		lamp(x, -90, 14, 36)
	end

	-------------------------------------------------- alleys (dark, cluttered: the quiet way)
	-- back alley (between the compound wall and the south row)
	box("TrashBags", Vector3.new(3, 1.4, 1), -56, -61.3, BAGS)
	box("TrashBags", Vector3.new(2.4, 1.2, 1), -20, -61.3, BAGS)
	box("TrashBags", Vector3.new(3, 1.4, 1), 44, -61.3, BAGS)
	-- alleys between the south-row buildings
	box("TrashBags", Vector3.new(1.6, 1.6, 3), -8.7, -71, BAGS)
	box("Pallet", Vector3.new(1, 3, 4), -9, -82, WOOD)
	box("Drums", Vector3.new(2.4, 3.2, 2.4), 25.4, -80, RUST)
	-- alleys between the north-row buildings
	box("TrashBags", Vector3.new(1.4, 1.4, 3), -44, -112, BAGS)
	box("Crate", Vector3.new(2, 2, 2), -6.8, -118, WOOD)
	box("Crate", Vector3.new(2, 2, 2), 25.8, -106, WOOD)
	-- north alley (behind the north row, to the alley mouth in the west wall)
	box("Dumpster", Vector3.new(6, 4, 2), -50, -130.2, DUMPSTER)
	box("CrateStack", Vector3.new(4, 6, 2.5), -12, -129.9, WOOD)
	box("TrashBags", Vector3.new(3, 1.4, 1.4), 16, -130.4, BAGS)
	box("Dumpster", Vector3.new(6, 4, 2), 40, -130.2, DUMPSTER)
	lamp(-20, -128, 9, 12) -- one weak light: the rest of the alley is dark

	-------------------------------------------------- EXFIL lot outside the west wall
	box("ExfilVan", Vector3.new(6, 6.5, 12), -100, -118, { Color3.fromRGB(40, 44, 48), Enum.Material.Metal }, 10, 0.6)
	box("Sandbags", Vector3.new(8, 3, 2), -88, -106, SAND, 10)
	box("Crate", Vector3.new(4, 4, 4), -86, -126, WOOD, 30)
	local flare = part("ExfilFlare", Vector3.new(0.4, 0.4, 1.2), CFrame.new(W(-93, 0.2, -116)) * CFrame.Angles(0, 0.6, 0),
		{ Color3.fromRGB(60, 255, 90), Enum.Material.Neon })
	flare.CanCollide = false
	flare.CanQuery = false
	local glow = Instance.new("PointLight")
	glow.Color = Color3.fromRGB(80, 255, 110)
	glow.Range = 18
	glow.Brightness = 2
	glow.Parent = flare
	local smoke = Instance.new("Smoke")
	smoke.Color = Color3.fromRGB(90, 220, 110)
	smoke.Opacity = 0.12
	smoke.RiseVelocity = 3
	smoke.Size = 3
	smoke.Parent = flare

	-------------------------------------------------- objective markers (tagged ObjectiveSpot / ExfilZone for the core Extraction)
	local objective = Instance.new("Folder")
	objective.Name = "Objective"
	local spot = part("BriefcaseSpot", Vector3.new(1, 0.2, 1), CFrame.new(W(63.5, 2.7, -118)), ROOF, objective)
	CollectionService:AddTag(spot, "ObjectiveSpot")
	spot.Transparency = 1
	spot.CanCollide = false
	spot.CanQuery = false
	spot.CanTouch = false
	local zone = part("ExfilZone", Vector3.new(18, 8, 22), CFrame.new(W(-95, 4, -116)), ROOF, objective)
	CollectionService:AddTag(zone, "ExfilZone")
	zone.Transparency = 1
	zone.CanCollide = false
	zone.CanQuery = false
	zone.CanTouch = false
	objective.Parent = compound
end

---------------------------------------------------------------------
-- COVER on the approaches, so the guards don't see you the moment you leave spawn.
-- Spawn is about local (120, 245). Hedges and tree canopies block sight completely (stand
-- behind them); wrecks and rock outcrops are hard cover; low walls hide you crouched.
--   * Direct route: spawn -> main gate, staggered hedges, trees, wrecks and a bus.
--   * West flank: down the west side to the side door, Old Town's west gate and the exfil lot.
--   * East side: round to Old Town's east gate.
---------------------------------------------------------------------
do
	local HEDGE = { Color3.fromRGB(58, 82, 44), Enum.Material.LeafyGrass }
	local BARK = { Color3.fromRGB(92, 70, 50), Enum.Material.Wood }
	local LEAVES = { Color3.fromRGB(64, 96, 48), Enum.Material.LeafyGrass }
	local STONE = { Color3.fromRGB(120, 116, 108), Enum.Material.Slate }
	local WRECK = { Color3.fromRGB(70, 60, 52), Enum.Material.CorrodedMetal }
	local cover = Instance.new("Folder")
	cover.Name = "Cover"
	cover.Parent = compound

	local function hedge(x: number, z: number, yaw: number?, length: number?)
		local p = box("Hedge", Vector3.new(length or 12, 6, 3), x, z, HEDGE, yaw)
		p.Parent = cover
	end
	local function tree(x: number, z: number, size: number?)
		local s = size or 1
		box("TreeTrunk", Vector3.new(1.6 * s, 9 * s, 1.6 * s), x, z, BARK).Parent = cover
		local canopy = part("TreeCanopy", Vector3.new(11 * s, 11 * s, 11 * s), CFrame.new(W(x, 9 * s + 3 * s, z)), LEAVES, cover, Enum.PartType.Ball)
		canopy.CanCollide = false -- you walk under it; it still blocks sight
		-- a low bush round the trunk to hide behind
		box("Bush", Vector3.new(6 * s, 4 * s, 5 * s), x + 1.5, z + 1, HEDGE, 20).Parent = cover
	end
	local function wreck(x: number, z: number, yaw: number)
		box("WreckedCar", Vector3.new(5.6, 3.4, 10), x, z, WRECK, yaw, 0.3).Parent = cover
		box("WreckedCarCab", Vector3.new(5, 1.8, 4.5), x, z, WRECK, yaw, 3.7).Parent = cover
	end
	local function rocks(x: number, z: number, yaw: number)
		box("Rocks", Vector3.new(8, 5, 6), x, z, STONE, yaw).Parent = cover
		box("Rocks", Vector3.new(4, 3, 4), x + 4, z + 3, STONE, yaw + 30).Parent = cover
	end
	local function lowWall(x: number, z: number, yaw: number)
		box("LowStoneWall", Vector3.new(10, 3.5, 1.5), x, z, STONE, yaw).Parent = cover
	end

	-- direct route (spawn -> gate)
	hedge(95, 215, 30)
	hedge(70, 190, -20)
	hedge(45, 165, 10)
	hedge(20, 140, 0)
	hedge(-20, 120, 15)
	hedge(38, 112, -10)
	wreck(60, 148, 35)
	wreck(-5, 100, 70)
	box("BurntBus", Vector3.new(8, 7, 24), 85, 120, WRECK, 80, 0.3).Parent = cover
	tree(110, 198)
	tree(50, 205, 1.2)
	tree(-30, 160)
	tree(82, 165)
	tree(10, 182, 0.9)
	lowWall(-36, 88, 0)
	lowWall(30, 92, 20)

	-- west flank (outside the perimeter walker's ring, x < -92)
	hedge(-60, 150, 60)
	hedge(-98, 118, 90)
	hedge(-108, 80, 80)
	hedge(-102, 38, 90)
	hedge(-104, -88, 90, 10)
	hedge(-116, -108, 90)
	tree(-122, 140)
	tree(-92, 96, 0.9)
	tree(-125, 56)
	tree(-115, 12, 1.1)
	tree(-108, -30)
	tree(-126, -72)
	tree(-132, -122, 1.2)
	wreck(-112, -8, 10)
	wreck(-118, -48, 80)
	rocks(-100, -62, 15)
	rocks(-114, -142, -20)

	-- east side (to the town's east gate)
	hedge(100, -40, 90)
	hedge(108, -80, 80)
	hedge(96, -116, 20)
	tree(122, -60)
	tree(104, -140)
	tree(130, -100, 1.1)
	wreck(88, -18, 30)
	rocks(118, -20, 40)
end

---------------------------------------------------------------------
-- LOOT SPOTS (tagged LootSpot for the core Supplies): on furniture inside the buildings. Each has a table:
-- Medical (bandages), Kitchen (bottles, bandages, a molotov now and then), Armory (ammo,
-- the odd grenade), General (a bit of everything).
---------------------------------------------------------------------
do
	local spots = Instance.new("Folder")
	spots.Name = "LootSpots"
	local function loot(x: number, z: number, y: number, tableName: string)
		local p = part("LootSpot", Vector3.new(0.5, 0.1, 0.5), CFrame.new(W(x, y, z)), ROOF, spots)
		p.Transparency = 1
		p.CanCollide = false
		p.CanQuery = false
		p.CanTouch = false
		p:SetAttribute("Table", tableName)
		CollectionService:AddTag(p, "LootSpot")
	end
	-- compound: barracks
	loot(-60, 10, 1.4, "General")
	loot(-60, -15, 1.4, "General")
	loot(-50, 4, 2.6, "Kitchen")
	-- command post: office desk, comms table, the armory's crates
	loot(-16.5, -48, 2.6, "General")
	loot(10, -29.6, 1.8, "General") -- corridor bench
	loot(10, -42, 2, "Armory")
	loot(14, -44, 2, "Armory")
	-- warehouse
	loot(39, -26, 4.1, "General")
	loot(62, -24, 0, "General")
	-- guard booth
	loot(11.5, 65.5, 0, "Armory")
	-- Old Town: workshop
	loot(-62, -68, 3, "General")
	loot(-44, -84, 4, "General")
	-- apartments
	loot(-15, -67.5, 3, "Kitchen")
	loot(-16, -78, 2.6, "Kitchen")
	loot(-12.5, -84, 1.6, "Medical")
	-- cafe
	loot(6, -70, 3.4, "Kitchen")
	loot(8, -82, 2.6, "Kitchen")
	-- garage
	loot(60, -84, 0, "General")
	loot(66, -69, 3.2, "General")
	-- clinic
	loot(-55, -104, 3.4, "Medical")
	loot(-61, -119, 2.4, "Medical")
	loot(-67, -119, 2.4, "Medical")
	-- market
	loot(-24, -108, 3, "General")
	loot(-14, -116, 3, "Kitchen")
	-- storage
	loot(5.5, -115, 0, "General")
	loot(13, -113, 0, "Armory")
	-- HQ: guard room, kitchen, office safe
	loot(38, -116, 2.6, "Armory")
	loot(55.5, -114, 3, "Kitchen")
	loot(68.3, -122.3, 3.4, "Armory")
	loot(31, -121, 2, "Medical")
	spots.Parent = compound
end

compound.Parent = workspace
for _, d in doorsToRegister do
	CollectionService:AddTag(d, "Door")
end

---------------------------------------------------------------------
-- the garrison
---------------------------------------------------------------------
local function at(x: number, z: number): Vector3
	return W(x, 3, z)
end

local DEFS = {
	-- outside
	{ Name = "Gate Guard", Weapon = "M4", Vest = 100, Role = "Anchor", Outside = true, DefendRadius = 14,
		Position = at(6, 65), Patrol = { at(6, 65) }, Watch = at(6, 140) },
	{ Name = "Perimeter", Weapon = "Glock", Role = "Flanker", Outside = true,
		Position = at(-14, 67), Patrol = { at(-14, 67), at(-66, 68), at(-84, 50), at(-84, 6), at(-66, 68) } },
	-- courtyard
	{ Name = "Yard", Weapon = "M4", Role = "Rifleman",
		Position = at(0, 36), Patrol = { at(0, 36), at(-34, 20), at(-34, -22), at(24, -22), at(28, 18) } },
	{ Name = "Post", Weapon = "M4", Vest = 100, Helmet = 100, Role = "Anchor", DefendRadius = 10,
		Position = at(0, -12), Patrol = { at(0, -12) }, Watch = at(0, 60) },
	{ Name = "Rear", Weapon = "Glock", Role = "Flanker",
		Position = at(-60, -40), Patrol = { at(-60, -40), at(-30, -56), at(26, -56), at(28, -38), at(-30, -56) } },
	-- barracks
	{ Name = "Bunk North", Weapon = "Glock", Role = "Rifleman", DefendRadius = 12,
		Position = at(-52, -12), Patrol = { at(-52, -12), at(-50, -17) }, Watch = at(-40, -14) },
	{ Name = "Bunk South", Weapon = "M4", Role = "Rifleman",
		Position = at(-56, 8), Patrol = { at(-56, 8), at(-48, 9), at(-52, 0) } },
	-- command post
	{ Name = "Commander", Weapon = "M4", Vest = 100, Helmet = 100, Sidearm = true, Role = "Anchor", DefendRadius = 8,
		Position = at(-15, -44), Patrol = { at(-15, -44) }, Watch = at(-14, -36) },
	{ Name = "Comms", Weapon = "M4", Role = "Rifleman",
		Position = at(-1, -45), Patrol = { at(-1, -45), at(0, -32), at(12, -32), at(-18, -32), at(0, -32) } },
	-- warehouse
	{ Name = "Stores", Weapon = "M4", Role = "Rifleman",
		Position = at(39, -22), Patrol = { at(39, -22), at(39, 14), at(56, 14), at(56, -22) } },
	{ Name = "Loader", Weapon = "M4", Sidearm = true, Role = "Anchor", DefendRadius = 12,
		Position = at(40, 1), Patrol = { at(40, 1) }, Watch = at(0, 1) },

	-- OLD TOWN (its own squad; they stay inside the town walls)
	{ Name = "Town Gate", Weapon = "M4", Vest = 100, Role = "Anchor", Town = true, DefendRadius = 10,
		Position = at(-69, -94), Patrol = { at(-69, -94) }, Watch = at(-110, -94) },
	{ Name = "Checkpoint", Weapon = "M4", Vest = 100, Helmet = 100, Role = "Anchor", Town = true, DefendRadius = 8,
		Position = at(0, -98), Patrol = { at(0, -98) }, Watch = at(-60, -94) },
	{ Name = "Street", Weapon = "M4", Role = "Rifleman", Town = true,
		Position = at(-40, -95), Patrol = { at(-40, -95), at(-66, -93), at(-20, -97), at(14, -93), at(62, -93), at(14, -97) } },
	{ Name = "Back Alley", Weapon = "Glock", Role = "Flanker", Town = true,
		Position = at(-64, -63), Patrol = { at(-64, -63), at(-39.5, -63), at(-39.5, -84), at(-39.5, -63), at(14, -63) } },
	{ Name = "Garage", Weapon = "Glock", Role = "Rifleman", Town = true,
		Position = at(52, -80), Patrol = { at(52, -80), at(34, -84), at(60, -72), at(50, -71) } },
	{ Name = "Market", Weapon = "M4", Role = "Rifleman", Town = true,
		Position = at(-29, -112), Patrol = { at(-29, -112), at(-19, -112), at(-11, -120), at(-29, -120), at(-29, -103.5) } },
	{ Name = "North Alley", Weapon = "Glock", Role = "Flanker", Town = true,
		Position = at(30, -125.8), Patrol = { at(30, -125.8), at(-30, -125.8), at(-68, -126.5), at(-30, -125.8), at(60, -125.8) } },
	{ Name = "HQ Door", Weapon = "M4", Vest = 100, Role = "Anchor", Town = true, DefendRadius = 8,
		Position = at(47, -97), Patrol = { at(47, -97) }, Watch = at(47, -80) },
	{ Name = "HQ Guard", Weapon = "M4", Role = "Rifleman", Town = true,
		Position = at(38, -106), Patrol = { at(38, -106), at(52, -103), at(48.5, -114), at(52, -120), at(37, -120), at(38, -106) } },
	{ Name = "Courier", Weapon = "Glock", Vest = 100, Role = "Anchor", Town = true, DefendRadius = 6,
		Position = at(62.5, -108), Patrol = { at(62.5, -108), at(66, -112), at(59.5, -121.5) }, Watch = at(57, -106) },
}

-- where each one may go. Inside men never leave the walls (chasing, searching or flanking
-- stops at the wall); the two outside men keep to a ring round the compound; the town squad
-- stays inside the town walls. Post holders (DefendRadius) also stay close to their post.
local AREAS = {
	Inside = { Min = W(-72, 0, -57), Max = W(72, 0, 57) },
	Outside = { Min = W(-92, 0, -76), Max = W(92, 0, 92) },
	Town = { Min = W(-73, 0, -130.5), Max = W(73, 0, -61.5) }, -- back alley included
}

-- marker parts: invisible, never in the way
local function marker(name: string, position: Vector3, size: Vector3, parent: Instance): Part
	local p = Instance.new("Part")
	p.Name = name
	p.Size = size
	p.CFrame = CFrame.new(position) * CFrame.Angles(0, math.pi, 0) -- default facing: the gate (south)
	p.Anchored = true
	p.Transparency = 1
	p.CanCollide = false
	p.CanQuery = false
	p.CanTouch = false
	p.Parent = parent
	return p
end

local guards = Instance.new("Folder")
guards.Name = "GuardSpawns"
for name, box in AREAS do
	local a = marker(name .. "Area", (box.Min + box.Max) / 2 + Vector3.new(0, 20, 0), box.Max - box.Min + Vector3.new(0, 40, 0), guards)
	a:SetAttribute("AreaName", name)
	CollectionService:AddTag(a, "EnemyArea")
end
guards.Parent = compound -- areas exist before any guard marker is tagged

for _, def in DEFS do
	local m = marker(def.Name, def.Position, Vector3.new(1, 1, 1), guards)
	m:SetAttribute("GuardName", def.Name)
	m:SetAttribute("Weapon", def.Weapon)
	m:SetAttribute("Role", def.Role)
	m:SetAttribute("Vest", def.Vest)
	m:SetAttribute("Helmet", def.Helmet)
	m:SetAttribute("Sidearm", def.Sidearm)
	m:SetAttribute("DefendRadius", def.DefendRadius)
	-- the town is its own squad: a fight in the compound reaches it only if they hear it
	m:SetAttribute("Squad", if def.Town then "Town" else "Compound")
	m:SetAttribute("Area", if def.Town then "Town" elseif def.Outside then "Outside" else "Inside")
	for i, point in def.Patrol do
		marker("Patrol" .. i, point, Vector3.new(0.5, 0.5, 0.5), m)
	end
	if def.Watch then
		marker("Watch", def.Watch, Vector3.new(0.5, 0.5, 0.5), m)
	end
	CollectionService:AddTag(m, "GuardSpawn")
end
