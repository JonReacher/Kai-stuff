--[[
	Treadstone / Boat  (ModuleScript)
	The cartel's prisoner transport: you start locked in its brig while it idles off the island,
	bow pointing out to sea.

	Layout (boat-local studs: x starboard, z aft, the bow is -z; deck at y 6, water at 0):
	  FOREDECK   z -40..-12   crates, a winch; the bow rail has a gap at the tip (step off onto a pier)
	  CABIN      z -12..10    captain's cabin (fore, the EVIDENCE LOCKER with your gear) and the mess (aft)
	  WHEELHOUSE on the cabin roof (y 16), up the stairs on the aft deck: the HELM
	  AFT DECK   z 10..26     cargo crates
	  BRIG       z 26..38     two cells; yours is the port one (its door: hold G to pick the lock)
	Crew (core GuardSpawn markers, squad "Boat"): Brig Guard, Deckhand, Cook, Captain.

	  Boat.Build()             builds it (Map/Bake runs this in edit mode, so it's saved in the place)
	  Boat.Init()              at server start: takes the saved boat (or builds one) and wires it up
	  Boat.Reset()             back to the start, cell locked
	  Boat.SetHelm(on)         the helm seat on / off (on all the time in Treadstone)
	  Boat.Contains(pos)       on board?   Boat.InCell(pos)   inside your cell?
	  Boat.CellSpawn()         where a prisoner stands, right now
	  Boat.Locker              the evidence locker part (the mission hooks the click)
	  Boat.Seat, Boat.CF()

	Sailing: the boat is anchored geometry moved by the server from the helm seat's throttle and
	steer (W/S, A/D or the left stick). Everything loose on board (you, bodies, dropped guns, the
	freed prisoner) is carried along: the deck reports the boat's velocity (see carryLoose). It stops at anything solid ahead (the pier, rocks)
	and in water too shallow for its 3-stud draught.
]]

local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")
local TweenService = game:GetService("TweenService")

local GunSystem = ReplicatedStorage:WaitForChild("GunSystem")
local Config = require(GunSystem:WaitForChild("Config"))
local Sounds = require(GunSystem:WaitForChild("Sounds"))
local CollectionService = game:GetService("CollectionService")

local Map = script.Parent:WaitForChild("Map")
local Build = require(Map:WaitForChild("Build"))
local Layout = require(Map:WaitForChild("Layout"))

local L = Build.Look
local V = Vector3.new

local Boat = {}

local START: CFrame = Layout.BoatStart
local DECK = 6
local ROOF = 16 -- cabin roof / wheelhouse floor

local MAX_SPEED = 40 -- studs/s ahead
local MAX_REVERSE = 10
local ACCEL = 9
local BRAKE = 16
local TURN_RATE = math.rad(32) -- per second at speed (about a 70-stud turning circle at full speed)

Boat.CrewNames = { "Brig Guard", "Deckhand", "Cook", "Captain" }

local model: Model
local origin: Part
local seat: VehicleSeat
local speed = 0
local helmOn = false
local boatParts: { BasePart } = {} -- every solid part of the boat (given the boat's velocity while it moves)
local moving = false
local testDrive: { number }? = nil -- Studio tests: { throttle, steer } in place of the seat's

-- cell (local)
local CELL_MIN, CELL_MAX = V(-9, DECK - 1, 26), V(-1, DECK + 9, 38)
local BOAT_HALF = V(13, 12, 44)
local BOAT_CENTRE = V(0, 10, -1)

---------------------------------------------------------------------
-- building (everything at the start pose; START * local)
---------------------------------------------------------------------
local function W(p: Vector3): Vector3
	return START:PointToWorldSpace(p)
end

local function P(name: string, size: Vector3, localCF: CFrame, look, shape: Enum.PartType?): Part
	return Build.Part(model, name, size, START * localCF, look, shape)
end

local function at(x: number, y: number, z: number): CFrame
	return CFrame.new(x, y, z)
end

-- a wall between two local points (x, z) using the island kit (its glass is made unbreakable:
-- broken glass leaves shards in the world, which a moving boat would leave behind)
local function wall(name: string, a: Vector3, b: Vector3, height: number, openings, look, base: number)
	local before = #model:GetChildren()
	Build.Wall(model, name, W(a), W(b), height, openings, look, 0.6, START.Y + base)
	for i, child in model:GetChildren() do
		if i > before and child:IsA("BasePart") and child:GetAttribute("Breakable") then
			child:SetAttribute("Breakable", nil)
		end
	end
end

-- the cell door (not a core Door: core doors hinge on a fixed point in the world, and this one sails)
local gate = {
	Parts = {} :: { { Part: BasePart, Offset: CFrame } },
	Hinge = at(-7, DECK, 26), -- local
	Angle = Instance.new("NumberValue"),
	Locked = true,
	Open = false,
	Prompt = nil :: ProximityPrompt?,
	Lock = nil :: BasePart?,
}

local function placeGate()
	local hinge = origin.CFrame * gate.Hinge * CFrame.Angles(0, math.rad(gate.Angle.Value), 0)
	for _, g in gate.Parts do
		g.Part.CFrame = hinge * g.Offset
	end
end

local function updateGatePrompt()
	local prompt = gate.Prompt
	if not prompt then
		return
	end
	if gate.Locked then
		prompt.ActionText = "Pick lock"
		prompt.HoldDuration = math.max(1, Config.World.LockpickTime or 5)
	else
		prompt.ActionText = if gate.Open then "Close" else "Open"
		prompt.HoldDuration = 0
	end
end

local function swingGate(open: boolean)
	gate.Open = open
	TweenService:Create(gate.Angle, TweenInfo.new(0.6, Enum.EasingStyle.Quad, Enum.EasingDirection.Out), { Value = if open then 100 else 0 }):Play()
	updateGatePrompt()
end

local function buildGate()
	local folder = Instance.new("Model")
	folder.Name = "CellGate"
	folder.Parent = model
	local hingeWorld = START * gate.Hinge
	local function add(name: string, size: Vector3, offset: CFrame, look, invisible: boolean?)
		local p = Build.Part(folder, name, size, hingeWorld * offset, look)
		if invisible then
			p.Transparency = 1
		end
		return p
	end
	-- the collider (invisible: sight and bullets go between the bars)
	local panel = add("GatePanel", V(3.9, 7.4, 0.25), at(2, 3.75, 0), L.METAL, true)
	panel.CanQuery = false
	for i = 0, 6 do
		add("GateBar", V(0.16, 7.4, 0.16), at(0.25 + i * 0.58, 3.75, 0), L.METAL).CanQuery = false
	end
	for _, y in { 0.3, 3.75, 7.2 } do
		add("GateRail", V(3.9, 0.2, 0.2), at(2, y, 0), L.METAL).CanQuery = false
	end
	add("GateLock", V(0.6, 0.8, 0.6), at(3.5, 3.9, 0), L.STEEL)
end

-- runtime: the cell door's prompt (hold G to pick, G to open / close) and its swing
local function wireGate()
	local folder = model:FindFirstChild("CellGate")
	if not folder then
		warn("[Boat] no CellGate in the boat")
		return
	end
	local hingeWorld = origin.CFrame * gate.Hinge -- the door is closed in the saved boat
	for _, p in folder:GetDescendants() do
		if p:IsA("BasePart") then
			table.insert(gate.Parts, { Part = p, Offset = hingeWorld:Inverse() * p.CFrame })
		end
	end
	local lock = folder:FindFirstChild("GateLock") :: BasePart
	gate.Lock = lock
	local prompt = Instance.new("ProximityPrompt")
	prompt.Name = "CellPrompt"
	prompt.ObjectText = "Cell door"
	prompt.KeyboardKeyCode = Enum.KeyCode.G
	prompt.GamepadKeyCode = Config.Input.Prompts.Door
	prompt.MaxActivationDistance = 6
	prompt.RequiresLineOfSight = false
	prompt.Parent = lock
	gate.Prompt = prompt
	prompt.Triggered:Connect(function(player: Player)
		if gate.Locked then
			gate.Locked = false
			Sounds.Play("DoorLocked", lock) -- the click of the last pin
			updateGatePrompt()
			return
		end
		Sounds.Play("DoorOpen", lock)
		local Hooks = require(game:GetService("ServerScriptService"):WaitForChild("CombatServer"):WaitForChild("Hooks"))
		Hooks.Fire("Noise", lock.Position, Config.Stealth.Noise.Door, player.Character)
		swingGate(not gate.Open)
	end)
	gate.Angle.Changed:Connect(placeGate)
	updateGatePrompt()
end

local function railing(name: string, a: Vector3, b: Vector3, height: number, base: number, look)
	local mid = (a + b) / 2
	local dir = b - a
	P(name, V(dir.Magnitude, height, 0.5), CFrame.new(mid.X, base + height / 2, mid.Z) * CFrame.Angles(0, math.atan2(-dir.Z, dir.X), 0), look)
end

-- Builds the boat (and its crew markers and the brig spawn) at Layout.BoatStart. Run once by
-- Map/Bake in Studio's edit mode, so the boat is saved in the place and can be edited by hand;
-- Boat.Init builds it at runtime only if the place has none.
function Boat.Build()
	START = Layout.BoatStart
	model = Instance.new("Model")
	model.Name = "Boat"
	origin = Instance.new("Part")
	origin.Name = "Origin"
	origin.Size = V(1, 1, 1)
	origin.CFrame = START
	origin.Anchored = true
	origin.Transparency = 1
	origin.CanCollide = false
	origin.CanQuery = false
	origin.CanTouch = false
	origin.Parent = model
	model.PrimaryPart = origin

	local HULL = { Color3.fromRGB(38, 54, 72), Enum.Material.Metal }
	local HULL_RED = { Color3.fromRGB(130, 40, 34), Enum.Material.Metal }
	local DECKING = { Color3.fromRGB(120, 104, 84), Enum.Material.WoodPlanks }
	local PAINT = { Color3.fromRGB(222, 222, 214), Enum.Material.Metal }

	-- hull: a long box and a diamond bow; red below the waterline
	P("Hull", V(24, 7, 68), at(0, 0.5, 6), HULL)
	P("HullBow", V(17, 7, 17), at(0, 0.5, -28) * CFrame.Angles(0, math.rad(45), 0), HULL)
	P("Keel", V(18, 2, 66), at(0, -3.5, 6), HULL_RED)
	P("Deck", V(24, 2, 68), at(0, 5, 6), DECKING)
	P("DeckBow", V(17, 2, 17), at(0, 5, -28) * CFrame.Angles(0, math.rad(45), 0), DECKING)
	Build.Ghost(P("BootStripe", V(24.3, 0.6, 68.3), at(0, 1.2, 6), { Color3.fromRGB(230, 230, 230), Enum.Material.SmoothPlastic }))

	-- bulwarks (3 high: crouch behind them), a gap at the bow tip
	railing("Bulwark", V(-11.75, 0, -28), V(-11.75, 0, 40), 3, DECK, HULL)
	railing("Bulwark", V(11.75, 0, -28), V(11.75, 0, 40), 3, DECK, HULL)
	railing("Bulwark", V(-12, 0, 39.75), V(12, 0, 39.75), 3, DECK, HULL)
	railing("Bulwark", V(12, 0, -28), V(2.5, 0, -37.5), 3, DECK, HULL)
	railing("Bulwark", V(-12, 0, -28), V(-2.5, 0, -37.5), 3, DECK, HULL)

	-- CABIN x -7.5..7.5, z -12..10 (9 tall): captain's cabin fore, mess aft
	wall("Cabin", V(-7.5, 0, 10), V(7.5, 0, 10), 9, { Build.Gap(5.5, 4) }, PAINT, DECK) -- aft
	wall("Cabin", V(-7.5, 0, -12), V(7.5, 0, -12), 9, { Build.Win(1, 3), Build.Gap(5.5, 4), Build.Win(11, 3) }, PAINT, DECK) -- fore
	wall("Cabin", V(-7.5, 0, -12), V(-7.5, 0, 10), 9, { Build.Win(3, 3), Build.Win(15, 3) }, PAINT, DECK)
	wall("Cabin", V(7.5, 0, -12), V(7.5, 0, 10), 9, { Build.Win(3, 3), Build.Win(15, 3) }, PAINT, DECK)
	wall("CabinInner", V(-7.5, 0, -1), V(7.5, 0, -1), 9, { Build.Gap(9, 3.5) }, { Color3.fromRGB(190, 180, 160), Enum.Material.WoodPlanks }, DECK)
	P("CabinRoof", V(15.6, 1, 22.6), at(0, ROOF - 0.5, -1), PAINT)
	-- roof rails (the stairs come up on the starboard side, aft)
	railing("RoofRail", V(-7.6, 0, -12), V(-7.6, 0, 10), 3, ROOF, PAINT)
	railing("RoofRail", V(7.6, 0, -12), V(7.6, 0, 10), 3, ROOF, PAINT)
	railing("RoofRail", V(-7.6, 0, 10.1), V(2.6, 0, 10.1), 3, ROOF, PAINT)
	railing("RoofRail", V(-7.6, 0, -12.1), V(7.6, 0, -12.1), 3, ROOF, PAINT)
	-- stairs: up from the aft deck (starboard) to the roof
	local stairLow, stairHigh = W(V(5, DECK, 25.5)), W(V(5, ROOF, 10.4))
	local stairs = Build.Ramp(model, "Stairs", stairLow, stairHigh, 4, DECKING)
	local _ = stairs

	-- WHEELHOUSE x -5..5, z -11..-2 on the roof: big windows, the helm
	wall("Wheelhouse", V(-5, 0, -11), V(5, 0, -11), 7, { Build.Win(1, 8, 1.6, 3.6) }, PAINT, ROOF)
	wall("Wheelhouse", V(-5, 0, -11), V(-5, 0, -2), 7, { Build.Win(1.5, 6, 1.6, 3.6) }, PAINT, ROOF)
	wall("Wheelhouse", V(5, 0, -11), V(5, 0, -2), 7, { Build.Win(1.5, 6, 1.6, 3.6) }, PAINT, ROOF)
	wall("Wheelhouse", V(-5, 0, -2), V(5, 0, -2), 7, { Build.Win(1, 3, 1.6, 3), Build.Gap(6, 3, 6.5) }, PAINT, ROOF)
	P("WheelhouseRoof", V(10.8, 0.6, 9.8), at(0, ROOF + 7.3, -6.5), PAINT)
	P("Console", V(7, 3, 1.4), at(0, ROOF + 1.5, -10), { Color3.fromRGB(50, 54, 58), Enum.Material.Metal })
	P("Wheel", V(0.3, 2.2, 2.2), at(0, ROOF + 3.4, -9.1) * CFrame.Angles(0, math.pi / 2, 0), L.DARK_WOOD, Enum.PartType.Cylinder).CanCollide = false
	P("Mast", V(0.5, 8, 0.5), at(0, ROOF + 11, -5), PAINT)
	Build.Ghost(P("MastLight", V(0.6, 0.6, 0.6), at(0, ROOF + 15.2, -5), { Color3.fromRGB(255, 240, 210), Enum.Material.Neon }))
	seat = Instance.new("VehicleSeat")
	seat.Name = "Helm"
	seat.Size = V(2, 1, 2)
	seat.CFrame = START * at(0, ROOF + 0.5, -7.6)
	seat.Anchored = true
	seat.Color = Color3.fromRGB(40, 40, 42)
	seat.Material = Enum.Material.Fabric
	seat.HeadsUpDisplay = false
	seat.Parent = model

	-- captain's cabin: the evidence locker, a desk, a bunk
	local locker = P("EvidenceLocker", V(3, 6.5, 1.6), at(-5.4, DECK + 3.25, -10.8), { Color3.fromRGB(120, 126, 120), Enum.Material.Metal })
	P("LockerDoorLine", V(0.08, 6.3, 0.05), at(-5.4, DECK + 3.25, -9.98), L.BLACK).CanQuery = false
	P("Desk", V(4, 2.6, 2), at(4, DECK + 1.3, -10.6), L.DARK_WOOD)
	P("Bunk", V(2.6, 1.6, 6), at(6, DECK + 0.8, -5), L.FABRIC)
	-- mess: a table and benches
	P("MessTable", V(6, 2.6, 3), at(0, DECK + 1.3, 5), L.DARK_WOOD)
	P("Bench", V(6, 1.4, 1.2), at(0, DECK + 0.7, 2.6), L.DARK_WOOD)
	P("Bench", V(6, 1.4, 1.2), at(0, DECK + 0.7, 7.4), L.DARK_WOOD)
	P("Galley", V(1.6, 3.2, 6), at(-6.5, DECK + 1.6, 5), L.STEEL)

	-- BRIG x -9..9, z 26..38: steel sides and back, barred fronts, a divider
	local BRIG = { Color3.fromRGB(88, 92, 96), Enum.Material.DiamondPlate }
	railing("BrigWall", V(-9, 0, 38), V(9, 0, 38), 8, DECK, BRIG)
	railing("BrigWall", V(-9, 0, 26), V(-9, 0, 38), 8, DECK, BRIG)
	railing("BrigWall", V(9, 0, 26), V(9, 0, 38), 8, DECK, BRIG)
	railing("BrigWall", V(0, 0, 26), V(0, 0, 38), 8, DECK, BRIG)
	P("BrigRoof", V(18.6, 0.6, 12.6), at(0, DECK + 8.3, 32), BRIG)
	-- barred fronts at z 26: port cell x -9..0 (its door x -7..-3), starboard cell x 0..9 (door shut for good)
	local function bars(x0: number, x1: number)
		local screen = P("BarScreen", V(x1 - x0, 8, 0.25), at((x0 + x1) / 2, DECK + 4, 26), L.METAL)
		screen.Transparency = 1
		screen.CanQuery = false -- sight and bullets pass between the bars
		local n = math.max(1, math.floor((x1 - x0) / 0.6))
		for i = 0, n do
			P("Bar", V(0.16, 8, 0.16), at(x0 + i * (x1 - x0) / n, DECK + 4, 26), L.METAL).CanQuery = false
		end
		P("BarRail", V(x1 - x0, 0.22, 0.22), at((x0 + x1) / 2, DECK + 7.8, 26), L.METAL).CanQuery = false
	end
	bars(-9, -7)
	bars(-3, 0)
	bars(0, 9)
	P("GateFrame", V(4.2, 0.4, 0.4), at(-5, DECK + 7.6, 26), L.METAL).CanQuery = false
	buildGate()
	P("CellBench", V(6, 1.6, 2), at(-5, DECK + 0.8, 36.6), L.STEEL)
	P("CellBench", V(6, 1.6, 2), at(5, DECK + 0.8, 36.6), L.STEEL)
	Build.Ghost(P("Bucket", V(1.2, 1.2, 1.2), at(-8, DECK + 0.6, 28), L.RUST, Enum.PartType.Cylinder))
	local brigLamp = Build.Lamp(model, W(V(-5, DECK + 7.9, 32)), 12, 0.6, Color3.fromRGB(255, 220, 170))
	brigLamp.CFrame = START * at(-5, DECK + 7.9, 32)

	-- cargo on the aft deck and the foredeck (cover)
	P("Crate", V(3.5, 3.5, 3.5), at(-6, DECK + 1.75, 14) * CFrame.Angles(0, 0.2, 0), L.WOOD)
	P("Crate", V(3, 3, 3), at(-2.5, DECK + 1.5, 15), L.WOOD)
	P("Crate", V(3, 3, 3), at(-8, DECK + 1.5, 21), L.WOOD)
	P("Crate", V(2.6, 2.6, 2.6), at(9.6, DECK + 1.3, 22), L.WOOD)
	P("Crate", V(3.5, 3.5, 3.5), at(-6, DECK + 1.75, -20), L.WOOD)
	P("Crate", V(3, 3, 3), at(5, DECK + 1.5, -24) * CFrame.Angles(0, -0.3, 0), L.WOOD)
	P("Winch", V(3, 2.4, 2.5), at(-3, DECK + 1.2, -33), L.STEEL)
	P("RopeCoil", V(0.8, 3, 3), at(4, DECK + 0.4, -17) * CFrame.Angles(0, 0, math.pi / 2), { Color3.fromRGB(170, 150, 110), Enum.Material.Fabric }, Enum.PartType.Cylinder)
	for _, z in { -24, 0, 24 } do
		local lamp = Build.Lamp(model, W(V(0, DECK + 7, z)), 26, 0.8)
		lamp.CFrame = START * at(if z == 0 then 0 else 0, if z == 0 then DECK + 8.6 else DECK + 7, z)
	end

	-- the exfil zone (core Extraction: carry the CIA case on board): the whole deck
	local zone = P("ExfilZone", V(22, 16, 74), at(0, DECK + 8, 0), L.WHITE)
	Build.Ghost(zone)
	zone.Transparency = 1
	CollectionService:AddTag(zone, "ExfilZone")

	model.Parent = workspace

	-- the crew: core GuardSpawn markers at the start pose (they don't sail: on a reset the boat
	-- is back here before anyone respawns)
	local crew = Build.Folder("BoatCrew", workspace)
	local box0, box1 = W(V(-14, 0, -44)), W(V(14, 0, 42))
	Build.Area(crew, "Boat", math.min(box0.X, box1.X), math.min(box0.Z, box1.Z), math.max(box0.X, box1.X), math.max(box0.Z, box1.Z))
	local function c(x: number, y: number, z: number): Vector3
		return W(V(x, y + 3, z))
	end
	local defs = {
		{ Name = "Brig Guard", Weapon = "Glock", Role = "Rifleman", Position = c(-4.5, DECK, 23.5),
			Patrol = { c(-4.5, DECK, 23.5), c(1.5, DECK, 23.5), c(0, DECK, 18) } },
		{ Name = "Deckhand", Weapon = "M4", Role = "Flanker", Position = c(0, DECK, -15),
			Patrol = { c(0, DECK, -15), c(-5, DECK, -27), c(2, DECK, -36), c(6.5, DECK, -29) } },
		{ Name = "Cook", Weapon = "Glock", Role = "Rifleman", Position = c(-4.5, DECK, 1.6),
			Patrol = { c(-4.5, DECK, 1.6), c(4.5, DECK, 1.6), c(0, DECK, 8.6) } },
		{ Name = "Captain", Weapon = "Glock", Vest = 100, Role = "Anchor", DefendRadius = 3, Position = c(-3, ROOF, -4.5),
			Watch = c(0, ROOF, -30) },
	}
	for _, def in defs do
		def.Squad = "Boat"
		def.Area = "Boat"
		Build.Guard(crew, def)
	end

	-- where you respawn: the cell, at the start pose
	local spawn = Instance.new("SpawnLocation")
	spawn.Name = "BrigSpawn"
	spawn.Size = V(3, 0.2, 3)
	spawn.CFrame = START * at(-5, DECK + 0.1, 30) * CFrame.Angles(0, math.pi, 0)
	spawn.Anchored = true
	spawn.Transparency = 1
	spawn.CanCollide = false
	spawn.CanQuery = false
	spawn.CanTouch = false
	spawn.Neutral = true
	spawn.Duration = 0
	spawn.Parent = workspace
	return model
end

-- Runtime: take the boat saved in the place (or build one), wire up the cell door, the helm and
-- sailing. The boat's start is wherever its Origin part is in the saved place.
function Boat.Init()
	local saved = workspace:FindFirstChild("Boat")
	if saved and saved:IsA("Model") and saved:FindFirstChild("Origin") then
		model = saved
	else
		Boat.Build()
	end
	origin = model:FindFirstChild("Origin") :: Part
	model.PrimaryPart = origin
	START = origin.CFrame
	seat = model:FindFirstChild("Helm") :: VehicleSeat
	seat.HeadsUpDisplay = false
	Boat.Seat = seat
	Boat.Locker = model:FindFirstChild("EvidenceLocker") :: BasePart
	wireGate()
	for _, d in model:GetDescendants() do
		if d:IsA("BasePart") and d ~= origin and d.CanCollide then
			table.insert(boatParts, d)
		end
	end
	Boat.SetHelm(true) -- the helm always works: take her whenever you get there
	RunService.Heartbeat:Connect(Boat.Step)
end

---------------------------------------------------------------------
-- queries
---------------------------------------------------------------------
function Boat.CF(): CFrame
	return origin.CFrame
end

function Boat.Contains(position: Vector3): boolean
	local rel = origin.CFrame:PointToObjectSpace(position) - BOAT_CENTRE
	return math.abs(rel.X) <= BOAT_HALF.X and math.abs(rel.Y) <= BOAT_HALF.Y and math.abs(rel.Z) <= BOAT_HALF.Z
end

function Boat.InCell(position: Vector3): boolean
	local rel = origin.CFrame:PointToObjectSpace(position)
	return rel.X >= CELL_MIN.X and rel.X <= CELL_MAX.X and rel.Y >= CELL_MIN.Y and rel.Y <= CELL_MAX.Y
		and rel.Z >= CELL_MIN.Z and rel.Z <= CELL_MAX.Z
end

function Boat.CellSpawn(): CFrame
	return origin.CFrame * at(-5, DECK + 3, 31) * CFrame.Angles(0, math.pi, 0) -- facing the bars
end

-- somewhere on the aft deck for a passenger (the freed prisoner)
function Boat.DeckPoint(): CFrame
	return origin.CFrame * at(-3, DECK + 3, 20)
end

function Boat.Speed(): number
	return speed
end

function Boat.SetHelm(on: boolean)
	helmOn = on
	seat.Disabled = not on
end

function Boat.Driver(): Player?
	local humanoid = seat.Occupant
	return humanoid and Players:GetPlayerFromCharacter(humanoid.Parent)
end

---------------------------------------------------------------------
-- moving
---------------------------------------------------------------------
local overlap = OverlapParams.new()
overlap.FilterType = Enum.RaycastFilterType.Exclude
local rayParams = RaycastParams.new()
rayParams.FilterType = Enum.RaycastFilterType.Exclude
rayParams.IgnoreWater = true

local function excludeList(): { Instance }
	local list: { Instance } = { model }
	for _, p in Players:GetPlayers() do
		if p.Character then
			table.insert(list, p.Character)
		end
	end
	for _, name in { "Enemies", "DroppedWeapons", "Dummies", "BreakFX" } do
		local f = workspace:FindFirstChild(name)
		if f then
			table.insert(list, f)
		end
	end
	return list
end

-- would the boat at `cf`, moving `dir` (+1 ahead, -1 astern) by `step`, hit anything or run aground?
local function blocked(cf: CFrame, dir: number, step: number): boolean
	rayParams.FilterDescendantsInstances = excludeList()
	local fwd = cf.LookVector * dir
	local probes = if dir > 0 then { V(0, 2, -41), V(-8, 2, -32), V(8, 2, -32), V(-11, 2, -20), V(11, 2, -20) }
		else { V(-11, 2, 40.5), V(11, 2, 40.5), V(0, 2, 40.5) }
	local reach = step + 3
	for _, p in probes do
		local from = cf:PointToWorldSpace(p)
		if workspace:Raycast(from, fwd * reach, rayParams) then
			return true
		end
	end
	-- depth (and anything low ahead, like a pier deck) just past the bow / stern
	local tip = cf:PointToWorldSpace(if dir > 0 then V(0, 0, -41) else V(0, 0, 40.5)) + fwd * (reach + 2)
	local hit = workspace:Raycast(tip + V(0, 10, 0), V(0, -16, 0), rayParams)
	if hit and hit.Position.Y > -3.5 then
		return true
	end
	return false
end

--[[
	Carrying what's on board. The boat is anchored and moved by CFrame, so its parts are given
	the velocity they're moving at: Roblox then carries anyone standing on the deck like on any
	moving platform (players' own clients simulate their characters, so the server can't push
	them itself). Loose physics objects on board (bodies, dropped guns, the case) get the same
	velocity directly, so they don't slide off.
]]
local function setDeckVelocity(v: Vector3, omega: number, centre: Vector3)
	local w = Vector3.new(0, omega, 0)
	for _, part in boatParts do
		part.AssemblyLinearVelocity = v + w:Cross(part.Position - centre)
		part.AssemblyAngularVelocity = w
	end
end

local function carryLoose(cf: CFrame, v: Vector3, omega: number)
	overlap.FilterDescendantsInstances = { model }
	local parts = workspace:GetPartBoundsInBox(cf * CFrame.new(BOAT_CENTRE), BOAT_HALF * 2, overlap)
	local w = Vector3.new(0, omega, 0)
	local done: { [BasePart]: boolean } = {}
	for _, part in parts do
		local root = part.AssemblyRootPart
		if root and not root.Anchored and not done[root] and root ~= workspace.Terrain then
			done[root] = true
			-- a living character stands on the deck and is carried by it; anything limp is pushed
			local model = root:FindFirstAncestorOfClass("Model")
			local humanoid = model and model:FindFirstChildOfClass("Humanoid")
			local limp = humanoid == nil or humanoid.Health <= 0 or model:GetAttribute("Ragdolled")
			if limp then
				local carried = v + w:Cross(root.Position - cf.Position)
				root.AssemblyLinearVelocity = Vector3.new(carried.X, root.AssemblyLinearVelocity.Y, carried.Z)
			end
		end
	end
end

function Boat.Step(dt: number)
	if not model or not model.Parent then
		return
	end
	local occupant = seat.Occupant
	local throttle, steer = 0, 0
	if occupant and helmOn then
		throttle = seat.ThrottleFloat
		steer = seat.SteerFloat
	end
	if testDrive then
		throttle, steer = testDrive[1], testDrive[2]
	end
	local target = if throttle > 0 then throttle * MAX_SPEED else throttle * MAX_REVERSE
	local rate = if math.abs(target) > math.abs(speed) and math.sign(target) == math.sign(speed) or speed == 0 then ACCEL else BRAKE
	if speed < target then
		speed = math.min(target, speed + rate * dt)
	elseif speed > target then
		speed = math.max(target, speed - rate * dt)
	end
	local function stop()
		speed = 0
		if moving then
			moving = false
			setDeckVelocity(Vector3.zero, 0, origin.Position)
		end
	end
	-- the rudder needs water moving past it: full turn rate from 14 studs/s. With the engine
	-- pushing (throttle) she comes round slowly even nosed up against something, and steering
	-- alone turns her on the spot at a crawl (bow thrusters: about 7 degrees a second)
	local push = math.max(math.abs(speed), math.abs(throttle) * 5, math.abs(steer) * 3)
	if push < 0.05 then
		stop()
		return -- dead in the water: no turning
	end
	local old = origin.CFrame
	local dir = if speed ~= 0 then math.sign(speed) elseif throttle ~= 0 then math.sign(throttle) else 1
	local turn = -steer * TURN_RATE * math.clamp(push / 14, 0, 1) * dir * dt
	local step = speed * dt
	if speed ~= 0 and blocked(old, math.sign(speed), math.abs(step)) then
		-- aground or against something: stop, but the bow can still be swung away
		speed = 0
		step = 0
	end
	if step == 0 and turn == 0 then
		stop()
		return
	end
	local new = old * CFrame.Angles(0, turn, 0) * CFrame.new(0, 0, -step)
	-- keep inside the sea
	local p = new.Position
	if math.abs(p.X) > 1050 or p.Z < -950 or p.Z > 1150 then
		stop()
		return
	end
	model:PivotTo(new)
	placeGate() -- the gate keeps its swing relative to the boat
	local v = (new.Position - old.Position) / dt
	local omega = turn / dt
	moving = true
	setDeckVelocity(v, omega, new.Position)
	carryLoose(new, v, omega)
end

---------------------------------------------------------------------
function Boat.Reset()
	speed = 0
	moving = false
	setDeckVelocity(Vector3.zero, 0, START.Position)
	local occupant = seat.Occupant
	if occupant then
		occupant.Sit = false
	end
	Boat.SetHelm(true)
	model:PivotTo(START)
	gate.Locked = true
	gate.Open = false
	gate.Angle.Value = 0
	placeGate()
	updateGatePrompt()
end

-- Studio tests only: drive without the seat (nil gives control back to the helm)
function Boat.TestDrive(throttle: number?, steer: number?)
	testDrive = if throttle then { throttle, steer or 0 } else nil
end

function Boat.GateLocked(): boolean
	return gate.Locked
end

return Boat
