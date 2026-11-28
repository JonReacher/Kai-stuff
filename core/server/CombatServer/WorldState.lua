--[[
	CombatServer / WorldState
	Decides when the world is put back (Config.Game.ResetPolicy) and announces it with
	Hooks "WorldReset". Encounters (enemies), WorldInteract (tagged doors), Supplies (loot) and
	Extraction (the objective) all listen and reset themselves.

	  "TeamWipe"          a player spawns while nobody else has a living character: a new run.
	                      Solo that's every respawn; in co-op a single respawn doesn't reset.
	  "AnyPlayerRespawn"  any player spawning resets everything.
	  "Manual"            only WorldState.Reset() from game code.
]]

local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local Config = require(ReplicatedStorage:WaitForChild("GunSystem").Config)
local Hooks = require(script.Parent.Hooks)

local WorldState = {}

function WorldState.Reset()
	Hooks.Fire("WorldReset")
end

local function anyoneElseAlive(player: Player): boolean
	for _, other in Players:GetPlayers() do
		local character = other ~= player and other.Character
		local humanoid = character and character:FindFirstChildOfClass("Humanoid")
		if humanoid and humanoid.Health > 0 then
			return true
		end
	end
	return false
end

-- called by CombatServer for every player character, after it is set up
function WorldState.OnSpawn(player: Player)
	local policy = Config.Game.ResetPolicy
	if policy == "AnyPlayerRespawn" or (policy == "TeamWipe" and not anyoneElseAlive(player)) then
		WorldState.Reset()
	end
end

return WorldState
