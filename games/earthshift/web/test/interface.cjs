// Run after `python3 web/build.py`. Requires Playwright and Chromium.
// Exercise the release file as shipped. Use only browser inputs and visible
// responses, with the browser's audio graph and localStorage as extra checks.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

async function exercise(page) {
    const click = (action) => page.locator('[data-do="' + action + '"]').click();
    const key = (value) => page.keyboard.press(value);
    const see = (selector, hasText) => page.locator(selector).filter({ hasText }).waitFor();
    const option = (name) => '[data-do="set:' + name + '"] b';
    const save = () => page.evaluate(() => JSON.parse(localStorage.getItem('earthshift.relay09.shift.v1')));
    const prefs = () => page.evaluate(() => JSON.parse(localStorage.getItem('earthshift.relay09.prefs.v1')));
    const hasPrint = () =>
        page.evaluate(() =>
            JSON.parse(localStorage.getItem('earthshift.relay09.locker.v1'))?.startsWith(
                'data:image/jpeg;base64,'
            )
        );
    const begin = '[data-do="begin"]';
    const file = path.resolve(__dirname, '../../Earthshift.html');
    if (!fs.existsSync(file)) throw Error('Build the release file with python3 web/build.py first.');
    const url = 'http://localhost/Earthshift.html';
    // The virtual origin gives Web Audio and storage their normal secure
    // context, without running a server or allowing asset fetches.
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => {
        if (m.type() === 'error') errors.push(m.text());
    });
    await page.route('**/*', (r) => {
        if (r.request().url() === url)
            return r.fulfill({
                path: file,
                contentType: 'text/html',
                headers: { 'Permissions-Policy': 'fullscreen=()' },
            });
        errors.push('External request: ' + r.request().url().slice(0, 120));
        return r.abort();
    });

    // An array view over the simulation heap can accidentally copy tens
    // of megabytes per frame when it crosses the audio thread boundary.
    await page.addInitScript(() => {
        const post = MessagePort.prototype.postMessage;
        window.mixPacket = 0;
        MessagePort.prototype.postMessage = function (data, ...args) {
            if (data instanceof Uint32Array)
                window.mixPacket = Math.max(window.mixPacket, data.buffer.byteLength);
            return post.call(this, data, ...args);
        };
    });
    // Observe actual connections in Chromium. No substitute AudioContext
    // or instrumentation inside the application is needed.
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('WebAudio.enable');
    const nodes = new Map();
    const connected = new Set();
    cdp.on('WebAudio.audioNodeCreated', ({ node }) => nodes.set(node.nodeId, node.nodeType));
    cdp.on('WebAudio.nodesConnected', ({ sourceId }) => connected.add(nodes.get(sourceId)));

    await page.goto(url);
    await see(begin, /Begin shift/i);
    assert.equal(await save(), null);
    await click('settings');
    assert.ok(await page.locator('[data-do="set:display"]').isDisabled());
    for (let i = 0; i < 3; ++i) await key('ArrowDown');
    await see('#help', /Vertical angle/);
    await key('ArrowRight');
    await see(option('fov'), /70°/);
    await key('ArrowLeft');
    await see(option('fov'), /68°/);
    await click('tab:3');
    assert.ok(await page.locator('[data-do="backup"]').isDisabled());
    await key('Escape');
    await click('manual');
    await see('#panel h2', /Field manual/i);
    await key('ArrowRight');
    await see('#panel .controls', /W A S D/);
    await key('ArrowRight');
    await see('#panel .controls', /Right stick/i);
    await key('ArrowRight');
    await see('#panel .tools', /Vacuum/i);
    await key('ArrowRight');
    await see('#panel .brief', /Field receivers/i);
    await key('Escape');

    // Start with a light graphics preset and drag controls, so the pointer
    // travel to the first patch of dust is independent of pointer lock.
    await click('settings');
    await click('set:quality');
    await see(option('quality'), /Eco/i);
    await click('set:cap');
    await see(option('cap'), /360p/i);
    await click('set:pace');
    await click('set:pace');
    await see(option('pace'), /30 FPS/);
    await click('set:meter');
    await click('tab:1');
    await click('set:drag');
    await see(option('drag'), /On/);
    await click('tab:2');
    await key('m');
    await see(option('mute'), /On/);
    await key('m');
    await see(option('mute'), /Off/);
    const volume = await page.locator(option('volume')).textContent();
    await click('set:volume');
    assert.notEqual(await page.locator(option('volume')).textContent(), volume);
    await key('Escape');
    await key('m');
    assert.equal((await prefs()).mute, true);
    await key('m');
    const settings = await prefs();
    assert.ok(!settings.mute && settings.meter && settings.drag);
    console.log('Field manual, display, suit and audio settings passed.');

    await click('begin');
    await see('#meter', /Eco\s+360p/i);
    await see('#job', /0\s*\/\s*3/);
    const initial = await save();
    assert.ok(initial.point.length > 0);
    await key('q');
    await see('#readout', /Scanner/i);
    await see('#range', /m/);
    await key('Tab');
    await see('#kit-caption', /Equip/i);
    await key('2');
    await see('#kit-caption b', /dust/i);
    await key('Enter');
    await see('#readout', /Vacuum/i);
    await see('#caption', /LIN/i);
    const mixPacket = await page.evaluate(() => window.mixPacket);
    assert.ok(mixPacket > 0 && mixPacket <= 256, 'Mixer control packet size: ' + mixPacket);
    console.log('Audio thread controls use ' + mixPacket + ' bytes per update.');

    // Starting position, default sensitivity. Drag down and slightly left
    // and require actual contact before the separate click to run the tool.
    await page.mouse.move(480, 270);
    await page.mouse.down();
    await page.mouse.move(445, 376);
    await page.mouse.up();
    await see('#hint span', /^Vacuum$/i);
    // In drag mode, releasing the click starts work. Allow the 200 ms
    // tool-raising animation to finish even on fast displays.
    await page.mouse.click(445, 376, { delay: 200 });
    await see('#job', /1\s*\/\s*3/);
    await key('j');
    await see('#panel .tasks li.next', /1\s*\/\s*3/);
    assert.notDeepEqual((await save()).point, initial.point);
    assert.ok(connected.has('AudioWorklet'), 'station mixer did not connect');
    assert.ok(connected.has('AudioBufferSource'), 'recording did not connect');
    await click('tab:4');
    await see('#transcript', /in my tea/i);
    await click('listen:0');
    await see('body.play #job', /1\s*\/\s*3/);
    await see('#caption', /tools are in the case/i);
    console.log('Scanner, case, radio, AudioWorklet, vacuum and work order passed.');

    await key('p');
    await see('#photo-frame b', /1\.00/);
    await page.mouse.wheel(0, -100);
    await see('#photo-frame b', /1\.65/);
    await key('Enter');
    const print = page.locator('#print canvas');
    await print.waitFor();
    const [width, height, contrast] = await print.evaluate((canvas) => {
        const { width: w, height: h } = canvas;
        // Sample inside the image, excluding the paper border and legend.
        const pixels = canvas.getContext('2d').getImageData(w / 4, h / 4, w / 2, h / 3).data;
        let min = 255,
            max = 0;
        for (let i = 1; i < pixels.length; i += 4) {
            min = Math.min(min, pixels[i]);
            max = Math.max(max, pixels[i]);
        }
        return [w, h, max - min];
    });
    const [viewWidth, viewHeight] = await page.locator('#view').evaluate((c) => [c.width, c.height]);
    assert.ok(width > viewWidth && height > viewHeight && contrast > 30, 'empty or unframed photograph');
    // Text on the photographic border becomes part of the exported pixels.
    // Typing M, J or spaces in the field must never operate the game.
    const ink = () =>
        print.evaluate((c) => {
            const pixels = c
                .getContext('2d')
                .getImageData(c.width * 0.3, c.height - c.width * 0.086, c.width * 0.4, c.width * 0.04).data;
            let blue = 0;
            for (let i = 0; i < pixels.length; i += 4) if (pixels[i + 2] - pixels[i] > 32) blue++;
            return blue;
        });
    await page.locator('#pen').focus();
    const plain = await ink();
    await page.keyboard.type('Mare 94 // Just passing through');
    await key('Enter');
    assert.ok((await ink()) > plain + 15, 'message missing from the print');
    assert.deepEqual(await prefs(), settings);
    const [download] = await Promise.all([page.waitForEvent('download'), click('export')]);
    assert.match(download.suggestedFilename(), /^Earthshift-.*\.png$/i);
    const png = fs.readFileSync(await download.path());
    assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
    assert.equal(png.readUInt32BE(16), width);
    assert.equal(png.readUInt32BE(20), height);
    await click('pin');
    await see('[data-do="pin"]', /Unpin/i);
    assert.ok(!(await page.locator('#pen').count()), 'editing must stop after pinning');
    assert.ok(await hasPrint(), 'no photograph in locker');
    await click('return');
    await see('body.play #photo-frame b', /1\.65/);
    await key('p');
    await see('#job', /1\s*\/\s*3/);
    await key('k');
    await click('end');
    await see(begin, /Continue/i);
    const completed = await save();
    console.log('Field photograph and PNG export passed at ' + width + ' × ' + height + '.');

    await page.reload();
    await see(begin, /Continue/i);
    assert.match(await page.locator('#slot-info').textContent(), /Service dock/i);
    await click('new');
    await page.locator('[data-do="back"][data-row]').click();
    assert.deepEqual(await save(), completed);
    assert.ok(await hasPrint(), 'lost photograph after reload');
    assert.deepEqual(await prefs(), settings);

    // Strafe left until the second patch of dust is 4.2 m or more
    // away. The locator makes this walk independent of frame rate.
    await click('begin');
    await see('#meter', /Eco\s+360p/i);
    await key('h');
    await see('#range', /3\.5 m/);
    await page.keyboard.down('Shift');
    await page.keyboard.down('a');
    await see('#range', /4\.[23] m/);
    await page.keyboard.up('a');
    await page.keyboard.up('Shift');
    await page.mouse.move(700, 208);
    await page.mouse.down();
    await page.mouse.move(268, 346);
    await page.mouse.up();
    await see('#hint span', /View photograph/i);
    await page.mouse.click(268, 346);
    await see('#panel h2', /Locker B/i);
    await page.locator('#print img').waitFor();
    await click('return');
    await see('body.play #hint span', /View photograph/i);
    // A drag away from a print should turn toward the recording above
    // it. Opening the print on mousedown used to trap the camera here.
    await page.mouse.move(268, 346);
    await page.mouse.down();
    await page.mouse.move(268, 217);
    await page.mouse.up();
    await see('body.play #hint span', /Play recording/i);
    await page.mouse.click(268, 217);
    await see('#caption', /antenna crew|middle|three sizes/i);
    await key('k');
    await click('end');
    await see(begin, /Continue/i);
    console.log('Locker photograph, drag controls and recording passed.');

    await click('settings');
    await see(option('quality'), /Eco/i);
    await see(option('cap'), /360p/i);
    await click('tab:1');
    await see(option('drag'), /On/);
    await click('set:drag');
    await key('Escape');
    await click('begin');
    await see('#meter', /Eco\s+360p/i);
    await see('#job', /1\s*\/\s*3/);
    await page.waitForFunction(() => document.pointerLockElement === document.querySelector('#view'));

    // A quick direct-panel close and pause used to leave the mouse trapped
    // over the pause menu. Verify an actual click works after this sequence.
    await key('j');
    await key('Escape');
    await key('k');
    await page.locator('body.paused:not(.panel) [data-do="end"]').waitFor();
    await page.waitForFunction(() => !document.pointerLockElement);
    await click('end');
    await see(begin, /Continue/i);
    assert.deepEqual((await save()).point, completed.point);
    assert.deepEqual(errors, []);
    console.log('Save, locker pin, reload, continue and pointer lock release passed.');

    const files = async () => {
        await click('settings');
        await click('tab:3');
        await see('#panel .brief', /Windows save/i);
    };
    const open = async (buffer, name) => {
        const [chooser] = await Promise.all([page.waitForEvent('filechooser'), click('restore')]);
        await chooser.setFiles({ name, buffer, mimeType: 'application/octet-stream' });
    };
    const before = await save();
    await files();
    const [backup] = await Promise.all([page.waitForEvent('download'), click('backup')]);
    const json = fs.readFileSync(await backup.path());
    const archive = JSON.parse(json.toString('utf8'));
    assert.deepEqual(archive.shift, before);
    assert.ok(archive.locker.startsWith('data:image/jpeg;base64,'));
    // Bad files and even a well-formed but impossible task combination
    // must leave the live slot intact.
    archive.shift.point[1] |= 32;
    await open(Buffer.from(JSON.stringify(archive)), 'bad.json');
    await see('#notice.show', /damaged/i);
    assert.deepEqual(await save(), before);
    const native = path.resolve(__dirname, '../../build/airplant.dat');
    if (fs.existsSync(native)) {
        const profile = fs.readFileSync(native);
        await open(profile, 'relay09.dat');
        await see('#panel .sheet-head', /Windows save.*Air plant/i);
        assert.deepEqual(await save(), before);
        await click('decline');
        await open(profile, 'relay09.dat');
        await click('accept');
        await see('body.play #job', /Air plant/i);
        assert.deepEqual((await save()).point, [...profile.subarray(4, 48)]);
        await key('k');
        await click('end');
        await files();
        console.log('Native air plant checkpoint loaded.');
    }
    await open(json, 'Earthshift.json');
    await see('#panel .sheet-head', /Browser save.*Service dock/i);
    await click('accept');
    await see('body.play #job', /1\s*\/\s*3/);
    assert.deepEqual((await save()).point, before.point);
    assert.ok(await hasPrint());
    assert.deepEqual(errors, []);
    console.log('Backup, preview, rejection, photo and restoration passed.');

    // Drop from a moving gamepad to the keyboard between two frames.
    // The native input packet must receive released sticks, even if the
    // user returns to the same pad and the same button immediately.
    await page.evaluate(() => {
        const buttons = Array.from({ length: 17 }, () => ({ value: 0, pressed: false }));
        window.testPad = { index: 0, connected: true, mapping: 'standard', axes: [0, -0.82, 0, 0], buttons };
        Object.defineProperty(navigator, 'getGamepads', { value: () => [window.testPad] });
    });
    await see('#shortcuts', /View/);
    await page.evaluate(() => {
        window.testPad.axes[1] = 0;
        for (const type of ['keydown', 'keyup'])
            document.dispatchEvent(
                new KeyboardEvent(type, { code: 'KeyH', bubbles: true, cancelable: true })
            );
    });
    await see('#shortcuts', /Tab/);
    await see('#range', / m/);
    await page.waitForTimeout(920);
    const rest = await page.locator('#range').textContent();
    await page.waitForTimeout(850);
    assert.equal(await page.locator('#range').textContent(), rest, 'Controller kept walking after switching');
    await page.evaluate(() => {
        window.testPad.buttons[3] = { value: 1, pressed: true };
    });
    await see('#shortcuts', /View/);
    await page.evaluate(() => {
        window.testPad = null;
    });
    await see('body.paused #root', /Resume/);
    assert.deepEqual(errors, []);
    console.log('Standard controller, switch to keyboard, return and unplug passed.');
}

(async () => {
    const executablePath =
        process.env.CHROMIUM_PATH || [chromium.executablePath(), '/usr/bin/chromium'].find(fs.existsSync);
    const browser = await chromium.launch({
        executablePath,
        args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage'],
    });
    try {
        const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
        page.setDefaultTimeout(30000);
        await exercise(page);
        console.log('Production interface passed in Chromium ' + browser.version());
    } finally {
        await browser.close();
    }
})().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});
