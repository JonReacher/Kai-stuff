// Restrict browser capabilities while running the unmodified single file.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { launch, releasePage } = require('./release.cjs');

async function initialization(browser, shader) {
    const { page, open, close } = await releasePage(browser, 'Dock');
    await page.addInitScript((shader) => {
        if (!shader) {
            const get = HTMLCanvasElement.prototype.getContext;
            HTMLCanvasElement.prototype.getContext = function (name, ...args) {
                return name === 'webgl2' ? null : get.call(this, name, ...args);
            };
            return;
        }
        const gl = WebGL2RenderingContext.prototype;
        const send = gl.shaderSource;
        gl.shaderSource = function (id, source) {
            gl.shaderSource = send;
            send.call(this, id, source + '\n#error EARTHSHIFT_TEST\n');
        };
    }, shader);
    const expected = shader ? /EARTHSHIFT_TEST/ : /hardware acceleration/;
    await assert.rejects(open, expected);
    assert.ok(await page.locator('#failure button').isVisible());
    await close(expected);
}

async function restricted(browser) {
    const { page, open, close } = await releasePage(browser, 'Dock');
    await page.addInitScript(() => {
        Object.defineProperty(window, 'localStorage', {
            get() {
                throw Error('Storage disabled');
            },
        });
        Object.defineProperty(navigator, 'getGamepads', {
            value() {
                throw Error('Controller input unavailable');
            },
        });
        const gl = WebGL2RenderingContext.prototype;
        const extension = gl.getExtension;
        gl.getExtension = function (name) {
            return name === 'KHR_parallel_shader_compile' ? null : extension.call(this, name);
        };
        // Confirm the scheduled PCM path actually plays non-silent buffers.
        Object.defineProperty(window, 'AudioWorkletNode', { value: undefined });
        const node = AudioBufferSourceNode.prototype;
        const start = node.start;
        window.chunks = 0;
        node.start = function (...args) {
            const b = this.buffer;
            if (b?.length === 1024 && b.numberOfChannels === 2 && b.getChannelData(0).some(Boolean))
                window.chunks++;
            return start.apply(this, args);
        };
    });
    await open();
    await page.click('[data-do=begin]');
    await page.locator('#job').filter({ hasText: 'Vacuum' }).waitFor();
    await page.waitForFunction(() => window.chunks > 3);
    await page.keyboard.press('k');
    await page
        .locator('#signal')
        .filter({ hasText: /unavailable/i })
        .waitFor();
    await page.click('[data-do=settings]');
    await page.click('[data-do="tab:3"]');
    const [download] = await Promise.all([page.waitForEvent('download'), page.click('[data-do=backup]')]);
    const backup = JSON.parse(fs.readFileSync(await download.path(), 'utf8'));
    assert.equal(backup.shift.point.length, 44);
    await close();
}

async function interrupt(browser) {
    const { page, open, close, saved } = await releasePage(browser, 'Dock');
    await open();
    await page.click('[data-do=begin]');
    await page.locator('#job').filter({ hasText: 'Vacuum' }).waitFor();
    await page.evaluate(() => {
        const gl = document.getElementById('view').getContext('webgl2');
        window.interruption = gl.getExtension('WEBGL_lose_context');
        window.interruption.loseContext();
    });
    await page
        .locator('body.paused #notice')
        .filter({ hasText: /Graphics interrupted/ })
        .waitFor();
    const shift = await saved();
    assert.ok(shift?.point);
    await page.evaluate(() => window.interruption.restoreContext());
    await page
        .locator('body.title [data-do=begin]')
        .filter({ hasText: /Continue/i })
        .waitFor();
    assert.deepEqual(await saved(), shift);
    await page.click('[data-do=begin]');
    await page.locator('#job').filter({ hasText: 'Vacuum' }).waitFor();
    await close();
}

(async () => {
    const browser = await launch();
    try {
        await initialization(browser, false);
        await initialization(browser, true);
        console.log('WebGL 2 setup and shader error diagnostics passed.');
        await restricted(browser);
        console.log('No storage, gamepad, worklet or parallel-link extension. Backup and stereo PCM passed.');
        await interrupt(browser);
        console.log('Graphics context loss, pause, reload and continue passed.');
    } finally {
        await browser.close();
    }
})().catch((e) => {
    console.error(e);
    process.exitCode = 1;
});
