# Last Clearance verification

The candidate was built with arm-none-eabi GCC 14.2.1 for ARM7TDMI in Thumb mode. Two builds produced the same 262,144-byte ROM. Its SHA-256 is `1073a6db1513eec8d6509dfc43cdb5043952a236acef1e6be3e1d6e753d9ce98`.

## Encounter distribution

The host simulation runs the same C generator and document formatter as the cartridge. Seed 204709 produced 107,500 files across 2,500 Day Watches and 2,500 Night Watches. Shifts alternate, starting with a new officer on Day Watch. The test retains history and advances completed shifts. It excludes menu timing, chats and emergencies from the sampling loop.

| Decision | Target | Files | Observed |
| --- | ---: | ---: | ---: |
| Admit | 55% | 59,244 | 55.111% |
| Deny | 20% | 21,328 | 19.840% |
| Confiscate | 14% | 15,254 | 14.190% |
| Quarantine | 7% | 7,505 | 6.981% |
| Detain | 4% | 4,169 | 3.878% |

Stolen defense plans accounted for 519 of the detentions, **0.483% of all files** against a 0.5% target.

[The independent reader](tests/readback.c) parses the printed ID, medical, baggage and intelligence fields with the current order and alert number. It has no access to the scenario type or hidden results. It matched the game on every sampled decision and test requirement. Each admission had zero violations and each other outcome had exactly one. The suite also exercised every eligible scenario and order pairing, including dates around New Year. It checked document widths, glyphs, repetition limits and the original scoring codes. The host suite passed AddressSanitizer and UndefinedBehaviorSanitizer checks with leak detection disabled.

## Cartridge checks

| Test | Result |
| --- | --- |
| mGBA 0.10.5 | Completed a 35-file day and three consecutive eight-file nights. Perfect pay was 155 and 130 Karbovanets respectively. Verified all five decisions. |
| Coverage | Used demo-format save fixtures and selected RNG seeds before the first traveler to exercise all 35 scenarios and 14 directives in the ROM. The ROM generated the evidence and scored each decision. |
| Medical | Verified positive and negative fevers, dry cough orders, citations for skipped mandatory tests and an active clinic hold with a negative result. |
| Radio and queue | File 18 displayed 12.00. The guide reflected the new order, stopped the queue while open and resumed on return. A long inspection incurred the queue fee. |
| Emergency | Varied input timing to encounter a live breach in the normal night schedule. The shutter and emergency locker responses resumed the shift. A timeout replaced officer 0742 with 0743 and preserved the bank. Both successful responses and a failed drill left SRAM unchanged. |
| Progress | Verified a three-night story, demo-format balances, resets, all ten purchases, insufficient funds, cancellation, duplicate ownership and fallback after corrupting the newest bank record in a test save. |
| Display and speed | Inspected 240 by 160 output. The four Day Watch tab changes took 6, 6, 6 and 7 emulated frames from input to the settled panel. The demo took 9 each in the same test. |
| VisualBoyAdvance 1.8.0 | Smoke-tested startup, Night Watch, Misha, tab navigation, a rapid test and stamping a decision. |

## Physical hardware check still open

No physical GBA or flash cartridge was available. The original boot header and SRAM signature remain intact and the build verifies the header checksum. Before a hardware release, check both watches on a GBA with SRAM saving enabled. Confirm text contrast on the handheld screen, L/R response, the noon change, the drill countdown, and bank and item retention after a full power cycle. Use a backup copy of any existing save.
