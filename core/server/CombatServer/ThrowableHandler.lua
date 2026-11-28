--[[
	CombatServer / ThrowableHandler
	Server-simulated thrown objects. Each projectile is a real physics part owned by the server,
	plus a per-frame raycast along its path so fast throws can't skip through thin walls.

	Behaviors (Config.Throwables):
	  Impact  - rock: bounces around, Blunt damage to anyone it hits fast enough
	  Shatter - glass bottle: breaks on first contact; a direct hit is Blunt + Sharp (cuts)
	  Fuse    - frag grenade: explodes after FuseTime; fragments need line of sight
	  Molotov - shatters into fire on first contact (see FireService)
]]

local Debris = game:GetService("Debris")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")

local GunSystem = ReplicatedStorage:WaitForChild("GunSystem")
local Config = require(GunSystem.Config)
local HitResolver = require(GunSystem.HitResolver)
local CharacterInfo = require(GunSystem.CharacterInfo)
local Remotes = GunSystem:WaitForChild("Remotes")

local Damage = require(script.Parent.Damage)
local CharacterState = require(script.Parent.CharacterState)
local FireService = require(script.Parent.FireService)
local WorldInteract = require(script.Parent.WorldInteract)
local Sounds = require(GunSystem.Sounds)
local Util = require(script.Parent.Util)
local Hooks = require(script.Parent.Hooks)

local ThrowableHandler = {}

local folder = Instance.new("Folder")
folder.Name = "Thrown"
folder.Parent = workspace

---------------------------------------------------------------------
-- effects
---------------------------------------------------------------------
local function shards(position: Vector3, color: Color3, count: number)
	for _ = 1, count do
		local s = Instance.new("Part")
		s.Size = Vector3.new(0.15 + math.random() * 0.15, 0.05, 0.15 + math.random() * 0.2)
		s.Color = color
		s.Material = Enum.Material.Glass
		s.Transparency = 0.3
		s.CanQuery = false
		s.CanTouch = false
		s.CFrame = CFrame.new(position) * CFrame.Angles(math.random() * 6, math.random() * 6, math.random() * 6)
		s.Parent = folder
		s.AssemblyLinearVelocity = Vector3.new(math.random(-12, 12), math.random(4, 14), math.random(-12, 12))
		Debris:AddItem(s, 4)
	end
end

---------------------------------------------------------------------
-- grenade
---------------------------------------------------------------------
local function explode(position: Vector3, cfg, attacker: Player?, grenade: BasePart?)
	WorldInteract.BreakInRadius(position, cfg.Radius * 0.6)

	Sounds.Play("Explosion", position)
	Hooks.Fire("Noise", position, Config.Stealth.Noise.Explosion, nil)
	local explosion = Instance.new("Explosion")
	explosion.Position = position
	explosion.BlastRadius = cfg.Radius * 0.35 -- visual only
	explosion.BlastPressure = 0
	explosion.DestroyJointRadiusPercent = 0
	explosion.ExplosionType = Enum.ExplosionType.NoCraters
	explosion.Parent = workspace

	local origin = position + Vector3.new(0, 0.4, 0)
	local ignore: { Instance } = { folder }
	if grenade then
		table.insert(ignore, grenade)
	end

	for character, humanoid in HitResolver.CharactersInRadius(position, cfg.Radius) do
		if humanoid.Health <= 0 then
			continue
		end
		-- which body parts can the blast actually see? (walls and cover block fragments)
		local visible: { BasePart } = {}
		local nearest = math.huge
		for _, part in character:GetChildren() do
			if part:IsA("BasePart") and HitResolver.GetZone(part) then
				local toPart = part.Position - origin
				local block = HitResolver.Cast(origin, toPart, ignore, true)
				if not block or (block.Position - origin).Magnitude >= toPart.Magnitude - 0.6 then
					table.insert(visible, part)
					nearest = math.min(nearest, toPart.Magnitude)
				end
			end
		end
		if #visible == 0 then
			continue
		end

		if nearest <= cfg.LethalRadius then
			Damage.Apply({ Part = visible[1], Type = "Explosive", Base = 999, Weapon = cfg, Attacker = attacker, AllowSelf = true })
			continue
		end

		local falloff = (1 - math.clamp(nearest / cfg.Radius, 0, 1)) ^ 1.3
		local perFragment = cfg.MaxDamage / cfg.Fragments * falloff
		for _ = 1, cfg.Fragments do
			local part = visible[math.random(1, #visible)]
			local localPoint = Vector3.new(math.random() - 0.5, math.random() - 0.5, math.random() - 0.5) * part.Size
			Damage.Apply({
				Part = part,
				Position = part.CFrame:PointToWorldSpace(localPoint),
				Type = "Explosive",
				Base = perFragment,
				Weapon = cfg,
				Attacker = attacker,
				AllowSelf = true,
				NoFinish = true, -- fragments from one blast don't "finish" someone they just downed
				Source = "FRAG",
				Direction = part.Position - position,
			})
		end

		-- the blast knocks nearby people off their feet
		if humanoid.Health > 0 and nearest <= cfg.KnockdownRadius and not character:GetAttribute("Downed") then
			CharacterState.Knockout(character, Config.Knockout.GrenadeKnockdownTime, false)
			local root = character:FindFirstChild("HumanoidRootPart") :: BasePart?
			if root then
				local away = (root.Position - position) * Vector3.new(1, 0, 1)
				away = if away.Magnitude > 0.01 then away.Unit else Vector3.new(1, 0, 0)
				root.AssemblyLinearVelocity += away * 30 + Vector3.new(0, 18, 0)
			end
		end
	end
end

---------------------------------------------------------------------
-- launching + tracking
---------------------------------------------------------------------
local function launch(player: Player, character: Model, head: BasePart, direction: Vector3, cfg, speedMultiplier: number)
	local p = Instance.new("Part")
	p.Name = cfg.DisplayName
	p.Size = cfg.Size
	p.Color = cfg.Color
	p.Material = cfg.Material
	p.CanTouch = false
	p.TopSurface = Enum.SurfaceType.Smooth
	p.BottomSurface = Enum.SurfaceType.Smooth
	if cfg.Behavior == "Impact" or cfg.Behavior == "Fuse" then
		p.CustomPhysicalProperties = PhysicalProperties.new(2.5, 0.6, 0.35, 1, 1)
	end
	if cfg.Behavior == "Molotov" then
		local flame = Instance.new("Fire") -- the lit rag
		flame.Size = 1.5
		flame.Heat = 2
		flame.Parent = p
	end

	-- spawn just in front of the face, but never inside/through a wall
	local spawnPos = head.Position + direction * 1.8
	local block = HitResolver.Cast(head.Position, direction * 1.8, { character }, true)
	if block then
		spawnPos = block.Position - direction * 0.4
	end
	p.CFrame = CFrame.lookAt(spawnPos, spawnPos + direction)
	p.Parent = folder
	p:SetNetworkOwner(nil)

	local root = character:FindFirstChild("HumanoidRootPart") :: BasePart?
	local inherited = if root then root.AssemblyLinearVelocity * 0.5 else Vector3.zero
	p.AssemblyLinearVelocity = direction * cfg.ThrowSpeed * speedMultiplier + Vector3.new(0, 6, 0) + inherited
	p.AssemblyAngularVelocity = Vector3.new(math.random(-10, 10), math.random(-10, 10), math.random(-10, 10))

	local ignore: { Instance } = { character, p, folder }
	local last = p.Position
	local lastVelocity = p.AssemblyLinearVelocity
	local hitCharacters: { [Model]: boolean } = {}
	local finished = false
	local connection: RBXScriptConnection

	local function finish()
		finished = true
		if connection then
			connection:Disconnect()
		end
	end

	local madeNoise = false
	local function onContact(result: RaycastResult, speed: number)
		-- a rock clattering or a bottle smashing: enemies nearby come and look (distraction)
		if not madeNoise and speed > 10 then
			madeNoise = true
			local radius = if cfg.Behavior == "Impact" then Config.Stealth.Noise.Rock elseif cfg.Behavior == "Shatter" or cfg.Behavior == "Molotov" then Config.Stealth.Noise.Bottle else 0
			if radius > 0 then
				Hooks.Fire("Noise", result.Position, radius, character)
			end
		end
		-- glass: anything thrown hard enough goes through it
		if WorldInteract.IsBreakable(result.Instance) and speed > 15 then
			WorldInteract.Break(result.Instance, "Throw", lastVelocity)
			if cfg.Behavior == "Impact" or cfg.Behavior == "Fuse" then
				-- keep flying through the hole (undo the bounce, lose some speed)
				p.AssemblyLinearVelocity = lastVelocity * 0.75
				return
			end
		end
		local victim = HitResolver.GetCharacter(result.Instance)

		if cfg.Behavior == "Impact" then
			if victim and not hitCharacters[victim] and speed >= cfg.MinDamageSpeed then
				hitCharacters[victim] = true
				Damage.Apply({
					Part = result.Instance,
					Position = result.Position,
					Type = cfg.DamageType,
					Base = cfg.Damage * math.clamp(speed / cfg.ThrowSpeed, 0.5, 1.2),
					Weapon = cfg,
					Attacker = player,
					Direction = lastVelocity,
				})
			end
		elseif cfg.Behavior == "Shatter" then
			if victim then
				Damage.Apply({ Part = result.Instance, Position = result.Position, Type = "Blunt", Base = cfg.Damage, Weapon = cfg, Attacker = player, Direction = lastVelocity })
				Damage.Apply({ Part = result.Instance, Position = result.Position, Type = "Sharp", Base = cfg.CutDamage, Weapon = cfg, Attacker = player, Direction = lastVelocity })
			end
			shards(result.Position, cfg.Color, 8)
			p:Destroy()
			finish()
		elseif cfg.Behavior == "Molotov" then
			shards(result.Position, cfg.Color, 6)
			local normal = result.Normal
			p:Destroy()
			finish()
			FireService.Molotov(result.Position, normal, cfg, player)
		end
	end

	connection = RunService.Heartbeat:Connect(function()
		if finished then
			return
		end
		if not p.Parent then
			finish()
			return
		end
		local pos = p.Position
		local delta = pos - last
		if delta.Magnitude > 0.01 then
			-- look a little ahead so we catch the surface before physics bounces us off it
			local reach = delta + delta.Unit * (p.Size.Magnitude / 2)
			local result = HitResolver.Cast(last, reach, ignore, false)
			if result then
				onContact(result, lastVelocity.Magnitude)
			end
		end
		last = pos
		if p.Parent then
			lastVelocity = p.AssemblyLinearVelocity
		end
	end)

	if cfg.Behavior == "Fuse" then
		task.delay(cfg.FuseTime, function()
			finish()
			if p.Parent then
				local position = p.Position
				explode(position, cfg, player, p)
				p:Destroy()
			end
		end)
	else
		task.delay(10, function()
			finish()
			if p.Parent then
				p:Destroy()
			end
		end)
	end
end

function ThrowableHandler.Init()
	Remotes.Throw.OnServerEvent:Connect(function(player: Player, tool: any, direction: any)
		local cfg, character, head = Util.GetEquipped(player, tool, Config.Throwables)
		if not cfg or not Util.IsUnitVector(direction) then
			return
		end
		if not Util.Cooldown(tool, cfg.Cooldown) then
			return
		end
		local count = tool:GetAttribute("Count") or 0
		if count <= 0 then
			return
		end
		tool:SetAttribute("Count", count - 1)
		launch(player, character, head, direction, cfg, CharacterInfo.Multiplier(character, "ThrowSpeedMultiplier"))
		if count - 1 <= 0 then
			task.delay(0.1, function()
				tool:Destroy()
			end)
		end
	end)
end

return ThrowableHandler
