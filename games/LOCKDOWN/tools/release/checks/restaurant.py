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
frame = b'requestAnimationFrame(Fh);const A=We==='
assert html.count(frame) == 1
html = html.replace(frame, b'requestAnimationFrame(Fh);if(window.stoppedForTest)return;const A=We===')
# Always exercise the kitchen sightline first. Redeployment still excludes
# the previous room via the real room picker.
picker = b'chooseBarricade(De.lastRoom)'
assert html.count(picker) == 1
html = html.replace(picker, b'chooseBarricade(De.lastRoom,()=>0)')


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
        status('Loaded ' + page.evaluate('session.sandbox.name') + ' / ' + fps)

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

        page.click('#deploy')
        assert page.input_value('#missionMap') == 'mall'
        page.select_option('#missionMap', 'restaurant')
        assert 'barricaded' in page.inner_text('#details')
        page.click('#startMission')
        page.wait_for_selector('#hud')
        page.wait_for_function('!!session.barricade && !!session.enemy')
        # Try to order surrender through the old drive-through sightline,
        # then approach the barricade and track the suspect as it opens.
        door = page.evaluate("""()=>{
          window.stoppedForTest=true
          const s=session,room=s.barricade,e=s.enemy
          if(s.sandbox||s.actors.length!==1||s.actors[0]!==e||room.door!==3)return
          const track=()=>{s.p.yaw=Math.atan2(s.p.x-e.x,s.p.z-e.z)}
          e.feint=false
          Object.assign(s.p,{x:2.4,z:3.9,pitch:0})
          let moved=false
          for(let i=0;i<160;i++){
            track()
            s.tick(.05,{KeyF:true,aim:true})
            moved||=Math.hypot(e.x-room.x,e.z-room.z)>.9
            if(s.focus()||s.command||s.post||s.visible(e)||s.space.blocked(e.x,e.z,e.y))return
          }
          if(!moved||s.p.hp!==100)return
          Object.assign(s.p,{x:-11.3,z:4.84,pitch:-.12})
          track()
          s.tick(.02,{})
          if(s.visible(e)||s.focus()||!s.prompt.includes('Force door'))return
          for(let i=0;i<19;i++){
            track()
            s.tick(.05,{KeyF:true,aim:true})
            if(s.command)return
          }
          for(let i=0;i<24&&s.focus()!==e;i++){
            track()
            s.tick(.05,{aim:true})
          }
          if(s.command||s.focus()!==e)return
          s.tick(.02,{aim:true})
          for(let i=0;i<26;i++)s.tick(.05,{KeyF:true,aim:true})
          if(!s.post?.surrendered||s.finished||s.post.secured)return
          s.tick(.02,{})
          for(let i=0;i<30&&!s.finished;i++)s.tick(.05,{KeyF:true})
          return s.finished&&room.door
        }""")
        assert door == 3, door
        page.wait_for_selector('#incidentResult')
        result = page.inner_text('#incidentResult').lower()
        assert 'mcdonald' in result and 'civilian' not in result and 'retry incident' not in result
        assert 'redeploy' in result
        paid = page.evaluate("JSON.parse(localStorage['lockdownCareer.v1'])")
        assert paid['completed'] == 1 and paid['balance'] > 0
        page.click('#replay')
        replay = page.inner_text('#missionReplay').lower()
        assert 'barricaded suspect' in replay and 'civilian' not in replay and 'evacuated' not in replay
        page.keyboard.press('Escape')
        assert page.evaluate("JSON.parse(localStorage['lockdownCareer.v1'])") == paid
        page.click('#retry')
        assert page.input_value('#missionMap') == 'restaurant'
        page.evaluate('window.stoppedForTest=false')
        page.click('#startMission')
        page.wait_for_selector('#hud')
        assert page.evaluate('session.barricade.door') != door
        assert page.evaluate('!session.post && session.p.hp===100 && session.actors.length===1')
        status('Barricade, door, surrender, handoff, debrief, replay and fresh deployment OK')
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
