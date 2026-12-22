# Last Clearance

[All games](../../README.md) · [Download LastClearance.gba](LastClearance.gba?raw=true) · [Test results](TESTING.md)

Sector 09, 2047. Eleven years after the Z-9 outbreak, the trams are running again. The mill needs workers, the clinic is taking patients and everyone wants to get through your gate.

Open the GBA cartridge in [mGBA](https://mgba.io/). For an existing game, back up your battery save and keep the same ROM filename. Start from the title screen with the battery save. Emulator save states from the demo contain old program addresses.

## At the gate

**Day Watch** runs from 06.00 to 18.00. Process 35 files on your own. The 20-second queue target and 2 Karbovanets late fee still apply. Stop for the noon broadcast before file 18. Its order applies to files 18–35, including the first person after the broadcast.

**Night Watch** runs from 18.00 to 06.00. Misha handles reports while you inspect eight files. Your opening order applies all night. Listen in over consecutive completed nights to hear how his daughter's boat, the trolley bell and a packet of mystery seeds turn out.

| Button | Action |
| --- | --- |
| Left / Right, then A | Pick and begin a watch |
| Select on the roster | Shop, see completed shifts and visit your room |
| L / R | Switch between ID, MED, BAG and INTEL |
| B on MED | Run the rapid Z-9 test |
| A, then D-pad and A | Choose and stamp a decision |
| B at the decision menu | Review the file |
| Select at the gate | Pause the queue and read the guide. L / R turns pages |
| Start | Pause the shift |
| Up / Down at night | Talk to Misha / look under the desk |
| R at the Night Watch briefing | Run the optional emergency drill |

Check the pass against the traveler's ID and stated purpose. The destination must be 09. Expiration dates include the printed day. Work requires authorization A or B unless today's order tightens the rule. Compare the **held ID** with each wanted ID digit by digit. A close match is legal.

Test every fever and any other symptom named in the active order. A negative result clears the symptom. A signed clinic hold remains binding under an isolation order. Look at the bottom of either guide page for the current rule.

## After work

The bank carries over between watches. Use **Select** on the roster, **Up / Down** to browse, **A** twice to buy and **B** to cancel or leave. Use **L / R** to visit the flat. The ten purchases change the booth or the room. They leave inspection time, evidence and pay unchanged.

Completed shifts unlock more paperwork, restrictions and security notices through shift 24. Later files can combine a legitimate last-day permit, an almost matching warrant or a valid radio with one actual violation.

## Building the game

The repository originally contained a compiled demo. The [original cartridge](base/LastClearance-0.1.gba) remains the build input. The [extension source](src/) adds cases, documents, orders, conversations, purchases and save data. The demo still runs the checkpoint, artwork, controls, decision menu, scoring, emergency response and personnel reports.

Use Python 3, an ARM bare-metal GCC toolchain with libgcc and binutils, and a C11 compiler for the host tests. From this directory run

```sh
python3 build.py
sh tests/check.sh
MGBA_CORE=/path/to/mgba_libretro.so python3 tests/emulator.py
```

The build checks the demo's SHA-256 before applying the Thumb hooks. It writes the 256 KiB cartridge to this directory. The emulator test uses a 64-bit libretro host. Add `--pictures` with Pillow installed to save screen captures under `build/`.

The two 32-byte demo records remain at SRAM offsets 0 and 64. Matching extension records begin at offsets 128 and 192. The game writes the extension before committing the matching bank record. Missing or invalid extension data leaves the demo bank, best scores, officer and shift counts intact.
