import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { readFile, mkdir } from 'node:fs/promises';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { layouts, audio } from './display.mjs';

const html = await readFile('dist/test.html');
const release = await readFile('Bayline.html');
const http = createServer((req, res) => {
  if (!['/', '/release'].includes(req.url)) return res.writeHead(404).end();
  res
    .writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' })
    .end(req.url === '/release' ? release : html);
});
http.listen(0, '127.0.0.1');
await once(http, 'listening');
const base = 'http://127.0.0.1:' + http.address().port;
const browser = await chromium.launch({
  executablePath: process.env.BROWSER_PATH || '/usr/bin/chromium',
  headless: true,
});
const errors = [];
let page, cdp;
async function view(width, height, touch = false, releaseMode = false) {
  if (page) await page.close();
  page = await browser.newPage({
    viewport: { width, height },
    hasTouch: touch,
    isMobile: touch,
    deviceScaleFactor: touch ? 2 : 1,
  });
  page.setDefaultTimeout(10000);
  page.on('pageerror', (err) => {
    console.error(err);
    errors.push(String(err));
  });
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  page.on('request', (req) => {
    if (!req.url().startsWith(base) && !req.url().startsWith('data:'))
      errors.push('Unexpected request ' + req.url());
  });
  cdp = await page.context().newCDPSession(page);
  await page.goto(base + (releaseMode ? '/release' : '/'));
  await page.evaluate(() => document.fonts.ready);
}
const button = (id) => page.locator('[data-action="' + id + '"]:not([inert] *)').first();
const act = (id) => button(id).click();
const tap = (id) => button(id).tap();
const state = () => page.evaluate(() => testBay.scene.g.s);
const ready = () =>
  page.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())))
  );
async function settled() {
  await page.waitForFunction(() => testBay.scene && !testBay.scene.chart.cam.goal);
  await ready();
}
async function point(id) {
  if (typeof id === 'number') return page.evaluate((i) => testBay.scene.chart.points.get(i), id);
  if (typeof id === 'string') {
    const box = await button(id).boundingBox();
    if (!box) throw new Error('No target ' + id);
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  }
  return id;
}
async function track(slot, index = 0, amount = 0.54) {
  return page.evaluate(
    ({ slot, index, amount }) => {
      const c = testBay.scene.chart;
      const path = [...c.paths.values()].filter((path) => path.slot === slot)[index];
      const d = path.length * amount;
      const n = path.marks.findIndex((m) => m > d);
      const a = path.points[n - 1],
        b = path.points[n];
      const t = (d - path.marks[n - 1]) / (path.marks[n] - path.marks[n - 1]);
      return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
    },
    { slot, index, amount }
  );
}
async function draw(...ids) {
  const [a, ...points] = await Promise.all(ids.map(point));
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  for (const p of points) await page.mouse.move(p.x, p.y, { steps: 5 });
  await page.mouse.up();
  await ready();
}
async function at(id, touch = false) {
  const { x, y } = await point(id);
  if (touch) await page.touchscreen.tap(x, y);
  else await page.mouse.click(x, y);
}
const touchEvent = (type, points) =>
  cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(({ x, y }, id) => ({ x, y, id })) });
async function swipe(from, to) {
  const [a, b] = await Promise.all([point(from), point(to)]);
  await touchEvent('touchStart', [a]);
  for (let j = 1; j <= 6; j++)
    await touchEvent('touchMove', [{ x: a.x + ((b.x - a.x) * j) / 6, y: a.y + ((b.y - a.y) * j) / 6 }]);
  await touchEvent('touchEnd', []);
  await ready();
}
async function capture(name) {
  if (!process.env.SHOTS) return;
  await mkdir(process.env.SHOTS, { recursive: true });
  await page.waitForTimeout(280);
  await page.screenshot({ path: process.env.SHOTS + '/' + name + '.png' });
}
async function begin(mode = 'normal', city = 'london') {
  await act('play');
  await act('city:' + city);
  if (mode !== 'normal') await act('mode:' + mode);
  await act('start');
  await settled();
}
async function log(name) {
  await ready();
  assert.deepEqual(errors, []);
  console.log('✓ ' + name);
}
try {
  await view(1366, 820);
  await capture('title');
  await page.keyboard.press('Tab');
  assert.ok(
    await page.evaluate(
      () =>
        document.activeElement.matches('button') &&
        getComputedStyle(document.activeElement).outlineStyle !== 'none'
    )
  );
  await act('settings');
  assert.ok(await page.evaluate(() => !document.documentElement.classList.contains('keyboard')));
  await act('theme');
  await act('motion');
  await page.locator('[name=music]').fill('24');
  await act('close');
  await page.reload();
  assert.equal(await page.evaluate(() => testBay.store.settings.music), 0.24);
  assert.ok(await page.locator('html').evaluate((e) => e.classList.contains('dark')));
  await capture('night');
  await act('theme');
  await act('play');
  assert.equal(await page.locator('.city').count(), 12);
  await capture('atlas');
  await act('city:london');
  await act('start');
  await settled();
  await log('themes, settings persistence, city selection and new game');
  await act('speed:0');
  await draw(0, 1);
  const handle = await page.evaluate(() =>
    testBay.scene.chart.badges.find((b) => b.slot === 0 && b.terminal === 1)
  );
  assert.ok(handle);
  await draw(handle, 2);
  assert.deepEqual((await state()).routes[0].stops, [0, 1, 2]);
  await act('undo');
  await draw(1, 2);
  assert.deepEqual((await state()).routes[0].stops, [0, 1, 2]);
  await draw(2, 0);
  assert.equal((await state()).routes[0].loop, true);
  await act('undo');
  await act('line:0');
  await act('stop:0:1');
  await act('omit:0:1');
  await ready();
  assert.deepEqual((await state()).routes[0].stops, [0, 2]);
  await draw(await track(0), 1);
  assert.deepEqual((await state()).routes[0].stops, [0, 1, 2]);
  await act('line:1');
  await draw(0, 2);
  assert.equal((await state()).routes.length, 2);
  await act('stock:engines');
  await act('line:0');
  await ready();
  assert.equal((await state()).trains.length, 3);
  await act('stock:cars');
  await act('line:0');
  assert.equal((await state()).trains[0].cars, 1);
  await act('line:0');
  await act('train:0');
  await act('relocate:0');
  await act('line:1');
  assert.equal((await state()).trains.find((t) => t.id === 0).slot, 1);
  await act('line:1');
  await act('delete:1');
  await act('confirm-delete:1');
  assert.equal((await state()).trains.length, 1);
  await act('undo');
  assert.equal((await state()).trains.length, 3);
  await act('speed:3');
  await page.waitForFunction(() => testBay.scene.g.s.score >= 1);
  await capture('junction');
  await log('draw, extend, close, undo, detach, insert, assign, relocate, delete and deliver');
  await act('menu');
  const before = await state();
  await act('home');
  await act('resume');
  await settled();
  assert.deepEqual(await state(), before);
  assert.equal(await page.evaluate(() => testBay.scene.speed), 0);
  await act('speed:1');
  await page.waitForFunction((t) => testBay.scene.g.s.tick > t, before.tick);
  await act('menu');
  await act('home');
  await page.reload();
  await act('resume');
  await settled();
  assert.deepEqual((await state()).routes, before.routes);
  await page.evaluate(() => testBay.scene.g.advance(84));
  await capture('award');
  assert.ok((await state()).award);
  await page.reload();
  await act('resume');
  await act('choose:1');
  assert.equal((await state()).award, null);
  await log('exit, local saves, reload, pause, week award and claiming an upgrade');
  await page.evaluate(() => {
    const g = testBay.scene.g;
    const st = g.s.stations[g.s.stations.length - 1];
    for (let i = 0; i < 10; i++) g.passenger(st, (st.type + 1) % 3);
    g.advance(35);
  });
  await capture('failure');
  assert.ok((await state()).failed != null);
  await act('retry');
  await settled();
  assert.equal((await state()).score, 0);
  await act('menu');
  await act('home');
  await act('daily');
  await act('start');
  await settled();
  const daily = await state();
  await act('menu');
  await act('restart');
  await act('confirm-restart');
  await settled();
  assert.deepEqual(daily, await state());
  await log('overcrowding, retry, daily restart and identical initial timetable');

  await view(390, 844, true);
  await capture('phone');
  await tap('tutorial');
  await settled();
  await swipe(0, 1);
  await page.waitForFunction(() => testBay.scene.lesson.index === 2);
  await settled();
  await swipe(1, 2);
  await settled();
  await swipe(3, 1);
  assert.equal(await page.evaluate(() => testBay.scene.lesson.index), 4);
  await tap('stock:engines');
  await tap('line:0');
  await settled();
  assert.equal((await state()).trains.length, 3);
  assert.equal(await button('line:0').evaluate((el) => getComputedStyle(el).outlineStyle), 'none');
  await capture('phone-crowd');
  await tap('next-step');
  await swipe(3, 4);
  assert.equal(await page.evaluate(() => testBay.scene.lesson.index), 7);
  assert.ok(await page.evaluate(() => testBay.scene.g.map.crossings > 0));
  await tap('next-step');
  assert.ok(await button('play').isVisible());
  await log('full touch tutorial through transfers, train placement and a crossing');
  await tap('play');
  await capture('phone-cities');
  await tap('city:london');
  await tap('mode:endless');
  await capture('phone-setup');
  await tap('start');
  await settled();
  await tap('speed:0');
  await at(0, true);
  await at(1, true);
  await swipe(1, 2);
  assert.deepEqual((await state()).routes[0].stops, [0, 1, 2]);
  await swipe('stock:engines', await track(0));
  assert.equal((await state()).trains.length, 2);
  await swipe('stock:cars', await track(0));
  assert.equal((await state()).trains[0].cars, 1);
  const zoom = () => page.evaluate(() => testBay.scene.chart.cam.scale);
  const baseZoom = await zoom();
  await touchEvent('touchStart', [
    { x: 143, y: 380 },
    { x: 253, y: 380 },
  ]);
  await touchEvent('touchMove', [
    { x: 79, y: 380 },
    { x: 306, y: 389 },
  ]);
  await touchEvent('touchEnd', []);
  assert.ok((await zoom()) > baseZoom * 1.3);
  await tap('fit');
  await settled();
  await page.setViewportSize({ width: 844, height: 390 });
  await settled();
  await capture('phone-landscape');
  await tap('speed:1');
  await page.evaluate(() => testBay.scene.g.advance(83));
  assert.equal((await state()).failed, null);
  await log('mobile tapping, equipment drag, pinch zoom, fit, rotation and Endless');
  await view(1120, 728);
  await begin('extreme', 'paris');
  await draw(0, 1, 2);
  await draw(2, 1);
  assert.deepEqual((await state()).routes[0].stops, [0, 1, 2]);
  assert.equal(await button('undo').count(), 0);
  await act('menu');
  await act('home');
  await begin('creative', 'chicago');
  await act('speed:0');
  await act('designer');
  await act('shape:4');
  const position = await page.evaluate(() => testBay.scene.chart.cam.screen({ x: 415, y: 160 }));
  await at(position);
  assert.equal((await state()).stations[3].type, 4);
  await act('cancel');
  await at(3);
  await act('station:3');
  await act('change:3');
  await act('shape:6');
  assert.equal((await state()).stations[3].type, 6);
  await at(3);
  await act('station:3');
  await act('erase:3');
  await act('undo');
  assert.equal((await state()).stations[3].type, 6);
  await log('Extreme locks and Creative station add, retag, remove and undo');

  await view(1180, 760);
  await begin('normal', 'paris');
  await audio(page);
  await log('independent effects and music output and mute on real Web Audio nodes');
  await view(1024, 768);
  await layouts(page);
  await log('title, city, mode, map, edit and settings layouts across 20 viewports');

  await view(1024, 768, false, true);
  await act('play');
  await act('city:tokyo');
  await act('start');
  await ready();
  assert.equal(await page.evaluate(() => typeof window.testBay), 'undefined');
  await act('menu');
  await act('home');
  await act('resume');
  await act('speed:1');
  await log('production bundle boots without test hooks or external assets');
} catch (e) {
  console.error(
    'Visible UI:',
    await page
      ?.locator('body')
      .innerText()
      .catch(() => '')
  );
  if (page) await page.screenshot({ path: 'dist/browser-failure.png' }).catch(() => {});
  throw e;
} finally {
  await browser.close();
  http.close();
}
