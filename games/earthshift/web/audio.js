// Recorded handovers are local to the terminals. Once the aerial locks,
// archived Lin and live Lin share a single, interruptible suit channel.
const messages = [
    [
        9.91,
        [0, 'Lin here. Your tools are in the case.'],
        [3.1, 'Start with the dust on the deck.'],
        [5.42, 'It gets into everything.'],
        [7.46, 'I found some in my tea.'],
    ],
    [
        6.44,
        [0, 'Intake B again. Give that screw a good turn.'],
        [3.8, 'I put a fresh filter in the drawer for you.'],
    ],
    [
        9.03,
        [0, 'Last shift. I keep finding reasons to stay.'],
        [3.72, 'I think I’ve cleaned that window three times this morning.'],
        [7.61, 'Look at it.'],
    ],
    [
        8.19,
        [0, 'Relay Nine? Oh, hello!'],
        [3.1, 'It’s Lin. I’m on the ground desk tonight.'],
        [6.02, 'I can hear those fans from here.'],
    ],
    [
        6.57,
        [0, 'You’ve got the glasshouse running!'],
        [1.75, 'Send me your seed list.'],
        [3.6, 'Please tell me there’s room for strawberries.'],
    ],
    [
        8.13,
        [0, 'Good carrier, Nine. We’re getting your first pictures now.'],
        [4.03, 'Oh, look at all those stars.'],
    ],
    [
        7.07,
        [0, 'The next crew’s on approach.'],
        [2, 'Would you mind switching the landing lights on?'],
        [4.8, 'Just outside the dock.'],
    ],
    [6.04, [0, 'Two kinds of strawberries?'], [2.14, 'Oh, you remembered.'], [3.98, 'That’s made my day.']],
    [
        6.01,
        [0, 'I can see Orion out of my window, too.'],
        [3.01, 'Funny, isn’t it?'],
        [4.08, 'Same three stars.'],
    ],
    [
        7.34,
        [0, 'They’re down.'],
        [1.56, 'Message from the crew.'],
        [3.16, '“Thank you for leaving the light on.”'],
        [5.52, 'Good work, Nine.'],
    ],
    [
        6.61,
        [0, 'Our first antenna crew.'],
        [2.18, 'That’s me in the middle.'],
        [3.72, 'That suit was three sizes too big.'],
    ],
    [
        9.19,
        [0, 'Take Pip if you like.'],
        [1.62, 'The little orange rover by the lock.'],
        [4.35, 'We left three receivers out there.'],
        [6.89, 'I wonder if the tapes still play.'],
    ],
    [
        9.48,
        [0, 'Bright Rim, survey day one.'],
        [2.68, 'I promised my sister I’d wave when she saw the moon tonight.'],
        [6.78, 'Right.'],
        [8.21, 'I’m waving.'],
    ],
    [
        9.65,
        [0, 'Split Peak, day nine.'],
        [2.6, 'There’s a little dent in the dish.'],
        [4.38, 'That was the spanner.'],
        [6.49, 'Didn’t expect it to go quite that far.'],
    ],
    [
        9.9,
        [0, 'Keel Basin, day nineteen.'],
        [2.95, 'We took a picture of the three of us.'],
        [5.02, 'I put the camera on a rock and ran.'],
        [8.36, 'Just made it.'],
    ],
    [
        10.5,
        [0, 'You know, I used to wonder about the next person'],
        [3.09, 'who’d come along and play those tapes.'],
        [5.97, 'I didn’t know it would be you.'],
        [8.46, 'Thanks for going out there, Nine.'],
    ],
];

const recordingNames = [
    'Dust on the deck',
    'Intake B',
    'One last look',
    'Earth link',
    'Room for strawberries',
    'First pictures',
    'Approach lights',
    'Seed list',
    'Orion',
    'Touchdown',
    'Three sizes too big',
    'Take Pip',
    'Day 01 · Bright Rim',
    'Day 09 · Split Peak',
    'Day 19 · Keel Basin',
    'The next person',
];
const radioLabel = (id) => (id >= 12 && id <= 14 ? 'Mare ’94' : id < 3 || id === 10 ? 'Recording' : 'Earth');

class SoundDesk {
    constructor(engine, settings) {
        this.engine = engine;
        this.settings = settings;
        this.library = new Map();
        this.queue = [];
        this.heard = 0;
        this.mixerReady = false;
        this.suspended = false;
        this.outside = false;
    }
    // This entry point runs directly in the user gesture. Enabling sound
    // never blocks play, including on browsers that prohibit autoplay.
    unlock() {
        if (this.failed) return;
        if (this.ctx) {
            if (this.ctx.state !== 'running' && !document.hidden) this.ctx.resume().catch(() => {});
            return;
        }
        try {
            try {
                this.ctx = new AudioContext({ sampleRate: 32000 });
            } catch {
                this.ctx = new AudioContext();
            }
            const c = this.ctx;
            this.master = c.createGain();
            this.master.connect(c.destination);
            this.deck = c.createGain();
            this.deck.connect(this.master);
            this.radiobus = c.createGain();
            this.radiobus.connect(this.master);
            this.scorebus = c.createGain();
            this.scorebus.connect(this.master);
            this.levels();
            this.initialize().catch((error) => console.warn('Suit audio unavailable', error));
        } catch {
            this.failed = true;
        }
    }
    async initialize() {
        const module = await WebAssembly.compile(decode64(embedded.mix));
        const c = this.ctx;
        const size = this.engine.soundSize;
        if (c.audioWorklet && typeof AudioWorkletNode === 'function') {
            const blob = new Blob([embedded.worklet], { type: 'text/javascript' });
            const url = URL.createObjectURL(blob);
            try {
                await c.audioWorklet.addModule(url);
                this.node = new AudioWorkletNode(c, 'relay-deck', {
                    numberOfInputs: 0,
                    numberOfOutputs: 1,
                    outputChannelCount: [2],
                    processorOptions: { module, size, initial: this.controls().slice() },
                });
                this.node.connect(this.deck);
            } catch {
                // Insecure HTTP and a few local file configurations do not
                // permit worklets. Schedule the same PCM in short buffers.
            } finally {
                URL.revokeObjectURL(url);
            }
        }
        if (!this.node) {
            const mix = new WebAssembly.Instance(module).exports;
            mix._initialize();
            this.local = new Uint32Array(mix.memory.buffer, mix.init(), size / 4);
            let next = c.currentTime;
            this.fill = () => {
                if (c.state !== 'running' || document.hidden) return;
                next = Math.max(next, c.currentTime);
                while (next < c.currentTime + 0.12) {
                    const n = 1024,
                        data = new Int16Array(mix.memory.buffer, mix.buffer(n), n * 2);
                    const pcm = c.createBuffer(2, n, 32000);
                    const l = pcm.getChannelData(0),
                        r = pcm.getChannelData(1);
                    for (let i = 0; i < n; i++) {
                        l[i] = data[i * 2] / 32768;
                        r[i] = data[i * 2 + 1] / 32768;
                    }
                    const src = c.createBufferSource();
                    src.buffer = pcm;
                    src.connect(this.deck);
                    src.start(next);
                    next += n / 32000;
                }
            };
            this.timer = setInterval(this.fill, 45);
        }
        this.mixerReady = true;
        this.publish();
        this.load('lin0');
    }
    controls() {
        const { game, soundSize } = this.engine;
        return new Uint32Array(game.memory.buffer, game.sound(), soundSize / 4);
    }
    publish() {
        if (!this.mixerReady) return;
        const data = this.controls();
        // Structured cloning a view also copies the entire backing buffer.
        // Send only the mixer controls, never the WebAssembly heap.
        if (this.node) this.node.port.postMessage(data.slice());
        else {
            const pending = this.local[0];
            this.local.set(data);
            this.local[0] |= pending;
        }
    }
    levels() {
        if (!this.master) return;
        const s = this.settings,
            t = this.ctx.currentTime;
        this.master.gain.setTargetAtTime(s.mute ? 0 : s.volume, t, 0.018);
        this.radiobus.gain.setTargetAtTime(s.voice * 0.83, t, 0.03);
        this.scorebus.gain.setTargetAtTime(s.music * (this.current ? 0.42 : 0.78), t, 0.17);
        this.deck.gain.setTargetAtTime(this.suspended ? 0.28 : this.current ? 0.58 : 1, t, 0.09);
    }
    beep(id = 0) {
        this.engine.game.beep(id);
        this.publish();
    }
    load(key) {
        if (!this.ctx) return Promise.resolve(null);
        if (!this.library.has(key)) {
            this.library.set(
                key,
                this.ctx.decodeAudioData(decode64(embedded[key]).buffer).catch(() => null)
            );
        }
        return this.library.get(key);
    }
    async begin(clip) {
        const buffer = await this.load(clip.key);
        if (
            !buffer ||
            this.suspended ||
            clip.source ||
            (clip !== this.current && clip !== this.score) ||
            clip.time >= buffer.duration
        )
            return;
        const src = this.ctx.createBufferSource();
        src.buffer = buffer;
        src.connect(clip === this.score ? this.scorebus : this.radiobus);
        clip.start = this.ctx.currentTime - clip.time;
        clip.stall = 0;
        clip.source = src;
        src.start(0, Math.max(0, clip.time));
    }
    halt(clip) {
        if (!clip?.source) return;
        clip.time = Math.max(clip.time, this.ctx.currentTime - clip.start);
        clip.source.stop();
        clip.source = null;
    }
    reset() {
        this.halt(this.current);
        this.halt(this.score);
        this.current = this.score = null;
        this.queue = [];
        this.levels();
    }
    dispose() {
        this.mixerReady = false;
        clearInterval(this.timer);
        this.node?.port.close();
        this.node?.disconnect();
        this.ctx?.close().catch(() => {});
    }
    pause(on) {
        this.suspended = on;
        for (const clip of [this.current, this.score]) {
            if (!clip) continue;
            if (on) this.halt(clip);
            else this.begin(clip);
        }
        this.levels();
        this.publish();
    }
    archive() {
        const clips = this.current ? [this.current, ...this.queue] : this.queue;
        return clips.map(({ id, delay, time }) => [id, Math.max(0, delay), time]);
    }
    restore(saved) {
        if (!Array.isArray(saved)) return;
        for (const row of saved.slice(0, messages.length)) {
            if (!Array.isArray(row)) continue;
            const [id, delay, time] = row;
            if (
                !Number.isInteger(id) ||
                !messages[id] ||
                !Number.isFinite(delay) ||
                delay < 0 ||
                delay > 10 ||
                !Number.isFinite(time) ||
                time < 0 ||
                time >= messages[id][0]
            )
                continue;
            this.radio(id, delay, time);
        }
    }
    radio(id, delay = 0, time = 0) {
        if (!messages[id] || this.current?.id === id || this.queue.some((c) => c.id === id)) return;
        const key = 'lin' + id;
        this.queue.push({ id, key, delay, time });
        this.load(key);
    }
    replay(id) {
        if (!(this.heard & (1 << id))) return;
        // Keep new transmissions in order. Return to an interrupted
        // line at its original position once the playback finishes.
        if (this.current) {
            this.halt(this.current);
            this.queue.unshift(this.current);
            this.current = null;
        }
        this.queue = this.queue.filter((c) => c.id !== id);
        this.radio(id, 0.16);
        this.queue.unshift(this.queue.pop());
    }
    approach(elapsed = 0) {
        this.halt(this.score);
        this.score = { key: 'approach', time: elapsed };
        this.begin(this.score);
    }
    advance(clip, dt) {
        if (clip.source) {
            const t = this.ctx.currentTime - clip.start;
            if (t > clip.time) {
                clip.time = t;
                clip.stall = 0;
                return;
            }
            // A browser can report a running graph with a frozen clock
            // if no output device is connected. Keep captions and the
            // radio queue moving. Suppress a late burst on reconnect.
            clip.stall += dt;
            if (clip.stall < 0.45) return;
            this.halt(clip);
        }
        clip.time += dt;
    }
    tick(dt, flight) {
        if (this.suspended) return;
        if (!this.current && this.queue.length) {
            const clip = this.queue[0];
            clip.delay -= dt;
            if (clip.delay <= 0) {
                this.current = this.queue.shift();
                this.heard |= 1 << clip.id;
                if (clip.time === 0) this.engine.game.beep(13);
                this.begin(clip);
                this.levels();
            }
        }
        if (this.current) {
            const clip = this.current;
            this.advance(clip, dt);
            if (clip.time > messages[clip.id][0]) {
                this.halt(clip);
                this.current = null;
                this.levels();
            }
        }
        if (this.score) {
            this.advance(this.score, dt);
            if (Math.abs(this.score.time - flight) > 0.75 && flight < 52) this.approach(flight);
            else if (this.score.time > 52.5) this.score = null;
        }
        this.publish();
    }
    caption() {
        const c = this.current;
        if (!c || !this.settings.captions) return null;
        const rows = messages[c.id];
        let line = rows[1][1];
        for (let i = 2; i < rows.length; ++i) {
            if (c.time >= rows[i][0]) line = rows[i][1];
        }
        const label = 'LIN   /   ' + radioLabel(c.id).toUpperCase();
        return [label, line];
    }
}
