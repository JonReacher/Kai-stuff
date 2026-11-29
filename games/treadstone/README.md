# Treadstone

A solo, untimed infiltration on a cartel island, built on the GunSystem core. Nothing you pick up
is kept between runs: dying starts the run again.

## Opening it

- Place: **`Treadstone.rbxl`** (in this folder's parent, next to `GunSystem.rbxlx`, which stays the
  test range). It's a copy of the test-range place with the test range taken out, so it carries the
  gun model pack (`ReplicatedStorage.GunAssets`). Not in git, like every place file: save it in Studio.
- Rojo: in VS Code click **Rojo** in the status bar and pick **`treadstone.project.json`** (pick
  `default.project.json` for the test range). Then in Studio: Rojo → Connect → Accept.
- Press Play, then DEPLOY.

## The run

1. **Escape.** You wake in the brig of the cartel's prisoner boat, idling off the island with its bow
   pointing out to sea. You have nothing: no weapons, no bandages. While you're in the cell you're a
   *captive* (character attribute `Captive`): the guards ignore you. Hold **G** at the cell door for
   5 s to pick the lock (gamepad: d-pad up), then G opens it. The moment you step out you're fair game.
   The Brig Guard walks right past the bars: wait until his back is turned, then **Z** (chokehold)
   and take his pistol (click it, gamepad Y).
2. **Take the boat.** Four crew: Brig Guard (aft deck), Deckhand (foredeck, M4), Cook (mess),
   Captain (wheelhouse, vest). Kill them, knock them out or make them surrender. **Your gear** is in
   the **evidence locker** in the captain's cabin (fore part of the cabin): click it for your whole
   LOADOUT kit and 3 bandages.
3. **Turn the boat around.** With the crew dealt with, the **helm** in the wheelhouse (top deck,
   stairs on the aft deck, starboard side) works: walk into the seat. **W / S** throttle (40 studs/s
   ahead, 10 astern), **A / D** steer (gamepad: left stick), **Space** to stand up. The rudder needs
   way on: full turning from about 14 studs/s; steering alone turns her slowly on the spot. She stops
   at anything solid ahead and in water shallower than her draught. Everyone and everything loose on
   deck is carried along (the deck reports the boat's velocity). Sail north to the island and tie up
   at the **pier** on the south shore (the bow has a gap in its rail: step off there).
4. **Treadstone** (all optional, any order):
   - **Free the prisoner, Webb** (orange jumpsuit), held in the **prison camp** (west). His cell door
     is locked: pick it, shoot the lock or kick it, open it, then point at him and click (gamepad Y).
     He follows you: walks your trail, opens doors, crouches and goes prone when you do. He's unarmed
     and the guards don't aim at him, but stray rounds, grenades and fire hurt him. Get him to the
     boat: once you sail, he climbs aboard if he's within about 40 studs.
   - **Recover the stolen CIA case** from the locked office in the **airfield hangar** (east). It's
     the core's carry objective: click it, it hangs at your hip, you drop it if you go down. Carry it
     onto the boat and stand on deck for 3 s.
   - **Kill the cartel leader, Rafael Ortega**, in his office upstairs in the **mansion** (north
     compound), with two bodyguards (vest + helmet) on the upper floor.
5. **Extract.** Get back on the boat and sail out to sea (about 620 studs from the island's centre)
   with everyone alive on board. The summary shows your time, kills, QUIET or LOUD, and which
   objectives you completed (Webb only counts if he's on the boat with you).

To play again, reset your character (Esc → Reset Character).

## The island

Built by code at server start (`server/World` → `Map/*`), the way the test range is. Water at y 0,
the plateau at y 8. x east, z south.

| Site | Where | What's there | Guards |
|---|---|---|---|
| Boat | starts at (0, 700), bow south | brig, cabin, wheelhouse, cargo | 4 (squad Boat) |
| Docks | south shore, pier to z 366 | T-head pier with dock office, boathouse (speedboat), fuel tanks, containers, sandbag post | 3 |
| Checkpoint | main road, z 140 | booth, boom barrier, sandbag nest, jersey-barrier chicane | 2 |
| Crossroads | (0, 40) | barracks (east), motor pool carport (west), roadside walls and wrecks | 2 road patrols + 2 |
| Prison camp | west, (-210, 40) | walled yard, cell block (Webb), guard hut, watchtower; gate east, locked back door west, a rubble hole in the north wall | 5 |
| Airfield | east | runway, apron, hangar with a twin-prop and offices (the case, locked), radio shack | 5 |
| Mansion compound | north, walls x ±100, z -330..-180 | two-storey mansion (Ortega's office upstairs west), pool, fountain, hedge garden, garage, guard house, helipad; main gate south, a breach in the west wall, locked doors east and north | 12 |
| Jungle | everywhere else | trees (trunks are hard cover; crowns and bushes hide you, bullets go through them), rocks, logs; two mud paths: prison → the mansion's west breach, airfield → its east door | 2 lone patrols |

37 enemies in all, each site its own squad with its own `EnemyArea`, so a fight at one site only
draws the others if they hear it. Cover: jersey barriers, sandbags, low stone walls along the roads,
parked cars, crates, containers, the plane, hedges, the raised pool rim, furniture inside. 27 loot
spots, 21 doors.

## Files

```
treadstone.project.json        Rojo: core + games/treadstone (pick it in the Rojo menu)
games/treadstone/
  GameConfig.lua               -> ReplicatedStorage.GameConfig: all weapons, KitOnSpawn = false,
                                  no starting bandages, LockpickTime 5, the case's readout off,
                                  loot tables, menu title
  server/                      -> ServerScriptService.Treadstone
    Main.server.lua              Combat.Start()
    World.server.lua             builds the island (Map/*) into workspace.Treadstone
    Mission.server.lua           the run: phases, the readout, the gear locker, the helm, Webb, extraction
    Boat.lua                     the boat: build, brig door, sailing, carrying what's on board
    Hostage.lua                  Webb: the cell, freeing, following
    Map/Build.lua                the building kit (walls with doors/windows, props, foliage, markers)
    Map/Layout.lua               where everything is (shared numbers)
    Map/Terrain.lua              sea, island, beaches, hills, lighting
    Map/Sites.lua                roads, docks, checkpoint, barracks, motor pool, prison, airfield, mansion
    Map/Jungle.lua               the seeded jungle
    Map/Garrison.lua             the island's 33 guards and their areas
```

Building more by hand: put parts straight into the place in Studio and tag them like the code does
(`Door`, `LootSpot`, `GuardSpawn` + `EnemyArea`). Terrain you sculpt is kept where the code doesn't
fill; to stop the code filling terrain at all, give `workspace.Terrain` the attribute
`TreadstoneBaked = true` (then the island must already be in the saved terrain).

Studio-only test hooks (do nothing in a live game): `ServerStorage.TreadstoneTest` (a
BindableFunction: `"state"` returns the run's state, `"locker", player` takes the gear),
`Boat.TestDrive(throttle, steer)`, `Hostage.TestFree(player)`.
