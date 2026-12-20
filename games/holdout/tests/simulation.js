import { chromium } from 'playwright-core'
import { build } from 'esbuild'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
  args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'],
})
try {
  const page = await browser.newPage({ viewport: { width: 1024, height: 640 } })
  const out = await build({
    stdin: {
      contents: readFileSync('src/main.js', 'utf8') + ';window.sim=()=>game;window.begin=start;',
      resolveDir: process.cwd() + '/src',
    },
    bundle: true,
    write: false,
    minify: true,
    format: 'iife',
  })
  const html = readFileSync('src/template.html', 'utf8').replace(
    '/* script */',
    () => out.outputFiles[0].text,
  )
  await page.setContent(html)
  const log = await page.evaluate(() => {
    let seed = 92
    Math.random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
    window.begin('Defense')
    const g = window.sim(),
      results = []
    const run = (sec) => {
      for (let i = 0; i < sec * 75 && g.active; i++) g.tick(1 / 75)
    }
    g.renderer.info.autoReset = false
    g.renderer.info.reset()
    g.render()
    results.push({ renderer: g.renderer.info.render })
    run(5)
    results.push({ wave: g.stats.wave, count: g.npcs.length })
    run(65)
    results.push({
      survived: g.active,
      health: g.player.b.hp,
      time: g.clock,
      positions: g.npcs.map((n) => [n.x, n.z]),
    })
    window.begin('Defense')
    g.safe = true
    for (let w = 1; w <= 5; w++) {
      run(12)
      results.push({ wave: g.stats.wave, foes: g.npcs.filter((n) => n.b.hp > 0).length })
      for (const n of g.npcs) n.b.hp = 0
      run(1)
    }
    results.push({ active: g.active, heading: document.querySelector('h2').textContent })
    window.begin('Sandbox')
    g.spawn('Friendly', 1, 3)
    g.spawn('Hostile', 2, 10)
    g.spawn('Neutral', 1, 5)
    run(8)
    results.push({ teams: g.npcs.map((n) => [n.team, n.b.hp, n.x, n.z]) })
    g.clearNPCs()
    g.frozen = true
    g.spawn('Hostile', 1, 6)
    g.aiming = true
    run(0.7)
    g.trigger(true)
    run(0.12)
    g.trigger(false)
    run(0.29)
    results.push({
      damage: g.lastTarget.b.hp,
      injuries: g.lastTarget.b.wounds.size,
      bleed: g.lastTarget.b.bleed,
    })
    return results
  })
  console.log(JSON.stringify(log, null, 2))
  assert.equal(log[1].count, 3)
  assert.equal(log[2].survived, false)
  for (let i = 1; i <= 5; i++) assert.equal(log[2 + i].foes, i + 2)
  assert.equal(log[8].active, false)
  assert.equal(log[8].heading, 'House secured')
  assert.ok(log[9].teams.some((n) => n[1] < 100))
  assert.ok(log[10].damage < 100 && log[10].bleed > 0 && log[10].injuries > 0)
} finally {
  await browser.close()
}
