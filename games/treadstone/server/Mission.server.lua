--[[
	Treadstone / Mission (server Script)
	One solo run, not timed, nothing kept between runs:

	  1. ESCAPE      you start in the brig of the cartel's boat (a captive: the guards ignore you
	                 until you step out of the cell). Hold G at the cell door to pick its lock.
	  2. THE BOAT    neutralize the crew of four (kill, knock out, or make them surrender). Your
	                 gear is in the evidence locker in the captain's cabin (click it).
	  3. TURN BACK   with the crew dealt with, the helm in the wheelhouse works: sail north back
	                 to the island and tie up at the pier (or wherever you can get ashore).
	  4. TREADSTONE  optional objectives, in any order:
	                   * free the prisoner (Webb) from the prison camp (west) and bring him to the boat
	                   * recover the stolen CIA case from the airfield hangar (east): carry it on board
	                   * kill the cartel leader, Rafael Ortega, in the mansion compound (north)
	  5. EXTRACT     get back on the boat and sail out to sea. The summary shows what you did.
	Dying resets the run (enemies, doors, loot, the case, the prisoner and the boat).
]]

local Players = game:GetService("Players")
local RunService = game:GetService("RunService")
local ServerScriptService = game:GetService("ServerScriptService")
local CollectionService = game:GetService("CollectionService")

local Combat = require(ServerScriptService:WaitForChild("CombatServer"))
local Hooks = Combat.Hooks
local CharacterInfo = require(game:GetService("ReplicatedStorage"):WaitForChild("GunSystem"):WaitForChild("CharacterInfo"))

local Boat = require(script.Parent:WaitForChild("Boat"))
local Hostage = require(script.Parent:WaitForChild("Hostage"))
local Map = script.Parent:WaitForChild("Map")
local Layout = require(Map:WaitForChild("Layout"))
local Garrison = require(Map:WaitForChild("Garrison"))

local LEADER_MODEL = "Enemy - " .. Garrison.LeaderName
local GEAR_BANDAGES = 3

Boat.Init()

-- wait for the island (World builds it, or finds it saved in the place)
local island = workspace:WaitForChild("Treadstone", 120)
while island and not island:GetAttribute("Built") do
	task.wait(0.2)
end
require(Map:WaitForChild("Build")).HideMarkers() -- the boat crew's markers too

-- where Webb is held: the HostageSpawn marker (Sites; movable in Studio), feet at its bottom
local hostageMarker = CollectionService:GetTagged("HostageSpawn")[1] :: BasePart?
local HOSTAGE_CELL = if hostageMarker then hostageMarker.Position - Vector3.new(0, hostageMarker.Size.Y / 2, 0)
	else Vector3.new(-227.6, 8, 15.6)

---------------------------------------------------------------------
-- run state
---------------------------------------------------------------------
local phase = "Cell" -- Cell | Boat | Sail | Island | Done
local runStart = os.clock()
local kills = 0
local loud = false
local crewSeen = false
local leaderDead = false
local caseState = "Hangar" -- Hangar | Carried | Dropped | Secured
local result: string? = nil
local notices: { [Player]: { Text: string, Until: number } } = {}

local function notice(player: Player, text: string, seconds: number?)
	notices[player] = { Text = text, Until = os.clock() + (seconds or 4) }
end

-- his cell door: the door nearest to where he's held
local function hostageDoor(): Model?
	local best, bestDist = nil, 7
	for _, model in CollectionService:GetTagged("Door") do
		local panel = model:IsA("Model") and model:FindFirstChild("Panel") :: BasePart?
		if panel then
			local d = ((panel.Position - HOSTAGE_CELL) * Vector3.new(1, 0, 1)).Magnitude
			if d < bestDist then
				best, bestDist = model, d
			end
		end
	end
	return best
end

local function crewRemaining(): (number, boolean)
	local enemies = workspace:FindFirstChild("Enemies")
	local left, present = 0, 0
	for _, name in Boat.CrewNames do
		local model = enemies and enemies:FindFirstChild("Enemy - " .. name)
		local humanoid = model and model:FindFirstChildOfClass("Humanoid")
		if model and humanoid then
			present += 1
			if humanoid.Health > 0 and not model:GetAttribute("Unconscious") and not model:GetAttribute("Surrendered")
				and not model:GetAttribute("Downed") then
				left += 1
			end
		end
	end
	if present == #Boat.CrewNames then
		crewSeen = true
	end
	return left, crewSeen
end

local function rootOf(player: Player): BasePart?
	local c = player.Character
	local h = c and c:FindFirstChildOfClass("Humanoid")
	if not h or h.Health <= 0 then
		return nil
	end
	return c:FindFirstChild("HumanoidRootPart") :: BasePart?
end

local function onIsland(position: Vector3): boolean
	local flat = (position - Layout.IslandCenter) * Vector3.new(1, 0, 1)
	return flat.Magnitude < 470 and position.Y > 3 and not Boat.Contains(position)
end

local function format(seconds: number): string
	return string.format("%d:%02d", math.floor(seconds / 60), math.floor(seconds % 60))
end

---------------------------------------------------------------------
-- the evidence locker: your loadout (Config.Loadout.KitOnSpawn = false) and some bandages
---------------------------------------------------------------------
do
	local locker = Boat.Locker
	local function take(player: Player)
		local root = rootOf(player)
		if not root or (root.Position - locker.Position).Magnitude > 9 or CharacterInfo.IsIncapacitated(player.Character) then
			return
		end
		if Combat.Loadout.GiveKit(player) then
			player:SetAttribute("Bandages", math.max(player:GetAttribute("Bandages") or 0, GEAR_BANDAGES))
			notice(player, "GEAR RECOVERED: your loadout and " .. GEAR_BANDAGES .. " bandages")
		else
			notice(player, "You already have your gear")
		end
	end
	if RunService:IsStudio() then
		-- Studio tests: take the gear the way a click does; read the run's state
		local f = Instance.new("BindableFunction")
		f.Name = "TreadstoneTest"
		f.OnInvoke = function(action: string, player: Player?)
			if action == "locker" and player then
				take(player)
				return true
			end
			return { Phase = phase, Case = caseState, Leader = leaderDead, Hostage = Hostage.State(), Kills = kills, Loud = loud, Result = result }
		end
		f.Parent = game:GetService("ServerStorage")
	end
	local click = Instance.new("ClickDetector")
	click.MaxActivationDistance = 8
	click.Parent = locker
	click.MouseClick:Connect(take)
	Combat.Interact.Register(locker, take, 8)
	local gui = Instance.new("BillboardGui")
	gui.Size = UDim2.fromOffset(220, 36)
	gui.StudsOffset = Vector3.new(0, 4, 0)
	gui.MaxDistance = 12
	gui.AlwaysOnTop = false
	local text = Instance.new("TextLabel")
	text.Size = UDim2.fromScale(1, 1)
	text.BackgroundTransparency = 1
	text.Font = Enum.Font.GothamBold
	text.TextSize = 13
	text.TextColor3 = Color3.fromRGB(255, 225, 150)
	text.TextStrokeTransparency = 0.4
	text.Text = "EVIDENCE LOCKER\nclick to take your gear"
	text.Parent = gui
	gui.Parent = locker
end

---------------------------------------------------------------------
-- events
---------------------------------------------------------------------
Hooks.On("Killed", function(character: Model)
	if phase == "Done" then
		return
	end
	if character:GetAttribute("Hostile") then
		kills += 1
	end
	if character.Name == LEADER_MODEL then
		leaderDead = true
		for _, p in Players:GetPlayers() do
			notice(p, "RAFAEL ORTEGA IS DEAD", 5)
		end
	end
end)
Hooks.On("AIStateChanged", function(_character: Model, state: string)
	if state == "Combat" and phase ~= "Done" then
		loud = true
	end
end)
Hooks.On("ObjectiveTaken", function(player: Player)
	caseState = "Carried"
	notice(player, "CIA CASE TAKEN: get it on board the boat")
end)
Hooks.On("ObjectiveDropped", function()
	caseState = "Dropped"
end)
Hooks.On("Extracted", function(player: Player)
	caseState = "Secured"
	notice(player, "CIA CASE SECURED ON THE BOAT", 5)
end)
Hooks.On("HostageFreed", function(player: Player)
	notice(player, "WEBB IS FREE: he follows you. Get him to the boat.", 5)
end)

-- a new run: everything back (the core resets enemies, doors, loot and the case)
local function reset()
	phase = "Cell"
	runStart = os.clock()
	kills = 0
	loud = false
	crewSeen = false
	leaderDead = false
	caseState = "Hangar"
	result = nil
	Boat.Reset()
	Hostage.Spawn(HOSTAGE_CELL, hostageDoor())
end
Hooks.On("WorldReset", reset)
Hostage.Spawn(HOSTAGE_CELL, hostageDoor())

-- every spawn: into the cell, a captive (co-op mid-run: on deck, free)
local function watch(player: Player)
	player.CharacterAdded:Connect(function(character)
		character:SetAttribute("Captive", true)
	end)
end
Players.PlayerAdded:Connect(watch)
for _, p in Players:GetPlayers() do
	watch(p)
end
Hooks.On("PlayerSpawned", function(player: Player, character: Model)
	if phase == "Cell" then
		character:SetAttribute("Captive", true)
		character:PivotTo(Boat.CellSpawn())
	else
		character:SetAttribute("Captive", nil)
		character:PivotTo(Boat.DeckPoint())
	end
end)
Players.PlayerRemoving:Connect(function(player)
	notices[player] = nil
end)

---------------------------------------------------------------------
-- the objective readout (top left), per player
---------------------------------------------------------------------
local huds: { [Player]: { Body: TextLabel, Notice: TextLabel, Gui: ScreenGui } } = {}

local function hudFor(player: Player)
	local existing = huds[player]
	if existing and existing.Gui.Parent then
		return existing
	end
	local playerGui = player:FindFirstChildOfClass("PlayerGui")
	if not playerGui then
		return nil
	end
	local gui = Instance.new("ScreenGui")
	gui.Name = "TreadstoneHud"
	gui.ResetOnSpawn = false
	local frame = Instance.new("Frame")
	frame.Position = UDim2.fromOffset(14, 64)
	frame.Size = UDim2.fromOffset(330, 0)
	frame.AutomaticSize = Enum.AutomaticSize.Y
	frame.BackgroundColor3 = Color3.fromRGB(12, 12, 12)
	frame.BackgroundTransparency = 0.45
	frame.BorderSizePixel = 0
	frame.Parent = gui
	local pad = Instance.new("UIPadding")
	pad.PaddingBottom = UDim.new(0, 8)
	pad.Parent = frame
	local title = Instance.new("TextLabel")
	title.Size = UDim2.new(1, -16, 0, 18)
	title.Position = UDim2.fromOffset(8, 5)
	title.BackgroundTransparency = 1
	title.Font = Enum.Font.GothamBold
	title.TextSize = 13
	title.TextXAlignment = Enum.TextXAlignment.Left
	title.TextColor3 = Color3.fromRGB(235, 190, 90)
	title.Text = "TREADSTONE"
	title.Parent = frame
	local body = Instance.new("TextLabel")
	body.Name = "Body"
	body.Size = UDim2.new(1, -16, 0, 0)
	body.AutomaticSize = Enum.AutomaticSize.Y
	body.Position = UDim2.fromOffset(8, 23)
	body.BackgroundTransparency = 1
	body.Font = Enum.Font.Gotham
	body.TextSize = 13
	body.TextWrapped = true
	body.TextXAlignment = Enum.TextXAlignment.Left
	body.TextYAlignment = Enum.TextYAlignment.Top
	body.TextColor3 = Color3.fromRGB(235, 235, 230)
	body.Parent = frame
	local note = Instance.new("TextLabel")
	note.Name = "Notice"
	note.AnchorPoint = Vector2.new(0.5, 0)
	note.Position = UDim2.new(0.5, 0, 0, 96)
	note.Size = UDim2.fromOffset(560, 26)
	note.BackgroundTransparency = 1
	note.Font = Enum.Font.GothamBold
	note.TextSize = 17
	note.TextColor3 = Color3.fromRGB(255, 225, 150)
	note.TextStrokeTransparency = 0.3
	note.Text = ""
	note.Parent = gui
	gui.Parent = playerGui
	local entry = { Body = body, Notice = note, Gui = gui }
	huds[player] = entry
	return entry
end

local function box(done: boolean): string
	return if done then "[x]" else "[  ]"
end

local function textFor(player: Player): string
	if phase == "Done" then
		return result or "MISSION COMPLETE"
	end
	if phase == "Cell" then
		return "ESCAPE\nYou're locked in the brig of a cartel boat, taking you away from Treadstone island.\n"
			.. "- Pick the cell lock: hold G at the door. Wait until the guard looks away.\n"
			.. "- Unarmed? Take him from behind (Z) and take his gun."
	end
	local left, seen = crewRemaining()
	local hasKit = Combat.Loadout.HasKit(player)
	if phase == "Boat" then
		return "TAKE THE BOAT\n"
			.. box(seen and left == 0) .. " Deal with the crew" .. (if seen and left > 0 then string.format(" (%d left)", left) else "") .. "\n"
			.. box(hasKit) .. " Your gear: the evidence locker, captain's cabin (fore)\n"
			.. "Take the helm in the wheelhouse (top deck, stairs aft) whenever you're ready."
	end
	local driver = Boat.Driver()
	local helmLine = if driver == player then "AT THE HELM: W/S throttle, A/D steer, Space to stand up\n" else ""
	if phase == "Sail" then
		return "TURN THE BOAT AROUND\n" .. helmLine
			.. "- Take the helm in the wheelhouse and sail north, back to the island.\n"
			.. "- Tie up at the pier (south shore) and go ashore."
			.. (if hasKit then "" else "\n" .. box(false) .. " Your gear is still in the evidence locker")
	end
	-- Island
	local hs = Hostage.State()
	local hostageLine = if hs == "Dead" then "[--] Webb is dead (failed)"
		elseif hs == "Aboard" then "[x] Webb is on the boat"
		elseif hs == "Following" then "[  ] Webb is with you: get him to the boat"
		else "[  ] Free the prisoner (Webb): prison camp, west"
	local caseLine = if caseState == "Secured" then "[x] CIA case on the boat"
		elseif caseState == "Carried" then "[  ] CIA case: carry it on board the boat"
		elseif caseState == "Dropped" then "[  ] CIA case dropped: pick it up again"
		else "[  ] Recover the stolen CIA case: airfield hangar, east"
	local leaderLine = box(leaderDead) .. (if leaderDead then " Rafael Ortega is dead" else " Kill the cartel leader, Rafael Ortega: mansion, north")
	return "TREADSTONE (all optional)\n" .. helmLine
		.. hostageLine .. "\n" .. caseLine .. "\n" .. leaderLine .. "\n"
		.. "EXTRACT: get back on the boat and sail out to sea."
end

---------------------------------------------------------------------
-- the run, a few times a second
---------------------------------------------------------------------
local function finish()
	phase = "Done"
	local hs = Hostage.State()
	local hostageAboard = hs ~= "Dead" and Hostage.Character() ~= nil
		and Boat.Contains((Hostage.Character() :: Model):GetPivot().Position)
	local done = (if hostageAboard then 1 else 0) + (if caseState == "Secured" then 1 else 0) + (if leaderDead then 1 else 0)
	result = string.format("MISSION COMPLETE  (%d of 3)\nTime %s  -  %d killed  -  %s\n%s Prisoner rescued\n%s CIA case recovered\n%s Rafael Ortega killed\n\nPlay again: reset your character (Esc, Reset Character).",
		done, format(os.clock() - runStart), kills, if loud then "LOUD" else "QUIET (never detected)",
		box(hostageAboard), box(caseState == "Secured"), box(leaderDead))
	Hooks.Fire("MissionComplete", { Objectives = done, Time = os.clock() - runStart, Kills = kills, Loud = loud })
end

local accum = 0
RunService.Heartbeat:Connect(function(dt)
	accum += dt
	if accum < 0.2 then
		return
	end
	accum = 0
	local players = Players:GetPlayers()

	-- captives: free the moment they step out of the cell
	for _, p in players do
		local c = p.Character
		local root = rootOf(p)
		if c and root and c:GetAttribute("Captive") and not Boat.InCell(root.Position) then
			c:SetAttribute("Captive", nil)
			if phase == "Cell" then
				phase = "Boat"
			end
		end
	end

	-- the boat is yours once the crew is dealt with, or the moment you take the helm (it always works)
	if phase == "Boat" then
		local left, seen = crewRemaining()
		if (seen and left == 0) or Boat.Driver() then
			phase = "Sail"
			for _, p in players do
				notice(p, "THE BOAT IS YOURS: take the helm (wheelhouse) and turn back to the island", 6)
			end
		end
	end

	-- ashore
	if phase == "Boat" or phase == "Sail" then
		for _, p in players do
			local root = rootOf(p)
			if root and onIsland(root.Position) then
				phase = "Island"
				for _, q in players do
					notice(q, "TREADSTONE: free Webb, recover the case, kill Ortega (all optional). Then sail out.", 7)
				end
				break
			end
		end
	end

	-- the prisoner climbs aboard when you sail with him close by; follows again when you go ashore
	local hs = Hostage.State()
	local hostage = Hostage.Character()
	local leader = Hostage.Leader()
	if hostage and (hs == "Following" or hs == "Aboard") then
		local pos = hostage:GetPivot().Position
		local leaderRoot = leader and rootOf(leader)
		local leaderAboard = leaderRoot ~= nil and Boat.Contains(leaderRoot.Position)
		if hs == "Following" then
			local h = hostage:FindFirstChildOfClass("Humanoid")
			local swimming = h ~= nil and (h:GetState() == Enum.HumanoidStateType.Swimming or pos.Y < 3)
			local near = (pos - Boat.CF().Position).Magnitude
			if Boat.Contains(pos) then
				Hostage.SetAboard(true)
			elseif (leaderAboard and near < 50) or (swimming and near < 70) then
				-- he climbs aboard: when you're on board and he's close, or he's in the water by the boat
				Hostage.Board(Boat.DeckPoint())
			end
		elseif hs == "Aboard" and leaderRoot and not leaderAboard and math.abs(Boat.Speed()) < 0.5 then
			Hostage.SetAboard(false)
		end
	end

	-- extraction: out at sea with everyone alive on board
	if phase == "Island" then
		local flat = (Boat.CF().Position - Layout.IslandCenter) * Vector3.new(1, 0, 1)
		if flat.Magnitude > Layout.ExtractRadius then
			local allAboard, anyone = true, false
			for _, p in players do
				local root = rootOf(p)
				if root then
					anyone = true
					if not Boat.Contains(root.Position) then
						allAboard = false
					end
				end
			end
			if anyone and allAboard then
				finish()
			end
		end
	end

	-- readouts
	local now = os.clock()
	for _, p in players do
		local hud = hudFor(p)
		if hud then
			hud.Body.Text = textFor(p)
			local n = notices[p]
			hud.Notice.Text = if n and n.Until > now then n.Text else ""
			hud.Gui.Enabled = not p:GetAttribute("MenuOpen") and p.Character ~= nil
		end
	end
end)
