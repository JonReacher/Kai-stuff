// Keyboard, mouse, standard gamepad and touch all feed a single Input packet.
// Hold state is cleared on focus changes. Press/release pairs between two
// presents are still delivered to the simulation as a single edge.
class Controls {
    constructor(app) {
        this.app = app;
        this.keys = new Set();
        this.buttons = 0;
        this.padButtons = 0;
        this.padIndex = -1;
        this.lastRumble = 0;
        this.stickHeld = false;
        this.usingPad = false;
        this.touch = matchMedia('(pointer:coarse) and (hover:none)').matches;
        this.pointerAvailable = true;
        this.clear();
        const canvas = app.canvas;
        window.addEventListener('keydown', (e) => this.keyboard(e));
        window.addEventListener('keyup', (e) => {
            this.keys.delete(e.code);
        });
        document.addEventListener(
            'pointerdown',
            (e) => {
                if (e.pointerType === 'touch') this.touchMode(true);
                else if (e.pointerType === 'mouse') this.touchMode(false);
                this.padMode(false);
            },
            true
        );
        document.addEventListener('pointerlockchange', () => {
            if (document.pointerLockElement === canvas) {
                // A late grant can arrive after the player opened their work order.
                if (app.mode !== 'play' || app.settings.drag) {
                    this.locked = false;
                    document.exitPointerLock();
                    return;
                }
                this.locked = true;
                this.dx = this.dy = 0;
            } else if (this.locked) {
                this.locked = false;
                if (app.mode === 'play') app.pause();
            }
        });
        document.addEventListener('pointerlockerror', () => this.rejectLock());
        canvas.addEventListener('contextmenu', (e) => e.preventDefault());
        canvas.addEventListener(
            'wheel',
            (e) => {
                e.preventDefault();
                if (app.mode !== 'play') return;
                if (app.photo) app.magnify(-Math.sign(e.deltaY));
                else if (!app.s.caseOpen) this.cycle = Math.sign(e.deltaY);
                else this.flags |= e.deltaY > 0 ? 8192 : 4096;
            },
            { passive: false }
        );
        canvas.addEventListener('mousedown', (e) => this.mouseDown(e));
        document.addEventListener('mousemove', (e) => this.mouseMove(e));
        document.addEventListener('mouseup', (e) => this.mouseUp(e));
        canvas.addEventListener('auxclick', (e) => e.preventDefault());
        this.installTouch();
    }
    clear() {
        this.keys.clear();
        this.dx = this.dy = this.slot = this.flags = this.cycle = this.buttons = 0;
        this.touchX = this.touchZ = 0;
        this.touchHold = this.touchFocus = false;
        this.drag = null;
        this.touchLook = this.joystick = null;
        this.pad = null;
        this.locked = false;
        this.rtInhibit = true;
        for (const el of document.querySelectorAll('#touch .down')) el.classList.remove('down');
        const stick = $('#move-stick');
        if (stick) stick.style.transform = '';
    }
    enter() {
        if (this.touch || this.usingPad || this.app.settings.drag || !this.pointerAvailable) return;
        const c = this.app.canvas;
        if (document.pointerLockElement === c) {
            this.locked = true;
            return;
        }
        try {
            const promise = c.requestPointerLock();
            promise?.catch(() => this.rejectLock());
        } catch {
            this.rejectLock();
        }
    }
    rejectLock() {
        if (this.app.mode !== 'play' || this.locked || !this.pointerAvailable) return;
        this.pointerAvailable = false;
        this.app.notify('Drag to look · Click to use · Arrow keys also turn', 4600);
    }
    padMode(value) {
        if (value === this.usingPad) return;
        this.usingPad = value;
        if (value) this.touchMode(false);
        else {
            // Clear the stick axes immediately and send a release to the
            // native edge detector before the same button is used again.
            this.pad = null;
            this.releasePad = true;
            this.stickHeld = false;
        }
        this.app.menu.hints();
    }
    touchMode(value) {
        if (this.touch === value) return;
        this.touch = value;
        $('#touch').hidden = !value || this.app.mode !== 'play';
        this.app.menu.hints();
    }
    layout() {
        const a = this.app,
            s = a.s;
        const mode = a.photo
            ? 'camera'
            : s.caseOpen
              ? 'kit'
              : s.tuning >= 0
                ? 'dial'
                : s.driving
                  ? 'rover'
                  : 'suit';
        if (mode === this.layoutMode && this.layoutRange === s.rangeOpen) return;
        this.layoutMode = mode;
        this.layoutRange = s.rangeOpen;
        const menu = $('#touch');
        menu.dataset.mode = mode;
        const set = (id, img, label) => {
            const b = $('#ts-' + id);
            b.innerHTML = icon(img);
            b.setAttribute('aria-label', label);
        };
        set(
            'case',
            a.photo ? 'plus' : s.caseOpen ? 'close' : s.driving ? 'list' : 'case',
            a.photo ? 'Zoom in' : s.caseOpen ? 'Close case' : s.driving ? 'Survey map' : 'Open tool case'
        );
        set(
            'scan',
            a.photo ? 'minus' : 'scan',
            a.photo ? 'Zoom out' : s.driving ? 'Next destination' : 'Scanner'
        );
        set('photo', a.photo ? 'close' : 'photo', a.photo ? 'Close camera' : 'Camera');
        set(
            'act',
            a.photo ? 'photo' : s.tuning >= 0 ? 'exit' : 'use',
            a.photo
                ? 'Take photograph'
                : s.tuning >= 0
                  ? 'Exit receiver'
                  : s.driving
                    ? 'Brake or step out'
                    : 'Use'
        );
        set('low', s.driving ? 'target' : 'low', s.driving ? 'Center view' : 'Toggle crouch');
        set('work', 'list', s.outside && s.rangeOpen ? 'Survey map' : 'Work order');
    }
    contextual() {
        const a = this.app,
            s = a.s;
        if (s.caseOpen) {
            this.flags |= 16384;
            return false;
        }
        if (a.photo) {
            a.photograph();
            return false;
        }
        if (a.inspect()) return false;
        if (s.specimen >= 0 && s.tool !== 1) {
            this.flags |= 32;
            return false;
        }
        if (s.needed && s.tool !== s.needed) {
            this.slot = s.slot(s.needed);
            return false;
        }
        this.flags |= 2;
        return true;
    }
    keyboard(e) {
        // The menu may have resumed play earlier in this same event.
        if (e.defaultPrevented || e.isComposing) return;
        const a = this.app,
            code = e.code;
        if (e.metaKey || e.altKey || (e.ctrlKey && !code.startsWith('Control') && a.mode !== 'play')) return;
        if (!e.repeat && (code === 'F11' || code === 'KeyM' || code === 'F2' || code === 'F3')) {
            e.preventDefault();
            if (code === 'F11') a.fullscreen();
            if (code === 'KeyM') a.mute();
            if (code === 'F2') {
                a.settings.quality = (a.settings.quality + 1) % 4;
                a.apply();
                a.notify('Graphics · ' + qualityNames[a.settings.quality]);
            }
            if (code === 'F3') {
                a.settings.meter = !a.settings.meter;
                a.apply();
            }
            return;
        }
        if (a.mode !== 'play') return;
        if (!(code.startsWith('F') && code.length < 4)) e.preventDefault();
        if (e.repeat) return;
        this.padMode(false);
        this.keys.add(code);
        const s = a.s;
        if (code === 'Escape' || code === 'KeyK') {
            if (s.caseOpen) this.flags |= 32768;
            else if (a.photo) a.camera(false);
            else a.pause();
            return;
        }
        if (code === 'KeyJ') {
            a.pause('order');
            return;
        }
        if (code === 'F1') {
            e.preventDefault();
            a.pause('manual');
            return;
        }
        if (code === 'KeyP') {
            a.camera(!a.photo);
            return;
        }
        if (code === 'KeyH') {
            a.hud.locate();
            return;
        }
        if (code === 'KeyE' || code === 'Space') {
            if (!this.contextual()) this.keys.delete(code);
            return;
        }
        if (code === 'Enter') {
            if (a.photo) a.photograph();
            else this.flags |= 16384;
            return;
        }
        const num = Number(code.replace(/^(Digit|Numpad)/, ''));
        if (num >= 1 && num <= 6) this.slot = num;
        if (s.caseOpen) {
            if (code === 'KeyX') this.flags |= 512;
            if (['KeyW', 'ArrowUp'].includes(code)) this.flags |= 1024;
            if (['KeyS', 'ArrowDown'].includes(code)) this.flags |= 2048;
            if (['KeyA', 'ArrowLeft'].includes(code)) this.flags |= 4096;
            if (['KeyD', 'ArrowRight'].includes(code)) this.flags |= 8192;
        }
        if (a.photo && (code === 'Minus' || code === 'Equal')) a.magnify(code === 'Minus' ? -1 : 1);
        this.flags |=
            {
                KeyC: 16,
                ControlLeft: 16,
                ControlRight: 16,
                KeyQ: 32,
                KeyR: 64,
                KeyF: 128,
                Tab: 256,
                KeyI: 256,
            }[code] || 0;
    }
    mouseDown(e) {
        const a = this.app,
            s = a.s;
        if (a.mode !== 'play' || this.touch) return;
        e.preventDefault();
        this.padMode(false);
        if (!this.locked && this.pointerAvailable && !a.settings.drag) {
            this.enter();
            return;
        }
        if (s.caseOpen && !this.locked) this.caseSlot(e.clientX, e.clientY);
        if (e.button === 2) {
            if (s.caseOpen) this.flags |= 512;
            else if (a.photo) a.magnify(a.zoom < 5 ? 1 : -5);
            else this.buttons |= 4;
        }
        if (e.button !== 0) return;
        if (!this.locked && !s.caseOpen && s.aim !== 9 && s.aim !== 10) {
            this.drag = { x: e.clientX, y: e.clientY, moved: false };
            return;
        }
        if (a.inspect()) return;
        if (a.photo) a.photograph();
        else {
            this.flags |= 2;
            this.buttons |= 1;
        }
    }
    mouseMove(e) {
        const a = this.app;
        if (a.mode !== 'play' || this.touch) return;
        if (!this.locked) {
            if (a.s.caseOpen) return this.caseSlot(e.clientX, e.clientY);
            if (this.drag) {
                if (Math.hypot(e.clientX - this.drag.x, e.clientY - this.drag.y) > 4) this.drag.moved = true;
            } else if (!(this.buttons & 1)) return;
        }
        const gain = this.locked ? 1 : 1.8;
        this.dx += e.movementX * gain;
        this.dy += e.movementY * gain;
    }
    mouseUp(e) {
        if (e.button === 0) {
            if (this.drag && !this.drag.moved && this.app.mode === 'play') {
                if (this.app.photo) this.app.photograph();
                else if (!this.app.inspect()) this.flags |= 2;
            }
            this.drag = null;
            this.buttons &= ~1;
        }
        if (e.button === 2) this.buttons &= ~4;
    }
    caseSlot(x, y) {
        // Inverse of the two physical rows projected in drawCase().
        const depth = Math.max(0.71, (0.875 * innerHeight) / innerWidth);
        const k = (innerHeight * 0.785) / (depth - 0.04);
        const col = Math.round((x - innerWidth * 0.5) / (k * 0.282)) + 1;
        const row = Math.round((y - innerHeight * 0.5 + k * 0.024) / (k * 0.219) + 0.5);
        if (col >= 0 && col < 3 && row >= 0 && row < 2) this.slot = 1 + 3 * row + col;
    }
    // Inversion applies to the camera. A downward stroke still has to pull
    // the isolator down and move a receiver just like its physical dial.
    lookSign() {
        const { settings, s } = this.app;
        return settings.invert && !s.caseOpen && !s.lever && s.tuning < 0 ? -1 : 1;
    }
    poll(time) {
        const a = this.app;
        let pads;
        try {
            pads = navigator.getGamepads?.();
        } catch {
            return;
        }
        if (!pads) return;
        let pad = pads[this.padIndex];
        if (!pad && this.padIndex >= 0) {
            if (this.usingPad && a.mode === 'play') a.pause();
            this.padMode(false);
            this.padIndex = -1;
            this.padButtons = 0;
        }
        if (!pad) {
            for (const candidate of pads) {
                if (candidate?.connected && candidate.mapping === 'standard') {
                    pad = candidate;
                    break;
                }
            }
        }
        if (!pad) return;
        this.padIndex = pad.index;
        const b = pad.buttons,
            axes = pad.axes;
        const btn = (i) => b[i]?.pressed;
        const lt = b[6]?.value || 0,
            rt = b[7]?.value || 0;
        let bits = 0;
        for (let i = 0; i < 16; ++i) if (btn(i)) bits |= 1 << i;
        const edge = bits & ~this.padButtons;
        this.padButtons = bits;
        const just = (i) => !!(edge & (1 << i));
        if (edge || axes.some((v) => Math.abs(v) > 0.28)) {
            this.padMode(true);
            a.sound.unlock();
        }
        if (!this.usingPad) return;
        if (a.mode !== 'play') {
            const nav = (cmd) => a.menu.navigate(cmd);
            const x = axes[0] || 0,
                y = axes[1] || 0;
            if (just(1) || just(9)) nav('back');
            else if (just(0) || just(7)) nav('yes');
            else if (just(4)) nav('tabBack');
            else if (just(5)) nav('tabNext');
            else if (just(12)) nav('up');
            else if (just(13)) nav('down');
            else if (just(14)) nav('left');
            else if (just(15)) nav('right');
            else if (!this.stickHeld && Math.max(Math.abs(x), Math.abs(y)) > 0.58) {
                this.stickHeld = true;
                nav(Math.abs(x) > Math.abs(y) ? (x > 0 ? 'right' : 'left') : y > 0 ? 'down' : 'up');
            }
            if (Math.abs(x) < 0.26 && Math.abs(y) < 0.26) this.stickHeld = false;
            return;
        }
        if (just(9)) {
            a.pause();
            return;
        }
        if (rt < 0.1) this.rtInhibit = false;
        if (just(7) && !this.rtInhibit && a.inspect()) return;
        if (!a.s.caseOpen) {
            if (just(12)) {
                a.pause('order');
                return;
            }
            if (just(13) || (a.photo && just(1))) {
                a.camera(!a.photo);
                return;
            }
        }
        if (a.photo) {
            if (just(7) && !this.rtInhibit) a.photograph();
            if (just(4) || just(5)) a.magnify(just(4) ? -1 : 1);
        }
        const map = [0x1000, 0x2000, 0x4000, 0x8000, 0x100, 0x200, 0, 0, 0x20, 0, 0x40, 0x80, 1, 2, 4, 8];
        let packet = 0;
        for (let i = 0; i < 16; i++) if (btn(i) && (a.s.caseOpen || (i !== 12 && i !== 13))) packet |= map[i];
        const axis = (i) => Math.round((axes[i] || 0) * 32767);
        // Do not pass the same menu-confirm press through to the suit.
        this.pad = [
            packet,
            axis(0),
            -axis(1),
            axis(2),
            -axis(3) * this.lookSign(),
            Math.round(lt * 255),
            this.rtInhibit ? 0 : Math.round(rt * 255),
        ];
        this.actuator = pad.vibrationActuator;
    }
    rumble(t) {
        const { settings, s } = this.app;
        if (
            !this.usingPad ||
            !this.actuator?.playEffect ||
            !settings.vibration ||
            t - this.lastRumble < 63 ||
            (s.motor < 0.03 && s.fineMotor < 0.03)
        )
            return;
        this.lastRumble = t;
        this.actuator
            .playEffect('dual-rumble', {
                duration: 90,
                startDelay: 0,
                weakMagnitude: s.fineMotor,
                strongMagnitude: s.motor,
            })
            ?.catch(() => {});
    }
    feed() {
        const { game } = this.app;
        const down = (k) => Number(this.keys.has(k));
        const hold = down('KeyE') || down('Space') || this.touchHold;
        const fast = down('ShiftLeft') || down('ShiftRight');
        const focus = this.touchFocus || down('KeyZ');
        const flags = this.flags | this.buttons | (hold ? 1 : 0) | (focus ? 4 : 0) | (fast ? 8 : 0);
        const ySign = this.lookSign();
        game.input(
            down('KeyD') - down('KeyA') + this.touchX,
            down('KeyW') - down('KeyS') + this.touchZ,
            this.dx,
            this.dy * ySign,
            down('ArrowRight') - down('ArrowLeft'),
            (down('ArrowDown') - down('ArrowUp')) * ySign,
            flags,
            this.slot,
            this.cycle
        );
        if (this.releasePad) {
            game.gamepad(0, 0, 0, 0, 0, 0, 0);
            this.releasePad = false;
        }
        if (this.pad && this.usingPad) game.gamepad(...this.pad);
        this.slot = this.cycle = this.dx = this.dy = this.flags = 0;
    }
    installTouch() {
        const a = this.app,
            panel = $('#touch');
        panel.innerHTML =
            '<div id="pad"><div id="move-stick"></div></div>' +
            [
                ['pause', 'pause'],
                ['work', 'list'],
                ['torch', 'lamp'],
                ['scan', 'scan'],
                ['case', 'case'],
                ['focus', 'target'],
                ['act', 'use'],
                ['low', 'low'],
                ['photo', 'photo'],
            ]
                .map(
                    ([id, img]) =>
                        '<button aria-label="' +
                        id +
                        '" id="ts-' +
                        id +
                        '" data-tap="' +
                        id +
                        '">' +
                        icon(img) +
                        '</button>'
                )
                .join('');
        const on = (e, cmd) => {
            e.preventDefault();
            e.currentTarget?.setPointerCapture(e.pointerId);
            if (cmd === 'pause') a.pause();
            if (cmd === 'work') a.pause('order');
            if (cmd === 'photo') a.camera(!a.photo);
            if (cmd === 'low') this.flags |= 16;
            if (cmd === 'act') this.touchHold = this.contextual();
            if (cmd === 'focus') this.touchFocus = true;
            if (cmd === 'case') {
                if (a.photo) a.magnify(1);
                else if (a.s.driving) a.pause('order');
                else this.flags |= 256;
            }
            if (cmd === 'scan') {
                if (a.photo) a.magnify(-1);
                else this.flags |= 32;
            }
            if (cmd === 'torch') this.flags |= 128;
        };
        for (const b of panel.querySelectorAll('button')) {
            b.onpointerdown = (e) => {
                b.classList.add('down');
                on(e, b.dataset.tap);
            };
            b.onlostpointercapture = () => {
                b.classList.remove('down');
                if (b.dataset.tap === 'act') this.touchHold = false;
                if (b.dataset.tap === 'focus') this.touchFocus = false;
            };
        }
        const p = $('#pad');
        p.onpointerdown = (e) => {
            e.preventDefault();
            this.joystick = e.pointerId;
            p.setPointerCapture(e.pointerId);
            move(e);
        };
        const move = (e) => {
            const r = p.getBoundingClientRect(),
                dx = e.clientX - r.x - r.width / 2,
                dy = e.clientY - r.y - r.height / 2;
            const scale = Math.max(r.width * 0.34, Math.hypot(dx, dy));
            this.touchX = dx / scale;
            this.touchZ = -dy / scale;
            $('#move-stick').style.transform =
                'translate(' + this.touchX * 75 + '%,' + -this.touchZ * 75 + '%)';
        };
        p.onpointermove = (e) => {
            if (this.joystick === e.pointerId) move(e);
        };
        p.onlostpointercapture = () => {
            this.touchX = this.touchZ = 0;
            this.joystick = null;
            $('#move-stick').style.transform = '';
        };
        a.canvas.addEventListener('pointerdown', (e) => {
            if (e.pointerType !== 'touch' || a.mode !== 'play') return;
            e.preventDefault();
            if (a.s.caseOpen) {
                this.caseSlot(e.clientX, e.clientY);
                if (this.slot) this.flags |= 2;
                return;
            }
            this.touchLook = { id: e.pointerId, x: e.clientX, y: e.clientY };
            a.canvas.setPointerCapture(e.pointerId);
        });
        a.canvas.addEventListener('pointermove', (e) => {
            if (this.touchLook?.id !== e.pointerId) return;
            const k = 1500 / innerWidth;
            this.dx += (e.clientX - this.touchLook.x) * k;
            this.dy += (e.clientY - this.touchLook.y) * k;
            this.touchLook.x = e.clientX;
            this.touchLook.y = e.clientY;
        });
        a.canvas.onlostpointercapture = () => {
            this.touchLook = null;
        };
    }
}
