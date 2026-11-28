# Test Range

The game used to build and test the core: the firing range with dummies, the brick house,
the training compound, Old Town and the briefcase mission. Everything a player can do is
described in the main README.

- `GameConfig.lua`: all weapons, dev mode and on-screen tags allowed, the loot tables, the
  briefcase texts, ResetPolicy `TeamWipe`.
- `server/Main.server.lua`: `Combat.Start()`.
- `server/MapBuilder.server.lua`: builds the compound, Old Town, cover and the exfil lot by
  code and tags them (`Door`, `LootSpot`, `GuardSpawn` + `EnemyArea`, `ObjectiveSpot`,
  `ExfilZone`). The 21 guards are defined in its `DEFS` table and turned into markers.
- `server/TestHouse.server.lua`: the brick house (glass, a locked door that re-locks by itself).
- `server/DummySpawner.server.lua`: the test dummies.
