// Offline WebGL microbenchmark. Run from games/earthshift with Node + Playwright.
//   python3 web/build.py --test
//   node web/test/bench.cjs [--eco] [--software] [--frames=30]
// CHROMIUM_PATH selects an installed Chromium. Check the reported renderer:
// SwiftShader and llvmpipe timings say little about an integrated laptop GPU.
// Compare runs on the same machine with the same renderer, preset and sample count.
'use strict';
const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');

async function benchmark({ eco, frames }) {
    // The bridge binds GL methods at initialization. Count calls on this
    // isolated page before that happens. Include both index and vertex data.
    let tris = 0,
        draws = 0,
        bytes = 0;
    const proto = WebGL2RenderingContext.prototype;
    for (const key of ['drawArrays', 'drawElements', 'bufferData', 'bufferSubData']) {
        const original = proto[key];
        proto[key] = function (...args) {
            if (key.startsWith('draw')) {
                tris += args[key === 'drawArrays' ? 2 : 1] / 3;
                draws++;
            } else {
                const data = args[key === 'bufferData' ? 1 : 2];
                if (typeof data !== 'number') {
                    const size = data.BYTES_PER_ELEMENT || 1;
                    bytes += args[4] ? args[4] * size : data.byteLength - (args[3] || 0) * size;
                }
            }
            return original.apply(this, args);
        };
    }
    const { canvas, game, gl, state } = await window.shiftEngineForTests();
    canvas.width = 1280;
    canvas.height = 720;
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    const renderer = gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER);
    const pixel = new Uint8Array(4);
    const tick = () => game.step(1 / 60);
    const walk = (forward = 0, turn = 0) => game.input(0, forward, turn / 0.00235, 0, 0, 0, 0, 0, 0);
    game.config(eco ? 0 : 2, eco ? 2 : 4, 1, 68, 0.65, 0.4, false);

    function position(scene) {
        game.start(false);
        if (scene !== 'Dock') {
            // Synthetic Glasshouse save, serialized as src/checkpoint.h.
            // Complete all 26 tasks except the 6 A breaker and radio choice.
            // Keep the real load validation and never patch live game state.
            if (game.checkpointSize() !== 44) throw Error('Update benchmark checkpoint format');
            const room = scene === 'Air plant' ? 1 : 0;
            const p = game.save();
            const tasks = ((1 << 26) - 1) & ~(1 << 3) & ~(1 << 12);
            new Uint32Array(game.memory.buffer, p, 4).set([tasks, 7, 4, room]);
            new Float32Array(game.memory.buffer, p + 16, 1)[0] = 0.65;
            if (game.checkpointRoom() !== room) throw Error('Rejected benchmark checkpoint');
            game.start(true);
            if (room) {
                walk(1);
                for (let i = 0; i < 53; i++) tick();
                walk(0, 1.4);
                tick();
            }
        }
        walk();
        for (let i = 0; i < 60; i++) tick();
        state.update();
        if (scene !== 'Dock' && (state.amps !== 24 || state.stage !== 4 || state.doors.some((v) => v !== 1)))
            throw Error('Expected a powered station with all three hatches open');
        if (scene === 'Air plant' && (Math.abs(state.z - 11.4) > 0.1 || Math.abs(state.yaw - 1.4) > 0.01))
            throw Error('Unexpected air plant camera position');
    }

    function median(values) {
        values.sort((a, b) => a - b);
        const middle = (values.length - 1) / 2;
        return +((values[Math.floor(middle)] + values[Math.ceil(middle)]) / 2).toFixed(2);
    }
    const rows = [];
    for (const scene of ['Dock', 'Open corridor', 'Air plant']) {
        position(scene);
        // Batch short ticks for the browser clock. Drop the JIT warmup batch.
        const step = [];
        for (let batch = -1; batch < 5; batch++) {
            const start = performance.now();
            for (let i = 0; i < 1000; i++) tick();
            if (batch >= 0) step.push(performance.now() - start); // ms per 1000 ticks = µs per tick
        }
        position(scene);
        const submit = [],
            complete = [];
        let entryKiB;
        for (let i = -3; i < frames; i++) {
            tick();
            if (i === -3 || i === 0) tris = draws = bytes = 0;
            const t = performance.now();
            const height = game.draw(canvas.width, canvas.height, 0);
            const issued = performance.now();
            // Force completion instead of just timing the browser command queue.
            gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
            const end = performance.now();
            if (height !== (eco ? 480 : 720) || gl.isContextLost() || gl.getError() !== gl.NO_ERROR)
                throw Error('Unexpected render size or WebGL failure in ' + scene);
            if (i === -3) entryKiB = Math.round(bytes / 1024);
            if (i >= 0) {
                submit.push(issued - t);
                complete.push(end - t);
            }
        }
        rows.push({
            scene,
            stepUs: median(step),
            tris: Math.round(tris / frames),
            draws: Math.round(draws / frames),
            entryKiB,
            hotKiB: Math.round(bytes / 1024 / frames),
            submitMs: median(submit),
            syncMs: median(complete),
        });
    }
    return { renderer, rows };
}

async function run() {
    const html = path.resolve(__dirname, '../../build/test.html');
    if (!fs.existsSync(html)) throw Error('Build with python3 web/build.py --test first');
    const eco = process.argv.includes('--eco');
    const frames = Number(process.argv.find((a) => a.startsWith('--frames='))?.slice(9) ?? 9);
    if (!Number.isInteger(frames) || frames < 1) throw Error('Use --frames=9 or another positive integer');
    const executablePath =
        process.env.CHROMIUM_PATH || [chromium.executablePath(), '/usr/bin/chromium'].find(fs.existsSync);
    const args = process.argv.includes('--software')
        ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']
        : [];
    const browser = await chromium.launch({ executablePath, args });
    try {
        const page = await browser.newPage();
        // Fulfil locally so this also works with file URL navigation disabled.
        const url = 'http://localhost/test.html';
        await page.route('**/*', (route) =>
            route.request().url() === url
                ? route.fulfill({ path: html, contentType: 'text/html' })
                : route.abort()
        );
        await page.goto(url);
        const { renderer, rows } = await page.evaluate(benchmark, { eco, frames });
        console.log('Chromium', browser.version(), renderer);
        console.log(
            eco ? 'Eco 480p' : 'Fine 720p',
            '→ 1280×720, 3 warmup draws +',
            frames,
            'samples per view'
        );
        console.log(
            'stepUs is the median of five 1000-tick runs. Geometry averages per frame, except entryKiB on arrival.'
        );
        console.log(
            'Median draw times include submission and, for syncMs, a 1-pixel readback. No HUD, audio or vsync.'
        );
        console.table(rows);
    } finally {
        await browser.close();
    }
}

run().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});
