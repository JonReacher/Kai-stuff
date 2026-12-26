// Progress is read from the native interlocks. Completing tasks in a
// different order updates the same checklist, radio and aiming cues.
const rooms = ['Service dock', 'Air plant', 'Operations', 'Expansion'];
const areas = ['Service dock', 'Air plant', 'Operations', 'Glasshouse', 'Observatory', 'Surface'];
const tools = ['Hands', 'Scanner', 'Vacuum', 'Brush', 'ARC-9', 'PH2 driver', '19 mm wrench'];
const usage = [
    'Switches, seals and handles work even with a tool in hand.',
    'Read live bay instruments. Follow the bearing mark to the next service point.',
    'Aim at a patch of dust on the deck. Tap once and keep the nozzle on it.',
    'Brush each intake grille at close range. Open shutter B with the driver first.',
    'Point the twin probes at a faulty display. When a code appears, pulse once.',
    'Seat the cross tip in the captive screw on intake B. Let the shutter retract.',
    'Fit the ring over the leaking return union. Wait for the seal lamp to change.',
];
const targets = [
    'Lunar dust',
    'Lunar dust',
    'Lunar dust',
    'Auxiliary · 6 A',
    'Bus · 10 A',
    'HVAC · 14 A',
    'Intake A',
    'Intake B',
    'Intake C',
    'O₂ manifold',
    'Bus isolator',
    'Glasshouse',
    'Observatory',
    'Module power',
    'Intake B · Cover',
    'Filter B',
    'P2 return',
    'LAN connector',
    'Carrier selector',
    'Module feed',
    'Dock terminal',
    'Air terminal',
    'Ops terminal',
    'Air plant hatch',
    'Operations hatch',
    'Expansion hatch',
    'Surface lock',
    'Dock lock',
    'Beacon cover',
    'Ground lug',
    'Approach lights',
];
targets[32] = 'Terminal E40';
targets[33] = 'Router E42';
targets[34] = 'Antenna E43';
const actions = [
    'Vacuum',
    'Vacuum',
    'Vacuum',
    'Switch',
    'Switch',
    'Switch',
    'Brush',
    'Brush',
    'Brush',
    'Turn',
    'Pull',
    'Select',
    'Select',
    'Start',
    'Release',
    'Change',
    'Tighten',
    'Connect',
    'Tune',
    'Engage',
    'Read',
    'Read',
    'Read',
    'Open',
    'Open',
    'Open',
    'Go outside',
    'Enter dock',
    'Release',
    'Tighten',
    'Transmit',
];
const stationName = (r, choice = 0) => (r === 3 && choice ? areas[2 + choice] : rooms[r]);
const two = (x) => String(x).padStart(2, '0');
const freq = (channel) => (141.2 + channel * 0.6).toFixed(1);
const specimens = [
    ['Sweet basil', 'Chives', 'Strawberry · Seascape', 'Strawberry · Tristar', 'Spearmint', 'Calendula'],
    ['', 'Cygnus', 'Ursa Major', 'Orion', 'Cassiopeia', 'Lyra'],
];
const catalogue = (s) => specimens[s.choice - 1] || [];
const surveyName = (s) => (s.choice === 1 ? 'Seed list' : 'Sky survey');
const listCount = (s) => catalogue(s).filter((n, i) => n && s.survey & (1 << i)).length;
const surveyTotal = (s) => (s.choice === 1 ? 6 : 5);
const surveyCount = (s) => listCount(s) + ' / ' + surveyTotal(s);
const surveyHint = (s) =>
    'Optional · Raise the scanner and click each ' +
    (s.choice === 1 ? 'growing bed' : 'star chart') +
    ' to send a reading to Earth.';
const siteNames = ['Bright Rim', 'Split Peak', 'Keel Basin', 'Service dock'];
const terrainMarks = [
    [102, -57],
    [-7, -133],
    [-103, -28],
    [1.75, -0.54],
];
const fieldCount = (s) => [0, 1, 2].filter((i) => s.contacts & (1 << i)).length;
const driveTarget = (i) => (i === 3 ? 27 : 43 + i);
const alignHint = [
    'Move the amber cross into the white ring. Hold it there to lock.',
    'The two controls run along opposite diagonals. Bring the amber cross to the center.',
    'Left and right rotate the arm. Up and down change the radius. Match the white ring.',
];
const siteDistance = (s, i) => Math.hypot(s.x - terrainMarks[i][0], s.z - terrainMarks[i][1]);
// Recent survey traverse, in metres from the station. Keep the record small
// even for multi-hour drives. A recall is a discontinuity, never a line
// straight across the basin.
const maxTrail = 640;
function readTrail(points) {
    if (!Array.isArray(points)) return [];
    return points
        .slice(-maxTrail)
        .filter(
            (p) =>
                Array.isArray(p) &&
                p.length === 2 &&
                p.every(Number.isInteger) &&
                Math.abs(p[0]) <= 133 &&
                p[1] >= -149 &&
                p[1] <= 87
        );
}
function surfaceJob(s) {
    const i = s.destination;
    const where = siteNames[i],
        goal = driveTarget(i);
    const reading = 'Tapes · ' + fieldCount(s) + ' / 3';
    if (s.tuning >= 0) return { target: -1, title: 'Align the receiver', text: alignHint[s.tuning] };
    if (s.driving)
        return {
            target: goal,
            title: where,
            reading: Math.round(siteDistance(s, i)) + ' m',
            text:
                'Drive with the movement controls. Stop beside ' +
                (i === 3 ? 'the lock' : 'the receiver') +
                ' and step out to operate it.',
        };
    if (s.contacts === 7 && !s.portrait && siteDistance(s, 3) < 42)
        return {
            target: 46,
            title: 'Meet the new crew',
            reading: 'Optional',
            text: 'Look for the astronaut by LARK 07. Take a picture together, just like Lin did.',
        };
    if (s.contacts === 7 && s.portrait && siteDistance(s, 3) < 42)
        return {
            target: 27,
            title: 'Handover complete',
            reading: 'Free roam',
            text: 'Take the lock back to the dock, or stay out as long as you like. Your picture fits on locker B / 16.',
        };
    if (s.departed && s.destination === 3 && siteDistance(s, 3) < 21)
        return {
            target: 27,
            title: s.contacts === 7 ? 'Archive complete' : 'Return to the dock',
            reading,
            text: 'The transfer lock is on the front wall.',
        };
    for (let k = 0; k < 3; k++) {
        if (siteDistance(s, k) < 15 && !(s.contacts & (1 << k)))
            return {
                target: 43 + k,
                title: 'Tune ' + siteNames[k],
                reading,
                text: 'Follow the marker to the receiver. Step around to the screen and use the panel.',
            };
    }
    if (!s.departed)
        return {
            target: 42,
            title: 'Take Pip for a drive',
            reading: 'Optional',
            text: 'The little orange rover is parked beside the relay. Board from either side. You can also return to the dock.',
        };
    return {
        target: 42,
        title: 'Return to Pip',
        reading,
        text: 'Board the rover to continue. Choose a destination on the survey map.',
    };
}
const count3 = (s, id) => Number(s.done(id)) + Number(s.done(id + 1)) + Number(s.done(id + 2));
const firstLeft = (s, id) => (s.done(id) ? (s.done(id + 1) ? id + 2 : id + 1) : id);

// Each row is [complete, label, reading, locator target, field note].
function work(s, bay) {
    const d = (i) => s.done(i),
        f = (i) => !!s.fixed[i],
        deck = count3(s, 0),
        grilles = count3(s, 6);
    if (bay === 4)
        return [
            [
                !!s.outside || d(28),
                'Cycle the transfer lock',
                'EVA',
                26,
                'Optional call from Lin. Walk back through the open hatches to the service dock. The transfer lock is on the far wall.',
            ],
            [
                d(28),
                'Open the beacon cover',
                'PH2',
                28,
                'Follow the cable to the panel in front of the landing pad. Back out the screw on the left.',
            ],
            [
                d(29),
                'Secure the ground lug',
                '19 mm',
                29,
                'Wait for the striped cover to lift. Fit the wrench to the exposed hex nut.',
            ],
            [
                d(30),
                'Light the approach',
                'TX',
                30,
                'Push TX on the right. Look up over the panel to spot the crew.',
            ],
            [
                s.flight >= 34,
                'Welcome the next shift',
                'LARK 07',
                35,
                'Look for the descent over the amber lights. You can move freely and take photographs.',
            ],
        ];
    const rows =
        bay === 0
            ? [
                  [
                      deck === 3,
                      'Vacuum the deck',
                      deck + ' / 3',
                      firstLeft(s, 0),
                      'Look down the center aisle. Tap once on each gray patch and keep it in view.',
                  ],
                  [
                      s.amps === 24,
                      'Set the power bus',
                      s.amps + ' / 24 A',
                      d(3) ? 3 : d(4) ? 5 : 4,
                      'The cabinet is on the left. Add the circuit ratings to get exactly 24 A. Lin left a note on locker B / 17.',
                  ],
                  [
                      f(0),
                      'Restore the terminal',
                      'E40',
                      32,
                      'Use the ARC-9 on the flickering display to the right of the hatch. It works from across the bay.',
                  ],
              ]
            : bay === 1
              ? [
                    [
                        d(14),
                        'Release intake B',
                        'PH2',
                        14,
                        'The middle intake has a cross-head screw. Get close with the driver and tap once.',
                    ],
                    [
                        grilles === 3,
                        'Brush the intakes',
                        grilles + ' / 3',
                        firstLeft(s, 6),
                        'Clear each grille on the left. Step up to the grille and wait for the brush to finish.',
                    ],
                    [
                        d(15),
                        'Change the filter',
                        'B',
                        15,
                        'Pull the low drawer under B after clearing all three grilles. Crouch to reach it.',
                    ],
                    [
                        d(16),
                        'Seal the P2 return',
                        '19 mm',
                        16,
                        'Fit the wrench on the union just beyond the big blue wheel.',
                    ],
                    [
                        d(9),
                        'Set O₂ pressure',
                        Math.floor(s.pressure * 100) + ' kPa',
                        9,
                        'Turn the blue wheel. Release in the green band between 55 and 79 kPa. Tap for small adjustments.',
                    ],
                    [
                        f(1),
                        'Repair the router',
                        'E42',
                        33,
                        'Aim the ARC-9 at the router on the left of the Operations hatch.',
                    ],
                    [
                        d(17),
                        'Seat the LAN plug',
                        'LAN',
                        17,
                        'Push in the loose cable below the router. The NET key at the dock will now give a carrier reference.',
                    ],
                ]
              : bay === 2
                ? [
                      [
                          f(2),
                          'Repair the antenna',
                          'E43',
                          34,
                          'Fire the ARC-9 at the display above the isolator on the right.',
                      ],
                      [
                          d(10),
                          'Pull the isolator',
                          'BUS',
                          10,
                          'Pull the striped handle below the antenna display to bring the bus online.',
                      ],
                      [
                          d(18),
                          'Lock the carrier',
                          freq(s.channel) + ' MHz',
                          18,
                          'Turn the dial by the window. Read NET in the service dock for the reference signal.',
                      ],
                      [
                          !!s.choice,
                          'Choose a module',
                          s.choice ? (s.choice === 1 ? 'BIO' : 'RF') : '04',
                          11,
                          'Use one of the two buttons on the left. The Glasshouse grows food. The Observatory sends sky surveys home. Your choice lasts for the shift.',
                      ],
                  ]
                : [
                      [
                          d(19),
                          s.choice === 1 ? 'Open the water feed' : 'Engage the coupler',
                          s.choice === 1 ? 'H₂O' : 'RF',
                          19,
                          'Pull down the handle immediately to your left as you enter the bay.',
                      ],
                      [
                          d(13),
                          'Start the module',
                          '04',
                          13,
                          'Press the round button below the central console to bring the bay online.',
                      ],
                  ];
    if (bay < 3)
        rows.push([
            d(23 + bay),
            'Release the hatch',
            two(bay + 2),
            23 + bay,
            'When the round button beside the hatch says GO, walk over and press it.',
        ]);
    return rows;
}

function nextJob(s) {
    if (s.complete) {
        if (!s.outside && s.bay === 3 && s.tool === 1 && listCount(s) < surveyTotal(s)) {
            const i = catalogue(s).findIndex((n, i) => n && !(s.survey & (1 << i)));
            return { target: 36 + i, title: surveyName(s), reading: surveyCount(s), text: surveyHint(s) };
        }
        if (s.outside && s.rangeOpen && (s.departed || s.flight >= 43 || s.boarding === 2 || s.tuning >= 0))
            return surfaceJob(s);
        if (s.flight >= 34)
            return s.outside
                ? {
                      target: 27,
                      title: 'Crew landed · Free roam',
                      text: 'The lock on the front of Lunar Relay 09 will take you inside.',
                  }
                : {
                      target: 26,
                      title: 'Station online · Free roam',
                      text: 'Leave through the dock at any time. Check LOG for the reply from Earth.',
                  };
        if (!s.outside)
            return {
                target: 26,
                title: s.bay ? 'Return to the service dock' : 'Cycle the transfer lock',
                reading: 'Optional',
                text: work(s, 4)[0][4],
            };
        if (s.done(30))
            return { target: 35, title: 'Look up over the pad', reading: 'LARK 07', text: work(s, 4)[4][4] };
    }
    if (!s.outside && s.bay < 3 && s.done(23 + s.bay))
        return {
            target: 23 + s.bay,
            title: 'Enter ' + stationName(s.bay + 1, s.choice),
            text: 'Head through the open hatch.',
        };
    const row = work(s, s.outside ? 4 : s.bay).find((w) => !w[0]);
    if (!row) return { target: -1, title: 'Bay online', text: 'Continue to the next bay.' };
    return { target: row[3], title: row[1], text: row[4], reading: row[2] };
}

class ShiftLog {
    constructor(app) {
        this.app = app;
        this.seen = 0;
        this.event = null;
    }
    start(saved) {
        const s = this.app.s;
        this.trail = readTrail(saved?.trail);
        this.seen = saved?.seen || 0;
        this.old = {
            bay: s.bay,
            stage: s.stage,
            tuned: s.done(18),
            complete: s.complete,
            keys: [0, 0, 0],
            outside: s.outside,
            beacon: s.done(30),
            flight: s.flight,
            boundary: 0,
            survey: s.survey,
            driving: s.driving,
            contacts: s.contacts,
            replay: s.replay,
            destination: s.destination,
        };
        this.event = null;
        this.app.sound.reset();
        this.app.sound.heard = Number.isInteger(saved?.heard) ? saved.heard & 65535 : 0;
        if (saved) this.app.sound.restore(saved.radio);
        if (!saved) this.transmit(0, 0.9);
        else if (s.complete && !(this.seen & 64) && !s.outside) this.transmit(6, 1.2);
        if (s.done(30) && s.flight < 52) this.app.sound.approach(s.flight);
    }
    transmit(id, delay = 0) {
        this.seen |= 1 << id;
        this.app.sound.radio(id, delay);
    }
    stamp(text, detail = '', time = 3.8) {
        this.event = { text, detail, time };
    }
    tick(dt) {
        const { s } = this.app;
        const old = this.old;
        if (s.driving || old.driving) {
            const last = this.trail[this.trail.length - 1];
            const x = Math.round(s.roverX),
                z = Math.round(s.roverZ);
            if (!last || Math.hypot(x - last[0], z - last[1]) >= (s.driving ? 2.1 : 1)) {
                this.trail.push([x, z]);
                if (this.trail.length > maxTrail) this.trail.shift();
            }
        }
        if (this.event && (this.event.time -= dt) <= 0) this.event = null;
        if (s.bay !== old.bay) {
            if ((s.bay === 1 || s.bay === 2) && !(this.seen & (1 << s.bay))) this.transmit(s.bay, 1.1);
        }
        if (s.done(18) && !old.tuned) {
            this.transmit(3, 0.86);
            this.stamp('Earth link established', '143.6 MHz');
        }
        if (s.stage > old.stage && !s.complete)
            this.stamp(stationName(s.bay, s.choice) + ' online', 'Hatch ready · Press GO');
        if (s.complete && !old.complete) {
            this.stamp('Shift complete', '04 / 04  ·  All bays online', 6);
            this.transmit(s.choice === 1 ? 4 : 5, 1.45);
            this.transmit(6, 1.6);
        }
        if (s.outside && !old.outside) {
            this.app.sound.load('approach');
            this.stamp('Outer lock clear', 'Surface · Pad 07', 4);
        }
        if (s.done(30) && !old.beacon) {
            this.app.sound.approach(s.flight);
            this.stamp('LARK 07 on approach', 'Lights confirmed', 5);
            this.app.hud.highlight = 5;
        }
        if (s.flight >= 34 && old.flight < 34) {
            this.stamp('Touchdown', 'LARK 07  ·  Crew on site', 7);
            if (!(this.seen & (1 << 9))) this.transmit(9, 0.95);
        }
        if (s.flight >= 43 && s.outside && !(this.seen & (1 << 11))) {
            this.transmit(11, 0.52);
            if (!s.departed) this.stamp('Range clear', 'PIP 02  ·  Available by the dock', 6);
        }
        if (s.driving && !old.driving) {
            this.stamp('PIP 02', 'Survey rover  ·  ' + siteNames[s.destination], 3.1);
            this.app.hud.highlight = 6;
        } else if (s.driving && s.destination !== old.destination)
            this.stamp('New bearing', siteNames[s.destination]);
        if (s.contacts !== old.contacts) {
            const id = [0, 1, 2].find((i) => !(old.contacts & (1 << i)) && s.contacts & (1 << i));
            if (id != null) this.transmit(12 + id, 0.96);
            this.stamp(
                s.contacts === 7 ? 'Archive complete' : 'Recording recovered',
                'Mare  ’94  ·  ' + fieldCount(s) + ' / 3',
                5
            );
            if (s.contacts === 7) this.transmit(15, 1.24);
        }
        if (s.replay !== old.replay && s.replaySite >= 0) this.transmit(12 + s.replaySite, 0.31);
        old.driving = s.driving;
        old.contacts = s.contacts;
        old.replay = s.replay;
        old.destination = s.destination;
        if (s.survey !== old.survey) {
            const full = listCount(s) === surveyTotal(s);
            this.stamp(full ? surveyName(s) + ' sent' : 'Reading received', 'Earth  ·  ' + surveyCount(s));
            if (full) this.transmit(s.choice === 1 ? 7 : 8, 0.81);
            old.survey = s.survey;
        }
        if (s.boundary > 0 && !old.boundary) this.stamp('EVA boundary', 'Stay in radio contact', 3);
        for (let i = 0; i < 3; ++i) {
            if (s.keyTimes[i] > old.keys[i] && s.pages[i] === 2)
                this.transmit(s.complete ? (s.choice === 1 ? 4 : 5) : i, 0.22);
            old.keys[i] = s.keyTimes[i];
        }
        old.bay = s.bay;
        old.stage = s.stage;
        old.tuned = s.done(18);
        old.complete = s.complete;
        old.outside = s.outside;
        old.beacon = s.done(30);
        old.flight = s.flight;
        old.boundary = s.boundary;
    }
}
