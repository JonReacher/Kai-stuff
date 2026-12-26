// Visor graphics use CSS pixels, independently of the 3D render resolution.
// The ray, status, tool requirement and tool progress come from the simulation.
function paint(el, markup) {
    if (el._rendered === markup) return;
    el._rendered = markup;
    el.innerHTML = markup;
}
function lockOpacity(p) {
    return Math.min(1, 3.7 * p, 3.7 * (1 - p));
}
class Visor {
    constructor(app) {
        this.app = app;
        for (const name of [
            'job',
            'aim',
            'hint',
            'finder',
            'range',
            'entry',
            'readout',
            'meter',
            'caption',
            'event',
            'kit-caption',
            'photo-frame',
            'shortcuts',
            'lock-cycle',
        ])
            this[name] = $('#' + name);
        this.ring = this.aim.querySelector('circle');
    }
    reset() {
        this.highlight = 0;
        this.track = null;
    }
    locate() {
        this.highlight = this.highlight > 0 ? 0 : 9;
    }
    shortcut(regular, pad) {
        return this.app.input.usingPad ? pad : regular;
    }
    bearing(task) {
        const p = this.app.s.project(task);
        if (!p) {
            this.finder.hidden = true;
            return;
        }
        let [x, y, z, m] = p;
        // A goal directly behind you needs a turn, not a look at the floor.
        if (z < 0 && Math.abs(x) < -z) x = (x < 0 ? 1 : -1) * z;
        const visible = z > 0.01 && Math.abs(x) < 0.86 * z && Math.abs(y) < 0.74 * z;
        const scale = visible ? 1 / z : 1 / Math.max(0.0001, Math.abs(x) / 0.86, Math.abs(y) / 0.74);
        const px = Math.abs(x) + Math.abs(y) < 0.001 && !visible ? 7 : 50 + 50 * x * scale;
        const py = 50 + 50 * y * scale;
        this.finder.hidden = false;
        this.finder.style.left = px.toFixed(2) + '%';
        this.finder.style.top = py.toFixed(2) + '%';
        this.finder.classList.toggle('off', !visible);
        if (!visible)
            this.finder.style.setProperty('--turn', Math.atan2(y * innerHeight, x * innerWidth) + 'rad');
        const label = m.toFixed(1) + ' m';
        if (this.range.textContent !== label) this.range.textContent = label;
    }
    prompt() {
        const { s, input } = this.app,
            t = s.target;
        let button = this.shortcut('Click', 'RT'),
            command = '',
            detail = '';
        if (input.touch) button = 'Use';
        if (s.driving || s.tuning >= 0) return null;
        const crew = this.app.game.visit();
        if (crew) return [button, crew === 2 ? 'Crew photograph' : 'Wave', 'LARK 07'];
        if (s.boarding) {
            if (s.boarding < 0) return ['', 'Pip · Parked', 'Wait for LARK 07'];
            return s.boarding === 1 ? ['', 'Move closer', 'PIP 02'] : [button, 'Board rover', 'PIP 02'];
        }
        if (s.receiver >= 0)
            return [
                button,
                s.contacts & (1 << s.receiver) ? 'Play tape' : 'Tune receiver',
                siteNames[s.receiver],
            ];
        const print = this.app.game.inspect();
        if (print)
            return print === 1
                ? [button, 'View photograph', 'Locker B / 16']
                : [button, 'Play recording', 'Mare / 94'];
        if (s.specimen >= 0) {
            if (s.tool !== 1)
                return [
                    input.touch ? 'Use' : this.shortcut('Q', 'X'),
                    'Scanner',
                    surveyName(s) + ' · Optional',
                ];
            const name = catalogue(s)[s.specimen];
            if (s.survey & (1 << s.specimen)) return ['', name, 'Sent'];
            if (s.shown !== 1 || s.raised <= 0.83) return ['', 'Acquiring', name];
            return [button, 'Transmit', name];
        }
        if (s.work >= 0) return ['', 'Working', tools[s.tool]];
        if (s.lever) return ['', 'Pull down', 'Bus isolator'];
        if (s.valve)
            return [
                '',
                s.pressure >= 0.55 && s.pressure <= 0.79 ? 'Release now' : 'Turn wheel',
                Math.floor(s.pressure * 100) + ' kPa',
            ];
        if (t < 0) return null;
        detail = targets[t];
        if (t === 19) detail = s.choice === 1 ? 'H₂O feed' : 'RF coupler';
        if (!s.enabled) {
            if (t === 26) return ['', 'Lock sealed', 'Bring all bays online'];
            if (t === 29) return ['', 'Ground protected', 'Open the cover'];
            if (t === 30) return ['', 'Beacon offline', 'Check ground lug'];
            if (t >= 23 && t <= 25) return ['', 'Hatch locked', 'Check work order'];
            if (t === 15) return ['', 'Filter locked', 'Brush all intakes'];
            if (t === 13) return ['', 'Feed offline', 'Check left panel'];
            if (t === 18) return ['', 'No signal', 'Antenna and bus required'];
            if (t === 11 || t === 12) return ['', 'Module offline', 'Lock the carrier'];
            return null;
        }
        if (s.needed && s.needed !== s.tool) {
            const slot = s.slot(s.needed);
            return [
                input.touch ? 'Use' : this.shortcut(String(slot), 'View'),
                'Equip ' + tools[s.needed],
                detail,
            ];
        }
        if (t >= 32) {
            if (s.arcTarget < 0 || s.raised < 0.85) return ['', 'Acquiring', detail];
            return [button, 'Pulse', detail];
        }
        if (s.needed && (s.shown !== s.needed || s.raised <= 0.85)) return ['', 'Readying', detail];
        if (t !== s.aim) return ['', 'Move closer', detail];
        command = actions[t];
        if (t === 9) {
            command = 'Hold to turn';
            detail = '55–79 kPa';
        }
        if (t === 11 || t === 12) command = 'Choose';
        if (t >= 20 && t <= 22) {
            command = s.screenAim ? 'Next page' : ['STAT', 'NET', 'LOG'][s.key];
        }
        return [button, command, detail];
    }
    draw(dt) {
        const a = this.app,
            { s, settings: p, input } = a;
        this.highlight -= dt;
        const lock = this['lock-cycle'];
        lock.hidden = !s.cycle;
        if (s.cycle) {
            const p = s.cycle;
            lock.style.opacity = lockOpacity(p).toFixed(3);
            const pressure = Math.round(
                101 * Math.min(1, Math.max(0, (s.leaving ? 0.8 - p : p - 0.2) / 0.6))
            );
            paint(
                this.entry,
                '<b>' +
                    icon('case') +
                    'Transfer lock</b><div>' +
                    (s.leaving ? 'Depressurizing' : 'Pressurizing') +
                    ' &nbsp; / &nbsp; ' +
                    String(pressure).padStart(3, '0') +
                    ' kPa</div><i style="--phase:' +
                    p * 100 +
                    '%"></i>'
            );
            if (lockOpacity(p) === 1) return;
        }
        const guide = p.assist > 0,
            kit = s.caseOpen || s.lift > 0.05;
        const view = !a.photo && !kit,
            visible = view && guide;
        const touch = input.touch;
        if (touch) input.layout();
        const tuning = s.tuning >= 0,
            expedition = s.outside && s.rangeOpen && (s.departed || s.flight >= 43 || tuning);
        const locate =
            view && !tuning && (p.assist === 2 || this.highlight > 0 || s.tool === 1 || (s.driving && guide));
        let job = nextJob(s);
        if (this.track != null) {
            if (!s.outside || s.driving || s.tuning >= 0 || siteDistance(s, this.track) < 3)
                this.track = null;
            else
                job = {
                    title: siteNames[this.track],
                    target: driveTarget(this.track),
                    text: 'Bearing set. Take Pip or follow the marker on foot.',
                };
        }
        if (locate && job.target >= 0 && job.target !== s.aim && !s.boarding && s.receiver < 0)
            this.bearing(job.target);
        else this.finder.hidden = true;
        this.job.hidden = !(visible || locate || tuning);
        this.job.classList.toggle('aligning', tuning);
        if (!this.job.hidden) {
            const label = tuning
                ? siteNames[s.tuning]
                : s.driving
                  ? 'Survey rover'
                  : expedition
                    ? 'Survey range'
                    : s.outside
                      ? 'Landing pad 07'
                      : stationName(s.bay, s.choice);
            const segments = (expedition ? [0, 1, 2] : [0, 1, 2, 3])
                .map(
                    (i) =>
                        '<i class="' +
                        (expedition
                            ? s.contacts & (1 << i)
                                ? 'ok'
                                : s.destination === i
                                  ? 'here'
                                  : ''
                            : s.outside
                              ? (i === 3 ? s.flight >= 34 : s.done(28 + i))
                                  ? 'ok'
                                  : 'here'
                              : s.stage > i
                                ? 'ok'
                                : s.bay === i
                                  ? 'here'
                                  : '') +
                        '"></i>'
                )
                .join('');
            const next = job.title + (job.reading ? ' <span>' + job.reading + '</span>' : '');
            const locator = this.highlight > 0 || tuning ? '<p>' + job.text + '</p>' : '';
            paint(
                this.job,
                '<div class="bay"><b>' +
                    (s.driving ? 'PIP 02' : s.outside ? 'EVA' : two(s.bay + 1)) +
                    '</b>' +
                    label +
                    '</div><div class="segments">' +
                    segments +
                    '</div><div class="todo">' +
                    next +
                    '</div>' +
                    locator
            );
        }
        this.readout.hidden = !visible;
        if (visible) {
            paint(
                this.readout,
                (s.torch ? icon('lamp') : '') +
                    (s.crouch ? '<small>Crouched</small>' : '') +
                    (s.tool
                        ? '<span>' +
                          key(this.shortcut(two(s.slot(s.tool)), 'LB RB')) +
                          tools[s.tool] +
                          '</span>'
                        : '')
            );
        }
        this.meter.hidden = !p.meter;
        if (p.meter)
            paint(
                this.meter,
                qualityNames[a.actual] + '   ' + a.rh + 'p   ' + (a.fps ? a.fps.toFixed(1) : '—') + ' FPS'
            );
        this.aim.hidden = !view || !p.reticle || tuning || !!s.driving;
        const on = s.aim >= 0 || s.arcTarget >= 0 || s.boarding === 2 || s.receiver >= 0 || s.specimen >= 0;
        this.aim.classList.toggle('hot', on);
        const progress = s.work >= 0 ? s.tasks[s.work] : s.valve ? s.pressure : s.lever ? s.tasks[10] : 0;
        this.ring.style.strokeDashoffset = String(120 * (1 - progress));
        this.ring.style.opacity = progress ? '1' : '0';
        const prompt = visible ? this.prompt() : null;
        this.hint.hidden = !prompt;
        if (prompt) {
            const [b, action, detail] = prompt;
            paint(this.hint, (b ? key(b) : '') + '<span>' + action + '</span><small>' + detail + '</small>');
        }
        const cues = a.sound.caption();
        this.caption.classList.toggle('over-kit', kit);
        this.caption.hidden = !cues || a.photo;
        if (cues && !a.photo) paint(this.caption, '<span>' + icon('radio') + cues[0] + '</span>' + cues[1]);
        const ev = a.log.event;
        this.event.hidden = !ev || !view;
        if (ev && view)
            paint(this.event, icon('check') + '<div>' + ev.text + '<small>' + ev.detail + '</small></div>');
        this['kit-caption'].hidden = s.lift < 0.94 || a.photo;
        if (kit) {
            const help = touch
                ? 'Tap a tool to equip'
                : input.usingPad
                  ? 'A   Equip     X   Move     B   Back'
                  : 'Click   Equip      Right click   Move      Tab   Close';
            const tool = s.slots[s.cursor];
            const text =
                s.outside && tool === 5
                    ? 'Use the driver on the PH2 screw to open the beacon cover.'
                    : s.outside && tool === 6
                      ? 'Seat the wrench on the exposed lug and tighten the ground connection.'
                      : usage[tool];
            paint(this['kit-caption'], '<b>' + text + '</b><span>' + help + '</span>');
        }
        this['photo-frame'].hidden = !a.photo;
        if (a.photo)
            paint(
                this['photo-frame'],
                '<i></i><div>' +
                    icon('photo') +
                    '<b>' +
                    (1 + a.zoom * 0.65).toFixed(2) +
                    '×</b> ' +
                    (touch
                        ? ''
                        : key(this.shortcut('Wheel', 'LB RB')) +
                          ' Zoom ' +
                          key(this.shortcut('Click', 'RT')) +
                          ' Capture ' +
                          key(this.shortcut('P', 'B')) +
                          ' Exit') +
                    '</div>'
            );
        this.shortcuts.hidden = !(visible || tuning) || (touch && !tuning);
        if (!this.shortcuts.hidden) {
            let rows = input.usingPad
                ? [
                      ['View', 'Case'],
                      ['X', 'Scan'],
                      ['↑', 'Order'],
                  ]
                : [
                      ['Tab', 'Case'],
                      ['Q', 'Scan'],
                      ['J', 'Order'],
                  ];
            if (!input.usingPad && innerWidth >= 800) rows.push(['H', 'Hint']);
            if (expedition) rows[2][1] = 'Map';
            if (s.driving) {
                const action = Math.abs(s.speed) < 0.36 ? 'Step out' : 'Brake';
                rows = input.usingPad
                    ? [
                          ['LS', 'Drive'],
                          ['RT', action],
                          ['X', 'Route'],
                          ['↑', 'Map'],
                      ]
                    : [
                          ['WASD', 'Drive'],
                          ['E', action],
                          ['Q', 'Route'],
                          ['J', 'Map'],
                      ];
            }
            if (s.complete) rows.push(input.usingPad ? ['↓', 'Camera'] : ['P', 'Camera']);
            if (tuning)
                rows = touch
                    ? [
                          ['Drag', 'Tune'],
                          ['Use', 'Exit'],
                      ]
                    : input.usingPad
                      ? [
                            ['LS', 'Align'],
                            ['LT', 'Fine'],
                            ['B', 'Exit'],
                        ]
                      : [
                            ['WASD', 'Align'],
                            ['Z', 'Fine'],
                            ['E', 'Exit'],
                        ];
            this.shortcuts.classList.toggle('road', tuning || !!s.driving);
            paint(this.shortcuts, rows.map(([k, v]) => '<span>' + key(k) + v + '</span>').join(''));
        }
    }
}
