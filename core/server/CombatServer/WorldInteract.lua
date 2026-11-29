--[[
	CombatServer / WorldInteract
	Things in the world that react to weapons:

	  * Breakable glass: any part with attribute Breakable = true.
	    Broken in one hit by bullets, blunt melee (bat), anything thrown, and explosions.
	    A knife cracks it on the first hit and breaks it on the second (and cuts the user).
	    Shatters into falling shards, leaves jagged corners, and repairs itself after a while.

	  * Doors: a Model with attribute IsDoor = true containing
	      Panel (anchored, the part that swings), Lock (attribute DoorLock = true), optional Knob parts,
	      and the model attribute HingeCFrame (where it pivots).
	    Locked doors can't be opened. Shoot the Lock with a gun to break it; the door pops ajar.
	    Press G at the door to open / close it. With Config.World.LockpickTime > 0, holding G at a
	    locked door that long picks the lock (quiet). WorldInteract.Unlock(model) does it from code.
	    Tag the model "Door" (CollectionService) and it registers itself (WorldInteract.Init), and
	    is put back as it started (hung, closed, locked if it began locked) on every "WorldReset".
	    RegisterDoor(model) still works for doors that shouldn't reset with the world.

	  * Flammable: any part with attribute Flammable = true (FireService).
]]

local CollectionService = game:GetService("CollectionService")
local Debris = game:GetService("Debris")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local TweenService = game:GetService("TweenService")

local GunSystem = ReplicatedStorage:WaitForChild("GunSystem")
local Config = require(GunSystem.Config)
local Sounds = require(GunSystem.Sounds)
local Hooks = require(script.Parent.Hooks)

local WorldInteract = {}

local W = Config.World

local fx = Instance.new("Folder")
fx.Name = "BreakFX"
fx.Parent = workspace

---------------------------------------------------------------------
-- glass
---------------------------------------------------------------------
function WorldInteract.IsBreakable(part: Instance): boolean
	return part:IsA("BasePart") and part:GetAttribute("Breakable") == true and not part:GetAttribute("Broken")
end

local function shard(size: Vector3, cf: CFrame, color: Color3, anchored: boolean, wedge: boolean): BasePart
	local s: BasePart = if wedge then Instance.new("WedgePart") else Instance.new("Part")
	s.Size = size
	s.CFrame = cf
	s.Color = color
	s.Material = Enum.Material.Glass
	s.Transparency = 0.45
	s.Anchored = anchored
	s.CanQuery = false -- bullets and melee ignore debris
	s.CanTouch = false
	s.CanCollide = not anchored
	s.Parent = fx
	return s
end

-- cracks spread out from where the blade hit (or a random spot if we don't know)
local function addCracks(part: BasePart, hitPosition: Vector3?)
	local cf, size = part.CFrame, part.Size
	local thinAxis = if size.X <= size.Y and size.X <= size.Z then "X" elseif size.Y <= size.Z then "Y" else "Z"
	local w = if thinAxis == "X" then size.Z else size.X
	local h = if thinAxis == "Y" then size.Z else size.Y
	local centre
	if hitPosition then
		local lp = cf:PointToObjectSpace(hitPosition)
		local u = if thinAxis == "X" then lp.Z else lp.X
		local v = if thinAxis == "Y" then lp.Z else lp.Y
		centre = Vector2.new(math.clamp(u, -w / 2 + 0.1, w / 2 - 0.1), math.clamp(v, -h / 2 + 0.1, h / 2 - 0.1))
	else
		centre = Vector2.new((math.random() - 0.5) * w * 0.4, (math.random() - 0.5) * h * 0.4)
	end
	-- a small crushed spot right where it hit
	local impact = Instance.new("Part")
	impact.Name = "GlassCrack"
	impact.Anchored = true
	impact.CanCollide = false
	impact.CanQuery = false
	impact.CanTouch = false
	impact.Material = Enum.Material.SmoothPlastic
	impact.Color = Color3.fromRGB(245, 248, 250)
	impact.Transparency = 0.15
	impact.Shape = Enum.PartType.Cylinder
	local impactOffset = if thinAxis == "X" then Vector3.new(0, centre.Y, centre.X)
		elseif thinAxis == "Y" then Vector3.new(centre.X, 0, centre.Y)
		else Vector3.new(centre.X, centre.Y, 0)
	local t = math.min(size.X, size.Y, size.Z) + 0.03
	impact.Size = Vector3.new(t, 0.22, 0.22)
	impact.CFrame = cf * CFrame.new(impactOffset) * (if thinAxis == "X" then CFrame.identity
		elseif thinAxis == "Y" then CFrame.Angles(0, 0, math.pi / 2)
		else CFrame.Angles(0, math.pi / 2, 0))
	impact.Parent = part
	for i = 1, 7 do
		local angle = (i / 7) * math.pi * 2 + math.random() * 0.5
		local len = (0.3 + math.random() * 0.5) * math.min(w, h)
		local mid = centre + Vector2.new(math.cos(angle), math.sin(angle)) * len / 2
		local crack = Instance.new("Part")
		crack.Name = "GlassCrack"
		crack.Anchored = true
		crack.CanCollide = false
		crack.CanQuery = false
		crack.CanTouch = false
		crack.Material = Enum.Material.SmoothPlastic
		crack.Color = Color3.fromRGB(235, 240, 245)
		crack.Transparency = 0.25
		local offset, rot
		if thinAxis == "Z" then
			offset = Vector3.new(mid.X, mid.Y, 0)
			rot = CFrame.Angles(0, 0, angle)
			crack.Size = Vector3.new(len, 0.03, size.Z + 0.02)
		elseif thinAxis == "X" then
			offset = Vector3.new(0, mid.Y, mid.X)
			rot = CFrame.Angles(angle, 0, 0)
			crack.Size = Vector3.new(size.X + 0.02, 0.03, len)
		else
			offset = Vector3.new(mid.X, 0, mid.Y)
			rot = CFrame.Angles(0, angle, 0)
			crack.Size = Vector3.new(len, size.Y + 0.02, 0.03)
		end
		crack.CFrame = cf * CFrame.new(offset) * rot
		crack.Parent = part
	end
end

local function clearCracks(part: BasePart)
	for _, c in part:GetChildren() do
		if c.Name == "GlassCrack" then
			c:Destroy()
		end
	end
	part:SetAttribute("KnifeHits", nil)
end

--[[
	direction: the way the hit was travelling (shards fly that way).
	Returns "broken", "cracked" (knife's first hit) or nil (nothing happened).
]]
function WorldInteract.Break(part: BasePart, source: string, direction: Vector3?, hitPosition: Vector3?): string?
	if not WorldInteract.IsBreakable(part) then
		return nil
	end
	if source == "Sharp" then
		local hits = (part:GetAttribute("KnifeHits") or 0) + 1
		part:SetAttribute("KnifeHits", hits)
		if hits < W.KnifeHitsToBreakGlass then
			addCracks(part, hitPosition)
			Sounds.Play("GlassCrack", part.Position)
			return "cracked"
		end
	end
	Hooks.Fire("Noise", part.Position, Config.Stealth.Noise.Glass, nil)
	clearCracks(part)
	part:SetAttribute("Broken", true)
	Sounds.Play("GlassBreak", part.Position)
	local cf, size, color = part.CFrame, part.Size, part.Color

	-- which local axis is the pane's thickness?
	local thinAxis = if size.X <= size.Y and size.X <= size.Z then "X" elseif size.Y <= size.Z then "Y" else "Z"
	local normal = if thinAxis == "X" then cf.RightVector elseif thinAxis == "Y" then cf.UpVector else cf.LookVector
	local push = direction and direction.Unit or normal
	local w = if thinAxis == "X" then size.Z else size.X
	local h = if thinAxis == "Y" then size.Z else size.Y
	local t = math.min(size.X, size.Y, size.Z)

	-- falling shards
	local count = math.clamp(math.floor(w * h * 1.5), 6, 18)
	for _ = 1, count do
		local u = (math.random() - 0.5) * w
		local v = (math.random() - 0.5) * h
		local offset = if thinAxis == "X" then Vector3.new(0, v, u) elseif thinAxis == "Y" then Vector3.new(u, 0, v) else Vector3.new(u, v, 0)
		local piece = shard(
			Vector3.new(0.15 + math.random() * 0.45, 0.15 + math.random() * 0.45, t),
			cf * CFrame.new(offset) * CFrame.Angles(math.random() * 0.6, math.random() * 0.6, math.random() * 6),
			color, false, math.random() < 0.5)
		piece.AssemblyLinearVelocity = push * (6 + math.random() * 10) + Vector3.new((math.random() - 0.5) * 6, math.random() * 4, (math.random() - 0.5) * 6)
		piece.AssemblyAngularVelocity = Vector3.new(math.random() * 10, math.random() * 10, math.random() * 10)
		Debris:AddItem(piece, 5 + math.random() * 3)
	end

	-- jagged pieces left in the frame corners
	local leftovers = {}
	for _, corner in { Vector2.new(-1, -1), Vector2.new(1, -1), Vector2.new(-1, 1), Vector2.new(1, 1) } do
		if math.random() < 0.8 then
			local sw, sh = w * (0.15 + math.random() * 0.15), h * (0.15 + math.random() * 0.2)
			local u, v = corner.X * (w / 2 - sw / 2), corner.Y * (h / 2 - sh / 2)
			local offset = if thinAxis == "X" then Vector3.new(0, v, u) elseif thinAxis == "Y" then Vector3.new(u, 0, v) else Vector3.new(u, v, 0)
			local flip = CFrame.Angles(0, 0, if corner.X * corner.Y > 0 then 0 else math.pi)
			local wedgeSize = if thinAxis == "X" then Vector3.new(t, sh, sw) elseif thinAxis == "Y" then Vector3.new(sw, t, sh) else Vector3.new(t, sh, sw)
			local wedgeCF = cf * CFrame.new(offset)
			if thinAxis == "Z" then
				wedgeCF *= CFrame.Angles(0, math.pi / 2, 0)
			end
			table.insert(leftovers, shard(wedgeSize, wedgeCF * flip, color, true, true))
		end
	end

	part:SetAttribute("OriginalTransparency", part.Transparency)
	part.Transparency = 1
	part.CanCollide = false
	part.CanQuery = false

	task.delay(W.GlassRepairTime, function()
		for _, l in leftovers do
			l:Destroy()
		end
		if part.Parent then
			part.Transparency = part:GetAttribute("OriginalTransparency") or 0.5
			part.CanCollide = true
			part.CanQuery = true
			part:SetAttribute("Broken", nil)
		end
	end)
	return "broken"
end

-- Breaks every pane an explosion at `position` can reach.
function WorldInteract.BreakInRadius(position: Vector3, radius: number)
	local params = OverlapParams.new()
	for _, part in workspace:GetPartBoundsInRadius(position, radius, params) do
		if WorldInteract.IsBreakable(part) then
			local rayParams = RaycastParams.new()
			rayParams.FilterType = Enum.RaycastFilterType.Exclude
			rayParams.FilterDescendantsInstances = { fx }
			local hit = workspace:Raycast(position, part.Position - position, rayParams)
			if not hit or hit.Instance == part then
				WorldInteract.Break(part, "Explosion", part.Position - position)
			end
		end
	end
end

---------------------------------------------------------------------
-- doors
---------------------------------------------------------------------
type DoorState = {
	Model: Model,
	Panel: BasePart,
	Hinge: CFrame,
	ClosedOffset: CFrame,
	Angle: NumberValue,
	Prompt: ProximityPrompt,
	LockTemplate: BasePart?,
	ResetToken: number,
	Broken: boolean,
	StartsLocked: boolean,
}
local doors: { [Model]: DoorState } = {}

local function setAngle(state: DoorState, degrees: number, time: number)
	TweenService:Create(state.Angle, TweenInfo.new(time, Enum.EasingStyle.Quad, Enum.EasingDirection.Out), { Value = degrees }):Play()
end

local function updatePrompt(state: DoorState)
	local model = state.Model
	-- enemies path through doors they can open (closed but unlocked), not locked ones
	local modifier = state.Panel:FindFirstChild("DoorPath") :: PathfindingModifier?
	if modifier then
		modifier.PassThrough = not model:GetAttribute("Locked")
	end
	local pick = W.LockpickTime or 0
	state.Prompt.HoldDuration = if model:GetAttribute("Locked") and pick > 0 then pick else 0
	if model:GetAttribute("Locked") then
		state.Prompt.ActionText = if pick > 0 then "Pick lock" else "Locked"
	elseif model:GetAttribute("Open") then
		state.Prompt.ActionText = "Close"
	else
		state.Prompt.ActionText = "Open"
	end
end

local function weldToPanel(state: DoorState, part: BasePart)
	part.Anchored = false
	local weld = Instance.new("WeldConstraint")
	weld.Name = "DoorWeld"
	weld.Part0 = state.Panel
	weld.Part1 = part
	weld.Parent = part
end

local function relock(state: DoorState)
	local model = state.Model
	model:SetAttribute("Open", false)
	setAngle(state, 0, 0.6)
	task.delay(0.65, function()
		if not state.StartsLocked then
			-- a door that was never locked just closes
			model:SetAttribute("Locked", false)
			updatePrompt(state)
			return
		end
		if state.LockTemplate and not model:FindFirstChild("Lock") then
			local lock = state.LockTemplate:Clone()
			-- place it where it belongs on the closed panel
			lock.CFrame = state.Panel.CFrame * (lock:GetAttribute("PanelOffset") :: CFrame)
			lock.Parent = model
			weldToPanel(state, lock)
		end
		model:SetAttribute("Locked", true)
		updatePrompt(state)
	end)
end

-- a kicked-down door gets hung back in its frame
local function rehang(state: DoorState)
	local panel = state.Panel
	panel.Anchored = true
	panel.AssemblyLinearVelocity = Vector3.zero
	panel.AssemblyAngularVelocity = Vector3.zero
	state.Broken = false
	state.Model:SetAttribute("Broken", nil)
	state.Angle.Value = 0
	panel.CFrame = state.Hinge * state.ClosedOffset
	state.Prompt.Enabled = true
end

local function scheduleReset(state: DoorState)
	state.ResetToken += 1
	local token = state.ResetToken
	task.delay(W.DoorResetTime, function()
		if token == state.ResetToken and state.Model.Parent then
			if state.Broken then
				rehang(state)
			end
			state.Model:SetAttribute("KickHits", nil)
			relock(state)
		end
	end)
end

-- put a door back as it started: hung, closed, and locked if it began locked
function WorldInteract.ResetDoor(model: Model)
	local state = doors[model]
	if not state then
		return
	end
	state.ResetToken += 1
	if state.Broken then
		rehang(state)
	end
	model:SetAttribute("KickHits", nil)
	relock(state)
end

function WorldInteract.RegisterDoor(model: Model)
	local panel = model:FindFirstChild("Panel") :: BasePart?
	local hinge = model:GetAttribute("HingeCFrame")
	if not panel or typeof(hinge) ~= "CFrame" or doors[model] then
		return
	end
	panel.Anchored = true

	local angle = Instance.new("NumberValue")
	angle.Name = "SwingAngle"
	angle.Parent = model

	local prompt = Instance.new("ProximityPrompt")
	prompt.Name = "DoorPrompt"
	prompt.ObjectText = "Door"
	prompt.KeyboardKeyCode = Enum.KeyCode.G
	prompt.GamepadKeyCode = Config.Input.Prompts.Door -- d-pad up (X is reload)
	prompt.HoldDuration = 0
	prompt.MaxActivationDistance = 8
	prompt.RequiresLineOfSight = false
	prompt.Parent = panel

	local modifier = Instance.new("PathfindingModifier")
	modifier.Name = "DoorPath"
	modifier.PassThrough = true
	modifier.Parent = panel

	local state: DoorState = {
		Model = model,
		Panel = panel,
		Hinge = hinge,
		ClosedOffset = hinge:Inverse() * panel.CFrame,
		Angle = angle,
		Prompt = prompt,
		LockTemplate = nil,
		ResetToken = 0,
		Broken = false,
		StartsLocked = model:GetAttribute("Locked") ~= false,
	}
	doors[model] = state

	-- the lock and knobs ride on the panel
	for _, child in model:GetChildren() do
		if child:IsA("BasePart") and child ~= panel then
			if child:GetAttribute("DoorLock") then
				child:SetAttribute("PanelOffset", panel.CFrame:Inverse() * child.CFrame)
				state.LockTemplate = child:Clone()
			end
			weldToPanel(state, child)
		end
	end

	angle.Changed:Connect(function(value)
		if state.Broken then
			return -- lying on the floor; physics owns it now
		end
		panel.CFrame = state.Hinge * CFrame.Angles(0, math.rad(value), 0) * state.ClosedOffset
	end)

	if model:GetAttribute("Locked") == nil then
		model:SetAttribute("Locked", true)
	end
	model:SetAttribute("Open", false)
	updatePrompt(state)

	prompt.Triggered:Connect(function(player: Player)
		if model:GetAttribute("Locked") and (W.LockpickTime or 0) > 0 and not state.Broken then
			-- held the key for LockpickTime: picked, quietly. It stays closed; G again opens it
			WorldInteract.Unlock(model)
			Sounds.Play("DoorLocked", panel)
			return
		end
		if model:GetAttribute("Locked") then
			Sounds.Play("DoorLocked", panel)
			-- rattle
			setAngle(state, 1.5, 0.05)
			task.delay(0.06, function()
				setAngle(state, 0, 0.08)
			end)
			return
		end
		Sounds.Play("DoorOpen", panel)
		Hooks.Fire("Noise", panel.Position, Config.Stealth.Noise.Door, player.Character)
		if model:GetAttribute("Open") then
			model:SetAttribute("Open", false)
			setAngle(state, 0, 0.5)
		else
			-- swing away from whoever opens it
			local character = player.Character
			local root = character and character:FindFirstChild("HumanoidRootPart") :: BasePart?
			local side = 1
			if math.abs(state.Angle.Value) > 5 then
				side = math.sign(state.Angle.Value) -- already ajar: keep going the same way
			elseif root then
				local localPos = state.Hinge:PointToObjectSpace(root.Position)
				side = if localPos.Z > 0 then 1 else -1
			end
			model:SetAttribute("Open", true)
			setAngle(state, 95 * side, 0.6)
		end
		updatePrompt(state)
		scheduleReset(state)
	end)
end

-- Unlock a door without breaking it (a picked lock, a key, a game event). The lock part stays;
-- the door locks again with the world reset (or after DoorResetTime once it's been opened).
function WorldInteract.Unlock(model: Model): boolean
	local state = doors[model]
	if not state or not model:GetAttribute("Locked") then
		return false
	end
	model:SetAttribute("Locked", false)
	model:SetAttribute("Open", false)
	updatePrompt(state)
	return true
end

--[[
	An enemy walking up to a closed, unlocked door opens it (away from itself). No noise is
	raised for other enemies: it's one of their own. Returns true if a door was opened.
]]
function WorldInteract.NpcOpenDoor(position: Vector3, radius: number): boolean
	for model, state in doors do
		-- closed, or only knocked ajar (a shot-off lock): swing it the rest of the way
		local ajar = model:GetAttribute("Open") and math.abs(state.Angle.Value) < 45
		if model.Parent and not state.Broken and not model:GetAttribute("Locked") and (not model:GetAttribute("Open") or ajar)
			and (state.Panel.Position - position).Magnitude < radius then
			local side = 1
			if math.abs(state.Angle.Value) > 5 then
				side = math.sign(state.Angle.Value)
			else
				side = if state.Hinge:PointToObjectSpace(position).Z > 0 then 1 else -1
			end
			model:SetAttribute("Open", true)
			Sounds.Play("DoorOpen", state.Panel)
			setAngle(state, 95 * side, 0.6)
			updatePrompt(state)
			return true
		end
	end
	return false
end

function WorldInteract.IsLock(part: Instance): boolean
	return part:IsA("BasePart") and part:GetAttribute("DoorLock") == true and part.Parent ~= nil
end

-- A bullet hit the lock: it's blown off and the door pops ajar.
function WorldInteract.ShootLock(lock: BasePart, direction: Vector3?): boolean
	local model = lock.Parent
	local state = model and doors[model :: Model]
	if not state or not WorldInteract.IsLock(lock) or state.Broken then
		return false
	end

	Sounds.Play("LockBreak", lock.Position)
	-- sparks
	for _ = 1, 8 do
		local spark = Instance.new("Part")
		spark.Size = Vector3.new(0.05, 0.05, 0.25)
		spark.Material = Enum.Material.Neon
		spark.Color = Color3.fromRGB(255, 200, 90)
		spark.CanCollide = false
		spark.CanQuery = false
		spark.CanTouch = false
		spark.CFrame = CFrame.new(lock.Position)
		spark.Parent = fx
		spark.AssemblyLinearVelocity = Vector3.new(math.random(-14, 14), math.random(2, 14), math.random(-14, 14))
		Debris:AddItem(spark, 0.4)
	end

	-- the broken lock falls off
	lock:SetAttribute("DoorLock", nil)
	for _, d in lock:GetChildren() do
		if d.Name == "DoorWeld" then
			d:Destroy()
		end
	end
	lock.Name = "BrokenLock"
	lock.Parent = fx
	lock.Anchored = false
	lock.CanQuery = false
	lock.AssemblyLinearVelocity = (direction and direction.Unit or Vector3.zero) * 8 + Vector3.new(0, 4, 0)
	Debris:AddItem(lock, 8)

	model:SetAttribute("Locked", false)
	-- the impact knocks the door ajar, away from the shot. It still counts as closed, so the
	-- next G swings it fully open (instead of the prompt saying "Close")
	model:SetAttribute("Open", false)
	local side = 1
	if direction then
		local d = state.Hinge:VectorToObjectSpace(direction)
		side = if d.Z < 0 then 1 else -1
	end
	setAngle(state, 18 * side, 0.25)
	updatePrompt(state)
	scheduleReset(state)
	return true
end

---------------------------------------------------------------------
-- kicking doors
---------------------------------------------------------------------
local function splinters(position: Vector3, direction: Vector3, count: number)
	for _ = 1, count do
		local s = Instance.new("Part")
		s.Size = Vector3.new(0.08 + math.random() * 0.1, 0.08 + math.random() * 0.1, 0.4 + math.random() * 0.6)
		s.Material = Enum.Material.Wood
		s.Color = Color3.fromRGB(120 + math.random(0, 30), 84 + math.random(0, 20), 50)
		s.CanQuery = false
		s.CanTouch = false
		s.CFrame = CFrame.new(position + Vector3.new(math.random() - 0.5, math.random() - 0.5, math.random() - 0.5) * 0.6)
			* CFrame.Angles(math.random() * 6, math.random() * 6, math.random() * 6)
		s.Parent = fx
		s.AssemblyLinearVelocity = direction * (8 + math.random() * 10) + Vector3.new((math.random() - 0.5) * 8, 3 + math.random() * 5, (math.random() - 0.5) * 8)
		s.AssemblyAngularVelocity = Vector3.new(math.random() * 12, math.random() * 12, math.random() * 12)
		Debris:AddItem(s, 6 + math.random() * 3)
	end
end

-- the door is torn off its hinges and falls away from the kick
local function breakDown(state: DoorState, direction: Vector3)
	local model, panel = state.Model, state.Panel
	state.Broken = true
	state.ResetToken += 1
	model:SetAttribute("Broken", true)
	model:SetAttribute("Locked", false)
	model:SetAttribute("Open", true)
	state.Prompt.Enabled = false
	Sounds.Play("DoorBreak", panel.Position)
	splinters(panel.Position, direction, 10)

	-- out of the frame a touch first, so it doesn't snag on the jamb
	panel.CFrame += direction * 0.35
	panel.Anchored = false
	panel.CanCollide = true
	pcall(function()
		panel:SetNetworkOwner(nil) -- the server simulates it, so everyone sees it fall the same way
	end)
	panel.AssemblyLinearVelocity = direction * Config.Kick.DoorPush + Vector3.new(0, 4, 0)
	-- tip over forward: spin about the horizontal axis across the doorway
	panel.AssemblyAngularVelocity = Vector3.yAxis:Cross(direction) * 3.5
	scheduleReset(state)
end

-- Returns the door model if `part` is (part of) a registered door.
function WorldInteract.GetDoor(part: Instance): Model?
	local model = part.Parent
	if model and model:IsA("Model") and doors[model] then
		return model
	end
	return nil
end

--[[
	A kick landed on `part`. A locked door shudders on the first kick and goes down on the
	second (Config.World.KicksToBreakLockedDoor); an unlocked door goes down in one.
	Returns true if it was a door.
]]
function WorldInteract.KickDoor(part: Instance, direction: Vector3, position: Vector3): boolean
	local model = WorldInteract.GetDoor(part)
	local state = model and doors[model]
	if not state then
		return false
	end
	if state.Broken then
		Sounds.Play("BluntHit", position, 0.6)
		return true
	end
	Hooks.Fire("Noise", position, Config.Stealth.Noise.DoorKick, nil)
	local flat = Vector3.new(direction.X, 0, direction.Z)
	direction = if flat.Magnitude > 1e-3 then flat.Unit else Vector3.new(0, 0, -1)
	Sounds.Play("DoorKick", position)

	if model:GetAttribute("Locked") then
		local hits = (model:GetAttribute("KickHits") or 0) + 1
		model:SetAttribute("KickHits", hits)
		if hits < W.KicksToBreakLockedDoor then
			-- the frame holds: the door jolts and dust flies
			local d = state.Hinge:VectorToObjectSpace(direction)
			local side = if d.Z < 0 then 1 else -1
			setAngle(state, 3 * side, 0.05)
			task.delay(0.07, function()
				if not state.Broken then
					setAngle(state, 0, 0.15)
				end
			end)
			splinters(position, direction, 3)
			scheduleReset(state)
			return true
		end
	end
	breakDown(state, direction)
	return true
end

-- tagged doors register themselves and reset with the world
function WorldInteract.Init()
	local function add(model: Instance)
		if model:IsA("Model") then
			task.defer(WorldInteract.RegisterDoor, model) -- after its parts have arrived
		end
	end
	for _, model in CollectionService:GetTagged("Door") do
		add(model)
	end
	CollectionService:GetInstanceAddedSignal("Door"):Connect(add)
	Hooks.On("WorldReset", function()
		for _, model in CollectionService:GetTagged("Door") do
			if model:IsA("Model") then
				WorldInteract.ResetDoor(model)
			end
		end
	end)
end

return WorldInteract
