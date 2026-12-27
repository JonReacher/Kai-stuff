import assert from 'node:assert/strict';

// Run the same interaction areas at compact, portrait and landscape sizes.
// Menus may scroll vertically. Route and equipment strips can scroll horizontally.
export async function layouts(page) {
  const sizes = [
    [320, 568],
    [360, 640],
    [400, 820],
    [414, 736],
    [430, 915],
    [600, 960],
    [768, 1024],
    [900, 900],
    [568, 320],
    [640, 360],
    [660, 390],
    [740, 412],
    [844, 390],
    [915, 412],
    [1024, 600],
    [800, 600],
    [1120, 640],
    [1280, 720],
    [1366, 768],
    [1600, 1000],
  ];
  await page.evaluate(() => {
    testBay.command('tutorial');
    const Game = testBay.scene.g.constructor;
    testBay.command('home');
    if (testBay.store.settings.motion) testBay.command('motion');
    const g = new Game({ mode: 'creative', city: 'london', seed: 44 });
    while (g.s.stations.length < 20) g.grow();
    for (let slot = 0; slot < 4; slot++)
      g.edit(
        slot,
        Array.from({ length: 5 }, (_, i) => 5 * slot + i)
      );
    g.advance(25);
    testBay.store.save(g);
    testBay.command('home');
  });
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height });
    const report = await page.evaluate(async () => {
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      const run = testBay.command,
        issues = [];
      function check(screen) {
        const buttons = [...document.querySelectorAll('#ui button,#panels button')].filter(
          (el) => el.offsetWidth > 0 && !el.closest('[inert]')
        );
        const items = buttons.map((el) => ({ el, r: el.getBoundingClientRect(), name: el.dataset.action }));
        for (let i = 0; i < items.length; i++) {
          const { el, r, name } = items[i];
          const parent = el.closest('.page,.sheet,.routes,.tool-row');
          const scrollY = parent && parent.scrollHeight > parent.clientHeight + 1;
          const scrollX = parent && parent.scrollWidth > parent.clientWidth + 1;
          if (
            ((r.left < -0.75 || r.right > innerWidth + 0.75) && !scrollX) ||
            ((r.top < -0.75 || r.bottom > innerHeight + 0.75) && !scrollY)
          )
            issues.push(screen + ' ' + name + ' outside view');
          if (el.scrollWidth > el.clientWidth + 1) issues.push(screen + ' ' + name + ' text clipped');
          for (const other of items.slice(i + 1)) {
            const t = other.r;
            const overlap =
              Math.max(0, Math.min(r.right, t.right) - Math.max(r.left, t.left)) *
              Math.max(0, Math.min(r.bottom, t.bottom) - Math.max(r.top, t.top));
            const strip = other.el.closest('.routes,.tool-row');
            if (overlap > 100 && !scrollX && !(strip && strip.scrollWidth > strip.clientWidth + 1)) {
              issues.push(screen + ' ' + name + ' overlaps ' + other.name);
            }
          }
        }
        if (document.querySelector('.page')?.scrollWidth > innerWidth)
          issues.push(screen + ' page spills horizontally');
      }
      check('title');
      run('play');
      check('atlas');
      run('city:hong-kong');
      check('setup');
      run('home');
      run('daily');
      check('daily');
      run('home');
      run('resume');
      check('map');
      run('line:0');
      check('line');
      run('cancel');
      run('menu');
      check('pause');
      run('settings');
      check('settings');
      run('close');
      run('close');
      run('home');
      return issues;
    });
    assert.deepEqual(report, [], width + ' × ' + height + ' ' + report.join(', '));
  }
}

// Read the synthesized audio buses, including pickup and delivery voices.
// This uses real Web Audio nodes, without any pre-recorded audio or microphone.
export async function audio(page) {
  await page.waitForFunction(() => testBay.sound.ctx?.state === 'running');
  const result = await page.evaluate(async () => {
    const sound = testBay.sound,
      ctx = sound.ctx;
    const game = testBay.scene.g;
    const taps = [sound.effects, sound.bed].map((bus) => {
      const node = ctx.createAnalyser();
      node.fftSize = 2048;
      bus.connect(node);
      return { bus, node, buffer: new Float32Array(node.fftSize) };
    });
    async function peaks(seconds) {
      const max = [0, 0],
        start = performance.now();
      while (performance.now() - start < seconds * 1000) {
        await new Promise((resolve) => requestAnimationFrame(resolve));
        taps.forEach(({ node, buffer }, i) => {
          node.getFloatTimeDomainData(buffer);
          for (const sample of buffer) max[i] = Math.max(max[i], Math.abs(sample));
        });
      }
      return max;
    }
    game.edit(0, [0, 1, 2]);
    const normal = await peaks(2.1);
    sound.prefs.sound = 0;
    sound.apply();
    await peaks(0.3);
    const musicOnly = await peaks(0.32);
    sound.prefs.sound = 1;
    sound.prefs.music = 0;
    sound.apply();
    await peaks(0.91);
    sound.event('delivery', { station: game.station(0) });
    const effectsOnly = await peaks(0.4);
    sound.prefs.muted = true;
    sound.apply();
    await peaks(0.65);
    const muted = await peaks(0.24);
    taps.forEach(({ bus, node }) => bus.disconnect(node));
    return { normal, musicOnly, effectsOnly, muted };
  });
  assert.ok(
    result.normal.every((v) => v > 0.0005 && v < 1),
    JSON.stringify(result)
  );
  assert.ok(result.musicOnly[0] < 0.0001 && result.musicOnly[1] > 0.0001, JSON.stringify(result));
  assert.ok(result.effectsOnly[0] > 0.0005 && result.effectsOnly[1] < 0.0001, JSON.stringify(result));
  assert.ok(
    result.muted.every((v) => v < 0.0001),
    JSON.stringify(result)
  );
}
