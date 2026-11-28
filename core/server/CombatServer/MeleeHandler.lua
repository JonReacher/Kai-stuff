--[[
	CombatServer / MeleeHandler
	Validates melee swings (cooldown, reach, line of sight) and applies Blunt / Sharp damage.
	Also plays a simple server-side swing by rotating the tool's grip (placeholder for an animation).
]]

local ReplicatedStorage = game:GetService("ReplicatedStorage")
local TweenService = game:GetService("TweenService")

local GunSystem = ReplicatedStorage:WaitForChild("GunSystem")
local Config = require(GunSystem.Config)
local HitResolver = require(GunSystem.HitResolver)
local CharacterInfo = require(GunSystem.CharacterInfo)
local Remotes = GunSystem:WaitForChild("Remotes")

local Damage = require(script.Parent.Damage)
local WorldInteract = require(script.Parent.WorldInteract)
local Util = require(script.Parent.Util)

local MeleeHandler = {}

local baseGrip: { [Tool]: CFrame } = {} -- also saved on the tool (BaseGrip), see CharacterState's note on weak tables

local function swingVisual(tool: Tool, sharp: boolean)
	if not baseGrip[tool] then
		local saved = tool:GetAttribute("BaseGrip")
		baseGrip[tool] = if typeof(saved) == "CFrame" then saved else tool.Grip
		tool:SetAttribute("BaseGrip", baseGrip[tool])
		tool.Destroying:Connect(function()
			baseGrip[tool] = nil
		end)
	end
	local base = baseGrip[tool]
	-- knife: quick forward stab. bat: big arc.
	local swung = if sharp then base * CFrame.new(0, 0, 1.2) else base * CFrame.Angles(math.rad(-80), 0, math.rad(30))
	local out = TweenService:Create(tool, TweenInfo.new(0.08), { Grip = swung })
	out:Play()
	out.Completed:Once(function()
		TweenService:Create(tool, TweenInfo.new(0.2), { Grip = base }):Play()
	end)
end

function MeleeHandler.Init()
	Remotes.Melee.OnServerEvent:Connect(function(player: Player, tool: any, direction: any, hitPart: any, hitPosition: any)
		local melee, character, head = Util.GetEquipped(player, tool, Config.Melee)
		if not melee then
			return
		end
		if not Util.IsUnitVector(direction) then
			return
		end
		local cooldown = melee.Cooldown * CharacterInfo.Multiplier(character, "MeleeCooldownMultiplier")
		if not Util.Cooldown(tool, cooldown) then
			return
		end
		swingVisual(tool, melee.DamageType == "Sharp")

		if hitPart == nil then
			return -- whiff
		end
		if typeof(hitPart) ~= "Instance" or not hitPart:IsA("BasePart") or not Util.IsFiniteVector(hitPosition) then
			return
		end

		local V = Config.Validation

		-- windows: a bat smashes them in one hit; a knife cracks them, then breaks them on
		-- the second hit and the player cuts themselves on the glass
		if WorldInteract.IsBreakable(hitPart) then
			if (hitPosition - head.Position).Magnitude <= melee.Range + V.MeleeRangeTolerance then
				local result = WorldInteract.Break(hitPart, melee.DamageType, direction, hitPosition)
				if result == "broken" and melee.DamageType == "Sharp" then
					local humanoid = character:FindFirstChildOfClass("Humanoid")
					if humanoid then
						Damage.Apply({
							Character = character,
							Humanoid = humanoid,
							Type = "Cut",
							Amount = Config.World.KnifeGlassSelfDamage,
						})
						Remotes.Feedback:FireClient(player, "SelfCut", false, Config.World.KnifeGlassSelfDamage)
					end
				end
			end
			return
		end

		local victim = HitResolver.GetCharacter(hitPart)
		if not victim or victim == character then
			return
		end
		if (hitPosition - head.Position).Magnitude > melee.Range + V.MeleeRangeTolerance then
			return Util.Reject(player, "melee out of reach")
		end
		if (hitPosition - hitPart.Position).Magnitude > hitPart.Size.Magnitude / 2 + V.HitPartTolerance then
			return Util.Reject(player, "melee hit position too far from part")
		end
		local toHit = hitPosition - head.Position
		local wall = HitResolver.Cast(head.Position, toHit, { character }, true)
		if wall and (wall.Position - head.Position).Magnitude < toHit.Magnitude - 0.5 then
			return Util.Reject(player, "melee through a wall")
		end

		Damage.Apply({
			Part = hitPart,
			Position = hitPosition,
			Type = melee.DamageType,
			Base = melee.Damage,
			Weapon = melee,
			Attacker = player,
			Direction = direction,
		})
	end)
end

return MeleeHandler
