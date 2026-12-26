// Adaptive adjusts lighting separately from Fine's internal resolution governor.
// The limit is always a ceiling. Frame intervals include the visor, audio
// and compositor. Short hitches from shaders, changing tabs or taking
// a still should not demote a renderer that otherwise meets its budget.
const heights = [0, 360, 480, 540, 720, 900, 1080];
// Schedule only expensive draws. Keep input, simulation and sound in sync
// with the browser. A fractional deadline avoids drifting at 59.94 Hz and
// at refresh rates that are not exact multiples of the requested cadence.
class FramePacer {
    constructor() {
        this.reset();
    }
    reset() {
        this.previous = null;
        this.next = 0;
        this.span = 0;
    }
    present(now, choice, shutter = false) {
        const interval = choice === 1 ? 1000 / 60 : choice === 2 ? 1000 / 30 : 0;
        if (!shutter && interval && now + 0.8 < this.next) return false;
        this.span = this.previous == null ? 0 : Math.max(0.1, now - this.previous);
        if (this.previous == null || !interval || now - this.next >= interval || shutter)
            this.next = now + interval;
        else this.next += interval;
        this.previous = now;
        return true;
    }
}
const gears = [
    { preset: 0, limit: 1 },
    { preset: 0, limit: 2 },
    { preset: 1, limit: 2 },
    { preset: 1, limit: 4 },
    { preset: 2, limit: 6 },
];
class FrameBudget {
    constructor(gl, settings) {
        this.settings = settings;
        // Avoid multi-second first frames in virtual desktops. Only check
        // for a software rasterizer. No device identifier is retained.
        let name = gl.getParameter(gl.RENDERER);
        if (/^WebKit WebGL$/i.test(name)) {
            const ext = gl.getExtension('WEBGL_debug_renderer_info');
            if (ext) name = gl.getParameter(ext.UNMASKED_RENDERER_WEBGL);
        }
        this.software = /swiftshader|llvmpipe|softpipe|software rasterizer|basic render/i.test(name);
        this.reset();
    }
    reset() {
        this.gear = this.software ? 0 : gears.length - 1;
        this.ignore = 4;
        this.total = this.slow = this.samples = this.cool = this.fast = 0;
        this.retry = 8000;
    }
    get preset() {
        return this.settings.quality === 3 ? gears[this.gear].preset : this.settings.quality;
    }
    get limit() {
        const { quality, cap } = this.settings;
        if (quality !== 3) return cap;
        return Math.min(cap || 6, gears[this.gear].limit);
    }
    get height() {
        return heights[this.limit || [2, 4, 6][this.preset]];
    }
    adjust(ms, rh) {
        if (this.settings.quality !== 3 || !rh) return false;
        this.cool = Math.max(0, this.cool - ms);
        this.slow = ms > 120 ? this.slow + 1 : 0;
        let next = this.gear;
        if (this.slow >= 3) {
            next = 0;
        } else {
            if (this.ignore > 0) {
                this.ignore--;
                return false;
            }
            this.total += Math.min(ms, 120);
            if (++this.samples < 16) return false;
            const mean = this.total / this.samples;
            this.total = this.samples = 0;
            // Allow Fine to find a cheaper raster before reducing lighting.
            if (mean > 37 && (this.preset !== 2 || rh <= 480 || mean > 75))
                next = Math.max(0, this.gear - (mean > 63 ? 2 : 1));
            this.fast = mean < 19 ? this.fast + 1 : 0;
            if (!this.cool && this.fast >= 10 && this.gear < gears.length - 1) ++next;
        }
        if (next === this.gear) return false;
        const delta = Math.sign(next - this.gear);
        // Skip adjacent steps that would be identical under a user cap.
        let gear = gears[next];
        const same = () =>
            gear.preset === this.preset && Math.min(gear.limit, this.settings.cap || 6) === this.limit;
        while (same() && gears[next + delta]) {
            next += delta;
            gear = gears[next];
        }
        if (same()) return false;
        if (delta < 0) {
            if (this.cool) this.retry = Math.min(60000, this.retry * 2);
            this.cool = this.retry;
        } else this.cool = 6000;
        this.gear = next;
        this.total = this.slow = this.samples = this.fast = 0;
        this.ignore = 6;
        return true;
    }
}
