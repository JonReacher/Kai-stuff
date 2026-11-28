--[[
	GunSystem / Pickup (client)
	What is the player pointing at that can be taken?
	  * Target(center?)        a dropped gun (its PickupBox) close enough to take. Roblox doesn't
	    fire ClickDetectors while you hold a tool, so the click is handled here (CombatClient sends
	    Remotes.Pickup) and the weapon scripts don't shoot / swing / throw on that click.
	  * Interactable(center?)  a part the server registered with CombatServer/Interact (loot, the
	    objective item): attribute Interactable, within its InteractDistance.
		  * Blocks()               the mouse is on either of those: the held weapon ignores this click
	    (CombatClient sends the pick-up instead).
center = true looks along the middle of the screen (gamepad); otherwise under the mouse.
]]

local Players = game:GetService("Players")
local Config = require(script.Parent.Config)

local Pickup = {}

local function pointedAt(center: boolean?): BasePart?
	local player = Players.LocalPlayer
	if not center then
		return player:GetMouse().Target
	end
	local camera = workspace.CurrentCamera
	local params = RaycastParams.new()
	params.FilterType = Enum.RaycastFilterType.Exclude
	params.FilterDescendantsInstances = { player.Character, camera }
	local hit = workspace:Raycast(camera.CFrame.Position, camera.CFrame.LookVector * 25, params)
	return if hit and hit.Instance:IsA("BasePart") then hit.Instance else nil
end

local function headDistance(part: BasePart): number
	local player = Players.LocalPlayer
	local head = player.Character and player.Character:FindFirstChild("Head") :: BasePart?
	return if head then (part.Position - head.Position).Magnitude else math.huge
end

function Pickup.Target(center: boolean?): Tool?
	local target = pointedAt(center)
	if target and target.Name == "PickupBox" and target.Parent and target.Parent:IsA("Tool")
		and headDistance(target) <= Config.AI.PickupDistance + 2 then
		return target.Parent :: Tool
	end
	return nil
end

function Pickup.Interactable(center: boolean?): BasePart?
	local target = pointedAt(center)
	if target and target:GetAttribute("Interactable") then
		local reach = target:GetAttribute("InteractDistance") or 8
		if headDistance(target) <= reach + 2 then
			return target
		end
	end
	return nil
end

function Pickup.Blocks(): boolean
	return Pickup.Target() ~= nil or Pickup.Interactable() ~= nil
end

return Pickup
