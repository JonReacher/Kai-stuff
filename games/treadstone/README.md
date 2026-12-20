# Treadstone

[All games](../../README.md) · [Studio setup](../../core/docs/setup.md) · [Controls](../../core/docs/controls.md) · [Island](#the-island) · [Files](#files)

A solo, untimed infiltration on a cartel island, built on the GunSystem core. Nothing you pick up
is kept between runs: dying starts the run again.

## Opening it

Open your saved `Treadstone.rbxl` in Studio. It carries the gun model pack in
`ReplicatedStorage.GunAssets`. The place is stored outside Git.
Start Rojo with [treadstone.project.json](../../treadstone.project.json), then select
**Rojo → Connect → Accept** in Studio. Press **Play**, then **DEPLOY**.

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
3. **Turn the boat around.** Walk into the **helm** seat in the wheelhouse (top deck,
   stairs on the aft deck, starboard side). You can steer even with crew still aboard. **W / S** throttle (40 studs/s
   ahead, 10 astern), **A / D** steer (gamepad: left stick), **Space** to stand up. The rudder needs
   way on: full turning from about 14 studs/s; steering alone turns her slowly on the spot. She stops
   at anything solid ahead and in water shallower than her draught. Everyone and everything loose on
   deck is carried along (the deck reports the boat's velocity). Sail north to the island and tie up
   at the **pier** on the south shore (the bow has a gap in its rail: step off there).
4. **Treadstone** (all optional, any order):
   - **Free the prisoner, Webb** (orange jumpsuit), held in the **prison camp** (west). His cell door
     is locked: pick it, shoot the lock or kick it, open it, then point at him and click (gamepad Y).
     He follows you: walks your trail, opens doors, crouches and goes prone when you do. He's unarmed
     and the guards don't aim at him, but stray rounds, grenades and fire hurt him. He climbs aboard
     within 50 studs of the boat’s center if you are aboard, or within 70 studs if he’s in the water.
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

The game uses the island saved in the place or builds one at startup. Water is at y 0 and the plateau at y 8. The x axis runs east and z runs south.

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

[Config](GameConfig.lua) · [Mission](server/Mission.server.lua) · [Boat](server/Boat.lua) · [Webb](server/Hostage.lua) · [Map scripts](server/Map/)

```
treadstone.project.json        Rojo: core + games/treadstone (pick it in the Rojo menu)
games/treadstone/
  GameConfig.lua               -> ReplicatedStorage.GameConfig: all weapons, KitOnSpawn = false,
                                  no starting bandages, LockpickTime 5, the case's readout off,
                                  loot tables, menu title
  server/                      -> ServerScriptService.Treadstone
    Main.server.lua              Combat.Start()
    World.server.lua             loads the saved island or builds it at startup
    Mission.server.lua           the run: phases, the readout, the gear locker, the helm, Webb, extraction
    Boat.lua                     the boat: build, brig door, sailing, carrying what's on board
    Hostage.lua                  Webb: the cell, freeing, following
    Map/Bake.lua                 saves the island and boat into the place for editing
    Map/Build.lua                the building kit (walls with doors/windows, props, foliage, markers)
    Map/Layout.lua               where everything is (shared numbers)
    Map/Terrain.lua              sea, island, beaches, hills, lighting
    Map/Sites.lua                roads, docks, checkpoint, barracks, motor pool, prison, airfield, mansion
    Map/Jungle.lua               the seeded jungle
    Map/Garrison.lua             the island's 33 guards and their areas
```

## Editing the island

[World](server/World.server.lua) checks the `Baked` attribute on `workspace.Treadstone`. If it is set, edit the saved island directly in Studio. Use the [map tags](../../core/README.md#map-markers-collectionservice-tags) for doors, loot and guards.

To create an editable island from the scripts, back up the place first. With Rojo connected and Play stopped, run [Bake](server/Map/Bake.lua) in the Studio command bar, then save the place.

```lua
require(game.ServerScriptService.Treadstone.Map.Bake)()
```

An existing baked map is left alone. **Forcing a rebuild with `true` clears terrain and discards hand edits.** The separate `TreadstoneBaked` attribute on `workspace.Terrain` skips terrain generation when using saved terrain.

## Testing

Studio-only test hooks (do nothing in a live game): `ServerStorage.TreadstoneTest` (a
BindableFunction: `"state"` returns the run's state, `"locker", player` takes the gear),
`Boat.TestDrive(throttle, steer)`, `Hostage.TestFree(player)`.
