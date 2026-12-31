"""Optional Chromium check of the standalone restaurant. MODE='CPU Original' tests both paths."""
import json
import os
from pathlib import Path

from playwright.sync_api import sync_playwright
from serve import goto

# Expose only the session in the test response, never edit the shipped game.
html = Path(os.getenv('PAGE', 'Lockdown.html')).read_bytes()
hook = b'De=new lE(vn'
assert html.count(hook) == 1 and b'function restaurantSpace(' in html
html = html.replace(hook, b'De=window.session=new lE(vn')


def check(browser, engine):
    page = browser.new_page(viewport={'width': 960, 'height': 540})
    page.set_default_timeout(180000)
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.on('console', lambda msg: errors.append(msg.text[:600]) if msg.type == 'error' else None)
    settings = dict(videoVersion=1, engine=engine, quality='Native', sound=False, stats=True)
    page.add_init_script('localStorage.lockdownSettings=JSON.stringify('+json.dumps(settings)+');'
                         'Object.defineProperty(navigator,"hardwareConcurrency",{get:()=>2})')

    def status(message):
        assert not errors, errors
        print(engine, message, flush=True)

    def capture(name):
        if os.getenv('SHOTS'):
            page.screenshot(path=Path(os.environ['SHOTS']) / f'restaurant-{engine}-{name}.png')

    def walk_until(predicate):
        page.keyboard.down('w')
        page.wait_for_function(predicate)
        page.keyboard.up('w')
        page.wait_for_function('Math.abs(session.p.vx)<.05')

    def shot_at(z):
        # Stand on the sidewalk facing either the pane or the adjoining wall.
        # Use real movement, aim and fire controls for the collision checks.
        page.evaluate("""z=>{
            Object.assign(session.p,{x:-16.7,z,yaw:-Math.PI/2,pitch:0,vx:0,vz:0})
            session.move(.01,{})
        }""", z)
        start = page.evaluate('session.timer')
        walk_until(f'session.timer>{start + .6}')
        assert -16.1 < page.evaluate('session.p.x') < -15.8
        page.mouse.down(button='right')
        page.wait_for_function('session.p.ads>.98')
        before = page.evaluate('session.p.mag')
        capture('glass' if z == -6.4 else 'wall')
        page.mouse.down()
        page.mouse.up()
        page.wait_for_function(f'session.p.mag==={before - 1}')
        page.mouse.up(button='right')
        return page.evaluate('session.impacts.instanceMatrix.array[16*(session.impacts.count-1)+12]')

    try:
        goto(page, html)
        before = page.evaluate("localStorage.getItem('lockdownCareer.v1')")
        page.click('#sandbox')
        page.click('[data-demo=restaurant]')
        page.wait_for_function('document.querySelector("#error") || !document.querySelector("#hud").hidden')
        assert page.locator('#error').count() == 0, page.text_content('#content')
        assert page.evaluate('session.lot.restaurant && session.sandbox.id==="restaurant" && !session.enemy')
        assert page.evaluate('session.lot.doors.length') == 7
        assert page.evaluate('session.lot.scene.children.some(m=>m.userData.glass && m.material.transparent)')
        page.wait_for_function('document.querySelector("#fps").textContent.includes("FPS")')
        fps = page.text_content('#fps')
        assert ('CPU' if engine == 'CPU' else 'WEBGL') in fps, fps
        capture('spawn')
        status('Loaded ' + page.text_content('#objective') + ' / ' + fps)

        walk_until('session.p.x>-16.1')
        assert page.evaluate('session.p.x') < -15.85
        assert 'Open doors' in page.text_content('#prompt')
        capture('closed')
        page.keyboard.down('f')
        page.wait_for_function('session.lot.doors[0].rotation.y===Math.PI/2')
        assert page.evaluate('session.lot.doors[1].rotation.y===-Math.PI/2')
        page.keyboard.up('f')
        assert 'Close doors' in page.text_content('#prompt')
        capture('open')
        walk_until('session.p.x>-14.4')
        assert page.evaluate('session.p.x') > -14.4
        capture('inside')
        status('Blocked at entrance, opened both leaves and walked through')

        pane, wall = shot_at(-6.4), shot_at(-4)
        assert pane > -15 and wall < -15.6, (pane, wall)
        page.keyboard.press('r')
        page.wait_for_function('!session.p.loading && session.p.mag===17')
        status('Pane passed the shot, wall stopped it, movement blocked at both, reload OK')

        page.keyboard.press('m')
        page.wait_for_selector('#floorplan')
        assert 'McDonald' in page.text_content('#content')
        assert 'open and close doors' in page.text_content('#content .hint')
        assert page.eval_on_selector('#floorplan', """canvas=>{
            const rgba=canvas.getContext('2d').getImageData(0,0,760,570)
            return new Set(new Uint32Array(rgba.data.buffer)).size>10
        }""")
        capture('map')
        page.keyboard.press('m')
        page.wait_for_selector('#panel', state='hidden')
        page.keyboard.press('Backquote')
        page.click('[data-item=quit]:visible')
        page.wait_for_selector('#deploy')
        assert page.evaluate('!session.lot && !session.sandbox')
        assert page.evaluate("localStorage.getItem('lockdownCareer.v1')") == before
        status('Map, resume, pause, scene disposal and unchanged career OK')
    except Exception:
        if not page.is_closed():
            print('Browser errors', errors, flush=True)
            print(page.evaluate("""()=>[document.body.innerText.slice(-800),
                window.session?.timer,window.session?.p]"""), flush=True)
        raise
    finally:
        page.close()


with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path=os.getenv('CHROMIUM', '/usr/bin/chromium'),
        args=['--enable-unsafe-swiftshader', '--enable-webgl', '--use-angle=swiftshader'])
    for mode in os.getenv('MODE', 'CPU Original').split():
        check(browser, mode)
    browser.close()
