--[[
	CombatServer / Damage
	The one place every source of damage goes through: bullets, melee, thrown objects,
	explosions, fire and bleeding. Handles:
	  zone multipliers per damage type, armor, organ / artery / bone injuries,
	  bleeding, light wounds, knockouts, going down (bleed-out timer), revives and death.

	Damage.Apply(info) where info = {
		Part = BasePart?,          -- body part that was hit (nil for raw damage)
		Position = Vector3?,       -- exact hit point (used to work out which organ/bone)
		Character = Model?, Humanoid = Humanoid?,  -- needed when Part is nil
		Type = "Bullet" | "Blunt" | "Sharp" | "Explosive" | "Fire" | "Bleed",
		Base = number?,            -- base damage before zone multipliers (hits)
		Amount = number?,          -- flat damage (fire / bleed)
		DamageMultiplier = number?,-- e.g. after wall penetration
		Weapon = table?,           -- ArmorPenetration, BleedChance
		Attacker = Player?, AllowSelf = boolean?, Source = string? (label for kill feed / hit log)
	}
]]

local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Debris = game:GetService("Debris")

local GunSystem = ReplicatedStorage:WaitForChild("GunSystem")
local Config = require(GunSystem.Config)
local HitResolver = require(GunSystem.HitResolver)
local CharacterInfo = require(GunSystem.CharacterInfo)
local Remotes = GunSystem:WaitForChild("Remotes")
local CharacterState = require(script.Parent.CharacterState)
local Ragdoll = require(script.Parent.Ragdoll)
local Hooks = require(script.Parent.Hooks)

local Damage = {}

local function now(): number
	return workspace:GetServerTimeNow()
end

---------------------------------------------------------------------
-- bleeding
---------------------------------------------------------------------
type Bleed = { Rate: number, Until: number }
local bleeds: { [Humanoid]: { Bleed } } = {}

local function bleedRate(humanoid: Humanoid): number
	local list = bleeds[humanoid]
	if not list then
		return 0
	end
	local t = now()
	local total = 0
	for i = #list, 1, -1 do
		if list[i].Until <= t then
			table.remove(list, i)
		else
			total += list[i].Rate
		end
	end
	return total
end

local function updateBleedAttributes(character: Model, humanoid: Humanoid)
	local rate = bleedRate(humanoid)
	character:SetAttribute("BleedRate", rate)
	local latest = 0
	for _, b in bleeds[humanoid] or {} do
		latest = math.max(latest, b.Until)
	end
	character:SetAttribute("BleedUntil", latest)
end

function Damage.AddBleed(character: Model, humanoid: Humanoid, rate: number, duration: number)
	local list = bleeds[humanoid]
	if not list then
		list = {}
		bleeds[humanoid] = list
	end
	table.insert(list, { Rate = rate, Until = now() + duration })
	updateBleedAttributes(character, humanoid)
end

function Damage.ClearBleeds(character: Model, humanoid: Humanoid)
	bleeds[humanoid] = nil
	character:SetAttribute("BleedRate", 0)
	character:SetAttribute("BleedUntil", 0)
end

---------------------------------------------------------------------
-- down / revive / death
---------------------------------------------------------------------
local downed: { [Humanoid]: Model } = {}

local function removePrompt(character: Model)
	for _, d in character:GetDescendants() do
		if d:IsA("ProximityPrompt") and d.Name == "RevivePrompt" then
			d:Destroy()
		end
	end
end

function Damage.Kill(character: Model, humanoid: Humanoid)
	downed[humanoid] = nil
	removePrompt(character)
	character:SetAttribute("Downed", false)
	humanoid.Health = 0
end

function Damage.Revive(character: Model, humanoid: Humanoid, reviver: Player?)
	if not character:GetAttribute("Downed") or humanoid.Health <= 0 then
		return
	end
	downed[humanoid] = nil
	removePrompt(character)
	character:SetAttribute("Downed", false)
	character:SetAttribute("DownedUntil", 0)
	humanoid.Health = math.max(humanoid.Health, Config.Down.ReviveHealth)
	Damage.ClearBleeds(character, humanoid) -- the reviver patched them up (fractures stay)
	CharacterState.Recover(character)
	Hooks.Fire("Revived", character, reviver)
end

local function createRevivePrompt(character: Model, humanoid: Humanoid)
	local torso = character:FindFirstChild("UpperTorso") or character:FindFirstChild("Torso") or character:FindFirstChild("HumanoidRootPart")
	if not torso then
		return
	end
	local prompt = Instance.new("ProximityPrompt")
	prompt.Name = "RevivePrompt"
	prompt.ActionText = "Revive"
	prompt.ObjectText = character.Name
	prompt.HoldDuration = Config.Down.ReviveHoldTime
	prompt.MaxActivationDistance = Config.Down.ReviveDistance
	prompt.RequiresLineOfSight = false
	prompt.KeyboardKeyCode = Enum.KeyCode.F -- E is lean right
	-- gamepad: revive is on the action wheel (every pad button already has an action), so the
	-- prompt gets a key no pad has and never steals one
	pcall(function()
		prompt.GamepadKeyCode = Enum.KeyCode.F
	end)
	prompt.Parent = torso

	prompt.Triggered:Connect(function(reviver: Player)
		local reviverCharacter = reviver.Character
		if not reviverCharacter or reviverCharacter == character or CharacterInfo.IsIncapacitated(reviverCharacter) then
			return
		end
		local root = reviverCharacter:FindFirstChild("HumanoidRootPart") :: BasePart?
		if not root or (root.Position - (torso :: BasePart).Position).Magnitude > Config.Down.ReviveDistance + 3 then
			return
		end
		Damage.Revive(character, humanoid, reviver)
	end)
end

function Damage.Down(character: Model, humanoid: Humanoid, bleedOutTime: number)
	if humanoid.Health <= 0 then
		return
	end
	local untilTime = now() + bleedOutTime
	if character:GetAttribute("Downed") then
		-- already down: a worse wound shortens the timer
		character:SetAttribute("DownedUntil", math.min(character:GetAttribute("DownedUntil") or untilTime, untilTime))
		return
	end
	humanoid.Health = math.max(1, math.min(humanoid.Health, 1))
	character:SetAttribute("Downed", true)
	character:SetAttribute("DownedUntil", untilTime)
	downed[humanoid] = character
	CharacterState.Incapacitate(character)
	createRevivePrompt(character, humanoid)
	Hooks.Fire("Downed", character)
end

---------------------------------------------------------------------
-- injuries
---------------------------------------------------------------------
local function randomLocal(): Vector3
	return Vector3.new(math.random() - 0.5, math.random() - 0.5, math.random() - 0.5)
end

-- Works out which organ / artery / bone a hit landed on. Coordinates are normalised to
-- the part: X = character's right(+)/left(-), Y = up, Z = back(+)/front(-), each -0.5..0.5.
function Damage.RollInjury(zoneName: string, part: BasePart, position: Vector3?, damageType): string?
	local n = randomLocal()
	if position then
		local rel = part.CFrame:PointToObjectSpace(position)
		n = Vector3.new(rel.X / part.Size.X, rel.Y / part.Size.Y, rel.Z / part.Size.Z)
	end
	local name = part.Name
	local organs = damageType.Organs == true
	local arteryMult = damageType.ArteryMultiplier or 1

	local function boneBreaks(radius: number): boolean
		if damageType.NoBones then
			return false
		end
		if damageType.FractureChance then
			return math.random() < damageType.FractureChance
		end
		if damageType.GeometricBones then
			return math.sqrt(n.X * n.X + n.Z * n.Z) < radius
		end
		return false
	end

	if zoneName == "Head" then
		if not organs then
			return nil -- blunt head hits are handled as knockouts
		end
		return if n.Y > -0.15 then "Brain" else "Face"
	elseif zoneName == "UpperTorso" then
		if not organs then
			return nil
		end
		if math.abs(n.X) < 0.15 and n.Z > 0.25 then
			return "Spine"
		end
		if n.X > -0.4 and n.X < 0.05 and n.Y > -0.05 and n.Y < 0.4 then
			return "Heart" -- left-centre of the chest
		end
		if n.Y > -0.3 then
			return "Lung"
		end
		return nil
	elseif zoneName == "LowerTorso" then
		if not organs then
			return nil
		end
		if math.abs(n.X) < 0.15 and n.Z > 0.25 then
			return "Spine"
		end
		if n.X > 0.1 then
			return "Liver" -- right side
		end
		return "Gut"
	elseif zoneName == "Arm" then
		local upper = string.find(name, "UpperArm") ~= nil or name == "Left Arm" or name == "Right Arm"
		if organs and upper and math.random() < Config.ArteryChance.UpperArm * arteryMult then
			return "BrachialArtery"
		end
		if boneBreaks(Config.BoneRadius) then
			return "ArmFracture"
		end
	elseif zoneName == "Leg" then
		local upper = string.find(name, "UpperLeg") ~= nil or name == "Left Leg" or name == "Right Leg"
		if organs and upper and math.random() < Config.ArteryChance.UpperLeg * arteryMult then
			return "FemoralArtery"
		end
		if boneBreaks(Config.BoneRadius) then
			return if upper then "FemurFracture" else "TibiaFracture"
		end
	end
	return nil
end

local function applyInjury(character: Model, humanoid: Humanoid, name: string)
	local injury = Config.Injuries[name]
	if not injury then
		return
	end
	if injury.Persistent then
		CharacterState.AddPersistentInjury(character, name)
	end
	if injury.Duration then
		character:SetAttribute(name .. "Until", now() + injury.Duration)
	end
	if injury.Bleed then
		Damage.AddBleed(character, humanoid, injury.Bleed, injury.BleedDuration or 60)
	end
	if injury.Down then
		Damage.Down(character, humanoid, injury.BleedOutTime or Config.Down.BleedOutTime)
	end
	CharacterState.Refresh(character)
end

---------------------------------------------------------------------
-- light wounds
---------------------------------------------------------------------
local function applyLegWound(character: Model, humanoid: Humanoid)
	local W = Config.Wounds
	local slow = math.min(W.LegSlowMax, (humanoid:GetAttribute("LegSlow") or 0) + W.LegSlowPerHit)
	humanoid:SetAttribute("LegSlow", slow)
	character:SetAttribute("LegWoundUntil", now() + W.LegWoundDuration)
	CharacterState.Refresh(character)
	task.delay(W.LegWoundDuration + 0.05, function()
		if humanoid.Parent and (character:GetAttribute("LegWoundUntil") or 0) <= now() then
			humanoid:SetAttribute("LegSlow", 0)
			CharacterState.Refresh(character)
		end
	end)
end

local function tagAttacker(humanoid: Humanoid, attacker: Player)
	local old = humanoid:FindFirstChild("creator")
	if old then
		old:Destroy()
	end
	local tag = Instance.new("ObjectValue")
	tag.Name = "creator"
	tag.Value = attacker
	tag.Parent = humanoid
	Debris:AddItem(tag, 20)
end

---------------------------------------------------------------------
-- main entry
---------------------------------------------------------------------
function Damage.Apply(info)
	local character: Model?, humanoid: Humanoid? = info.Character, info.Humanoid
	if info.Part and not character then
		character, humanoid = HitResolver.GetCharacter(info.Part)
	end
	if not character or not humanoid or humanoid.Health <= 0 then
		return nil
	end
	local damageType = Config.DamageTypes[info.Type] or {}
	local weapon = info.Weapon or {}
	local attacker: Player? = info.Attacker

	if attacker then
		if attacker.Character == character and not info.AllowSelf then
			return nil
		end
		local victimPlayer = Players:GetPlayerFromCharacter(character)
		if victimPlayer and victimPlayer ~= attacker and not Config.FriendlyFire and attacker.Team and victimPlayer.Team == attacker.Team then
			return nil
		end
	end

	local zoneName = info.Part and HitResolver.GetZone(info.Part)
	local zone = zoneName and Config.Zones[zoneName]
	local amount: number
	local armorHit, armorStopped = false, false
	local injuryName: string? = nil

	if damageType.Raw or info.Amount then
		amount = info.Amount or 0
	else
		if not zone then
			return nil
		end
		local mult = (damageType.ZoneMultipliers and damageType.ZoneMultipliers[zoneName]) or zone.Multiplier
		amount = (info.Base or 0) * mult * (info.DamageMultiplier or 1)

		if zone.Armor then
			local attribute = zone.Armor .. "Armor"
			local durability = character:GetAttribute(attribute) or 0
			if durability > 0 then
				local armor = Config.Armor[zone.Armor]
				local pen = weapon.ArmorPenetration or 0
				local protection = math.clamp(armor.Protection * (damageType.ArmorMultiplier or 1), 0, 0.95) * (1 - pen)
				local absorbed = amount * protection
				character:SetAttribute(attribute, math.max(0, math.floor(durability - absorbed * armor.DurabilityLoss)))
				amount -= absorbed
				armorHit = true
				armorStopped = math.random() >= pen -- the round/blade didn't get through the plate
			end
		end
		if not armorStopped then
			injuryName = Damage.RollInjury(zoneName :: string, info.Part, info.Position, damageType)
		end
		if not injuryName and damageType.Bruises and zoneName ~= "Head" then
			injuryName = "Bruise" -- beanbags leave a welt, not a wound
		end
		amount = math.max(1, math.floor(amount + 0.5))
	end
	if amount <= 0 then
		return nil
	end

	if attacker then
		tagAttacker(humanoid, attacker)
	end
	local injury = injuryName and Config.Injuries[injuryName]
	local wasDowned = character:GetAttribute("Downed") == true
	local killed, wentDown = false, false

	if wasDowned then
		if not damageType.Raw and not info.NoFinish and amount >= Config.Down.FinishDamage then
			Damage.Kill(character, humanoid)
			killed = true
		end
	elseif injury and injury.Lethal then
		Damage.Kill(character, humanoid)
		killed = true
	else
		local newHealth = humanoid.Health - amount
		if newHealth <= 0 then
			if -newHealth >= Config.Down.OverkillThreshold then
				Damage.Kill(character, humanoid)
				killed = true
			else
				Damage.Down(character, humanoid, Config.Down.BleedOutTime)
				wentDown = true
			end
		else
			humanoid.Health = newHealth
		end
	end

	if not killed and humanoid.Health > 0 and not damageType.Raw then
		if injuryName then
			if (injuryName == "FemurFracture" or injuryName == "TibiaFracture") and info.Part then
				-- remember which leg is broken (two bad legs = can't stand)
				local side = if string.find(info.Part.Name, "Left") then "Left" elseif string.find(info.Part.Name, "Right") then "Right" else nil
				if side then
					character:SetAttribute(side .. "LegBroken", true)
				end
			end
			applyInjury(character, humanoid, injuryName)
			wentDown = wentDown or (injury and injury.Down == true) or false
		end
		if not armorStopped and zone then
			if zone.Effect == "LegWound" then
				applyLegWound(character, humanoid)
			elseif zone.Effect == "ArmWound" then
				character:SetAttribute("ArmWoundUntil", now() + Config.Wounds.ArmWoundDuration)
			end
			if not (injury and injury.Bleed) then
				local chance = weapon.BleedChance or damageType.BleedChance or 0
				if math.random() < chance then
					Damage.AddBleed(character, humanoid, Config.Wounds.GenericBleedRate, Config.Wounds.GenericBleedDuration)
				end
			end
		end
		-- limbs go limp: two bullets anywhere in a leg, or one in the upper arm
		if info.Type == "Bullet" and not armorStopped and zone then
			local partName = info.Part.Name
			local side = if string.find(partName, "Left") then "Left" elseif string.find(partName, "Right") then "Right" else nil
			if side and zoneName == "Leg" then
				local hits = (character:GetAttribute(side .. "LegHits") or 0) + 1
				character:SetAttribute(side .. "LegHits", hits)
				if hits >= Config.Limp.LegHits and Ragdoll.SetLimp(character, side, "Leg") then
					CharacterState.AddPersistentInjury(character, "LimpLeg")
					CharacterState.Refresh(character)
				end
			elseif side and string.find(partName, "UpperArm") then
				local hits = (character:GetAttribute(side .. "UpperArmHits") or 0) + 1
				character:SetAttribute(side .. "UpperArmHits", hits)
				if hits >= Config.Limp.UpperArmHits and Ragdoll.SetLimp(character, side, "Arm") then
					CharacterState.AddPersistentInjury(character, "LimpArm")
					CharacterState.Refresh(character)
				end
			end
		end
		if damageType.KnockoutChance and zoneName == "Head" and not wentDown and math.random() < damageType.KnockoutChance then
			CharacterState.Knockout(character, Config.Knockout.Duration, true)
			injuryName = "Concussion"
		end
		-- a beanbag to the chest or stomach can put you on the ground, winded (less often through a vest)
		local torso = zoneName == "UpperTorso" or zoneName == "LowerTorso"
		if damageType.TorsoKnockdownChance and torso and not wentDown and humanoid.Health > 0
			and not character:GetAttribute("Unconscious")
			and math.random() < damageType.TorsoKnockdownChance * (if armorHit then 0.5 else 1) then
			CharacterState.Knockout(character, damageType.KnockdownTime or 3, false)
			character:SetAttribute("WindedUntil", now() + Config.Injuries.Winded.Duration)
			injuryName = "Winded"
		end
	end

	-- hit reaction data for the client-side animator (flinch, stagger, hand on the wound)
	if not damageType.Raw and info.Part then
		local direction: Vector3? = info.Direction
		if not direction and attacker and attacker.Character and info.Position then
			local head = attacker.Character:FindFirstChild("Head") :: BasePart?
			if head then
				direction = info.Position - head.Position
			end
		end
		direction = if direction and direction.Magnitude > 1e-3 then direction.Unit else Vector3.new(0, 0, 1)
		local t = now()
		character:SetAttribute("HitTime", t)
		character:SetAttribute("HitDir", direction)
		character:SetAttribute("HitPart", info.Part.Name)
		character:SetAttribute("HitStrength", math.clamp(amount / 40, 0.3, 1.5))
		if not armorStopped or not zone or not zone.Armor then
			-- only the worst wound gets a hand on it
			local score = (if injuryName then 100 else 0) + amount
			local current = if (character:GetAttribute("GrabUntil") or 0) > t then character:GetAttribute("GrabScore") or 0 else -1
			if score >= current then
				local grabTime = if injuryName then Config.Animation.GrabTimeInjury else Config.Animation.GrabTimeLight
				character:SetAttribute("GrabScore", score)
				character:SetAttribute("GrabPart", info.Part.Name)
				character:SetAttribute("GrabOffset", if info.Position then info.Part.CFrame:PointToObjectSpace(info.Position) else Vector3.zero)
				character:SetAttribute("GrabUntil", t + grabTime)
			end
		end
		-- stagger: NPC physics is the server's, players shove themselves on their own client
		if not Players:GetPlayerFromCharacter(character) and not killed and humanoid.Health > 0 then
			local root = character:FindFirstChild("HumanoidRootPart") :: BasePart?
			if root and not root.Anchored then
				local flat = Vector3.new(direction.X, 0, direction.Z)
				if flat.Magnitude > 1e-3 then
					root.AssemblyLinearVelocity += flat.Unit * Config.Animation.HitPushSpeed * math.clamp(amount / 40, 0.3, 1.5)
				end
			end
		end
	end

	local label = if zone then zone.Label else (info.Source or info.Type)
	if not damageType.Raw then
		humanoid:SetAttribute("LastHit", string.format("%s -%d%s%s", label, amount,
			if injuryName then " " .. Config.Injuries[injuryName].Label else "",
			if armorHit then " (armor)" else ""))
	end

	local result = {
		Zone = zoneName or info.Type,
		Damage = amount,
		Killed = killed or humanoid.Health <= 0,
		Downed = wentDown,
		Armor = armorHit,
		Injury = injuryName and Config.Injuries[injuryName].Label or nil,
		Penetrated = info.Penetrated,
		Distance = info.Distance,
	}
	if attacker and not damageType.Raw then
		Remotes.Feedback:FireClient(attacker, "Hit", false, result)
	end
	if not damageType.Raw then
		Hooks.Fire("Hit", character, info, result)
	end
	return result
end

---------------------------------------------------------------------
-- background loops: bleeding ticks and bleed-out timers
---------------------------------------------------------------------
task.spawn(function()
	while true do
		task.wait(1)
		for humanoid, _ in bleeds do
			local character = humanoid.Parent
			if not character or humanoid.Health <= 0 then
				bleeds[humanoid] = nil
				continue
			end
			local model = character :: Model
			if not model:GetAttribute("Downed") then
				local rate = bleedRate(humanoid)
				if rate > 0 then
					Damage.Apply({ Character = model, Humanoid = humanoid, Type = "Bleed", Amount = rate })
				end
			end
			updateBleedAttributes(model, humanoid)
		end
	end
end)

task.spawn(function()
	while true do
		task.wait(0.2)
		local t = now()
		for humanoid, character in downed do
			if not humanoid.Parent or humanoid.Health <= 0 then
				downed[humanoid] = nil
			elseif (character:GetAttribute("DownedUntil") or 0) <= t then
				Damage.Kill(character, humanoid)
			end
		end
	end
end)

return Damage
