// Node only, no graphics context needed. The actual render tests live in
// routes.cjs and interface.cjs.
'use strict';
const { readFileSync } = require('node:fs');
const { runInNewContext } = require('node:vm');
const { join } = require('node:path');
const assert = require('node:assert/strict');
const FrameBudget = runInNewContext(
    readFileSync(join(__dirname, '../quality.js'), 'utf8') + '\nFrameBudget;'
);
const gl = (name) => ({ getExtension: () => ({}), getParameter: () => name });
const settings = { quality: 3, cap: 0 };
const b = new FrameBudget(gl('integrated'), settings);
const sample = (ms, frames = 60, height = 480) => {
    while (frames--) b.adjust(ms, height);
    return [b.preset, b.height];
};
assert.deepEqual(sample(1000 / 30), [2, 1080]);
assert.deepEqual(sample(60, 100, 720), [2, 1080]); // Wait for Fine's governor
assert.deepEqual(sample(50, 18), [1, 720]);
assert.deepEqual(sample(50, 26), [1, 480]);
assert.deepEqual(sample(50, 24), [0, 480]);
assert.deepEqual(sample(50, 24), [0, 360]);
assert.deepEqual(sample(16, 120), [0, 360]);
assert.deepEqual(sample(16, 6000), [2, 1080]);
b.reset();
assert.deepEqual(sample(220, 2), [2, 1080]);
assert.deepEqual(sample(220, 1), [0, 360]);
for (let cap = 1; cap <= 6; cap++) {
    settings.cap = cap;
    b.reset();
    for (const ms of [34, 50, 90, 16, 16, 180]) {
        for (let i = 0; i < 800; i++) {
            b.adjust(ms, 360);
            assert.ok(b.limit <= cap);
        }
    }
}
for (let i = 0; i <= 2; i++) {
    settings.quality = i;
    b.reset();
    assert.deepEqual(sample(140), [i, 1080]);
    settings.cap = 0;
    assert.deepEqual(sample(12), [i, [480, 720, 1080][i]]);
    settings.cap = 6;
}
settings.quality = 3;
assert.equal(new FrameBudget(gl('ANGLE, SwiftShader Device'), settings).height, 360);
assert.equal(
    new FrameBudget({ getParameter: () => 'WebKit WebGL', getExtension: () => null }, settings).preset,
    2
);
assert.equal(
    new FrameBudget(
        {
            RENDERER: 1,
            getParameter: (p) => (p === 1 ? 'WebKit WebGL' : 'ANGLE, SwiftShader Device'),
            getExtension: () => ({ UNMASKED_RENDERER_WEBGL: 2 }),
        },
        settings
    ).height,
    360
);
console.log('Adaptive lighting, recovery, software startup, manual limits and presets passed.');

const FramePacer = runInNewContext(readFileSync(join(__dirname, '../quality.js'), 'utf8') + '\nFramePacer;');
for (const hz of [15, 24, 30, 50, 59.94, 60, 75, 90, 120, 144, 165, 240]) {
    for (const [choice, limit] of [
        [0, hz],
        [1, 60],
        [2, 30],
    ]) {
        const pacer = new FramePacer();
        let frames = 0;
        for (let i = 0; i < Math.round(hz * 10); ++i) {
            if (pacer.present(2234 + (i * 1000) / hz, choice)) frames++;
        }
        assert.ok(
            Math.abs(frames - 10 * Math.min(hz, limit)) <= 1,
            'Pacing mismatch at ' +
                hz +
                ' Hz, limit ' +
                limit +
                ' FPS, produced ' +
                frames +
                ' images in 10 s'
        );
    }
}
const pacer = new FramePacer();
assert.ok(pacer.present(120, 2));
assert.equal(pacer.span, 0);
assert.ok(!pacer.present(131, 2));
assert.ok(pacer.present(136, 2, true)); // camera releases immediately
assert.ok(pacer.present(2984, 2));
assert.ok(!pacer.present(3000, 2)); // no burst after a missed frame
pacer.reset();
assert.ok(pacer.present(3002, 2));
assert.equal(pacer.span, 0);
console.log('Frame pacing passed at 15–240 Hz, including pauses and the still camera.');
