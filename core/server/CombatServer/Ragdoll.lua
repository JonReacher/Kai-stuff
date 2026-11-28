--[[
	CombatServer / Ragdoll
	Turns a character's joints (Motor6D or the newer AnimationConstraint) into loose ball sockets, and back.

	Details that make it actually fall instead of freezing:
	  * each socket's attachments are rotated so their main axis runs ALONG the limb
	    (a ball socket's cone limit is measured around the attachment's X axis)
	  * invisible collider parts are welded to every body part so limbs hit the floor
	    (Humanoids keep resetting CanCollide on R15 limbs), with no-collision pairs
	    between neighbouring limbs so the body doesn't fight itself
	  * PlatformStand + Physics state so the Humanoid stops trying to balance
	For player characters the owning client also switches state (Ragdoll remote).
]]

local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local PhysicsService = game:GetService("PhysicsService")

-- While ragdolled, a body's own parts never collide with each other (only with the world).
-- Overlapping limbs (arms folded across the chest by the gun hold, a vest shell round the
-- torso) otherwise push apart violently and launch the body into the sky.
local RAGDOLL_GROUP = "RagdollBody"
pcall(function()
	PhysicsService:RegisterCollisionGroup(RAGDOLL_GROUP)
end)
pcall(function()
	PhysicsService:CollisionGroupSetCollidable(RAGDOLL_GROUP, RAGDOLL_GROUP, false)
end)

-- the parts of a real R6 / R15 body (everything else on the character, like armbands,
-- vest shells or hitboxes, gets no ragdoll collider)
local BODY_PARTS = {
	Head = true, UpperTorso = true, LowerTorso = true, Torso = true,
	LeftUpperArm = true, LeftLowerArm = true, LeftHand = true,
	RightUpperArm = true, RightLowerArm = true, RightHand = true,
	LeftUpperLeg = true, LeftLowerLeg = true, LeftFoot = true,
	RightUpperLeg = true, RightLowerLeg = true, RightFoot = true,
	["Left Arm"] = true, ["Right Arm"] = true, ["Left Leg"] = true, ["Right Leg"] = true,
}

local function setBodyGroup(character: Model, on: boolean)
	for _, d in character:GetDescendants() do
		if d:IsA("BasePart") and not d:FindFirstAncestorOfClass("Tool") then
			if on then
				if d:GetAttribute("PrevCollisionGroup") == nil then
					d:SetAttribute("PrevCollisionGroup", d.CollisionGroup)
				end
				d.CollisionGroup = RAGDOLL_GROUP
			elseif d:GetAttribute("PrevCollisionGroup") ~= nil then
				d.CollisionGroup = d:GetAttribute("PrevCollisionGroup")
				d:SetAttribute("PrevCollisionGroup", nil)
			end
		end
	end
end

local GunSystem = ReplicatedStorage:WaitForChild("GunSystem")
local Remotes = GunSystem:WaitForChild("Remotes")
local Joints = require(GunSystem:WaitForChild("Joints"))

local Ragdoll = {}

-- Root stays rigid so the HumanoidRootPart rides along with the lower torso.
local KEEP = { Root = true, RootJoint = true }

-- joints whose child part sits ABOVE the joint (the rest hang below it)
local POINTS_UP = { Neck = true, Waist = true }

local LIMITS = {
	Neck = { Upper = 40, Twist = 30 },
	Waist = { Upper = 25, Twist = 15 },
	LeftShoulder = { Upper = 80, Twist = 40 },
	RightShoulder = { Upper = 80, Twist = 40 },
	LeftElbow = { Upper = 70, Twist = 5 },
	RightElbow = { Upper = 70, Twist = 5 },
	LeftWrist = { Upper = 30, Twist = 10 },
	RightWrist = { Upper = 30, Twist = 10 },
	LeftHip = { Upper = 50, Twist = 20 },
	RightHip = { Upper = 50, Twist = 20 },
	LeftKnee = { Upper = 70, Twist = 5 },
	RightKnee = { Upper = 70, Twist = 5 },
	LeftAnkle = { Upper = 25, Twist = 5 },
	RightAnkle = { Upper = 25, Twist = 5 },
}

-- rotates an attachment so its X axis points down (-Y) or up (+Y) the limb
local ALONG_DOWN = CFrame.Angles(0, 0, -math.pi / 2)
local ALONG_UP = CFrame.Angles(0, 0, math.pi / 2)

function Ragdoll.IsRagdolled(character: Model): boolean
	return character:GetAttribute("Ragdolled") == true
end

local function makeCollider(part: BasePart): BasePart
	local c = Instance.new("Part")
	c.Name = "RagdollCollider"
	c.Size = Vector3.new(math.max(0.2, part.Size.X * 0.8), math.max(0.2, part.Size.Y * 0.8), math.max(0.2, part.Size.Z * 0.8))
	c.CFrame = part.CFrame
	c.Transparency = 1
	c.CanCollide = true
	c.CanQuery = false -- bullets and raycasts ignore it
	c.CanTouch = false
	c.Massless = true
	c.Parent = part
	local weld = Instance.new("WeldConstraint")
	weld.Part0 = part
	weld.Part1 = c
	weld.Parent = c
	return c
end

local function noCollide(a: BasePart, b: BasePart, parent: Instance, name: string?)
	local n = Instance.new("NoCollisionConstraint")
	n.Name = name or "RagdollNoCollide"
	n.Part0 = a
	n.Part1 = b
	n.Parent = parent
end

function Ragdoll.Enable(character: Model)
	local humanoid = character:FindFirstChildOfClass("Humanoid")
	if not humanoid or Ragdoll.IsRagdolled(character) then
		return
	end
	character:SetAttribute("Ragdolled", true)
	humanoid.AutoRotate = false

	-- colliders first
	local colliders: { [BasePart]: BasePart } = {}
	for _, part in character:GetChildren() do
		if part:IsA("BasePart") and BODY_PARTS[part.Name] then
			colliders[part] = makeCollider(part)
		end
	end

	for _, joint in character:GetDescendants() do
		if Joints.IsJoint(joint) and not KEEP[joint.Name] and joint.Enabled
			and not joint:FindFirstAncestorOfClass("Tool") and not joint:FindFirstAncestorOfClass("Accessory") then
			local j = joint :: Joints.Joint
			local p0, p1 = Joints.Part0(j), Joints.Part1(j)
			if p0 and p1 then
				local builtIn = Joints.BuiltInSocket(j)
				if builtIn then
					-- newer avatars ship with a ball socket on every joint: just make sure it's on
					builtIn:SetAttribute("RagdollPrevEnabled", builtIn.Enabled)
					builtIn.Enabled = true
				else
					local along = if POINTS_UP[j.Name] then ALONG_UP else ALONG_DOWN
					local a0 = Instance.new("Attachment")
					a0.Name = "RagdollAttachment"
					a0.CFrame = Joints.GetC0(j) * along
					a0.Parent = p0
					local a1 = Instance.new("Attachment")
					a1.Name = "RagdollAttachment"
					a1.CFrame = Joints.GetC1(j) * along
					a1.Parent = p1

					local limit = LIMITS[j.Name] or { Upper = 45, Twist = 20 }
					local socket = Instance.new("BallSocketConstraint")
					socket.Name = "RagdollJoint"
					socket.Attachment0 = a0
					socket.Attachment1 = a1
					socket.LimitsEnabled = true
					socket.UpperAngle = limit.Upper
					socket.TwistLimitsEnabled = true
					socket.TwistLowerAngle = -limit.Twist
					socket.TwistUpperAngle = limit.Twist
					socket.Parent = p1
					noCollide(p0, p1, socket)
				end

				-- neighbours' colliders shouldn't fight each other
				if colliders[p0] and colliders[p1] then
					local holder = colliders[p1]
					noCollide(colliders[p0], colliders[p1], holder)
					noCollide(colliders[p0], p1, holder)
					noCollide(p0, colliders[p1], holder)
				end

				j:SetAttribute("RagdollDisabled", true)
				Joints.SetEnabled(j, false)
			end
		end
	end

	setBodyGroup(character, true)
	humanoid.PlatformStand = true
	local player = Players:GetPlayerFromCharacter(character)
	if player then
		Remotes.Ragdoll:FireClient(player, true)
	elseif humanoid.Health > 0 then
		humanoid:SetStateEnabled(Enum.HumanoidStateType.GettingUp, false)
		humanoid:ChangeState(Enum.HumanoidStateType.Physics)
	end

	-- a small shove so they topple instead of balancing on the spot
	local torso = character:FindFirstChild("UpperTorso") or character:FindFirstChild("Torso")
	if torso and torso:IsA("BasePart") and not player then
		local push = Vector3.new(math.random() - 0.5, 0, math.random() - 0.5)
		push = if push.Magnitude > 0.01 then push.Unit else Vector3.new(1, 0, 0)
		torso:ApplyImpulse(push * torso.AssemblyMass * 8)
	end
end

---------------------------------------------------------------------
-- limp limbs (one arm or leg flops while the rest of the body works)
---------------------------------------------------------------------
local LIMB_JOINTS = {
	Leg = { { "UpperLeg", "Hip" }, { "LowerLeg", "Knee" }, { "Foot", "Ankle" } },
	Arm = { { "UpperArm", "Shoulder" }, { "LowerArm", "Elbow" }, { "Hand", "Wrist" } },
}

-- Returns true if the limb just went limp (false if it already was / couldn't).
function Ragdoll.SetLimp(character: Model, side: string, limb: string): boolean
	local key = "Limp" .. side .. limb
	if character:GetAttribute(key) or not LIMB_JOINTS[limb] then
		return false
	end
	local any = false
	for _, pair in LIMB_JOINTS[limb] do
		local j = Joints.Find(character, side .. pair[1], side .. pair[2])
		if j and (j :: any).Enabled then
			local p0, p1 = Joints.Part0(j), Joints.Part1(j)
			local builtIn = Joints.BuiltInSocket(j)
			if builtIn then
				builtIn.Enabled = true
			elseif p0 and p1 then
				local along = ALONG_DOWN
				local a0 = Instance.new("Attachment")
				a0.Name = "LimpAttachment"
				a0.CFrame = Joints.GetC0(j) * along
				a0.Parent = p0
				local a1 = Instance.new("Attachment")
				a1.Name = "LimpAttachment"
				a1.CFrame = Joints.GetC1(j) * along
				a1.Parent = p1
				local limit = LIMITS[j.Name] or { Upper = 45, Twist = 20 }
				local socket = Instance.new("BallSocketConstraint")
				socket.Name = "LimpJoint"
				socket.Attachment0 = a0
				socket.Attachment1 = a1
				socket.LimitsEnabled = true
				socket.UpperAngle = limit.Upper
				socket.TwistLimitsEnabled = true
				socket.TwistLowerAngle = -limit.Twist
				socket.TwistUpperAngle = limit.Twist
				socket.Parent = p1
				noCollide(p0, p1, socket, "LimpNoCollide")
			end
			-- a light collider so the dead limb drags along the floor instead of sinking into it
			if p1 and not p1:FindFirstChild("LimpCollider") then
				local c = makeCollider(p1)
				c.Name = "LimpCollider"
				c.Size *= 0.75
				c.CustomPhysicalProperties = PhysicalProperties.new(0.7, 0.05, 0, 1, 1)
				for _, other in character:GetChildren() do
					if other:IsA("BasePart") and other ~= p1 then
						noCollide(c, other, c, "LimpNoCollide") -- never fights the rest of the body
					end
				end
			end
			j:SetAttribute("LimpDisabled", true)
			Joints.SetEnabled(j, false)
			any = true
		end
	end
	if any then
		character:SetAttribute(key, true)
	end
	return any
end

function Ragdoll.Disable(character: Model)
	local humanoid = character:FindFirstChildOfClass("Humanoid")
	if not humanoid or not Ragdoll.IsRagdolled(character) or humanoid.Health <= 0 then
		return
	end
	character:SetAttribute("Ragdolled", false)

	for _, d in character:GetDescendants() do
		if d.Name == "RagdollJoint" or d.Name == "RagdollAttachment" or d.Name == "RagdollCollider" or d.Name == "RagdollNoCollide" then
			d:Destroy()
		elseif Joints.IsJoint(d) and d:GetAttribute("RagdollDisabled") then
			d:SetAttribute("RagdollDisabled", nil)
			Joints.SetEnabled(d :: any, true)
		elseif d:IsA("BallSocketConstraint") and d:GetAttribute("RagdollPrevEnabled") ~= nil then
			d.Enabled = d:GetAttribute("RagdollPrevEnabled")
			d:SetAttribute("RagdollPrevEnabled", nil)
		end
	end
	setBodyGroup(character, false)
	humanoid.AutoRotate = true
	humanoid.PlatformStand = false

	local player = Players:GetPlayerFromCharacter(character)
	if player then
		Remotes.Ragdoll:FireClient(player, false)
	else
		humanoid:SetStateEnabled(Enum.HumanoidStateType.GettingUp, true)
		humanoid:ChangeState(Enum.HumanoidStateType.GettingUp)
	end
end

return Ragdoll
