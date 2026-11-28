--[[
	MainMenu (ModuleScript, started by CombatClient)
	A dark, minimal tactical main menu:
	  * slow cinematic camera drifting over the map, blurred and desaturated behind the UI
	  * condensed title top-left, big uppercase buttons down the left side
	  * hover: text brightens and slides right, an amber bar appears, a soft tick plays
	  * DEPLOY spawns you; LOADOUT / SETTINGS / CONTROLS open a panel on the right
	Press M in game to bring it back (the button then reads RESUME).
]]

local MainMenu = {}
local started = false

function MainMenu.Start()
	if started then return end
	started = true

	local Players = game:GetService("Players")
	local Lighting = game:GetService("Lighting")
	local ReplicatedStorage = game:GetService("ReplicatedStorage")
	local RunService = game:GetService("RunService")
	local TweenService = game:GetService("TweenService")
	local UserInputService = game:GetService("UserInputService")

	local GunSystem = ReplicatedStorage:WaitForChild("GunSystem")
	local Config = require(GunSystem:WaitForChild("Config"))
	local Sounds = require(GunSystem:WaitForChild("Sounds"))
	local CONTROLS = require(GunSystem:WaitForChild("Controls"))
	local PAD_CONTROLS = require(GunSystem:WaitForChild("ControlsGamepad"))
	local Input = require(GunSystem:WaitForChild("Input"))
	local GuiService = game:GetService("GuiService")
	local Remotes = GunSystem:WaitForChild("Remotes")

	local player = Players.LocalPlayer
	local camera = workspace.CurrentCamera

	-- the menu's title is the game's (Config.Game.Title, else its Name in capitals)
	local GAME_TITLE = Config.Game.Title or string.upper(Config.Game.Name or "")
	local SUBTITLE = Config.Game.Subtitle or "PRE-ALPHA BUILD"

	local WHITE = Color3.fromRGB(235, 235, 230)
	local DIM = Color3.fromRGB(150, 150, 145)
	local AMBER = Color3.fromRGB(230, 170, 60)
	local PANEL = Color3.fromRGB(14, 15, 16)

	local TITLE_FONT = Font.new("rbxasset://fonts/families/Oswald.json", Enum.FontWeight.Bold)
	local BUTTON_FONT = Font.new("rbxasset://fonts/families/Oswald.json", Enum.FontWeight.Medium)
	local BODY_FONT = Font.new("rbxasset://fonts/families/GothamSSm.json", Enum.FontWeight.Regular)
	local BODY_BOLD = Font.new("rbxasset://fonts/families/GothamSSm.json", Enum.FontWeight.Bold)

	local menuOpen = false
	local deployed = false

	---------------------------------------------------------------------
	-- helpers
	---------------------------------------------------------------------
	local function make(className: string, props: { [string]: any }, parent: Instance?): any
		local inst: any = Instance.new(className)
		for k, v in props do
			inst[k] = v
		end
		inst.Parent = parent
		return inst
	end

	local function text(props: { [string]: any }, parent: Instance): TextLabel
		local defaults = {
			BackgroundTransparency = 1,
			TextColor3 = WHITE,
			FontFace = BODY_FONT,
			TextSize = 16,
			TextXAlignment = Enum.TextXAlignment.Left,
		}
		for k, v in props do
			defaults[k] = v
		end
		return make("TextLabel", defaults, parent)
	end

	---------------------------------------------------------------------
	-- screen
	---------------------------------------------------------------------
	local gui = make("ScreenGui", {
		Name = "MainMenu",
		ResetOnSpawn = false,
		IgnoreGuiInset = true,
		DisplayOrder = 50,
		ZIndexBehavior = Enum.ZIndexBehavior.Sibling,
	}, player:WaitForChild("PlayerGui"))

	-- left-side darkening gradient so the text reads over any background
	local shade = make("Frame", {
		Size = UDim2.fromScale(1, 1),
		BackgroundColor3 = Color3.new(0, 0, 0),
		BackgroundTransparency = 0,
		BorderSizePixel = 0,
	}, gui)
	make("UIGradient", {
		Transparency = NumberSequence.new({
			NumberSequenceKeypoint.new(0, 0.1),
			NumberSequenceKeypoint.new(0.45, 0.55),
			NumberSequenceKeypoint.new(1, 0.85),
		}),
	}, shade)

	-- thin film grain / scanline feel: a faint top and bottom bar
	make("Frame", { Size = UDim2.new(1, 0, 0, 2), Position = UDim2.new(0, 0, 0, 0), BackgroundColor3 = AMBER, BackgroundTransparency = 0.3, BorderSizePixel = 0 }, gui)

	-- title block
	local titleBlock = make("Frame", { BackgroundTransparency = 1, Position = UDim2.new(0, 70, 0, 70), Size = UDim2.fromOffset(700, 140) }, gui)
	text({ Text = SUBTITLE, FontFace = BODY_BOLD, TextSize = 14, TextColor3 = AMBER, Size = UDim2.fromOffset(400, 18) }, titleBlock)
	text({ Text = GAME_TITLE, FontFace = TITLE_FONT, TextSize = 64, Position = UDim2.fromOffset(0, 18), Size = UDim2.fromOffset(700, 72) }, titleBlock)
	make("Frame", { Position = UDim2.fromOffset(2, 98), Size = UDim2.fromOffset(60, 3), BackgroundColor3 = AMBER, BorderSizePixel = 0 }, titleBlock)

	-- buttons
	local list = make("Frame", { BackgroundTransparency = 1, Position = UDim2.new(0, 70, 0.4, 0), Size = UDim2.fromOffset(360, 320) }, gui)
	make("UIListLayout", { Padding = UDim.new(0, 6), SortOrder = Enum.SortOrder.LayoutOrder }, list)

	local buttons: { [string]: TextButton } = {}
	local activePanel: string? = nil

	local function addButton(name: string, order: number, onClick: () -> ())
		local holder = make("Frame", { Name = name, BackgroundTransparency = 1, Size = UDim2.fromOffset(360, 52), LayoutOrder = order }, list)
		local glow = make("Frame", {
			Name = "Glow",
			Size = UDim2.fromScale(1, 1),
			BackgroundColor3 = WHITE,
			BackgroundTransparency = 1,
			BorderSizePixel = 0,
		}, holder)
		make("UIGradient", {
			Transparency = NumberSequence.new({ NumberSequenceKeypoint.new(0, 0.85), NumberSequenceKeypoint.new(1, 1) }),
		}, glow)
		local bar = make("Frame", {
			Name = "Bar",
			Size = UDim2.new(0, 3, 0.7, 0),
			Position = UDim2.new(0, 0, 0.15, 0),
			BackgroundColor3 = AMBER,
			BackgroundTransparency = 1,
			BorderSizePixel = 0,
		}, holder)
		local button = make("TextButton", {
			Name = "Button",
			BackgroundTransparency = 1,
			Size = UDim2.fromScale(1, 1),
			Position = UDim2.fromOffset(16, 0),
			FontFace = BUTTON_FONT,
			Text = string.upper(name),
			TextSize = 34,
			TextColor3 = DIM,
			TextXAlignment = Enum.TextXAlignment.Left,
			AutoButtonColor = false,
		}, holder)
		buttons[name] = button

		local function setHot(hot: boolean)
			local info = TweenInfo.new(0.16, Enum.EasingStyle.Quad, Enum.EasingDirection.Out)
			local selected = activePanel == name
			TweenService:Create(button, info, {
				TextColor3 = if hot or selected then WHITE else DIM,
				Position = UDim2.fromOffset(if hot or selected then 28 else 16, 0),
			}):Play()
			TweenService:Create(bar, info, { BackgroundTransparency = if hot or selected then 0 else 1 }):Play()
			TweenService:Create(glow, info, { BackgroundTransparency = if hot then 0 else 1 }):Play()
		end
		button.MouseEnter:Connect(function()
			Sounds.Play("UIHover")
			setHot(true)
		end)
		button.MouseLeave:Connect(function()
			setHot(false)
		end)
		button.Activated:Connect(function()
			Sounds.Play("UIClick")
			onClick()
			for _, other in list:GetChildren() do
				local b = other:FindFirstChild("Button")
				if b and other ~= holder then
					TweenService:Create(b, TweenInfo.new(0.16), {
						TextColor3 = if activePanel == other.Name then WHITE else DIM,
						Position = UDim2.fromOffset(if activePanel == other.Name then 28 else 16, 0),
					}):Play()
					TweenService:Create(other.Bar, TweenInfo.new(0.16), { BackgroundTransparency = if activePanel == other.Name then 0 else 1 }):Play()
				end
			end
		end)
		return button
	end

	-- footer
	text({ Text = "v0.4  -  " .. player.Name, TextColor3 = DIM, TextSize = 13, Position = UDim2.new(0, 70, 1, -40), Size = UDim2.fromOffset(400, 20) }, gui)
	text({ Text = "M  MENU     H  CONTROLS", TextColor3 = DIM, TextSize = 13, AnchorPoint = Vector2.new(1, 0), TextXAlignment = Enum.TextXAlignment.Right, Position = UDim2.new(1, -40, 1, -40), Size = UDim2.fromOffset(400, 20) }, gui)

	---------------------------------------------------------------------
	-- right-hand panels
	---------------------------------------------------------------------
	local panelFrame = make("Frame", {
		Name = "Panel",
		AnchorPoint = Vector2.new(1, 0.5),
		Position = UDim2.new(1, -70, 0.55, 0),
		Size = UDim2.fromOffset(560, 520),
		BackgroundColor3 = PANEL,
		BackgroundTransparency = 0.15,
		BorderSizePixel = 0,
		Visible = false,
	}, gui)
	make("UIStroke", { Color = Color3.fromRGB(60, 60, 58), Thickness = 1 }, panelFrame)
	local panelTitle = text({ FontFace = TITLE_FONT, TextSize = 30, Position = UDim2.fromOffset(24, 14), Size = UDim2.fromOffset(500, 40) }, panelFrame)
	make("Frame", { Position = UDim2.fromOffset(24, 58), Size = UDim2.fromOffset(40, 2), BackgroundColor3 = AMBER, BorderSizePixel = 0 }, panelFrame)
	local panelBody = make("ScrollingFrame", {
		BackgroundTransparency = 1,
		BorderSizePixel = 0,
		Position = UDim2.fromOffset(24, 72),
		Size = UDim2.new(1, -48, 1, -90),
		CanvasSize = UDim2.new(0, 0, 0, 0),
		AutomaticCanvasSize = Enum.AutomaticSize.Y,
		ScrollBarThickness = 3,
		ScrollBarImageColor3 = AMBER,
	}, panelFrame)
	make("UIListLayout", { Padding = UDim.new(0, 8), SortOrder = Enum.SortOrder.LayoutOrder }, panelBody)

	local function clearPanel()
		for _, c in panelBody:GetChildren() do
			if not c:IsA("UIListLayout") then
				c:Destroy()
			end
		end
	end

	local function row(left: string, right: string, order: number)
		local r = make("Frame", { BackgroundTransparency = 1, Size = UDim2.new(1, 0, 0, 22), LayoutOrder = order }, panelBody)
		text({ Text = left, FontFace = BODY_BOLD, TextColor3 = AMBER, TextSize = 14, Size = UDim2.new(0.42, 0, 1, 0) }, r)
		text({ Text = right, TextSize = 14, Position = UDim2.fromScale(0.42, 0), Size = UDim2.new(0.58, 0, 1, 0), TextWrapped = true }, r)
	end

	local function header(label: string, order: number)
		text({ Text = label, FontFace = TITLE_FONT, TextSize = 22, Size = UDim2.new(1, 0, 0, 30), LayoutOrder = order }, panelBody)
	end

	-- a draggable slider; onChange gets 0..1
	local function slider(label: string, initial: number, order: number, format: (number) -> string, onChange: (number) -> ())
		local r = make("Frame", { BackgroundTransparency = 1, Size = UDim2.new(1, 0, 0, 46), LayoutOrder = order }, panelBody)
		local valueLabel = text({ Text = "", TextSize = 14, AnchorPoint = Vector2.new(1, 0), TextXAlignment = Enum.TextXAlignment.Right, Position = UDim2.new(1, 0, 0, 0), Size = UDim2.fromOffset(120, 20) }, r)
		text({ Text = string.upper(label), FontFace = BODY_BOLD, TextSize = 14, Size = UDim2.fromOffset(300, 20) }, r)
		local track = make("Frame", { Position = UDim2.fromOffset(0, 30), Size = UDim2.new(1, 0, 0, 4), BackgroundColor3 = Color3.fromRGB(60, 60, 58), BorderSizePixel = 0 }, r)
		local fill = make("Frame", { Size = UDim2.fromScale(initial, 1), BackgroundColor3 = AMBER, BorderSizePixel = 0 }, track)
		local knob = make("Frame", { AnchorPoint = Vector2.new(0.5, 0.5), Position = UDim2.fromScale(initial, 0.5), Size = UDim2.fromOffset(14, 14), BackgroundColor3 = WHITE, BorderSizePixel = 0 }, track)
		make("UICorner", { CornerRadius = UDim.new(1, 0) }, knob)
		local hit = make("TextButton", { BackgroundTransparency = 1, Text = "", Position = UDim2.fromOffset(0, -10), Size = UDim2.new(1, 0, 0, 24) }, track)

		local function set(alpha: number)
			alpha = math.clamp(alpha, 0, 1)
			fill.Size = UDim2.fromScale(alpha, 1)
			knob.Position = UDim2.fromScale(alpha, 0.5)
			valueLabel.Text = format(alpha)
			onChange(alpha)
		end
		set(initial)

		local dragging = false
		hit.MouseButton1Down:Connect(function()
			dragging = true
			Sounds.Play("UIClick", nil, 0.5)
		end)
		UserInputService.InputEnded:Connect(function(input)
			if input.UserInputType == Enum.UserInputType.MouseButton1 then
				dragging = false
			end
		end)
		RunService.RenderStepped:Connect(function()
			if dragging then
				local mouse = UserInputService:GetMouseLocation()
				set((mouse.X - track.AbsolutePosition.X) / track.AbsoluteSize.X)
			end
		end)
	end

	-- an ON / OFF switch row
	local function toggle(label: string, initial: boolean, order: number, onChange: (boolean) -> ())
		local r = make("Frame", { BackgroundTransparency = 1, Size = UDim2.new(1, 0, 0, 30), LayoutOrder = order }, panelBody)
		text({ Text = string.upper(label), FontFace = BODY_BOLD, TextSize = 14, Size = UDim2.new(1, -80, 1, 0) }, r)
		local button = make("TextButton", {
			AnchorPoint = Vector2.new(1, 0.5), Position = UDim2.new(1, 0, 0.5, 0), Size = UDim2.fromOffset(64, 22),
			BorderSizePixel = 0, AutoButtonColor = false, FontFace = BODY_BOLD, TextSize = 13, Text = "",
		}, r)
		local value = initial
		local function show()
			button.Text = if value then "ON" else "OFF"
			button.BackgroundColor3 = if value then AMBER else Color3.fromRGB(60, 60, 58)
			button.TextColor3 = if value then PANEL else WHITE
		end
		show()
		button.Activated:Connect(function()
			value = not value
			Sounds.Play("UIClick", nil, 0.5)
			show()
			onChange(value)
		end)
	end

	local function tagSetting(name: string): boolean
		local v = player:GetAttribute("Setting" .. name)
		if v == nil then
			return Config.Tags[name] == true
		end
		return v == true
	end

	---------------------------------------------------------------------
	-- LOADOUT: pick your kit and fit attachments (Config.Loadout / Config.Attachments).
	-- Every change is sent to the server at once (Remotes.Loadout) and applies the next time
	-- you spawn.
	---------------------------------------------------------------------
	local HttpService = game:GetService("HttpService")
	local LO = Config.Loadout
	local ATT = Config.Attachments

	local function displayName(key: string): string
		local def = Config.Weapons[key] or Config.Melee[key] or Config.Throwables[key]
		return string.upper(if def and def.DisplayName then def.DisplayName else key)
	end

	local function readLoadout()
		local raw = player:GetAttribute("Loadout")
		local data = nil
		if type(raw) == "string" then
			local ok, decoded = pcall(HttpService.JSONDecode, HttpService, raw)
			if ok and type(decoded) == "table" then
				data = decoded
			end
		end
		data = data or table.clone(LO.Default)
		data.Utility = data.Utility or {}
		data.Attachments = data.Attachments or {}
		return data
	end

	local draft = nil

	-- a row of buttons; the chosen one is lit
	local function choiceRow(keys: { string }, labelOf: (string) -> string, isOn: (string) -> boolean,
		onPick: (string) -> (), order: number)
		local row = make("Frame", { BackgroundTransparency = 1, Size = UDim2.new(1, 0, 0, 30), LayoutOrder = order }, panelBody)
		make("UIListLayout", { FillDirection = Enum.FillDirection.Horizontal, Padding = UDim.new(0, 6), SortOrder = Enum.SortOrder.LayoutOrder }, row)
		for i, key in keys do
			local on = isOn(key)
			local b = make("TextButton", {
				LayoutOrder = i,
				AutomaticSize = Enum.AutomaticSize.X,
				Size = UDim2.fromOffset(0, 28),
				BorderSizePixel = 0,
				AutoButtonColor = false,
				BackgroundColor3 = if on then AMBER else Color3.fromRGB(44, 44, 42),
				TextColor3 = if on then PANEL else WHITE,
				FontFace = BODY_BOLD,
				TextSize = 13,
				Text = labelOf(key),
			}, row)
			make("UIPadding", { PaddingLeft = UDim.new(0, 10), PaddingRight = UDim.new(0, 10) }, b)
			b.Activated:Connect(function()
				Sounds.Play("UIClick", nil, 0.5)
				onPick(key)
			end)
		end
		return row
	end

	local function small(msg: string, order: number, color: Color3?)
		text({ Text = msg, TextSize = 12, TextColor3 = color or DIM, TextWrapped = true,
			AutomaticSize = Enum.AutomaticSize.Y, Size = UDim2.new(1, 0, 0, 16), LayoutOrder = order }, panelBody)
	end

	local function send()
		Remotes.Loadout:FireServer(draft)
	end

	local renderLoadout
	-- the attachment slots of one gun
	local function gunSlots(gun: string, order: number): number
		local slots = ATT.Slots[gun]
		if not slots then
			small("No attachments for this weapon.", order)
			return order + 1
		end
		draft.Attachments[gun] = draft.Attachments[gun] or {}
		local fitted = draft.Attachments[gun]
		for _, slot in ATT.SlotOrder do
			local options = slots[slot]
			if options then
				local chosen = if fitted[slot] and table.find(options, fitted[slot]) then fitted[slot] else options[1]
				order += 1
				text({ Text = string.upper(slot), FontFace = BODY_BOLD, TextSize = 12, TextColor3 = AMBER,
					Size = UDim2.new(1, 0, 0, 14), LayoutOrder = order }, panelBody)
				order += 1
				choiceRow(options, function(k)
					return ATT.Options[slot][k].Label
				end, function(k)
					return k == chosen
				end, function(k)
					fitted[slot] = k
					send()
					renderLoadout()
				end, order)
				order += 1
				small(ATT.Options[slot][chosen].Desc, order)
			end
		end
		local mods = Config.AttachmentMods(gun, fitted)
		local function pct(x: number): string
			if math.abs(x - 1) < 0.005 then
				return "-"
			end
			return string.format("%+d%%", math.floor((x - 1) * 100 + 0.5))
		end
		order += 1
		small(string.format("RECOIL %s    SWAY %s    AIM SPEED %s    FLASH %s    NOISE %s",
			pct(mods.Recoil), pct(mods.Sway), pct(mods.AimSpeed), pct(mods.Flash), pct(mods.Loudness)), order, WHITE)
		return order + 1
	end

	local function gunLine(key: string, order: number): number
		local w = Config.Weapons[key]
		if w then
			small(string.format("%d dmg   %d RPM %s   mag %d + %d", w.Damage or 0, w.RPM or 0,
				string.upper(w.FireMode or ""), w.MagSize or 0, w.ReserveAmmo or 0), order)
			return order + 1
		end
		return order
	end

	renderLoadout = function()
		draft = draft or readLoadout()
		clearPanel()
		local order = 0
		local function section(title: string)
			order += 1
			header(title, order)
		end

		-- DEV MODE: carry everything, refit attachments live
		if LO.DevModeAllowed then
			order += 1
			choiceRow({ "Off", "On" }, function(k)
				return "DEV MODE " .. string.upper(k)
			end, function(k)
				return (k == "On") == (draft.DevMode == true)
			end, function(k)
				draft.DevMode = k == "On"
				send()
				renderLoadout()
			end, order)
			if draft.DevMode then
				order += 1
				small("Dev mode: you carry every weapon (given to you right now if you're deployed), and any attachment you pick below is fitted to your gun at once, even mid-fight.", order, AMBER)
				for _, gun in { "M4", "Glock", "Sniper" } do
					if ATT.Slots[gun] then
						section(displayName(gun) .. "  (dev)")
						order += 1
						order = gunSlots(gun, order)
					end
				end
				order += 1
				small("Turning dev mode off puts you back on your normal kit the next time you spawn.", order)
				return
			end
		end

		section("PRIMARY")
		order += 1
		choiceRow(LO.Primary, displayName, function(k)
			return draft.Primary == k
		end, function(k)
			draft.Primary = k
			send()
			renderLoadout()
		end, order)
		order += 1
		order = gunLine(draft.Primary, order)
		order = gunSlots(draft.Primary, order)

		section("SECONDARY")
		order += 1
		choiceRow(LO.Secondary, displayName, function(k)
			return draft.Secondary == k
		end, function(k)
			draft.Secondary = k
			send()
			renderLoadout()
		end, order)
		order += 1
		order = gunLine(draft.Secondary, order)
		order = gunSlots(draft.Secondary, order)

		section("MELEE")
		order += 1
		choiceRow(LO.Melee, displayName, function(k)
			return draft.Melee == k
		end, function(k)
			draft.Melee = k
			send()
			renderLoadout()
		end, order)

		section(string.format("UTILITY  (pick %d)", LO.UtilitySlots))
		order += 1
		choiceRow(LO.Utility, displayName, function(k)
			return table.find(draft.Utility, k) ~= nil
		end, function(k)
			local i = table.find(draft.Utility, k)
			if i then
				table.remove(draft.Utility, i)
			else
				if #draft.Utility >= LO.UtilitySlots then
					table.remove(draft.Utility, 1) -- swap out the oldest pick
				end
				table.insert(draft.Utility, k)
			end
			send()
			renderLoadout()
		end, order)

		order += 1
		small(if deployed
			then "Saved. You'll get this kit the next time you spawn."
			else "Saved. You'll deploy with this kit.", order, AMBER)
	end

	local settings = { Volume = 0.8, FOV = 70 }

	local function showPanel(name: string)
		if activePanel == name then
			activePanel = nil
			panelFrame.Visible = false
			return
		end
		activePanel = name
		clearPanel()
		panelTitle.Text = string.upper(name)
		panelFrame.Visible = true
		panelFrame.Position = UDim2.new(1, -40, 0.55, 0)
		panelFrame.BackgroundTransparency = 1
		TweenService:Create(panelFrame, TweenInfo.new(0.22, Enum.EasingStyle.Quad, Enum.EasingDirection.Out), {
			Position = UDim2.new(1, -70, 0.55, 0),
			BackgroundTransparency = 0.15,
		}):Play()

		if name == "Loadout" then
			renderLoadout()
		elseif name == "Settings" then
			slider("Master volume", settings.Volume, 1, function(a)
				return string.format("%d%%", math.floor(a * 100 + 0.5))
			end, function(a)
				settings.Volume = a
				Sounds.SetMasterVolume(a)
			end)
			slider("Field of view", (settings.FOV - 60) / 40, 2, function(a)
				return tostring(math.floor(60 + a * 40 + 0.5))
			end, function(a)
				settings.FOV = math.floor(60 + a * 40 + 0.5)
				player:SetAttribute("SettingFOV", settings.FOV)
			end)
			if Config.Tags.Allowed then
				header("TAGS (training aids)", 3)
				toggle("Enemy labels", tagSetting("EnemyLabels"), 4, function(on)
					player:SetAttribute("SettingEnemyLabels", on)
				end)
				toggle("Detection meters + status", tagSetting("DetectionHud"), 5, function(on)
					player:SetAttribute("SettingDetectionHud", on)
				end)
				toggle("Dummy readouts", tagSetting("DummyLabels"), 6, function(on)
					player:SetAttribute("SettingDummyLabels", on)
				end)
			end
		elseif name == "Controls" then
			for i, entry in (if Input.UsingGamepad() then PAD_CONTROLS else CONTROLS) do
				row(entry[1], entry[2], i)
			end
		end
	end

	---------------------------------------------------------------------
	-- background: blur, colour grade, drifting camera
	---------------------------------------------------------------------
	local blur = make("BlurEffect", { Name = "MenuBlur", Size = 0 }, Lighting)
	local grade = make("ColorCorrectionEffect", { Name = "MenuGrade", Saturation = 0, Contrast = 0, TintColor = Color3.new(1, 1, 1) }, Lighting)

	local SHOTS = {
		{ CFrame.lookAt(Vector3.new(40, 14, 25), Vector3.new(80, 4, -45)), CFrame.lookAt(Vector3.new(55, 10, 5), Vector3.new(82, 4, -48)) },
		{ CFrame.lookAt(Vector3.new(-20, 6, -10), Vector3.new(-50, 3, -65)), CFrame.lookAt(Vector3.new(-30, 5, -25), Vector3.new(-60, 3, -66)) },
		{ CFrame.lookAt(Vector3.new(10, 3, 0), Vector3.new(0, 3, -150)), CFrame.lookAt(Vector3.new(-6, 3.5, -20), Vector3.new(0, 4, -400)) },
	}
	local shotIndex, shotTime = 1, 0
	local SHOT_LENGTH = 14

	local ambience: Sound? = nil

	local function setMenuVisuals(open: boolean)
		local info = TweenInfo.new(0.5, Enum.EasingStyle.Quad, Enum.EasingDirection.Out)
		TweenService:Create(blur, info, { Size = if open then 10 else 0 }):Play()
		TweenService:Create(grade, info, {
			Saturation = if open then -0.45 else 0,
			Contrast = if open then 0.12 else 0,
			TintColor = if open then Color3.fromRGB(225, 232, 240) else Color3.new(1, 1, 1),
		}):Play()
	end

	RunService:BindToRenderStep("MenuCamera", Enum.RenderPriority.Camera.Value + 10, function(dt)
		if menuOpen then
			-- weapons lock the mouse to the centre; the menu needs a free cursor
			UserInputService.MouseBehavior = Enum.MouseBehavior.Default
			UserInputService.MouseIconEnabled = true
		end
		if not menuOpen or deployed then
			return
		end
		shotTime += dt
		if shotTime > SHOT_LENGTH then
			shotTime = 0
			shotIndex = shotIndex % #SHOTS + 1
		end
		local shot = SHOTS[shotIndex]
		local t = shotTime / SHOT_LENGTH
		t = t * t * (3 - 2 * t)
		camera.CameraType = Enum.CameraType.Scriptable
		camera.CFrame = shot[1]:Lerp(shot[2], t)
	end)

	---------------------------------------------------------------------
	-- open / close
	---------------------------------------------------------------------
	local function hideGameHud(hidden: boolean)
		player:SetAttribute("MenuOpen", hidden) -- StealthHud hides itself while the menu is up
		local pg = player:FindFirstChild("PlayerGui")
		if not pg then
			return
		end
		for _, name in { "WoundHud", "ControlsHint", "GunHud" } do
			local g = pg:FindFirstChild(name)
			if g and g:IsA("ScreenGui") then
				if hidden then
					g:SetAttribute("MenuWasEnabled", g.Enabled)
					g.Enabled = false
				elseif g:GetAttribute("MenuWasEnabled") ~= nil then
					g.Enabled = g:GetAttribute("MenuWasEnabled")
					g:SetAttribute("MenuWasEnabled", nil)
				end
			end
		end
	end

	local function openMenu()
		if menuOpen then
			return
		end
		menuOpen = true
		player:SetAttribute("MenuOpen", true)
		-- gamepad: the stick / d-pad moves between buttons, A presses one
		if Input.UsingGamepad() then
			GuiService.SelectedObject = buttons.Deploy
		end
		gui.Enabled = true
		buttons.Deploy.Text = if deployed then "RESUME" else "DEPLOY"
		UserInputService.MouseIconEnabled = true
		UserInputService.MouseBehavior = Enum.MouseBehavior.Default
		setMenuVisuals(true)
		hideGameHud(true)
		if not ambience then
			ambience = Sounds.Loop("MenuAmbience")
		end
		for _, c in gui:GetChildren() do
			if c:IsA("GuiObject") then
				c.Visible = c ~= panelFrame or activePanel ~= nil
			end
		end
	end

	local function closeMenu()
		if not menuOpen then
			return
		end
		menuOpen = false
		player:SetAttribute("MenuOpen", false)
		GuiService.SelectedObject = nil
		activePanel = nil
		panelFrame.Visible = false
		gui.Enabled = false
		setMenuVisuals(false)
		hideGameHud(false)
		if ambience then
			ambience:Stop()
			ambience:Destroy()
			ambience = nil
		end
		camera.CameraType = Enum.CameraType.Custom
		local character = player.Character
		local humanoid = character and character:FindFirstChildOfClass("Humanoid")
		if humanoid then
			camera.CameraSubject = humanoid
		end
		-- only re-hide the mouse if a weapon is out (weapons lock first person)
		UserInputService.MouseIconEnabled = not (character and character:FindFirstChildOfClass("Tool"))
	end

	addButton("Deploy", 1, function()
		if not deployed then
			deployed = true
			Remotes.Deploy:FireServer()
		end
		closeMenu()
	end)
	addButton("Loadout", 2, function()
		showPanel("Loadout")
	end)
	addButton("Settings", 3, function()
		showPanel("Settings")
	end)
	addButton("Controls", 4, function()
		showPanel("Controls")
	end)

	-- M (keyboard) or MENU on the action wheel (gamepad)
	Input.Began("Menu", function()
		if not deployed then
			return
		end
		if menuOpen then
			closeMenu()
		else
			openMenu()
		end
	end)
	-- picking up a gamepad while the menu is open selects its first button
	UserInputService.InputBegan:Connect(function(input)
		if menuOpen and GuiService.SelectedObject == nil and string.sub(input.UserInputType.Name, 1, 7) == "Gamepad" then
			GuiService.SelectedObject = buttons.Deploy
		end
	end)

	-- the FOV setting applies whenever no scope / ADS is overriding it
	player:GetAttributeChangedSignal("SettingFOV"):Connect(function()
		if not menuOpen then
			camera.FieldOfView = player:GetAttribute("SettingFOV")
		end
	end)
	player.CharacterAdded:Connect(function()
		task.defer(function()
			camera.FieldOfView = player:GetAttribute("SettingFOV") or 70
		end)
	end)

	openMenu()
end

return MainMenu
