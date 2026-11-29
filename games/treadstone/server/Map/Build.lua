--[[
	Treadstone / Map / Build  (ModuleScript)
	The little building kit the island scripts share: parts, walls with openings (doors,
	doorways, windows), roofs, lamps, foliage, and the core's map markers (LootSpot, GuardSpawn,
	EnemyArea). Everything is in world coordinates; the island's ground is flat at Build.LAND.
	Doors are collected in Build.Doors and tagged "Door" by Build.TagDoors() once their model is
	in the workspace.
]]

local CollectionService = game:GetService("CollectionService")

local Build = {}

Build.LAND = 8 -- the island's plateau (terrain top); the sea is at 0
Build.SEA = 0
Build.Doors = {} :: { Model }

-- looks: { Color, Material }
Build.Look = {
	CONCRETE = { Color3.fromRGB(176, 170, 158), Enum.Material.Concrete },
	DARK_CONCRETE = { Color3.fromRGB(118, 114, 106), Enum.Material.Concrete },
	STUCCO = { Color3.fromRGB(232, 220, 196), Enum.Material.Plaster },
	STUCCO_PINK = { Color3.fromRGB(226, 196, 176), Enum.Material.Plaster },
	TERRACOTTA = { Color3.fromRGB(170, 92, 58), Enum.Material.Slate },
	TILE = { Color3.fromRGB(214, 206, 190), Enum.Material.Marble },
	BLOCK = { Color3.fromRGB(160, 154, 140), Enum.Material.Brick },
	PLASTER = { Color3.fromRGB(214, 206, 188), Enum.Material.SmoothPlastic },
	SHEET = { Color3.fromRGB(150, 158, 152), Enum.Material.CorrodedMetal },
	RUST = { Color3.fromRGB(132, 78, 52), Enum.Material.CorrodedMetal },
	WOOD = { Color3.fromRGB(150, 112, 70), Enum.Material.WoodPlanks },
	DARK_WOOD = { Color3.fromRGB(88, 60, 38), Enum.Material.Wood },
	DOCK_WOOD = { Color3.fromRGB(122, 98, 72), Enum.Material.WoodPlanks },
	METAL = { Color3.fromRGB(70, 74, 78), Enum.Material.Metal },
	STEEL = { Color3.fromRGB(96, 102, 108), Enum.Material.DiamondPlate },
	GREEN_METAL = { Color3.fromRGB(70, 92, 78), Enum.Material.CorrodedMetal },
	WHITE_METAL = { Color3.fromRGB(220, 222, 220), Enum.Material.Metal },
	ASPHALT = { Color3.fromRGB(58, 58, 60), Enum.Material.Asphalt },
	DIRT = { Color3.fromRGB(128, 104, 74), Enum.Material.Ground },
	SAND = { Color3.fromRGB(196, 178, 136), Enum.Material.Sand },
	GLASS = { Color3.fromRGB(175, 205, 225), Enum.Material.Glass },
	FABRIC = { Color3.fromRGB(80, 86, 64), Enum.Material.Fabric },
	CANVAS = { Color3.fromRGB(110, 112, 84), Enum.Material.Fabric },
	SANDBAG = { Color3.fromRGB(158, 140, 100), Enum.Material.Fabric },
	ROOF = { Color3.fromRGB(96, 96, 98), Enum.Material.Concrete },
	WATER = { Color3.fromRGB(60, 170, 200), Enum.Material.Glass },
	LEAVES = { Color3.fromRGB(52, 98, 40), Enum.Material.Grass },
	LEAVES_DARK = { Color3.fromRGB(38, 76, 34), Enum.Material.Grass },
	LEAVES_LIGHT = { Color3.fromRGB(86, 128, 52), Enum.Material.Grass },
	HEDGE = { Color3.fromRGB(48, 88, 40), Enum.Material.Grass },
	BARK = { Color3.fromRGB(96, 74, 52), Enum.Material.Wood },
	PALM_BARK = { Color3.fromRGB(136, 112, 82), Enum.Material.Wood },
	FROND = { Color3.fromRGB(74, 132, 52), Enum.Material.Grass },
	STONE = { Color3.fromRGB(124, 120, 110), Enum.Material.Slate },
	RED = { Color3.fromRGB(160, 40, 36), Enum.Material.SmoothPlastic },
	WHITE = { Color3.fromRGB(235, 235, 232), Enum.Material.SmoothPlastic },
	YELLOW = { Color3.fromRGB(220, 180, 40), Enum.Material.SmoothPlastic },
	BLACK = { Color3.fromRGB(28, 28, 30), Enum.Material.SmoothPlastic },
}
local L = Build.Look

function Build.Folder(name: string, parent: Instance): Folder
	local f = Instance.new("Folder")
	f.Name = name
	f.Parent = parent
	return f
end

function Build.Part(parent: Instance, name: string, size: Vector3, cf: CFrame, look, shape: Enum.PartType?): Part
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
	p.Parent = parent
	return p
end

-- a ramp from `low` (its bottom edge centre) up to `high` (its top edge centre), `width` wide
function Build.Ramp(parent: Instance, name: string, low: Vector3, high: Vector3, width: number, look): WedgePart
	local w = Instance.new("WedgePart")
	w.Name = name
	local flat = Vector3.new(high.X - low.X, 0, high.Z - low.Z)
	local rise = high.Y - low.Y
	w.Size = Vector3.new(width, rise, flat.Magnitude)
	local centre = Vector3.new((low.X + high.X) / 2, low.Y + rise / 2, (low.Z + high.Z) / 2)
	-- a wedge is tallest at its back (+Z): point the back toward the top
	w.CFrame = CFrame.lookAt(centre, centre - flat.Unit)
	w.Color = look[1]
	w.Material = look[2]
	w.Anchored = true
	w.TopSurface = Enum.SurfaceType.Smooth
	w.BottomSurface = Enum.SurfaceType.Smooth
	w.Parent = parent
	return w
end

-- a box standing at (x, z) on height y0 (default the plateau), turned yaw degrees
function Build.Box(parent: Instance, name: string, size: Vector3, x: number, z: number, look, yaw: number?, y0: number?): Part
	local base = y0 or Build.LAND
	return Build.Part(parent, name, size, CFrame.new(x, base + size.Y / 2, z) * CFrame.Angles(0, math.rad(yaw or 0), 0), look)
end

-- a flat slab (floor, road, apron) from (x0, z0) to (x1, z1), top at `top`
function Build.Slab(parent: Instance, name: string, x0: number, z0: number, x1: number, z1: number, top: number, look, thick: number?): Part
	local t = thick or 0.4
	return Build.Part(parent, name, Vector3.new(math.abs(x1 - x0), t, math.abs(z1 - z0)),
		CFrame.new((x0 + x1) / 2, top - t / 2, (z0 + z1) / 2), look)
end

-- something you can see but walk / shoot through cleanly (decor)
function Build.Ghost(p: BasePart): BasePart
	p.CanCollide = false
	p.CanQuery = false
	p.CanTouch = false
	return p
end

---------------------------------------------------------------------
-- walls with openings
---------------------------------------------------------------------
export type Opening = { X: number, W: number, Y: number?, H: number, Window: boolean?, Door: string?, Bars: boolean? }

function Build.MakeDoor(parent: Instance, name: string, frame: CFrame, o: Opening, look)
	local door = Instance.new("Model")
	door.Name = name
	door:SetAttribute("IsDoor", true)
	local locked = o.Door == "Locked"
	door:SetAttribute("Locked", locked)
	local hinge = frame * CFrame.new(o.X + 0.05, 0, 0)
	door:SetAttribute("HingeCFrame", hinge)
	local size = Vector3.new(o.W - 0.1, o.H - 0.05, 0.35)
	local cf = hinge * CFrame.new(size.X / 2, size.Y / 2, 0)
	local panelLook = look or (if locked then L.DARK_WOOD else L.WOOD)
	if o.Bars then
		-- a barred cell door: a frame you can see through
		local panel = Build.Part(door, "Panel", size, cf, L.METAL)
		panel.Transparency = 1
		for i = 0, 5 do
			local bx = -size.X / 2 + 0.25 + i * (size.X - 0.5) / 5
			Build.Part(door, "Bar", Vector3.new(0.18, size.Y, 0.18), cf * CFrame.new(bx, 0, 0), L.METAL).CanQuery = false
		end
		for _, by in { -size.Y / 2 + 0.2, 0, size.Y / 2 - 0.2 } do
			Build.Part(door, "Rail", Vector3.new(size.X, 0.22, 0.22), cf * CFrame.new(0, by, 0), L.METAL).CanQuery = false
		end
		-- the panel itself must not stop sight or bullets between the bars
		panel:SetAttribute("BulletPassThrough", true)
		panel.CanQuery = true
	else
		Build.Part(door, "Panel", size, cf, panelLook)
	end
	for i = -1, 1, 2 do
		local knob = Build.Part(door, "Knob", Vector3.new(0.2, 0.25, 0.25),
			cf * CFrame.new(size.X / 2 - 0.45, -0.15, i * 0.3) * CFrame.Angles(0, math.pi / 2, 0), L.METAL, Enum.PartType.Cylinder)
		knob.CanQuery = false
	end
	if locked then
		local lock = Build.Part(door, "Lock", Vector3.new(0.4, 0.45, 0.75), cf * CFrame.new(size.X / 2 - 0.45, 0.55, 0), L.METAL)
		lock:SetAttribute("DoorLock", true)
		Build.Part(door, "LockFace", Vector3.new(0.3, 0.3, 0.05), cf * CFrame.new(size.X / 2 - 0.45, 0.55, 0.39),
			{ Color3.fromRGB(190, 160, 80), Enum.Material.Metal }).CanQuery = false
	end
	door.Parent = parent
	table.insert(Build.Doors, door)
	return door
end

--[[
	A wall from a to b (x, z of each; y ignored), standing on `base`, `height` tall. Openings
	are measured along the wall from a. Window = breakable glass; Door = "Locked" / "Unlocked"
	hangs a door; otherwise a plain gap.
]]
function Build.Wall(parent: Instance, name: string, a: Vector3, b: Vector3, height: number, openings: { Opening }, look, thick: number?, base: number?)
	local t = thick or 0.8
	local y0 = base or Build.LAND
	local dir = Vector3.new(b.X - a.X, 0, b.Z - a.Z)
	local length = dir.Magnitude
	local frame = CFrame.new(a.X, y0, a.Z) * CFrame.Angles(0, math.atan2(-dir.Z, dir.X), 0)
	table.sort(openings, function(p, q)
		return p.X < q.X
	end)
	local function block(x0: number, x1: number, h0: number, h1: number)
		if x1 - x0 < 0.01 or h1 - h0 < 0.01 then
			return
		end
		Build.Part(parent, name, Vector3.new(x1 - x0, h1 - h0, t), frame * CFrame.new((x0 + x1) / 2, (h0 + h1) / 2, 0), look)
	end
	local cursor = 0
	for _, o in openings do
		local y = o.Y or 0
		block(cursor, o.X, 0, height)
		block(o.X, o.X + o.W, 0, y)
		block(o.X, o.X + o.W, y + o.H, height)
		cursor = o.X + o.W
		if o.Window then
			local glass = Build.Part(parent, "WindowGlass", Vector3.new(o.W, o.H, 0.15), frame * CFrame.new(o.X + o.W / 2, y + o.H / 2, 0), L.GLASS)
			glass.Transparency = 0.55
			glass:SetAttribute("Breakable", true)
			Build.Part(parent, "WindowSill", Vector3.new(o.W + 0.4, 0.2, t + 0.3), frame * CFrame.new(o.X + o.W / 2, y - 0.1, 0), L.DARK_WOOD)
			local bar = Build.Part(parent, "WindowFrame", Vector3.new(0.08, o.H, 0.2), frame * CFrame.new(o.X + o.W / 2, y + o.H / 2, 0), L.DARK_WOOD)
			bar:SetAttribute("BulletPassThrough", true)
		elseif o.Door then
			Build.MakeDoor(parent, name .. "Door", frame, o)
		end
	end
	block(cursor, length, 0, height)
	return frame
end

function Build.Win(x: number, w: number?, y: number?, h: number?): Opening
	return { X = x, W = w or 4, Y = y or 3, H = h or 3.2, Window = true }
end
function Build.Door(x: number, locked: boolean?, w: number?): Opening
	return { X = x, W = w or 4, H = 7.5, Door = if locked then "Locked" else "Unlocked" }
end
function Build.CellDoor(x: number, locked: boolean?): Opening
	return { X = x, W = 4, H = 7.5, Door = if locked then "Locked" else "Unlocked", Bars = true }
end
function Build.Gap(x: number, w: number, h: number?): Opening
	return { X = x, W = w, H = h or 7.5 }
end

-- four walls round a rectangle (x0 < x1, z0 < z1). sides = { N = openings, S = ..., W = ..., E = ... },
-- each measured from the west end (N, S) or the north end (W, E).
function Build.Room(parent: Instance, name: string, x0: number, z0: number, x1: number, z1: number, height: number, sides, look, base: number?)
	Build.Wall(parent, name, Vector3.new(x0, 0, z0), Vector3.new(x1, 0, z0), height, sides.N or {}, look, nil, base)
	Build.Wall(parent, name, Vector3.new(x0, 0, z1), Vector3.new(x1, 0, z1), height, sides.S or {}, look, nil, base)
	Build.Wall(parent, name, Vector3.new(x0, 0, z0), Vector3.new(x0, 0, z1), height, sides.W or {}, look, nil, base)
	Build.Wall(parent, name, Vector3.new(x1, 0, z0), Vector3.new(x1, 0, z1), height, sides.E or {}, look, nil, base)
end

function Build.Roof(parent: Instance, x0: number, z0: number, x1: number, z1: number, top: number, look, overhang: number?)
	local o = overhang or 0.5
	return Build.Part(parent, "Roof", Vector3.new(x1 - x0 + 2 * o, 0.8, z1 - z0 + 2 * o), CFrame.new((x0 + x1) / 2, top + 0.4, (z0 + z1) / 2), look or L.ROOF)
end

function Build.Lamp(parent: Instance, position: Vector3, range: number?, brightness: number?, color: Color3?)
	local fixture = Build.Part(parent, "Lamp", Vector3.new(1.2, 0.2, 1.2), CFrame.new(position), { Color3.fromRGB(240, 230, 200), Enum.Material.Neon })
	Build.Ghost(fixture)
	local light = Instance.new("PointLight")
	light.Range = range or 16
	light.Brightness = brightness or 0.8
	light.Color = color or Color3.fromRGB(255, 236, 200)
	light.Shadows = true
	light.Parent = fixture
	return fixture
end

---------------------------------------------------------------------
-- props and cover
---------------------------------------------------------------------
function Build.Crate(parent: Instance, x: number, z: number, s: number?, yaw: number?, y0: number?)
	local size = s or 3
	return Build.Box(parent, "Crate", Vector3.new(size, size, size), x, z, L.WOOD, yaw, y0)
end

function Build.Sandbags(parent: Instance, a: Vector3, b: Vector3, height: number?, base: number?)
	local dir = Vector3.new(b.X - a.X, 0, b.Z - a.Z)
	local h = height or 3.6
	local mid = (a + b) / 2
	return Build.Part(parent, "Sandbags", Vector3.new(dir.Magnitude, h, 2.2),
		CFrame.new(mid.X, (base or Build.LAND) + h / 2, mid.Z) * CFrame.Angles(0, math.atan2(-dir.Z, dir.X), 0), L.SANDBAG)
end

-- a concrete jersey barrier (low hard cover)
function Build.Barrier(parent: Instance, x: number, z: number, yaw: number, y0: number?)
	return Build.Box(parent, "JerseyBarrier", Vector3.new(10, 3.2, 1.8), x, z, L.CONCRETE, yaw, y0)
end

function Build.Car(parent: Instance, x: number, z: number, yaw: number, color: Color3, y0: number?)
	local m = Instance.new("Model")
	m.Name = "Car"
	local base = y0 or Build.LAND
	local frame = CFrame.new(x, base, z) * CFrame.Angles(0, math.rad(yaw), 0)
	local body = { color, Enum.Material.SmoothPlastic }
	Build.Part(m, "Body", Vector3.new(6, 2.6, 12), frame * CFrame.new(0, 2.1, 0), body)
	Build.Part(m, "Cab", Vector3.new(5.6, 2.2, 6.5), frame * CFrame.new(0, 4.5, 0.8), body)
	local glass = Build.Part(m, "Windows", Vector3.new(5.7, 1.7, 6.6), frame * CFrame.new(0, 4.6, 0.8), L.GLASS)
	glass.Transparency = 0.4
	glass.CanQuery = false
	for _, wx in { -2.6, 2.6 } do
		for _, wz in { -3.8, 3.8 } do
			Build.Part(m, "Wheel", Vector3.new(1.2, 2.4, 2.4), frame * CFrame.new(wx, 1.2, wz), L.BLACK, Enum.PartType.Cylinder)
		end
	end
	m.Parent = parent
	return m
end

---------------------------------------------------------------------
-- foliage: sight blockers that bullets pass through (with a little loss)
---------------------------------------------------------------------
local function foliage(p: BasePart): BasePart
	p.CanCollide = false -- you can push into it; it still blocks sight
	p.CanTouch = false
	p:SetAttribute("PenetrationResistance", 0.03)
	p.CastShadow = true
	return p
end
Build.Foliage = foliage

function Build.Bush(parent: Instance, position: Vector3, size: number, look)
	foliage(Build.Part(parent, "Bush", Vector3.new(size, size, size), CFrame.new(position + Vector3.new(0, size * 0.22, 0)), look or L.HEDGE, Enum.PartType.Ball))
end

function Build.Hedge(parent: Instance, x: number, z: number, length: number, yaw: number?, height: number?, y0: number?)
	local p = Build.Box(parent, "Hedge", Vector3.new(length, height or 6, 3), x, z, L.HEDGE, yaw, y0)
	-- hedges are solid (garden walls) but bullets get through
	p:SetAttribute("PenetrationResistance", 0.05)
	return p
end

-- a broad-leaf jungle tree: trunk (hard cover), a crown of overlapping canopies, undergrowth
function Build.JungleTree(parent: Instance, ground: Vector3, s: number, rng: Random)
	local h = (10 + rng:NextNumber() * 8) * s
	local trunk = Build.Part(parent, "Trunk", Vector3.new(h, 1.6 * s, 1.6 * s),
		CFrame.new(ground + Vector3.new(0, h / 2 - 0.5, 0)) * CFrame.Angles(0, rng:NextNumber() * 6, math.pi / 2 + (rng:NextNumber() - 0.5) * 0.12),
		L.BARK, Enum.PartType.Cylinder)
	trunk.CastShadow = true
	local looks = { L.LEAVES, L.LEAVES_DARK, L.LEAVES_LIGHT }
	for i = 1, 3 do
		local r = (8 + rng:NextNumber() * 6) * s
		local off = Vector3.new((rng:NextNumber() - 0.5) * 6 * s, h - 1 + rng:NextNumber() * 3 * s, (rng:NextNumber() - 0.5) * 6 * s)
		foliage(Build.Part(parent, "Canopy", Vector3.new(r, r, r), CFrame.new(ground + off), looks[rng:NextInteger(1, 3)], Enum.PartType.Ball))
		if i == 1 then
			-- a low hanging crown on some trees hides a standing man
			if rng:NextNumber() < 0.5 then
				local low = 6 + rng:NextNumber() * 3
				foliage(Build.Part(parent, "Canopy", Vector3.new(low, low, low),
					CFrame.new(ground + Vector3.new((rng:NextNumber() - 0.5) * 3, 5.5, (rng:NextNumber() - 0.5) * 3)), L.LEAVES_DARK, Enum.PartType.Ball))
			end
		end
	end
	return trunk
end

-- a coconut palm: a leaning, segmented trunk and drooping fronds
function Build.Palm(parent: Instance, ground: Vector3, rng: Random, height: number?)
	local h = height or (16 + rng:NextNumber() * 8)
	local lean = math.rad(4 + rng:NextNumber() * 10)
	local yaw = rng:NextNumber() * math.pi * 2
	local segments = 5
	local segLen = h / segments
	local cf = CFrame.new(ground) * CFrame.Angles(0, yaw, 0)
	for i = 1, segments do
		cf = cf * CFrame.Angles(lean / segments * (i == 1 and 2 or 1), 0, 0)
		local mid = cf * CFrame.new(0, segLen / 2, 0)
		local seg = Build.Part(parent, "PalmTrunk", Vector3.new(segLen + 0.2, 1.3 - i * 0.08, 1.3 - i * 0.08),
			mid * CFrame.Angles(0, 0, math.pi / 2), L.PALM_BARK, Enum.PartType.Cylinder)
		seg.CastShadow = true
		cf = cf * CFrame.new(0, segLen, 0)
	end
	local top = cf.Position
	for i = 1, 8 do
		local a = i / 8 * math.pi * 2 + rng:NextNumber() * 0.3
		local frond = Build.Part(parent, "Frond", Vector3.new(1.6, 0.15, 9),
			CFrame.new(top) * CFrame.Angles(0, a, 0) * CFrame.Angles(math.rad(-18 - rng:NextNumber() * 14), 0, 0) * CFrame.new(0, 0, -4.2), L.FROND)
		Build.Ghost(frond)
		frond.CanQuery = false -- palm fronds are high and thin: they don't hide anyone
	end
	for i = 1, 3 do
		local a = i / 3 * math.pi * 2
		Build.Ghost(Build.Part(parent, "Coconut", Vector3.new(0.8, 0.8, 0.8), CFrame.new(top + Vector3.new(math.cos(a) * 0.6, -0.6, math.sin(a) * 0.6)),
			{ Color3.fromRGB(96, 74, 40), Enum.Material.Wood }, Enum.PartType.Ball))
	end
end

function Build.Rock(parent: Instance, ground: Vector3, s: number, rng: Random)
	local size = Vector3.new(6 + rng:NextNumber() * 4, 3 + rng:NextNumber() * 3, 5 + rng:NextNumber() * 3) * s
	Build.Part(parent, "Rock", size, CFrame.new(ground + Vector3.new(0, size.Y / 2 - 0.6, 0)) * CFrame.Angles(rng:NextNumber() * 0.3, rng:NextNumber() * 6, rng:NextNumber() * 0.3), L.STONE)
end

function Build.Log(parent: Instance, ground: Vector3, rng: Random)
	local length = 10 + rng:NextNumber() * 6
	local p = Build.Part(parent, "FallenLog", Vector3.new(length, 2.2, 2.2), CFrame.new(ground + Vector3.new(0, 1, 0)) * CFrame.Angles(0, rng:NextNumber() * 6, 0),
		L.BARK, Enum.PartType.Cylinder)
	return p
end

---------------------------------------------------------------------
-- core markers
---------------------------------------------------------------------
local function marker(parent: Instance, name: string, position: Vector3, size: Vector3): Part
	local p = Instance.new("Part")
	p.Name = name
	p.Size = size
	p.CFrame = CFrame.new(position)
	p.Anchored = true
	p.Transparency = 1
	p.CanCollide = false
	p.CanQuery = false
	p.CanTouch = false
	p.Parent = parent
	return p
end
Build.Marker = marker

--[[
	Markers you can see and move in Studio while the game isn't running (Build.HideMarkers makes
	them invisible when it starts): a coloured, see-through part with a name label.
]]
Build.MarkerColors = {
	Guard = Color3.fromRGB(220, 50, 40),
	Patrol = Color3.fromRGB(240, 200, 40),
	Watch = Color3.fromRGB(60, 130, 240),
	Loot = Color3.fromRGB(60, 200, 80),
	Objective = Color3.fromRGB(255, 140, 30),
}

local function editLabel(part: BasePart, text: string, color: Color3)
	local gui = Instance.new("BillboardGui")
	gui.Name = "EditLabel"
	gui.Size = UDim2.fromOffset(160, 20)
	gui.StudsOffset = Vector3.new(0, part.Size.Y / 2 + 0.8, 0)
	gui.MaxDistance = 150
	gui.AlwaysOnTop = true -- edit mode only: removed when the game starts
	local t = Instance.new("TextLabel")
	t.Size = UDim2.fromScale(1, 1)
	t.BackgroundTransparency = 1
	t.Font = Enum.Font.GothamBold
	t.TextSize = 12
	t.TextColor3 = color
	t.TextStrokeTransparency = 0.3
	t.Text = text
	t.Parent = gui
	gui.Parent = part
end

local function showMarker(p: BasePart, color: Color3, label: string?, shape: Enum.PartType?)
	p.Transparency = 0.45
	p.Color = color
	p.Material = Enum.Material.SmoothPlastic
	p.CanQuery = true -- clickable in Studio; HideMarkers turns it off for the game
	if shape then
		p.Shape = shape
	end
	if label then
		editLabel(p, label, color)
	end
end
Build.ShowMarker = showMarker

-- a visible marker part (e.g. where Webb is held): tag it and the game finds it
function Build.EditMarker(parent: Instance, name: string, position: Vector3, size: Vector3, color: Color3, label: string?, tag: string?)
	local p = marker(parent, name, position, size)
	showMarker(p, color, label)
	if tag then
		CollectionService:AddTag(p, tag)
	end
	return p
end

-- at game start: every marker invisible and out of the way (and their labels gone)
Build.MarkerTags = { "GuardSpawn", "LootSpot", "ObjectiveSpot", "HostageSpawn" }
function Build.HideMarkers()
	local function hide(p: Instance)
		if p:IsA("BasePart") then
			p.Transparency = 1
			p.CanQuery = false
			p.CanCollide = false
			p.CanTouch = false
		elseif p.Name == "EditLabel" then
			p:Destroy()
		end
	end
	for _, tag in Build.MarkerTags do
		for _, m in CollectionService:GetTagged(tag) do
			hide(m)
			for _, d in m:GetDescendants() do
				hide(d)
			end
		end
	end
end

function Build.Loot(parent: Instance, position: Vector3, tableName: string)
	local p = marker(parent, "LootSpot", position, Vector3.new(0.8, 0.3, 0.8))
	showMarker(p, Build.MarkerColors.Loot)
	p:SetAttribute("Table", tableName)
	CollectionService:AddTag(p, "LootSpot")
	return p
end

-- an EnemyArea box from (x0, z0) to (x1, z1)
function Build.Area(parent: Instance, name: string, x0: number, z0: number, x1: number, z1: number)
	local p = marker(parent, name .. "Area", Vector3.new((x0 + x1) / 2, 20, (z0 + z1) / 2), Vector3.new(math.abs(x1 - x0), 80, math.abs(z1 - z0)))
	p:SetAttribute("AreaName", name)
	CollectionService:AddTag(p, "EnemyArea")
	return p
end

--[[
	def = { Name, Weapon, Role, Vest, Helmet, Sidearm, DefendRadius, Squad, Area,
	        Position (Vector3, feet + 3), Patrol = { Vector3 }, Watch = Vector3? }
]]
function Build.Guard(parent: Instance, def)
	-- a man-sized box where he stands (its centre is where his body spawns), named, with his kit
	local m = marker(parent, def.Name, def.Position, Vector3.new(2, 5, 1.2))
	m.CFrame = CFrame.new(m.Position) -- (rotate it in Studio if you like: they face their Watch point)
	showMarker(m, Build.MarkerColors.Guard, string.format("%s  [%s%s%s]", def.Name, def.Weapon or "?",
		if def.Vest then " vest" else "", if def.Helmet then " helmet" else ""))
	m:SetAttribute("GuardName", def.Name)
	m:SetAttribute("Weapon", def.Weapon)
	m:SetAttribute("Role", def.Role or "Rifleman")
	m:SetAttribute("Vest", def.Vest)
	m:SetAttribute("Helmet", def.Helmet)
	m:SetAttribute("Sidearm", def.Sidearm)
	m:SetAttribute("DefendRadius", def.DefendRadius)
	m:SetAttribute("Squad", def.Squad)
	m:SetAttribute("Area", def.Area)
	for i, point in def.Patrol or { def.Position } do
		local pt = marker(m, "Patrol" .. i, point, Vector3.new(1.2, 1.2, 1.2))
		showMarker(pt, Build.MarkerColors.Patrol, if def.Patrol and #def.Patrol > 1 then def.Name .. " " .. i else nil, Enum.PartType.Ball)
	end
	if def.Watch then
		local w = marker(m, "Watch", def.Watch, Vector3.new(1.2, 1.2, 1.2))
		showMarker(w, Build.MarkerColors.Watch, def.Name .. " watches", Enum.PartType.Ball)
	end
	CollectionService:AddTag(m, "GuardSpawn")
	return m
end

function Build.TagDoors()
	for _, d in Build.Doors do
		if d.Parent then
			CollectionService:AddTag(d, "Door")
		end
	end
	table.clear(Build.Doors)
end

---------------------------------------------------------------------
-- ground height (terrain or parts) under a point; nil over water
---------------------------------------------------------------------
local groundParams = RaycastParams.new()
groundParams.FilterType = Enum.RaycastFilterType.Include
groundParams.IgnoreWater = true
function Build.TerrainY(x: number, z: number): number?
	groundParams.FilterDescendantsInstances = { workspace.Terrain }
	local hit = workspace:Raycast(Vector3.new(x, 120, z), Vector3.new(0, -200, 0), groundParams)
	if hit and hit.Position.Y > Build.SEA + 0.5 then
		return hit.Position.Y
	end
	return nil
end

return Build
