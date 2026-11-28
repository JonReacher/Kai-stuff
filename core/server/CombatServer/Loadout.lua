--[[
	CombatServer / Loadout
	What each player deploys with (Config.Loadout / Config.Attachments), Deadline-style:
	a primary, a secondary, a melee weapon and Config.Loadout.UtilitySlots throwables, and the
	attachments fitted to each gun. Nothing is free: no sight, suppressor or grip unless it's in
	the loadout.

	  * The menu's LOADOUT page sends the whole loadout (Remotes.Loadout); it's checked here and
	    kept in the player attribute "Loadout" (JSON) so the menu can show it. It is also saved
	    with DataStoreService when the place allows it (Studio: Game Settings > Security >
	    "Enable Studio Access to API Services"), otherwise it lasts for the session.
	  * It takes effect when you spawn: tools from StarterPack that aren't in the loadout are
	    removed, the kept guns get their attachments (tool attributes Optic / Muzzle /
	    Underbarrel; a fitted suppressor starts screwed on) and the hotbar is ordered
	    primary, secondary, melee, utility.
	  * Config.Loadout.KitOnSpawn = false: you spawn with none of it (a prisoner, say), and game
	    code hands it over with Loadout.GiveKit(player) (once per life). Guns picked up in the
	    field are kept either way.
]]

local DataStoreService = game:GetService("DataStoreService")
local HttpService = game:GetService("HttpService")
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local StarterPack = game:GetService("StarterPack")

local GunSystem = ReplicatedStorage:WaitForChild("GunSystem")
local Config = require(GunSystem.Config)
local Remotes = GunSystem:WaitForChild("Remotes")

local L = Config.Loadout
local A = Config.Attachments

local Loadout = {}

type Data = {
	Primary: string,
	Secondary: string,
	Melee: string,
	Utility: { string },
	Attachments: { [string]: { [string]: string } },
	DevMode: boolean,
}

local loadouts: { [Player]: Data } = {}

local store = nil
pcall(function()
	store = DataStoreService:GetDataStore("Loadouts_v1")
end)

---------------------------------------------------------------------
-- validation: anything unknown falls back to the default
---------------------------------------------------------------------
local function pick(list: { string }, value: any, fallback: string): string
	if type(value) == "string" and table.find(list, value) then
		return value
	end
	return fallback
end

function Loadout.Validate(raw: any): Data
	raw = if type(raw) == "table" then raw else {}
	local d = L.Default
	local data: Data = {
		Primary = pick(L.Primary, raw.Primary, d.Primary),
		Secondary = pick(L.Secondary, raw.Secondary, d.Secondary),
		Melee = pick(L.Melee, raw.Melee, d.Melee),
		Utility = {},
		Attachments = {},
		DevMode = L.DevModeAllowed == true and raw.DevMode == true,
	}
	if type(raw.Utility) == "table" then
		for _, u in raw.Utility do
			if type(u) == "string" and table.find(L.Utility, u) and not table.find(data.Utility, u)
				and #data.Utility < L.UtilitySlots then
				table.insert(data.Utility, u)
			end
		end
	else
		data.Utility = table.clone(d.Utility)
	end
	local rawAtt = if type(raw.Attachments) == "table" then raw.Attachments else {}
	for gun, slots in A.Slots do
		local chosen = if type(rawAtt[gun]) == "table" then rawAtt[gun] else {}
		local out = {}
		for slot, options in slots do
			out[slot] = pick(options, chosen[slot], options[1])
		end
		data.Attachments[gun] = out
	end
	return data
end

function Loadout.Get(player: Player): Data
	local data = loadouts[player]
	if not data then
		data = Loadout.Validate(nil)
		loadouts[player] = data
	end
	return data
end

local function publish(player: Player)
	player:SetAttribute("Loadout", HttpService:JSONEncode(Loadout.Get(player)))
end

-- saved a few seconds after the last change, so clicking through the menu (or a client
-- spamming the remote) doesn't hit the DataStore's rate limits
local pendingSave: { [Player]: boolean } = {}
local function save(player: Player)
	if not store or pendingSave[player] then
		return
	end
	pendingSave[player] = true
	task.delay(4, function()
		pendingSave[player] = nil
		if not loadouts[player] then
			return
		end
		local json = HttpService:JSONEncode(Loadout.Get(player))
		pcall(function()
			store:SetAsync("u" .. player.UserId, json)
		end)
	end)
end

---------------------------------------------------------------------
-- applying it to the backpack
---------------------------------------------------------------------
local LOADOUT_TOOLS: { [string]: boolean } = {}
for _, list in { L.Primary, L.Secondary, L.Melee, L.Utility } do
	for _, name in list do
		LOADOUT_TOOLS[name] = true
	end
end

local function wanted(data: Data): { string }
	if data.DevMode then
		-- dev mode: everything, primaries first
		local all = {}
		for _, list in { L.Primary, L.Secondary, L.Melee, L.Utility } do
			for _, name in list do
				table.insert(all, name)
			end
		end
		return all
	end
	local order = { data.Primary, data.Secondary, data.Melee }
	for _, u in data.Utility do
		table.insert(order, u)
	end
	return order
end

-- fit a gun's loadout attachments (and rebuild its model if it already has one)
local GunModels = require(GunSystem.GunModels)
local function fit(tool: Tool, att: { [string]: string }, rebuild: boolean)
	local changed = false
	for slot, option in att do
		if tool:GetAttribute(slot) ~= option then
			tool:SetAttribute(slot, option)
			changed = true
		end
	end
	if Config.Stealth.Suppressors[tool.Name] then
		local want = att.Muzzle == "Suppressor"
		if (tool:GetAttribute("Suppressed") == true) ~= want then
			tool:SetAttribute("Suppressed", want)
			changed = true
		end
	end
	if changed and rebuild and tool:FindFirstChild("GunModel") then
		GunModels.Rebuild(tool)
	end
end

-- KitOnSpawn = false: the character that has been handed its kit (Loadout.GiveKit)
local kitIssued: { [Player]: Model } = {}

-- Called for every tool that lands in the player's Backpack (before its model is built).
-- Returns false if the tool isn't part of the loadout (it is then removed).
function Loadout.PrepareTool(player: Player, tool: Tool): boolean
	if not LOADOUT_TOOLS[tool.Name] or tool:GetAttribute("FromLoadout") ~= nil then
		return true -- picked up in the field, or already prepared
	end
	if not StarterPack:FindFirstChild(tool.Name) then
		return true
	end
	local data = Loadout.Get(player)
	local withheld = L.KitOnSpawn == false and (kitIssued[player] == nil or kitIssued[player] ~= player.Character)
	if withheld or not table.find(wanted(data), tool.Name) then
		tool:SetAttribute("FromLoadout", false)
		task.defer(function()
			tool:Destroy()
		end)
		return false
	end
	tool:SetAttribute("FromLoadout", true)
	local att = data.Attachments[tool.Name]
	if att then
		fit(tool, att, false) -- a fitted suppressor starts screwed on (N takes it off)
	end
	return true
end

-- dev mode, mid-session: hand over anything missing and refit every gun right now
function Loadout.ApplyLive(player: Player)
	local data = Loadout.Get(player)
	local backpack = player:FindFirstChildOfClass("Backpack")
	local character = player.Character
	if not backpack or not character then
		return
	end
	for _, holder in { backpack, character } do
		for _, tool in holder:GetChildren() do
			local att = tool:IsA("Tool") and data.Attachments[tool.Name]
			if att then
				fit(tool, att, true)
			end
		end
	end
	local gave = false
	for _, name in wanted(data) do
		if not backpack:FindFirstChild(name) and not character:FindFirstChild(name) then
			local template = StarterPack:FindFirstChild(name)
			if template then
				template:Clone().Parent = backpack -- prepared + built by the Backpack's ChildAdded
				gave = true
			end
		end
	end
	if gave then
		task.delay(0.2, Loadout.Order, player)
	end
end

-- Hand over the whole loadout now (Config.Loadout.KitOnSpawn = false: e.g. from a gear locker).
-- Returns false if this life already got it.
function Loadout.GiveKit(player: Player): boolean
	local character = player.Character
	local backpack = player:FindFirstChildOfClass("Backpack")
	if not character or not backpack or kitIssued[player] == character then
		return false
	end
	kitIssued[player] = character
	for _, name in wanted(Loadout.Get(player)) do
		local template = StarterPack:FindFirstChild(name)
		if template and not backpack:FindFirstChild(name) and not character:FindFirstChild(name) then
			template:Clone().Parent = backpack -- prepared + built by the Backpack's ChildAdded
		end
	end
	task.delay(0.2, Loadout.Order, player)
	return true
end

function Loadout.HasKit(player: Player): boolean
	return L.KitOnSpawn ~= false or (kitIssued[player] ~= nil and kitIssued[player] == player.Character)
end

-- hotbar order follows the order tools join the Backpack: primary, secondary, melee, utility
function Loadout.Order(player: Player)
	local backpack = player:FindFirstChildOfClass("Backpack")
	if not backpack then
		return
	end
	local tools = {}
	for _, name in wanted(Loadout.Get(player)) do
		local t = backpack:FindFirstChild(name)
		if t and t:IsA("Tool") then
			table.insert(tools, t)
		end
	end
	for _, t in tools do
		t.Parent = nil
	end
	for _, t in tools do
		t.Parent = backpack
	end
end

---------------------------------------------------------------------
function Loadout.Init()
	local lastChange: { [Player]: number } = {}
	Remotes.Loadout.OnServerEvent:Connect(function(player: Player, raw: any)
		if type(raw) ~= "table" then
			return
		end
		local t = os.clock()
		if lastChange[player] and t - lastChange[player] < 0.15 then
			return
		end
		lastChange[player] = t
		loadouts[player] = Loadout.Validate(raw)
		publish(player)
		save(player)
		if loadouts[player].DevMode then
			Loadout.ApplyLive(player)
		end
	end)
	local function added(player: Player)
		local data = nil
		if store then
			local ok, json = pcall(function()
				return store:GetAsync("u" .. player.UserId)
			end)
			if ok and type(json) == "string" then
				local okDecode, decoded = pcall(HttpService.JSONDecode, HttpService, json)
				if okDecode then
					data = decoded
				end
			end
		end
		if not loadouts[player] then
			loadouts[player] = Loadout.Validate(data)
		end
		publish(player)
	end
	Players.PlayerAdded:Connect(added)
	for _, p in Players:GetPlayers() do
		task.spawn(added, p)
	end
	Players.PlayerRemoving:Connect(function(player)
		-- a change still waiting to be saved is saved now
		if pendingSave[player] and store and loadouts[player] then
			pendingSave[player] = nil
			local json = HttpService:JSONEncode(Loadout.Get(player))
			pcall(function()
				store:SetAsync("u" .. player.UserId, json)
			end)
		end
		lastChange[player] = nil
		loadouts[player] = nil
		kitIssued[player] = nil
	end)
end

return Loadout
