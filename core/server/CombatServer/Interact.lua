--[[
	CombatServer / Interact
	Things a player takes by pointing at them (loot, the objective item). The mouse uses their
	ClickDetectors; a gamepad has no pointer, so its pick-up button (Config.Input PickUp) sends
	Remotes.Interact with the part in the middle of the screen, and it lands here.

	  Interact.Register(part, fn(player), maxDistance)   part gets attributes Interactable and
	                                                      InteractDistance (the client looks for them)
	  Interact.Unregister(part)
	The handler does its own checks (state, distance); this only checks the request is sane.
]]

local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local Remotes = ReplicatedStorage:WaitForChild("GunSystem"):WaitForChild("Remotes")

local Interact = {}

type Entry = { Fn: (Player) -> (), Distance: number }
local entries: { [BasePart]: Entry } = setmetatable({}, { __mode = "k" }) :: any
local last: { [Player]: number } = {}

function Interact.Register(part: BasePart, fn: (Player) -> (), maxDistance: number)
	entries[part] = { Fn = fn, Distance = maxDistance }
	part:SetAttribute("Interactable", true)
	part:SetAttribute("InteractDistance", maxDistance)
end

function Interact.Unregister(part: BasePart)
	entries[part] = nil
	part:SetAttribute("Interactable", nil)
	part:SetAttribute("InteractDistance", nil)
end

function Interact.Init()
	Remotes:WaitForChild("Interact").OnServerEvent:Connect(function(player: Player, part: any)
		if typeof(part) ~= "Instance" or not part:IsA("BasePart") then
			return
		end
		local entry = entries[part]
		if not entry then
			return
		end
		local t = os.clock()
		if last[player] and t - last[player] < 0.2 then
			return
		end
		last[player] = t
		local character = player.Character
		local root = character and character:FindFirstChild("HumanoidRootPart") :: BasePart?
		if not root or (root.Position - part.Position).Magnitude > entry.Distance + 4 then
			return
		end
		entry.Fn(player)
	end)
	Players.PlayerRemoving:Connect(function(player)
		last[player] = nil
	end)
end

return Interact
