// Included only by --test. Share the same engine and telemetry setup
// between the route tests and the isolated renderer benchmark.
window.shiftEngineForTests = async function () {
    const canvas = document.getElementById('view');
    const engine = await initEngine(canvas);
    return { ...engine, canvas, state: telemetry(engine.game) };
};

// Advance the real game through its browser input API. No teleporting,
// fixture activation calls or writes to game memory.
window.runShiftTests = async function (capture) {
    const { game, gl, soundSize, canvas, state } = await window.shiftEngineForTests();
    const { instance, module } = await WebAssembly.instantiate(decode64(embedded.mix));
    const mixer = instance.exports;
    mixer._initialize();
    const packet = new Uint32Array(mixer.memory.buffer, mixer.init(), soundSize / 4);
    const samples = new Int16Array(mixer.memory.buffer);
    const frames = [];
    let frameCount = 0;
    // Stable IDs from src/game.h and src/pad.h, matching the public bridge.
    const [SCANNER, VACUUM, BRUSH, ARC, DRIVER, WRENCH] = [1, 2, 3, 4, 5, 6];
    const [DUST1, DUST2, DUST3, SIX, TEN, FOURTEEN] = [0, 1, 2, 3, 4, 5];
    const [FILTER1, FILTER2, FILTER3, VALVE, RELAY] = [6, 7, 8, 9, 10];
    const [GARDEN, RADIO, START, COVER, CASSETTE] = [11, 12, 13, 14, 15];
    const [FITTING, PLUG, TUNE, COMMISSION] = [16, 17, 18, 19];
    const [TERM0, TERM2, GATE0] = [20, 22, 23];
    const [EGRESS, INGRESS, FUSE, GROUND, BEACON, CRAFT] = [26, 27, 28, 29, 30, 35];
    const FIELD = 36; // First growing bed or star chart projection.
    const [PIP, RIM] = [42, 43]; // The three field receivers follow Pip.
    const CREW = 46;
    const pad = {
        sprint: 0x40,
        right: 8,
        down: 2,
        view: 0x20,
        crouch: 0x80,
        next: 0x200,
        accept: 0x1000,
        back: 0x2000,
        scan: 0x4000,
        lamp: 0x8000,
    };
    const key = {
        use: 1,
        click: 2,
        focus: 4,
        sprint: 8,
        crouch: 16,
        scan: 32,
        stow: 64,
        lamp: 128,
        kit: 256,
        swap: 512,
        down: 2048,
        right: 8192,
        accept: 16384,
    };
    const width = capture ? 1280 : 960;
    const height = capture ? 720 : 540;
    let controller, hz, route, events, peak, stereo, outdoorEvents, lastSound;
    let savedFlight, savedSurvey, savedJourney;

    function check(ok, reason) {
        if (ok) return;
        const context = {
            bay: state.bay,
            stage: state.stage,
            position: [state.x, state.y, state.z],
            look: [state.yaw, state.pitch],
            target: state.target,
            aim: state.aim,
            tool: state.tool,
            work: state.work,
            pressure: state.pressure,
            outside: state.outside,
            cycle: state.cycle,
            shield: state.shield,
            flight: state.flight,
            specimen: state.specimen,
            survey: state.survey,
            rover: [state.roverX, state.roverZ, state.heading, state.speed, state.driving],
            receiver: [state.tuning, state.blipX, state.blipY, state.contacts],
            tasks: [...state.tasks],
        };
        throw Error(route + ': ' + reason + '. ' + JSON.stringify(context));
    }

    // Transport the same native MixState packet as the AudioWorklet. Exercise
    // the PCM mixer at 32 kHz, independently of the chosen input cadence.
    function mix(seconds) {
        packet.set(new Uint32Array(game.memory.buffer, game.sound(), packet.length));
        lastSound = packet[0];
        events |= lastSound;
        if (state.outside) outdoorEvents |= lastSound;
        for (let left = Math.round(32000 * seconds); left > 0; left -= 2048) {
            const n = Math.min(2048, left);
            const start = mixer.buffer(n) >> 1;
            for (let i = start; i < start + n * 2; i += 2) {
                peak = Math.max(peak, Math.abs(samples[i]), Math.abs(samples[i + 1]));
                stereo ||= samples[i] !== samples[i + 1];
            }
        }
    }

    // Verify the browser can deliver a real station packet through the
    // worklet and resample it without relying on playback permissions.
    async function checkWorklet(rate) {
        const ctx = new OfflineAudioContext(2, rate / 4, rate);
        if (rate === 32000) {
            // Survey replies, touchdown, locker, rover and recovered tapes.
            for (let id = 7; id <= 15; id++) {
                const clip = await ctx.decodeAudioData(decode64(embedded['lin' + id]).buffer);
                check(
                    clip.duration > 1 && clip.getChannelData(0).some((v) => Math.abs(v) > 0.01),
                    'empty radio clip ' + id
                );
            }
        }
        const url = URL.createObjectURL(new Blob([embedded.worklet], { type: 'text/javascript' }));
        try {
            await ctx.audioWorklet.addModule(url);
        } finally {
            URL.revokeObjectURL(url);
        }
        const initial = new Uint32Array(game.memory.buffer, game.sound(), soundSize / 4).slice();
        const node = new AudioWorkletNode(ctx, 'relay-deck', {
            numberOfInputs: 0,
            numberOfOutputs: 1,
            outputChannelCount: [2],
            processorOptions: { module, size: soundSize, initial },
        });
        node.connect(ctx.destination);
        const output = await ctx.startRendering();
        node.port.close();
        const left = output.getChannelData(0);
        const right = output.getChannelData(1);
        const valid = (x) => Number.isFinite(x) && Math.abs(x) <= 1;
        check(left.every(valid) && right.every(valid), 'invalid worklet samples at ' + rate);
        check(
            left.some((x, i) => x !== right[i]),
            'silent or mono worklet at ' + rate
        );
    }

    function tick(input = {}) {
        const { x = 0, z = 0 } = input;
        if (controller) {
            const { button = 0, rx = 0, ry = 0, lt = 0, rt = 0 } = input;
            game.input(0, 0, 0, 0, 0, 0, 0, 0, 0);
            game.gamepad(button, 32767 * x, 32767 * z, 32767 * rx, 32767 * ry, lt, rt);
        } else {
            const { dx = 0, dy = 0, flags = 0, slot = 0, cycle = 0 } = input;
            game.input(x, z, dx, dy, 0, 0, flags, slot, cycle);
        }
        game.step(1 / hz);
        state.update();
        mix(1 / hz);
    }
    function wait(seconds, input) {
        for (let i = 0; i < Math.round(hz * seconds); i++) tick(input);
    }
    function tap(input = { flags: key.use | key.click, rt: 230 }) {
        tick(input);
        tick();
    }
    function frame(name, expectedHeight = height, w = width, h = height) {
        if (canvas.width !== w) canvas.width = w;
        if (canvas.height !== h) canvas.height = h;
        const rendered = name === 'crew-photo' ? game.crewPhoto(w, h) : game.draw(w, h, 0);
        // Preparing the surface can grow WASM memory on first use.
        state.refresh();
        check(Number.isFinite(state.x) && state.tasks.length, name + ' lost telemetry');
        check(rendered === expectedHeight, name + ' render height was ' + rendered);
        // Read the actual framebuffer before the compositor releases it.
        const pixels = new Uint8Array(w * h * 4);
        gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
        check(!gl.isContextLost() && gl.getError() === gl.NO_ERROR, name + ' WebGL error');
        let min = 255,
            max = 0,
            total = 0;
        for (let i = 1; i < pixels.length; i += 4) {
            min = Math.min(min, pixels[i]);
            max = Math.max(max, pixels[i]);
            total += pixels[i];
        }
        const mean = total / (w * h);
        check(max - min > 60 && mean > 5 && mean < 230, name + ' unexpectedly flat image, mean ' + mean);
        if (capture) frames.push({ name: hz + 'hz-' + name, image: canvas.toDataURL('image/jpeg', 0.93) });
        frameCount++;
    }

    // Aim by feedback from visor projection, with stick dead zones and inertia
    // left intact. Keep gamepad steering separate from relative mouse motion.
    function steer(task) {
        const stick = (d) => Math.sign(d) * Math.min(1, 0.13 + 3 * Math.abs(d));
        const mouse = (d) => Math.max(-3 / hz, Math.min(3 / hz, d)) / 0.00235;
        const focal = 1 / Math.tan((68 * Math.PI) / 360);
        const p = state.project(task);
        check(p && p.every(Number.isFinite), 'invalid projection for ' + task);
        const x = (p[0] * canvas.width) / canvas.height / focal;
        const dx = Math.atan2(x, p[2]);
        const dy = Math.atan2(p[1] / focal, Math.hypot(x, p[2]));
        if (Math.abs(dx) < 0.012 && Math.abs(dy) < 0.012) return null;
        return { dx: mouse(dx), dy: mouse(dy), rx: stick(dx), ry: stick(-dy) };
    }
    function look(task) {
        for (let i = 0; i < 5 * hz; i++) {
            const turn = steer(task);
            if (!turn) return;
            tick(turn);
        }
        check(false, 'could not look at ' + task);
    }
    const distance = (x, z) => Math.hypot(x - state.x, z - state.z);
    function approach(x, z) {
        // Use only full WASD presses in keyboard mode.
        const a = Math.atan2(x - state.x, z - state.z) - state.yaw;
        const move = (d) => (controller ? d : Math.abs(d) > 0.38 ? Math.sign(d) : 0);
        tick({ x: move(Math.sin(a)), z: move(Math.cos(a)) });
    }
    function walk(x, z) {
        // Release a little early and let the native braking curve finish.
        let budget = hz * 10;
        while (distance(x, z) > 0.09 && budget > 0) {
            do {
                approach(x, z);
            } while (distance(x, z) > 0.19 && budget-- > 0);
            wait(0.45);
            budget -= Math.round(hz * 0.45);
        }
        check(distance(x, z) < 0.1, 'could not walk to ' + x + ', ' + z);
    }
    // The same checklist drives the scanner and the visor. A route may
    // service equipment out of order or choose either expansion.
    function guide(...expected) {
        const { target, title, text } = nextJob(state);
        check(expected.includes(target) && title && text, 'locator ' + target + ', expected ' + expected);
        const p = state.project(target);
        check(p && p.every(Number.isFinite) && p[3] > 0, 'invalid locator bearing for ' + target);
    }
    function aim(task) {
        look(task);
        check(state.aim === task, 'no contact for ' + task);
    }
    function operate(task) {
        aim(task);
        tap();
        wait(2);
        check(state.done(task), 'incomplete task ' + task);
    }
    function tool(id) {
        if (!id) tap({ flags: key.stow, button: pad.back });
        else if (!controller) tap({ slot: state.slot(id) });
        else for (let i = 0; i < 6 && state.tool !== id; ++i) tap({ button: pad.next });
        wait(0.5);
        check(state.tool === id && state.shown === id, 'failed to equip ' + id);
    }
    function repair(bay) {
        tool(ARC);
        look(32 + bay);
        check(!state.fixed[bay] && state.arcTarget === bay, 'no ARC lock in bay ' + bay);
        if (!controller && !bay) frame('arc-lock');
        tap();
        check(state.fixed[bay] && state.ack > 0, 'failed ARC pulse in bay ' + bay);
        wait(0.5);
        tool(0);
    }
    function hatch(bay) {
        const z = 8 * bay + (bay === 2 ? 7.01 : 6.68);
        walk(1.52, z);
        check(state.doors[bay] === 0, 'hatch opened without release');
        operate(GATE0 + bay);
        check(state.doors[bay] === 1, 'hatch did not open');
        walk(0, z);
    }
    function remember() {
        // The host keeps flight time and readings alongside the native checkpoint.
        savedFlight = state.flight;
        savedSurvey = state.survey;
        // Leave the unmodified journey in the public checkpoint buffer.
        savedJourney = state.rangeOpen ? [...new Float32Array(game.memory.buffer, game.journey(), 17)] : null;
        check(game.save() === game.checkpointBuffer() && game.checkpointSize() > 0, 'invalid save buffer');
        check(
            game.checkpointRoom() === state.bay && game.checkpointChoice() === state.choice,
            'invalid save data'
        );
    }
    function resume(bay) {
        game.start(true, savedFlight);
        game.catalogue(savedSurvey);
        if (savedJourney) game.resumeJourney();
        wait(0.5);
        check(state.survey === savedSurvey, 'observation log not restored');
        if (savedJourney) {
            const [x, z, heading, meters, started, aboard, destination, contacts] = savedJourney;
            check(
                state.departed === started &&
                    state.driving === aboard &&
                    !state.speed &&
                    state.tuning < 0 &&
                    state.contacts === contacts &&
                    state.destination === destination &&
                    state.distance === meters &&
                    state.roverX === x &&
                    state.roverZ === z &&
                    Math.abs(angle(state.heading - heading)) < 0.001,
                'unsafe drive restore'
            );
        }
        check(state.bay === bay && !state.tool && state.work === -1, 'unsafe checkpoint spawn');
    }

    function serviceDock() {
        game.config(2, 0, 1, 68, 0.65, 0.4, true);
        game.start(false, 0);
        state.portrait = false;
        wait(0.4);
        check(
            !state.stage &&
                !state.choice &&
                !state.outside &&
                !state.flight &&
                !state.survey &&
                !state.rangeOpen &&
                !state.departed &&
                !state.contacts &&
                !state.distance,
            'unclean start'
        );

        if (!controller) {
            game.config(0, 0, 1, 68, 0, 0, false);
            frame('eco', 480);
            game.config(1, 1, 1, 68, 0.65, 0.4, true);
            frame('balanced', 360, 900, 620);
            game.config(2, 0, 1, 68, 0.65, 0.4, true);
            frame('dock');
            wait(3.6, { z: 1 });
            check(state.bay === 0 && state.z <= 7.41, 'walked through sealed hatch');
            game.pause(true);
            const paused = state.time;
            wait(0.3, { z: -1 });
            check(state.time === paused && state.z > 7.35, 'pause advanced the shift');
            game.pause(false);
            wait(0.5, { z: -1 });
            check(state.time > paused && state.z < 7, 'failed to resume');
            walk(1.52, 6.68);
            look(GATE0);
            tap();
            wait(2);
            check(!state.done(GATE0) && !state.doors[0], 'hatch released before repairs');
            game.start(false, 0);
            wait(0.4);
        }
        tap({ flags: key.crouch, button: pad.crouch });
        wait(0.5);
        check(state.y < 1.22 && state.crouch, 'no crouch');
        tap({ flags: key.crouch, button: pad.crouch });
        tap({ flags: key.lamp, button: pad.lamp });
        check(state.torch, 'lamp failed to turn on');
        tap({ flags: key.lamp, button: pad.lamp });
        check(!state.torch, 'lamp failed to turn off');
        tap({ flags: key.scan, button: pad.scan });
        wait(0.5, { flags: key.focus, lt: 230 });
        check(state.tool === SCANNER && state.focus > 0.8, 'scanner or focus failed');
        if (!controller) frame('scanner');
        tool(0);
        if (!controller) {
            tap({ cycle: -1 });
            check(state.tool === WRENCH, 'reverse scroll from empty hands failed');
            tap({ cycle: 1 });
            check(state.tool === SCANNER, 'next tool failed to wrap');
            tool(0);
        }
        guide(DUST1);
        locked(EGRESS);
        check(!state.cycle && !state.outside, 'airlock bypassed station interlock');
        aim(DUST1);
        tap();
        check(!state.tasks[DUST1] && state.notice > 0, 'dust cleared without vacuum');
        tool(ARC);
        aim(DUST1);
        tap();
        check(!state.fixed.some(Boolean) && !state.tasks[DUST1], 'ARC miss changed equipment');
        tool(0);

        tap({ flags: key.kit, button: pad.view });
        wait(0.4);
        check(state.caseOpen && state.lift === 1, 'case failed to open');
        if (!controller) {
            const from = state.cursor;
            tick({ dx: 170 });
            check(state.cursor === from + 1, 'case mouse selection failed');
            tick({ dx: -170 });
            frame('case');
        }
        tap({ flags: key.swap, button: pad.scan });
        check(state.carry === state.cursor, 'no tool selected for transfer');
        tap({ flags: key.down, button: pad.down });
        tap({ flags: key.accept, button: pad.accept });
        check(state.slots.join() === '4,2,3,1,5,6' && state.carry === -1, 'case swap failed');
        if (state.cursor >= 3) tap({ flags: key.down, button: pad.down });
        tap({ flags: key.right, button: pad.right });
        tap({ flags: key.accept, button: pad.accept });
        wait(0.7);
        check(state.shown === VACUUM && !state.caseOpen, 'wrong tool from case');
        aim(DUST1);
        tap();
        wait(0.2);
        check(state.work === DUST1, 'cleaning did not start');
        if (controller) check(state.motor > 0 && state.fineMotor > 0, 'vacuum missing haptics');
        else frame('vacuum');
        look(TEN);
        wait(0.9);
        check(state.work === -1 && !state.done(DUST1), 'look-away did not stop vacuum');
        tap();
        check(state.amps === 0, 'breaker operated out of reach');
        operate(DUST1);
        guide(DUST2);
        walk(0, 2.58);
        operate(DUST2);
        guide(DUST3);
        walk(0, 4.73);
        operate(DUST3);
        guide(TEN);

        walk(-1.55, 4.78);
        aim(SIX);
        game.setPhoto(true, 1);
        tap();
        check(!state.amps && state.target < 0, 'photo mode operated equipment');
        if (!controller) frame('viewfinder');
        game.setPhoto(false, 0);
        wait(0.35);
        aim(SIX);
        if (controller) {
            // A trigger held through resume must be released before it can fire.
            game.pause(true);
            wait(0.25, { rt: 230 });
            game.pause(false);
            wait(0.25, { rt: 230 });
            check(!state.use && !state.amps, 'held trigger leaked through pause');
            tick();
        }
        tick({ flags: key.use, rt: 230 });
        tick({ flags: key.use, rt: 36 });
        tick({ flags: key.use, rt: 230 });
        wait(0.4);
        check(state.amps === 6 && state.tool === VACUUM, 'held trigger repeated or stowed tool');
        operate(TEN);
        operate(FOURTEEN);
        check(state.amps === 30 && !state.stage, 'overload passed');
        guide(SIX);
        aim(SIX);
        tap();
        check(state.amps === 24 && !state.stage, 'power interlock failed');
        guide(32); // Dock terminal receiver
        walk(0, 5.36);
        repair(0);
        check(state.stage === 1, 'dock not restored');
        guide(GATE0);
        hatch(0);
    }

    function airPlant() {
        walk(0, 12.37);
        guide(COVER);
        look(FILTER1);
        check(state.aim !== FILTER1, 'intake in reach across aisle');
        walk(-1.33, 12.64);
        aim(COVER);
        tap();
        wait(0.3);
        check(!state.tasks[COVER] && state.notice > 0, 'cover opened without driver');
        tool(DRIVER);
        aim(COVER);
        tap();
        wait(0.24);
        check(state.work === COVER, 'driver failed to start');
        if (!controller) frame('driver');
        tool(BRUSH);
        check(state.work === -1 && !state.done(COVER), 'tool switch did not stop driver');
        look(FILTER2);
        check(state.aim !== FILTER2, 'shutter did not protect intake B');
        tool(DRIVER);
        operate(COVER);
        tool(BRUSH);
        for (const task of [FILTER1, FILTER2, FILTER3]) {
            guide(task);
            operate(task);
        }
        tool(0);
        walk(-1.56, 12.64);
        guide(CASSETTE);
        operate(CASSETTE);
        walk(1.38, 12.61);
        tool(WRENCH);
        guide(FITTING);
        operate(FITTING);
        tool(0);
        walk(1.25, 11.1);
        guide(VALVE);
        aim(VALVE);
        wait(0.28, { flags: key.use, rt: 230 });
        const before = state.yaw;
        tick({ flags: key.use, dx: 10, rt: 230, rx: 0.7 });
        check(state.valve && state.yaw === before, 'drag turned camera');
        tick();
        const partial = state.pressure;
        check(partial > 0.1 && partial < 0.55 && !state.done(VALVE), 'valve did not retain partial stroke');
        remember();
        wait(2, { flags: key.use, rt: 230 });
        tick();
        check(state.pressure > 0.79 && !state.done(VALVE), 'high pressure accepted');
        resume(1);
        check(
            state.pressure === partial && state.slots.join() === '4,2,3,1,5,6' && state.doors[0] === 1,
            'partial pressure, tool order or open hatch lost'
        );
        walk(0, 11.1);
        walk(1.25, 11.1);
        aim(VALVE);
        wait((0.65 - state.pressure) * 1.9, { flags: key.use, rt: 230 });
        if (!controller) frame('manifold');
        tick();
        check(state.done(VALVE) && state.pressure >= 0.55 && state.pressure <= 0.79, 'valve not set');
        walk(-1.84, 14.62);
        operate(PLUG);
        check(state.stage === 1, 'LAN connected with failed router');
        guide(33); // Air plant router
        walk(0, 12.36);
        repair(1);
        check(state.stage === 2, 'air plant not restored');

        // Read the repaired link from the original bay, then go back through.
        walk(0, 6.85);
        walk(2.06, 6.69);
        aim(TERM0);
        if (!controller) {
            // The NET key is 28.5 cm below the screen's center.
            const pitch = Math.atan2(1.185 - state.y, Math.hypot(2.39 - state.x, 7.39 - state.z));
            tick({ dy: (state.pitch - pitch) / 0.00235 });
            wait(0.2);
            check(state.aim === TERM0 && !state.screenAim && state.key === 1, 'missed physical NET key');
        }
        tap();
        wait(0.46);
        check(state.pages[0] === 1, 'NET did not open');
        aim(TERM0);
        if (!controller) frame('network');
        tap();
        wait(0.46);
        check(state.pages[0] === 2, 'LOG did not open');
        walk(0, 6.85);
        walk(0, 13.42);
        guide(GATE0 + 1);
        hatch(1);
    }

    function operations() {
        walk(0, 20.11);
        walk(-1.48, 19.15);
        guide(34); // Operations antenna
        look(GARDEN);
        tap();
        wait(1.6);
        check(!state.choice && !state.tasks[GARDEN], 'module enabled without carrier lock');
        walk(1.7, 20.36);
        aim(RELAY);
        tick({ flags: key.use, rt: 230 });
        tick({ flags: key.use, dy: 12, rt: 230, ry: -0.8 });
        tick();
        check(!state.tasks[RELAY], 'short dragged stroke closed isolator');
        operate(RELAY);
        repair(2);
        guide(TUNE);
        walk(1.43, 19.15);
        for (let i = 1; i <= 4; ++i) {
            aim(TUNE);
            tap();
            wait(0.38);
            check(state.channel === i, 'selector skipped channel ' + i);
            if (!controller && i === 2) {
                remember();
                tap();
                check(state.channel === 3, 'selector stopped early');
                resume(2);
                check(state.channel === 2 && !state.done(TUNE), 'lost selected frequency');
                walk(0, 19.15);
                walk(1.43, 19.15);
            }
        }
        check(state.done(TUNE) && state.stage === 2, 'no carrier lock');
        guide(GARDEN, RADIO);
        if (!controller) frame('lock');
        const choice = controller ? 2 : 1;
        const selected = controller ? RADIO : GARDEN;
        walk(-1.48, controller ? 20.97 : 19.15);
        operate(selected);
        check(state.choice === choice && state.stage === 3, 'module did not latch');
        walk(-1.48, controller ? 19.15 : 20.97);
        look(controller ? GARDEN : RADIO);
        tap();
        wait(1.5);
        check(
            state.choice === choice && !state.done(controller ? GARDEN : RADIO),
            'selection was reversible'
        );
        walk(0, 23);
        guide(GATE0 + 2);
        hatch(2);
    }

    function expansion() {
        const choice = controller ? 2 : 1;
        walk(0, 28.49);
        guide(COMMISSION);
        tool(SCANNER);
        look(FIELD + 1);
        tap();
        check(state.specimen < 0 && !state.survey, 'observations enabled before commissioning');
        tool(0);
        look(START);
        tap();
        wait(2);
        check(!state.complete, 'started before feed connected');
        walk(0, 26.28);
        walk(-1.28, 25.98);
        operate(COMMISSION);
        guide(START);
        walk(0, 26.28);
        walk(0, 28.49);
        operate(START);
        check(state.stage === 4 && state.complete, 'shift incomplete');
        guide(EGRESS);
        remember();
        walk(0, 25.28);
        look(START);
        frame(controller ? 'observatory' : 'glasshouse');
        if (!controller) {
            look(DUST2);
            frame('corridor');
        }
        walk(0, 22.87);
        walk(2.06, 22.68);
        aim(TERM2);
        tap();
        wait(0.46);
        tap();
        wait(0.46);
        check(state.bay === 2 && state.pages[2] === 2 && state.complete, 'return to Earth LOG failed');
        frame(controller ? 'earth-rf' : 'earth-bio');
        resume(3);
        check(state.choice === choice && state.complete && state.stage === 4, 'lost completed checkpoint');
    }

    function surveyBay() {
        // Slot zero in the Observatory holds the feed, so there are only
        // five charts. Scan the right-hand bed or chart out of order first.
        const garden = state.choice === 1;
        const first = garden ? 0 : 1;
        const total = garden ? 6 : 5;
        const partial = 1 << 3;
        function record(i) {
            const before = state.survey;
            look(FIELD + i);
            check(state.specimen === i && catalogue(state)[i], 'missed specimen ' + i);
            tick({ flags: key.use | key.click, rt: 230 });
            check(
                state.survey === (before | (1 << i)) && state.fineMotor > 0 && lastSound & (1 << 13),
                'reading or scanner feedback missing for ' + i
            );
            tick();
        }
        check(!state.survey && surveyTotal(state) === total, 'unclean survey');
        walk(0.55, 25.98);
        look(FIELD + 3);
        tap();
        check(!state.survey && state.specimen === 3, 'transmitted without scanner');
        tool(SCANNER);
        guide(FIELD + first);
        game.setPhoto(true, 0);
        tap();
        check(state.specimen === -1 && !state.survey, 'photograph counted as observation');
        game.setPhoto(false, 0);
        wait(0.1);
        record(3);
        if (hz !== 15) frame(garden ? 'tristar' : 'orion');
        tap();
        check(state.survey === partial && surveyCount(state) === '1 / ' + total, 'duplicate reading counted');
        remember();
        look(FIELD + 5);
        tap();
        check(state.specimen < 0 && listCount(state) === 1, 'read through distant equipment');
        record(4);
        check(listCount(state) === 2, 'second reading missing');
        resume(3);
        check(state.survey === partial && listCount(state) === 1, 'lost partial survey');
        tool(SCANNER);
        walk(0, 27.8);
        if (!garden) {
            look(FIELD);
            tap();
            check(state.specimen < 0 && state.survey === partial, 'feed counted as star chart');
        }
        for (let i = first; i < 6; i++) {
            if (i === 3) continue;
            guide(FIELD + i);
            record(i);
        }
        check(state.survey === (garden ? 63 : 62) && listCount(state) === total, 'incomplete catalogue');
        guide(EGRESS);
        remember();
        resume(3);
    }

    function locked(task) {
        look(task);
        check(state.target === task && !state.enabled && state.aim !== task, 'bad interlock ' + task);
        tap();
        check(!state.tasks[task], 'operated locked equipment ' + task);
    }
    function airlock(leaving) {
        const task = leaving ? EGRESS : INGRESS;
        aim(task);
        tap();
        check(state.cycle > 0 && !!state.leaving === leaving && state.motor > 0, 'no airlock cycle');

        // Neither hammering on the controls nor pausing can skip a transfer.
        const input = { z: 1, flags: key.kit | key.use | key.lamp, button: pad.view | pad.lamp, rt: 230 };
        const z = state.z;
        wait(0.7, input);
        const phase = state.cycle;
        check(phase > 0.2 && phase < 0.34 && Math.abs(state.z - z) < 0.01, 'moved during transfer');
        game.pause(true);
        wait(0.5);
        check(state.cycle === phase, 'paused airlock advanced');
        game.pause(false);
        wait(1.1, input);
        check(
            state.cycle > 0.5 && !!state.outside === leaving && !state.caseOpen && !state.torch,
            'bad airlock midpoint'
        );
        wait(1.25);
        check(!state.cycle && state.done(EGRESS) === leaving && !state.done(INGRESS), 'airlock stuck');
        check(!state.crouch && !state.tool && distance(0, leaving ? -2.2 : 1.28) < 0.05, 'unsafe transfer');
        // The MixState bus, pump, radio and ballast channels cut out on EVA.
        const equipment = packet.subarray(10, 14);
        check(leaving ? equipment.every((v) => !v) : equipment.every(Boolean), 'incorrect cabin ambience');
    }

    function push(x, z, seconds) {
        for (let i = 0; i < hz * seconds; i++) approach(x, z);
        wait(0.4);
    }
    function explore() {
        push(0, 1, 1.2);
        check(state.z <= -0.83 && state.z > -0.95, 'walked through station');
        walk(0, -2.2);
        push(-1.56, -3.3, 1);
        check(Math.abs(distance(-1.56, -3.3) - 0.34) < 0.04, 'guide lamp collision');
        walk(0, -2.2);
        walk(-3, -2.2);
        push(-6, -7, 2.5);
        check(Math.abs(distance(-6, -7) - 1.22) < 0.04, 'rock collision');
        walk(-4, -4.7);
        walk(-9, -5);
        walk(-13, -9);
        check(state.y < 1, 'boots floated over crater');
        walk(-29, -8);
        push(-40, -8, 3.7);
        check(state.x === -36 && state.boundary > 0, 'perimeter warning missing');
        walk(-20, -8);
        check(!state.boundary, 'perimeter warning stuck');
        walk(-10, -5);
        walk(-3, -5);
        walk(0, -2.2);
    }

    function powerBeacon() {
        if (!controller) {
            walk(4.8, -4);
            walk(6.1, -4.55);
            look(PIP);
            check(state.boarding === -1 && !state.rangeOpen, 'range open before touchdown');
            tap();
            check(!state.driving && !state.departed, 'boarded before touchdown');
            walk(4.8, -4);
            walk(0, -2.2);
        }
        guide(FUSE);
        walk(2, -11.75);
        look(GROUND);
        if (!controller) frame('rack', 720, 1280, 720);
        push(2, -14, 1);
        check(state.z >= -12.53 && state.z < -12.43, 'walked through approach rack');
        walk(2, -12.04);
        locked(GROUND);
        walk(1.42, -12.04);
        locked(BEACON);
        walk(2.55, -12.04);
        aim(FUSE);
        tap();
        check(!state.tasks[FUSE] && state.notice > 0, 'opened cover without driver');
        tool(DRIVER);
        aim(FUSE);
        tap();
        wait(0.25);
        check(state.work === FUSE && !state.shield && state.motor > 0, 'cover not turning');
        remember();
        resume(0);
        check(state.outside && !state.tasks[FUSE] && !state.shield && !state.flight, 'unsafe EVA checkpoint');
        guide(FUSE);
        walk(2, -11.74);
        walk(2.52, -12.04);
        tool(DRIVER);
        aim(FUSE);
        tap();
        for (let i = 0; i < 2 * hz && !state.done(FUSE); ++i) tick();
        check(state.done(FUSE) && !state.shield, 'shield moved before driver cleared');
        wait(0.3);
        check(state.shield > 0 && state.shield < 1, 'shield skipped travel');
        wait(0.6);
        check(state.shield === 1, 'shield failed to open');
        guide(GROUND);

        walk(2, -12.04);
        aim(GROUND);
        tap();
        check(!state.tasks[GROUND] && state.notice > 0, 'ground accepted driver');
        tool(WRENCH);
        operate(GROUND);
        guide(BEACON);
        tool(0);
        walk(1.43, -12.04);
        aim(BEACON);
        tap();
        check(state.tasks[BEACON] > 0 && !state.done(BEACON) && !state.flight, 'no beacon stroke');
        for (let i = 0; i < hz && !state.done(BEACON); ++i) tick();
        check(
            state.done(BEACON) && state.flight > 0 && state.motor > 0 && lastSound & (1 << 19),
            'failed to power approach lights'
        );
        tap();
        wait(0.5);
        check(state.flight > 0.5 && state.aim !== BEACON, 'beacon retriggered');
        guide(CRAFT);
        remember();
        game.pause(true);
        wait(0.6);
        check(state.flight === savedFlight, 'paused flight advanced');
        game.pause(false);
        wait(1.3);
        resume(0);
        check(
            state.outside &&
                state.shield === 1 &&
                state.done(BEACON) &&
                Math.abs(state.flight - savedFlight - 0.5) < 0.08,
            'lost active flight'
        );
    }

    function followCraft(seconds) {
        for (let i = 0; i < hz * 35 && state.flight < seconds; ++i) tick(steer(CRAFT) || {});
        const [x, y, z, m] = state.project(CRAFT);
        check(
            Math.abs(state.flight - seconds) < 0.08 && z > 0 && Math.hypot(x, y) < 0.18 * z,
            'lost incoming craft'
        );
        return m;
    }
    function landing() {
        guide(CRAFT);
        walk(1.5, -10.45);
        walk(4.2, -10.45);
        walk(4.6, -16.2);
        walk(6, -22);
        // The 60 Hz run used the early approach to test reentry. The other
        // two deliberately push against the active pad exclusion radius.
        if (hz !== 60) {
            push(6, -34, 3.3);
            check(Math.abs(distance(6, -34) - 5.97) < 0.05, 'entered active landing zone');
            walk(6, -22.6);
        }
        game.setPhoto(true, 0);
        const approaching = followCraft(24.8);
        if (!controller) frame('approach', 720, 1280, 720);
        const landed = followCraft(33.5);
        check(approaching > landed + 1 && landed < 12.3, 'descent failed');
        if (!controller) frame('descent', 720, 1280, 720);
        followCraft(34);
        check(!state.rangeOpen, 'early range clearance');
        guide(INGRESS);
        check(state.motor > 0 && lastSound & (1 << 14), 'no touchdown feedback');
        wait(1.2);
        if (hz === 15) {
            game.config(0, 1, 1, 68, 0.65, 0.4, true);
            frame('landed-eco', 360, 640, 360);
            game.config(2, 0, 1, 68, 0.65, 0.4, true);
        }
        game.setPhoto(false, 0);
        check(state.rangeOpen, 'range stayed closed after landing');
        push(6, -34, 4);
        check(Math.abs(distance(6, -29.35) - 0.726) < 0.09, 'entered ladder runout');
        walk(6, -27.9);
        walk(4.6, -27.9);
        push(4.6, -34, 2.2);
        check(Math.abs(distance(6, -34) - 2.9) < 0.08, 'landed craft access');
        walk(4.6, -27.9);
        walk(6, -27.9);
        push(9.12, -30.88, 2.3);
        check(Math.abs(distance(9.12, -30.88) - 0.79) < 0.05, 'landing leg collision');
        walk(6, -27.45);
        for (let i = 0; i < 20 * hz && state.flight < 51.5; i++) tick();
        look(CREW);
        check(game.visit() === 1 && game.crewPhoto(640, 360) === 0, 'premature crew photograph');
        game.salute();
        wait(1.06);
        if (!controller) frame('welcome');
        walk(6, -25);
        walk(4.65, -17);
        walk(4.12, -10.45);
        look(INGRESS);
        if (!controller) frame('habitat', 720, 1280, 720);
        roverTrip();
        walk(0, -2.2);
        walk(1.75, -1.3);
    }

    const angle = (a) => Math.atan2(Math.sin(a), Math.cos(a));
    function board() {
        look(PIP);
        check(state.boarding === 2, 'cannot reach Pip');
        tap();
        wait(0.6);
        check(state.driving && state.departed && !state.tool && !state.speed, 'failed to board Pip');
        guide(driveTarget(state.destination));
    }

    // Follow clear approaches between boulders. Steer toward the next
    // waypoint, allowing the damped steering wheel time to unwind.
    function drive(waypoints) {
        let last = state.heading;
        let topSpeed = 0;
        for (const point of waypoints) {
            const [x, z] = point;
            const parking = point === waypoints.at(-1);
            let budget = hz * 30;
            while (budget-- > 0) {
                const dx = x - state.roverX,
                    dz = z - state.roverZ;
                const left = Math.hypot(dx, dz);
                if (left < (parking ? state.speed ** 2 / (2 * 5.2) + 0.25 : 5)) break;
                const rate = angle(state.heading - last) * hz;
                const error = angle(Math.atan2(dx, dz) - state.heading) - 0.16 * rate;
                const wheel = controller
                    ? Math.max(-1, Math.min(1, error * 3))
                    : Math.abs(error) > 0.025
                      ? Math.sign(error)
                      : 0;
                last = state.heading;
                tick({ x: wheel, z: 1, flags: key.sprint, button: pad.sprint });
                topSpeed = Math.max(topSpeed, state.speed);
            }
            check(budget >= 0 && state.driving, 'could not drive to ' + x + ', ' + z);
        }
        // MixState.drive follows actual wheel speed, including braking.
        check(topSpeed > 8 && state.speed > 3 && packet[21], 'no motor response at speed');
        // At speed, holding use should brake, never eject the driver.
        const brake = { flags: key.use, rt: 230 };
        tick(brake);
        check(state.braking, 'brake did not engage');
        wait(2, brake);
        check(state.driving && !state.speed && !packet[21], 'failed to stop safely');
        wait(0.2);
        tap();
        wait(0.3);
        check(!state.driving && distance(state.roverX, state.roverZ) > 1.6, 'failed to dismount');
    }

    function alignReceiver(i) {
        const task = RIM + i;
        look(task);
        game.setPhoto(true, 0);
        tap();
        check(state.receiver < 0 && state.tuning < 0, 'camera operated receiver');
        game.setPhoto(false, 0);
        tick();
        function enter() {
            look(task);
            check(state.receiver === i, 'no receiver ' + i);
            tap();
            wait(0.5);
            check(state.tuning === i && state.approach === 1, 'did not reach console');
            check(nextJob(state).target === -1, 'locator obscures receiver');
        }
        enter();
        if (!controller) frame(['bright-rim', 'split-peak', 'keel-basin'][i]);
        if (i === 0) {
            wait(0.24, { x: -1 });
            const [x, z, dial] = [state.x, state.z, state.blipX];
            remember();
            tap();
            wait(0.45);
            check(state.tuning < 0 && !state.contacts, 'cancelled alignment earned a tape');
            enter();
            wait(0.24, { x: 1 });
            check(state.blipX > dial + 0.1, 'dial did not move');
            resume(0);
            check(!state.driving && distance(x, z) < 0.04, 'unsafe field checkpoint');
            enter();
            check(state.blipX === dial, 'partial alignment lost');
        }

        // The cross is the measured error from the white ring. Follow the
        // three linkages: straight, diagonal and azimuth/radius.
        const move = (d) => (Math.abs(d) < 0.034 ? 0 : -Math.sign(d));
        for (let j = 0; j < 5 * hz && !state.alignment; j++) {
            let x = state.blipX,
                y = state.blipY;
            if (i === 1) [x, y] = [x + y, y - x];
            if (i === 2) {
                const a = Math.atan2(x - 0.53, y + 0.43) - Math.atan2(-0.53, 0.43);
                y = Math.hypot(x - 0.53, y + 0.43) - Math.hypot(0.53, 0.43);
                x = angle(a);
            }
            tick({ x: move(x), z: move(y) });
        }
        const before = state.contacts;
        check(state.alignment > 0 && state.alignment < 0.5 && !(before & (1 << i)), 'no lock dwell');
        for (let j = 0; j < hz && state.contacts === before; j++) tick();
        check(
            state.contacts === (before | (1 << i)) &&
                state.destination === i + 1 &&
                state.motor > 0 &&
                lastSound & (1 << 19),
            'alignment failed at ' + siteNames[i]
        );
        wait(1.3);
        check(state.tuning < 0 && !state.approach, 'stuck at console');
        look(task);
        const previous = state.replay;
        tap();
        check(
            state.replay === previous + 1 && state.replaySite === i && state.tuning < 0,
            'tape replay failed'
        );
    }

    function roverTrip() {
        guide(PIP);
        walk(5.1, -8);
        look(PIP);
        tap();
        check(state.boarding === 1 && !state.driving, 'boarded from a distance');
        remember();
        resume(0);
        check(
            Math.hypot(savedJourney[8] - state.x, savedJourney[9] - state.z) < 0.02,
            'lost on-foot position before first boarding'
        );
        walk(6.1, -6.7);
        if (!controller) {
            // Verify the chart source spans the same hills as the driving surface.
            const map = new Float32Array(game.memory.buffer, game.topography(), 119 * 134);
            check(map.every(Number.isFinite) && Math.max(...map) > 6, 'invalid survey chart');
            look(PIP);
            frame('pip');
        }
        board();
        tap({ flags: key.scan, button: pad.scan });
        guide(RIM + 1);
        for (let i = 0; i < 3; i++) tap({ flags: key.scan, button: pad.scan });
        guide(RIM);

        wait(0.6, { z: -1 });
        check(state.speed < -1, 'reverse failed');
        wait(0.6);
        wait(2.4, { z: 1 });
        check(state.speed > 4 && state.distance > 5, 'no forward travel');
        remember();
        const meters = state.distance;
        game.pause(true);
        wait(0.4, { x: 1, z: 1 });
        check(state.distance === meters, 'parked rover moved during pause');
        game.pause(false);
        wait(0.5, { z: 1 });
        check(state.distance > meters + 1, 'rover did not resume');
        resume(0);
        if (!controller) frame('cockpit', 720, 1280, 720);

        // Bright Rim, Split Peak, Keel Basin, then the clear side of the dock.
        const legs = [
            [[93, -52]],
            [
                [69, -82],
                [36, -101],
                [17, -102],
                [-6.5, -123],
            ],
            [
                [-38, -104],
                [-42, -84],
                [-94, -30],
            ],
            [
                [-48, -11],
                [-25, -11],
                [-14, -3],
                [-8.5, -2],
            ],
        ];
        for (let i = 0; i < 3; i++) {
            drive(legs[i]);
            guide(RIM + i);
            const exit = [state.x, state.z];
            // Walk around the front wheel to the station-facing panel.
            const nose = [state.x + 2.5 * Math.sin(state.heading), state.z + 2.5 * Math.cos(state.heading)];
            walk(...nose);
            look(RIM + i);
            tap();
            check(state.receiver < 0 && state.tuning < 0, 'used receiver from too far away');
            const [x, z] = terrainMarks[i];
            const face = 1 - 2.1 / Math.hypot(x, z);
            walk(x * face, z * face);
            alignReceiver(i);
            if (i === 1) {
                remember();
                resume(0);
                check(fieldCount(state) === 2, 'lost recovered tapes');
            }
            guide(PIP);
            walk(...nose);
            walk(...exit);
            board();
        }
        guide(INGRESS);
        drive(legs[3]);
        check(state.distance > 420 && fieldCount(state) === 3, 'incomplete rover circuit');
        guide(CREW);
        walk(-4.6, -2.2);
        walk(-4.6, -10.35);
        walk(0.9, -10.35);
        walk(4.2, -10.35);
        walk(4.65, -17);
        walk(6, -26.2);
        look(CREW);
        check(game.visit() === 2, 'missing crew photo invitation');
        game.setPhoto(true, 0);
        check(game.visit() === 0, 'inspection active while using camera');
        game.setPhoto(false, 0);
        const before = state.project(CREW).slice();
        frame('crew-photo', 720, 1280, 720);
        check(
            before.every((v, i) => Math.abs(v - state.project(CREW)[i]) < 0.001),
            'camera not restored'
        );
        state.portrait = true;
        walk(4.65, -17);
        guide(INGRESS);
        walk(4.2, -10.35);
        walk(1.5, -10.35);
        walk(0.25, -7);
        walk(0, -2.2);
    }

    function expedition() {
        walk(0, 17.3);
        walk(0, 9.3);
        walk(0, 1.19);
        if (!controller) {
            // A save before the midpoint must restore safely inside, even
            // if the transfer had since placed the player on the surface.
            aim(EGRESS);
            tap();
            wait(0.4);
            remember();
            wait(1.4);
            check(state.outside && state.cycle, 'never reached surface');
            resume(0);
            check(!state.outside && !state.cycle, 'resumed inside an active transfer');
            walk(0, 1.19);
        }
        tool(SCANNER);
        tap({ flags: key.crouch, button: pad.crouch });
        wait(0.5);
        airlock(true);
        if (!controller) {
            frame('surface', 720, 1280, 720);
            explore();
        }
        powerBeacon();
        if (hz === 60) {
            // Returning indoors during the approach is safe. The lander
            // must still advance and remain in flight across a reload.
            walk(1.75, -1.3);
            airlock(false);
            check(state.flight > savedFlight + 4, 'flight froze on reentry');
            remember();
            resume(0);
            check(!state.outside && state.flight > savedFlight, 'lost indoor flight');
            airlock(true);
        }
        landing();
        airlock(false);
        wait(4);
        check(!state.outside && state.flight === 55, 'flight did not settle');
        remember();
        resume(0);
        check(
            !state.outside &&
                state.stage === 4 &&
                state.amps === 24 &&
                state.done(BEACON) &&
                state.flight === 55 &&
                state.contacts === 7 &&
                state.doors.every((v) => v === 1),
            'station lost power after EVA'
        );
        guide(EGRESS);
        for (let section = 0; section <= 4; ++section)
            check(
                work(state, section).every((row) => row[0]),
                'unfinished checklist in section ' + section
            );
        if (!controller) frame('home');
        // Footfalls, tool rejection, thread, ratchet, touchdown and beacon.
        for (const id of [1, 7, 11, 12, 14, 19]) check(outdoorEvents & (1 << id), 'missing EVA sound ' + id);
    }

    function play(padOnly, rate) {
        controller = padOnly;
        hz = rate;
        route = (controller ? 'Observatory gamepad' : 'Glasshouse keyboard/mouse') + ' @ ' + hz + ' Hz';
        events = outdoorEvents = peak = 0;
        stereo = false;
        serviceDock();
        airPlant();
        operations();
        expansion();
        surveyBay();
        expedition();
        check(listCount(state) === surveyTotal(state), 'lost survey after EVA');
        check(peak > 1000 && stereo, 'empty or mono PCM');
        // Switch, power, hatch, finish, wrench, ARC pulse and repair events.
        for (const id of [2, 3, 4, 6, 12, 18, 19]) check(events & (1 << id), 'missing sound event ' + id);
        console.log(
            route +
                ' passed including ' +
                surveyName(state) +
                ' ' +
                surveyCount(state) +
                ', EVA, landing, ' +
                Math.round(state.distance) +
                ' m drive, 3 tapes, checkpoints, stereo PCM peak ' +
                peak
        );
    }
    check(game.checkpointRoom() === -1, 'unexpected initial checkpoint');
    // Glasshouse is driven by keyboard/mouse, Observatory by gamepad packets.
    play(false, 30);
    play(true, 15);
    play(true, 60);
    console.log(frameCount + ' nonblank WebGL frames checked. Input rates are not rendering benchmarks.');
    for (const rate of [32000, 44100, 48000]) await checkWorklet(rate);
    console.log('Stereo AudioWorklet passed at 32, 44.1 and 48 kHz. Radio clips 7–15 decoded.');
    return frames;
};
