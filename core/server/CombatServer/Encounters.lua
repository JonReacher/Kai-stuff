--[[
	CombatServer / Encounters
	Spawns enemies (EnemyAI) from markers placed in the map, so a level is built in Studio (or
	by a game's own build script) and only tagged. Nothing here knows any particular map.

	GuardSpawn marker: a BasePart tagged "GuardSpawn" (make it invisible, CanCollide/CanQuery off).
	The enemy starts at its position. Attributes:
	  Weapon        "M4" / "Glock" / ... (a registered gun)       required
	  Role          "Anchor" | "Rifleman" | "Flanker"              default Rifleman
	  Vest, Helmet  armor points (0 / nil = none)
	  Sidearm       true: carries a Glock too
	  DefendRadius  studs it stays within of its post
	  Squad         squad name; one squad shares what it sees by radio (default "Default")
	  Area          name of an EnemyArea it never leaves (default: no limit)
	  GuardName     shown on the label (default: the marker's Name)
	Children (optional): parts or Attachments named Patrol1, Patrol2, ... (its patrol, in order;
	none = it holds its post) and one named Watch (where a static guard keeps looking).

	EnemyArea: a BasePart tagged "EnemyArea" with attribute AreaName. Its world-aligned box
	(position +- size / 2) is the area.

	Enemies stay dead until the next "WorldReset" (Config.AI.RespawnOnlyOnPlayerDeath), or come
	back after Config.AI.RespawnTime when that is off.
]]

local CollectionService = game:GetService("CollectionService")
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local Config = require(ReplicatedStorage:WaitForChild("GunSystem").Config)
local Hooks = require(script.Parent.Hooks)
local EnemyAI = require(script.Parent.EnemyAI)

local Encounters = {}

type Slot = { Marker: BasePart, Brain: any, Generation: number }
local slots: { [BasePart]: Slot } = {}
local squads: { [string]: { any } } = {}

local function pointOf(inst: Instance): Vector3?
	if inst:IsA("BasePart") then
		return inst.Position
	elseif inst:IsA("Attachment") then
		return inst.WorldPosition
	end
	return nil
end

local function areaNamed(name: string?)
	if not name then
		return nil
	end
	for _, part in CollectionService:GetTagged("EnemyArea") do
		if part:IsA("BasePart") and part:GetAttribute("AreaName") == name then
			local half = part.Size / 2
			return { Min = part.Position - half, Max = part.Position + half }
		end
	end
	warn("[Encounters] no EnemyArea named " .. name)
	return nil
end

local function defFor(marker: BasePart)
	local position = marker.Position
	local patrol = { position }
	local i = 1
	while true do
		local p = marker:FindFirstChild("Patrol" .. i)
		local at = p and pointOf(p)
		if not at then
			break
		end
		if i > 1 or (at - position).Magnitude > 0.5 then
			table.insert(patrol, at)
		end
		i += 1
	end
	local watchInst = marker:FindFirstChild("Watch")
	local watch = watchInst and pointOf(watchInst)
	local squadName = marker:GetAttribute("Squad") or "Default"
	squads[squadName] = squads[squadName] or {}
	local yaw
	if watch then
		local look = watch - position
		yaw = math.atan2(-look.X, -look.Z) -- face where they keep watch
	else
		local look = marker.CFrame.LookVector
		yaw = math.atan2(-look.X, -look.Z)
	end
	return {
		Name = marker:GetAttribute("GuardName") or marker.Name,
		Weapon = marker:GetAttribute("Weapon") or "M4",
		Role = marker:GetAttribute("Role") or "Rifleman",
		Vest = marker:GetAttribute("Vest"),
		Helmet = marker:GetAttribute("Helmet"),
		Sidearm = marker:GetAttribute("Sidearm"),
		DefendRadius = marker:GetAttribute("DefendRadius"),
		Position = position,
		Patrol = patrol,
		Watch = watch,
		Area = areaNamed(marker:GetAttribute("Area")),
		Squad = squads[squadName],
		Yaw = yaw,
	}
end

local function spawnSlot(slot: Slot)
	slot.Generation += 1
	local generation = slot.Generation
	if slot.Brain then
		EnemyAI.Despawn(slot.Brain)
		slot.Brain = nil
	end
	if not slot.Marker.Parent then
		return
	end
	local brain = EnemyAI.Spawn(defFor(slot.Marker))
	slot.Brain = brain
	if brain and not Config.AI.RespawnOnlyOnPlayerDeath then
		brain.OnGone = function()
			task.delay(Config.AI.RespawnTime, function()
				if slot.Generation == generation then
					spawnSlot(slot)
				end
			end)
		end
	end
end

local function addMarker(marker: Instance)
	if not marker:IsA("BasePart") or slots[marker] then
		return
	end
	local slot = { Marker = marker, Brain = nil, Generation = 0 }
	slots[marker] = slot
	-- let the rest of the map (its patrol points, areas) arrive first
	task.defer(spawnSlot, slot)
end

local function removeMarker(marker: Instance)
	local slot = slots[marker :: BasePart]
	if slot then
		slots[marker :: BasePart] = nil
		slot.Generation += 1
		if slot.Brain then
			EnemyAI.Despawn(slot.Brain)
		end
	end
end

-- everyone back at their post, fresh, calm and fully loaded
function Encounters.ResetAll()
	for _, slot in slots do
		task.spawn(spawnSlot, slot)
	end
end

function Encounters.Count(): number
	local n = 0
	for _ in slots do
		n += 1
	end
	return n
end

function Encounters.Init()
	if not Config.AI.Enabled then
		return
	end
	for _, marker in CollectionService:GetTagged("GuardSpawn") do
		addMarker(marker)
	end
	CollectionService:GetInstanceAddedSignal("GuardSpawn"):Connect(addMarker)
	CollectionService:GetInstanceRemovedSignal("GuardSpawn"):Connect(removeMarker)
	Hooks.On("WorldReset", Encounters.ResetAll)
end

return Encounters
