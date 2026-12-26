const $ = (selector) => document.querySelector(selector);
const icon = (id, cls = '') =>
    '<svg class="icon ' + cls + '" aria-hidden="true"><use href="#i-' + id + '"/></svg>';
const key = (name) => '<kbd>' + name + '</kbd>';
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

const preferences = {
    quality: 3,
    cap: 0,
    pace: 0,
    fov: 68,
    bob: reducedMotion ? 0 : 0.55,
    interference: reducedMotion ? 0 : 0.34,
    meter: false,
    sensitivity: 1,
    invert: false,
    vibration: true,
    assist: 1,
    reticle: true,
    volume: 0.82,
    voice: 1,
    music: 0.85,
    captions: true,
    mute: false,
    drag: false,
};
const qualityNames = ['Eco', 'Balanced', 'Fine', 'Adaptive'];
const capNames = ['Auto', '360p', '480p', '540p', '720p', '900p', '1080p'];
const groups = [
    [
        [
            'quality',
            'Graphics',
            qualityNames,
            'Adaptive adjusts lighting and scene resolution to target 30 FPS.',
        ],
        [
            'cap',
            'Render limit',
            capNames,
            'Limit the height of the 3D scene. Menus and visor text stay sharp.',
        ],
        [
            'pace',
            'Frame limit',
            ['Display', '60 FPS', '30 FPS'],
            'Limit rendering to save power. Controls and sound still update between frames.',
        ],
        ['display', 'Display', null, 'Switch between a window and fullscreen.'],
        ['fov', 'Field of view', [54, 88, 2, '°'], 'Vertical angle of the helmet camera.'],
        [
            'interference',
            'VHS / CRT',
            [0, 1.5, 0.05, '%'],
            'Tape grain, chromatic bleed, tracking and phosphor persistence.',
        ],
        ['meter', 'Frame meter', null, 'Show the current frame rate, preset and internal resolution.'],
    ],
    [
        ['sensitivity', 'Look speed', [0.25, 2.5, 0.05, '%'], 'Adjust mouse and right stick sensitivity.'],
        ['invert', 'Invert vertical look', null, 'Move the mouse up to look down.'],
        ['bob', 'Head bob', [0, 1, 0.05, '%'], 'Below 30% also reduces lighting dips and turning blur.'],
        [
            'assist',
            'Visor guidance',
            ['Off', 'Context', 'Guided'],
            'Show prompts near equipment. Guided also marks the next service point.',
        ],
        ['reticle', 'Center dot', null, 'A small aiming point and a tool progress ring.'],
        [
            'drag',
            'Drag to look',
            null,
            'Look by dragging on the scene instead of capturing the mouse. You can always use the arrow keys.',
        ],
        ['vibration', 'Controller vibration', null, 'Dual-rumble feedback on supported gamepads.'],
    ],
    [
        ['volume', 'Master volume', [0, 1, 0.05, '%'], 'Set the overall sound level.'],
        ['voice', 'Radio volume', [0, 1, 0.05, '%'], 'Volume of crew notes and transmissions from Earth.'],
        ['music', 'Music volume', [0, 1, 0.05, '%'], 'Volume of the arrival score.'],
        ['captions', 'Radio captions', null, 'Display the words of each transmission.'],
        ['mute', 'Mute all', null, 'Silence every channel.'],
    ],
];

const instructions = [
    ['Walk', 'W A S D', 'Left stick'],
    ['Look', 'Mouse / Arrows', 'Right stick'],
    ['Move faster', 'Shift', 'LS click'],
    ['Toggle crouch', 'C / Ctrl', 'RS click'],
    ['Focus', 'Right mouse / Z', 'LT'],
    ['Operate / Use', 'Click / E', 'RT'],
    ['Open tool case', 'Tab / I', 'View'],
    ['Select tool', '1–6 / Wheel', 'LB / RB'],
    ['Move tool in case', 'Right click', 'X'],
    ['Scanner', 'Q', 'X'],
    ['Stow', 'R', 'B'],
    ['Suit lamp', 'F', 'Y'],
    ['Work order', 'J', 'D-pad ↑'],
    ['Locator', 'H', 'Scanner'],
    ['Camera', 'P', 'D-pad ↓'],
    ['Pause', 'Esc / K', 'Menu'],
];

class Menu {
    constructor(app) {
        this.app = app;
        this.tab = 0;
        this.section = '';
        this.focus = 0;
        this.buttons = [];
        this.controlPad = false;
        document.addEventListener('pointerover', (e) => {
            if (e.pointerType !== 'mouse') return;
            const button = e.target.closest('[data-row]');
            if (button && this.buttons.includes(button)) this.select(this.buttons.indexOf(button), true);
        });
        document.addEventListener('click', (e) => {
            const button = e.target.closest('[data-do]');
            if (!button || button.disabled) return;
            const sign = e.target.closest('[data-sign]')?.dataset.sign;
            this.action(button.dataset.do, sign ? Number(sign) : 1);
        });
        document.addEventListener('focusin', (e) => {
            const i = this.buttons.indexOf(e.target);
            if (i >= 0) this.select(i);
        });
        document.addEventListener('keydown', (e) => {
            if (app.mode === 'play' || (e.ctrlKey && e.code !== 'ControlLeft') || e.metaKey || e.altKey)
                return;
            if (e.code === 'Tab') return;
            if ((e.code === 'Enter' || e.code === 'Space') && e.target.closest('button:not([data-row])'))
                return;
            const cmd = {
                ArrowUp: 'up',
                KeyW: 'up',
                ArrowDown: 'down',
                KeyS: 'down',
                ArrowLeft: 'left',
                KeyA: 'left',
                ArrowRight: 'right',
                KeyD: 'right',
                Enter: 'yes',
                Space: 'yes',
                Escape: 'back',
                KeyQ: 'tabBack',
                KeyE: 'tabNext',
                KeyJ: 'order',
            }[e.code];
            if (cmd && !e.repeat) {
                e.preventDefault();
                this.navigate(cmd);
            }
        });
        document.addEventListener('fullscreenchange', () => this.utilities());
    }
    value(id, options) {
        if (id === 'display') return document.fullscreenElement ? 'Fullscreen' : 'Windowed';
        const val = this.app.settings[id];
        if (!options) return val ? 'On' : 'Off';
        if (typeof options[0] === 'string') return options[val];
        return Math.round(val * (options[3] === '%' ? 100 : 1)) + options[3];
    }
    utilities() {
        const set = (what, image, label) => {
            const b = $('#utilities [data-do="' + what + '"]');
            b.innerHTML = icon(image);
            b.title = label;
            b.setAttribute('aria-label', label);
        };
        const mute = this.app.settings.mute;
        set('sound', mute ? 'mute' : 'sound', mute ? 'Unmute (M)' : 'Mute (M)');
        set(
            'display',
            document.fullscreenElement ? 'shrink' : 'full',
            document.fullscreenElement ? 'Exit fullscreen' : 'Fullscreen'
        );
        if (!document.fullscreenEnabled) $('#utilities [data-do=display]').hidden = true;
        // Keep the current row, keyboard focus and scroll position when a
        // preference changes, including changes made with a global hotkey.
        if (this.section === 'settings' && groups[this.tab]) {
            for (const [id, , options] of groups[this.tab]) {
                const label = $('#panel [data-do="set:' + id + '"] b');
                if (label) label.textContent = this.value(id, options);
            }
        }
    }
    root() {
        const a = this.app,
            pause = a.mode === 'paused',
            loaded = a.hasSave();
        const list = [
            [pause ? 'Resume' : loaded ? 'Continue' : 'Begin shift', 'play', 'begin'],
            ...(pause ? [[a.s.outside && a.s.rangeOpen ? 'Survey map' : 'Work order', 'list', 'order']] : []),
            ['Field manual', 'book', 'manual'],
            ['Settings', 'settings', 'settings'],
            ...(pause
                ? [['Save and end shift', 'exit', 'end']]
                : loaded
                  ? [['New shift', 'plus', 'new']]
                  : []),
        ];
        $('#root').innerHTML = list
            .map(
                ([text, id, cmd]) =>
                    '<button data-row class="nav-row" data-do="' +
                    cmd +
                    '">' +
                    icon(id) +
                    '<span>' +
                    text +
                    '</span>' +
                    icon('arrow', 'go') +
                    '</button>'
            )
            .join('');
        $('#slot-info').textContent = pause ? a.locationName() : loaded ? a.saveLabel() : '';
        this.hints();
        this.signal();
        this.collect('#root', 0);
    }
    signal() {
        const a = this.app;
        const online = a.mode === 'title' ? a.saved?.complete : a.s?.complete;
        $('#footer').classList.toggle('online', !!online);
        $('#signal').textContent = a.saveFailed
            ? 'Saving unavailable'
            : online
              ? 'Station online'
              : a.mode === 'paused'
                ? 'Shift suspended'
                : a.hasSave()
                  ? 'Shift on file'
                  : 'Station standby';
    }
    hints() {
        const pad = this.app.input?.usingPad;
        $('#keys').innerHTML = this.app.input?.touch
            ? ''
            : '<span>' +
              (pad ? key('D-pad') : key('↑') + key('↓')) +
              ' Navigate</span><span>' +
              key(pad ? 'A' : 'Enter') +
              ' Select</span>';
    }
    collect(id, focus) {
        this.buttons = Array.from($(id).querySelectorAll('[data-row]:not(:disabled)'));
        this.select(focus, false);
    }
    select(i, sound = false) {
        if (!this.buttons.length) return;
        const index = (i + this.buttons.length) % this.buttons.length;
        if (this.focus !== index && sound) this.app.sound?.beep();
        this.focus = index;
        this.buttons.forEach((b, j) => b.classList.toggle('active', j === index));
        if (this.section === 'settings') {
            const help = $('#help');
            const action = this.buttons[index].dataset.do;
            if (help) {
                const hint = groups[this.tab].find(([id]) => 'set:' + id === action)?.[3];
                help.textContent =
                    action === 'set:quality' && this.app.budget?.software
                        ? 'Software rendering detected. Enable hardware acceleration in your browser for smoother play.'
                        : hint || '';
            }
        }
        if (this.section === 'order' && this.buttons[index].dataset.do.startsWith('listen:')) {
            const id = Number(this.buttons[index].dataset.do.slice(7));
            $('#transcript').textContent = messages[id]
                .slice(1)
                .map((line) => line[1])
                .join(' ');
            $('#speaker').textContent = 'Lin  /  ' + radioLabel(id);
        }
    }
    navigate(cmd) {
        const a = this.app;
        if (!a.game || a.mode === 'play') return;
        const button = this.buttons[this.focus];
        if (cmd === 'back' || (cmd === 'order' && this.section === 'order')) {
            if (this.section) this.action('back');
            else if (a.mode === 'paused') a.resume();
            return;
        }
        if (cmd === 'order' && a.mode === 'paused') this.action('order');
        if (['new', 'print', 'locker', 'import'].includes(this.section)) {
            if (cmd === 'left') cmd = 'up';
            if (cmd === 'right') cmd = 'down';
        }
        if (cmd === 'up' || cmd === 'down') {
            if (this.section && !this.buttons.length) {
                const sheet = $('.paper');
                if (sheet)
                    sheet.scrollBy(0, (cmd === 'up' ? -1 : 1) * Math.max(42, sheet.clientHeight * 0.38));
                return;
            }
            this.select(this.focus + (cmd === 'up' ? -1 : 1), true);
            this.buttons[this.focus]?.scrollIntoView({ block: 'nearest' });
        }
        if (cmd === 'yes' && button) this.action(button.dataset.do);
        if (!this.section) return;
        if (
            (cmd === 'left' || cmd === 'right') &&
            this.section === 'settings' &&
            button?.dataset.do.startsWith('set:')
        )
            this.action(button.dataset.do, cmd === 'left' ? -1 : 1);
        else if (cmd === 'left' || cmd === 'right' || cmd === 'tabBack' || cmd === 'tabNext') {
            const n = $('#tabs')?.children?.length || 0;
            if (n)
                this.action('tab:' + ((this.tab + (cmd === 'left' || cmd === 'tabBack' ? -1 : 1) + n) % n));
        }
    }
    action(cmd, sign = 1) {
        const a = this.app;
        a.sound?.unlock();
        if (cmd === 'display' || cmd === 'set:display') return a.fullscreen();
        if (cmd === 'sound') return a.mute();
        if (!a.game || a.mode === 'play') return;
        a.sound.beep(cmd.startsWith('set:') ? 0 : 5);
        if (cmd === 'begin') return a.mode === 'paused' ? a.resume() : a.begin(a.hasSave());
        if (cmd === 'replace') return a.begin(false);
        if (cmd === 'end') return a.end();
        if (cmd === 'back') return this.close();
        if (cmd === 'return') return a.resume();
        if (cmd === 'export') return a.download();
        if (cmd === 'backup') return a.files.export();
        if (cmd === 'restore') return a.files.choose();
        if (cmd === 'accept') return a.files.accept();
        if (cmd === 'decline') {
            a.files.previewing = null;
            this.section = 'settings';
            this.tab = 3;
            this.content();
            return;
        }
        if (cmd === 'pin') return a.attached ? a.unpin() : a.pinPhoto();
        if (cmd === 'remove') return a.unpin();
        if (cmd.startsWith('route:')) {
            const site = Number(cmd.slice(6));
            a.game.route(site);
            a.s.update();
            a.hud.track = site;
            a.hud.highlight = 10;
            a.save();
            a.resume();
            return;
        }
        if (cmd.startsWith('play:')) {
            const id = 12 + Number(cmd.slice(5));
            if (a.sound.heard & (1 << id)) a.sound.replay(id);
            else a.log.transmit(id, 0.25);
            a.resume();
            return;
        }
        if (cmd.startsWith('listen:')) {
            a.sound.replay(Number(cmd.slice(7)));
            a.resume();
            return;
        }
        if (cmd === 'recover') {
            if (a.photo) a.camera(false);
            a.game.recover();
            a.s.update();
            a.hud.reset();
            a.save();
            a.resume();
            a.transition();
            a.notify('Back at the relay. Pip is parked by the lock.');
            return;
        }
        if (cmd === 'camera') {
            a.resume();
            a.camera(true);
            return;
        }
        if (cmd.startsWith('tab:')) {
            this.tab = Number(cmd.slice(4));
            this.content();
            return;
        }
        if (cmd.startsWith('set:')) {
            const id = cmd.slice(4),
                options = groups[this.tab].find((v) => v[0] === id)?.[2];
            const v = a.settings[id];
            if (!options) a.settings[id] = !v;
            else if (typeof options[0] === 'string')
                a.settings[id] = (v + options.length + sign) % options.length;
            else {
                const [min, max, step] = options;
                a.settings[id] = Math.round(Math.min(max, Math.max(min, v + sign * step)) * 100) / 100;
            }
            if (id === 'volume' && a.settings.volume > 0) a.settings.mute = false;
            this.select(this.buttons.findIndex((button) => button.dataset.do === cmd));
            a.apply();
            return;
        }
        if (cmd === 'reset') {
            for (const [id] of groups[this.tab]) if (id !== 'display') a.settings[id] = preferences[id];
            a.apply();
            this.content();
            return;
        }
        this.open(cmd);
    }
    close() {
        if (this.section === 'import') return this.action('decline');
        const direct = this.direct;
        this.hide();
        if (direct && this.app.mode === 'paused') this.app.resume();
        else this.root();
    }
    hide() {
        $('#panel').hidden = true;
        document.body.classList.remove('panel');
        $('#panel').innerHTML = '';
        this.section = '';
        this.direct = false;
    }
    open(section, direct = false) {
        this.section = section;
        this.direct = direct;
        const s = this.app.s;
        this.tab =
            section === 'order' ? (s.outside && s.rangeOpen ? 5 : s.complete && s.bay !== 3 ? 4 : s.bay) : 0;
        this.controlPad = !!this.app.input.usingPad;
        document.body.classList.add('panel');
        $('#panel').hidden = false;
        this.content();
    }
    content(focus = 0) {
        const a = this.app;
        let title = '',
            tabs = [],
            html = '',
            foot = '',
            sub = 'Lunar Relay 09';
        const back =
            '<button class="back" data-do="back">' +
            icon('back') +
            (this.direct ? 'Resume' : 'Back') +
            '</button>';
        if (this.section === 'settings') {
            title = 'Settings';
            tabs = ['Display', 'Suit', 'Audio', 'Saves'];
            if (this.tab === 3) {
                html =
                    '<div class="brief"><h3>' +
                    (a.hasSave() ? a.saveLabel() : 'No shift on file') +
                    '</h3>' +
                    '<p>Earthshift saves in this browser. Keep a backup before moving the game, clearing browser storage or starting another shift.</p>' +
                    '<h4>Take your work with you</h4><p>A backup includes your progress and any photograph pinned in the dock. You can load a browser backup (.json) or your original Windows save (relay09.dat). This device keeps its settings.</p></div>' +
                    '<div class="choices"><button data-row data-do="backup" ' +
                    (a.hasSave() ? '' : 'disabled') +
                    '>' +
                    icon('save') +
                    ' Save a copy</button>' +
                    '<button data-row data-do="restore">' +
                    icon('case') +
                    ' Load file…</button></div>';
                foot =
                    '<span class="quiet">' + (a.saveFailed ? 'Session only' : 'Stored locally') + '</span>';
            } else {
                html =
                    '<div class="options">' +
                    groups[this.tab]
                        .map(([id, label, options]) => {
                            const text = this.value(id, options);
                            return (
                                '<button class="option" data-do="set:' +
                                id +
                                '" data-row ' +
                                (id === 'display' && !document.fullscreenEnabled ? 'disabled' : '') +
                                '>' +
                                '<span>' +
                                label +
                                '</span><div data-sign="-1">' +
                                icon('prev') +
                                '</div><b>' +
                                text +
                                '</b><div data-sign="1">' +
                                icon('next') +
                                '</div></button>'
                            );
                        })
                        .join('') +
                    '</div><div id="help"></div>';
                foot = '<button data-do="reset" class="link">Reset tab</button>';
            }
        } else if (this.section === 'import') {
            const item = a.files.previewing;
            title = 'Load this shift?';
            sub = item.origin + ' save  /  ' + item.bay;
            html =
                '<p class="question">' +
                (a.hasSave() ? 'This will replace your current shift. ' : 'Your shift will continue here. ') +
                (item.print
                    ? 'The included photograph will go on locker B / 16.'
                    : 'Your locker stays as it is.') +
                '</p>' +
                '<div class="choices"><button data-row data-do="decline">Cancel</button>' +
                '<button data-row data-do="accept">Load and play</button></div>';
        } else if (this.section === 'manual') {
            title = 'Field manual';
            tabs = ['Shift', 'Controls', 'Gamepad', 'Tools', 'Surface'];
            const touch = a.input.touch;
            const first = touch
                ? 'Drag on the window to look down at the dust. Tap the hand to equip the vacuum. Tap again and keep the patch in view.'
                : this.controlPad
                  ? 'Open the case with View, highlight the vacuum and press A. Aim at the dust on the deck and tap RT. Keep it in view until the tool stops.'
                  : 'Open your case with ' +
                    key('Tab') +
                    ' or press ' +
                    key('2') +
                    ' to equip the vacuum. Aim at the dust on the deck and click once. Keep it in view until the tool stops.';
            const directions = touch
                ? 'Use the stick on the left to walk. Tap the scanner to find the next job or the list to read your work order.'
                : this.controlPad
                  ? 'Press X for scanner guidance. D-pad ↑ opens your work order. Change tabs with the bumpers.'
                  : key('E') +
                    ' selects a missing tool. Press again to use it. Try ' +
                    key('H') +
                    ' for directions or ' +
                    key('J') +
                    ' for your work order.';
            if (touch || matchMedia('(any-pointer:coarse)').matches) tabs.push('Touch');
            if (!this.tab)
                html =
                    '<div class="brief">' +
                    '<h3>Bring Lunar Relay 09 back online.</h3><p>The last crew left the station on standby. Restore power and air, then open a channel to Earth. You decide what to build in the final bay.</p>' +
                    '<h4>First job</h4><p>' +
                    first +
                    '</p>' +
                    '<h4>On the job</h4><p>Step close until your glove reaches out. ' +
                    directions +
                    ' Each terminal has STAT, NET and LOG keys.</p>' +
                    '<p class="quiet">Take your time. The shift saves locally as you work.</p></div>';
            else if (this.tab < 3) {
                const p = this.tab === 2;
                html =
                    '<div class="controls">' +
                    instructions
                        .map((row) => '<div><span>' + row[0] + '</span><b>' + row[p ? 2 : 1] + '</b></div>')
                        .join('') +
                    '</div><p class="fine">' +
                    (p
                        ? 'Hold the right trigger and move the right stick to drag the wheel or isolator.'
                        : 'Hold and drag the valve horizontally or the isolator down. Press M to mute, F2 for graphics and F3 for frame rate.') +
                    '</p>';
            } else if (this.tab === 3)
                html =
                    '<div class="tools">' +
                    usage
                        .map((note, i) => '<div><b>' + tools[i] + '</b><span>' + note + '</span></div>')
                        .join('') +
                    '</div>';
            else if (this.tab === 5)
                html =
                    '<div class="touch-guide">' +
                    [
                        [
                            'use',
                            'Use',
                            'Center the dot on a part. Tap to select the right tool, then tap again to work. Hold to turn the pressure wheel.',
                        ],
                        [
                            'case',
                            'Tool case',
                            'Tap a slot to equip a tool. Tap the case button again to close it.',
                        ],
                        ['target', 'Focus', 'Hold to read instruments. Drag on the scene to look around.'],
                        ['low', 'Crouch', 'Lower yourself to reach a drawer or inspect a fitting.'],
                        [
                            'scan',
                            'Scanner',
                            'Shows the direction to your next job. In Pip, this changes the destination.',
                        ],
                        [
                            'list',
                            'Work order',
                            'Tap the tabs to see repairs, play a message or check your survey map.',
                        ],
                        [
                            'photo',
                            'Camera',
                            'Use + and − for zoom. Tap the shutter and save your picture or pin it in the dock.',
                        ],
                    ]
                        .map(
                            ([mark, label, hint]) =>
                                '<div>' + icon(mark) + '<p><b>' + label + '</b> ' + hint + '</p></div>'
                        )
                        .join('') +
                    '</div>';
            else
                html =
                    '<div class="brief">' +
                    '<h3>Beyond the transfer lock</h3><p>After commissioning Bay 04, listen to the radio and return to the service dock. The outer lock is on the far wall. Once the landing pad clears, you can explore the hills.</p>' +
                    '<h4>Pip · Survey rover</h4><p>Board from either side. ' +
                    (touch
                        ? 'Drive with the left stick. Tap the hand to brake, then tap again to step out. The target centers the view. Tap the scanner to change course. Use the map to return to the lock.'
                        : 'Drive with ' +
                          key('WASD') +
                          ' or the left stick. ' +
                          key('E') +
                          ' or RT brakes, then steps out when stopped. ' +
                          key('C') +
                          ' centers the view. Cycle destinations with ' +
                          key('Q') +
                          ' or X. The map (' +
                          key('J') +
                          ' or D-pad ↑) can recall you and Pip to the lock.') +
                    '</p>' +
                    '<h4>Field receivers</h4><p>Face the scope and use it. Move the amber cross into the white ring and hold it there. Try each axis separately. ' +
                    (touch
                        ? 'Drag on the screen or use the stick to adjust the dials.'
                        : key('Z') + ' or LT slows the dials.') +
                    '</p></div>';
            foot = '<span class="quiet">LRS  /  Maintenance division</span>';
        } else if (this.section === 'order') {
            title = 'Work order';
            sub = a.locationName();
            tabs = rooms.map((n, i) => two(i + 1) + ' · ' + stationName(i, a.s.choice));
            const s = a.s;
            if (s.complete) tabs.push('EVA');
            if (s.outside && s.rangeOpen) tabs.push('Map');
            const archive = tabs.length;
            if (a.sound.heard) tabs.push('Radio');
            const logs = this.tab === archive && a.sound.heard;
            const available = this.tab === 0 || this.tab === 4 || s.done(22 + this.tab);
            if (logs) {
                title = 'Radio log';
                const cuts = recordingNames
                    .map((_, id) => id)
                    .filter((id) => a.sound.heard & (1 << id))
                    .reverse();
                html =
                    '<div class="archive"><div class="tracks">' +
                    cuts
                        .map(
                            (id) =>
                                '<button data-row data-do="listen:' +
                                id +
                                '">' +
                                icon('play') +
                                recordingNames[id] +
                                '<small>0:' +
                                two(Math.ceil(messages[id][0])) +
                                '</small></button>'
                        )
                        .join('') +
                    '</div><div class="transmission">' +
                    icon('radio') +
                    '<b id="speaker"></b><p id="transcript"></p></div></div>';
            } else if (this.tab === 5) {
                title = 'Survey map';
                html = chartMenu(s);
            } else if (available) {
                const rows = work(s, this.tab);
                if (this.tab === 3 && s.complete)
                    rows.push([
                        listCount(s) === surveyTotal(s),
                        surveyName(s) + ' · Optional',
                        surveyCount(s),
                        -1,
                        surveyHint(s),
                    ]);
                const current = rows.find((w) => !w[0]);
                html =
                    '<ul class="tasks">' +
                    rows
                        .map(
                            (row) =>
                                '<li class="' +
                                (row[0] ? 'ok' : row === current ? 'next' : '') +
                                '"><i>' +
                                (row[0] ? icon('check') : '') +
                                '</i>' +
                                row[1] +
                                '<b>' +
                                row[2] +
                                '</b></li>'
                        )
                        .join('') +
                    '</ul>' +
                    '<div class="note">' +
                    icon(current ? 'scan' : 'check') +
                    '<span>' +
                    (current
                        ? current[4]
                        : this.tab === 4
                          ? 'The new crew has landed. You can keep exploring both the relay and the surface.'
                          : s.complete
                            ? 'All bays online. Check LOG for a message from Earth.'
                            : 'The bay is online. The next hatch is open.') +
                    '</span></div>';
            } else
                html =
                    '<div class="note">' +
                    icon('radio') +
                    '<span>Waiting for a link. Release the hatch in ' +
                    stationName(this.tab - 1, s.choice) +
                    ' first.</span></div>';
            foot = logs
                ? '<span class="quiet">Select a message to replay it</span>'
                : this.tab === 5
                  ? '<span class="quiet">Mare  ’94  /  ' + fieldCount(s) + ' of 03 tapes</span>'
                  : '<span class="quiet">Local record  /  ' + two(s.stage) + ' of 04 online</span>';
        } else if (this.section === 'new') {
            title = 'Start a new shift?';
            html =
                '<p class="question">Your saved shift at ' +
                a.saveLabel() +
                ' will be replaced. Your settings will stay the same.</p>' +
                '<div class="choices"><button data-do="back" data-row>Keep save</button><button data-do="replace" data-row>Begin new shift</button></div>';
        } else if (this.section === 'print') {
            title = a.group ? 'Crew photograph' : 'Field photograph';
            const pin = a.attached ? 'Unpin' : a.pin ? 'Replace on B / 16' : 'Pin in dock';
            const caption = a.attached
                ? ''
                : '<label class="inscription">' +
                  icon('pencil') +
                  '<input id="pen" placeholder="Write on the border…" aria-label="Write on the photo border" maxlength="48" autocomplete="off" spellcheck="false"></label>';
            html =
                '<div id="print"></div>' +
                caption +
                '<div class="choices"><button data-do="export" data-row>' +
                icon('save') +
                ' Save PNG</button><button data-do="pin" data-row>' +
                pin +
                '</button><button data-do="return" data-row>' +
                (a.group ? 'Back to pad' : 'Back to camera') +
                '</button></div>';
            sub = a.group ? 'LARK 07  /  Relay 09' : a.locationName();
            foot = '<span class="quiet">Locker B / 16 keeps one print across shifts</span>';
        } else if (this.section === 'locker') {
            title = 'Locker B / 16';
            html =
                '<div id="print"></div><div class="choices"><button data-do="return" data-row>Leave pinned</button><button data-do="remove" data-row>Remove print</button></div>';
            foot = '<span class="quiet">For the next shift</span>';
        }
        const tabBar = tabs.length
            ? '<div id="tabs">' +
              tabs
                  .map(
                      (label, i) =>
                          '<button class="' +
                          (i === this.tab ? 'chosen' : '') +
                          '" data-do="tab:' +
                          i +
                          '">' +
                          label +
                          '</button>'
                  )
                  .join('') +
              '</div>'
            : '';
        $('#panel').innerHTML =
            '<div class="sheet ' +
            this.section +
            '"><div class="sheet-head"><small>' +
            sub +
            '</small>' +
            '<h2>' +
            title +
            '</h2><button class="round" aria-label="Close" data-do="back">' +
            icon('close') +
            '</button></div>' +
            tabBar +
            '<div class="paper">' +
            html +
            '</div><div class="sheet-foot">' +
            back +
            foot +
            '</div></div>';
        if (this.section === 'print') a.print.mount(a.attached);
        if (this.section === 'locker') $('#print').append(a.pin);
        if ($('#topo')) plotRange(a.game, a.s, a.log.trail, (i) => this.action('route:' + i));
        this.collect('#panel', focus);
        $('#tabs .chosen')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
}
