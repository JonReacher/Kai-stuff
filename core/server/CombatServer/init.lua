--[[
	CombatServer (ModuleScript in ServerScriptService; its modules are its children)
	The core. A game starts it once from its own server Script:

	    local Combat = require(game.ServerScriptService:WaitForChild("CombatServer"))
	    Combat.Start()

	Everything about the game comes from Config (core defaults + ReplicatedStorage.GameConfig),
	mainly Config.Game: features, weapons, reset policy, respawn time, teams.

	  Damage            all damage, injuries, bleeding, down / revive / death
	  CharacterState    stances, movement, knockouts, ragdoll on/off
	  Ragdoll           joint <-> ball-socket swapping
	  GunHandler        guns (ammo, reload, validated ballistic hits)
	  MeleeHandler      bat / knife
	  ThrowableHandler  rock / bottle / grenade / molotov
	  FireService       molotov flames and burning wood
	  KickHandler       V: kick doors down, glass, people
	  TaserHandler      taser probes, wires and lock-up
	  StealthHandler    suppressors, takedowns, dragging bodies
	  Loadout           what each player deploys with
	  WeaponRegistry    builds the Tools from Config.Tools
	  WorldInteract     glass, doors (tag "Door")
	  WorldState        when the world resets (Hooks "WorldReset")
	  Encounters        enemies from "GuardSpawn" markers
	  Supplies          bandages, loot on "LootSpot" markers
	  Extraction        carry-and-extract objective ("ObjectiveSpot" / "ExfilZone")
	  Interact          gamepad pick-up of loot / the objective (Remotes.Interact)
	  Hooks             the event API game code listens to
]]

local Combat = {}
local started = false

-- the public modules, for game code: Combat.Hooks.On(...), Combat.WorldState.Reset(), ...
for _, name in { "Hooks", "Damage", "CharacterState", "WorldInteract", "WorldState", "Encounters", "Loadout", "WeaponRegistry", "EnemyAI", "Extraction", "Supplies", "Util", "Interact" } do
	Combat[name] = require(script[name])
end

local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local Teams = game:GetService("Teams")

local GunSystem = ReplicatedStorage:WaitForChild("GunSystem")
local Config = require(GunSystem.Config)
local Remotes = GunSystem:WaitForChild("Remotes")

local CharacterState = Combat.CharacterState
local Util = Combat.Util
local Loadout = Combat.Loadout
local Hooks = Combat.Hooks
local WorldState = Combat.WorldState

-- options (optional): a table merged into Config.Game before anything starts
function Combat.Start(options: { [string]: any }?)
	if started then
		warn("[Combat] Start called twice")
		return
	end
	started = true
	if options then
		Config.Merge(Config.Game, options)
	end
	local G = Config.Game
	local F = G.Features

	-- create the shared "Master" sound group up front so every client finds the same one
	require(GunSystem:WaitForChild("Sounds")).SetMasterVolume(1)

	-- the tools must exist before anyone (players or enemies) is handed one
	Combat.WeaponRegistry.Build()

	require(script.GunHandler).Init()
	require(script.MeleeHandler).Init()
	require(script.ThrowableHandler).Init()
	require(script.KickHandler).Init()
	require(script.TaserHandler).Init()
	require(script.StealthHandler).Init()
	Loadout.Init()
	require(script.NpcMotion).Init()
	Combat.WorldInteract.Init()
	Combat.Interact.Init()
	Combat.Supplies.Init()
	if F.AI then
		Combat.Encounters.Init()
	end
	if F.Extraction then
		Combat.Extraction.Init()
	end

	-- teams (co-op / PvP): auto-assigned; Config.FriendlyFire decides if teammates can hurt each other
	if G.Teams then
		for _, t in G.Teams do
			if not Teams:FindFirstChild(t.Name) then
				local team = Instance.new("Team")
				team.Name = t.Name
				team.TeamColor = t.Color or BrickColor.random()
				team.AutoAssignable = t.AutoAssignable ~= false
				team.Parent = Teams
			end
		end
	end

	---------------------------------------------------------------------
	-- stance requests (C = crouch, X = prone)
	---------------------------------------------------------------------
	local lastStanceChange: { [Player]: number } = {}

	Remotes.Stance.OnServerEvent:Connect(function(player: Player, stance: any)
		if typeof(stance) ~= "string" or not Config.Stances[stance] then
			return
		end
		local character = player.Character
		if not character then
			return
		end
		local t = os.clock()
		if lastStanceChange[player] and t - lastStanceChange[player] < 0.25 then
			return
		end
		lastStanceChange[player] = t
		CharacterState.SetStance(character, stance)
	end)

	-- lean requests (hold Q / E): -1, 0 or 1
	local lastLeanChange: { [Player]: number } = {}
	Remotes.Lean.OnServerEvent:Connect(function(player: Player, lean: any)
		if lean ~= -1 and lean ~= 0 and lean ~= 1 then
			return
		end
		local character = player.Character
		if not character then
			return
		end
		local t = os.clock()
		if lastLeanChange[player] and t - lastLeanChange[player] < 0.08 then
			return
		end
		lastLeanChange[player] = t
		CharacterState.SetLean(character, lean)
	end)

	-- where a player is aiming (up/down), so everyone else sees their gun pitched the same way
	local lastAim: { [Player]: number } = {}
	Remotes.Aim.OnServerEvent:Connect(function(player: Player, pitch: any)
		if typeof(pitch) ~= "number" or pitch ~= pitch then
			return
		end
		local t = os.clock()
		if lastAim[player] and t - lastAim[player] < 0.05 then
			return
		end
		lastAim[player] = t
		local character = player.Character
		if character then
			character:SetAttribute("AimPitch", math.clamp(pitch, -1.3, 1.3))
		end
	end)
	Players.PlayerRemoving:Connect(function(player)
		lastAim[player] = nil
	end)

	---------------------------------------------------------------------
	-- menu: players spawn when they press DEPLOY, then respawn automatically
	---------------------------------------------------------------------
	-- without the menu, players spawn straight away
	Players.CharacterAutoLoads = not F.Menu
	local RESPAWN_TIME = G.RespawnTime or 6

	Remotes.Deploy.OnServerEvent:Connect(function(player: Player)
		if player:GetAttribute("Deployed") then
			return
		end
		player:SetAttribute("Deployed", true)
		player:LoadCharacter()
	end)

	local function watchForRespawn(player: Player, character: Model)
		local humanoid = character:WaitForChild("Humanoid", 10) :: Humanoid?
		if not humanoid then
			return
		end
		humanoid.Died:Connect(function()
			task.delay(RESPAWN_TIME, function()
				if player.Parent and player.Character == character then
					player:LoadCharacter()
				end
			end)
		end)
	end

	---------------------------------------------------------------------
	-- players
	---------------------------------------------------------------------
	local function onCharacter(player: Player, character: Model)
		CharacterState.Setup(character)
		for name, value in Config.PlayerSpawnArmor do
			character:SetAttribute(name, value)
		end
		character.ChildAdded:Connect(Util.InitTool)
		local backpack = player:WaitForChild("Backpack")
		-- the loadout decides which StarterPack tools you keep and fits their attachments
		-- before the models are built
		local function prepare(tool: Instance)
			if tool:IsA("Tool") and Loadout.PrepareTool(player, tool) then
				Util.InitTool(tool)
			end
		end
		for _, tool in backpack:GetChildren() do
			prepare(tool)
		end
		backpack.ChildAdded:Connect(prepare)
		task.delay(0.3, function()
			Loadout.Order(player) -- hotbar: primary, secondary, melee, utility
			Hooks.Fire("PlayerSpawned", player, character)
		end)
		WorldState.OnSpawn(player)
	end

	local function onPlayer(player: Player)
		-- Shift is "hold breath" here, so turn off Roblox's Shift-lock camera toggle
		player.DevEnableMouseLock = false
		player.CharacterAdded:Connect(function(character)
			task.spawn(watchForRespawn, player, character)
			onCharacter(player, character)
		end)
		if player.Character then
			task.spawn(onCharacter, player, player.Character)
		end
	end

	Players.PlayerAdded:Connect(onPlayer)
	for _, player in Players:GetPlayers() do
		onPlayer(player)
	end
	Players.PlayerRemoving:Connect(function(player)
		lastStanceChange[player] = nil
		lastLeanChange[player] = nil
	end)
end -- Combat.Start

return Combat
