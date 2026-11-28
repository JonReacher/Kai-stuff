--[[
	GunSystem / Input (client)
	Named actions instead of raw keys, so keyboard + mouse and gamepad (Xbox) drive the same
	code. Bindings live in Config.Input.Actions (Keys and Pad per action).

	  Input.Began(action, fn(input?))   -> connection (:Disconnect())
	  Input.Ended(action, fn(input?))   -> connection
	  Input.IsDown(action)              is any of its keys / buttons held right now?
	  Input.Trigger(action)             fire it as a tap (the action wheel uses this)
	  Input.UsingGamepad()              was the last input from a gamepad?
	  Input.Suspended                   true while the action wheel is open: only "Wheel" passes

	Input marked as handled by Roblox (typing in a TextBox, clicking a GUI button) is ignored,
	except gamepad input while no GUI object is selected (Roblox marks some pad buttons,
	like the trigger that activates tools, as handled).
]]

local GuiService = game:GetService("GuiService")
local UserInputService = game:GetService("UserInputService")

local Config = require(script.Parent:WaitForChild("Config"))
local ACTIONS = Config.Input.Actions

local Input = {}
Input.Suspended = false

type Fn = (InputObject?) -> ()
local began: { [string]: { Fn } } = {}
local ended: { [string]: { Fn } } = {}

local function isPad(input: InputObject): boolean
	return string.sub(input.UserInputType.Name, 1, 7) == "Gamepad"
end

local function matches(binding: EnumItem, input: InputObject): boolean
	if binding.EnumType == Enum.UserInputType then
		return input.UserInputType == binding
	end
	return input.KeyCode == binding
end

local function actionsFor(input: InputObject): { string }
	local out = {}
	local pad = isPad(input)
	for name, action in ACTIONS do
		local list = if pad then action.Pad else action.Keys
		if list then
			for _, binding in list do
				if matches(binding, input) then
					table.insert(out, name)
					break
				end
			end
		end
	end
	return out
end

local function connect(map: { [string]: { Fn } }, name: string, fn: Fn)
	if not ACTIONS[name] then
		warn("[Input] unknown action " .. tostring(name))
	end
	map[name] = map[name] or {}
	table.insert(map[name], fn)
	local connection = {}
	function connection.Disconnect()
		local list = map[name]
		local i = list and table.find(list, fn)
		if i then
			table.remove(list, i)
		end
	end
	return connection
end

local function fire(map: { [string]: { Fn } }, name: string, input: InputObject?)
	local list = map[name]
	if not list then
		return
	end
	for _, fn in table.clone(list) do
		task.spawn(fn, input)
	end
end

function Input.Began(name: string, fn: Fn)
	return connect(began, name, fn)
end

function Input.Ended(name: string, fn: Fn)
	return connect(ended, name, fn)
end

function Input.Trigger(name: string)
	fire(began, name, nil)
	fire(ended, name, nil)
end

function Input.IsDown(name: string): boolean
	local action = ACTIONS[name]
	if not action then
		return false
	end
	for _, b in action.Keys or {} do
		if b.EnumType == Enum.UserInputType then
			if UserInputService:IsMouseButtonPressed(b) then
				return true
			end
		elseif UserInputService:IsKeyDown(b) then
			return true
		end
	end
	for _, b in action.Pad or {} do
		if UserInputService:IsGamepadButtonDown(Enum.UserInputType.Gamepad1, b) then
			return true
		end
	end
	return false
end

function Input.UsingGamepad(): boolean
	return string.sub(UserInputService:GetLastInputType().Name, 1, 7) == "Gamepad"
end

-- the gamepad's button for an action, for on-screen hints ("" if none)
function Input.PadName(name: string): string
	local action = ACTIONS[name]
	local b = action and action.Pad and action.Pad[1]
	return if b then b.Name else ""
end

-- one key / button, one action
do
	local seen: { [string]: string } = {}
	for name, action in ACTIONS do
		for _, kind in { "Keys", "Pad" } do
			for _, b in action[kind] or {} do
				local key = tostring(b)
				if seen[key] then
					warn(string.format("[Input] %s is bound to both %s and %s", key, seen[key], name))
				end
				seen[key] = name
			end
		end
	end
end

UserInputService.InputBegan:Connect(function(input: InputObject, processed: boolean)
	if processed and not (isPad(input) and GuiService.SelectedObject == nil) then
		return
	end
	for _, name in actionsFor(input) do
		if not Input.Suspended or name == "Wheel" then
			fire(began, name, input)
		end
	end
end)

UserInputService.InputEnded:Connect(function(input: InputObject)
	-- always released, so nothing stays held after the wheel or a menu
	for _, name in actionsFor(input) do
		fire(ended, name, input)
	end
end)

return Input
