--[[
	GunSystem / Effects (client only)
	Tracers, impacts, muzzle flash and sounds. Everything here is cosmetic and local.
]]

local Debris = game:GetService("Debris")
local TweenService = game:GetService("TweenService")

local Config = require(script.Parent.Config)
local Sounds = require(script.Parent.Sounds)

local Effects = {}

local folder: Folder? = nil

-- Local folder for effect parts (excluded from bullet raycasts).
function Effects.GetFolder(): Folder
	if folder and folder.Parent then
		return folder
	end
	local f = Instance.new("Folder")
	f.Name = "GunFX_Local"
	f.Parent = workspace
	folder = f
	return f
end

local function makePart(): Part
	local p = Instance.new("Part")
	p.Anchored = true
	p.CanCollide = false
	p.CanTouch = false
	p.CanQuery = false
	p.CastShadow = false
	p.TopSurface = Enum.SurfaceType.Smooth
	p.BottomSurface = Enum.SurfaceType.Smooth
	return p
end

-- Tracers are short cylinder streaks that ride along with the bullet (see Bullets module).
function Effects.CreateTracer(): Part
	local p = makePart()
	p.Shape = Enum.PartType.Cylinder -- a cylinder's length runs along its X axis
	p.Material = Enum.Material.Neon
	p.Color = Config.Effects.TracerColor
	p.Transparency = 1 -- shown once positioned
	p.Size = Vector3.new(0.1, Config.Effects.TracerDiameter, Config.Effects.TracerDiameter)
	p.Parent = Effects.GetFolder()
	return p
end

-- Places the streak between tail and head. visible=false hides it (e.g. right in front of your eyes).
function Effects.UpdateTracer(p: Part, tail: Vector3, head: Vector3, visible: boolean)
	local length = (head - tail).Magnitude
	if length < 0.05 or not visible then
		p.Transparency = 1
		return
	end
	p.Transparency = Config.Effects.TracerTransparency
	p.Size = Vector3.new(length, Config.Effects.TracerDiameter, Config.Effects.TracerDiameter)
	-- lookAt points -Z at the head; rotate 90 degrees so the cylinder's X axis lies along the path
	p.CFrame = CFrame.lookAt((tail + head) / 2, head) * CFrame.Angles(0, math.pi / 2, 0)
end

function Effects.RemoveTracer(p: Part?)
	if not p then
		return
	end
	TweenService:Create(p, TweenInfo.new(0.05), { Transparency = 1 }):Play()
	Debris:AddItem(p, 0.1)
end

function Effects.Impact(position: Vector3, normal: Vector3, hitCharacter: boolean)
	local p = makePart()
	p.Material = hitCharacter and Enum.Material.SmoothPlastic or Enum.Material.Slate
	p.Color = hitCharacter and Color3.fromRGB(140, 0, 0) or Color3.fromRGB(30, 30, 30)
	p.Size = hitCharacter and Vector3.new(0.25, 0.25, 0.25) or Vector3.new(0.2, 0.2, 0.05)
	p.CFrame = CFrame.lookAt(position, position + normal)
	p.Parent = Effects.GetFolder()

	Sounds.Play(if hitCharacter then "BulletFlesh" else "BulletImpact", position)
	local life = hitCharacter and 0.4 or Config.Effects.ImpactLifetime
	TweenService:Create(p, TweenInfo.new(life, Enum.EasingStyle.Quad, Enum.EasingDirection.In), { Transparency = 1 }):Play()
	Debris:AddItem(p, life + 0.05)
end

--[[
	Muzzle flash, built in layers like a real one:
	  * a white-hot core right at the muzzle
	  * the forward plume (two tapering cylinders of burning gas)
	  * 3-4 petals blown out sideways by the flash hider, random each shot
	  * a soft orange glow sphere and a strong, very short light
	  * a puff of grey smoke that drifts and fades for half a second
	All flash pieces live for ~2 frames, randomly scaled and rolled so no two shots look alike.
	Uses the gun's "Muzzle" attachment when it has one.
]]
local function flashPiece(shape: Enum.PartType?, size: Vector3, cf: CFrame, color: Color3, transparency: number): Part
	local p = makePart()
	if shape then
		p.Shape = shape
	end
	p.Material = Enum.Material.Neon
	p.Color = color
	p.Transparency = transparency
	p.Size = size
	p.CFrame = cf
	return p
end

local function muzzleCFrame(handle: BasePart, direction: Vector3?, scale: number): CFrame
	local att = handle:FindFirstChild("Muzzle")
	if att and att:IsA("Attachment") then
		return att.WorldCFrame
	end
	-- no attachment: use whichever end of the handle's long axis points along the shot
	local cf = handle.CFrame
	local axes = {
		{ cf.RightVector, handle.Size.X },
		{ cf.UpVector, handle.Size.Y },
		{ cf.LookVector, handle.Size.Z },
	}
	table.sort(axes, function(a, b)
		return a[2] > b[2]
	end)
	local axis, length = axes[1][1], axes[1][2]
	local forward = direction or cf.LookVector
	if axis:Dot(forward) < 0 then
		axis = -axis
	end
	local pos = handle.Position + axis * (length / 2 + 0.1 * scale)
	return CFrame.lookAt(pos, pos + axis)
end

function Effects.MuzzleFlash(handle: BasePart?, direction: Vector3?, size: number?)
	if not handle then
		return
	end
	local s = (size or 1) * (0.85 + math.random() * 0.3)
	local base = muzzleCFrame(handle, direction, s) * CFrame.Angles(0, 0, math.random() * math.pi * 2)
	local life = Config.Effects.MuzzleFlashTime
	local hot = Color3.fromRGB(255, 244, 214)
	local flame = Config.Effects.MuzzleFlashColor
	local outer = Color3.fromRGB(255, 140, 50)
	local pieces = {}

	-- core
	table.insert(pieces, flashPiece(Enum.PartType.Ball, Vector3.one * 0.2 * s, base * CFrame.new(0, 0, -0.05 * s), hot, 0.05))
	-- forward plume: a fat short section and a thin longer tongue
	local plume = (0.35 + math.random() * 0.25) * s
	table.insert(pieces, flashPiece(Enum.PartType.Cylinder, Vector3.new(plume, 0.17 * s, 0.17 * s),
		base * CFrame.new(0, 0, -plume / 2) * CFrame.Angles(0, math.pi / 2, 0), flame, 0.2))
	local tongue = (0.5 + math.random() * 0.4) * s
	table.insert(pieces, flashPiece(Enum.PartType.Cylinder, Vector3.new(tongue, 0.07 * s, 0.07 * s),
		base * CFrame.new(0, 0, -tongue / 2 - 0.1 * s) * CFrame.Angles(0, math.pi / 2, 0), hot, 0.25))
	-- side petals
	local petals = math.random(3, 4)
	for i = 1, petals do
		local roll = (i / petals) * math.pi * 2 + math.random() * 0.4
		local out = math.rad(55 + math.random() * 20)
		local len = (0.18 + math.random() * 0.14) * s
		local petalCF = base * CFrame.Angles(0, 0, roll) * CFrame.Angles(out, 0, 0) * CFrame.new(0, 0, -len / 2)
		table.insert(pieces, flashPiece(nil, Vector3.new(0.035 * s, 0.035 * s, len), petalCF, flame, 0.3))
	end
	-- glow
	table.insert(pieces, flashPiece(Enum.PartType.Ball, Vector3.one * 0.6 * s, base * CFrame.new(0, 0, -0.18 * s), outer, 0.8))

	local fx = Effects.GetFolder()
	for _, piece in pieces do
		piece.Parent = fx
		Debris:AddItem(piece, life)
	end

	local light = Instance.new("PointLight")
	light.Color = flame
	light.Range = 16 * s
	light.Brightness = 6
	light.Shadows = true
	light.Parent = pieces[1]

	-- smoke puff
	for _ = 1, 2 do
		local puff = makePart()
		puff.Shape = Enum.PartType.Ball
		puff.Material = Enum.Material.SmoothPlastic
		puff.Color = Color3.fromRGB(170, 170, 165)
		puff.Transparency = 0.75
		puff.Size = Vector3.one * 0.15 * s
		puff.CFrame = base * CFrame.new((math.random() - 0.5) * 0.1, (math.random() - 0.5) * 0.1, -0.15 * s)
		puff.Parent = fx
		local drift = base.LookVector * (0.4 + math.random() * 0.4) + Vector3.new(0, 0.35, 0)
		TweenService:Create(puff, TweenInfo.new(0.55, Enum.EasingStyle.Quad, Enum.EasingDirection.Out), {
			Size = Vector3.one * (0.55 + math.random() * 0.3) * s,
			Transparency = 1,
			CFrame = puff.CFrame + drift,
		}):Play()
		Debris:AddItem(puff, 0.6)
	end
end

-- Plays a named sound from Config.Sounds (see the Sounds module).
function Effects.PlaySound(where: any?, soundName: string?, volumeScale: number?)
	if not soundName or soundName == "" then
		return
	end
	Sounds.Play(soundName, where, volumeScale)
end

return Effects
