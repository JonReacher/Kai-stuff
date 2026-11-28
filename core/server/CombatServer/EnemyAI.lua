--[[
	CombatServer / EnemyAI
	Hostile NPCs that fight with the same weapons, ballistics and damage model as players.

	  EnemyAI.Spawn(def) -> brain         (CombatServer/Encounters calls this)
	  def = { Name, Position, Weapon = "M4" | "Glock", Sidearm = bool, Vest = n, Helmet = n,
	          Role = "Anchor" | "Rifleman" | "Flanker", Patrol = { Vector3 }, Squad = table }

	Each enemy runs a small state machine every Config.AI.ThinkInterval:
	  Patrol -> Suspicious -> Combat -> Search -> Patrol      (plus Flee and Surrender)

	Perception: a view cone with line-of-sight raycasts (it takes a moment to be sure it's
	you; less at close range, more if you're crouched / prone / still), hearing gunshots and
	footsteps, near-miss suppression, and a squad radio.

	Combat: reaction time, aim that settles over a second or two, burst fire with recoil climb,
	reloads, low and corner cover with peek-and-shoot, suppressive fire at your last position,
	flankers that work round the side, retreat when badly hurt, search when they lose you.

	Everything they shoot goes through Ballistics (drop, drag, wall penetration) and
	Damage.Apply, so armor, organs, bleeding, limp limbs, knockouts, beanbags and tasers all
	work on them. Hit them in the hand or shoot their gun and they drop it (it lands as a
	real Tool you can pick up). Disarmed, they draw a sidearm, flee or surrender.
]]

local Players = game:GetService("Players")
local RunService = game:GetService("RunService")
local PathfindingService = game:GetService("PathfindingService")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local StarterPack = game:GetService("StarterPack")
local Debris = game:GetService("Debris")

local GunSystem = ReplicatedStorage:WaitForChild("GunSystem")
local Config = require(GunSystem.Config)
local HitResolver = require(GunSystem.HitResolver)
local Ballistics = require(GunSystem.Ballistics)
local CharacterInfo = require(GunSystem.CharacterInfo)
local GunModels = require(GunSystem.GunModels)
local Sounds = require(GunSystem.Sounds)
local Remotes = GunSystem:WaitForChild("Remotes")

local Damage = require(script.Parent.Damage)
local CharacterState = require(script.Parent.CharacterState)
local WorldInteract = require(script.Parent.WorldInteract)
local Hooks = require(script.Parent.Hooks)
local Whiz = require(script.Parent.Whiz)

local AI = Config.AI

local EnemyAI = {}

local folder = Instance.new("Folder")
folder.Name = "Enemies"
folder.Parent = workspace

local droppedFolder = Instance.new("Folder")
droppedFolder.Name = "DroppedWeapons"
droppedFolder.Parent = workspace

type Brain = { [string]: any }
local brains: { [Model]: Brain } = {}

---------------------------------------------------------------------
-- helpers
---------------------------------------------------------------------
local function rand(range: { number }): number
	return range[1] + math.random() * (range[2] - range[1])
end

local function flat(v: Vector3): Vector3
	return Vector3.new(v.X, 0, v.Z)
end

local function applySpread(direction: Vector3, degrees: number): Vector3
	if degrees <= 0 then
		return direction
	end
	local angle = math.rad(degrees) * math.sqrt(math.random())
	local roll = math.random() * math.pi * 2
	return (CFrame.lookAt(Vector3.zero, direction) * CFrame.Angles(0, 0, roll) * CFrame.Angles(angle, 0, 0)).LookVector
end

local function falloff(weapon, distance: number): number
	local f = weapon.Falloff
	if not f or distance <= f.Start then
		return 1
	end
	if distance >= f.End then
		return f.MinMultiplier
	end
	return 1 + (f.MinMultiplier - 1) * (distance - f.Start) / (f.End - f.Start)
end

local function aliveTarget(character: Model?): boolean
	if not character or not character.Parent then
		return false
	end
	if not Players:GetPlayerFromCharacter(character) then
		return false
	end
	-- a captive (attribute Captive, set by game code: a prisoner in a cell) isn't a threat yet
	if character:GetAttribute("Captive") then
		return false
	end
	return not CharacterInfo.IsIncapacitated(character)
end

local worldParams = RaycastParams.new()
worldParams.FilterType = Enum.RaycastFilterType.Exclude

-- a ray that only cares about the world (characters, enemies and dropped guns ignored)
local function worldRay(origin: Vector3, vector: Vector3, extra: { Instance }?): RaycastResult?
	local ignore: { Instance } = { folder, droppedFolder }
	if extra then
		for _, i in extra do
			table.insert(ignore, i)
		end
	end
	for _, p in Players:GetPlayers() do
		if p.Character then
			table.insert(ignore, p.Character)
		end
	end
	local dummies = workspace:FindFirstChild("Dummies")
	if dummies then
		table.insert(ignore, dummies)
	end
	local probes = workspace:FindFirstChild("TaserProbes")
	if probes then
		table.insert(ignore, probes)
	end
	worldParams.FilterDescendantsInstances = ignore
	return workspace:Raycast(origin, vector, worldParams)
end

-- glass and other see-through parts don't block sight (they still stop sound)
local function seeThrough(part: Instance): boolean
	return part:IsA("BasePart") and (part.Transparency >= 0.4 or part:GetAttribute("SeeThrough") == true)
end

local function sightRay(origin: Vector3, vector: Vector3): RaycastResult?
	local extra = {}
	for _ = 1, 4 do
		local r = worldRay(origin, vector, extra)
		if r and seeThrough(r.Instance) then
			table.insert(extra, r.Instance)
		else
			return r
		end
	end
	return nil
end

-- line of sight to a character's body part, looking through windows
local function sightCast(origin: Vector3, vector: Vector3, ignore: { Instance }): RaycastResult?
	local list = table.clone(ignore)
	for _ = 1, 4 do
		local r = HitResolver.Cast(origin, vector, list)
		if r and seeThrough(r.Instance) and not HitResolver.GetCharacter(r.Instance) then
			table.insert(list, r.Instance)
		else
			return r
		end
	end
	return nil
end

---------------------------------------------------------------------
-- server-side bullets for NPC guns (same ballistics as players, checked every frame)
---------------------------------------------------------------------
type NpcBullet = {
	Origin: Vector3, Velocity: Vector3, Weapon: any, T: number, Last: Vector3,
	State: any, Ignore: { Instance }, Shooter: Model, Name: string, Whizzed: { [Player]: boolean }?,
}
local bullets: { NpcBullet } = {}

local function stepBullet(b: NpcBullet, dt: number): boolean
	local w = b.Weapon
	local g = Config.Ballistics.Gravity
	b.T += dt
	local pos = Ballistics.PositionAt(b.Origin, b.Velocity, w.Drag or 0, g, b.T)
	local stop, impacts = Ballistics.CastSegment(b.Last, pos, b.Ignore, false, b.State)
	local dir = Ballistics.VelocityAt(b.Velocity, w.Drag or 0, g, b.T)
	for _, impact in impacts do
		local part = impact.Part
		if part and not impact.Exit then
			if WorldInteract.IsLock(part) then
				WorldInteract.ShootLock(part, dir)
			elseif WorldInteract.IsBreakable(part) then
				WorldInteract.Break(part, "Bullet", dir, impact.Position)
			end
		end
	end
	-- near misses: anyone this stretch of flight passed close to hears it go by
	do
		b.Whizzed = b.Whizzed or {}
		local victim = stop and HitResolver.GetCharacter(stop.Instance)
		local victimPlayer = victim and Players:GetPlayerFromCharacter(victim)
		if victimPlayer then
			b.Whizzed[victimPlayer] = true -- you got hit, not missed
		end
		Whiz.Segment(b.Last, if stop then stop.Position else pos, b.Shooter, dir.Magnitude, b.Whizzed)
	end
	if stop then
		local victim = HitResolver.GetCharacter(stop.Instance)
		if victim then
			if stop.Instance:GetAttribute("WeaponHit") then
				Hooks.Fire("WeaponShot", victim, stop.Instance, dir, nil)
			else
				local distance = (stop.Position - b.Origin).Magnitude
				Damage.Apply({
					Part = stop.Instance,
					Position = stop.Position,
					Type = w.DamageType or "Bullet",
					Base = w.Damage * falloff(w, distance),
					DamageMultiplier = b.State.DamageMultiplier,
					Weapon = w,
					Penetrated = b.State.Penetrations > 0,
					Direction = dir,
					Distance = math.floor(distance),
					Source = b.Name,
				})
			end
		end
		return true
	end
	b.Last = pos
	return (pos - b.Origin).Magnitude >= w.Range or b.T >= Config.Ballistics.MaxFlightTime
end

RunService.Heartbeat:Connect(function(dt)
	dt = math.min(dt, 1 / 20)
	for i = #bullets, 1, -1 do
		local ok, done = pcall(stepBullet, bullets[i], dt)
		if not ok then
			warn("[EnemyAI] bullet: " .. tostring(done))
			done = true
		end
		if done then
			table.remove(bullets, i)
		end
	end
end)

---------------------------------------------------------------------
-- weapons
---------------------------------------------------------------------
-- a real copy of the StarterPack tool (its LocalScript stays, so a player who picks it up can use it)
local function makeWeapon(name: string): Tool?
	local template = StarterPack:FindFirstChild(name)
	if not template or not Config.Weapons[name] then
		return nil
	end
	local tool = template:Clone()
	tool:SetAttribute("FromLoadout", false) -- an enemy's gun: the player's loadout never strips it
	local weapon = Config.Weapons[name]
	tool:SetAttribute("Ammo", weapon.MagSize)
	tool:SetAttribute("Reserve", weapon.MagSize * AI.Magazines)
	tool:SetAttribute("Reloading", false)
	tool:SetAttribute("NpcWeapon", true)
	GunModels.Build(tool)
	-- in an enemy's hands every part of the gun can be hit (and shot out of their hands)
	for _, d in tool:GetDescendants() do
		if d:IsA("BasePart") then
			d.CanQuery = true
			d:SetAttribute("WeaponHit", true)
		end
	end
	return tool
end

local function clearPickup(tool: Tool)
	local handle = tool:FindFirstChild("Handle") :: BasePart?
	local box = tool:FindFirstChild("PickupBox")
	if box then
		box:Destroy()
	end
	if handle then
		handle.CanCollide = false
		handle.CanTouch = true
	end
end

--[[
	A gun on the ground. Walking over it does nothing (no touch pickup); you click it
	(within PickupDistance) to take it, and it goes straight into your hands.
]]
local function makeDropped(tool: Tool)
	for _, d in tool:GetDescendants() do
		if d:IsA("BasePart") then
			d:SetAttribute("WeaponHit", nil)
			d.CanQuery = false
		end
	end
	local handle = tool:FindFirstChild("Handle") :: BasePart?
	if handle then
		handle.CanCollide = true
		handle.CanQuery = false
		handle.CanTouch = false -- Roblox's touch-to-pick-up needs this
		-- an invisible box round the gun that you click on
		local box = Instance.new("Part")
		box.Name = "PickupBox"
		box.Size = Vector3.new(1.4, 1.2, 4)
		box.CFrame = handle.CFrame * CFrame.new(0, 0.3, -0.9)
		box.Transparency = 1
		box.CanCollide = false
		box.CanTouch = false
		box.CanQuery = true
		box.Massless = true
		box:SetAttribute("BulletPassThrough", true)
		local weld = Instance.new("WeldConstraint")
		weld.Part0 = handle
		weld.Part1 = box
		weld.Parent = box
		local click = Instance.new("ClickDetector")
		click.MaxActivationDistance = AI.PickupDistance
		click.CursorIcon = "rbxasset://textures/Cursors/KeyboardMouse/ArrowCursor.png"
		click.Parent = box
		local label = Instance.new("BillboardGui")
		label.Size = UDim2.fromOffset(150, 22)
		label.StudsOffset = Vector3.new(0, 1.2, 0)
		label.MaxDistance = AI.PickupDistance + 2
		label.AlwaysOnTop = true
		local text = Instance.new("TextLabel")
		text.Size = UDim2.fromScale(1, 1)
		text.BackgroundTransparency = 1
		text.Font = Enum.Font.GothamBold
		text.TextSize = 12
		text.TextColor3 = Color3.new(1, 1, 1)
		text.TextStrokeTransparency = 0.4
		local weapon = Config.Weapons[tool.Name]
		text.Text = (if weapon then weapon.DisplayName else tool.Name) .. "  (click to pick up)"
		text.Parent = label
		label.Parent = box
		box.Parent = tool
		click.MouseClick:Connect(function(player: Player)
			EnemyAI.TakeDropped(player, tool)
		end)
	end
	tool:SetAttribute("NpcWeapon", nil)
	tool:SetAttribute("Reloading", false)
	-- cleaned up after a while, unless someone picked it up
	task.delay(AI.DroppedWeaponLifetime, function()
		if tool.Parent == droppedFolder then
			tool:Destroy()
		end
	end)
end

-- a player takes a dropped gun (clicked it): straight into their hands
function EnemyAI.TakeDropped(player: Player, tool: any)
	if typeof(tool) ~= "Instance" or not tool:IsA("Tool") or tool.Parent ~= droppedFolder then
		return
	end
	local box = tool:FindFirstChild("PickupBox") :: BasePart?
	local character = player.Character
	local root = character and character:FindFirstChild("HumanoidRootPart") :: BasePart?
	local humanoid = character and character:FindFirstChildOfClass("Humanoid")
	if not box or not root or not humanoid or CharacterInfo.IsIncapacitated(character)
		or (root.Position - box.Position).Magnitude > AI.PickupDistance + 3 then
		return
	end
	clearPickup(tool)
	tool.Parent = player:FindFirstChildOfClass("Backpack")
	humanoid:EquipTool(tool)
end

Remotes:WaitForChild("Pickup").OnServerEvent:Connect(function(player: Player, tool: any)
	EnemyAI.TakeDropped(player, tool)
end)

-- an enemy picks its own gun back up
local function rearm(tool: Tool)
	for _, d in tool:GetDescendants() do
		if d:IsA("BasePart") then
			d.CanQuery = true
			d:SetAttribute("WeaponHit", true)
		end
	end
	clearPickup(tool)
	tool:SetAttribute("NpcWeapon", true)
end

---------------------------------------------------------------------
-- ammo pouches: a dead enemy's spare magazines, picked up by walking over them
---------------------------------------------------------------------
local function dropAmmo(position: Vector3, weaponName: string, rounds: number)
	local weapon = Config.Weapons[weaponName]
	if not weapon or rounds <= 0 then
		return
	end
	local pouch = Instance.new("Part")
	pouch.Name = "AmmoPouch"
	pouch.Size = Vector3.new(0.7, 0.45, 0.55)
	pouch.Color = Color3.fromRGB(78, 80, 58)
	pouch.Material = Enum.Material.Fabric
	pouch.CFrame = CFrame.new(position + Vector3.new(math.random() - 0.5, 0.5, math.random() - 0.5))
	pouch.CanQuery = false
	pouch:SetAttribute("Weapon", weaponName)
	pouch:SetAttribute("Rounds", rounds)
	local flap = Instance.new("Part")
	flap.Name = "Flap"
	flap.Size = Vector3.new(0.72, 0.08, 0.4)
	flap.Color = Color3.fromRGB(60, 62, 44)
	flap.Material = Enum.Material.Fabric
	flap.CFrame = pouch.CFrame * CFrame.new(0, 0.25, -0.05)
	flap.CanCollide = false
	flap.CanQuery = false
	flap.CanTouch = false
	flap.Massless = true
	local weld = Instance.new("WeldConstraint")
	weld.Part0 = pouch
	weld.Part1 = flap
	weld.Parent = flap
	flap.Parent = pouch
	pouch.Parent = droppedFolder

	local taken = false
	pouch.Touched:Connect(function(hit)
		if taken then
			return
		end
		local character = HitResolver.GetCharacter(hit)
		local player = character and Players:GetPlayerFromCharacter(character)
		if not player or CharacterInfo.IsIncapacitated(character) then
			return
		end
		-- goes into the reserve of a matching gun you carry
		local tool = character:FindFirstChild(weaponName) or (player:FindFirstChildOfClass("Backpack") and player.Backpack:FindFirstChild(weaponName))
		if not tool or not tool:IsA("Tool") then
			return
		end
		taken = true
		tool:SetAttribute("Reserve", (tool:GetAttribute("Reserve") or 0) + rounds)
		Remotes.Feedback:FireClient(player, "Ammo", tool, string.format("+%d %s AMMO", rounds, weapon.DisplayName))
		Sounds.Play("ReloadRifle", pouch.Position, 0.5)
		pouch:Destroy()
	end)
	task.delay(AI.DroppedWeaponLifetime, function()
		if pouch.Parent then
			pouch:Destroy()
		end
	end)
end

---------------------------------------------------------------------
-- the brain
---------------------------------------------------------------------
local Brain = {}
Brain.__index = Brain

function Brain:Log(state: string)
	if self.State ~= state then
		local previous = self.State
		self.State = state
		self.StateSince = os.clock()
		self.Character:SetAttribute("AIState", state)
		Hooks.Fire("AIStateChanged", self.Character, state, previous)
	end
end

function Brain:Alive(): boolean
	return self.Humanoid.Parent ~= nil and self.Humanoid.Health > 0 and self.Character.Parent ~= nil
end

function Brain:Weapon()
	local tool = self.Tool
	if tool and tool.Parent == self.Character then
		return Config.Weapons[tool.Name], tool
	end
	return nil, nil
end

function Brain:SetSpeed(mode: string)
	local speed = if mode == "Run" then AI.RunSpeed else AI.WalkSpeed
	if self.Humanoid:GetAttribute("BaseWalkSpeed") ~= speed then
		self.Humanoid:SetAttribute("BaseWalkSpeed", speed)
		CharacterState.Refresh(self.Character)
	end
end

function Brain:SetStance(stance: string)
	if CharacterInfo.GetStance(self.Character) ~= stance then
		CharacterState.SetStance(self.Character, stance)
	end
end

---------------------------------------------------------------------
-- movement (pathfinding with jumps; a crouched path through low gaps if standing fails)
---------------------------------------------------------------------
function Brain:Stop()
	self.MoveToken += 1
	self.Moving = false
	if self:Alive() and self.Root then
		self.Humanoid:MoveTo(self.Root.Position)
	end
end

-- defenders hold their ground: never past their post's radius or out of their area
function Brain:Clamp(target: Vector3): Vector3
	if self.DefendRadius then
		local offset = Vector3.new(target.X - self.Home.X, 0, target.Z - self.Home.Z)
		if offset.Magnitude > self.DefendRadius then
			target = Vector3.new(self.Home.X, target.Y, self.Home.Z) + offset.Unit * self.DefendRadius
		end
	end
	if self.Area then
		target = Vector3.new(
			math.clamp(target.X, self.Area.Min.X, self.Area.Max.X),
			target.Y,
			math.clamp(target.Z, self.Area.Min.Z, self.Area.Max.Z))
	end
	return target
end

function Brain:Goto(target: Vector3, mode: string?, onArrive: (() -> ())?)
	if CharacterInfo.LegsOut(self.Character) >= 2 then
		self.Moving = false -- can't stand: stays where it fell
		return
	end
	target = self:Clamp(target)
	self.MoveToken += 1
	local token = self.MoveToken
	self.Moving = true
	self.MoveGoal = target
	self:SetSpeed(mode or "Walk")
	task.spawn(function()
		local humanoid, root = self.Humanoid, self.Root
		local function compute(height: number)
			local path = PathfindingService:CreatePath({
				AgentRadius = 1.8,
				AgentHeight = height,
				AgentCanJump = false, -- enemies don't jump
				AgentCanClimb = false,
				WaypointSpacing = 5,
			})
			local ok = pcall(function()
				path:ComputeAsync(root.Position, target)
			end)
			if ok and path.Status == Enum.PathStatus.Success then
				return path:GetWaypoints()
			end
			return nil
		end
		local waypoints = compute(5)
		local crouched = false
		if not waypoints then
			waypoints = compute(3.2)
			crouched = waypoints ~= nil
		end
		if token ~= self.MoveToken then
			return
		end
		if crouched then
			self:SetStance("Crouch")
		elseif self.WantStance ~= "Crouch" then
			self:SetStance("Stand")
		end
		waypoints = waypoints or { { Position = target, Action = Enum.PathWaypointAction.Walk } }

		for i, wp in waypoints do
			if i == 1 and #waypoints > 1 then
				continue
			end
			if token ~= self.MoveToken or not self:Alive() or CharacterInfo.IsIncapacitated(self.Character) then
				return
			end
			humanoid:MoveTo(wp.Position)
			WorldInteract.NpcOpenDoor(root.Position, 5) -- walk through closed (unlocked) doors
			local started = os.clock()
			local lastPos, lastProgress = root.Position, os.clock()
			while token == self.MoveToken and self:Alive() do
				local gap = flat(wp.Position - root.Position).Magnitude
				if gap < 2.2 then
					break
				end
				WorldInteract.NpcOpenDoor(root.Position, 5)
				if (root.Position - lastPos).Magnitude > 0.6 then
					lastPos, lastProgress = root.Position, os.clock()
				elseif os.clock() - lastProgress > 1.5 then
					break -- stuck: give up on this waypoint (no jumping)
				end
				if os.clock() - started > 6 then
					break
				end
				task.wait(0.1)
			end
		end
		if token == self.MoveToken then
			self.Moving = false
			if crouched and self.WantStance ~= "Crouch" then
				self:SetStance("Stand")
			end
			if onArrive then
				onArrive()
			end
		end
	end)
end

---------------------------------------------------------------------
-- looking and aiming
---------------------------------------------------------------------
function Brain:LookAt(point: Vector3?)
	self.FacePoint = point
end

-- which bit of the target can we see? (center mass first, like a trained shooter)
function Brain:VisiblePart(target: Model): BasePart?
	local eye = self.Head.Position
	for _, name in { "UpperTorso", "Head", "LowerTorso", "LeftUpperLeg", "RightUpperLeg", "LeftUpperArm", "RightUpperArm" } do
		local part = target:FindFirstChild(name) :: BasePart?
		if part then
			local result = sightCast(eye, part.Position - eye, { self.Character, droppedFolder })
			if result and HitResolver.GetCharacter(result.Instance) == target then
				return part
			end
		end
	end
	return nil
end

---------------------------------------------------------------------
-- perception
---------------------------------------------------------------------
function Brain:Alert(target: Model?, position: Vector3, certain: boolean)
	if self.State == "Surrender" or self.State == "Flee" then
		return
	end
	if target then
		self.Target = target
	end
	self.LastSeenPos = position
	if certain then
		self.Awareness = 1
		self.LastSeenTime = math.max(self.LastSeenTime, os.clock() - 1)
		if self.State ~= "Combat" then
			self:Log("Combat")
			self:SetSpeed("Run")
		end
	elseif self.State == "Patrol" then
		self:Log("Suspicious")
		self.SuspectPos = position
	elseif self.State == "Suspicious" or self.State == "Search" then
		self.SuspectPos = position
	end
end

function Brain:Radio(target: Model, position: Vector3)
	for _, mate in self.Squad do
		if mate ~= self and mate:Alive() and (mate.Root.Position - self.Root.Position).Magnitude <= AI.RadioRange then
			mate:Alert(target, position, true)
		end
	end
end

local BODY_PARTS = { "UpperTorso", "Head", "LowerTorso", "LeftUpperLeg", "RightUpperLeg", "LeftUpperArm", "RightUpperArm" }
local ST = Config.Stealth

local function isBody(c: Model): boolean
	local h = c:FindFirstChildOfClass("Humanoid")
	return h ~= nil and (h.Health <= 0 or c:GetAttribute("Unconscious") == true or c:GetAttribute("Downed") == true)
end

-- found a dead / unconscious squadmate (or woke up after being choked): everyone goes looking
function Brain:FoundBody(position: Vector3)
	if self.State == "Surrender" or self.State == "Flee" then
		return
	end
	self.Alerted = true
	self.LastSeenPos = position
	self.SuspectPos = position
	if self.State ~= "Combat" then
		self:Log("Search")
		self:SetSpeed("Run")
	end
	for _, mate in self.Squad do
		if mate ~= self and mate:Alive() and (mate.Root.Position - self.Root.Position).Magnitude <= AI.RadioRange
			and mate.State ~= "Combat" and mate.State ~= "Surrender" then
			mate.Alerted = true
			mate.LastSeenPos = position
			mate.SuspectPos = position
			mate:Log("Search")
		end
	end
end

function Brain:Perceive(dt: number)
	local eye = self.Head.Position
	local facing = flat(self.Root.CFrame.LookVector).Unit
	local alert = self.State == "Combat" or self.State == "Search" or self.Alerted
	local cone = if alert then AI.AlertVisionAngle else AI.VisionAngle
	local best: { Character: Model, Part: BasePart, Rate: number }? = nil

	for _, player in Players:GetPlayers() do
		local character = player.Character
		if not aliveTarget(character) then
			continue
		end
		local head = character:FindFirstChild("Head") :: BasePart?
		local root = character:FindFirstChild("HumanoidRootPart") :: BasePart?
		if not head or not root then
			continue
		end
		local offset = head.Position - eye
		local dist = offset.Magnitude
		local stance = CharacterInfo.GetStance(character)
		local speed = flat(root.AssemblyLinearVelocity).Magnitude

		-- footsteps: walking upright is audible close by; crouched or prone is silent
		if dist <= AI.FootstepHearing and stance == "Stand" and speed > 6 and self.State ~= "Combat" then
			self:Alert(nil, root.Position, false)
			self.SuspectPos = root.Position
		end

		-- low profiles can't be picked out as far away
		local range = AI.VisionRange * (if stance == "Prone" then ST.ProneRange elseif stance == "Crouch" then ST.CrouchRange else 1)
		if dist > range then
			continue
		end
		local flatOffset = flat(offset)
		local angle = if flatOffset.Magnitude > 0.1 then math.deg(math.acos(math.clamp(facing:Dot(flatOffset.Unit), -1, 1))) else 0
		if angle > cone and dist > AI.CloseSense then
			continue
		end

		-- how much of you shows: each body part is a separate line of sight
		local total, visible, firstPart = 0, 0, nil
		for _, name in BODY_PARTS do
			local part = character:FindFirstChild(name) :: BasePart?
			if part then
				total += 1
				local result = sightCast(eye, part.Position - eye, { self.Character, droppedFolder })
				if result and HitResolver.GetCharacter(result.Instance) == character then
					visible += 1
					firstPart = firstPart or part
				end
			end
		end
		if visible == 0 then
			continue
		end

		local rate = (1 / AI.SpotTime) * math.clamp(AI.SpotFalloffDistance / math.max(dist, 8), 0.25, 4)
			* (if stance == "Prone" then ST.ProneVisibility elseif stance == "Crouch" then ST.CrouchVisibility else 1)
			* (if speed > 6 then 1.6 elseif speed > 1 then 1.15 else ST.StillVisibility)
			* (1 - (1 - ST.PeripheralVisibility) * math.clamp(angle / cone, 0, 1))
			* (ST.PartialCover + (1 - ST.PartialCover) * visible / math.max(total, 1))
		if self.State == "Combat" then
			rate *= 4 -- already looking for you
		elseif self.Alerted then
			rate *= 1.5
		end
		if dist <= AI.CloseSense then
			rate = math.max(rate, 4) -- right next to them
		end
		if not best or rate > best.Rate then
			best = { Character = character, Part = firstPart :: BasePart, Rate = rate }
		end
	end

	if best then
		local character = best.Character
		self.Awareness = math.min(1, self.Awareness + best.Rate * dt)
		self.AwareOf = character
		if self.Awareness >= 1 then
			local wasVisible = self.TargetVisible
			self.Target = character
			self.TargetPart = best.Part
			self.TargetVisible = true
			self.LastSeenPos = best.Part.Position
			self.LastSeenTime = os.clock()
			if not wasVisible then
				-- just (re)acquired: react, and the aim takes a moment to settle
				self.ReadyAt = os.clock() + rand(AI.ReactionTime) / AI.Difficulty
				self.TrackStart = os.clock()
			end
			if self.State ~= "Combat" then
				self:Log("Combat")
				self:SetSpeed("Run")
			end
			if os.clock() - self.LastRadio > 1.5 then
				self.LastRadio = os.clock()
				self:Radio(character, self.LastSeenPos)
			end
		else
			self.TargetVisible = false
			if self.Awareness > AI.SuspicionThreshold then
				self:Alert(nil, best.Part.Position, false)
				self:LookAt(best.Part.Position)
			end
		end
	else
		self.TargetVisible = false
		local decay = if self.State == "Combat" then 0.05 elseif self.State == "Suspicious" then 0.12 else 0.25
		self.Awareness = math.max(0, self.Awareness - dt * decay)
	end

	-- dead or unconscious squadmates in view
	for _, c in folder:GetChildren() do
		if c ~= self.Character and c:IsA("Model") and not c:GetAttribute("BodyFound") and isBody(c) then
			local torso = c:FindFirstChild("UpperTorso") :: BasePart?
			if torso then
				local to = torso.Position - eye
				local f = flat(to)
				if to.Magnitude <= ST.BodySpotRange and f.Magnitude > 0.1
					and math.deg(math.acos(math.clamp(facing:Dot(f.Unit), -1, 1))) <= cone
					and not sightRay(eye, to * 0.97) then
					c:SetAttribute("BodyFound", true)
					self:FoundBody(torso.Position)
				end
			end
		end
	end

	-- publish for the player's detection meter (only when it changes noticeably)
	local shown = math.floor(self.Awareness * 20 + 0.5) / 20
	local whoName = if self.AwareOf and self.Awareness > 0 then self.AwareOf.Name else ""
	if shown ~= self.ShownAwareness or whoName ~= self.ShownAwareOf then
		self.ShownAwareness, self.ShownAwareOf = shown, whoName
		self.Character:SetAttribute("Awareness", shown)
		self.Character:SetAttribute("AwareOf", whoName)
	end
end

---------------------------------------------------------------------
-- cover
---------------------------------------------------------------------
local function lineBlocked(from: Vector3, to: Vector3): (boolean, RaycastResult?)
	local result = worldRay(from, to - from)
	if not result then
		return false, nil
	end
	return (result.Position - to).Magnitude > 1.5, result
end

function Brain:ClaimedNear(pos: Vector3): boolean
	for _, mate in self.Squad do
		if mate ~= self and mate:Alive() and mate.Cover and (mate.Cover.Pos - pos).Magnitude < 5 then
			return true
		end
	end
	return false
end

--[[
	Samples spots around the enemy and keeps ones where a crouched head is hidden from the
	threat. "Low" cover: standing up gives a shot. "Corner": a step to the side gives a shot.
	opts: Retreat (prefer far from the threat), FlankSide (+1 / -1: prefer that side of the
	threat), AllowFull (spots with no shot are fine, e.g. to reload).
]]
function Brain:FindCover(threat: Vector3, opts: { [string]: any }?)
	opts = opts or {}
	local origin = self.Root.Position
	local best, bestScore = nil, -math.huge
	local toThreat = flat(threat - origin)
	local sideAxis = if toThreat.Magnitude > 0.1 then Vector3.new(-toThreat.Z, 0, toThreat.X).Unit else Vector3.xAxis
	for _, radius in { 5, 9, 14, 20, 27, AI.CoverSearchRadius } do
		for k = 0, 13 do
			local a = (k + math.random() * 0.6) / 14 * math.pi * 2
			local sample = origin + Vector3.new(math.cos(a), 0, math.sin(a)) * radius
			local ground = worldRay(sample + Vector3.new(0, 10, 0), Vector3.new(0, -25, 0))
			if not ground or ground.Normal.Y < 0.75 then
				continue
			end
			local pos = ground.Position
			-- on the same floor (not on top of a crate or a wall)
			if math.abs(pos.Y - (origin.Y - 3)) > 2.5 then
				continue
			end
			-- standing room (not inside a crate or wall)
			if worldRay(pos + Vector3.new(0, 0.5, 0), Vector3.new(0, 4.5, 0)) then
				continue
			end
			local crouchEye = pos + Vector3.new(0, 2.8, 0)
			local standEye = pos + Vector3.new(0, 4.6, 0)
			local hidden, blocker = lineBlocked(crouchEye, threat)
			if not hidden or not blocker then
				continue
			end
			-- the thing we hide behind has to be close (real cover, not a hill 50 studs away)
			if (blocker.Position - crouchEye).Magnitude > 6 then
				continue
			end
			local standVisible = not lineBlocked(standEye, threat)
			local peek: Vector3? = nil
			if not standVisible then
				local side = flat(threat - pos)
				side = if side.Magnitude > 0.1 then Vector3.new(-side.Z, 0, side.X).Unit else Vector3.xAxis
				for _, s in { 2.6, -2.6 } do
					local p = pos + side * s
					if not worldRay(p + Vector3.new(0, 1, 0), Vector3.new(0, 3.5, 0))
						and not lineBlocked(p + Vector3.new(0, 4.6, 0), threat) then
						peek = p
						break
					end
				end
			end
			if not standVisible and not peek and not opts.AllowFull then
				continue
			end
			local distThreat = flat(threat - pos).Magnitude
			local score = -flat(pos - origin).Magnitude * 1.2
			if opts.Retreat then
				score += distThreat * 1.0
			else
				score -= math.abs(distThreat - 55) * 0.35
			end
			if standVisible or peek then
				score += 12
			end
			local resistance = Ballistics.GetResistance(blocker.Instance)
			score += if resistance == nil then 8 else math.min(resistance, 3) * 3 -- concrete beats wood
			if opts.FlankSide then
				score += (pos - origin):Dot(sideAxis) * opts.FlankSide * 1.5
			end
			if self:ClaimedNear(pos) then
				score -= 60
			end
			if score > bestScore then
				best = { Pos = pos, Low = standVisible, Peek = peek }
				bestScore = score
			end
		end
	end
	return best
end

---------------------------------------------------------------------
-- shooting
---------------------------------------------------------------------
-- how badly their wounds wreck their shooting: a spread multiplier, and whether they're
-- down to one usable arm (AI.Injured)
function Brain:InjuryAim(): (number, boolean)
	local c = self.Character
	local I = AI.Injured
	local m = 1
	local armsOut = 0
	for _, side in { "Left", "Right" } do
		if c:GetAttribute("Limp" .. side .. "Arm") then
			armsOut += 1
		end
		if c:GetAttribute("Limp" .. side .. "Leg") or c:GetAttribute(side .. "LegBroken") then
			m *= I.LimpLeg
		end
	end
	if armsOut > 0 then
		m *= I.LimpArm
	end
	local humanoid = self.Humanoid
	if humanoid.MaxHealth > 0 then
		m *= 1 + I.HealthLoss * math.clamp(1 - humanoid.Health / humanoid.MaxHealth, 0, 1)
	end
	local pain = math.clamp(1 - (os.clock() - (self.LastHit or -100)) / I.PainTime, 0, 1)
	m *= 1 + I.Pain * pain
	m *= 1 + (c:GetAttribute("BleedRate") or 0) / I.BleedPerSpread
	return math.min(m, I.Max), armsOut > 0
end

function Brain:Spread(weapon): number
	local spread = AI.BaseSpread + (weapon.AimSpread or 0)
	local tracking = math.clamp(1 - (os.clock() - self.TrackStart) / AI.TrackTime, 0, 1)
	spread += AI.FirstShotSpread * tracking
	local target = self.Target
	local troot = target and target:FindFirstChild("HumanoidRootPart") :: BasePart?
	if troot and flat(troot.AssemblyLinearVelocity).Magnitude > 4 then
		spread += AI.MovingTargetSpread
	end
	if self.Moving then
		spread *= AI.MovingSpread
	end
	spread *= 1 + self.Suppression
	spread *= CharacterInfo.Multiplier(self.Character, "SpreadMultiplier")
	if (self.Character:GetAttribute("ArmWoundUntil") or 0) > workspace:GetServerTimeNow() then
		spread *= Config.Wounds.ArmSpreadMultiplier
	end
	spread *= CharacterInfo.StanceValue(self.Character, "Spread")
	spread *= (self:InjuryAim())
	return spread / AI.Difficulty
end

function Brain:FireShot(aimPoint: Vector3, climb: number): boolean
	if os.clock() < (self.StumbleUntil or 0) then
		return false -- knocked off balance
	end
	local weapon, tool = self:Weapon()
	if not weapon or not tool or tool:GetAttribute("Reloading") then
		return false
	end
	if self.Character:GetAttribute("LimpLeftArm") and self.Character:GetAttribute("LimpRightArm") then
		return false -- no working arm to hold a gun
	end
	local ammo = tool:GetAttribute("Ammo") or 0
	if ammo <= 0 then
		return false
	end
	tool:SetAttribute("Ammo", ammo - 1)
	local origin = self.Head.Position + flat(self.Root.CFrame.LookVector) * 0.6
	local toAim = aimPoint - origin
	local dist = toAim.Magnitude
	local dir = Ballistics.ZeroDirection(origin, toAim.Unit, weapon.MuzzleVelocity, weapon.Drag or 0, Config.Ballistics.Gravity, dist)
	dir = (CFrame.lookAt(Vector3.zero, dir) * CFrame.Angles(math.rad(climb), 0, 0)).LookVector
	dir = applySpread(dir, self:Spread(weapon))
	table.insert(bullets, {
		Origin = origin,
		Velocity = dir * weapon.MuzzleVelocity,
		Weapon = weapon,
		T = 0,
		Last = origin,
		State = Ballistics.NewState(weapon),
		Ignore = { self.Character },
		Shooter = self.Character,
		Name = "ENEMY " .. weapon.DisplayName,
	})
	-- everyone sees the tracer, flash and hears it (the client's cosmetic bullet path)
	Remotes.Tracer:FireAllClients(tool, origin, dir)
	Hooks.Fire("Gunshot", origin, dir, self.Character, 1)
	self.Character:SetAttribute("AimPitch", math.asin(math.clamp(dir.Y, -1, 1)))
	return true
end

-- getAim() returns the point to shoot at, or nil to stop
function Brain:Burst(getAim: () -> Vector3?)
	if self.Firing then
		return
	end
	local weapon = self:Weapon()
	if not weapon then
		return
	end
	self.Firing = true
	task.spawn(function()
		local _, oneHanded = self:InjuryAim()
		local auto = weapon.FireMode == "Auto" and not oneHanded -- one-handed: single shots
		local count = if auto then math.random(AI.BurstSize[1], AI.BurstSize[2]) else math.random(2, 3)
		local interval = if auto then 60 / weapon.RPM else math.max(60 / weapon.RPM, AI.SemiInterval)
		local climbMul = 1
		if oneHanded then
			count = math.random(AI.Injured.OneHandBurst[1], AI.Injured.OneHandBurst[2])
			interval *= AI.Injured.OneHandInterval
			climbMul = AI.Injured.OneHandClimb
		end
		local climb = 0
		for _ = 1, count do
			if not self:Alive() or CharacterInfo.IsIncapacitated(self.Character) then
				break
			end
			local aim = getAim()
			if not aim or not self:FireShot(aim, climb) then
				break
			end
			climb += AI.RecoilClimb * (weapon.Recoil.Vertical / 0.75) * 0.4 / AI.Difficulty * climbMul
			task.wait(interval)
		end
		task.wait(rand(AI.BurstPause))
		self.Firing = false
	end)
end

function Brain:Reload()
	local weapon, tool = self:Weapon()
	if not weapon or not tool or tool:GetAttribute("Reloading") then
		return
	end
	local reserve = tool:GetAttribute("Reserve") or 0
	if reserve <= 0 or (tool:GetAttribute("Ammo") or 0) >= weapon.MagSize then
		return
	end
	tool:SetAttribute("Reloading", true)
	Sounds.Play(weapon.Sounds.Reload, tool:FindFirstChild("Handle"))
	task.delay(weapon.ReloadTime * CharacterInfo.Multiplier(self.Character, "ReloadMultiplier") * 1.15, function()
		if tool.Parent == self.Character and self:Alive() then
			local current = tool:GetAttribute("Ammo") or 0
			local taken = math.min(weapon.MagSize - current, tool:GetAttribute("Reserve") or 0)
			tool:SetAttribute("Ammo", current + taken)
			tool:SetAttribute("Reserve", (tool:GetAttribute("Reserve") or 0) - taken)
		end
		tool:SetAttribute("Reloading", false)
	end)
end

---------------------------------------------------------------------
-- weapons in and out of their hands
---------------------------------------------------------------------
function Brain:Equip(tool: Tool)
	tool.Parent = self.Character
	self.Humanoid:EquipTool(tool)
	self.Tool = tool
end

-- spare magazines stay on the body (the gun only keeps its loaded magazine)
function Brain:StashSpares(tool: Tool)
	self.Spares[tool.Name] = (self.Spares[tool.Name] or 0) + (tool:GetAttribute("Reserve") or 0)
	tool:SetAttribute("Reserve", 0)
end

function Brain:DropWeapon(push: Vector3?)
	local tool = self.Tool
	self.Tool = nil
	if not tool or not tool.Parent then
		return
	end
	self:StashSpares(tool)
	local handle = tool:FindFirstChild("Handle") :: BasePart?
	local cf = handle and handle.CFrame
	makeDropped(tool)
	tool.Parent = droppedFolder
	if handle and cf then
		handle.CFrame = cf
		pcall(function()
			handle:SetNetworkOwner(nil)
		end)
		local impulse = (push or Vector3.zero) * 18 + Vector3.new(0, 6, 0)
		handle.AssemblyLinearVelocity = impulse
		handle.AssemblyAngularVelocity = Vector3.new(math.random() - 0.5, math.random() - 0.5, math.random() - 0.5) * 12
	end
	self.Disarmed = true
	self.DisarmHandled = false
	self.LastDropped = tool
	self.Character:SetAttribute("Disarmed", true)
end

function Brain:OnDisarmed()
	self.DisarmHandled = true
	if not self:Alive() or self.State == "Surrender" then
		return
	end
	self.Firing = false
	local armsGone = self.Character:GetAttribute("LimpLeftArm") and self.Character:GetAttribute("LimpRightArm")
	if self.Sidearm and not armsGone then
		self.Sidearm = false
		task.delay(AI.DrawSidearmTime, function()
			if self:Alive() and not CharacterInfo.IsIncapacitated(self.Character) and self.State ~= "Surrender" then
				local pistol = makeWeapon("Glock")
				self.DrewSidearm = true
				if pistol then
					pistol:SetAttribute("Reserve", Config.Weapons.Glock.MagSize * 2)
					self:Equip(pistol)
					self.Disarmed = false
					self.Character:SetAttribute("Disarmed", false)
				end
			end
		end)
		return
	end
	if math.random() < AI.DisarmedSurrenderChance then
		self:Surrender()
	else
		self:Flee()
	end
end

function Brain:Surrender()
	if self.State == "Surrender" then
		return
	end
	self:Stop()
	self.Firing = false
	if self.Tool then
		self:DropWeapon(nil)
	end
	self:Log("Surrender")
	self.Character:SetAttribute("Surrendered", true)
	self.Character:SetAttribute("AimPitch", 0)
	self.WantStance = "Crouch"
	self:SetStance("Crouch") -- down on their knees, hands up (ProceduralAnimator)
	self.FacePoint = nil
	if self.OnGone then
		self.OnGone(self)
	end
end

function Brain:Flee()
	self:Log("Flee")
	self.WantStance = nil
	local threat = self.LastSeenPos or self.Root.Position
	local away = flat(self.Root.Position - threat)
	away = if away.Magnitude > 0.1 then away.Unit else Vector3.xAxis
	local cover = self:FindCover(threat, { Retreat = true, AllowFull = true })
	local goal = if cover then cover.Pos else self.Root.Position + away * 60
	self:Goto(goal, "Run", function()
		self:SetStance("Crouch")
		self.WantStance = "Crouch"
	end)
end

---------------------------------------------------------------------
-- behaviour per state
---------------------------------------------------------------------
function Brain:DoPatrol()
	self.Character:SetAttribute("AimPitch", -0.35) -- muzzle down, low ready
	if self.Moving or os.clock() < self.PatrolWaitUntil then
		return
	end
	local route = self.Patrol
	if not route or #route == 0 then
		return
	end
	self.PatrolIndex = self.PatrolIndex % #route + 1
	self:Goto(route[self.PatrolIndex], "Walk", function()
		self.PatrolWaitUntil = os.clock() + 2 + math.random() * 4
		-- glance around at each stop
		local look = if self.Watch
			then self.Watch + Vector3.new(math.random(-6, 6), 0, math.random(-6, 6))
			else route[self.PatrolIndex] + Vector3.new(math.random(-20, 20), 0, math.random(-20, 20))
		self:LookAt(look)
	end)
end

function Brain:DoSuspicious()
	self.Character:SetAttribute("AimPitch", -0.1)
	if self.Investigate and not self.Moving then
		-- walk over to where the noise came from and have a look around
		local spot = self.Investigate
		self.Investigate = nil
		self:Goto(spot, "Walk", function()
			self:LookAt(spot + Vector3.new(math.random(-20, 20), 0, math.random(-20, 20)))
			self.StateSince = os.clock() - 6
		end)
		return
	end
	if self.SuspectPos then
		self:LookAt(self.SuspectPos)
	end
	if os.clock() - self.StateSince > 4 and not self.Moving and self.SuspectPos then
		-- go and have a careful look (halfway, walking)
		local here = self.Root.Position
		local goal = here:Lerp(self.SuspectPos, 0.6)
		self:Goto(goal, "Walk")
	end
	if os.clock() - self.StateSince > 14 and self.Awareness < 0.1 then
		self.SuspectPos = nil
		self:Log("Patrol")
	end
end

function Brain:DoSearch()
	self.Character:SetAttribute("AimPitch", -0.05)
	if self.TargetVisible then
		self:Log("Combat")
		return
	end
	if not self.Moving then
		local base = self.LastSeenPos or self.Root.Position
		local goal = base + Vector3.new(math.random(-14, 14), 0, math.random(-14, 14))
		self:Goto(goal, "Walk", function()
			self:LookAt(goal + Vector3.new(math.random(-30, 30), 0, math.random(-30, 30)))
		end)
	end
	if os.clock() - self.StateSince > AI.SearchTime then
		self.Target = nil
		self.Awareness = 0
		self.Cover = nil
		self:Log("Patrol")
	end
end

function Brain:TakeCover(threat: Vector3, opts)
	local cover = self:FindCover(threat, opts)
	if not cover then
		return false
	end
	self.Cover = cover
	self.InCover = false
	self.WantStance = nil
	self:Goto(cover.Pos, "Run", function()
		self.InCover = true
		self.Exposed = false
		self.PhaseUntil = os.clock() + rand(AI.HideTime)
		self.WantStance = if cover.Low then "Crouch" else nil
		self:SetStance(if cover.Low then "Crouch" else "Stand")
	end)
	return true
end

function Brain:DoCombat()
	local t = os.clock()
	local weapon, tool = self:Weapon()
	local health = self.Humanoid.Health / self.Humanoid.MaxHealth
	local threat = self.LastSeenPos or self.Root.Position

	-- badly hurt: maybe give up; otherwise fall back once
	if health < AI.SurrenderHealth and not self.SurrenderRolled then
		self.SurrenderRolled = true
		local bleeding = (self.Character:GetAttribute("BleedRate") or 0) >= 3
		if (self.Disarmed or bleeding) and math.random() < AI.SurrenderChance then
			self:Surrender()
			return
		end
	end
	if health < AI.RetreatHealth and not self.Retreated then
		self.Retreated = true
		if self:TakeCover(threat, { Retreat = true, AllowFull = true }) then
			return
		end
	end

	if not weapon or not tool then
		if not self.Disarmed then
			self.Disarmed = true
			self:OnDisarmed()
		end
		return
	end
	if self.Disarmed then
		return -- picking the gun back up
	end

	-- both legs gone: down on the ground. Fights from there (or gives up), never moves
	local legsOut = CharacterInfo.LegsOut(self.Character) >= 2
	if legsOut then
		if not self.LegsRolled then
			self.LegsRolled = true
			self.InCover, self.Cover = false, nil
			if math.random() < 0.5 then
				self:Surrender()
				return
			end
		end
		self:LookAt(threat)
		self.Character:SetAttribute("AimPitch", math.asin(math.clamp((threat - self.Head.Position).Unit.Y, -1, 1)))
		if (tool:GetAttribute("Ammo") or 0) <= 0 then
			self:Reload()
		elseif self.TargetVisible and t >= self.ReadyAt then
			self:Burst(function()
				if self.TargetVisible and self.TargetPart and self.TargetPart.Parent and aliveTarget(self.Target) then
					return self.TargetPart.Position
				end
				return nil
			end)
		end
		return
	end

	-- face the threat; pitch the gun toward them
	self:LookAt(threat)
	local aimFrom = self.Head.Position
	self.Character:SetAttribute("AimPitch", math.asin(math.clamp((threat - aimFrom).Unit.Y, -1, 1)))

	local ammo = tool:GetAttribute("Ammo") or 0
	if ammo <= 0 then
		if (tool:GetAttribute("Reserve") or 0) <= 0 then
			self.Disarmed = true -- empty gun is as good as no gun
			self:OnDisarmed()
			return
		end
		if self.InCover and self.Cover and self.Cover.Low then
			self:SetStance("Crouch")
		elseif self.Cover and self.Cover.Peek and self.Exposed then
			self.Exposed = false
			self:Goto(self.Cover.Pos, "Run")
		end
		self:Reload()
		return
	end

	-- not in cover yet: find some (once in a while), shooting if we can on the way
	if not self.InCover and not self.Moving and t - self.LastCoverSearch > 3 then
		self.LastCoverSearch = t
		self:TakeCover(threat, nil)
	end

	-- flankers work round the side every so often
	if self.Role == "Flanker" and t > self.NextFlank and not self.Moving then
		self.NextFlank = t + rand(AI.FlankEvery)
		self.FlankSide = -(self.FlankSide or 1)
		self:TakeCover(threat, { FlankSide = self.FlankSide })
		return
	end

	-- peek-and-shoot from cover
	if self.InCover and self.Cover and not self.Moving then
		if t > self.PhaseUntil then
			self.Exposed = not self.Exposed
			if self.Exposed then
				self.PhaseUntil = t + rand(AI.PeekTime)
				if self.Cover.Low then
					self:SetStance("Stand")
				elseif self.Cover.Peek then
					self.Humanoid:MoveTo(self:Clamp(self.Cover.Peek))
				end
			else
				self.PhaseUntil = t + rand(AI.HideTime) * (1 + self.Suppression)
				if self.Cover.Low then
					self:SetStance("Crouch")
				elseif self.Cover.Peek then
					self.Humanoid:MoveTo(self:Clamp(self.Cover.Pos))
				end
				if ammo < weapon.MagSize * 0.35 then
					self:Reload() -- top up while hidden
				end
			end
		end
	end

	-- shoot
	if self.TargetVisible and t >= self.ReadyAt then
		self:Burst(function()
			if self.TargetVisible and self.TargetPart and self.TargetPart.Parent and aliveTarget(self.Target) then
				return self.TargetPart.Position
			end
			return nil
		end)
	elseif not self.TargetVisible and t - self.LastSeenTime < AI.SuppressTime and self.Role ~= "Flanker" then
		-- suppressive fire where they went to ground, if the line gets reasonably close
		local point = threat + Vector3.new(0, 0.5, 0)
		local result = worldRay(aimFrom, point - aimFrom)
		if not result or (result.Position - point).Magnitude < 6 then
			self:Burst(function()
				if not self.TargetVisible and os.clock() - self.LastSeenTime < AI.SuppressTime then
					return point + Vector3.new(math.random() - 0.5, math.random() - 0.5, math.random() - 0.5) * 2
				end
				return nil
			end)
		end
	end

	-- lost them for a while: go looking
	if not self.TargetVisible and t - self.LastSeenTime > AI.SearchAfter then
		self.InCover = false
		self.Cover = nil
		self.WantStance = nil
		self:Log("Search")
	end
end

---------------------------------------------------------------------
-- main loop
---------------------------------------------------------------------
function Brain:Think(dt: number)
	if self.Character:GetAttribute("TakenDown") then
		-- someone's got them from behind
		self.MoveToken += 1
		self.Moving = false
		self.Firing = false
		return
	end
	if CharacterInfo.IsIncapacitated(self.Character) then
		self.Moving = false
		self.Firing = false
		self.WasOut = true
		return
	end
	if self.WasOut then
		self.WasOut = false
		if self.Character:GetAttribute("ChokedOut") then
			-- came round after being choked: raises the alarm
			self.Character:SetAttribute("ChokedOut", nil)
			self.Awareness = 0.6
			self:FoundBody(self.Root.Position)
		end
	end
	if self.State == "Surrender" then
		return
	end
	if os.clock() < (self.StumbleUntil or 0) then
		self.Firing = false -- staggering from a hit: no moving on, no shooting
		return
	end
	-- back on their feet without a gun (knocked down / tased): grab it again if it's right
	-- there and nobody's looking, otherwise sidearm / flee / surrender
	if self.Disarmed and not self.DisarmHandled then
		self.DisarmHandled = true
		local dropped = self.LastDropped
		local handle = dropped and dropped.Parent == droppedFolder and dropped:FindFirstChild("Handle") :: BasePart?
		if dropped and handle and (handle.Position - self.Root.Position).Magnitude < 14 and not self.TargetVisible then
			self:Goto(handle.Position, "Run", function()
				if dropped.Parent == droppedFolder and (handle.Position - self.Root.Position).Magnitude < 5 then
					dropped:SetAttribute("Reserve", self.Spares[dropped.Name] or 0)
					self.Spares[dropped.Name] = nil
					rearm(dropped)
					self:Equip(dropped)
					self.Disarmed = false
					self.Character:SetAttribute("Disarmed", false)
				else
					self:OnDisarmed()
				end
			end)
		else
			self:OnDisarmed()
		end
	end
	self.Suppression = math.max(0, self.Suppression - dt * AI.SuppressionDecay)
	self:Perceive(dt)
	if self.Target and not aliveTarget(self.Target) then
		-- they went down: stop shooting at them
		self.Target, self.TargetPart, self.TargetVisible = nil, nil, false
		if self.State == "Combat" then
			self:Log("Search")
		end
	end
	if self.State == "Patrol" then
		self:DoPatrol()
	elseif self.State == "Suspicious" then
		self:DoSuspicious()
	elseif self.State == "Combat" then
		self:DoCombat()
	elseif self.State == "Search" then
		self:DoSearch()
	elseif self.State == "Flee" then
		self.Character:SetAttribute("AimPitch", -0.6)
		if self.TargetVisible and os.clock() - self.StateSince > 4 and math.random() < 0.05 then
			self:Surrender() -- cornered and seen again
		end
	end
	-- turn on the spot to face whatever we're looking at (walking turns the body by itself)
	self.Humanoid.AutoRotate = self.Moving and not (self.State == "Combat" and self.TargetVisible)
end

-- smooth turning, every frame for every brain
RunService.Heartbeat:Connect(function(dt)
	for _, brain in brains do
		local point = brain.FacePoint
		if point and brain:Alive() and not brain.Humanoid.AutoRotate and not CharacterInfo.IsIncapacitated(brain.Character)
			and brain.State ~= "Surrender" and not brain.Character:GetAttribute("TakenDown") and not brain.Root.Anchored then
			local root = brain.Root
			local want = flat(point - root.Position)
			if want.Magnitude > 0.5 then
				local current = flat(root.CFrame.LookVector)
				local angle = math.atan2(current:Cross(want.Unit).Y, current:Dot(want.Unit))
				local step = math.clamp(angle, -AI.TurnSpeed * dt, AI.TurnSpeed * dt)
				root.CFrame = root.CFrame * CFrame.Angles(0, step, 0)
			end
		end
	end
end)

---------------------------------------------------------------------
-- events from the rest of the combat system
---------------------------------------------------------------------
-- distance from point p to the ray (o, d) in front of o
-- distance from p to the bullet's path (origin o, unit direction d), which ends at maxAlong
local function rayDistance(p: Vector3, o: Vector3, d: Vector3, maxAlong: number?): number
	local along = (p - o):Dot(d)
	if along < 0 or (maxAlong and along > maxAlong + 2) then
		return math.huge
	end
	return ((o + d * along) - p).Magnitude
end

Hooks.On("Gunshot", function(origin: Vector3, direction: Vector3, shooter: Model?, loudness: number)
	local shooterIsPlayer = shooter ~= nil and Players:GetPlayerFromCharacter(shooter) ~= nil
	local shooterBrain = shooter and brains[shooter]
	-- the round only cracks past people along its real flight, up to the first solid wall
	local unit = if direction.Magnitude > 0 then direction.Unit else Vector3.zAxis
	local wallHit = if shooterIsPlayer then worldRay(origin, unit * 1500) else nil
	local flight = if wallHit then (wallHit.Position - origin).Magnitude else 1500
	local suppressed = loudness < 0.5
	for character, brain in brains do
		if character == shooter or not brain:Alive() or brain.State == "Surrender" then
			continue
		end
		local dist = (brain.Head.Position - origin).Magnitude
		if shooterIsPlayer then
			-- a round cracking past: suppressed, and they know roughly where it came from
			if rayDistance(brain.Head.Position, origin, unit, flight) < AI.SuppressRadius then
				brain.Suppression = math.min(1.5, brain.Suppression + 0.35)
				if suppressed then
					-- a quiet near miss: they know they're being shot at and roughly from where,
					-- but not who or exactly where
					brain:Alert(nil, origin + Vector3.new(math.random(-8, 8), 0, math.random(-8, 8)), false)
					brain.Awareness = math.max(brain.Awareness, 0.7)
				else
					brain:Alert(shooter, origin, true)
				end
			elseif dist <= AI.GunshotHearing * loudness then
				brain:Alert(nil, origin, false)
				brain.SuspectPos = origin
			end
		elseif shooterBrain and shooterBrain.Target and dist <= AI.RadioRange then
			-- a squadmate is shooting at something
			brain:Alert(shooterBrain.Target, shooterBrain.LastSeenPos or origin, true)
		end
	end
end)

-- a noise (thrown rock, bottle, glass, door, a scuffle): the nearest enemy who hears it comes
-- to look; anyone else who hears it turns that way. Walls muffle it (half the range).
Hooks.On("Noise", function(position: Vector3, radius: number, source: Model?)
	local nearest, nearestDist = nil, math.huge
	for character, brain in brains do
		if character == source or not brain:Alive() or brain.State == "Surrender" or brain.State == "Combat"
			or CharacterInfo.IsIncapacitated(character) or character:GetAttribute("TakenDown") then
			continue
		end
		local d = (brain.Head.Position - position).Magnitude
		local r = radius
		if worldRay(brain.Head.Position, position - brain.Head.Position) then
			r *= 0.5
		end
		if d <= r then
			brain:Alert(nil, position, false)
			brain.SuspectPos = position
			brain:LookAt(position)
			if d < nearestDist then
				nearest, nearestDist = brain, d
			end
		end
	end
	if nearest then
		nearest.Investigate = position
		if nearest.State == "Search" then
			nearest:Log("Suspicious")
		end
	end
end)

Hooks.On("Hit", function(character: Model, info, result)
	local brain = brains[character]
	if not brain or not brain:Alive() then
		return
	end
	brain.Suppression = math.min(1.5, brain.Suppression + 0.6)
	-- every hit makes them stumble: a step or two back along the shot, a beat where they
	-- can't move on or shoot, and their aim has to settle again afterwards
	if not CharacterInfo.IsIncapacitated(character) and CharacterInfo.GetStance(character) ~= "Prone"
		and not character:GetAttribute("TakenDown") then
		local damage = (typeof(result) == "table" and tonumber(result.Damage)) or 15
		local strength = math.clamp(damage / 35, 0.4, 1.3)
		local dir = if typeof(info.Direction) == "Vector3" then flat(info.Direction) else Vector3.zero
		if dir.Magnitude < 0.1 then
			dir = -flat(brain.Root.CFrame.LookVector)
		end
		dir = dir.Unit
		brain.MoveToken += 1 -- drop whatever path they were on
		brain.Moving = false
		brain.Firing = false
		brain.StumbleUntil = os.clock() + 0.3 + 0.45 * strength
		brain.ReadyAt = math.max(brain.ReadyAt, brain.StumbleUntil + 0.15)
		brain.TrackStart = os.clock()
		brain.Humanoid:MoveTo(brain.Root.Position) -- stop walking; NpcMotion carries them back a step
	end
	brain.LastHit = os.clock() -- pain: their aim goes to pieces for a few seconds (AI.Injured)
	local attacker: Player? = info.Attacker
	local attackerChar = attacker and attacker.Character
	if attackerChar then
		local head = attackerChar:FindFirstChild("Head") :: BasePart?
		brain:Alert(attackerChar, if head then head.Position else brain.Root.Position, true)
	end
	-- a hit in the hand or arm can make them let go of the gun
	local part = info.Part
	if part and brain.Tool and not CharacterInfo.IsIncapacitated(character) then
		local name = part.Name
		local chance = 0
		if string.find(name, "Hand") then
			chance = AI.DropChance.Hand
		elseif string.find(name, "LowerArm") then
			chance = AI.DropChance.LowerArm
		elseif string.find(name, "UpperArm") then
			chance = AI.DropChance.UpperArm
		end
		if character:GetAttribute("LimpRightArm")
			or (character:GetAttribute("LimpLeftArm") and character:GetAttribute("LimpRightArm")) then
			chance = 1
		end
		if math.random() < chance then
			brain:DropWeapon(info.Direction)
			brain:OnDisarmed()
		end
	end
end)

Hooks.On("WeaponShot", function(character: Model, part: BasePart, direction: Vector3, attacker: Player?)
	local brain = brains[character]
	if not brain or not brain:Alive() or not brain.Tool then
		return
	end
	Sounds.Play("BulletImpact", part.Position)
	if attacker then
		Remotes.Feedback:FireClient(attacker, "Hit", false, { Zone = "WEAPON SHOT OUT OF HANDS", Damage = 0, Killed = false, Armor = false })
		local head = attacker.Character and attacker.Character:FindFirstChild("Head") :: BasePart?
		if head then
			brain:Alert(attacker.Character, head.Position, true)
		end
	end
	brain:DropWeapon(if direction.Magnitude > 0 then direction.Unit else nil)
	brain:OnDisarmed()
end)

Hooks.On("Incapacitated", function(character: Model)
	local brain = brains[character]
	if brain then
		brain:Stop()
		brain.Firing = false
		if brain.Tool then
			brain:DropWeapon(Vector3.new(math.random() - 0.5, 0, math.random() - 0.5))
		end
	end
end)

---------------------------------------------------------------------
-- spawning
---------------------------------------------------------------------
local function addPart(character: Model, partName: string, name: string, grow: Vector3, color: Color3, material: Enum.Material)
	local body = character:FindFirstChild(partName) :: BasePart?
	if not body then
		return
	end
	local p = Instance.new("Part")
	p.Name = name
	p.Size = body.Size + grow
	p.CFrame = body.CFrame
	p.Color = color
	p.Material = material
	p.CanCollide = false
	p.CanTouch = false
	p.CanQuery = false
	p.Massless = true
	p.Parent = character
	local weld = Instance.new("WeldConstraint")
	weld.Part0 = body
	weld.Part1 = p
	weld.Parent = p
end

local function addLabel(brain: Brain)
	local head = brain.Head
	local gui = Instance.new("BillboardGui")
	gui.Name = "AILabel"
	gui.Size = UDim2.fromOffset(160, 40)
	gui.StudsOffset = Vector3.new(0, 2.6, 0)
	gui.AlwaysOnTop = false
	gui.MaxDistance = 120
	gui.Parent = head
	local text = Instance.new("TextLabel")
	text.Size = UDim2.fromScale(1, 1)
	text.BackgroundTransparency = 1
	text.Font = Enum.Font.GothamBold
	text.TextSize = 13
	text.TextColor3 = Color3.fromRGB(255, 120, 110)
	text.TextStrokeTransparency = 0.4
	text.Parent = gui
	local function refresh()
		local h = brain.Humanoid
		text.Text = string.format("%s  [%s]\nHP %d%s", brain.Name, brain.Character:GetAttribute("AIState") or "?",
			math.ceil(h.Health), if brain.Character:GetAttribute("Disarmed") then "  DISARMED" else "")
	end
	brain.Character.AttributeChanged:Connect(refresh)
	brain.Humanoid.HealthChanged:Connect(refresh)
	refresh()
end

function EnemyAI.Spawn(def): Brain?
	local description = Instance.new("HumanoidDescription")
	local skin = def.Skin or Color3.fromRGB(204, 170, 140)
	description.HeadColor = skin
	description.LeftArmColor = skin
	description.RightArmColor = skin
	description.TorsoColor = Color3.fromRGB(58, 52, 44)
	description.LeftLegColor = Color3.fromRGB(40, 38, 36)
	description.RightLegColor = Color3.fromRGB(40, 38, 36)
	local character = Players:CreateHumanoidModelFromDescription(description, Enum.HumanoidRigType.R15)
	character.Name = "Enemy - " .. def.Name
	local humanoid = character:FindFirstChildOfClass("Humanoid") :: Humanoid
	humanoid.DisplayDistanceType = Enum.HumanoidDisplayDistanceType.None
	character:SetAttribute("NPC", true)
	character:SetAttribute("Hostile", true)
	character:SetAttribute("VestArmor", def.Vest or 0)
	character:SetAttribute("HelmetArmor", def.Helmet or 0)

	-- look the part: shirt, red armband, vest / helmet if armored
	addPart(character, "LeftUpperArm", "Armband", Vector3.new(0.08, -0.7, 0.08), Color3.fromRGB(170, 30, 30), Enum.Material.Fabric)
	if def.Vest then
		addPart(character, "UpperTorso", "ArmorVisual", Vector3.new(0.3, 0.1, 0.4), Color3.fromRGB(70, 66, 50), Enum.Material.Fabric)
		addPart(character, "LowerTorso", "ArmorVisual", Vector3.new(0.3, 0.1, 0.4), Color3.fromRGB(70, 66, 50), Enum.Material.Fabric)
	end
	if def.Helmet then
		addPart(character, "Head", "ArmorVisual", Vector3.new(0.25, 0.1, 0.25), Color3.fromRGB(60, 58, 46), Enum.Material.SmoothPlastic)
	end

	-- spawn on a clear spot: a body that starts inside a bunk, crate or wall is shot out of it
	local spawnAt = def.Position
	do
		local params = OverlapParams.new()
		params.FilterType = Enum.RaycastFilterType.Exclude
		params.FilterDescendantsInstances = { folder }
		params.RespectCanCollide = true
		local function clear(p: Vector3): boolean
			-- the body from the knees up (the feet stand on the floor)
			return #workspace:GetPartBoundsInBox(CFrame.new(p + Vector3.new(0, 0.3, 0)), Vector3.new(2.2, 4.4, 1.4), params) == 0
		end
		if not clear(spawnAt) then
			local found = false
			for radius = 1, 8 do
				for i = 0, 11 do
					local a = i * math.pi / 6
					local p = spawnAt + Vector3.new(math.cos(a), 0, math.sin(a)) * radius
					if clear(p) then
						spawnAt, found = p, true
						break
					end
				end
				if found then
					break
				end
			end
		end
	end
	character:PivotTo(CFrame.new(spawnAt) * CFrame.Angles(0, def.Yaw or 0, 0))
	character.Parent = folder
	local root = character:FindFirstChild("HumanoidRootPart") :: BasePart
	root:SetNetworkOwner(nil)
	-- enemies never jump (the stance system restores jump from these base values)
	humanoid:SetAttribute("BaseWalkSpeed", AI.WalkSpeed)
	humanoid:SetAttribute("BaseJumpPower", 0)
	humanoid:SetAttribute("BaseJumpHeight", 0)
	humanoid:SetAttribute("BaseHipHeight", humanoid.HipHeight)
	humanoid.UseJumpPower = true
	humanoid.JumpPower = 0
	humanoid.JumpHeight = 0
	humanoid:SetStateEnabled(Enum.HumanoidStateType.Jumping, false)
	humanoid:SetStateEnabled(Enum.HumanoidStateType.Climbing, false) -- no climbing bunks into the sky
	CharacterState.Setup(character)

	local brain: Brain = setmetatable({
		Name = def.Name,
		Character = character,
		Humanoid = humanoid,
		Root = root,
		Head = character:FindFirstChild("Head"),
		Role = def.Role or "Rifleman",
		Squad = def.Squad or {},
		Patrol = def.Patrol,
		Watch = def.Watch, -- static guards: where they look while at their post
		PatrolIndex = 0,
		PatrolWaitUntil = os.clock() + math.random() * 3,
		Sidearm = def.Sidearm == true,
		State = "Patrol",
		StateSince = os.clock(),
		Awareness = 0,
		Spares = {},
		Home = def.Position,
		Area = def.Area, -- { Min: Vector3, Max: Vector3 }: they never leave this box (chasing, searching, flanking)
		DefendRadius = def.DefendRadius, -- post holders stay within this many studs of Home
		Suppression = 0,
		LastSeenTime = -100,
		LastRadio = -100,
		LastCoverSearch = -100,
		NextFlank = os.clock() + rand(AI.FlankEvery),
		ReadyAt = 0,
		TrackStart = 0,
		MoveToken = 0,
		Moving = false,
		Firing = false,
		Disarmed = false,
		PhaseUntil = 0,
	}, Brain)
	table.insert(brain.Squad, brain)
	brains[character] = brain
	character:SetAttribute("AIState", "Patrol")

	local tool = makeWeapon(def.Weapon or "M4")
	if tool then
		brain:Equip(tool)
	end
	if AI.ShowState and Config.Tags.Allowed then
		addLabel(brain)
	end

	humanoid.Died:Connect(function()
		brain.MoveToken += 1
		-- spare magazines go in a pouch on the ground (the gun keeps only what's loaded in it)
		if brain.Tool then
			brain:StashSpares(brain.Tool)
		end
		for name, rounds in brain.Spares do
			dropAmmo(brain.Root.Position, name, rounds)
		end
		if def.Sidearm and not brain.DrewSidearm then
			dropAmmo(brain.Root.Position, "Glock", Config.Weapons.Glock.MagSize * 2) -- the holstered pistol's mags
		end
		if brain.Tool then
			brain:DropWeapon(Vector3.zero)
		end
		brains[character] = nil
		local index = table.find(brain.Squad, brain)
		if index then
			table.remove(brain.Squad, index)
		end
		if brain.OnGone and brain.State ~= "Surrender" then
			brain.OnGone(brain)
		end
		task.delay(20, function()
			character:Destroy()
		end)
	end)

	task.spawn(function()
		local last = os.clock()
		while brain:Alive() do
			local t = os.clock()
			local ok, err = pcall(brain.Think, brain, t - last)
			if not ok then
				warn("[EnemyAI] " .. brain.Name .. ": " .. tostring(err))
			end
			last = t
			task.wait(AI.ThinkInterval)
		end
	end)
	return brain
end

-- removes an enemy for good (the spawner calls this before bringing a replacement)
function EnemyAI.Despawn(brain: Brain)
	brain.MoveToken += 1
	brains[brain.Character] = nil
	local index = table.find(brain.Squad, brain)
	if index then
		table.remove(brain.Squad, index)
	end
	if brain.Character.Parent then
		brain.Character:Destroy()
	end
end

function EnemyAI.GetBrain(character: Model): Brain?
	return brains[character]
end

return EnemyAI
