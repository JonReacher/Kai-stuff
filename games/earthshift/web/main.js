const SAVE_KEY = 'earthshift.relay09.shift.v1';
const PREF_KEY = 'earthshift.relay09.prefs.v1';
const PIN_KEY = 'earthshift.relay09.locker.v1';
function stored(key) {
    try {
        return JSON.parse(localStorage.getItem(key));
    } catch {
        return null;
    }
}
function readSettings() {
    const s = { ...preferences },
        saved = stored(PREF_KEY);
    if (!saved) return s;
    for (const group of groups)
        for (const [k, , options] of group) {
            const v = saved[k];
            if (typeof v !== typeof s[k]) continue;
            if (
                !options ||
                (typeof options[0] === 'string'
                    ? Number.isInteger(v) && v >= 0 && v < options.length
                    : Number.isFinite(v) && v >= options[0] && v <= options[1])
            )
                s[k] = v;
        }
    return s;
}
function report(error) {
    console.error(error);
    const el = $('#failure');
    el.innerHTML = '<strong>Relay offline</strong><pre></pre><button>Reload station</button>';
    el.querySelector('pre').textContent = error?.message || String(error);
    el.querySelector('button').onclick = () => location.reload();
    el.hidden = false;
}
function atmosphere(app) {
    // A handful of particles suspended in the window light. The full scene
    // remains still, including the horizon and the instrument on the table.
    const grain = document.createElement('canvas');
    grain.width = grain.height = 128;
    const pen = grain.getContext('2d');
    const img = pen.createImageData(128, 128);
    for (let i = 0; i < img.data.length; i += 4) {
        img.data[i] = img.data[i + 1] = img.data[i + 2] = Math.random() * 255;
        img.data[i + 3] = 255;
    }
    pen.putImageData(img, 0, 0);
    $('#grain').style.backgroundImage = 'url(' + grain.toDataURL() + ')';
    if (reducedMotion) return;
    const canvas = $('#motes'),
        c = canvas.getContext('2d');
    const sparks = Array.from({ length: 49 }, () => [
        0.32 + Math.random() * 0.61,
        0.18 + Math.random() * 0.63,
        Math.random() * 9,
        Math.random(),
    ]);
    let last = 0;
    return (now) => {
        if (app.mode !== 'title' || app.menu.section || document.hidden || now - last < 78) return;
        last = now;
        const w = Math.min(960, innerWidth),
            h = Math.round((w * innerHeight) / innerWidth);
        if (canvas.width !== w || canvas.height !== h) {
            canvas.width = w;
            canvas.height = h;
        }
        c.clearRect(0, 0, w, h);
        c.fillStyle = '#dbf4ff';
        for (const [u, v, f, b] of sparks) {
            const x = w * (u + 0.014 * Math.cos(now * 0.00014 + f)),
                y = h * (v + 0.031 * Math.sin(now * 0.00012 + f * b));
            c.globalAlpha = (0.22 + 0.2 * Math.sin(now * 0.0009 + f * 2)) * b;
            c.beginPath();
            c.arc(x, y, 0.4 + b * 1.02, 0, Math.PI * 2);
            c.fill();
        }
    };
}

class Application {
    constructor() {
        this.mode = 'title';
        this.settings = readSettings();
        this.canvas = $('#view');
        this.motes = atmosphere(this);
        this.last = 0;
        this.pacer = new FramePacer();
        this.frames = 0;
        this.elapsed = 0;
        this.fps = 0;
        this.saving = 0;
        this.print = null;
        this.photo = false;
        this.saveFailed = false;
        this.zoom = 0;
        this.menu = new Menu(this);
        this.files = new ShiftFiles(this);
        this.menu.utilities();
        this.canvas.addEventListener('webglcontextlost', (e) => {
            e.preventDefault();
            if (this.mode === 'play') this.pause();
            this.notify('Graphics interrupted. Waiting for the display…', 20000);
        });
        this.canvas.addEventListener('webglcontextrestored', () => location.reload());
        document.addEventListener('visibilitychange', () => {
            if (document.hidden) {
                if (this.mode === 'play') this.pause();
                this.sound?.ctx?.suspend().catch(() => {});
            } else if (this.sound?.ctx) this.sound.unlock();
        });
        window.addEventListener('pagehide', (e) => {
            if (this.mode === 'play') this.save();
            if (!e.persisted) this.sound?.dispose();
        });
        window.addEventListener('blur', () => {
            if (this.mode === 'play') this.pause();
        });
    }
    async init() {
        this.engine = await initEngine(this.canvas);
        this.game = this.engine.game;
        this.budget = new FrameBudget(this.engine.gl, this.settings);
        this.s = telemetry(this.game);
        this.sound = new SoundDesk(this.engine, this.settings);
        this.log = new ShiftLog(this);
        this.hud = new Visor(this);
        this.input = new Controls(this);
        this.load();
        await this.loadPhoto();
        this.apply(false);
        this.menu.root();
        this.menu.utilities();
        this.frame = this.frame.bind(this);
        requestAnimationFrame(this.frame);
    }
    load() {
        const save = stored(SAVE_KEY);
        if (
            !save ||
            !Array.isArray(save.point) ||
            save.point.length !== this.game.checkpointSize() ||
            !save.point.every((v) => Number.isInteger(v) && v >= 0 && v <= 255)
        )
            return;
        new Uint8Array(this.game.memory.buffer, this.game.checkpointBuffer(), save.point.length).set(
            save.point
        );
        if (this.game.checkpointRoom() >= 0) {
            const flags = new DataView(Uint8Array.from(save.point).buffer).getUint32(0, true);
            save.outside = !!(flags & (1 << 26));
            save.complete = !!(flags & (1 << 13));
            if (!Number.isFinite(save.flight) || save.flight < 0 || save.flight > 55) save.flight = 0;
            if (!Number.isInteger(save.seen)) save.seen = 0;
            this.saved = save;
            this.savedText = JSON.stringify(save);
        }
    }
    hasSave() {
        return !!this.saved;
    }
    async loadPhoto() {
        const img = await readPrint(stored(PIN_KEY));
        if (img) {
            this.pin = img;
            this.engine.pin(img);
        }
    }
    pinPhoto() {
        const paper = document.createElement('canvas');
        const image = this.print.canvas;
        const ratio = Math.min(1, 780 / Math.max(image.width, image.height));
        paper.width = Math.round(image.width * ratio);
        paper.height = Math.round(image.height * ratio);
        const ctx = paper.getContext('2d');
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(image, 0, 0, paper.width, paper.height);
        this.pin = paper;
        this.engine.pin(paper);
        this.attached = true;
        this.menu.content(1);
        try {
            localStorage.setItem(PIN_KEY, JSON.stringify(paper.toDataURL('image/jpeg', 0.88)));
            this.notify('Pinned to locker B / 16 for the next shift');
        } catch {
            this.notify('Pinned for this session only');
        }
    }
    unpin() {
        try {
            localStorage.removeItem(PIN_KEY);
        } catch {
            this.notify('Storage unavailable. Removed for this session.');
        }
        this.pin = null;
        this.attached = false;
        this.engine.pin(null);
        this.resume();
    }
    save() {
        const game = this.game;
        const start = game.save();
        if (game.checkpointRoom() < 0) return false;
        const point = [...new Uint8Array(game.memory.buffer, start, game.checkpointSize())];
        this.saved = {
            point,
            seen: this.log.seen,
            complete: !!this.s.complete,
            outside: !!this.s.outside,
            flight: this.s.flight,
            survey: this.s.survey,
            radio: this.sound.archive(),
            heard: this.sound.heard,
            portrait: !!this.s.portrait,
        };
        if (this.s.rangeOpen)
            this.saved.journey = [...new Float32Array(game.memory.buffer, game.journey(), 17)];
        if (this.log.trail.length) this.saved.trail = this.log.trail.slice();
        const json = JSON.stringify(this.saved);
        if (json === this.savedText && !this.saveFailed) return true;
        try {
            localStorage.setItem(SAVE_KEY, json);
            this.savedText = json;
            this.saveFailed = false;
            return true;
        } catch {
            if (!this.saveFailed)
                this.notify('Storage is unavailable. Progress will last for this session only.', 6500);
            this.saveFailed = true;
            return false;
        }
    }
    saveLabel() {
        if (!this.hasSave()) return '';
        if (this.saved.outside)
            return this.saved.journey?.[4] ? 'Surface / Survey range' : 'Surface / Landing pad 07';
        const r = this.game.checkpointRoom();
        return 'Bay ' + two(r + 1) + ' / ' + stationName(r, this.game.checkpointChoice());
    }
    locationName() {
        if (this.s.outside)
            return this.s.driving
                ? 'Surface / PIP 02'
                : this.s.departed
                  ? 'Surface / Survey range'
                  : 'Surface / Landing pad 07';
        return 'Bay ' + two(this.s.bay + 1) + ' / ' + stationName(this.s.bay, this.s.choice);
    }
    apply(store = true) {
        const p = this.settings;
        if (this.requested !== p.quality || this.limit !== p.cap) {
            this.requested = p.quality;
            this.limit = p.cap;
            this.budget.reset();
        }
        this.config();
        this.sound?.levels();
        this.menu.utilities();
        if (store) {
            try {
                localStorage.setItem(PREF_KEY, JSON.stringify(p));
            } catch {
                this.notify('Settings active for this session');
            }
        }
    }
    config() {
        const p = this.settings;
        this.actual = this.budget.preset;
        this.game.config(
            this.actual,
            this.budget.limit,
            p.sensitivity,
            p.fov,
            p.bob,
            p.interference,
            p.vibration
        );
    }
    notify(text, time = 2300) {
        const el = $('#notice');
        el.textContent = text;
        el.classList.add('show');
        clearTimeout(this.messageTime);
        this.messageTime = setTimeout(() => el.classList.remove('show'), time);
    }
    mute() {
        this.settings.mute = !this.settings.mute;
        if (!this.settings.mute) this.sound?.unlock();
        this.apply();
        if (this.mode === 'play') this.notify(this.settings.mute ? 'Audio muted' : 'Audio on');
    }
    async fullscreen() {
        try {
            if (document.fullscreenElement) await document.exitFullscreen();
            else await document.documentElement.requestFullscreen();
        } catch {
            this.notify('Fullscreen is unavailable in this browser view');
        }
    }
    setMode(next) {
        this.mode = next;
        document.body.className = next;
        $('#visor').hidden = next !== 'play';
        $('#touch').hidden = next !== 'play' || !this.input.touch;
        this.menu.hide();
        this.input.clear();
        this.last = 0;
        this.pacer.reset();
        this.elapsed = this.frames = 0;
        if (next === 'play') {
            this.canvas.focus({ preventScroll: true });
            this.input.enter();
        } else {
            if (document.pointerLockElement) document.exitPointerLock();
            this.menu.root();
        }
    }
    begin(resume = false) {
        this.game.start(resume, resume ? this.saved.flight : 0);
        this.game.catalogue(resume && Number.isInteger(this.saved.survey) ? this.saved.survey : 0);
        const road = resume && this.saved.journey;
        if (Array.isArray(road) && road.length === 17 && road.every(Number.isFinite)) {
            new Float32Array(this.game.memory.buffer, this.game.journey(), 17).set(road);
            this.game.resumeJourney();
        }
        this.photo = false;
        this.zoom = 0;
        this.s.update();
        this.s.portrait = !!(resume && this.saved.portrait && this.s.contacts === 7);
        this.log.start(resume ? this.saved : null);
        this.sound.pause(false);
        this.hud.reset();
        this.apply(false);
        this.save();
        this.setMode('play');
        this.transition();
    }
    transition() {
        const el = $('#fade');
        el.animate?.([{ opacity: 1 }, { opacity: 0 }], {
            duration: reducedMotion ? 100 : 650,
            easing: 'ease-out',
        });
    }
    pause(section = '') {
        if (this.mode !== 'play') return;
        this.capture = false;
        this.game.pause(true);
        this.save();
        this.sound.pause(true);
        this.setMode('paused');
        if (section) this.menu.open(section, true);
    }
    resume() {
        this.game.pause(false);
        this.sound.pause(false);
        this.setMode('play');
    }
    end() {
        this.save();
        this.sound.reset();
        this.setMode('title');
        this.transition();
    }
    camera(value) {
        if (this.s.caseOpen || this.s.lift > 0.1 || this.s.cycle || this.s.tuning >= 0) return;
        this.photo = value;
        this.zoom = 0;
        this.game.setPhoto(value, 0);
    }
    inspect() {
        const crew = this.game.visit();
        if (crew) {
            if (crew === 1) this.game.salute();
            else this.photograph(true);
            return true;
        }
        const which = this.game.inspect();
        if (which === 2) this.log.transmit(10, 0.1);
        else if (which === 1) this.pause('locker');
        return !!which;
    }
    magnify(dir) {
        this.zoom = Math.max(0, Math.min(5, this.zoom + dir));
        this.game.setPhoto(true, this.zoom);
    }
    photograph(group = false) {
        if ((!this.photo && !group) || this.s.cycle) return;
        this.group = group;
        this.capture = true;
        this.sound.beep(8);
    }
    makePrint() {
        this.capture = false;
        const label = this.group
            ? 'LARK 07   /   RELAY 09     ·     CREW HANDOVER'
            : 'LRS 09   /   ' + this.locationName().toUpperCase();
        this.print = new FieldPrint(this.canvas, label);
        if (this.group) this.s.portrait = true;
        this.attached = false;
        this.pause('print');
    }
    download() {
        this.print.canvas.toBlob((blob) => {
            if (!blob) return this.notify('Unable to export photograph');
            const label = this.group ? 'Crew-Handover' : this.locationName().replace(/[^a-z0-9]+/gi, '-');
            saveFile(blob, 'Earthshift-' + label + '.png');
        });
    }
    size() {
        const canvas = this.canvas;
        const dpr = Math.min(devicePixelRatio || 1, 2);
        const print = this.actual === 0 ? 720 : 1080;
        if (this.capture && this.group) {
            canvas.width = (print * 16) / 9;
            canvas.height = print;
            return;
        }
        const limit = this.budget.height;
        const scale = this.capture
            ? Math.min(print / innerHeight, (print * 16) / 9 / innerWidth)
            : Math.min(dpr, limit / innerHeight, 2240 / innerWidth);
        const w = Math.max(1, Math.round(innerWidth * scale)),
            h = Math.max(1, Math.round(innerHeight * scale));
        if (canvas.width !== w || canvas.height !== h) {
            canvas.width = w;
            canvas.height = h;
        }
    }
    sealed() {
        const p = this.s.cycle;
        if (!p) {
            this.previewed = false;
            return false;
        }
        const covered = lockOpacity(p) === 1;
        const ready = !this.s.leaving || this.game.prepareSurface(covered);
        this.s.refresh();
        if (!covered) return false;
        // Warm the first view through the far door once. Until the seal
        // opens, only sound, the pressure display and simulation need to run.
        if (p >= 0.5 && ready && !this.previewed) {
            this.previewed = true;
            return false;
        }
        return true;
    }
    frame(now) {
        try {
            const ms = this.last ? Math.max(0.1, now - this.last) : 16.67;
            this.last = now;
            this.input.poll(now);
            if (this.mode === 'play' && !document.hidden) {
                const delta = Math.min(0.15, ms / 1000);
                this.input.feed();
                this.game.step(ms / 1000);
                this.s.update();
                this.log.tick(delta);
                this.sound.tick(delta, this.s.flight);
                this.input.rumble(now);
                this.saving += delta;
                if (this.saving > 0.85) {
                    this.save();
                    this.saving = 0;
                }
                if (!this.pacer.present(now, this.settings.pace, this.capture)) {
                    requestAnimationFrame(this.frame);
                    return;
                }
                if (this.sealed()) {
                    this.hud.draw(delta);
                    requestAnimationFrame(this.frame);
                    return;
                }
                // The lock contains both compilation spikes and nearly free
                // frames. Neither represents performance in a walkable room.
                const frameTime = this.s.cycle ? 0 : this.pacer.span;
                if (!this.capture && frameTime && this.budget.adjust(frameTime, this.rh)) this.config();
                this.size();
                const c = this.canvas;
                if (this.capture && this.group) {
                    this.rh = this.game.crewPhoto(c.width, c.height);
                    if (!this.rh) {
                        this.capture = false;
                        this.notify('Face the crew member and try again');
                        this.size();
                    }
                } else if (this.capture) this.rh = this.game.expose(c.width, c.height);
                if (!this.capture) this.rh = this.game.draw(c.width, c.height, frameTime);
                this.s.refresh();
                this.elapsed += frameTime;
                if (frameTime) this.frames++;
                if (this.elapsed >= 1000) {
                    this.fps = (this.frames * 1000) / this.elapsed;
                    this.elapsed = this.frames = 0;
                }
                this.hud.draw(Math.min(0.15, frameTime / 1000));
                if (this.capture) this.makePrint();
            } else this.motes?.(now);
            requestAnimationFrame(this.frame);
        } catch (error) {
            if (this.mode === 'play') this.pause();
            report(error);
        }
    }
}
const app = new Application();
app.init().catch(report);
