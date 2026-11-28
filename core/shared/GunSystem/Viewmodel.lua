--[[
	GunSystem / Viewmodel (client only)
	What you see in first person: your own gloved hands holding whatever you have out,
	plus your leg when you kick.

	* The held item is a local copy of the tool's model (GunModels.BuildLocal), placed in
	  front of the camera. The real tool still exists for everyone else; it's just hidden
	  for you so you don't see it twice.
	* Arms are solved with two-bone IK from fixed shoulders to the item's grip points, so
	  the hands stay on the gun through every animation.
	* Aiming down sights puts the recipe's "Aim" point (your eye position behind the red dot,
	  iron sights or scope) exactly on the camera, so what the sights cover is the centre
	  of the screen, which is exactly where the bullet goes.

	Weapon scripts drive it with:
	  SetAiming(bool)  SetScoped(bool)  OnFire(scale)  Reload(seconds)  EndReload()
	  Bolt()  Pump()  LoadShell(seconds, color)  Swing(damageType)  Throw()  Kick()  GetMuzzlePart()
]]

local Players = game:GetService("Players")
local RunService = game:GetService("RunService")
local UserInputService = game:GetService("UserInputService")

local GunSystem = script.Parent
local Config = require(GunSystem.Config)
local GunModels = require(GunSystem.GunModels)
local CharacterInfo = require(GunSystem.CharacterInfo)

local player = Players.LocalPlayer
local V = Config.Viewmodel

local Viewmodel = {}

---------------------------------------------------------------------
-- helpers
---------------------------------------------------------------------
local function clamp01(x: number): number
	return math.clamp(x, 0, 1)
end

local function smooth(x: number): number
	x = clamp01(x)
	return x * x * (3 - 2 * x)
end

-- 0 -> 1 between a and b
local function ramp(t: number, a: number, b: number): number
	return smooth((t - a) / (b - a))
end

local function newPart(name: string, shape: Enum.PartType?, size: Vector3, color: Color3, material: Enum.Material): Part
	local p = Instance.new("Part")
	p.Name = name
	if shape then
		p.Shape = shape
	end
	p.Size = size
	p.Color = color
	p.Material = material
	p.Anchored = true
	p.CanCollide = false
	p.CanQuery = false
	p.CanTouch = false
	p.CastShadow = false
	p.Massless = true
	p.TopSurface = Enum.SurfaceType.Smooth
	p.BottomSurface = Enum.SurfaceType.Smooth
	return p
end

-- stretches a cylinder (length on X) between two points
local function segment(part: BasePart, from: Vector3, to: Vector3)
	local len = math.max((to - from).Magnitude, 0.05)
	if math.abs(part.Size.X - len) > 0.002 then
		part.Size = Vector3.new(len, part.Size.Y, part.Size.Z)
	end
	part.CFrame = CFrame.lookAt((from + to) / 2, to) * CFrame.Angles(0, math.pi / 2, 0)
end

-- two-bone IK: returns the elbow (or knee) position. `pole` says which way it bends.
local function solveJoint(root: Vector3, target: Vector3, a: number, b: number, pole: Vector3): Vector3
	local d = target - root
	local dist = d.Magnitude
	local dir = if dist > 1e-4 then d / dist else Vector3.new(0, 0, -1)
	local reach = math.clamp(dist, math.abs(a - b) + 0.05, a + b - 0.01)
	local cosA = math.clamp((a * a + reach * reach - b * b) / (2 * a * reach), -1, 1)
	local sinA = math.sqrt(1 - cosA * cosA)
	local side = pole - dir * pole:Dot(dir)
	if side.Magnitude < 1e-4 then
		side = Vector3.new(0, -1, 0)
	end
	return root + dir * (a * cosA) + side.Unit * (a * sinA)
end

---------------------------------------------------------------------
-- parts
---------------------------------------------------------------------
local folder = Instance.new("Folder")
folder.Name = "Viewmodel"

type Arm = { Shoulder: Part, Upper: Part, Elbow: Part, Lower: Part, Cuff: Part, Hand: Part, Thumb: Part, Parts: { Part } }

local function makeArm(side: string): Arm
	local sleeve, glove = V.SleeveColor, V.GloveColor
	local arm = {
		Shoulder = newPart(side .. "Shoulder", Enum.PartType.Ball, Vector3.one * (V.UpperArmWidth + 0.02), sleeve, Enum.Material.SmoothPlastic),
		Upper = newPart(side .. "UpperArm", Enum.PartType.Cylinder, Vector3.new(1, V.UpperArmWidth, V.UpperArmWidth), sleeve, Enum.Material.SmoothPlastic),
		Elbow = newPart(side .. "Elbow", Enum.PartType.Ball, Vector3.one * (V.UpperArmWidth - 0.01), sleeve, Enum.Material.SmoothPlastic),
		Lower = newPart(side .. "Forearm", Enum.PartType.Cylinder, Vector3.new(1, V.ForearmWidth, V.ForearmWidth), sleeve, Enum.Material.SmoothPlastic),
		Cuff = newPart(side .. "Cuff", Enum.PartType.Cylinder, Vector3.new(0.16, V.ForearmWidth - 0.02, V.ForearmWidth - 0.02), glove, Enum.Material.SmoothPlastic),
		Hand = newPart(side .. "Hand", nil, Vector3.new(0.2, 0.27, 0.26), glove, Enum.Material.SmoothPlastic),
		Thumb = newPart(side .. "Thumb", nil, Vector3.new(0.07, 0.07, 0.16), glove, Enum.Material.SmoothPlastic),
		Parts = {},
	}
	for _, key in { "Shoulder", "Upper", "Elbow", "Lower", "Cuff", "Hand", "Thumb" } do
		table.insert(arm.Parts, arm[key])
	end
	return arm :: any
end

local arms = { Right = makeArm("Right"), Left = makeArm("Left") }
local armFolders = { Right = Instance.new("Folder"), Left = Instance.new("Folder") }
for side, f in armFolders do
	f.Name = side .. "Arm"
	for _, p in arms[side].Parts do
		p.Parent = f
	end
	f.Parent = folder
end

local legFolder = Instance.new("Folder")
legFolder.Name = "Leg"
local leg = {
	Thigh = newPart("Thigh", Enum.PartType.Cylinder, Vector3.new(1, 0.55, 0.55), V.PantsColor, Enum.Material.SmoothPlastic),
	Knee = newPart("Knee", Enum.PartType.Ball, Vector3.one * 0.52, V.PantsColor, Enum.Material.SmoothPlastic),
	Shin = newPart("Shin", Enum.PartType.Cylinder, Vector3.new(1, 0.48, 0.48), V.PantsColor, Enum.Material.SmoothPlastic),
	Boot = newPart("Boot", nil, Vector3.new(0.44, 0.9, 0.4), V.BootColor, Enum.Material.Leather),
	Sole = newPart("Sole", nil, Vector3.new(0.46, 0.94, 0.07), Color3.fromRGB(20, 20, 20), Enum.Material.Rubber),
	Laces = newPart("BootTop", Enum.PartType.Cylinder, Vector3.new(0.3, 0.5, 0.5), V.BootColor, Enum.Material.Leather),
}
for _, p in leg do
	p.Parent = legFolder
end

---------------------------------------------------------------------
-- your own avatar's arms and legs (R15), used instead of the stock arms when available.
-- The limb parts are cloned with your Shirt / Pants / BodyColors into a small model with a
-- Humanoid (that's what makes Roblox draw clothing on them), scaled down to viewmodel size
-- and posed by the same IK.
---------------------------------------------------------------------
local AVATAR_LIMBS = { "RightUpperArm", "RightLowerArm", "RightHand", "LeftUpperArm", "LeftLowerArm", "LeftHand",
	"RightUpperLeg", "RightLowerLeg", "RightFoot" }
local avatar: { Source: Instance?, Character: Model?, Model: Model?, Parts: { [string]: BasePart }, Base: { [string]: Vector3 } } =
	{ Source = nil, Character = nil, Model = nil, Parts = {}, Base = {} }

local function clearAvatar()
	if avatar.Model then
		avatar.Model:Destroy()
	end
	avatar.Model, avatar.Source, avatar.Character = nil, nil, nil
	table.clear(avatar.Parts)
	table.clear(avatar.Base)
end

-- (re)builds the avatar limbs when the character or its appearance changes; true if usable
local function ensureAvatar(character: Model?): boolean
	if not V.UseAvatarLimbs or not character then
		return false
	end
	local source = character:FindFirstChild("RightUpperArm")
	if avatar.Model and avatar.Character == character and avatar.Source == source and source then
		return true
	end
	clearAvatar()
	local humanoid = character:FindFirstChildOfClass("Humanoid")
	if not source or not humanoid or humanoid.RigType ~= Enum.HumanoidRigType.R15 then
		return false
	end
	local model = Instance.new("Model")
	model.Name = "AvatarLimbs"
	for _, name in AVATAR_LIMBS do
		local original = character:FindFirstChild(name)
		if not original or not original:IsA("BasePart") then
			model:Destroy()
			return false
		end
		local part = original:Clone()
		for _, d in part:GetDescendants() do
			if not (d:IsA("SurfaceAppearance") or d:IsA("SpecialMesh")) then
				d:Destroy()
			end
		end
		part.Anchored = true
		part.CanCollide = false
		part.CanQuery = false
		part.CanTouch = false
		part.CastShadow = false
		part.Massless = true
		part.LocalTransparencyModifier = 0
		part.Parent = model
		avatar.Parts[name] = part
		avatar.Base[name] = original.Size
	end
	for _, c in character:GetChildren() do
		if c:IsA("Shirt") or c:IsA("Pants") or c:IsA("BodyColors") then
			c:Clone().Parent = model
		end
	end
	local fake = Instance.new("Humanoid")
	fake.RigType = Enum.HumanoidRigType.R15 -- clothing only maps onto R15 limbs with an R15 humanoid
	fake.DisplayDistanceType = Enum.HumanoidDisplayDistanceType.None
	fake.HealthDisplayType = Enum.HumanoidHealthDisplayType.AlwaysOff
	fake.RequiresNeck = false
	fake.BreakJointsOnDeath = false
	fake.EvaluateStateMachine = false
	fake.Parent = model
	avatar.Model, avatar.Source, avatar.Character = model, source, character
	return true
end

-- stretches an avatar limb between `top` and `bottom` (its +Y points at `top`), `front` = which
-- way its front faces, `width` = how thick it's drawn
local function placeLimb(name: string, top: Vector3, bottom: Vector3, front: Vector3, width: number, overlap: number?)
	local part = avatar.Parts[name]
	local base = avatar.Base[name]
	if not part or not base then
		return
	end
	local up = top - bottom
	local length = math.max(up.Magnitude, 0.05)
	up = up / length
	local f = front - up * front:Dot(up)
	f = if f.Magnitude > 1e-3 then f.Unit else (if math.abs(up.Y) < 0.9 then Vector3.yAxis else Vector3.zAxis)
	local z = -f
	local x = up:Cross(z)
	local scale = width / math.max(base.X, 0.05)
	local size = Vector3.new(base.X * scale, length * (overlap or 1.1), base.Z * scale)
	if (part.Size - size).Magnitude > 0.002 then
		part.Size = size
	end
	part.CFrame = CFrame.fromMatrix((top + bottom) / 2, x, up, z)
	part.Parent = avatar.Model
end

-- a hand or foot: keeps its own proportions, +Y toward the wrist / ankle
local function placeEnd(name: string, center: Vector3, toward: Vector3, front: Vector3, width: number)
	local part = avatar.Parts[name]
	local base = avatar.Base[name]
	if not part or not base then
		return
	end
	local up = toward - center
	up = if up.Magnitude > 1e-3 then up.Unit else Vector3.yAxis
	local f = front - up * front:Dot(up)
	f = if f.Magnitude > 1e-3 then f.Unit else Vector3.zAxis
	local z = -f
	local x = up:Cross(z)
	local scale = width / math.max(base.X, 0.05)
	-- blocky avatar hands are flat slabs: give them a real length so they show on the grip
	local size = Vector3.new(base.X * scale, math.max(base.Y * scale, width * 0.95), base.Z * scale)
	if (part.Size - size).Magnitude > 0.002 then
		part.Size = size
	end
	part.CFrame = CFrame.fromMatrix(center, x, up, z)
	part.Parent = avatar.Model
end

local function hideAvatarParts(names: { string })
	for _, name in names do
		local part = avatar.Parts[name]
		if part then
			part.Parent = nil
		end
	end
end

---------------------------------------------------------------------
-- state
---------------------------------------------------------------------
local current: { Tool: Tool?, Item: Model?, Info: any, Name: string?, Parts: { BasePart }, PumpParts: { BasePart }, AttachConn: RBXScriptConnection? } = { Tool = nil, Item = nil, Info = nil, Name = nil, Parts = {}, PumpParts = {}, AttachConn = nil }

-- a shotgun shell that appears in the support hand while loading
local shellPart = newPart("Shell", Enum.PartType.Cylinder, Vector3.new(0.3, 0.1, 0.1), Color3.fromRGB(170, 30, 30), Enum.Material.SmoothPlastic)
local shellBase = newPart("ShellBase", Enum.PartType.Cylinder, Vector3.new(0.07, 0.108, 0.108), Color3.fromRGB(190, 150, 70), Enum.Material.Metal)
local hiddenToolParts: { BasePart } = {}
-- imported pistols: the slide cycles on each shot, the magazine drops out on a reload
local movingParts: { [string]: { BasePart } } = { Slide = {}, Mag = {} }
local slideLocked = false -- last round fired: the slide stays back until the reload
local toolConn: RBXScriptConnection? = nil

local aiming, scoped = false, false
local aimAlpha = 0
local equipStart = 0
local recoilZ, recoilPitch, recoilRoll = 0, 0, 0
local lag = Vector2.zero
local bobPhase, bobWeight = 0, 0
local wallAlpha = 0
local kickDipApplied = 0

local anims = {
	Reload = nil :: { Start: number, Duration: number, EndAt: number? }?,
	Bolt = 0,
	Pump = 0,
	Slide = 0,
	SlideRelease = 0,
	Shell = nil :: { Start: number, Duration: number }?,
	Attach = nil :: { Start: number, Duration: number }?,
	Swing = nil :: { Start: number, Sharp: boolean }?,
	Throw = 0,
	Kick = 0,
}

---------------------------------------------------------------------
-- public API (called by the weapon scripts)
---------------------------------------------------------------------
function Viewmodel.SetAiming(on: boolean)
	aiming = on
end

function Viewmodel.SetScoped(on: boolean)
	scoped = on
end

function Viewmodel.OnFire(scale: number?)
	local s = scale or 1
	local aimMul = if aiming then 0.5 else 1
	recoilZ += 0.14 * s * aimMul
	recoilPitch += math.rad(2.6) * s * aimMul
	recoilRoll += math.rad((math.random() - 0.5) * 3) * s
	anims.Slide = os.clock()
end

-- pistols: after the last round the slide stays locked back; releasing it snaps it forward
function Viewmodel.SlideLock(on: boolean)
	if slideLocked and not on then
		anims.SlideRelease = os.clock()
	end
	slideLocked = on
end

function Viewmodel.Reload(duration: number)
	anims.Reload = { Start = os.clock(), Duration = math.max(duration, 0.5), EndAt = nil }
end

function Viewmodel.EndReload()
	if anims.Reload and not anims.Reload.EndAt then
		anims.Reload.EndAt = os.clock()
	end
end

function Viewmodel.Bolt()
	anims.Bolt = os.clock()
end

-- screwing a suppressor on / off: support hand at the muzzle, gun canted toward you
function Viewmodel.Attach(duration: number)
	anims.Attach = { Start = os.clock(), Duration = math.max(duration, 0.3) }
end

function Viewmodel.Pump()
	anims.Pump = os.clock()
end

-- one shell from the belt into the loading port (pump guns)
function Viewmodel.LoadShell(duration: number, color: Color3?)
	anims.Shell = { Start = os.clock(), Duration = math.max(duration, 0.2) }
	if color then
		shellPart.Color = color
	end
end

function Viewmodel.Swing(damageType: string?)
	anims.Swing = { Start = os.clock(), Sharp = damageType == "Sharp" }
end

function Viewmodel.Throw()
	anims.Throw = os.clock()
end

function Viewmodel.Kick()
	anims.Kick = os.clock()
end

-- the first-person gun's root (it carries the "Muzzle" attachment), if it's on screen
function Viewmodel.GetMuzzlePart(): BasePart?
	if folder.Parent and current.Item and current.Item.Parent and current.Info and current.Info.Kind == "Gun" then
		return current.Item.PrimaryPart
	end
	return nil
end

---------------------------------------------------------------------
-- equipping
---------------------------------------------------------------------
local function showRealTool(visible: boolean)
	for _, p in hiddenToolParts do
		p.LocalTransparencyModifier = if visible then 0 else 1
	end
end

local function clearItem()
	showRealTool(true)
	table.clear(hiddenToolParts)
	if toolConn then
		toolConn:Disconnect()
		toolConn = nil
	end
	if current.Item then
		current.Item:Destroy()
	end
	current.Tool, current.Item, current.Info, current.Name = nil, nil, nil, nil
	table.clear(current.PumpParts)
	table.clear(movingParts.Slide)
	table.clear(movingParts.Mag)
	slideLocked = false
	if current.AttachConn then
		current.AttachConn:Disconnect()
		current.AttachConn = nil
	end
	for _, c in current.FitConns or {} do
		c:Disconnect()
	end
	current.FitConns = nil
	anims.Attach = nil
	anims.Reload = nil
	anims.Shell = nil
end

local function setItem(tool: Tool?)
	clearItem()
	if not tool then
		return
	end
	local att = GunModels.AttachmentsOf(tool) -- the sights / muzzle / grip fitted in the loadout
	local model, info = GunModels.BuildLocal(tool.Name, att)
	if not model then
		return
	end
	current.Tool, current.Item, current.Info, current.Name = tool, model, info, tool.Name
	model.Parent = folder
	for _, d in model:GetChildren() do
		if d:IsA("BasePart") and d:GetAttribute("Pump") then
			table.insert(current.PumpParts, d)
		end
		local moving = d:IsA("BasePart") and d:GetAttribute("Moving")
		if moving and movingParts[moving] then
			table.insert(movingParts[moving], d)
		end
	end
	-- the suppressor follows the real tool (it changes once the screwing-on is done)
	local function syncSuppressor()
		if current.Item == model then
			GunModels.SetLocalSuppressor(model, tool.Name, tool:GetAttribute("Suppressed") == true, att)
		end
	end
	if tool:GetAttribute("Suppressed") then
		GunModels.SetLocalSuppressor(model, tool.Name, true, att)
	end
	current.AttachConn = tool:GetAttributeChangedSignal("Suppressed"):Connect(syncSuppressor)
	-- attachments swapped while holding it (LOADOUT dev mode): rebuild the gun in your hands
	current.FitConns = {}
	for _, slot in Config.Attachments.SlotOrder do
		table.insert(current.FitConns, tool:GetAttributeChangedSignal(slot):Connect(function()
			if current.Tool == tool then
				task.defer(function()
					if current.Tool == tool then
						setItem(tool)
					end
				end)
			end
		end))
	end
	current.AimSpeed = Config.AttachmentMods(tool.Name, att).AimSpeed
	equipStart = os.clock()
	aimAlpha = 0
	-- hide the real (third-person) tool from our own camera; the server adds its model
	-- parts a moment after equipping, so keep watching
	for _, d in tool:GetDescendants() do
		if d:IsA("BasePart") then
			table.insert(hiddenToolParts, d)
		end
	end
	toolConn = tool.DescendantAdded:Connect(function(d)
		if d:IsA("BasePart") then
			table.insert(hiddenToolParts, d)
		end
	end)
end

---------------------------------------------------------------------
-- per-frame
---------------------------------------------------------------------
local function placeArm(arm: Arm, shoulder: Vector3, hand: CFrame, wristOffset: Vector3, thumbOffset: Vector3, pole: Vector3, side: string?)
	local wrist = (hand * CFrame.new(wristOffset)).Position
	local elbow = solveJoint(shoulder, wrist, V.UpperArmLength, V.ForearmLength, pole)
	if side and avatar.Model then
		-- your avatar's own arm
		local front = -pole
		placeLimb(side .. "UpperArm", shoulder + (shoulder - elbow).Unit * 0.12, elbow, front, V.UpperArmWidth * 1.05)
		placeLimb(side .. "LowerArm", elbow, wrist, front, V.ForearmWidth * 1.05, 1.15)
		local handCenter = (hand * CFrame.new(V.FistOffset)).Position
		local palmFront = if side == "Right" then hand.LookVector else hand.UpVector
		placeEnd(side .. "Hand", handCenter, wrist, palmFront, V.ForearmWidth * 0.95)
		return
	end
	arm.Shoulder.CFrame = CFrame.new(shoulder)
	segment(arm.Upper, shoulder, elbow)
	arm.Elbow.CFrame = CFrame.new(elbow)
	segment(arm.Lower, elbow, wrist)
	local along = (wrist - elbow)
	local cuffDir = if along.Magnitude > 1e-3 then along.Unit else hand.LookVector
	arm.Cuff.CFrame = CFrame.lookAt(wrist - cuffDir * 0.04, wrist + cuffDir) * CFrame.Angles(0, math.pi / 2, 0)
	arm.Hand.CFrame = hand * CFrame.new(V.FistOffset)
	arm.Thumb.CFrame = hand * CFrame.new(thumbOffset) * CFrame.Angles(math.rad(-20), 0, 0)
end

local function hide()
	if avatar.Model then
		avatar.Model.Parent = nil
	end
	if folder.Parent then
		folder.Parent = nil
		showRealTool(true)
	end
	if kickDipApplied ~= 0 then
		local camera = workspace.CurrentCamera
		camera.CFrame *= CFrame.Angles(-kickDipApplied, 0, 0)
		kickDipApplied = 0
	end
end

local function update(dt: number)
	local camera = workspace.CurrentCamera
	local character = player.Character
	local head = character and character:FindFirstChild("Head") :: BasePart?
	local humanoid = character and character:FindFirstChildOfClass("Humanoid")

	-- what's in our hands?
	local tool = character and character:FindFirstChildOfClass("Tool")
	if tool ~= current.Tool then
		setItem(tool)
	end

	local firstPerson = head ~= nil and (camera.CFrame.Position - head.Position).Magnitude < 2.5
	local t = os.clock()
	local kickT = (t - anims.Kick) / V.KickTime
	local kicking = kickT >= 0 and kickT < 1
	if not character or not humanoid or humanoid.Health <= 0 or not firstPerson
		or CharacterInfo.IsIncapacitated(character) or player:GetAttribute("MenuOpen")
		or (not current.Item and not kicking) then
		hide()
		return
	end

	-- the camera dips a little during a kick so you see your boot
	local dip = if kicking then -math.rad(V.KickCameraDip) * math.sin(math.pi * kickT) else 0
	if dip ~= kickDipApplied then
		camera.CFrame *= CFrame.Angles(dip - kickDipApplied, 0, 0)
		kickDipApplied = dip
	end
	local cam = camera.CFrame

	if not folder.Parent then
		folder.Parent = camera
	end

	------------------------------------------------------------------
	-- kick leg
	------------------------------------------------------------------
	if kicking then
		if not legFolder.Parent then
			legFolder.Parent = folder
		end
		local _, yaw = cam:ToEulerAnglesYXZ()
		local body = CFrame.new(cam.Position) * CFrame.Angles(0, yaw, 0)
		local hip = body * V.KickHip
		local footRest = (body * V.KickFootRest).Position
		local footChamber = (body * V.KickFootChamber).Position
		local footOut = (body * V.KickFootOut).Position
		local foot
		if kickT < 0.25 then
			foot = footRest:Lerp(footChamber, ramp(kickT, 0, 0.25))
		elseif kickT < 0.42 then
			foot = footChamber:Lerp(footOut, ramp(kickT, 0.25, 0.42))
		elseif kickT < 0.55 then
			foot = footOut
		else
			foot = footOut:Lerp(footRest, ramp(kickT, 0.55, 1))
		end
		local knee = solveJoint(hip.Position, foot, 1.25, 1.3, body.LookVector + Vector3.new(0, 0.6, 0))
		if ensureAvatar(character) and avatar.Model then
			-- your avatar's own leg and shoe
			avatar.Model.Parent = workspace -- clothing only renders on humanoid models in Workspace (this one is local)
			legFolder.Parent = nil
			placeLimb("RightUpperLeg", hip.Position, knee, body.LookVector, 0.62)
			placeLimb("RightLowerLeg", knee, foot, body.LookVector, 0.55, 1.12)
			local shinDir = (foot - knee).Unit
			placeEnd("RightFoot", foot + shinDir * 0.18, knee, Vector3.yAxis:Cross(body.RightVector), 0.6)
		end
		segment(leg.Thigh, hip.Position, knee)
		leg.Knee.CFrame = CFrame.new(knee)
		segment(leg.Shin, knee, foot)
		local shinDir = (foot - knee).Unit
		local footCF = CFrame.lookAt(foot, foot + shinDir, Vector3.yAxis)
		-- sole faces along the shin (heel strike), toes up
		leg.Boot.CFrame = footCF * CFrame.new(0, 0.22, -0.12)
		leg.Sole.CFrame = footCF * CFrame.new(0, 0.22, -0.34)
		leg.Laces.CFrame = CFrame.lookAt(foot - shinDir * 0.05, foot + shinDir) * CFrame.Angles(0, math.pi / 2, 0)
	else
		if legFolder.Parent then
			legFolder.Parent = nil
		end
		hideAvatarParts({ "RightUpperLeg", "RightLowerLeg", "RightFoot" })
	end
	if kicking and avatar.Model and avatar.Model.Parent then
		legFolder.Parent = nil
	end

	local item = current.Item
	local info = current.Info
	if not item or not info then
		armFolders.Right.Parent = nil
		armFolders.Left.Parent = nil
		hideAvatarParts({ "RightUpperArm", "RightLowerArm", "RightHand", "LeftUpperArm", "LeftLowerArm", "LeftHand" })
		return
	end
	local useAvatar = ensureAvatar(character)
	if useAvatar and avatar.Model then
		avatar.Model.Parent = workspace -- clothing only renders on humanoid models in Workspace (this one is local)
	end
	armFolders.Right.Parent = if useAvatar then nil else folder

	------------------------------------------------------------------
	-- springs and timers
	------------------------------------------------------------------
	local isGun = info.Kind == "Gun"
	local wantAim = aiming and isGun and not anims.Reload
	aimAlpha += ((if wantAim then 1 else 0) - aimAlpha) * clamp01(dt * V.AimSpeed * (current.AimSpeed or 1))
	if scoped and aimAlpha > 0.9 then
		-- the sniper's scope overlay takes over the screen
		item.Parent = nil
		armFolders.Right.Parent = nil
		armFolders.Left.Parent = nil
		hideAvatarParts({ "RightUpperArm", "RightLowerArm", "RightHand", "LeftUpperArm", "LeftLowerArm", "LeftHand" })
		return
	end
	item.Parent = folder

	local decay = math.exp(-dt * 13)
	recoilZ *= decay
	recoilPitch *= decay
	recoilRoll *= decay

	-- weapon lags behind fast mouse movement
	local delta = UserInputService:GetMouseDelta()
	local lagScale = V.LagPerPixel * (1 - 0.75 * aimAlpha)
	local lagTarget = Vector2.new(
		math.clamp(-delta.X * lagScale, -V.LagMax, V.LagMax),
		math.clamp(-delta.Y * lagScale, -V.LagMax, V.LagMax)
	)
	lag = lag:Lerp(lagTarget, clamp01(dt * 10))

	-- walking bob
	local moving = humanoid.MoveDirection.Magnitude > 0.1 and humanoid.FloorMaterial ~= Enum.Material.Air
	bobWeight += ((if moving then 1 else 0) - bobWeight) * clamp01(dt * 6)
	bobPhase += dt * humanoid.WalkSpeed * 0.75
	local bobScale = bobWeight * (1 - 0.85 * aimAlpha)
	local bobX = math.sin(bobPhase) * 0.035 * bobScale
	local bobY = -math.abs(math.cos(bobPhase)) * 0.04 * bobScale
	-- idle breathing
	local breathe = math.sin(t * 1.6) * 0.006 * (1 - aimAlpha)

	-- pull the weapon back and up when it would poke through a wall
	local length = if isGun then 2.6 else 1.6
	local params = RaycastParams.new()
	params.FilterType = Enum.RaycastFilterType.Exclude
	params.FilterDescendantsInstances = { character, folder }
	local hit = workspace:Raycast(cam.Position, cam.LookVector * length, params)
	local wallTarget = if hit and not aiming then clamp01(1 - hit.Distance / length) else 0
	wallAlpha += (wallTarget - wallAlpha) * clamp01(dt * 10)

	------------------------------------------------------------------
	-- where the item sits
	------------------------------------------------------------------
	local hip = V.Hip[current.Name :: string] or V.Hip[info.Kind] or V.Hip.Throwable
	local base = hip
	if isGun and info.Aim then
		local aimCF = CFrame.new(-info.Aim)
		base = hip:Lerp(aimCF, smooth(aimAlpha))
	end

	local equip = clamp01((t - equipStart) / V.EquipTime)
	local raise = (1 - smooth(equip))

	local offset = CFrame.new(bobX, bobY + breathe - 0.9 * raise, recoilZ + 0.45 * wallAlpha)
		* CFrame.Angles(lag.Y + recoilPitch - math.rad(50) * raise, lag.X, recoilRoll)

	-- reload: roll the gun, dip it, support hand fetches a new mag
	local leftPoint = info.LeftHand
	local reloadW = 0
	local magOffset, magHidden = Vector3.zero, false
	local r = anims.Reload
	if r then
		local p = (t - r.Start) / r.Duration
		local fadeOut = if r.EndAt then clamp01((t - r.EndAt) / 0.25) else 0
		if fadeOut >= 1 then
			anims.Reload = nil
		else
			reloadW = ramp(p, 0, 0.12) * (1 - fadeOut)
			if not r.EndAt and p > 1 then
				reloadW *= 1 - clamp01((p - 1) / 0.2)
			end
			if info.Mag and leftPoint and not info.Pump then
				local magOut = info.Mag + Vector3.new(0, -0.55, 0.1)
				local toMag = ramp(p, 0.1, 0.3) * (1 - ramp(p, 0.75, 0.92))
				local away = ramp(p, 0.3, 0.42) * (1 - ramp(p, 0.5, 0.68))
				local target = info.Mag:Lerp(magOut, away)
				leftPoint = leftPoint:Lerp(target, toMag * (1 - fadeOut))
				-- a real magazine (imported pistols): it drops out of the grip, gone while the hand
				-- fetches a fresh one, then rides in the hand back up into the well
				if info.MagAxis and #movingParts.Mag > 0 and fadeOut <= 0 then
					if p < 0.42 then
						local drop = ramp(p, 0.1, 0.26)
						magOffset = info.MagAxis * 0.7 * drop * drop
						magHidden = drop >= 0.999
					elseif p < 0.68 then
						magOffset = (magOut - info.Mag) * away
					end
				end
			end
		end
	end

	-- bolt cycle (sniper): right hand works the bolt
	local rightPoint = Vector3.zero
	local boltT = (t - anims.Bolt) / 0.75
	if info.Bolt and boltT >= 0 and boltT < 1 then
		local reach = ramp(boltT, 0, 0.25) * (1 - ramp(boltT, 0.75, 1))
		local pull = ramp(boltT, 0.3, 0.45) * (1 - ramp(boltT, 0.5, 0.68))
		local knob = info.Bolt + Vector3.new(0, 0.06 * pull, 0.28 * pull)
		rightPoint = rightPoint:Lerp(knob, reach)
		offset *= CFrame.Angles(0, 0, math.rad(8) * reach)
	end

	-- pump action: the support hand racks the forend back and forward
	local pumpZ = 0
	local pumpT = (t - anims.Pump) / 0.5
	if info.Pump and pumpT >= 0 and pumpT < 1 then
		local slide = ramp(pumpT, 0, 0.4) * (1 - ramp(pumpT, 0.5, 0.95))
		pumpZ = slide * (info.PumpTravel or 0.35)
		offset *= CFrame.new(0, -0.02 * slide, 0.04 * slide) * CFrame.Angles(math.rad(-3) * slide, 0, math.rad(-5) * slide)
	end
	if info.Pump and leftPoint then
		leftPoint += Vector3.new(0, 0, pumpZ)
	end

	-- pistol slide: snaps back and returns on each shot, stays back when empty
	local slideZ = 0
	if info.Slide then
		local travel = info.Slide.Travel or 0.2
		local st = (t - anims.Slide) / 0.1
		if slideLocked then
			slideZ = travel * (if st >= 0 and st < 0.3 then ramp(st, 0, 0.3) else 1)
		else
			if st >= 0 and st < 1 then
				slideZ = travel * ramp(st, 0, 0.3) * (1 - ramp(st, 0.3, 1))
			end
			local rt = (t - anims.SlideRelease) / 0.07
			if rt >= 0 and rt < 1 then
				slideZ = math.max(slideZ, travel * (1 - ramp(rt, 0, 1)))
			end
		end
	end

	-- loading shells: the gun is rolled over, the support hand brings each shell up to the
	-- loading port and thumbs it in
	local showShell = false
	if info.Pump and info.Mag and leftPoint and reloadW > 0 then
		local port = info.Mag
		local belt = port + Vector3.new(0.3, -0.75, 0.55)
		local below = port + Vector3.new(0, -0.14, 0.12)
		local inside = port + Vector3.new(0, 0.02, -0.06)
		local handAt = port
		local sh = anims.Shell
		if sh then
			local q = (t - sh.Start) / sh.Duration
			if q >= 1 then
				anims.Shell = nil
			elseif q < 0.35 then
				handAt = port:Lerp(belt, ramp(q, 0, 0.35))
			elseif q < 0.75 then
				handAt = belt:Lerp(below, ramp(q, 0.35, 0.75))
				showShell = q > 0.4
			else
				handAt = below:Lerp(inside, ramp(q, 0.75, 0.92))
				showShell = q < 0.93
			end
		end
		leftPoint = leftPoint:Lerp(handAt, reloadW)
	end

	-- suppressor on / off: hand goes to the muzzle and twists, the gun cants over
	local at = anims.Attach
	if at and leftPoint then
		local q = (t - at.Start) / at.Duration
		if q >= 1 then
			anims.Attach = nil
		else
			local muzzleAtt = item.PrimaryPart and item.PrimaryPart:FindFirstChild("Muzzle") :: Attachment?
			local tip = if muzzleAtt then muzzleAtt.Position + Vector3.new(0, -0.02, 0.18) else leftPoint
			local reach = ramp(q, 0, 0.22) * (1 - ramp(q, 0.82, 1))
			leftPoint = leftPoint:Lerp(tip, reach)
			local twist = math.sin(q * math.pi * 6) * 0.04 * reach
			offset *= CFrame.new(-0.12 * reach, 0.05 * reach, 0.25 * reach)
				* CFrame.Angles(math.rad(6) * reach, math.rad(14) * reach, math.rad(-20) * reach + twist)
		end
	end

	-- swings, throws and kicks rotate the arm about the shoulder
	local shoulderR = V.ShoulderRight
	local function aboutShoulder(rot: CFrame, move: Vector3?): CFrame
		return CFrame.new(shoulderR) * rot * CFrame.new(-shoulderR + (move or Vector3.zero))
	end
	local action = CFrame.identity
	local hideItem = false
	local s = anims.Swing
	if s then
		local dur = if s.Sharp then 0.38 else 0.6
		local p = (t - s.Start) / dur
		if p >= 1 then
			anims.Swing = nil
		else
			local wind = if s.Sharp
				then CFrame.Angles(math.rad(20), math.rad(-25), math.rad(25))
				else CFrame.Angles(math.rad(30), math.rad(-40), math.rad(15))
			local strike = if s.Sharp
				then CFrame.Angles(math.rad(-18), math.rad(38), math.rad(-25))
				else CFrame.Angles(math.rad(-40), math.rad(75), math.rad(-35))
			local thrust = if s.Sharp then Vector3.new(0, 0, -0.45) else Vector3.new(0, 0, -0.2)
			local rot, move
			if p < 0.3 then
				local a = ramp(p, 0, 0.3)
				rot, move = CFrame.identity:Lerp(wind, a), Vector3.zero
			elseif p < 0.55 then
				local a = ramp(p, 0.3, 0.55)
				rot, move = wind:Lerp(strike, a), thrust * math.sin(math.pi * a)
			else
				local a = ramp(p, 0.55, 1)
				rot, move = strike:Lerp(CFrame.identity, a), Vector3.zero
			end
			action = aboutShoulder(rot, move)
		end
	end
	local throwT = (t - anims.Throw) / 0.9
	if throwT >= 0 and throwT < 1 then
		local back = CFrame.Angles(math.rad(75), math.rad(-15), math.rad(10))
		local release = CFrame.Angles(math.rad(-45), math.rad(20), 0)
		local rot
		if throwT < 0.35 then
			rot = CFrame.identity:Lerp(back, ramp(throwT, 0, 0.35))
		elseif throwT < 0.55 then
			rot = back:Lerp(release, ramp(throwT, 0.35, 0.55))
		else
			rot = release:Lerp(CFrame.identity, ramp(throwT, 0.55, 1))
		end
		action = aboutShoulder(rot, Vector3.new(0, 0, 0.3 * math.sin(math.pi * clamp01(throwT / 0.45))))
		hideItem = throwT > 0.48 and throwT < 0.92
	end
	if kicking then
		local k = math.sin(math.pi * kickT)
		offset *= CFrame.new(0, -0.3 * k, 0.15 * k) * CFrame.Angles(math.rad(-18) * k, 0, math.rad(12) * k)
	end

	local itemCF = cam * offset * action * base
		* CFrame.Angles(math.rad(35) * wallAlpha - math.rad(12) * reloadW, 0, math.rad(28) * reloadW)
		* CFrame.new(0, -0.12 * reloadW, 0)
	item:PivotTo(itemCF)
	for _, part in current.PumpParts do
		local baseCF = part:GetAttribute("BaseCFrame")
		if typeof(baseCF) == "CFrame" then
			part.CFrame = itemCF * CFrame.new(0, 0, pumpZ) * baseCF
		end
	end
	for _, part in movingParts.Slide do
		local baseCF = part:GetAttribute("BaseCFrame")
		if typeof(baseCF) == "CFrame" then
			part.CFrame = itemCF * CFrame.new(0, 0, slideZ) * baseCF
		end
	end
	for _, part in movingParts.Mag do
		local baseCF = part:GetAttribute("BaseCFrame")
		if typeof(baseCF) == "CFrame" then
			part.CFrame = itemCF * CFrame.new(magOffset) * baseCF
		end
	end
	if showShell and leftPoint then
		local handCF = itemCF * CFrame.new(leftPoint) * CFrame.new(0, 0.07, -0.02)
		shellPart.CFrame = handCF * CFrame.Angles(0, math.pi / 2, 0)
		shellBase.CFrame = handCF * CFrame.new(0, 0, 0.17) * CFrame.Angles(0, math.pi / 2, 0)
		shellPart.Parent = folder
		shellBase.Parent = folder
	elseif shellPart.Parent then
		shellPart.Parent = nil
		shellBase.Parent = nil
	end
	for _, d in item:GetChildren() do
		if d:IsA("BasePart") and d.Name ~= "Root" then
			d.LocalTransparencyModifier = if hideItem or (magHidden and d:GetAttribute("Moving") == "Mag") then 1 else 0
		end
	end

	-- keep the real tool hidden from our own camera
	showRealTool(false)

	------------------------------------------------------------------
	-- arms
	------------------------------------------------------------------
	local poleR = cam:VectorToWorldSpace(V.PoleRight)
	local poleL = cam:VectorToWorldSpace(V.PoleLeft)
	placeArm(arms.Right, (cam * CFrame.new(shoulderR)).Position, itemCF * CFrame.new(rightPoint),
		V.WristRight, V.ThumbRight, poleR, if useAvatar then "Right" else nil)
	if leftPoint then
		armFolders.Left.Parent = if useAvatar then nil else folder
		placeArm(arms.Left, (cam * CFrame.new(V.ShoulderLeft)).Position, itemCF * CFrame.new(leftPoint),
			V.WristLeft, V.ThumbLeft, poleL, if useAvatar then "Left" else nil)
	else
		armFolders.Left.Parent = nil
		if useAvatar then
			hideAvatarParts({ "LeftUpperArm", "LeftLowerArm", "LeftHand" })
		end
	end
end

---------------------------------------------------------------------
-- start
---------------------------------------------------------------------
local started = false
function Viewmodel.Start()
	if started then
		return
	end
	started = true
	-- after the default camera and the gun's recoil / sway (Camera + 1)
	RunService:BindToRenderStep("Viewmodel", Enum.RenderPriority.Camera.Value + 20, function(dt)
		local ok, err = pcall(update, dt)
		if not ok then
			warn("[Viewmodel] " .. tostring(err))
		end
	end)
	player.CharacterRemoving:Connect(function()
		clearItem()
		hide()
		clearAvatar()
	end)
end

return Viewmodel
