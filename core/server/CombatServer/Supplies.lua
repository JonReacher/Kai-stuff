--[[
	CombatServer / Supplies
	BANDAGES and LOOT.

	Bandages (Config.Bandage):
	  * Every spawn you carry Config.Bandage.Start (3), up to Max. Player attribute "Bandages".
	  * K: put a bandage on. Takes Time seconds with both hands busy (your weapon is put away;
	    drawing one, going down or being knocked out stops it). It stops all your bleeding,
	    unless you're losing MaxBleedRate (12) HP/s or more: then it won't hold, and it isn't used.
	  * Character attribute "BandagingUntil" (server time) drives the HUD readout.

	Loot (Config.Loot): any BasePart tagged "LootSpot" (CollectionService) is a spot, with
	attribute "Table" naming one of the game's Config.Loot.Tables (default "General"). Each spot
	rolls an item from its table (or nothing). Point at it within PickupDistance and click to take:
	  * ammo goes into the reserve of the matching gun you carry (none: it stays there)
	  * bandages go in your pouch (up to Max)
	  * throwables (bottle, rock, molotov, grenade) add to the one you carry, or give you one
	Everything is rolled again on every "WorldReset" (Config.Game.ResetPolicy).
	Hooks: "ItemTaken" (player, kind). Features: Config.Game.Features.Bandages / .Loot.
	Studio only: ServerStorage.LootTestTake(player, part) takes loot the way a click does.
]]

local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")
local StarterPack = game:GetService("StarterPack")

local GunSystem = ReplicatedStorage:WaitForChild("GunSystem")
local Config = require(GunSystem:WaitForChild("Config"))
local CharacterInfo = require(GunSystem:WaitForChild("CharacterInfo"))
local Remotes = GunSystem:WaitForChild("Remotes")
local CollectionService = game:GetService("CollectionService")
local Damage = require(script.Parent:WaitForChild("Damage"))
local Hooks = require(script.Parent:WaitForChild("Hooks"))
local Interact = require(script.Parent:WaitForChild("Interact"))

local Supplies = {}

local B = Config.Bandage
local L = Config.Loot

local function notice(player: Player, text: string, color: Color3?)
	Remotes.Feedback:FireClient(player, "Notice", nil, { Text = text, Color = color })
end

local GREEN = Color3.fromRGB(150, 230, 140)
local RED = Color3.fromRGB(255, 110, 100)
local GREY = Color3.fromRGB(220, 220, 220)

function Supplies.Init()
	local F = Config.Game.Features

	---------------------------------------------------------------------
	-- bandages
	---------------------------------------------------------------------
	local busy: { [Player]: number } = {}

	local function bandage(player: Player)
		local character = player.Character
		local humanoid = character and character:FindFirstChildOfClass("Humanoid")
		if not character or not humanoid or humanoid.Health <= 0 or busy[player] then
			return
		end
		if CharacterInfo.IsIncapacitated(character) or character:GetAttribute("Ragdolled") then
			return
		end
		local count = player:GetAttribute("Bandages") or 0
		if count <= 0 then
			notice(player, "NO BANDAGES LEFT", RED)
			return
		end
		local rate = character:GetAttribute("BleedRate") or 0
		if rate <= 0 then
			notice(player, "NOT BLEEDING", GREY)
			return
		end
		if rate >= B.MaxBleedRate then
			notice(player, string.format("BLEEDING TOO FAST (%.0f HP/s) - A BANDAGE WON'T HOLD", rate), RED)
			return
		end
		-- both hands on the wound
		local token = os.clock()
		busy[player] = token
		humanoid:UnequipTools()
		character:SetAttribute("BandagingUntil", workspace:GetServerTimeNow() + B.Time)
		local started = os.clock()
		local cancelled: string? = nil
		while os.clock() - started < B.Time do
			task.wait(0.1)
			if busy[player] ~= token or player.Character ~= character or humanoid.Health <= 0 then
				cancelled = "gone"
				break
			end
			if CharacterInfo.IsIncapacitated(character) or character:GetAttribute("Ragdolled") then
				cancelled = "BANDAGING INTERRUPTED"
				break
			end
			if character:FindFirstChildOfClass("Tool") then
				cancelled = "BANDAGING STOPPED (weapon drawn)"
				break
			end
		end
		character:SetAttribute("BandagingUntil", nil)
		if busy[player] == token then
			busy[player] = nil
		end
		if cancelled then
			if cancelled ~= "gone" then
				notice(player, cancelled, RED)
			end
			return
		end
		rate = character:GetAttribute("BleedRate") or 0
		if rate >= B.MaxBleedRate then
			notice(player, string.format("BLEEDING TOO FAST (%.0f HP/s) - A BANDAGE WON'T HOLD", rate), RED)
			return
		end
		Damage.ClearBleeds(character, humanoid)
		player:SetAttribute("Bandages", count - 1)
		notice(player, string.format("BLEEDING STOPPED  (%d bandage%s left)", count - 1, if count - 1 == 1 then "" else "s"), GREEN)
	end

	if F.Bandages then
		Remotes:WaitForChild("Bandage").OnServerEvent:Connect(function(player: Player)
			task.spawn(bandage, player)
		end)
	end

	---------------------------------------------------------------------
	-- loot
	---------------------------------------------------------------------
	local lootFolder = Instance.new("Folder")
	lootFolder.Name = "Loot"
	lootFolder.Parent = workspace

	local function newPart(name: string, size: Vector3, color: Color3, material: Enum.Material, parent: Instance, shape: Enum.PartType?): Part
		local p = Instance.new("Part")
		p.Name = name
		p.Size = size
		p.Color = color
		p.Material = material
		p.Anchored = true
		p.CanCollide = false
		p.CanTouch = false
		p.CanQuery = false
		p.TopSurface = Enum.SurfaceType.Smooth
		p.BottomSurface = Enum.SurfaceType.Smooth
		if shape then
			p.Shape = shape
		end
		p.Parent = parent
		return p
	end

	-- a small model for each kind of item, built sitting on a surface at `cf` (its bottom centre).
	-- Returns the model and the part you click.
	local function buildItem(kind: string, cf: CFrame): (Model, BasePart)
		local m = Instance.new("Model")
		m.Name = "Loot_" .. kind
		local item = L.Items[kind]
		local main: BasePart
		if item.Weapon then
			-- an ammo can (olive, brass-coloured label) or a box of shells (red)
			local shells = item.Shell ~= nil
			local size = if shells then Vector3.new(0.9, 0.5, 0.55) else Vector3.new(1.1, 0.75, 0.5)
			main = newPart("Box", size, if shells then Color3.fromRGB(150, 36, 30) else Color3.fromRGB(78, 82, 56),
				if shells then Enum.Material.SmoothPlastic else Enum.Material.Metal, m)
			main.CFrame = cf * CFrame.new(0, size.Y / 2, 0)
			local tag = newPart("Label", Vector3.new(size.X * 0.6, size.Y * 0.35, 0.02), Color3.fromRGB(210, 180, 90), Enum.Material.SmoothPlastic, m)
			tag.CFrame = main.CFrame * CFrame.new(0, 0, size.Z / 2 + 0.01)
			if not shells then
				local lid = newPart("Handle", Vector3.new(0.5, 0.08, 0.12), Color3.fromRGB(50, 52, 40), Enum.Material.Metal, m)
				lid.CFrame = main.CFrame * CFrame.new(0, size.Y / 2 + 0.04, 0)
			end
		elseif item.Bandages then
			-- a field dressing: olive pack with a white roll on top
			main = newPart("Pack", Vector3.new(0.7, 0.25, 0.45), Color3.fromRGB(96, 104, 74), Enum.Material.Fabric, m)
			main.CFrame = cf * CFrame.new(0, 0.125, 0)
			local roll = newPart("Roll", Vector3.new(0.45, 0.3, 0.3), Color3.fromRGB(236, 234, 226), Enum.Material.Fabric, m, Enum.PartType.Cylinder)
			roll.CFrame = cf * CFrame.new(0, 0.4, 0)
			local cross = newPart("Cross", Vector3.new(0.22, 0.02, 0.07), Color3.fromRGB(200, 30, 30), Enum.Material.SmoothPlastic, m)
			cross.CFrame = cf * CFrame.new(0, 0.26, 0)
			local cross2 = newPart("Cross", Vector3.new(0.07, 0.02, 0.22), Color3.fromRGB(200, 30, 30), Enum.Material.SmoothPlastic, m)
			cross2.CFrame = cf * CFrame.new(0, 0.26, 0)
		elseif item.Throwable == "Grenade" then
			main = newPart("Body", Vector3.new(0.45, 0.45, 0.45), Color3.fromRGB(70, 78, 52), Enum.Material.SmoothPlastic, m, Enum.PartType.Ball)
			main.CFrame = cf * CFrame.new(0, 0.22, 0)
			local fuse = newPart("Fuse", Vector3.new(0.14, 0.18, 0.14), Color3.fromRGB(60, 60, 60), Enum.Material.Metal, m)
			fuse.CFrame = cf * CFrame.new(0, 0.5, 0)
		elseif item.Throwable == "Rock" then
			main = newPart("Rock", Vector3.new(0.5, 0.35, 0.45), Color3.fromRGB(112, 106, 98), Enum.Material.Slate, m)
			main.CFrame = cf * CFrame.new(0, 0.17, 0) * CFrame.Angles(0.3, 0.7, 0.2)
		else
			-- a bottle standing up (a molotov has a rag in its neck)
			local molotov = item.Throwable == "Molotov"
			main = newPart("Bottle", Vector3.new(0.9, 0.36, 0.36),
				if molotov then Color3.fromRGB(150, 90, 35) else Color3.fromRGB(60, 110, 55), Enum.Material.Glass, m, Enum.PartType.Cylinder)
			main.Transparency = 0.25
			main.CFrame = cf * CFrame.new(0, 0.45, 0) * CFrame.Angles(0, 0, math.pi / 2)
			local neck = newPart("Neck", Vector3.new(0.4, 0.14, 0.14), main.Color, Enum.Material.Glass, m, Enum.PartType.Cylinder)
			neck.Transparency = 0.25
			neck.CFrame = cf * CFrame.new(0, 1.08, 0) * CFrame.Angles(0, 0, math.pi / 2)
			if molotov then
				local rag = newPart("Rag", Vector3.new(0.12, 0.4, 0.12), Color3.fromRGB(205, 195, 170), Enum.Material.Fabric, m)
				rag.CFrame = cf * CFrame.new(0, 1.35, 0) * CFrame.Angles(0, 0, 0.3)
			end
		end
		main.CanQuery = true
		m.PrimaryPart = main
		return m, main
	end

	-- what happens when you take it; returns false (and says why) if you can't use it
	local function give(player: Player, kind: string): boolean
		local item = L.Items[kind]
		local character = player.Character
		local backpack = player:FindFirstChildOfClass("Backpack")
		local function carried(name: string): Tool?
			local t = (character and character:FindFirstChild(name)) or (backpack and backpack:FindFirstChild(name))
			return if t and t:IsA("Tool") then t else nil
		end
		if item.Weapon then
			local tool = carried(item.Weapon)
			local weapon = Config.Weapons[item.Weapon]
			if not tool or not weapon then
				notice(player, string.format("NO %s TO LOAD THIS INTO", string.upper(weapon and weapon.DisplayName or item.Weapon)), GREY)
				return false
			end
			if item.Shell then
				local key = "Reserve_" .. item.Shell
				tool:SetAttribute(key, (tool:GetAttribute(key) or 0) + item.Rounds)
			end
			tool:SetAttribute("Reserve", (tool:GetAttribute("Reserve") or 0) + item.Rounds)
			notice(player, string.format("+%d %s", item.Rounds, string.upper(item.Label)), GREEN)
			return true
		elseif item.Bandages then
			local count = player:GetAttribute("Bandages") or 0
			if count >= B.Max then
				notice(player, string.format("BANDAGE POUCH FULL (%d)", B.Max), GREY)
				return false
			end
			player:SetAttribute("Bandages", math.min(B.Max, count + item.Bandages))
			notice(player, string.format("+%d BANDAGE  (%d)", item.Bandages, math.min(B.Max, count + item.Bandages)), GREEN)
			return true
		elseif item.Throwable then
			local tool = carried(item.Throwable)
			if tool then
				tool:SetAttribute("Count", (tool:GetAttribute("Count") or 0) + 1)
			else
				local template = StarterPack:FindFirstChild(item.Throwable)
				if not template or not backpack then
					return false
				end
				local t = template:Clone()
				t:SetAttribute("FromLoadout", false) -- found, not issued: the loadout never strips it
				t:SetAttribute("Count", 1)
				t.Parent = backpack
			end
			notice(player, "+1 " .. string.upper(item.Label), GREEN)
			return true
		end
		return false
	end

	local function roll(tableName: string): string?
		if math.random() < L.EmptyChance then
			return nil
		end
		local weights = L.Tables[tableName] or L.Tables.General
		local total = 0
		for _, w in weights do
			total += w
		end
		local r = math.random() * total
		for kind, w in weights do
			r -= w
			if r <= 0 then
				return kind
			end
		end
		return nil
	end

	local function canTake(player: Player, part: BasePart): boolean
		local character = player.Character
		local humanoid = character and character:FindFirstChildOfClass("Humanoid")
		if not humanoid or humanoid.Health <= 0 or CharacterInfo.IsIncapacitated(character) or character:GetAttribute("Ragdolled") then
			return false
		end
		local root = character:FindFirstChild("HumanoidRootPart") :: BasePart?
		return root ~= nil and (root.Position - part.Position).Magnitude <= L.PickupDistance + 1
	end

	local takeHandlers: { [BasePart]: (Player) -> () } = {}

	local function place(spot: BasePart)
		local kind = roll(spot:GetAttribute("Table") or "General")
		if not kind or not L.Items[kind] then
			return
		end
		local model, main = buildItem(kind, spot.CFrame * CFrame.Angles(0, math.random() * math.pi * 2, 0))
		local click = Instance.new("ClickDetector")
		click.MaxActivationDistance = L.PickupDistance
		click.Parent = main
		local label = Instance.new("BillboardGui")
		label.Size = UDim2.fromOffset(160, 20)
		label.StudsOffset = Vector3.new(0, 1, 0)
		label.MaxDistance = L.PickupDistance + 1
		label.AlwaysOnTop = false -- never through walls
		local text = Instance.new("TextLabel")
		text.Size = UDim2.fromScale(1, 1)
		text.BackgroundTransparency = 1
		text.Font = Enum.Font.GothamBold
		text.TextSize = 13
		text.TextColor3 = Color3.fromRGB(230, 230, 210)
		text.TextStrokeTransparency = 0.4
		text.Text = L.Items[kind].Label
		text.Parent = label
		label.Parent = main
		local taken = false
		local function take(player: Player)
			if taken or not canTake(player, main) then
				return
			end
			if give(player, kind) then
				taken = true
				takeHandlers[main] = nil
				model:Destroy()
				Hooks.Fire("ItemTaken", player, kind)
			end
		end
		click.MouseClick:Connect(take)
		Interact.Register(main, take, L.PickupDistance) -- gamepad pick-up
		takeHandlers[main] = take
		model.Parent = lootFolder
	end

	local stocked: { [BasePart]: boolean } = {}

	local function restock()
		table.clear(takeHandlers)
		table.clear(stocked)
		lootFolder:ClearAllChildren()
		if not F.Loot then
			return
		end
		for _, spot in CollectionService:GetTagged("LootSpot") do
			if spot:IsA("BasePart") then
				stocked[spot] = true
				place(spot)
			end
		end
	end

	-- Studio only: test scripts can take loot the way a click does (background clicks can't)
	if RunService:IsStudio() then
		local f = Instance.new("BindableFunction")
		f.Name = "LootTestTake"
		f.OnInvoke = function(player: Player, part: BasePart): boolean
			local handler = takeHandlers[part]
			if handler then
				handler(player)
				return takeHandlers[part] == nil
			end
			return false
		end
		f.Parent = game:GetService("ServerStorage")
	end

	---------------------------------------------------------------------
	-- every spawn: your bandages. The loot is put back with the world.
	---------------------------------------------------------------------
	local function watch(player: Player)
		player:SetAttribute("Bandages", B.Start)
		player.CharacterAdded:Connect(function()
			busy[player] = nil
			player:SetAttribute("Bandages", B.Start)
		end)
	end
	Players.PlayerAdded:Connect(watch)
	for _, p in Players:GetPlayers() do
		watch(p)
	end
	Players.PlayerRemoving:Connect(function(player)
		busy[player] = nil
	end)

	Hooks.On("WorldReset", restock)
	restock()
	-- spots added after start (a map built later) get their item straight away
	CollectionService:GetInstanceAddedSignal("LootSpot"):Connect(function(spot)
		if F.Loot and spot:IsA("BasePart") and not stocked[spot] then
			task.defer(function()
				stocked[spot] = true
				place(spot)
			end)
		end
	end)
end -- Supplies.Init

return Supplies
