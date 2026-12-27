# Bayline

[All games](../../README.md) · [Android APK](Bayline.apk?raw=true) · [Offline HTML](Bayline.html?raw=true) · [Controls](#controls) · [Build](#build) · [Tests](#verify)

Draw a railway across a growing city. Every small shape is a passenger looking for a station of that shape. A circle can take any train that gets it to a circle station, including a trip with transfers. Each arrival scores one point.

![A London network in its sixth week with four railway lines crossing the Thames](Bayline.png)

## Play

- **Android** — Download [Bayline.apk](Bayline.apk?raw=true) and open it from Downloads. Allow your browser or file manager to install apps from this source if Android asks. Android 8.0 or newer and an up-to-date Android System WebView are required. The signed APK runs offline and requests no Android permissions.
- **Browser** — Download [Bayline.html](Bayline.html?raw=true) and open the saved file in a current browser. On GitHub, choose **Download raw file**. Everything needed to play is inside the file.
- **First trip** — Choose **How to play** for a short interactive lesson, or choose **Play**, pick a city, and draw between the highlighted stations. The timetable waits for your first line in scored games. You can also edit while paused.

Bayline keeps each city and mode in its own local save slot. **Continue** loads your most recent game, paused. Use **New game**, select a city and mode, then **Continue** to open a different slot. Progress and personal bests stay on the current device and browser profile. Keep the same file location or local server address when returning to a browser game. Some browsers limit saving for local files or private windows. Version 2 uses a new save format and leaves older saves alone.

## Controls

| Action | Touch or mouse |
| --- | --- |
| Start a route | Drag through two or more stations, or tap two stations in turn. A new line gets a locomotive. |
| Extend a route | Start at an endpoint. To pick a particular line at a junction, select its letter and choose the end in the stop diagram. |
| Make a transfer | Use a stop on both lines. Tap a dotted letter to force a new line from an existing endpoint. |
| Make a circle | Connect the two ends of a line with at least three stops, or open its letter and choose **Loop**. A second train can serve the opposite direction. |
| Insert or reroute | Drag a track onto a station to insert a stop. Select a line letter, then a stop in its diagram to **Replace** or **Remove** it. |
| Delete a line | Open the line letter, choose the bin and confirm. Its equipment returns to the depot. |
| Inspect a station | Hold the station or tap it twice. Its queue and serving lines appear below the map. |
| Manage vehicles | Drag a spare locomotive to a line or a carriage to a train. You can also tap the spare and then its target. Tap a train or use the line diagram to move or return equipment. |
| Upgrade capacity | Select a spare interchange, then the station. You can return an upgrade from the station controls. |
| Navigate | Drag empty space to pan. Pinch or scroll to zoom. Use the frame button to fit the entire network again. |
| Design a map | In Creative, choose the pencil and a shape, then tap clear land. Hold an existing station to change its shape, move it or remove it. |

Keyboard controls are **Space** for pause and resume, **F** for triple speed, **Z** for undo, **M** for mute, **+** and **−** for zoom, **0** to fit and **/** for the controls. **Escape** or Android Back cancels the active tool or opens the pause menu. Choose **Save and exit** to return to the title.

### Keeping the trains moving

- A locomotive carries six passengers. Each of up to two carriages adds six seats. The little shapes on a train show who is aboard. A broken line with an exclamation mark needs a locomotive.
- Short water crossings get bridge piers. Wider spans get tunnel portals and a broken centre stripe. Both draw from the same stock. Shared track uses one crossing per span, released when the last line leaves it. Watch the count while dragging.
- A ninth waiting passenger starts a red countdown. If the ring fills, service ends. Reduce the queue to eight or fewer and the ring recedes. An interchange doubles the limit and shortens station stops.
- Each week brings one locomotive and a choice of two upgrades. Long lines often need an extra train before they need more track.

### Cities and modes

London, Paris, New York, Tokyo, Berlin, Sydney, Amsterdam, Stockholm, Hong Kong, Chicago, Singapore and Montreal each have a schematic coastline or waterways, a local palette and their own growth centres.

| Mode | Rules |
| --- | --- |
| Normal | Keep the network open for as many deliveries as possible. |
| Endless | The city keeps expanding with weekly resources. Full platforms never close the game. |
| Extreme | Track is permanent. Extend at the ends, close a loop or reassign trains. |
| Creative | Unlimited equipment and station tools. Toggle city growth and demand independently. |
| Daily challenge | The UTC date selects one city and a repeatable timetable under Normal rules. Replay for a personal best. |

Endless and Creative pause admissions at severely crowded platforms until space opens up. Existing passengers remain in the system. The game has no account, online scoreboard or backend.

## Build

Run these commands from `games/bayline` with Node.js 20 or later and npm.

```sh
npm ci
npm run build
npm start
```

Open [localhost on port 3000](http://localhost:3000). The standalone build writes `Bayline.html` and `dist/index.html`. Set `PORT` to choose another port. The local server exposes only the game and the APK.

### Android

Install a JDK with `javac` and `keytool` (JDK 17 or 21), Python 3, Android SDK Platform 35 and Build Tools 35.0.0. Set `ANDROID_HOME` to the SDK directory. The Android SDK command-line tools can install the required packages.

```sh
sdkmanager "platforms;android-35" "build-tools;35.0.0" "platform-tools"
npm run apk
adb install -r Bayline.apk
```

The last command is optional and requires a connected device with USB debugging enabled. The build runs AAPT2, the Java compiler, D8, zipalign and apksigner. It checks alignment, verifies the signature and compares the embedded offline game byte for byte with `Bayline.html`. The application ID is `io.github.jonreacher.bayline`.

On the first local build, `scripts/apk.py` creates a signing key and password in `~/.android/bayline/`. Keep both files private and backed up. Future upgrades of an installed APK require the same key. You can instead set `BAYLINE_KEYSTORE`, `BAYLINE_STORE_PASS`, `BAYLINE_ALIAS` and, if needed, `BAYLINE_KEY_PASS`. A build signed with a different key requires uninstalling the previous app, which erases its local progress.

### Windows

`npm run windows` packages the same offline game with a checksum-verified Windows x64 Electron runtime. It writes `dist/Bayline-Windows-x64.zip`. Extract the entire folder and run `Bayline.exe`. Press **F11** for fullscreen. Python 3 is required for the build. For an existing runtime archive, run `npm run build` followed by `python3 scripts/windows.py /path/to/electron-v45.8.2-win32-x64.zip`.

## Verify

```sh
npm test
npm run test:stress
npm run test:browser
```

The browser suite uses Playwright Core with Chromium. Set `BROWSER_PATH` if the executable is outside `/usr/bin/chromium`. Set `SHOTS` to a directory to save screenshots during the run.

- Unit tests cover routing, capacity, transfers, loop directions, construction, travel times, water, growth, failure, weekly choices, seeded replay and persistence.
- Stress tests check passenger conservation across randomized live edits and reloads, then exercise a 100-station network and a long Endless run.
- Browser tests drive mouse and touch input, all five modes, the tutorial, menu navigation, saved games, audio levels and responsive layouts. The standalone release is also launched with external requests monitored and test hooks disabled.

## Source

- `src/simulation.js` owns the fixed 30 Hz clock, fleet assignments, queue accounting and transactional edits.
- `src/routing.js` builds directional timetables and caches reverse shortest paths per destination shape. Boarding costs include expected waits, while continuing aboard avoids paying another boarding cost.
- `src/cities.js`, `geography.js`, `growth.js`, `math.js` and `tracks.js` define the maps, generation streams, crossings and track geometry.
- `src/renderer.js`, `camera.js`, `ink.js` and `poster.js` draw the network, moving trains, passengers and title artwork.
- `src/app.js`, `session.js`, `input.js`, `ui.js`, `icons.js`, `style.css` and `lesson.js` handle the interface, gestures and tutorial.
- `src/audio.js` synthesizes the event sounds and adaptive music using Web Audio. `src/storage.js` manages settings, scores and save slots.
- `android/` contains the Android launcher, adaptive icon and local WebView host. `desktop/` contains the optional Windows launcher. `scripts/` contains the build and serving tools.

The embedded Outfit typeface is copyright 2021 The Outfit Project Authors and licensed under the SIL Open Font License 1.1. The full license is included in the HTML and in the bundled Android asset.
