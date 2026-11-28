--[[
	GunSystem / Joints (shared)
	One interface over both kinds of character joint Roblox uses:
	  * Motor6D              (classic rigs)          offset = C0 / C1
	  * AnimationConstraint  (newer avatar joints)   offset = Attachment0.CFrame / Attachment1.CFrame
	Newer R15 characters use AnimationConstraints plus a ready-made BallSocketConstraint
	("<Joint>BallSocket") for every joint, so ragdolling is just switching the joints off.
]]

local Joints = {}

export type Joint = Motor6D | AnimationConstraint

function Joints.IsJoint(x: Instance): boolean
	return x:IsA("Motor6D") or x:IsA("AnimationConstraint")
end

-- e.g. Joints.Find(character, "LeftUpperLeg", "LeftHip")
function Joints.Find(character: Model, partName: string, jointName: string): Joint?
	local part = character:FindFirstChild(partName)
	local j = part and part:FindFirstChild(jointName)
	if j and Joints.IsJoint(j) then
		return j :: any
	end
	return nil
end

function Joints.GetC0(j: Joint): CFrame
	if j:IsA("Motor6D") then
		return j.C0
	end
	local a = (j :: AnimationConstraint).Attachment0
	return if a then a.CFrame else CFrame.identity
end

function Joints.SetC0(j: Joint, cf: CFrame)
	if j:IsA("Motor6D") then
		j.C0 = cf
	else
		local a = (j :: AnimationConstraint).Attachment0
		if a then
			a.CFrame = cf
		end
	end
end

function Joints.GetC1(j: Joint): CFrame
	if j:IsA("Motor6D") then
		return j.C1
	end
	local a = (j :: AnimationConstraint).Attachment1
	return if a then a.CFrame else CFrame.identity
end

function Joints.Part0(j: Joint): BasePart?
	if j:IsA("Motor6D") then
		return j.Part0
	end
	local a = (j :: AnimationConstraint).Attachment0
	return if a and a.Parent and a.Parent:IsA("BasePart") then a.Parent else nil
end

function Joints.Part1(j: Joint): BasePart?
	if j:IsA("Motor6D") then
		return j.Part1
	end
	local a = (j :: AnimationConstraint).Attachment1
	return if a and a.Parent and a.Parent:IsA("BasePart") then a.Parent else nil
end

function Joints.SetTransform(j: Joint, cf: CFrame)
	local anyJoint: any = j
	anyJoint.Transform = cf
end

function Joints.SetEnabled(j: Joint, enabled: boolean)
	local anyJoint: any = j
	anyJoint.Enabled = enabled
end

--[[
	Newer rigs' joint attachments are rotated (e.g. 90 degrees about X), so "rotate about the
	joint's Z axis" isn't the body's Z axis. These convert a rotation written in the PARENT
	part's space (X = right, Y = up, Z = back of the character) into the joint's own frame.
]]
function Joints.ToJointSpace(j: Joint, parentRotation: CFrame): CFrame
	local r = Joints.GetC0(j).Rotation
	return r:Inverse() * parentRotation * r
end

-- C0 rotated in the parent part's space about the joint's own position.
function Joints.RotatedC0(c0: CFrame, parentRotation: CFrame): CFrame
	return CFrame.new(c0.Position) * parentRotation * c0.Rotation
end

-- The ready-made ball socket that comes with an AnimationConstraint joint, if any.
function Joints.BuiltInSocket(j: Joint): BallSocketConstraint?
	if not j:IsA("AnimationConstraint") or not j.Parent then
		return nil
	end
	local s = j.Parent:FindFirstChild(j.Name .. "BallSocket")
	if s and s:IsA("BallSocketConstraint") then
		return s
	end
	return nil
end

return Joints
