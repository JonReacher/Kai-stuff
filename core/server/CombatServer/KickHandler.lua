--[[
	CombatServer / KickHandler
	V = front kick. Breaks doors down (WorldInteract.KickDoor), smashes glass and hurts
	whoever is in front of you. Everyone sees the kick: the server stamps KickTime on the
	character and every client's ProceduralAnimator plays the leg.
]]

local ReplicatedStorage = game:GetService("ReplicatedStorage")

local GunSystem = ReplicatedStorage:WaitForChild("GunSystem")
local Config = require(GunSystem.Config)
local Sounds = require(GunSystem.Sounds)
local HitResolver = require(GunSystem.HitResolver)
local CharacterInfo = require(GunSystem.CharacterInfo)
local Remotes = GunSystem:WaitForChild("Remotes")

local Damage = require(script.Parent.Damage)
local CharacterState = require(script.Parent.CharacterState)
local WorldInteract = require(script.Parent.WorldInteract)

local K = Config.Kick
local KickHandler = {}

local lastKick: { [Player]: number } = {}

local function land(player: Player, character: Model, root: BasePart)
	local look = root.CFrame.LookVector
	local forward = Vector3.new(look.X, 0, look.Z)
	forward = if forward.Magnitude > 1e-3 then forward.Unit else Vector3.new(0, 0, -1)

	local params = RaycastParams.new()
	params.FilterType = Enum.RaycastFilterType.Exclude
	params.FilterDescendantsInstances = { character }
	-- the foot lands around knee to hip height
	local origin = root.Position - Vector3.new(0, 0.8, 0) - forward * 0.3
	local result = workspace:Spherecast(origin, 0.55, forward * K.Reach, params)
	if not result then
		return
	end
	local part = result.Instance

	if WorldInteract.KickDoor(part, forward, result.Position) then
		return
	end
	if WorldInteract.IsBreakable(part) then
		WorldInteract.Break(part, "Blunt", forward, result.Position)
		return
	end
	local victim = HitResolver.GetCharacter(part)
	if victim and victim ~= character then
		Sounds.Play("BluntHit", result.Position)
		Damage.Apply({
			Part = part,
			Position = result.Position,
			Type = "Blunt",
			Amount = K.Damage,
			Weapon = { DisplayName = "Kick", ArmorPenetration = 0 },
			Attacker = player,
			Direction = forward,
		})
		return
	end
	-- a wall, a crate...
	Sounds.Play("BluntHit", result.Position, 0.5)
end

function KickHandler.Init()
	Remotes.Kick.OnServerEvent:Connect(function(player: Player)
		local character = player.Character
		local humanoid = character and character:FindFirstChildOfClass("Humanoid")
		local root = character and character:FindFirstChild("HumanoidRootPart") :: BasePart?
		if not character or not humanoid or not root or humanoid.Health <= 0 then
			return
		end
		if CharacterInfo.IsIncapacitated(character) or character:GetAttribute("Ragdolled") then
			return
		end
		local t = os.clock()
		if lastKick[player] and t - lastKick[player] < K.Cooldown then
			return
		end
		local stance = CharacterInfo.GetStance(character)
		if stance == "Prone" then
			return -- can't kick lying down
		end
		lastKick[player] = t
		if stance == "Crouch" then
			CharacterState.SetStance(character, "Stand") -- stand up into the kick
		end

		character:SetAttribute("KickTime", workspace:GetServerTimeNow())
		Sounds.Play("MeleeSwing", root.Position, 0.7)
		task.delay(K.ImpactTime, function()
			if character.Parent and humanoid.Health > 0 and not CharacterInfo.IsIncapacitated(character) then
				land(player, character, root)
			end
		end)
	end)

	game:GetService("Players").PlayerRemoving:Connect(function(player)
		lastKick[player] = nil
	end)
end

return KickHandler
