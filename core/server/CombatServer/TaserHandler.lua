--[[
	CombatServer / TaserHandler
	X26-style taser. The server flies both probes (short range, instant raycasts), strings
	the wires (Beams) from the gun to wherever each probe ended up, and decides the result:

	  * Both probes in the same person, on skin or clothing  -> circuit closes: locked up
	    (ragdoll via CharacterState.Knockout) for KnockdownTime, twitching, no damage.
	  * A probe that lands on a vest- or helmet-covered zone with armor left sticks in the
	    armor and makes no contact, so it doesn't count (realistic: 9 mm barbs, thick armor).
	  * One probe only, or probes in two different people / the wall: nothing happens.

	The wires stay up for the battery cycle and snap if the shooter walks too far away.
]]

local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")
local Debris = game:GetService("Debris")

local GunSystem = ReplicatedStorage:WaitForChild("GunSystem")
local Config = require(GunSystem.Config)
local HitResolver = require(GunSystem.HitResolver)
local Sounds = require(GunSystem.Sounds)
local Remotes = GunSystem:WaitForChild("Remotes")

local CharacterState = require(script.Parent.CharacterState)
local Util = require(script.Parent.Util)
local Hooks = require(script.Parent.Hooks)

local V = Config.Validation
local reject = Util.Reject

local TaserHandler = {}

local function now(): number
	return workspace:GetServerTimeNow()
end

local probeFolder = Instance.new("Folder")
probeFolder.Name = "TaserProbes"
probeFolder.Parent = workspace

---------------------------------------------------------------------
-- probes and wires
---------------------------------------------------------------------
local function makeProbe(position: Vector3, direction: Vector3, stuckTo: BasePart?): (BasePart, Attachment)
	local probe = Instance.new("Part")
	probe.Name = "TaserProbe"
	probe.Size = Vector3.new(0.05, 0.05, 0.22)
	probe.Color = Color3.fromRGB(190, 150, 70)
	probe.Material = Enum.Material.Metal
	probe.CanQuery = false
	probe.CanTouch = false
	probe.Massless = true
	probe.CFrame = CFrame.lookAt(position - direction * 0.08, position + direction)
	if stuckTo and not stuckTo.Anchored then
		probe.CanCollide = false
		local weld = Instance.new("WeldConstraint")
		weld.Part0 = stuckTo
		weld.Part1 = probe
		weld.Parent = probe
	elseif stuckTo then
		probe.Anchored = true
		probe.CanCollide = false
	else
		-- missed everything: the probe drops at the end of its wire
		probe.CanCollide = true
	end
	local att = Instance.new("Attachment")
	att.Name = "Wire"
	att.Position = Vector3.new(0, 0, 0.11)
	att.Parent = probe
	probe.Parent = probeFolder
	return probe, att
end

local function makeWire(from: Attachment, to: Attachment): Beam
	local beam = Instance.new("Beam")
	beam.Name = "TaserWire"
	beam.Attachment0 = from
	beam.Attachment1 = to
	beam.Width0 = 0.025
	beam.Width1 = 0.025
	beam.Color = ColorSequence.new(Color3.fromRGB(170, 120, 70))
	beam.LightEmission = 0
	beam.Transparency = NumberSequence.new(0.1)
	beam.FaceCamera = true
	beam.Segments = 12
	beam.CurveSize0 = 0.4 -- a little slack
	beam.CurveSize1 = -0.4
	beam.Parent = to
	return beam
end

local function sparks(att: Attachment, duration: number)
	local p = Instance.new("ParticleEmitter")
	p.Name = "TaserSparks"
	p.Color = ColorSequence.new(Color3.fromRGB(170, 210, 255), Color3.fromRGB(255, 255, 255))
	p.LightEmission = 1
	p.Size = NumberSequence.new(0.08, 0)
	p.Lifetime = NumberRange.new(0.05, 0.15)
	p.Rate = 60
	p.Speed = NumberRange.new(3, 8)
	p.SpreadAngle = Vector2.new(180, 180)
	p.Texture = "rbxasset://textures/particles/sparkles_main.dds"
	p.Parent = att
	local light = Instance.new("PointLight")
	light.Color = Color3.fromRGB(170, 200, 255)
	light.Brightness = 2
	light.Range = 4
	light.Parent = att.Parent
	task.delay(duration, function()
		p.Enabled = false
		light:Destroy()
	end)
end

---------------------------------------------------------------------
-- the twitch: NPC ragdolls are simulated by the server, so jolt their limbs here.
-- (A tased player's own client does the same for their body: see CombatClient.)
---------------------------------------------------------------------
local LIMBS = { "LeftUpperArm", "RightUpperArm", "LeftLowerArm", "RightLowerArm", "LeftUpperLeg", "RightUpperLeg",
	"LeftLowerLeg", "RightLowerLeg", "UpperTorso", "Head", "Left Arm", "Right Arm", "Left Leg", "Right Leg", "Torso" }

local function twitchNpc(character: Model)
	task.spawn(function()
		while character.Parent and (character:GetAttribute("TasedUntil") or 0) > now() do
			for _, name in LIMBS do
				local part = character:FindFirstChild(name)
				if part and part:IsA("BasePart") and math.random() < 0.5 then
					local jolt = Vector3.new(math.random() - 0.5, math.random() * 0.6, math.random() - 0.5)
					part:ApplyImpulse(jolt * part.AssemblyMass * 0.6)
					part:ApplyAngularImpulse(jolt * part.AssemblyMass * 0.15)
				end
			end
			task.wait(0.06 + math.random() * 0.05)
		end
	end)
end

local function tase(character: Model, humanoid: Humanoid, weapon, attacker: Player)
	local t = now()
	character:SetAttribute("TasedUntil", t + weapon.KnockdownTime)
	CharacterState.Knockout(character, weapon.KnockdownTime, false)
	humanoid:SetAttribute("LastHit", "TASED")
	-- the animator's flinch, so it reads as a hit
	character:SetAttribute("HitTime", t)
	character:SetAttribute("HitStrength", 1.2)
	if not Players:GetPlayerFromCharacter(character) then
		twitchNpc(character)
	end
end

---------------------------------------------------------------------
-- firing
---------------------------------------------------------------------
-- the bottom probe angles down from the top one
local function probeDirections(direction: Vector3, angle: number): (Vector3, Vector3)
	local right = direction:Cross(Vector3.yAxis)
	right = if right.Magnitude > 1e-3 then right.Unit else Vector3.xAxis
	local bottom = CFrame.fromAxisAngle(right, -math.rad(angle)):VectorToWorldSpace(direction)
	return direction, bottom
end

local function castProbe(origin: Vector3, direction: Vector3, range: number, shooter: Model)
	local result = HitResolver.Cast(origin, direction * range, { shooter, probeFolder })
	if not result then
		return { Position = origin + direction * range, Direction = direction }
	end
	local victim, humanoid = HitResolver.GetCharacter(result.Instance)
	local info = { Position = result.Position, Direction = direction, Part = result.Instance }
	if victim and humanoid and humanoid.Health > 0 then
		local zoneName = HitResolver.GetZone(result.Instance)
		local zone = zoneName and Config.Zones[zoneName]
		info.Victim, info.Humanoid = victim, humanoid
		-- barbs can't reach skin through a vest or helmet that's still intact
		info.Blocked = zone ~= nil and zone.Armor ~= nil and (victim:GetAttribute(zone.Armor .. "Armor") or 0) > 0
		info.Contact = zoneName ~= nil and not info.Blocked
	end
	return info
end

function TaserHandler.Init()
	Remotes.Taser.OnServerEvent:Connect(function(player: Player, tool: any, origin: any, direction: any)
		local weapon, character, head = Util.GetEquipped(player, tool, Config.Weapons)
		if not weapon or not weapon.Taser then
			return
		end
		if not Util.IsFiniteVector(origin) or not Util.IsUnitVector(direction) then
			return reject(player, "bad taser arguments", tool)
		end
		if (origin - head.Position).Magnitude > V.MaxOriginDistance then
			return reject(player, "taser origin too far from head", tool)
		end
		if tool:GetAttribute("Reloading") then
			return reject(player, "taser fired while reloading", tool)
		end
		local ammo = tool:GetAttribute("Ammo") or 0
		if ammo <= 0 then
			return reject(player, "no cartridge", tool)
		end
		if not Util.Cooldown(tool, weapon.CycleTime) then
			return reject(player, "taser battery still cycling", tool)
		end
		tool:SetAttribute("Ammo", ammo - 1)

		local handle = tool:FindFirstChild("Handle") :: BasePart
		local muzzle = handle:FindFirstChild("Muzzle") :: Attachment?
		if not muzzle then
			muzzle = Instance.new("Attachment")
			muzzle.Name = "Muzzle"
			muzzle.Parent = handle
		end
		Sounds.Play("TaserFire", handle)
		Hooks.Fire("Gunshot", origin, direction, character, 0.08) -- a taser is quiet

		local topDir, bottomDir = probeDirections(direction, weapon.ProbeAngle)
		local probes = {
			castProbe(origin, topDir, weapon.Range, character),
			castProbe(origin, bottomDir, weapon.Range, character),
		}

		-- the wires take a moment to reach out
		local farthest = math.max((probes[1].Position - origin).Magnitude, (probes[2].Position - origin).Magnitude)
		task.wait(farthest / weapon.ProbeSpeed)

		local wires: { Instance } = {}
		local attachments: { Attachment } = {}
		for _, info in probes do
			local part = info.Part
			local probe, att = makeProbe(info.Position, info.Direction, part)
			table.insert(wires, makeWire(muzzle :: Attachment, att))
			table.insert(attachments, att)
			Debris:AddItem(probe, weapon.CycleTime + 6)
		end

		local a, b = probes[1], probes[2]
		local feedback
		if a.Contact and b.Contact and a.Victim == b.Victim then
			tase(a.Victim, a.Humanoid, weapon, player)
			for _, att in attachments do
				sparks(att, weapon.CycleTime)
			end
			local crackle = Sounds.Loop("TaserCrackle", attachments[1].Parent)
			if crackle then
				task.delay(weapon.CycleTime, function()
					crackle:Destroy()
				end)
			end
			feedback = { Zone = "TASED", Damage = 0, Killed = false, Armor = false, Distance = math.floor((a.Position - origin).Magnitude) }
		elseif a.Blocked or b.Blocked then
			feedback = { Zone = "PROBE STOPPED BY ARMOR", Damage = 0, Killed = false, Armor = true }
		elseif a.Victim or b.Victim then
			feedback = { Zone = "ONE PROBE - NO CIRCUIT", Damage = 0, Killed = false, Armor = false }
		end
		if feedback then
			Remotes.Feedback:FireClient(player, "Hit", false, feedback)
		end

		-- wires come down at the end of the cycle, or snap if the shooter backs off too far
		local snapDistance = weapon.Range * 1.6
		local started = os.clock()
		local conn
		conn = RunService.Heartbeat:Connect(function()
			local done = os.clock() - started > weapon.CycleTime or not muzzle.Parent
			if not done then
				for _, att in attachments do
					if att.Parent and (att.WorldPosition - (muzzle :: Attachment).WorldPosition).Magnitude > snapDistance then
						done = true
					end
				end
			end
			if done then
				conn:Disconnect()
				for _, w in wires do
					w:Destroy()
				end
			end
		end)
	end)
end

return TaserHandler
