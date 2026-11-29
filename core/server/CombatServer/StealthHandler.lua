--[[
	CombatServer / StealthHandler
	  * Suppressors: Remotes.Attachment(tool, "Suppressor") toggles the can on a gun after
	    Config.Stealth.AttachTime (you're busy screwing it on). Tool attribute "Suppressed".
	  * Takedowns: Remotes.Takedown() grabs the nearest NPC you're standing behind.
	    Empty hands or a gun: chokehold, they go out cold. Knife out: a silent kill.
	    Both of you are locked in place while it happens.
	  * Dragging bodies: Remotes.Drag() grabs the nearest dead / unconscious body (or lets go).
	  * Noise: anything can call Hooks.Fire("Noise", position, radius, sourceCharacter); EnemyAI
	    listens. This file also turns a few world events into noise.
]]

local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local GunSystem = ReplicatedStorage:WaitForChild("GunSystem")
local Config = require(GunSystem.Config)
local CharacterInfo = require(GunSystem.CharacterInfo)
local GunModels = require(GunSystem.GunModels)
local HitResolver = require(GunSystem.HitResolver)
local Sounds = require(GunSystem.Sounds)
local Remotes = GunSystem:WaitForChild("Remotes")

local Damage = require(script.Parent.Damage)
local CharacterState = require(script.Parent.CharacterState)
local Hooks = require(script.Parent.Hooks)
local Util = require(script.Parent.Util)

local S = Config.Stealth

local StealthHandler = {}

local function now(): number
	return workspace:GetServerTimeNow()
end

local function rootOf(character: Model?): BasePart?
	return character and character:FindFirstChild("HumanoidRootPart") :: BasePart?
end

-- every non-player character (enemies, test dummies)
local function npcs(): { Model }
	local list = {}
	for _, folderName in { "Enemies", "Dummies" } do
		local f = workspace:FindFirstChild(folderName)
		if f then
			for _, c in f:GetChildren() do
				if c:IsA("Model") and c:FindFirstChildOfClass("Humanoid") then
					table.insert(list, c)
				end
			end
		end
	end
	return list
end

---------------------------------------------------------------------
-- suppressors
---------------------------------------------------------------------
local attaching: { [Tool]: boolean } = setmetatable({}, { __mode = "k" }) :: any

local function onAttachment(player: Player, tool: any, kind: any)
	if kind ~= "Suppressor" then
		return
	end
	local weapon = Util.GetEquipped(player, tool, Config.Weapons)
	if not weapon or not S.Suppressors[tool.Name] or attaching[tool] then
		return
	end
	if GunModels.AttachmentsOf(tool).Muzzle ~= "Suppressor" then
		return -- no can fitted in the loadout
	end
	attaching[tool] = true
	local on = not tool:GetAttribute("Suppressed")
	Sounds.Play("SuppressorScrew", tool:FindFirstChild("Handle"))
	task.delay(S.AttachTime, function()
		attaching[tool] = nil
		if tool.Parent ~= player.Character then
			return -- put away mid-way: nothing changes
		end
		tool:SetAttribute("Suppressed", on)
		GunModels.SetSuppressor(tool, on)
	end)
end

---------------------------------------------------------------------
-- takedowns
---------------------------------------------------------------------
local lastTakedown: { [Player]: number } = {}

-- the NPC you're standing behind, if any
local function findVictim(attacker: Model): Model?
	local root = rootOf(attacker)
	if not root then
		return nil
	end
	local best, bestDist = nil, S.TakedownRange
	local rear = math.cos(math.rad(S.TakedownRearAngle))
	for _, c in npcs() do
		local h = c:FindFirstChildOfClass("Humanoid")
		local r = rootOf(c)
		-- attribute Friendly (an escort, a hostage): never a takedown target
		if h and r and h.Health > 0 and not CharacterInfo.IsIncapacitated(c) and not c:GetAttribute("TakedownLock") and not c:GetAttribute("Friendly")
			and not c:GetAttribute("Surrendered") then
			local offset = Vector3.new(root.Position.X - r.Position.X, 0, root.Position.Z - r.Position.Z)
			local dist = offset.Magnitude
			local look = Vector3.new(r.CFrame.LookVector.X, 0, r.CFrame.LookVector.Z)
			-- behind them: the way to you is roughly opposite to the way they face
			if dist < bestDist and dist > 0.1 and look.Magnitude > 0.1 and look.Unit:Dot(offset.Unit) <= -rear then
				best, bestDist = c, dist
			end
		end
	end
	return best
end

local function setLock(character: Model, on: boolean)
	character:SetAttribute("TakedownLock", if on then true else nil)
	CharacterState.Refresh(character)
end

local function humanoidTag(humanoid: Humanoid, player: Player)
	local old = humanoid:FindFirstChild("creator")
	if old then
		old:Destroy()
	end
	local tag = Instance.new("ObjectValue")
	tag.Name = "creator"
	tag.Value = player
	tag.Parent = humanoid
end

local function onTakedown(player: Player)
	local attacker = player.Character
	local aRoot = rootOf(attacker)
	local aHum = attacker and attacker:FindFirstChildOfClass("Humanoid")
	if not attacker or not aRoot or not aHum or aHum.Health <= 0 or CharacterInfo.IsIncapacitated(attacker)
		or attacker:GetAttribute("TakedownLock") or CharacterInfo.GetStance(attacker) == "Prone" then
		return
	end
	if lastTakedown[player] and os.clock() - lastTakedown[player] < S.TakedownCooldown then
		return
	end
	local victim = findVictim(attacker)
	if not victim then
		Remotes.Feedback:FireClient(player, "Stealth", nil, "GET BEHIND THEM (closer)")
		return
	end
	lastTakedown[player] = os.clock()
	local vRoot = rootOf(victim) :: BasePart
	local vHum = victim:FindFirstChildOfClass("Humanoid") :: Humanoid
	local tool = attacker:FindFirstChildOfClass("Tool")
	local knife = tool ~= nil and tool.Name == "Knife"
	local kind = if knife then "Knife" else "Choke"
	local duration = if knife then S.KnifeTime else S.ChokeTime

	-- both locked: you step in tight behind them
	if not knife then
		aHum:UnequipTools() -- both arms round the neck
	end
	setLock(attacker, true)
	setLock(victim, true)
	CharacterState.SetStance(attacker, "Stand")
	CharacterState.SetLean(attacker, 0)
	if CharacterInfo.GetStance(victim) ~= "Prone" then
		CharacterState.SetStance(victim, "Stand")
	end
	aRoot.CFrame = vRoot.CFrame * CFrame.new(0, 0, 1.15)
	vRoot.Anchored = true
	local t = now()
	attacker:SetAttribute("TakedownKind", kind)
	attacker:SetAttribute("TakedownStart", t)
	victim:SetAttribute("TakenDownKind", kind)
	victim:SetAttribute("TakenDownStart", t)
	victim:SetAttribute("TakenDown", true)
	if not knife then
		Sounds.Play("Choke", vRoot)
	end
	Hooks.Fire("Noise", vRoot.Position, S.TakedownNoise, attacker)

	task.delay(duration, function()
		vRoot.Anchored = false
		setLock(attacker, false)
		setLock(victim, false)
		attacker:SetAttribute("TakedownKind", nil)
		victim:SetAttribute("TakenDownKind", nil)
		victim:SetAttribute("TakenDown", nil)
		if not victim.Parent or vHum.Health <= 0 then
			return
		end
		if CharacterInfo.IsIncapacitated(attacker) or aHum.Health <= 0 then
			-- you went down mid-way: they break free, knowing exactly where you are
			Hooks.Fire("Gunshot", aRoot.Position, Vector3.yAxis, attacker, 0.05)
			return
		end
		if knife then
			Sounds.Play("KnifeHit", vRoot)
			humanoidTag(vHum, player)
			vHum:SetAttribute("LastHit", "TAKEDOWN (KNIFE)")
			Damage.Kill(victim, vHum)
			Remotes.Feedback:FireClient(player, "Hit", false, { Zone = "SILENT TAKEDOWN", Damage = 0, Killed = true, Armor = false })
		else
			victim:SetAttribute("ChokedOut", true)
			vHum:SetAttribute("LastHit", "CHOKED OUT")
			CharacterState.Knockout(victim, S.ChokeKnockout, false)
			Remotes.Feedback:FireClient(player, "Hit", false, { Zone = "CHOKED OUT", Damage = 0, Killed = false, Armor = false })
		end
	end)
end


---------------------------------------------------------------------
-- dragging bodies
---------------------------------------------------------------------
type Drag = { Body: Model, Instances: { Instance }, Connections: { RBXScriptConnection } }
local drags: { [Player]: Drag } = {}

local function isBody(c: Model): boolean
	local h = c:FindFirstChildOfClass("Humanoid")
	return h ~= nil and (h.Health <= 0 or c:GetAttribute("Unconscious") == true or c:GetAttribute("Downed") == true)
end

local function setOwner(body: Model, player: Player?)
	for _, p in body:GetChildren() do
		if p:IsA("BasePart") and not p.Anchored then
			pcall(function()
				p:SetNetworkOwner(player)
			end)
		end
	end
end

local function release(player: Player)
	local d = drags[player]
	if not d then
		return
	end
	drags[player] = nil
	for _, c in d.Connections do
		c:Disconnect()
	end
	for _, i in d.Instances do
		i:Destroy()
	end
	if d.Body.Parent then
		d.Body:SetAttribute("DraggedBy", nil)
		setOwner(d.Body, nil)
	end
	local character = player.Character
	if character then
		character:SetAttribute("Dragging", nil)
		CharacterState.Refresh(character)
	end
end

--[[
	Dragging: both hands on the collar, so your weapon is put away (drawing one lets go).
	The body is pulled to a point behind you by an AlignPosition that only acts on the body
	(no reaction force), and it doesn't collide with you, so it can't trip, tilt or drag
	your character around.
]]
local function onDrag(player: Player)
	if drags[player] then
		release(player)
		return
	end
	local character = player.Character
	local root = rootOf(character)
	local humanoid = character and character:FindFirstChildOfClass("Humanoid")
	if not character or not root or not humanoid or CharacterInfo.IsIncapacitated(character)
		or character:GetAttribute("TakedownLock") or CharacterInfo.GetStance(character) == "Prone" then
		return
	end
	local best, bestDist = nil, S.DragRange
	for _, c in npcs() do
		local torso = c:FindFirstChild("UpperTorso") :: BasePart?
		if torso and isBody(c) and not c:GetAttribute("DraggedBy") then
			local d = (torso.Position - root.Position).Magnitude
			if d < bestDist then
				best, bestDist = c, d
			end
		end
	end
	if not best then
		Remotes.Feedback:FireClient(player, "Stealth", nil, "NO BODY IN REACH")
		return
	end
	local body = best :: Model
	local torso = body:FindFirstChild("UpperTorso") :: BasePart
	humanoid:UnequipTools()

	local instances: { Instance } = {}
	local a0 = Instance.new("Attachment")
	a0.Name = "DragGrip"
	a0.Position = Vector3.new(0, 0.6, 0) -- by the collar
	a0.Parent = torso
	table.insert(instances, a0)
	local a1 = Instance.new("Attachment")
	a1.Name = "DragPoint"
	a1.Position = Vector3.new(0, -1.9, 3.2) -- low, just behind you
	a1.Parent = root
	table.insert(instances, a1)
	local align = Instance.new("AlignPosition")
	align.Name = "DragPull"
	align.Attachment0 = a0
	align.Attachment1 = a1
	align.ReactionForceEnabled = false -- pulls the body, never you
	align.MaxForce = 20000
	align.MaxVelocity = 30
	align.Responsiveness = 18
	align.Parent = torso
	table.insert(instances, align)
	-- the body passes through you
	for _, bp in body:GetDescendants() do
		if bp:IsA("BasePart") then
			for _, cp in character:GetDescendants() do
				if cp:IsA("BasePart") then
					local nc = Instance.new("NoCollisionConstraint")
					nc.Part0 = bp
					nc.Part1 = cp
					nc.Parent = bp
					table.insert(instances, nc)
				end
			end
		end
	end

	local d: Drag = { Body = body, Instances = instances, Connections = {} }
	drags[player] = d
	-- drawing a weapon lets go of the body
	table.insert(d.Connections, character.ChildAdded:Connect(function(child)
		if child:IsA("Tool") then
			release(player)
		end
	end))
	body:SetAttribute("DraggedBy", player.Name)
	setOwner(body, player) -- smooth on your screen while you pull it
	character:SetAttribute("Dragging", true)
	CharacterState.Refresh(character)
	-- let go automatically if either of you is gone, you go down / prone, or the body gets up
	task.spawn(function()
		while drags[player] == d do
			if not body.Parent or not character.Parent or CharacterInfo.IsIncapacitated(character)
				or not isBody(body) or CharacterInfo.GetStance(character) == "Prone" then
				release(player)
				break
			end
			task.wait(0.25)
		end
	end)
end

---------------------------------------------------------------------
function StealthHandler.Init()
	Remotes.Attachment.OnServerEvent:Connect(onAttachment)
	Remotes.Takedown.OnServerEvent:Connect(onTakedown)
	Remotes.Drag.OnServerEvent:Connect(onDrag)
	Players.PlayerRemoving:Connect(function(player)
		release(player)
		lastTakedown[player] = nil
	end)
	-- your tool goes away (put away / dropped): no suppressor change in progress
	Players.PlayerAdded:Connect(function(player)
		player.CharacterRemoving:Connect(function()
			release(player)
		end)
	end)
	for _, player in Players:GetPlayers() do
		player.CharacterRemoving:Connect(function()
			release(player)
		end)
	end
end

return StealthHandler
