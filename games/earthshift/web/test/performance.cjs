// Reproducible end-to-end check on a player's actual GPU. No telemetry leaves
// the machine. Use --headed on a physical laptop, --software in CI. Each
// sample uses an isolated profile, the production file and normal rAF timing.
'use strict';
const { launch, releasePage } = require('./release.cjs');
const argv = process.argv.slice(2);
const option = (name, fallback) =>
    argv.find((v) => v.startsWith('--' + name + '='))?.split('=')[1] ?? fallback;
const seconds = Number(option('seconds', 10));
const presets = ['eco', 'balanced', 'fine', 'adaptive'];
const quality = presets.indexOf(option('preset', 'adaptive'));
const [width, height] = option('size', '1366x768').split('x').map(Number);
if (
    !Number.isFinite(seconds) ||
    seconds < 1 ||
    seconds > 600 ||
    quality < 0 ||
    ![width, height].every((v) => Number.isInteger(v) && v >= 240 && v <= 8192)
)
    throw Error('Use --seconds=10 --preset=adaptive --size=1366x768 or similar.');

async function sample(browser, scene) {
    const { page, open, close } = await releasePage(browser, scene, { viewport: { width, height } });
    await page.addInitScript((quality) => {
        localStorage.setItem('earthshift.relay09.prefs.v1', JSON.stringify({ quality, meter: true }));
    }, quality);
    const start = Date.now();
    await open();
    const menuMs = Date.now() - start;
    const renderer = await page.evaluate(() => {
        const gl = document.querySelector('#view').getContext('webgl2');
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        return gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER);
    });
    const begin = Date.now();
    await page.click('[data-do=begin]');
    await page.waitForFunction(() => document.getElementById('job').textContent.length > 4);
    const startMs = Date.now() - begin;
    await page.waitForTimeout(2500);
    if (scene === 'Pip') await page.keyboard.down('w');
    const results = await page.evaluate(async (seconds) => {
        const frame = () => new Promise((resolve) => requestAnimationFrame(resolve));
        const spans = [];
        const start = await frame();
        let t = start;
        do {
            if (document.hidden || !document.body.classList.contains('play'))
                throw Error('Test lost visibility or focus');
            const next = await frame();
            spans.push(next - t);
            t = next;
        } while (t - start < seconds * 1000);
        spans.sort((a, b) => a - b);
        const pct = (n) => +spans[Math.floor(spans.length * n)].toFixed(1);
        const mode = document.querySelector('#meter').textContent.trim().split(/\s+/).slice(0, 2).join(' ');
        return {
            mode,
            frames: spans.length,
            FPS: +((spans.length * 1000) / (t - start)).toFixed(1),
            medianMs: pct(0.5),
            p95Ms: pct(0.95),
        };
    }, seconds);
    if (scene === 'Pip') await page.keyboard.up('w');
    await close();
    return { scene, renderer, menuMs, startMs, ...results };
}

(async () => {
    const b = await launch(argv.includes('--software'), !argv.includes('--headed'));
    try {
        const rows = [];
        console.log(
            'Chromium',
            b.version(),
            width + '×' + height,
            presets[quality],
            seconds,
            'seconds per scene'
        );
        for (const name of ['Dock', 'Surface', 'Pip']) {
            const { renderer, ...row } = await sample(b, name);
            if (!rows.length) console.log(renderer);
            rows.push(row);
        }
        console.table(rows);
        console.log(
            'Browser frame intervals with game, audio and visor. Dock and surface at rest. Pip driving forward.'
        );
    } finally {
        await b.close();
    }
})().catch((e) => {
    console.error(e);
    process.exitCode = 1;
});
