"""Check on-demand downloads and player loadout changes in the unmodified dist build."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
import os

from playwright.sync_api import sync_playwright


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def check(page):
    seen, errors = set(), []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.on('response', lambda r: errors.append(r.url) if r.status >= 400 else None)

    def observe(request):
        if '/assets/pack-' in request.url:
            seen.add(request.url.split('/assets/pack-')[1].split('-')[0])

    page.on('request', observe)
    page.set_default_timeout(120000)
    page.add_init_script("""
      localStorage.lockdownSettings=JSON.stringify({
        videoVersion:1,engine:'CPU',quality:'Native',sound:false,stats:false
      })
      Object.defineProperty(navigator,'hardwareConcurrency',{get:()=>2})
    """)
    page.goto(f'http://127.0.0.1:{server.server_port}/')
    page.click('#armory')
    assert not seen, seen
    page.evaluate("""()=>{
        const key='lockdownCareer.v1'
        const state=JSON.parse(localStorage.getItem(key))
        state.balance=5000
        localStorage.setItem(key,JSON.stringify(state))
    }""")
    page.keyboard.press('Escape')
    # Reopen away from the previous click so the double-tap guard doesn't discard it.
    page.click('#armory',position={'x':35,'y':18})
    page.click('[data-pick=benelli]')
    page.click('#buy')
    assert not seen, seen
    page.keyboard.press('Escape')
    page.click('#sandbox')
    page.click('[data-demo=restaurant]')
    page.wait_for_selector('#hud')
    assert 'Benelli' in page.text_content('#weaponName')
    assert seen == {'restaurant','benelli'}, seen
    assert not errors, errors
    print('No packs on menu, only the restaurant and equipped gun loaded at entry')
    page.keyboard.press('Backquote')
    page.click('[data-item=quit]:visible')
    page.click('#armory')
    page.click('[data-pick=ar15]')
    page.click('#buy')
    page.click('[data-pick=reflex]')
    page.click('#buy')
    page.keyboard.press('Escape')
    page.click('#sandbox')
    page.click('[data-demo=range]')
    page.wait_for_selector('#hud')
    assert 'AR-15' in page.text_content('#weaponName')
    assert seen == {'restaurant','benelli','ar15','gear'}, seen
    page.mouse.down(button='right')
    page.wait_for_function('Number(document.querySelector("#dot").style.opacity)>.8')
    page.mouse.up(button='right')
    assert not errors, errors
    print('Changed weapon and map, verified fitted sight and observed no unused downloads')

    page.keyboard.press('Backquote')
    page.click('[data-item=quit]:visible')
    page.click('#armory')
    for item in ['mag', 'laser', 'flood', 'shroud']:
        page.click('[data-pick='+item+']')
        page.click('#buy')
    assert page.locator('.gunArt img').count() == 6
    assert page.locator('.specs b').all_text_contents()[:2] == ['5.56×45 mm', '35 / 120']
    page.keyboard.press('Escape')
    page.click('#deploy')
    page.select_option('#missionMap', 'restaurant')
    page.click('#startMission')
    page.wait_for_selector('#hud')
    assert page.locator('#features').is_hidden()
    assert page.locator('#location,#objective,#compass,#reticle,#stance').count()==0
    assert 'AR-15' in page.text_content('#weaponName')
    page.keyboard.press('m')
    page.wait_for_selector('#floorplan')
    assert 'McDonald' in page.text_content('#content')
    assert seen == {'restaurant','benelli','ar15','gear','custom9'}, seen
    assert not errors, errors
    print('The restaurant mission loaded all five slots on a rifle using the shared accessory pack')
    page.keyboard.press('m')
    page.wait_for_selector('#floorplan', state='hidden')
    page.keyboard.press('Backquote')
    page.click('[data-item=quit]:visible')
    page.click('#deploy')
    page.select_option('#missionMap', 'gym')
    page.click('#startMission')
    page.wait_for_selector('#hud')
    page.wait_for_function('document.querySelector("#gymStatus").textContent.includes("THREATS")')
    assert 'AR-15' in page.text_content('#weaponName')
    assert seen == {'restaurant','benelli','ar15','gear','custom9','gym'}, seen
    page.keyboard.press('m')
    page.wait_for_selector('#floorplan')
    assert 'Westbridge Gym' in page.text_content('#content')
    assert not errors, errors
    print('Gym deployment loaded only its map pack and kept the equipped rifle')


assert Path('dist/index.html').exists(), 'Run npm run build first'
with ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory='dist')) as server:
    Thread(target=server.serve_forever, daemon=True).start()
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM','/usr/bin/chromium'),args=['--disable-gpu'])
        try:
            check(browser.new_page(viewport={'width':960,'height':540}))
        finally:
            browser.close()
            server.shutdown()
