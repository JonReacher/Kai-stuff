--[[
	TestHouse (Script, lives inside CombatServer so Rojo syncs it with no project changes)
	Builds a small two-room brick house on the test range at runtime:
	  * glass windows on every wall (Breakable) and one interior window
	  * a locked front door: shoot the lock to open it, then G to open / close
	  * a wooden table and crates inside for cover
	Delete this script when you build your own maps (any part with Breakable = true and any
	door model set up the same way will work - see CombatServer/WorldInteract).
]]

local WorldInteract = require(game:GetService("ServerScriptService"):WaitForChild("CombatServer"):WaitForChild("WorldInteract"))

local ORIGIN = Vector3.new(70, 0, -40) -- front-left corner (front wall faces the spawn)
local WIDTH, DEPTH, HEIGHT, THICK = 22, 18, 9, 0.8

local BRICK = { Color3.fromRGB(150, 88, 68), Enum.Material.Brick }
local PLASTER = { Color3.fromRGB(222, 216, 200), Enum.Material.SmoothPlastic }
local WOOD = { Color3.fromRGB(120, 85, 55), Enum.Material.WoodPlanks }
local DARK_WOOD = { Color3.fromRGB(90, 62, 40), Enum.Material.Wood }
local GLASS = { Color3.fromRGB(175, 205, 225), Enum.Material.Glass }
local METAL = { Color3.fromRGB(150, 150, 155), Enum.Material.Metal }
local CONCRETE = { Color3.fromRGB(110, 110, 112), Enum.Material.Concrete }

local house = Instance.new("Model")
house.Name = "TestHouse"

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
	p.Parent = parent or house
	return p
end

type Opening = { X: number, Y: number, W: number, H: number, Window: boolean }

--[[
	A wall running along its local X from 0 to `length`, standing on y = 0, centred on its
	thickness. `frame` is the wall's start corner. Openings are cut out; windows get glass.
]]
local function wall(name: string, frame: CFrame, length: number, openings: { Opening }, look)
	table.sort(openings, function(a, b)
		return a.X < b.X
	end)
	local function block(x0: number, x1: number, y0: number, y1: number)
		if x1 - x0 < 0.01 or y1 - y0 < 0.01 then
			return
		end
		part(name, Vector3.new(x1 - x0, y1 - y0, THICK), frame * CFrame.new((x0 + x1) / 2, (y0 + y1) / 2, 0), look)
	end
	local cursor = 0
	for _, o in openings do
		block(cursor, o.X, 0, HEIGHT)
		block(o.X, o.X + o.W, 0, o.Y)
		block(o.X, o.X + o.W, o.Y + o.H, HEIGHT)
		cursor = o.X + o.W
		if o.Window then
			local glass = part("WindowGlass", Vector3.new(o.W, o.H, 0.15), frame * CFrame.new(o.X + o.W / 2, o.Y + o.H / 2, 0), GLASS)
			glass.Transparency = 0.55
			glass:SetAttribute("Breakable", true)
			part("WindowSill", Vector3.new(o.W + 0.4, 0.2, THICK + 0.3), frame * CFrame.new(o.X + o.W / 2, o.Y - 0.1, 0), DARK_WOOD)
			-- muntins (the cross bars) make it read as a window; they are thin so bullets pass
			local bar = part("WindowFrame", Vector3.new(o.W, 0.08, 0.2), frame * CFrame.new(o.X + o.W / 2, o.Y + o.H / 2, 0), DARK_WOOD)
			bar:SetAttribute("BulletPassThrough", true)
			local bar2 = part("WindowFrame", Vector3.new(0.08, o.H, 0.2), frame * CFrame.new(o.X + o.W / 2, o.Y + o.H / 2, 0), DARK_WOOD)
			bar2:SetAttribute("BulletPassThrough", true)
		end
	end
	block(cursor, length, 0, HEIGHT)
end

local function win(x: number, w: number?): Opening
	return { X = x, Y = 3, W = w or 4, H = 3.4, Window = true }
end

-- frames for each wall (local X runs along the wall)
local front = CFrame.new(ORIGIN)
local back = CFrame.new(ORIGIN + Vector3.new(0, 0, -DEPTH))
local left = CFrame.new(ORIGIN) * CFrame.Angles(0, math.pi / 2, 0) -- runs toward -Z
local right = CFrame.new(ORIGIN + Vector3.new(WIDTH, 0, 0)) * CFrame.Angles(0, math.pi / 2, 0)
local middle = CFrame.new(ORIGIN + Vector3.new(0, 0, -DEPTH / 2))

wall("FrontWall", front, WIDTH, { win(2), { X = 9, Y = 0, W = 4, H = 7.5, Window = false }, win(16) }, BRICK)
wall("BackWall", back, WIDTH, { win(4), win(14) }, BRICK)
wall("LeftWall", left, DEPTH, { win(7) }, BRICK)
wall("RightWall", right, DEPTH, { win(3), win(11) }, BRICK)
wall("InteriorWall", middle, WIDTH, { { X = 4, Y = 0, W = 3.5, H = 7.5, Window = false }, win(15, 3) }, PLASTER)

-- floor and roof
local centre = ORIGIN + Vector3.new(WIDTH / 2, 0, -DEPTH / 2)
part("Floor", Vector3.new(WIDTH, 0.2, DEPTH), CFrame.new(centre + Vector3.new(0, 0.1, 0)), WOOD)
part("Roof", Vector3.new(WIDTH + 1, 0.6, DEPTH + 1), CFrame.new(centre + Vector3.new(0, HEIGHT + 0.3, 0)), CONCRETE)
part("Step", Vector3.new(5, 0.3, 1.5), CFrame.new(ORIGIN + Vector3.new(11, 0.15, 1)), CONCRETE)

-- front door (opening at x 9..13)
local door = Instance.new("Model")
door.Name = "FrontDoor"
door:SetAttribute("IsDoor", true)
local hingePos = ORIGIN + Vector3.new(9.05, 0, 0)
door:SetAttribute("HingeCFrame", CFrame.new(hingePos))
local panelSize = Vector3.new(3.9, 7.45, 0.35)
local panelCF = CFrame.new(hingePos + Vector3.new(panelSize.X / 2, panelSize.Y / 2, 0))
part("Panel", panelSize, panelCF, WOOD, door)
for i = -1, 1, 2 do
	-- raised panels on both faces
	part("Trim", Vector3.new(2.8, 2.6, 0.05), panelCF * CFrame.new(0, 1.6, i * 0.2), DARK_WOOD, door)
	part("Trim", Vector3.new(2.8, 2.6, 0.05), panelCF * CFrame.new(0, -1.6, i * 0.2), DARK_WOOD, door)
	local knob = part("Knob", Vector3.new(0.2, 0.25, 0.25), panelCF * CFrame.new(1.45, -0.15, i * 0.3) * CFrame.Angles(0, math.pi / 2, 0), METAL, door, Enum.PartType.Cylinder)
	knob.CanQuery = false
end
-- the lock: a deadbolt body going through the door, above the knob
local lock = part("Lock", Vector3.new(0.4, 0.45, 0.75), panelCF * CFrame.new(1.45, 0.55, 0), METAL, door)
lock:SetAttribute("DoorLock", true)
part("LockFace", Vector3.new(0.3, 0.3, 0.05), panelCF * CFrame.new(1.45, 0.55, 0.39), { Color3.fromRGB(190, 160, 80), Enum.Material.Metal }, door).CanQuery = false
door.Parent = house

-- furniture for cover
part("TableTop", Vector3.new(4, 0.25, 2.4), CFrame.new(ORIGIN + Vector3.new(16, 2.6, -4.5)), DARK_WOOD)
for _, o in { Vector3.new(-1.8, 0, -1), Vector3.new(1.8, 0, -1), Vector3.new(-1.8, 0, 1), Vector3.new(1.8, 0, 1) } do
	part("TableLeg", Vector3.new(0.25, 2.5, 0.25), CFrame.new(ORIGIN + Vector3.new(16, 1.3, -4.5) + o), DARK_WOOD)
end
local crate = part("Crate", Vector3.new(3, 3, 3), CFrame.new(ORIGIN + Vector3.new(4, 1.5, -14)), { Color3.fromRGB(140, 105, 65), Enum.Material.Wood })
crate:SetAttribute("Flammable", true)

house.Parent = workspace
WorldInteract.RegisterDoor(door)
