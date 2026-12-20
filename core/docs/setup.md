# Open a Roblox game in Studio

[All games](../../README.md) · [GunSystem](../README.md) · [Controls](controls.md)

Use the place and Rojo project from the **same row**. Each project syncs a different map and configuration.

| Game | Local place | Command from the repository root |
| --- | --- | --- |
| [Test Range](../../games/testrange/) | `GunSystem.rbxlx` | `rojo serve default.project.json` |
| [Treadstone](../../games/treadstone/) | `Treadstone.rbxl` | `rojo serve treadstone.project.json` |

**Before you connect**, locate your saved place. Git excludes the place files, including the imported gun models in `ReplicatedStorage.GunAssets` and any hand-edited map. A fresh clone gives you the scripts. For a new place, see [setting up a game](../README.md#starting-a-new-game).

1. Install the **Rojo – Roblox Studio Sync** extension in VS Code or use the [Rojo CLI](https://github.com/rojo-rbx/rojo/releases). The repository pins Rojo 7.7.1 in [aftman.toml](../../aftman.toml).
2. Install the Rojo Studio plugin through the extension or the Roblox Creator Store.
3. Open the matching place in Studio. Open the repository root in VS Code.
4. Select [default.project.json](../../default.project.json) or [treadstone.project.json](../../treadstone.project.json) in the Rojo panel and start the server. You can also run the command above.
5. In Studio, select **Plugins → Rojo → Connect**. Check the proposed changes, accept them, then press **Play → Deploy**.

Rojo syncs changes in [core/](../) and the selected game's scripts. Save the place in Studio to keep edits to Workspace. Disconnect before switching games, then start the matching project and connect from the other place.

For island edits, see [Treadstone's saved map](../../games/treadstone/README.md#editing-the-island). For script locations, see [where to edit](../README.md#where-to-edit).
