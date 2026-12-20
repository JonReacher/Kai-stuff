# Bayline

[All games](../../README.md) · [Play](#play) · [Build](#build) · [Tests](#verify) · [Source](#source)

Run a railway through Port Azure, Cedar Bend or North Sound. Connect new neighborhoods, ease the morning and evening rush and keep stations below their crowd limit. The browser and Windows versions run the same simulation and store progress locally on each device.

![Port Azure with three working routes, two interchanges and a river harbor](Bayline.png)

## Play

Open the browser build in a modern browser. On Windows x64, extract the entire download and launch `Bayline.exe`. Leave its libraries and folders beside the executable.

The first game opens with three lines already running. To design your own, choose **Menu → New network → Empty map**. Draw a line, then press play. **Relaxed** mode lets you keep building without a crowding deadline.

- Each small symbol is a passenger. Take them to a station with the matching symbol. Passengers transfer automatically between lines that share a station.
- Drag through stations to connect them. Start at a line end to extend it. Drag the middle of a track onto a station to insert a stop. You can also choose a line color and tap stations one at a time.
- Select **+** to build another line. Each new line needs a train. Select a color to close a loop, manage its fleet or remove the line. To delete a stop, pick its line and tap the station.
- The train depot assigns spare trains and carriages. A train starts with six seats. One carriage upgrade adds four seats to each train on that line.
- Routes sharing the same crossing use one bridge. Remove the crossing to reclaim it. Every week you get a train and a choice of upgrades.
- A red ring starts filling when more than eight passengers are waiting. Bring the queue back to eight or fewer within 28 game seconds to prevent a shutdown.
- Pinch or scroll to zoom. Drag empty space to pan. Returning to a saved game starts it paused.

| Key | Action |
| --- | --- |
| Space | Pause or resume |
| F | Toggle double speed |
| M | Toggle sound |
| Ctrl/Cmd + Z | Undo the last network edit |
| + / − / 0 | Zoom in, zoom out or reset the view |
| ? / Escape | Open help or close a panel |
| F11 | Toggle fullscreen in the Windows app |

## Build

This game is independent of the Roblox projects. Run the following commands in `games/bayline` with Node.js 22 or newer and npm.

```sh
npm ci
npm start
```

The server builds the game and listens on port 3000. Run `npm run build` after changing the source. You can serve `dist/index.html` from any static host or open it offline. It includes the Three.js renderer, procedural city artwork, DM Sans and the relevant license notices. Devices without WebGL 2 use Canvas for the trains.

Run `npm run windows` with Python 3 installed to produce `dist/Bayline-Windows-x64.zip`. The packager downloads the pinned Electron release from GitHub, checks its SHA-256 digest, includes the runtime licenses, and verifies the resulting ZIP. For an existing matching runtime ZIP, run `npm run build` followed by `python3 scripts/windows.py path/to/electron.zip`. The resulting portable package is unsigned.

## Verify

- `npm test` runs the simulation tests, including route direction, transfers, equipment limits, passenger conservation, crowding and save restoration.
- `npm run test:browser` builds the bundle and uses Playwright with Chromium. Set `BROWSER_PATH` if Chromium is installed outside `/usr/bin/chromium`. This tests WebGL, the Canvas fallback, tap and drag input, orientation changes, local saves and offline asset loading. Set `GAME_URL` to test a running server instead.

## Source

- `src/game.js` contains the fixed-step simulation, platform routing graph and edit history.
- `src/cities.js` defines the maps, routes, station order and crossing geometry.
- `src/chart.js`, `src/view.js` and `src/rolling-stock.js` render the chart, track, stations and moving Three.js train models.
- `src/app.js` handles gestures, keyboard input, menus, sound and local saves.
- `desktop/` contains the Electron entry point for the offline PC build.
