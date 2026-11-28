--[[
	CombatServer / CharacterState
	Per-character combat state: setup, stance poses (crouch / prone), walk speed and jumping
	(stance x injuries x leg wounds), knockouts and incapacitation (unequip + ragdoll).

	Stance poses are placeholders built by bending the R15 joints from the server, so they
	replicate to everyone and the hitboxes really move. Swap in real animations later.
]]

local ReplicatedStorage = game:GetService("ReplicatedStorage")

local GunSystem = ReplicatedStorage:WaitForChild("GunSystem")
local Config = require(GunSystem.Config)
local CharacterInfo = require(GunSystem.CharacterInfo)
local Joints = require(GunSystem.Joints)
local Poses = require(GunSystem.Poses)
local Ragdoll = require(script.Parent.Ragdoll)

local CharacterState = {}

local function now(): number
	return workspace:GetServerTimeNow()
end

local function getHumanoid(character: Model): Humanoid?
	return character:FindFirstChildOfClass("Humanoid")
end

---------------------------------------------------------------------
-- setup
---------------------------------------------------------------------
function CharacterState.Setup(character: Model)
	local humanoid = character:WaitForChild("Humanoid", 10) :: Humanoid?
	if not humanoid then
		return
	end
	humanoid.BreakJointsOnDeath = false -- we ragdoll instead
	humanoid.RequiresNeck = false
	character:SetAttribute("Stance", "Stand")

	humanoid.Died:Connect(function()
		-- never ragdoll out of a crouch / prone / lean pose
		CharacterState.ResetPose(character)
		Ragdoll.Enable(character)
		local tag = humanoid:FindFirstChild("creator")
		local killer = if tag and tag:IsA("ObjectValue") and tag.Value and tag.Value:IsA("Player") then tag.Value else nil
		require(script.Parent.Hooks).Fire("Killed", character, killer)
	end)

	-- a downed/unconscious character can't pull a weapon back out
	character.ChildAdded:Connect(function(child)
		if child:IsA("Tool") and CharacterInfo.IsIncapacitated(character) then
			task.defer(function()
				if humanoid.Health > 0 then
					humanoid:UnequipTools()
				end
			end)
		end
	end)
end

local function captureBase(humanoid: Humanoid)
	if humanoid:GetAttribute("BaseWalkSpeed") == nil then
		humanoid:SetAttribute("BaseWalkSpeed", humanoid.WalkSpeed)
		humanoid:SetAttribute("BaseJumpPower", humanoid.JumpPower)
		humanoid:SetAttribute("BaseJumpHeight", humanoid.JumpHeight)
		humanoid:SetAttribute("BaseHipHeight", humanoid.HipHeight)
	end
end

---------------------------------------------------------------------
-- movement
---------------------------------------------------------------------
function CharacterState.Refresh(character: Model)
	local humanoid = getHumanoid(character)
	if not humanoid or humanoid.Health <= 0 then
		return
	end
	captureBase(humanoid)

	local base = humanoid:GetAttribute("BaseWalkSpeed") or 16
	local legSlow = humanoid:GetAttribute("LegSlow") or 0
	local speed = base
		* CharacterInfo.StanceValue(character, "Speed")
		* CharacterInfo.Multiplier(character, "SpeedMultiplier")
		* (1 - legSlow)
	local canJump = CharacterInfo.GetStance(character) == "Stand" and not CharacterInfo.Flag(character, "NoJump")

	-- both legs out of action: you can't stand, you drag yourself along on the ground
	if CharacterInfo.LegsOut(character) >= 2 and not CharacterInfo.IsIncapacitated(character) then
		CharacterState.AddPersistentInjury(character, "LegsOut")
		canJump = false
		if CharacterInfo.GetStance(character) ~= "Prone" and not character:GetAttribute("ForcingProne") then
			character:SetAttribute("ForcingProne", true)
			task.defer(function()
				CharacterState.SetStance(character, "Prone")
				character:SetAttribute("ForcingProne", nil)
			end)
		end
		speed = base * Config.Stances.Prone.Speed * 0.6
	end
	if character:GetAttribute("Dragging") then
		speed *= Config.Stealth.DragSpeed
		canJump = false
	end
	if character:GetAttribute("TakedownLock") then
		speed = 0 -- locked in a takedown (either side of it)
		canJump = false
	end

	if CharacterInfo.IsIncapacitated(character) then
		speed = 0
		canJump = false
	end

	humanoid.WalkSpeed = speed
	humanoid.JumpPower = if canJump then humanoid:GetAttribute("BaseJumpPower") or 50 else 0
	humanoid.JumpHeight = if canJump then humanoid:GetAttribute("BaseJumpHeight") or 7.2 else 0
end

---------------------------------------------------------------------
-- stance poses
---------------------------------------------------------------------
-- The rest pose of each joint. It's stored ON the joint (attribute OriginalC0) the first time
-- we see it and always read back from there: a weak-keyed table can silently lose entries when
-- Roblox collects an Instance's Lua wrapper, and re-capturing then would record whatever pose
-- the character is in (e.g. prone) as its "rest" pose, leaving it stuck lying flat.
local originalC0: { [Instance]: CFrame } = {}

local function motor(character: Model, partName: string, jointName: string): Joints.Joint?
	local j = Joints.Find(character, partName, jointName)
	if j then
		local saved = j:GetAttribute("OriginalC0")
		if typeof(saved) == "CFrame" then
			originalC0[j] = saved
		else
			originalC0[j] = Joints.GetC0(j)
			j:SetAttribute("OriginalC0", originalC0[j]) -- lets clients animate relative to the rest pose
			j.Destroying:Connect(function()
				originalC0[j] = nil
			end)
		end
	end
	return j
end

local JOINTS = {
	Root = { "LowerTorso", "Root" },
	Waist = { "UpperTorso", "Waist" },
	Neck = { "Head", "Neck" },
	LeftHip = { "LeftUpperLeg", "LeftHip" },
	RightHip = { "RightUpperLeg", "RightHip" },
	LeftKnee = { "LeftLowerLeg", "LeftKnee" },
	RightKnee = { "RightLowerLeg", "RightKnee" },
}

local PRONE_HIP_HEIGHT = 1 -- the invisible root keeps hovering this high while prone
local PRONE_TORSO_HEIGHT = 0.8 -- where the lying torso's centre ends up

-- body parts that would scrape the floor while prone
local PRONE_BODY = { "UpperTorso", "LowerTorso", "Head" }

--[[
	Prone: the real body parts stop colliding (lying flat they would dig into the floor and
	the physics would launch the character), and one flat box welded under the root takes
	over collisions so you still can't crawl through walls.
]]
local function setProneCollision(character: Model, prone: boolean)
	local root = character:FindFirstChild("HumanoidRootPart") :: BasePart?
	local existing = root and root:FindFirstChild("ProneCollider")
	if prone then
		for _, name in PRONE_BODY do
			local part = character:FindFirstChild(name) :: BasePart?
			if part then
				if part:GetAttribute("StandCollide") == nil then
					part:SetAttribute("StandCollide", part.CanCollide)
				end
				part.CanCollide = false
			end
		end
		if root and not existing then
			local half = root.Size.Y / 2
			local box = Instance.new("Part")
			box.Name = "ProneCollider"
			box.Size = Vector3.new(2, 0.7, 5)
			box.Transparency = 1
			box.CanCollide = true
			box.CanQuery = false -- bullets hit the real body parts, not this
			box.CanTouch = false
			box.Massless = true
			-- bottom edge 0.3 studs above the floor, body length centred a little forward
			box.CFrame = root.CFrame * CFrame.new(0, -half + 0.3 + 0.35, -0.6)
			local weld = Instance.new("WeldConstraint")
			weld.Part0 = root
			weld.Part1 = box
			weld.Parent = box
			box.Parent = root
		end
	else
		for _, name in PRONE_BODY do
			local part = character:FindFirstChild(name) :: BasePart?
			if part and part:GetAttribute("StandCollide") ~= nil then
				part.CanCollide = part:GetAttribute("StandCollide")
				part:SetAttribute("StandCollide", nil)
			end
		end
		if existing then
			existing:Destroy()
		end
	end
end

local function applyPose(character: Model, humanoid: Humanoid, stance: string)
	local joints = {}
	for key, path in JOINTS do
		joints[key] = motor(character, path[1], path[2])
	end
	if not joints.Root then
		return -- not an R15 rig; stances only change speed/handling
	end

	-- reset to the original pose
	for _, m in joints do
		Joints.SetC0(m, originalC0[m])
	end
	local baseHip = humanoid:GetAttribute("BaseHipHeight") or humanoid.HipHeight
	setProneCollision(character, false) -- clean up any collider left by older versions

	-- every rotation here is written in the parent part's space (X = right, Y = up, Z = back)
	local function pose(key: string, rotation: CFrame)
		local j = joints[key]
		if j then
			Joints.SetC0(j, Joints.RotatedC0(Joints.GetC0(j), rotation))
		end
	end

	if stance == "Crouch" then
		local L1, L2 = Poses.LegLengths(character)
		for key, angle in Poses.Crouch(L1, L2) do
			pose(key, CFrame.Angles(angle, 0, 0))
		end
		humanoid.HipHeight = math.max(0.2, baseHip - Poses.CrouchDrop(L1, L2))
	elseif stance == "Prone" then
		local root = character:FindFirstChild("HumanoidRootPart") :: BasePart?
		local half = if root then root.Size.Y / 2 else 1
		-- The Humanoid still needs a real hip height to stand on the floor (at 0 it falls
		-- through and gets flung), so the root keeps hovering and the body is laid flat
		-- below it: torso centre ~0.8 studs off the floor, clear of the ground.
		local drop = (PRONE_HIP_HEIGHT + half) - PRONE_TORSO_HEIGHT
		local rootC0 = Joints.RotatedC0(originalC0[joints.Root], CFrame.Angles(math.rad(-90), 0, 0))
		Joints.SetC0(joints.Root, CFrame.new(0, -drop, 0) * rootC0)
		pose("Neck", CFrame.Angles(math.rad(75), 0, 0)) -- look forward, not at the floor
		humanoid.HipHeight = PRONE_HIP_HEIGHT
	else
		humanoid.HipHeight = baseHip
	end

	-- lean (Q / E): roll the upper body sideways at the waist
	local lean = character:GetAttribute("Lean") or 0
	if lean ~= 0 and stance ~= "Prone" then
		-- a positive roll about Z tips the top of the body toward -X (the character's left).
		-- The pelvis tips too (hips counter-rotated so the legs stay planted), then the waist
		-- rolls further: the head and shoulders clear the corner, the feet stay behind it.
		pose("Root", CFrame.Angles(0, 0, -lean * Poses.LeanHip))
		pose("LeftHip", CFrame.Angles(0, 0, lean * Poses.LeanHip))
		pose("RightHip", CFrame.Angles(0, 0, lean * Poses.LeanHip))
		pose("Waist", CFrame.Angles(0, 0, -lean * Poses.LeanAngle))
		pose("Neck", CFrame.Angles(0, 0, lean * (Poses.LeanAngle + Poses.LeanHip) * 0.45)) -- eyes nearer level
	end
end

function CharacterState.SetStance(character: Model, stance: string): boolean
	local humanoid = getHumanoid(character)
	if not humanoid or not Config.Stances[stance] then
		return false
	end
	if CharacterInfo.IsIncapacitated(character) and stance ~= "Stand" then
		return false
	end
	if CharacterInfo.LegsOut(character) >= 2 and not CharacterInfo.IsIncapacitated(character) then
		stance = "Prone" -- can't get up on two useless legs
	end
	captureBase(humanoid)
	character:SetAttribute("Stance", stance)
	if stance == "Prone" then
		character:SetAttribute("Lean", 0)
	end
	applyPose(character, humanoid, stance)
	CharacterState.Refresh(character)
	return true
end

-- lean: -1 = left (Q), 0 = none, 1 = right (E)
function CharacterState.SetLean(character: Model, lean: number): boolean
	local humanoid = getHumanoid(character)
	if not humanoid or CharacterInfo.IsIncapacitated(character) then
		return false
	end
	if CharacterInfo.GetStance(character) == "Prone" then
		lean = 0
	end
	if (character:GetAttribute("Lean") or 0) == lean then
		return true
	end
	captureBase(humanoid)
	character:SetAttribute("Lean", lean)
	applyPose(character, humanoid, CharacterInfo.GetStance(character))
	return true
end

-- Back to a plain standing skeleton (used before any ragdoll so it starts from a sane pose).
function CharacterState.ResetPose(character: Model)
	local humanoid = getHumanoid(character)
	if not humanoid then
		return
	end
	character:SetAttribute("Stance", "Stand")
	character:SetAttribute("Lean", 0)
	applyPose(character, humanoid, "Stand")
end

---------------------------------------------------------------------
-- incapacitation (downed / unconscious)
---------------------------------------------------------------------
function CharacterState.Incapacitate(character: Model)
	local humanoid = getHumanoid(character)
	if not humanoid then
		return
	end
	-- NPCs drop their weapon as a physical prop (EnemyAI listens)
	require(script.Parent.Hooks).Fire("Incapacitated", character)
	humanoid:UnequipTools()
	-- go back to the standing skeleton first so the ragdoll starts from a sane pose
	CharacterState.ResetPose(character)
	Ragdoll.Enable(character)
	CharacterState.Refresh(character)
end

-- Called when a character should get back up (revived, or woke up).
function CharacterState.Recover(character: Model)
	local humanoid = getHumanoid(character)
	if not humanoid or humanoid.Health <= 0 or CharacterInfo.IsIncapacitated(character) then
		return
	end
	Ragdoll.Disable(character)
	CharacterState.SetStance(character, "Stand")
end

-- Unconscious for `duration` seconds (blunt head hit, grenade blast). Wakes up on its own.
function CharacterState.Knockout(character: Model, duration: number, concussion: boolean)
	local humanoid = getHumanoid(character)
	if not humanoid or humanoid.Health <= 0 or character:GetAttribute("Downed") then
		return
	end
	local untilTime = math.max(character:GetAttribute("UnconsciousUntil") or 0, now() + duration)
	character:SetAttribute("UnconsciousUntil", untilTime)
	if concussion then
		character:SetAttribute("ConcussionUntil", now() + duration + Config.Injuries.Concussion.Duration)
	end
	if not character:GetAttribute("Unconscious") then
		character:SetAttribute("Unconscious", true)
		CharacterState.Incapacitate(character)
	end

	task.delay(duration + 0.05, function()
		if humanoid.Parent and humanoid.Health > 0 and (character:GetAttribute("UnconsciousUntil") or 0) <= now() then
			character:SetAttribute("Unconscious", false)
			CharacterState.Recover(character)
		end
	end)
end

---------------------------------------------------------------------
-- injuries list
---------------------------------------------------------------------
function CharacterState.AddPersistentInjury(character: Model, name: string)
	local stored = character:GetAttribute("Injuries")
	local list = if typeof(stored) == "string" and stored ~= "" then string.split(stored, ",") else {}
	if not table.find(list, name) then
		table.insert(list, name)
		character:SetAttribute("Injuries", table.concat(list, ","))
	end
end

return CharacterState
