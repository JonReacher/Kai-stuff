--[[
	GunSystem / Poses (shared)
	Leg geometry for crouching, used by the server (static kneel pose + hip height)
	and the client animator (crouch-walk), so both agree on where the ground is.

	Crouch = staggered tactical crouch: front foot planted, back knee low, chest forward.
	All angles are about the joint's X axis: positive swings a limb forward, negative back.
]]

local Poses = {}

-- Returns L1 (hip joint -> knee joint) and L2 (knee joint -> sole of the foot).
function Poses.LegLengths(character: Model): (number, number)
	local L1, L2 = 1.2, 1.3
	local upper = character:FindFirstChild("RightUpperLeg")
	local lower = character:FindFirstChild("RightLowerLeg")
	local foot = character:FindFirstChild("RightFoot") :: BasePart?
	if upper and lower and foot then
		local hip = upper:FindFirstChild("RightHipRigAttachment") :: Attachment?
		local kneeU = upper:FindFirstChild("RightKneeRigAttachment") :: Attachment?
		local kneeL = lower:FindFirstChild("RightKneeRigAttachment") :: Attachment?
		local ankle = lower:FindFirstChild("RightAnkleRigAttachment") :: Attachment?
		if hip and kneeU then
			L1 = (hip.Position - kneeU.Position).Magnitude
		end
		if kneeL and ankle then
			L2 = (kneeL.Position - ankle.Position).Magnitude + foot.Size.Y * 0.6
		end
	end
	return L1, L2
end

-- Staggered tactical crouch: left foot planted in front, right knee low behind.
Poses.FrontThigh = math.rad(72) -- front thigh nearly level
Poses.FrontShinBack = math.rad(8) -- front shin almost vertical
Poses.BackThigh = math.rad(12) -- back thigh nearly straight down, knee close to the floor
Poses.CrouchLean = math.rad(-12) -- chest over the front knee
Poses.CrouchWalkThigh = math.rad(45) -- centre of the leg swing while crouch-walking
Poses.LeanAngle = math.rad(30) -- Q / E lean: upper-body roll at the waist
Poses.LeanHip = math.rad(14) -- ...plus the pelvis tipping over (legs stay planted), so the head
-- really clears a corner: about 2 studs sideways in total

-- Height of the hip joints above the floor while crouched (set by the planted front leg).
function Poses.CrouchHipHeight(L1: number, L2: number): number
	return L1 * math.cos(Poses.FrontThigh) + L2 * math.cos(Poses.FrontShinBack)
end

-- How much lower the body sits when crouched than when standing.
function Poses.CrouchDrop(L1: number, L2: number): number
	return (L1 + L2) - Poses.CrouchHipHeight(L1, L2)
end

-- For a thigh swung `thigh` radians forward, the knee angle that puts the foot on the floor
-- at the crouch hip height (shin leans back as needed).
function Poses.KneeForFloor(L1: number, L2: number, thigh: number): number
	local h = Poses.CrouchHipHeight(L1, L2)
	local cosShin = math.clamp((h - L1 * math.cos(thigh)) / L2, -1, 1)
	return -(thigh + math.acos(cosShin))
end

-- Joint angles (radians, about the joint's sideways axis) for the static crouch.
function Poses.Crouch(L1: number, L2: number): { [string]: number }
	return {
		LeftHip = Poses.FrontThigh,
		LeftKnee = -(Poses.FrontThigh + Poses.FrontShinBack),
		RightHip = Poses.BackThigh,
		RightKnee = Poses.KneeForFloor(L1, L2, Poses.BackThigh), -- shin swept back, foot on its toes
		Waist = Poses.CrouchLean,
	}
end

-- Crouch-walk uses the same floor solve for both legs.
function Poses.CrouchWalkKnee(L1: number, L2: number, thigh: number): number
	return Poses.KneeForFloor(L1, L2, thigh)
end

return Poses
