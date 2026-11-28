--[[
	GunSystem / ProceduralAnimator (client only, cosmetic)
	Animates every R15 character on this client by writing the joints' Transform (Motor6D or
	AnimationConstraint, via the Joints module) after Roblox's
	own animations each frame (RunService.Stepped). Nothing here changes hitboxes - the server
	poses the joints (Motor6D.C0) for crouch / prone, and this layers motion on top:

	  * smooth easing into and out of crouch / prone (blends the server's C0 change)
	  * crouch-walk and prone-crawl cycles driven by movement speed
	  * flinch / stagger when hit (torso jerks along the bullet's direction, legs buckle)
	  * a hand pressed on the wound (two-bone arm IK) while the wound is fresh or serious

	Reads character attributes the server sets: Stance, Ragdolled, HitTime, HitDir, HitPart,
	HitStrength, GrabPart, GrabOffset, GrabUntil.
]]

local RunService = game:GetService("RunService")
local Players = game:GetService("Players")

local GunSystem = script.Parent
local Config = require(GunSystem.Config)
local CharacterInfo = require(GunSystem.CharacterInfo)
local Joints = require(GunSystem.Joints)
local Poses = require(GunSystem.Poses)
local GunModels = require(GunSystem.GunModels)

local A = Config.Animation

local ProceduralAnimator = {}

local MOTORS = {
	Root = { "LowerTorso", "Root" },
	Waist = { "UpperTorso", "Waist" },
	Neck = { "Head", "Neck" },
	LeftShoulder = { "LeftUpperArm", "LeftShoulder" },
	RightShoulder = { "RightUpperArm", "RightShoulder" },
	LeftElbow = { "LeftLowerArm", "LeftElbow" },
	RightElbow = { "RightLowerArm", "RightElbow" },
	LeftHip = { "LeftUpperLeg", "LeftHip" },
	RightHip = { "RightUpperLeg", "RightHip" },
	LeftKnee = { "LeftLowerLeg", "LeftKnee" },
	RightKnee = { "RightLowerLeg", "RightKnee" },
	LeftWrist = { "LeftHand", "LeftWrist" },
	RightWrist = { "RightHand", "RightWrist" },
}

type State = {
	Character: Model,
	Humanoid: Humanoid,
	Motors: { [string]: any },
	LastC0: { [any]: CFrame },
	Blend: { [any]: { From: CFrame, Start: number } },
	Controlled: { [any]: boolean },
	Phase: number,
	LastHitTime: number,
	FlinchStart: number,
	FlinchDir: Vector3,
	FlinchStrength: number,
	FlinchPart: string,
	GrabWeight: number,
	GrabSide: string?,
	WalkWeight: number,
}

local states: { [Model]: State } = {}

local function now(): number
	return workspace:GetServerTimeNow()
end

local function smoothstep(x: number): number
	x = math.clamp(x, 0, 1)
	return x * x * (3 - 2 * x)
end

local function findMotors(character: Model): { [string]: any }
	local found = {}
	for key, path in MOTORS do
		local j = Joints.Find(character, path[1], path[2])
		if j then
			found[key] = j
		end
	end
	return found
end

local function register(character: Model)
	if states[character] then
		return
	end
	local humanoid = character:FindFirstChildOfClass("Humanoid")
	if not humanoid or humanoid.RigType ~= Enum.HumanoidRigType.R15 then
		return
	end
	local motors = findMotors(character)
	if not motors.Root then
		return
	end
	local lastC0 = {}
	for _, m in motors do
		lastC0[m] = Joints.GetC0(m)
	end
	states[character] = {
		Character = character,
		Humanoid = humanoid,
		Motors = motors,
		LastC0 = lastC0,
		Blend = {},
		Controlled = {},
		Phase = 0,
		LastHitTime = character:GetAttribute("HitTime") or 0,
		FlinchStart = -100,
		FlinchDir = Vector3.zero,
		FlinchStrength = 0,
		FlinchPart = "",
		GrabWeight = 0,
		GrabSide = nil,
		WalkWeight = 0,
	}
end

---------------------------------------------------------------------
-- two-bone arm IK: returns shoulder and elbow Transforms that put the hand on `targetWorld`
---------------------------------------------------------------------
-- rotation that takes the part-space frame (a1, a2) onto the target frame (b1, b2)
local function alignFrames(a1: Vector3, a2: Vector3, b1: Vector3, b2: Vector3): CFrame
	local function frame(x: Vector3, hint: Vector3): CFrame
		local y = hint - x * hint:Dot(x)
		y = if y.Magnitude > 1e-4 then y.Unit else (if math.abs(x.Y) < 0.9 then Vector3.yAxis else Vector3.xAxis)
		y = (y - x * y:Dot(x)).Unit
		return CFrame.fromMatrix(Vector3.zero, x, y, x:Cross(y))
	end
	return frame(b1, b2) * frame(a1, a2):Inverse()
end

--[[
	Two-bone arm IK. Uses the rig's real joint points (avatar bodies often have the elbow a
	little in front of / beside the shoulder, not straight below it), so the hand lands where
	it's sent. Returns the shoulder and elbow Transforms.
]]
local function solveArm(character: Model, side: string, targetWorld: Vector3, shoulder: any, elbow: any?): (CFrame?, CFrame?)
	local torso = character:FindFirstChild("UpperTorso") :: BasePart?
	local upper = character:FindFirstChild(side .. "UpperArm") :: BasePart?
	local lower = character:FindFirstChild(side .. "LowerArm") :: BasePart?
	local hand = character:FindFirstChild(side .. "Hand") :: BasePart?
	if not torso or not upper or not lower or not hand or not elbow then
		return nil, nil
	end
	-- joint points in each part's own space
	local sU = Joints.GetC1(shoulder).Position -- shoulder, in the upper arm
	local eU = Joints.GetC0(elbow).Position -- elbow, in the upper arm
	local eL = Joints.GetC1(elbow).Position -- elbow, in the lower arm
	local wristAtt = lower:FindFirstChild(side .. "WristRigAttachment") :: Attachment?
	local wL = if wristAtt then wristAtt.Position else Vector3.new(0, -lower.Size.Y / 2, 0)
	local du, dl = eU - sU, wL - eL
	local L1 = du.Magnitude
	local L2 = dl.Magnitude + hand.Size.Y * 0.5
	if L1 < 1e-3 or dl.Magnitude < 1e-3 then
		return nil, nil
	end

	local S = Joints.GetC0(shoulder).Position -- shoulder joint, in UpperTorso space
	local T = torso.CFrame:PointToObjectSpace(targetWorld)
	local toTarget = T - S
	local D = math.clamp(toTarget.Magnitude, 0.2, (L1 + L2) * 0.995)
	local u = if toTarget.Magnitude > 1e-3 then toTarget.Unit else Vector3.new(0, -1, 0)

	-- elbow points out to the side and slightly down / back
	local pole = Vector3.new(if side == "Right" then 1 else -1, -0.35, 0.4)
	local n = pole - u * pole:Dot(u)
	n = if n.Magnitude > 1e-3 then n.Unit else Vector3.new(0, 0, 1)
	local cosA = math.clamp((L1 * L1 + D * D - L2 * L2) / (2 * L1 * D), -1, 1)
	local a = math.acos(cosA)
	local upperDir = u * math.cos(a) + n * math.sin(a)
	local elbowPos = S + upperDir * L1
	local foreDir = (S + u * D) - elbowPos
	foreDir = if foreDir.Magnitude > 1e-3 then foreDir.Unit else upperDir

	-- the arm's bend axis keeps both segments in the same plane (no twisted wrists)
	local bend = upperDir:Cross(foreDir)
	bend = if bend.Magnitude > 1e-3 then bend.Unit else Vector3.xAxis
	local upperRot = alignFrames(du.Unit, Vector3.xAxis, upperDir, bend)
	local lowerRot = alignFrames(dl.Unit, Vector3.xAxis, foreDir, bend)

	local shoulderT = Joints.GetC0(shoulder).Rotation:Inverse() * upperRot * Joints.GetC1(shoulder).Rotation
	local elbowT = Joints.GetC0(elbow).Rotation:Inverse() * upperRot:Inverse() * lowerRot * Joints.GetC1(elbow).Rotation
	return shoulderT, elbowT
end

---------------------------------------------------------------------
-- third-person two-handed gun hold
-- Right hand on the grip and left hand on the forend (arm IK). The tool's RightGrip weld is
-- re-aimed on this client so the gun sits exactly in the hands, pointing where the character
-- aims (AimPitch attribute; our own camera for the local player). Cosmetic: hit detection
-- ignores held tools, except NPC weapons, which the server checks with a generous tolerance.
---------------------------------------------------------------------
local HOLD = A.Hold
local localPlayer = Players.LocalPlayer

local function restoreGrip(character: Model)
	local hand = character:FindFirstChild("RightHand")
	local weld = hand and hand:FindFirstChild("RightGrip")
	if weld and weld:IsA("JointInstance") then
		local orig = weld:GetAttribute("HoldOrigC0")
		if typeof(orig) == "CFrame" then
			(weld :: any).C0 = orig
			weld:SetAttribute("HoldOrigC0", nil)
		end
	end
end

-- where the hand sits for given shoulder / elbow transforms (wrist straight)
local function predictHand(torso: BasePart, shoulder: any, elbow: any, wrist: any, sT: CFrame, eT: CFrame): CFrame
	local upper = torso.CFrame * Joints.GetC0(shoulder) * sT * Joints.GetC1(shoulder):Inverse()
	local lower = upper * Joints.GetC0(elbow) * eT * Joints.GetC1(elbow):Inverse()
	return lower * Joints.GetC0(wrist) * Joints.GetC1(wrist):Inverse()
end

local function gunHold(state: State, out: { [any]: CFrame }, stance: string): boolean
	local character = state.Character
	local motors = state.Motors
	local tool = character:FindFirstChildOfClass("Tool")
	local info = tool and GunModels.GetInfo(tool.Name, GunModels.AttachmentsOf(tool))
	local torso = character:FindFirstChild("UpperTorso") :: BasePart?
	local root = character:FindFirstChild("HumanoidRootPart") :: BasePart?
	local hand = character:FindFirstChild("RightHand")
	local weld = hand and hand:FindFirstChild("RightGrip")
	local sR, eR, wR = motors.RightShoulder, motors.RightElbow, motors.RightWrist
	if not tool or not info or info.Kind ~= "Gun" or stance == "Prone" or not torso or not root
		or not weld or not weld:IsA("JointInstance") or not sR or not eR or not wR
		or character:GetAttribute("LimpRightArm") then
		restoreGrip(character)
		return false
	end

	-- how far up/down they aim
	local pitch: number
	if localPlayer and character == localPlayer.Character then
		pitch = math.asin(math.clamp(workspace.CurrentCamera.CFrame.LookVector.Y, -1, 1))
	else
		pitch = character:GetAttribute("AimPitch") or 0
	end
	pitch = math.clamp(pitch, -1.2, 1.2)

	local pistol = HOLD.Pistols[tool.Name] == true
	local twist = if pistol then 0 else HOLD.RifleTwist
	-- blade the body behind a long gun; the head turns back to face the target and follows the aim
	local m = motors.Waist
	if m then
		out[m] = (out[m] or CFrame.identity) * Joints.ToJointSpace(m, CFrame.Angles(pitch * 0.25, -twist, 0))
	end
	m = motors.Neck
	if m then
		out[m] = (out[m] or CFrame.identity) * Joints.ToJointSpace(m, CFrame.Angles(pitch * 0.5, twist, 0))
	end

	local _, yaw = root.CFrame:ToEulerAnglesYXZ()
	local base = CFrame.new(torso.Position) * CFrame.Angles(0, yaw, 0)
	local gun = base * CFrame.new(HOLD.Pivot) * CFrame.Angles(pitch, 0, 0)
		* CFrame.new(if pistol then HOLD.Pistol else HOLD.Rifle)

	-- right hand on the grip
	local sT, eT = solveArm(character, "Right", gun.Position, sR, eR)
	if not sT or not eT then
		restoreGrip(character)
		return false
	end
	out[sR], out[eR], out[wR] = sT, eT, CFrame.identity
	local handCF = predictHand(torso, sR, eR, wR, sT, eT)
	local w = weld :: any
	if w:GetAttribute("HoldOrigC0") == nil then
		w:SetAttribute("HoldOrigC0", w.C0)
	end
	w.C0 = handCF:Inverse() * gun * w.C1

	-- left hand on the forend; short Roblox arms slide it back along the gun until it reaches
	local sL, eL, wL = motors.LeftShoulder, motors.LeftElbow, motors.LeftWrist
	if info.LeftHand and sL and eL and wL and not character:GetAttribute("LimpLeftArm") then
		local upperL = character:FindFirstChild("LeftUpperArm") :: BasePart?
		local lowerL = character:FindFirstChild("LeftLowerArm") :: BasePart?
		local reach = if upperL and lowerL then (upperL.Size.Y + lowerL.Size.Y) * 0.95 else 2
		local shoulderWorld = (torso.CFrame * Joints.GetC0(sL)).Position
		local point = info.LeftHand
		for _ = 1, 25 do
			if (gun * point - shoulderWorld).Magnitude <= reach or point.Z >= -0.2 then
				break
			end
			point += Vector3.new(0, 0.01, 0.1)
		end
		local sTL, eTL = solveArm(character, "Left", gun * point, sL, eL)
		if sTL and eTL then
			out[sL], out[eL], out[wL] = sTL, eTL, CFrame.identity
		end
	end
	return true
end

---------------------------------------------------------------------
-- per-frame update for one character
---------------------------------------------------------------------
local function update(state: State, t: number, dt: number)
	local character = state.Character
	local motors = state.Motors
	local out: { [any]: CFrame } = {}

	-- rotations passed to put() are written in the parent part's space (X right, Y up, Z back)
	local function put(key: string, cf: CFrame)
		local m = motors[key]
		if m then
			out[m] = (out[m] or CFrame.identity) * Joints.ToJointSpace(m, cf)
		end
	end

	-- 1) movement cycles for crouch / prone
	local stance = CharacterInfo.GetStance(character)
	local root = character:FindFirstChild("HumanoidRootPart") :: BasePart?
	local speed = 0
	if root then
		local v = root.AssemblyLinearVelocity
		speed = Vector3.new(v.X, 0, v.Z).Magnitude
	end
	state.Phase += speed * dt * 0.9
	local p = state.Phase
	local moving = speed > 0.5
	local holdingTool = character:FindFirstChildOfClass("Tool") ~= nil

	if stance == "Crouch" then
		-- standing still: hold the server's crouch exactly (no idle-animation leg wobble).
		-- Moving: blend into a crouch-walk where each foot stays on the floor.
		state.WalkWeight += ((if moving then 1 else 0) - state.WalkWeight) * math.min(1, dt * 8)
		local w = state.WalkWeight
		do
			local L1, L2 = Poses.LegLengths(character)
			local function legTo(side: string, thigh: number)
				local hip = motors[side .. "Hip"]
				local knee = motors[side .. "Knee"]
				if hip and knee then
					local hipRest = hip:GetAttribute("OriginalC0") or Joints.GetC0(hip)
					local kneeRest = knee:GetAttribute("OriginalC0") or Joints.GetC0(knee)
					local hipT = Joints.GetC0(hip):Inverse() * Joints.RotatedC0(hipRest, CFrame.Angles(thigh, 0, 0))
					local kneeAngle = Poses.CrouchWalkKnee(L1, L2, thigh)
					local kneeT = Joints.GetC0(knee):Inverse() * Joints.RotatedC0(kneeRest, CFrame.Angles(kneeAngle, 0, 0))
					out[hip] = CFrame.identity:Lerp(hipT, w)
					out[knee] = CFrame.identity:Lerp(kneeT, w)
				end
			end
			local swing = math.rad(22)
			legTo("Left", Poses.CrouchWalkThigh + swing * math.sin(p))
			legTo("Right", Poses.CrouchWalkThigh - swing * math.sin(p))
		end
	elseif stance == "Prone" then
		local kick = if moving then 1 else 0
		put("LeftHip", CFrame.Angles(0.12 * kick * math.sin(p), 0, 0))
		put("RightHip", CFrame.Angles(-0.12 * kick * math.sin(p), 0, 0))
		put("LeftKnee", CFrame.Angles(-0.6 * kick * math.max(0, math.sin(p)), 0, 0))
		put("RightKnee", CFrame.Angles(-0.6 * kick * math.max(0, -math.sin(p)), 0, 0))
		if holdingTool then
			-- both arms forward, propped on the elbows, holding the weapon
			put("LeftShoulder", CFrame.Angles(math.rad(150), 0, 0))
			put("RightShoulder", CFrame.Angles(math.rad(150), 0, 0))
			put("LeftElbow", CFrame.Angles(math.rad(35), 0, 0))
			put("RightElbow", CFrame.Angles(math.rad(35), 0, 0))
		else
			-- army crawl: arms reach forward one after the other
			local reachL = if moving then 0.45 * math.sin(p) else 0
			local reachR = if moving then -0.45 * math.sin(p) else 0
			put("LeftShoulder", CFrame.Angles(math.rad(145) + reachL, 0, 0))
			put("RightShoulder", CFrame.Angles(math.rad(145) + reachR, 0, 0))
			put("LeftElbow", CFrame.Angles(math.rad(45) - reachL * 0.6, 0, 0))
			put("RightElbow", CFrame.Angles(math.rad(45) - reachR * 0.6, 0, 0))
		end
	end

	-- 1b) front kick (the server stamps KickTime): knee up, snap the leg out, pull it back
	local kickTime = character:GetAttribute("KickTime")
	if kickTime then
		local k = (workspace:GetServerTimeNow() - kickTime) / A.KickTime
		if k >= 0 and k < 1 then
			local thigh, knee
			if k < 0.3 then
				local a = smoothstep(k / 0.3)
				thigh, knee = 1.6 * a, -1.9 * a -- chamber: knee up, foot tucked
			elseif k < 0.55 then
				local a = smoothstep((k - 0.3) / 0.25)
				thigh, knee = 1.6 - 0.15 * a, -1.9 * (1 - a) -- extend: heel drives forward
			else
				local a = smoothstep((k - 0.55) / 0.45)
				thigh, knee = 1.45 * (1 - a), -0.9 * math.sin(math.pi * a) -- pull back down
			end
			local brace = math.sin(math.pi * k)
			put("RightHip", CFrame.Angles(thigh, 0, 0))
			put("RightKnee", CFrame.Angles(knee, 0, 0))
			put("LeftKnee", CFrame.Angles(-0.25 * brace, 0, 0)) -- standing leg bends a little
			put("Waist", CFrame.Angles(0.22 * brace, 0, 0)) -- lean back to balance
		end
	end

	-- 2) flinch / stagger when hit
	local hitTime = character:GetAttribute("HitTime") or 0
	if hitTime > state.LastHitTime then
		state.LastHitTime = hitTime
		state.FlinchStart = t
		state.FlinchStrength = (character:GetAttribute("HitStrength") or 1) * A.FlinchStrength
		state.FlinchPart = character:GetAttribute("HitPart") or ""
		local dir = character:GetAttribute("HitDir")
		local lower = character:FindFirstChild("LowerTorso") :: BasePart?
		if typeof(dir) == "Vector3" and lower then
			local localDir = lower.CFrame:VectorToObjectSpace(dir)
			local flat = Vector3.new(localDir.X, 0, localDir.Z)
			state.FlinchDir = if flat.Magnitude > 1e-3 then flat.Unit else Vector3.new(0, 0, 1)
		end
	end
	local since = t - state.FlinchStart
	if since < 0.8 then
		-- quick snap then settle
		local envelope = (1 - math.exp(-since * 40)) * math.exp(-since * 6) * state.FlinchStrength
		local d = state.FlinchDir
		local axis = Vector3.new(d.Z, 0, -d.X) -- tilts the torso's top along the bullet's path
		if axis.Magnitude > 1e-3 and envelope > 1e-3 then
			put("Waist", CFrame.fromAxisAngle(axis.Unit, 0.45 * envelope))
			put("Neck", CFrame.fromAxisAngle(axis.Unit, 0.3 * envelope))
		end
		local part = state.FlinchPart
		if string.find(part, "Leg") or string.find(part, "Foot") then
			local side = if string.find(part, "Left") then "Left" else "Right"
			put(side .. "Knee", CFrame.Angles(-0.7 * envelope, 0, 0)) -- leg buckles
			put(side .. "Hip", CFrame.Angles(0.4 * envelope, 0, 0))
		elseif string.find(part, "Arm") or string.find(part, "Hand") then
			local side = if string.find(part, "Left") then "Left" else "Right"
			put(side .. "Shoulder", CFrame.Angles(-0.5 * envelope, 0, if side == "Left" then -0.4 * envelope else 0.4 * envelope))
		end
	end

	-- 2b) both hands on a gun, shouldered and pitched where they aim
	gunHold(state, out, stance)

	-- 2c) surrendered (enemies): hands up
	if character:GetAttribute("Surrendered") then
		put("LeftShoulder", CFrame.Angles(math.rad(165), 0, math.rad(-12)))
		put("RightShoulder", CFrame.Angles(math.rad(165), 0, math.rad(12)))
		put("LeftElbow", CFrame.Angles(math.rad(35), 0, 0))
		put("RightElbow", CFrame.Angles(math.rad(35), 0, 0))
	end

	-- 3) hand on the wound
	local grabUntil = character:GetAttribute("GrabUntil") or 0
	local grabPartName = character:GetAttribute("GrabPart")
	local wantGrab = grabUntil > now() and typeof(grabPartName) == "string" and stance ~= "Prone"
	local side: string? = nil
	local target: Vector3? = nil
	if wantGrab then
		local woundPart = character:FindFirstChild(grabPartName) :: BasePart?
		if woundPart then
			local offset = character:GetAttribute("GrabOffset")
			offset = if typeof(offset) == "Vector3" then offset else Vector3.zero
			-- push the point out to the part's surface so the hand rests on it
			local half = woundPart.Size / 2
			local n = Vector3.new(offset.X / half.X, offset.Y / half.Y, offset.Z / half.Z)
			local ax, ay, az = math.abs(n.X), math.abs(n.Y), math.abs(n.Z)
			local surface = offset
			if ax >= ay and ax >= az then
				surface = Vector3.new(math.sign(offset.X) * (half.X + 0.15), offset.Y, offset.Z)
			elseif az >= ay then
				surface = Vector3.new(offset.X, offset.Y, (if offset.Z == 0 then -1 else math.sign(offset.Z)) * (half.Z + 0.15))
			end
			target = woundPart.CFrame:PointToWorldSpace(surface)

			-- which hand: the other one for an arm wound, otherwise the same side as the wound,
			-- and never the hand holding a weapon
			local woundSide = if string.find(grabPartName, "Left") then "Left"
				elseif string.find(grabPartName, "Right") then "Right"
				elseif offset.X < 0 then "Left"
				else "Right"
			local armWound = string.find(grabPartName, "Arm") ~= nil or string.find(grabPartName, "Hand") ~= nil
			if armWound then
				side = if woundSide == "Left" then "Right" else "Left"
			else
				side = woundSide
			end
			if holdingTool and side == "Right" then
				-- the right hand holds the weapon: reach across with the left, unless it's the hurt arm
				side = if armWound and woundSide == "Left" then nil else "Left"
			end
			-- a limp arm can't hold anything
			if side and character:GetAttribute("Limp" .. side .. "Arm") then
				local other = if side == "Left" then "Right" else "Left"
				local otherFree = not character:GetAttribute("Limp" .. other .. "Arm") and not (holdingTool and other == "Right")
				side = if otherFree and not (armWound and woundSide == other) then other else nil
			end
		end
	end
	local targetWeight = if side and target then 1 else 0
	state.GrabWeight += (targetWeight - state.GrabWeight) * math.min(1, dt * 6)
	if side then
		state.GrabSide = side
	end
	if state.GrabWeight > 0.01 and state.GrabSide and target then
		local gs = state.GrabSide :: string
		local shoulder = motors[gs .. "Shoulder"]
		local elbow = motors[gs .. "Elbow"]
		if shoulder and elbow then
			local sT, eT = solveArm(character, gs, target, shoulder, elbow)
			if sT and eT then
				local w = state.GrabWeight
				out[shoulder] = (out[shoulder] or CFrame.identity):Lerp(sT, w)
				out[elbow] = (out[elbow] or CFrame.identity):Lerp(eT, w)
			end
		end
	end

	-- 3b) stealth: takedowns (attacker + victim) and dragging a body override the arms
	do
		local torso = character:FindFirstChild("UpperTorso") :: BasePart?
		local serverNow = workspace:GetServerTimeNow()
		local function reach(side: string, world: Vector3)
			local shoulder, elbow = motors[side .. "Shoulder"], motors[side .. "Elbow"]
			if not shoulder or not elbow then
				return
			end
			local sT, eT = solveArm(character, side, world, shoulder, elbow)
			if sT and eT then
				out[shoulder], out[elbow] = sT, eT
				local wrist = motors[side .. "Wrist"]
				if wrist then
					out[wrist] = CFrame.identity
				end
			end
		end
		local attackKind = character:GetAttribute("TakedownKind")
		local victimKind = character:GetAttribute("TakenDownKind")
		if torso and attackKind then
			local e = serverNow - (character:GetAttribute("TakedownStart") or serverNow)
			-- aim at the victim's actual head (the server leaves the two of you pressed together)
			local cf = torso.CFrame
			local head: BasePart? = nil
			local best = 4
			for _, folderName in { "Enemies", "Dummies" } do
				local f = workspace:FindFirstChild(folderName)
				for _, c in (if f then f:GetChildren() else {}) do
					local h = c:FindFirstChild("Head") :: BasePart?
					if h and c:GetAttribute("TakenDown") and (h.Position - torso.Position).Magnitude < best then
						head, best = h, (h.Position - torso.Position).Magnitude
					end
				end
			end
			-- throat / back of the head, in the victim's frame, else a fixed guess
			local hcf = if head then head.CFrame else cf * CFrame.new(0, 1.0, -1.4)
			if attackKind == "Knife" then
				-- left hand clamps the mouth, right drives the knife into the side of the neck
				reach("Left", hcf:PointToWorldSpace(Vector3.new(0.1, -0.1, -0.55)))
				local thrust = math.max(0, math.sin(math.clamp(e - 0.25, 0, 10) * 9))
				local out_ = if e < 0.25 then 0.9 else 0.75 - thrust * 0.45
				reach("Right", hcf:PointToWorldSpace(Vector3.new(out_, -0.7, 0.15)))
			else
				-- rear naked choke: forearm across the throat, other hand locking behind the head
				local squeeze = math.sin(e * 7) * 0.04
				reach("Right", hcf:PointToWorldSpace(Vector3.new(-0.55, -0.75 + squeeze, -0.35)))
				reach("Left", hcf:PointToWorldSpace(Vector3.new(0.35, 0.05, 0.45)))
			end
		elseif torso and victimKind and character:GetAttribute("TakenDown") then
			-- clawing at the arm around the neck, weakening as they go under
			local e = serverNow - (character:GetAttribute("TakenDownStart") or serverNow)
			local fade = math.clamp(1 - e / 3, 0.25, 1)
			local cf = torso.CFrame
			local jitter = math.sin(e * 13) * 0.12 * fade
			reach("Left", cf:PointToWorldSpace(Vector3.new(-0.25 + jitter, 0.75 * fade + 0.1, -0.35)))
			reach("Right", cf:PointToWorldSpace(Vector3.new(0.25 - jitter, 0.75 * fade + 0.1, -0.35)))
		elseif torso and character:GetAttribute("Dragging") then
			-- hauling by the collar: both hands low and behind
			local cf = torso.CFrame
			reach("Left", cf:PointToWorldSpace(Vector3.new(-0.5, -0.9, 0.9)))
			reach("Right", cf:PointToWorldSpace(Vector3.new(0.5, -0.9, 0.9)))
		end
	end

	-- 4) ease into new server poses (crouch / prone / stand)
	local blendTime = A.StanceBlendTime
	for _, m in motors do
		local c0 = Joints.GetC0(m)
		local last = state.LastC0[m]
		if last and (last.Position - c0.Position).Magnitude + (last.LookVector - c0.LookVector).Magnitude
			+ (last.UpVector - c0.UpVector).Magnitude > 1e-3 then
			-- C0 just changed: start from where the joint was showing
			local from = last
			local active = state.Blend[m]
			if active then
				from = active.From:Lerp(last, smoothstep((t - active.Start) / blendTime))
			end
			state.Blend[m] = { From = from, Start = t }
		end
		state.LastC0[m] = c0
		local blend = state.Blend[m]
		if blend then
			local alpha = smoothstep((t - blend.Start) / blendTime)
			if alpha >= 1 then
				state.Blend[m] = nil
			else
				local shown = blend.From:Lerp(c0, alpha)
				out[m] = (c0:Inverse() * shown) * (out[m] or CFrame.identity)
			end
		end
	end

	-- 5) write; hand joints we stop controlling back to Roblox's animations
	for m, cf in out do
		Joints.SetTransform(m, cf)
		state.Controlled[m] = true
	end
	for m in state.Controlled do
		if not out[m] then
			state.Controlled[m] = nil
			Joints.SetTransform(m, CFrame.identity) -- Roblox's animations take this joint back next frame
		end
	end
end

---------------------------------------------------------------------
-- start
---------------------------------------------------------------------
local started = false

function ProceduralAnimator.Start()
	if started then
		return
	end
	started = true

	local function consider(instance: Instance)
		if instance:IsA("Humanoid") and instance.Parent and instance.Parent:IsA("Model") then
			task.defer(register, instance.Parent :: Model)
		end
	end
	for _, d in workspace:GetDescendants() do
		consider(d)
	end
	workspace.DescendantAdded:Connect(consider)

	RunService.Stepped:Connect(function(_, dt)
		local t = os.clock()
		for character, state in states do
			if not character.Parent or not state.Humanoid.Parent then
				states[character] = nil
			elseif state.Humanoid.Health > 0 and not character:GetAttribute("Ragdolled") then
				local ok, err = pcall(update, state, t, dt)
				if not ok then
					warn("[ProceduralAnimator] " .. tostring(err))
					states[character] = nil
				end
			end
		end
	end)
end

return ProceduralAnimator
