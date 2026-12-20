import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';

const url = process.env.GAME_URL || 'http://bayline.test/';
async function exercise(mobile) {
  const args = mobile ? ['--disable-webgl'] : ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'];
  const browser = await chromium.launch({
    executablePath: process.env.BROWSER_PATH || '/usr/bin/chromium',
    args,
  });
  const issues = [];
  try {
    const p = await browser.newPage({
      viewport: mobile ? { width: 390, height: 844 } : { width: 1280, height: 800 },
      hasTouch: mobile,
      isMobile: mobile,
    });
    p.setDefaultTimeout(8000);
    p.on('pageerror', (err) => issues.push(err.message));
    const el = (id) => p.locator('[data-act="' + id + '"]:visible').last();
    const click = (id) => (mobile ? el(id).tap() : el(id).click());
    async function center(id) {
      const b = await el('node-' + id).boundingBox();
      return [b.x + b.width / 2, b.y + b.height / 2];
    }
    async function stop(id) {
      const [x, y] = await center(id);
      if (mobile) await p.touchscreen.tap(x, y);
      else await p.mouse.click(x, y);
    }
    if (!process.env.GAME_URL) {
      // Fulfill only the built file. The offline bundle must not request any assets.
      await p.route('**/*', (route) => {
        if (route.request().url() === url) {
          return route.fulfill({ path: 'dist/index.html', contentType: 'text/html' });
        }
        issues.push('External request ' + route.request().url());
        return route.abort();
      });
    }
    await p.goto(url);
    assert.equal(await el('pause').getAttribute('title'), 'Play (Space)');
    assert.equal(await p.locator('#keys button').count(), 3);
    assert.equal(await p.locator('#lines .empty').count(), 4);
    const zoom = async () => parseInt(await p.locator('#scale').textContent());
    const distance = async () => {
      const [x, y] = await center(0);
      const [u, v] = await center(1);
      return Math.hypot(x - u, y - v);
    };
    const initial = await distance();
    await click('out');
    assert.ok(await distance() < initial * 0.8);
    await click('fit');
    const fit = await distance();
    assert.equal(await zoom(), 100);
    await click('out');
    assert.ok(await zoom() < 100 && await distance() < fit);
    await p.mouse.move(60, 180);
    await p.mouse.down();
    const before = await center(0);
    await p.mouse.move(95, 215, { steps: 3 });
    await p.mouse.up();
    assert.ok((await center(0))[0] > before[0] + 20);
    await click('fit');
    assert.ok(Math.abs(await distance() - fit) < 1);
    await click('in');
    assert.ok(await zoom() > 100);
    if (mobile) {
      await stop(0);
      await stop(1);
      await stop(2);
      await click('close');
    } else {
      await p.mouse.move(...(await center(0)));
      await p.mouse.down();
      for (const id of [1, 2]) await p.mouse.move(...(await center(id)), { steps: 4 });
      await p.mouse.up();
    }
    for (const id of [0, 1, 2]) assert.match(await el('node-' + id).getAttribute('aria-label'), / A$/);
    assert.equal(await el('pause').getAttribute('title'), 'Pause (Space)');
    assert.equal(await p.locator('#trains').textContent(), '3');
    await click('pause');
    if (!mobile) {
      await p.mouse.move(...await center(2));
      await p.mouse.down();
      await p.mouse.move(...await center(1), {steps: 4});
      await p.mouse.up();
      assert.match(await el('node-2').getAttribute('aria-label'), /unserved/);
      await click('undo');
      assert.match(await el('node-2').getAttribute('aria-label'), / A$/);
    }
    await click('menu');
    await p.locator('dialog [data-act="cities"]').click();
    await click('blank-0');
    await click('new');
    await click('pause');
    await click('menu');
    await click('detail');
    await p.waitForSelector('#cars:visible');
    if (!mobile) assert.ok(await p.evaluate(() => !!document.querySelector('#cars').getContext('webgl2')));
    await click('menu');
    await click('detail');
    assert.equal(await p.locator('#keys button').count(), 14);
    for (let i = 0; i < 14; i++) {
      const [x, y] = await center(i);
      assert.ok(
        await p.evaluate(([x, y]) => document.elementFromPoint(x, y)?.id === 'board', [x, y]),
        'station ' + i + ' must be exposed',
      );
    }
    // Draw a line with direct manipulation or touch taps.
    if (mobile) {
      await click('route-3');
      await stop(1);
      await stop(7);
      await click('close');
    } else {
      const a = await center(1),
        b = await center(7);
      await p.mouse.move(...a);
      await p.mouse.down();
      await p.mouse.move(...b, { steps: 5 });
      await p.mouse.up();
    }
    assert.equal(await p.locator('#trains').textContent(), '1');
    assert.match(await el('node-1').getAttribute('aria-label'), /A D/);
    await click('undo');
    assert.equal(await p.locator('#trains').textContent(), '2');
    await click('route-0');
    await stop(7);
    await click('close');
    assert.match(await el('node-7').getAttribute('aria-label'), /A B/);
    await click('fleet');
    await click('train-0-up');
    await click('carriages');
    await click('car-0-up');
    await click('close');
    assert.equal(await p.locator('#trains').textContent(), '1');
    assert.equal(await p.locator('#carriages').textContent(), '0');
    await p.reload();
    assert.equal(await p.locator('#trains').textContent(), '1');
    assert.match(await el('node-7').getAttribute('aria-label'), /A B/);
    await click('help');
    assert.match(await p.locator('dialog').innerText(), /How to play/);
    await click('close');
    await click('menu');
    await p.locator('dialog [data-act="cities"]').click();
    await click('pick-2');
    await click('mode-1');
    await click('new');
    assert.equal(await p.title(), 'Bayline · North Sound');
    assert.equal(await p.locator('#keys button').count(), 3);
    await stop(0);
    await stop(1);
    await click('close');
    await click('fast');
    assert.equal(await el('fast').getAttribute('aria-pressed'), 'true');
    if (mobile) {
      await p.setViewportSize({ width: 844, height: 390 });
      await p.waitForTimeout(250);
      await stop(1);
      assert.ok(await p.locator('#tools').isVisible());
    } else {
      await click('in');
      await click('fit');
      await p.keyboard.press('Space');
      assert.equal(await el('pause').getAttribute('title'), 'Play (Space)');
    }
    if (!mobile) {
      await click('cities');
      await click('pick-0');
      await click('blank-1');
      await click('new');
      assert.equal(await p.locator('#keys button').count(), 3);
      await p.mouse.move(...(await center(0)));
      await p.mouse.down();
      for (const id of [1, 2]) await p.mouse.move(...(await center(id)), { steps: 3 });
      await p.mouse.up();
      for (const id of [0, 1, 2]) assert.match(await el('node-' + id).getAttribute('aria-label'), / A$/);
    }
    assert.deepEqual(issues, []);
    console.log(mobile ? 'Touch and Canvas fallback passed' : 'Desktop and Three.js passed');
  } finally {
    await browser.close();
  }
}
await exercise(false);
await exercise(true);
