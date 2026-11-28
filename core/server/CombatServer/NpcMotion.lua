--[[
	CombatServer / NpcMotion
	Body motion for EVERY non-player character (enemies, test dummies, anything with a
	Humanoid that isn't a player):

	  * Walking: Roblox's R15 idle / walk / run animations, played from the server and sped to
	    match how fast they move. (The Animate LocalScript a rig comes with never runs on a
	    server-owned NPC, so without this they slide around.) Crouch-walking and crawling stay
	    with ProceduralAnimator.
	  * Stumbling: every hit carries them a step or two back along the shot (more for harder
	    hits, stopping short of walls) and makes the client flinch bigger. Standing dummies
	    walk back to their spot afterwards. Enemy AI adds its own beat of not moving / shooting.
]]

local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")

local GunSystem = ReplicatedStorage:WaitForChild("GunSystem")
local CharacterInfo = require(GunSystem.CharacterInfo)
local Hooks = require(script.Parent.Hooks)

local NpcMotion = {}

local DEFAULT_ANIMS = {
	Idle = "rbxassetid://507766388",
	Walk = "rbxassetid://507777826",
	Run = "rbxassetid://507767714",
}

type Npc = {
	Character: Model,
	Humanoid: Humanoid,
	Root: BasePart,
	Tracks: { [string]: AnimationTrack },
	Playing: string?,
	Home: Vector3,
	StumbleToken: number,
}

local npcs: { [Model]: Npc } = {}

local function isPlayer(model: Model): boolean
	return Players:GetPlayerFromCharacter(model) ~= nil
end

local function register(model: Model)
	if npcs[model] or isPlayer(model) then
		return
	end
	local humanoid = model:FindFirstChildOfClass("Humanoid")
	local root = model:FindFirstChild("HumanoidRootPart") :: BasePart?
	if not humanoid or not root or humanoid.RigType ~= Enum.HumanoidRigType.R15 then
		return
	end
	local animator = humanoid:FindFirstChildOfClass("Animator")
	if not animator then
		animator = Instance.new("Animator")
		animator.Parent = humanoid
	end
	local animate = model:FindFirstChild("Animate")
	local function idOf(folderName: string, fallback: string): string
		local f = animate and animate:FindFirstChild(folderName)
		local a = f and f:FindFirstChildOfClass("Animation")
		return if a and a.AnimationId ~= "" then a.AnimationId else fallback
	end
	local ids = {
		Idle = idOf("idle", DEFAULT_ANIMS.Idle),
		Walk = idOf("walk", DEFAULT_ANIMS.Walk),
		Run = idOf("run", DEFAULT_ANIMS.Run),
	}
	if animate and animate:IsA("LocalScript") then
		animate:Destroy() -- never runs on an NPC
	end
	-- NPCs never climb: Roblox lets a Humanoid climb anything ladder-like in front of it
	-- (stacked bunk rails, shelving, a fence), and an NPC that starts climbing can keep going
	-- straight up into the sky
	humanoid:SetStateEnabled(Enum.HumanoidStateType.Climbing, false)
	local tracks = {}
	for key, id in ids do
		local anim = Instance.new("Animation")
		anim.AnimationId = id
		local ok, track = pcall(function()
			return (animator :: Animator):LoadAnimation(anim)
		end)
		if ok and track then
			track.Looped = true
			track.Priority = if key == "Idle" then Enum.AnimationPriority.Idle else Enum.AnimationPriority.Movement
			tracks[key] = track
		end
	end
	npcs[model] = {
		Character = model,
		Humanoid = humanoid,
		Root = root,
		Tracks = tracks,
		Playing = nil,
		Home = root.Position,
		StumbleToken = 0,
	}
	model.AncestryChanged:Connect(function()
		if not model:IsDescendantOf(workspace) then
			npcs[model] = nil
		end
	end)
end

local function play(npc: Npc, key: string?, speed: number)
	if npc.Playing ~= key then
		for k, track in npc.Tracks do
			if k ~= key and track.IsPlaying then
				track:Stop(0.2)
			end
		end
		if key and npc.Tracks[key] then
			npc.Tracks[key]:Play(0.2)
		end
		npc.Playing = key
	end
	if key and npc.Tracks[key] then
		npc.Tracks[key]:AdjustSpeed(speed)
	end
end

local function animate(npc: Npc)
	local c = npc.Character
	if npc.Humanoid.Health <= 0 or CharacterInfo.IsIncapacitated(c) or c:GetAttribute("Ragdolled")
		or c:GetAttribute("TakenDown") or c:GetAttribute("Surrendered")
		or CharacterInfo.GetStance(c) ~= "Stand" then
		play(npc, nil, 1) -- crouch-walk / crawl / ragdoll are handled elsewhere
		return
	end
	local v = npc.Root.AssemblyLinearVelocity
	local speed = Vector3.new(v.X, 0, v.Z).Magnitude
	if speed < 0.6 then
		play(npc, "Idle", 1)
	elseif speed < 11 then
		play(npc, "Walk", math.clamp(speed / 9, 0.5, 1.4))
	else
		play(npc, "Run", math.clamp(speed / 15, 0.7, 1.4))
	end
end

---------------------------------------------------------------------
-- stumbling
---------------------------------------------------------------------
local rayParams = RaycastParams.new()
rayParams.FilterType = Enum.RaycastFilterType.Exclude

function NpcMotion.Stumble(character: Model, direction: Vector3, strength: number)
	local npc = npcs[character]
	if not npc then
		return
	end
	local root, humanoid = npc.Root, npc.Humanoid
	if root.Anchored or humanoid.Health <= 0 or CharacterInfo.IsIncapacitated(character)
		or CharacterInfo.GetStance(character) == "Prone" or character:GetAttribute("TakenDown") then
		return
	end
	local dir = Vector3.new(direction.X, 0, direction.Z)
	if dir.Magnitude < 0.1 then
		dir = -Vector3.new(root.CFrame.LookVector.X, 0, root.CFrame.LookVector.Z)
	end
	dir = dir.Unit
	local distance = 1.2 + 2.2 * strength
	local ignore: { Instance } = { character }
	for _, folderName in { "Enemies", "Dummies" } do
		local f = workspace:FindFirstChild(folderName)
		if f then
			table.insert(ignore, f)
		end
	end
	for _, p in Players:GetPlayers() do
		if p.Character then
			table.insert(ignore, p.Character)
		end
	end
	rayParams.FilterDescendantsInstances = ignore
	local wall = workspace:Raycast(root.Position, dir * (distance + 1.2), rayParams)
	if wall then
		distance = math.max(0, (wall.Position - root.Position).Magnitude - 1.2)
	end
	-- a bigger flinch on their body (clients animate it from these)
	character:SetAttribute("HitStrength", (character:GetAttribute("HitStrength") or 1) * 1.8)

	npc.StumbleToken += 1
	local token = npc.StumbleToken
	task.spawn(function()
		-- pushed by physics (never teleported), so walls, sandbags and crates stop the body
		-- instead of it ending up inside them and being shot out at high speed
		local duration = 0.25
		local old = root:FindFirstChild("StumblePush")
		if old then
			old:Destroy()
		end
		local attachment = root:FindFirstChild("RootRigAttachment") or root:FindFirstChildOfClass("Attachment")
		if distance > 0.05 and attachment then
			local push = Instance.new("LinearVelocity")
			push.Name = "StumblePush"
			push.Attachment0 = attachment :: Attachment
			push.RelativeTo = Enum.ActuatorRelativeTo.World
			push.VelocityConstraintMode = Enum.VelocityConstraintMode.Plane
			push.PrimaryTangentAxis = Vector3.xAxis
			push.SecondaryTangentAxis = Vector3.zAxis
			push.PlaneVelocity = Vector2.new(dir.X, dir.Z) * (distance / duration)
			push.ForceLimitMode = Enum.ForceLimitMode.Magnitude
			push.MaxForce = root.AssemblyMass * 400
			push.Parent = root
			local t0 = os.clock()
			while os.clock() - t0 < duration and token == npc.StumbleToken and humanoid.Health > 0 and root.Parent do
				RunService.Heartbeat:Wait()
			end
			push:Destroy()
		end
		-- a standing dummy (no AI, no patrol) walks back to its spot
		if character:GetAttribute("NPC") or character:GetAttribute("Patrols") then
			return
		end
		task.wait(1)
		if token == npc.StumbleToken and humanoid.Health > 0 and not CharacterInfo.IsIncapacitated(character)
			and (root.Position - npc.Home).Magnitude > 0.5 then
			humanoid:MoveTo(npc.Home)
		end
	end)
end

---------------------------------------------------------------------
-- fling guard: whatever the cause (a body spawned inside something, a ragdoll fighting
-- itself, an explosion), no NPC body part may fly or spin at absurd speeds
---------------------------------------------------------------------
local MAX_SPEED = 55 -- studs/s (a sprint is ~16-20, a grenade shove ~30)
local MAX_UP = 22 -- upward studs/s
local MAX_SPIN = 14 -- rad/s

local function guard(npc: Npc)
	for _, part in npc.Character:GetChildren() do
		if part:IsA("BasePart") and not part.Anchored and part.AssemblyRootPart == part then
			local v = part.AssemblyLinearVelocity
			local changed = false
			if v.Y > MAX_UP then
				v = Vector3.new(v.X, MAX_UP * 0.3, v.Z)
				changed = true
			end
			if v.Magnitude > MAX_SPEED then
				v = v.Unit * MAX_SPEED * 0.5
				changed = true
			end
			if changed then
				part.AssemblyLinearVelocity = v
			end
			local w = part.AssemblyAngularVelocity
			if w.Magnitude > MAX_SPIN then
				part.AssemblyAngularVelocity = w.Unit * MAX_SPIN * 0.5
			end
		end
	end
end

---------------------------------------------------------------------
function NpcMotion.Init()
	local function consider(d: Instance)
		if d:IsA("Humanoid") and d.Parent and d.Parent:IsA("Model") then
			local model = d.Parent :: Model
			task.defer(function()
				if model.Parent then
					register(model)
				end
			end)
		end
	end
	for _, d in workspace:GetDescendants() do
		consider(d)
	end
	workspace.DescendantAdded:Connect(consider)

	RunService.Heartbeat:Connect(function()
		for _, npc in npcs do
			guard(npc)
		end
	end)

	local acc = 0
	RunService.Heartbeat:Connect(function(dt)
		acc += dt
		if acc < 0.1 then
			return
		end
		acc = 0
		for _, npc in npcs do
			local ok, err = pcall(animate, npc)
			if not ok then
				warn("[NpcMotion] " .. tostring(err))
			end
		end
	end)

	Hooks.On("Hit", function(character: Model, info, result)
		if not npcs[character] then
			return
		end
		local damage = (typeof(result) == "table" and tonumber(result.Damage)) or 15
		local strength = math.clamp(damage / 35, 0.4, 1.3)
		local dir = if typeof(info.Direction) == "Vector3" then info.Direction else Vector3.zero
		NpcMotion.Stumble(character, dir, strength)
	end)
end

return NpcMotion
