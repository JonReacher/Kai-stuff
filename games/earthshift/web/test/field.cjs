// Exercise the production game's surface map, archives, darkroom and touch
// controls. The complete walks from the dock are in the separate driver suite.
'use strict';
const { launch, releasePage, key } = require('./release.cjs');
const assert = require('node:assert/strict');
const fs = require('node:fs');
async function transfer(browser) {
    const { page, open, close, saved } = await releasePage(browser, 'Airlock');
    await page.addInitScript(() => {
        localStorage.setItem('earthshift.relay09.prefs.v1', JSON.stringify({ drag: true }));
    });
    await open();
    await page.click('[data-do=begin]');
    await page.locator('#job').filter({ hasText: 'Service dock' }).waitFor();
    // Turn around in the starting aisle and touch the transfer lock switch.
    await page.mouse.move(150, 350);
    await page.mouse.down();
    await page.mouse.move(893, 387);
    await page.mouse.up();
    await page.locator('#hint').filter({ hasText: 'Go outside' }).waitFor();
    await page.keyboard.press('e');
    await page.locator('#entry').filter({ hasText: 'Depressurizing' }).waitFor();
    await page.waitForFunction(() => document.getElementById('lock-cycle').style.opacity === '1');
    await page.keyboard.press('k');
    await page.waitForSelector('body.paused #root');
    await page.click('[data-do=begin]');
    await page.waitForSelector('#lock-cycle', { state: 'hidden' });
    await page.locator('#job').filter({ hasText: 'Survey range' }).waitFor();
    await page.keyboard.press('k');
    await page.waitForSelector('body.paused #root');
    const position = await saved();
    assert.ok(position.outside && position.flight === 55);
    await close();
    console.log('Airlock, pause during transfer and first outdoor frame passed.');
}
async function drive(browser) {
    const { page, open, close, saved } = await releasePage(browser, 'Pip', {
        viewport: { width: 1280, height: 562 },
    });
    await open();
    await page.click('[data-do=begin]');
    await page.locator('#job').filter({ hasText: 'Bright Rim' }).waitFor();
    await page.keyboard.press('j');
    await page.waitForSelector('#topo');
    const map = await page.locator('#topo').boundingBox();
    // Hit Split Peak on the chart itself, accounting for letterboxing.
    const scale = Math.min(map.width / 912, map.height / 816);
    await page.mouse.click(
        map.x + map.width * 0.5 + (57 + 126 * 3 - 456) * scale,
        map.y + map.height * 0.5 + (54 + 220 * 3 - 408) * scale
    );
    await page.locator('body.play #job').filter({ hasText: 'Split Peak' }).waitFor();
    await page.keyboard.down('w');
    await page.waitForFunction((k) => JSON.parse(localStorage.getItem(k)).trail?.length >= 6, key);
    await page.keyboard.up('w');
    await page.keyboard.press('j');
    await page.waitForSelector('#topo');
    const before = await saved();
    assert.equal(before.journey[6], 1);
    assert.ok(before.journey[3] > 101);
    await page.reload();
    await page.click('[data-do=begin]');
    await page.locator('#job').filter({ hasText: 'Split Peak' }).waitFor();
    await page.keyboard.press('j');
    await page.waitForSelector('#topo');
    assert.deepEqual((await saved()).trail, before.trail);
    await page.click('[data-do=recover]');
    await page
        .locator('body.play #notice')
        .filter({ hasText: /Back at the relay/i })
        .waitFor();
    assert.equal((await saved()).journey[5], 0);
    await close();
    console.log('Chart selection, rover trail, reload and return to base passed.');
}
async function portrait(browser) {
    const { page, open, close, saved } = await releasePage(browser, 'Crew');
    await open();
    await page.click('[data-do=begin]');
    await page.locator('#hint').filter({ hasText: 'Crew photograph' }).waitFor();
    await page.keyboard.press('e');
    await page.waitForSelector('#print canvas');
    await page.locator('#pen').fill('See you on the next shift.');
    const [download] = await Promise.all([page.waitForEvent('download'), page.click('[data-do=export]')]);
    assert.equal(download.suggestedFilename(), 'Earthshift-Crew-Handover.png');
    const png = fs.readFileSync(await download.path());
    assert.ok(png.readUInt32BE(16) > 1280);
    await page.click('[data-do=pin]');
    await page.click('[data-do=return]');
    await page.locator('body.play #job').filter({ hasText: 'Handover complete' }).waitFor();
    assert.equal((await saved()).portrait, true);
    await page.keyboard.press('j');
    await page.click('[data-do="tab:6"]');
    await page.locator('#transcript').filter({ hasText: 'Thanks for going out there' }).waitFor();
    await page.locator('[data-do="listen:0"]').hover();
    await page.locator('#transcript').filter({ hasText: 'in my tea' }).waitFor();
    await page.click('[data-do="listen:0"]');
    await page
        .locator('body.play #caption')
        .filter({ hasText: /Lin here/i })
        .waitFor();
    await close();
    console.log('Crew photograph, pin, PNG and radio archive passed.');
}
async function touch(browser) {
    const { page, open, close } = await releasePage(browser, 'Dock', {
        hasTouch: true,
        isMobile: true,
        viewport: { width: 850, height: 393 },
        deviceScaleFactor: 1,
    });
    const tap = (selector) => page.locator(selector).tap();
    await open();
    await tap('[data-do=manual]');
    await tap('[data-do="tab:5"]');
    await page.locator('.touch-guide').filter({ hasText: 'pressure wheel' }).waitFor();
    await tap('.sheet-foot .back');
    await tap('[data-do=begin]');
    await page.waitForSelector('#ts-low');
    await tap('#ts-photo');
    await page.waitForSelector('#photo-frame');
    await tap('#ts-case');
    await page.locator('#photo-frame b').filter({ hasText: '1.65' }).waitFor();
    await tap('#ts-act');
    await page.waitForSelector('#print canvas');
    const [png] = await Promise.all([page.waitForEvent('download'), tap('[data-do=export]')]);
    assert.match(png.suggestedFilename(), /Service-dock\.png/);
    assert.ok(fs.statSync(await png.path()).size > 4096);
    await tap('[data-do=return]');
    await tap('#ts-photo');
    await page.waitForSelector('#photo-frame', { state: 'hidden' });
    await page.setViewportSize({ width: 393, height: 852 });
    await tap('#ts-case');
    await page.waitForSelector('#kit-caption');
    await tap('#ts-case');
    await page.waitForSelector('#kit-caption', { state: 'hidden' });
    await tap('#ts-work');
    await page.waitForSelector('.tasks');
    await tap('.sheet-foot .back');
    await tap('#ts-pause');
    await page.waitForSelector('body.paused [data-do=end]');
    await close();
    console.log('Touch manual, camera, zoom, download, portrait case and work order passed.');
}
(async () => {
    const b = await launch();
    try {
        await transfer(b);
        await drive(b);
        await portrait(b);
        await touch(b);
    } finally {
        await b.close();
    }
})().catch((e) => {
    console.error(e);
    process.exitCode = 1;
});
